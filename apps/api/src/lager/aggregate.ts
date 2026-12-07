import { and, asc, count, eq, gte, isNull, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/client.js";
import {
  aufgabe,
  dienst as dienstTabelle,
  fahrt,
  fahrtMitfahrer,
  gruppe,
  gruppeZuordnung,
  lagerBenachrichtigung,
  lagertag,
  ressort,
  schicht,
  tagesabschnitt,
  tagesseite,
  tagesseiteBlock,
  todoPrivat,
  packlisteAbhaken,
  packlisteEigen,
  packlistePunkt,
  zimmer,
  zimmerZuordnung,
} from "../db/schema.js";
import { ladeZusammenfassung } from "./anwesenheit.js";
import {
  beteiligt,
  ladeAufgaben,
  leseUmfang,
  ressortJoin,
} from "./aufgaben.js";
import { ladeCheck } from "./check.js";
import { hoeckUmfang, ladeHoecks } from "./hoecks.js";
import { ladeOffeneUmfrage } from "./pinnwand.js";
import { darf, type LagerZugriff } from "./policy.js";
import { ladeSchichtplan } from "./schichtplan.js";
import { ladeTagesseite } from "./tagesseiten.js";
import { ladeWetter } from "./wetter.js";
import type { Wetterdienst } from "./wetter-openmeteo.js";
import { ladeZeitplan, MAX_ABSCHNITTE } from "./zeitplan.js";

// Aggregate für die Apps (#395, #919): «Heute», «Meine Woche» («Mein Bereich») und der Start des Lagers. Reine Ansichten über die Lesefunktionen der Module, ohne eigene Tabelle und ohne Schreibzugriff. Notfall-Kontakte gehören nur zu #393 und stehen hier nicht.
// Rechte: Jeder Teil gilt nur mit dem Leserecht seiner Quelle (dieselben Rechte wie die Route des Moduls); fehlt es, ist der Teil null. Fehlt der Rolle jeder Teil von «Heute» oder «Meine Woche», antworten die Routen 403. Den Start liest, wer start.lesen hat (Standard: alle vier Rollen). Was der Person selbst gehört (Zimmer, Fahrten, Gruppe, Packliste, To-dos), nennt nie eine andere Person, nie ein Kind.
// Datenbanklast: Die Teile laufen mit Promise.all; je Teil ist die Zahl der Abfragen fest, nie von der Zahl der Zeilen abhängig (die Zahlen stehen an den Funktionen). Die Zeit kommt von aussen, damit Tests deterministisch sind.

// Begrenzungen: halten jede Antwort in einer Abfrage ohne Seitenwechsel
const MAX_AUFGABEN = 100;
const MAX_HOECKS = 50;
// Widget-Stand (#871): so viele Zeilen zeigen W3 («Wichtig heute») und W4 (nächste Aufgaben) in der grössten Grösse; Titel mit höchstens so vielen Zeichen
const WIDGET_WICHTIG = 2;
const WIDGET_AUFGABEN = 3;
const WIDGET_TITEL = 60;

const zuerich = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
// «JJJJ-MM-TT» in Zürcher Zeit
export const datumInZuerich = (jetzt: Date) => zuerich.format(jetzt);

const TAG = 86_400_000;
const tageSeit1970 = (d: string) =>
  Math.round(Date.parse(`${d}T00:00:00Z`) / TAG);
export const addiereTage = (d: string, n: number) =>
  new Date((tageSeit1970(d) + n) * TAG).toISOString().slice(0, 10);
// Tage von a bis b (negativ, wenn b vor a liegt)
export const tageBis = (a: string, b: string) =>
  tageSeit1970(b) - tageSeit1970(a);

type Leser = Db;

// Offene eigene private To-dos (jede Rolle führt ihre eigenen, ohne Recht): eine Abfrage
const ladeTodoStand = (db: Leser, zugriff: LagerZugriff) =>
  db
    .select({ offen: count() })
    .from(todoPrivat)
    .where(
      and(
        eq(todoPrivat.lagerId, zugriff.lager.id),
        eq(todoPrivat.personId, zugriff.personId),
        eq(todoPrivat.erledigt, false),
      ),
    )
    .then((z) => z[0]!);

// Die eigene Packliste in Zahlen, gezählt wie die Liste (routes/lager/packliste.ts): Vorlage ohne selbst entfernte Punkte (vertrauliche nur mit dem Recht) plus eigene Punkte. Eine Abfrage
async function ladePackStand(db: Leser, zugriff: LagerZugriff) {
  const lagerId = zugriff.lager.id;
  const ich = zugriff.personId;
  const [z] = await db.execute<{ punkte: number; gepackt: number }>(sql`
    select count(*)::int as punkte, count(*) filter (where gepackt)::int as gepackt
    from (
      select coalesce(a.zustand = 'abgehakt', false) as gepackt
      from ${packlistePunkt} p
      left join ${packlisteAbhaken} a on a.punkt_id = p.id and a.person_id = ${ich}
      where p.lager_id = ${lagerId} and a.zustand is distinct from 'entfernt'
        ${darf(zugriff, "vertrauliches.lesen") ? sql`` : sql`and not p.nur_lagerleitung`}
      union all
      select e.abgehakt from ${packlisteEigen} e
      where e.lager_id = ${lagerId} and e.person_id = ${ich}
    ) t`);
  return z!;
}

// «Mein Bereich» (#919): das eigene Zimmer, die eigenen Fahrten (als Fahrerin, Fahrer oder mitfahrend), die eigene Gruppe, Packliste und To-dos. Höchstens fünf Abfragen. Ohne einteilung.lesen bzw. packliste.lesen sind die Teile null; zimmer und gruppe sind auch null ohne Zuteilung
async function ladeMeinBereich(db: Leser, zugriff: LagerZugriff) {
  const lagerId = zugriff.lager.id;
  const ich = zugriff.personId;
  const einteilung = darf(zugriff, "einteilung.lesen");
  const [zimmerZeilen, fahrten, gruppen, packliste, todos] = await Promise.all([
    einteilung
      ? db
          .select({ id: zimmer.id, name: zimmer.name, art: zimmer.art })
          .from(zimmerZuordnung)
          .innerJoin(
            zimmer,
            and(
              eq(zimmer.lagerId, zimmerZuordnung.lagerId),
              eq(zimmer.id, zimmerZuordnung.zimmerId),
            ),
          )
          .where(
            and(
              eq(zimmerZuordnung.lagerId, lagerId),
              eq(zimmerZuordnung.personId, ich),
            ),
          )
      : undefined,
    einteilung
      ? db
          .select({
            id: fahrt.id,
            richtung: fahrt.richtung,
            art: fahrt.art,
            datum: fahrt.datum,
            zeit: fahrt.zeit,
            treffpunkt: fahrt.treffpunkt,
          })
          .from(fahrt)
          .where(
            and(
              eq(fahrt.lagerId, lagerId),
              sql`(${fahrt.fahrerPersonId} = ${ich} or exists (select 1 from ${fahrtMitfahrer} m where m.lager_id = ${lagerId} and m.fahrt_id = ${fahrt}.id and m.person_id = ${ich}))`,
            ),
          )
          .orderBy(
            asc(fahrt.richtung),
            asc(fahrt.datum),
            asc(fahrt.zeit),
            asc(fahrt.id),
          )
      : undefined,
    einteilung
      ? db
          .select({ id: gruppe.id, name: gruppe.name })
          .from(gruppeZuordnung)
          .innerJoin(
            gruppe,
            and(
              eq(gruppe.lagerId, gruppeZuordnung.lagerId),
              eq(gruppe.id, gruppeZuordnung.gruppeId),
            ),
          )
          .where(
            and(
              eq(gruppeZuordnung.lagerId, lagerId),
              eq(gruppeZuordnung.personId, ich),
            ),
          )
      : undefined,
    darf(zugriff, "packliste.lesen") ? ladePackStand(db, zugriff) : undefined,
    ladeTodoStand(db, zugriff),
  ]);
  return {
    zimmer: zimmerZeilen?.[0] ?? null,
    fahrten: fahrten ?? null,
    gruppe: gruppen?.[0] ?? null,
    packliste: packliste ?? null,
    todos,
  };
}

// Die eigenen Dienste ab einem Tag, in der Reihenfolge von Tag und Abschnitt: heute fürs Widget, der nächste für den Start. Eine Abfrage
const ladeEigeneDienste = (
  db: Leser,
  zugriff: LagerZugriff,
  tag: SQL,
  limit: number,
) =>
  db
    .select({
      datum: lagertag.datum,
      dienst: dienstTabelle.name,
      abschnitt: tagesabschnitt.name,
      zeit: tagesabschnitt.zeit,
      ende: tagesabschnitt.ende,
    })
    .from(schicht)
    .innerJoin(
      lagertag,
      and(
        eq(lagertag.lagerId, schicht.lagerId),
        eq(lagertag.id, schicht.lagertagId),
      ),
    )
    .innerJoin(
      dienstTabelle,
      and(
        eq(dienstTabelle.lagerId, schicht.lagerId),
        eq(dienstTabelle.id, schicht.dienstId),
      ),
    )
    .innerJoin(
      tagesabschnitt,
      and(
        eq(tagesabschnitt.lagerId, schicht.lagerId),
        eq(tagesabschnitt.id, schicht.tagesabschnittId),
      ),
    )
    .where(
      and(
        eq(schicht.lagerId, zugriff.lager.id),
        eq(schicht.personId, zugriff.personId),
        tag,
      ),
    )
    .orderBy(
      asc(lagertag.datum),
      asc(tagesabschnitt.reihenfolge),
      asc(tagesabschnitt.id),
      asc(dienstTabelle.reihenfolge),
    )
    .limit(limit);

// «Heute»: Abfragen: der Lagertag (1), dann parallel die Tagesseite mit Wetter (höchstens 5: Tag mit Seite, Blöcke, Dateien, Aufgaben mit Frist heute und deren Unterstützung; das Wetter 1, ein Abruf nur bei altem Stand), das Wetter allein (1, nur ohne Tagesseite), die Anwesenheit (1), der Schichtplan (1), die Höcks (1). undefined: der Rolle fehlt jeder Teil
export async function ladeHeute(
  db: Leser,
  zugriff: LagerZugriff,
  jetzt: Date,
  dienst: Wetterdienst,
) {
  const lagerId = zugriff.lager.id;
  const heute = datumInZuerich(jetzt);
  const mitSeite = darf(zugriff, "tagesseiten.lesen");
  const mitWetter = darf(zugriff, "wetter.lesen");
  const mitAnwesenheit = darf(zugriff, "anwesenheit.lesen_alle");
  const mitSchichten = darf(zugriff, "einteilung.lesen");
  const hoeckArt = hoeckUmfang(zugriff);
  if (
    !mitSeite &&
    !mitWetter &&
    !mitAnwesenheit &&
    !mitSchichten &&
    !hoeckArt
  ) {
    return undefined;
  }

  const [tag] = await db
    .select({ id: lagertag.id, datum: lagertag.datum, label: lagertag.label })
    .from(lagertag)
    .where(and(eq(lagertag.lagerId, lagerId), eq(lagertag.datum, heute)));

  const umfang = leseUmfang(zugriff);
  const [seite, wetter, anwesenheit, plan, hoecks, todos, faellig] =
    await Promise.all([
      mitSeite && tag ? ladeTagesseite(db, zugriff, tag.id, dienst) : undefined,
      // Mit Tagesseite steckt das Wetter des Tages schon darin
      mitWetter && !(mitSeite && tag)
        ? ladeWetter(db, zugriff.lager, dienst)
        : undefined,
      mitAnwesenheit && tag
        ? ladeZusammenfassung(db, lagerId, tag.id)
        : undefined,
      mitSchichten && tag ? ladeSchichtplan(db, lagerId) : undefined,
      hoeckArt
        ? ladeHoecks(db, lagerId, hoeckArt, {
            von: heute,
            bis: heute,
            limit: MAX_HOECKS,
          })
        : undefined,
      ladeTodoStand(db, zugriff),
      // Fälliges: die eigenen offenen Aufgaben mit Frist bis heute (#919)
      umfang
        ? ladeAufgaben(db, lagerId, {
            fristBis: heute,
            offen: true,
            eigeneVon: zugriff.personId,
            limit: MAX_AUFGABEN,
          })
        : undefined,
    ]);

  return {
    datum: heute,
    lagertag: tag ?? null,
    tagesseite: seite
      ? { seite: seite.seite, bloecke: seite.bloecke, aufgaben: seite.aufgaben }
      : null,
    wetter: !mitWetter
      ? null
      : seite
        ? { tag: seite.wetter, stand: seite.wetterStand }
        : {
            tag: wetter?.tage.find((t) => t.datum === heute) ?? null,
            stand: wetter?.stand ?? null,
          },
    anwesenheit: mitAnwesenheit ? { zeilen: anwesenheit ?? [] } : null,
    schichten: mitSchichten
      ? {
          dienste: plan?.dienste ?? [],
          schichten:
            plan?.schichten.filter((s) => s.lagertagId === tag?.id) ?? [],
        }
      : null,
    hoecks: hoeckArt ? (hoecks?.hoecks ?? []) : null,
    todos,
    faellig: faellig?.aufgaben ?? null,
  };
}

// «Meine Woche»: die sieben Tage ab heute. Abfragen: die eigenen offenen Aufgaben (höchstens 2), der Schichtplan (1), die Höcks (1), alles parallel. undefined: der Rolle fehlt jeder Teil
export async function ladeMeineWoche(
  db: Leser,
  zugriff: LagerZugriff,
  jetzt: Date,
) {
  const lagerId = zugriff.lager.id;
  const von = datumInZuerich(jetzt);
  const bis = addiereTage(von, 6);
  const umfang = leseUmfang(zugriff);
  const mitSchichten = darf(zugriff, "einteilung.lesen");
  const hoeckArt = hoeckUmfang(zugriff);
  if (!umfang && !mitSchichten && !hoeckArt) return undefined;

  const [aufgaben, plan, hoecks, meins] = await Promise.all([
    // Mit allem, was überfällig ist: Es gibt keine untere Grenze der Frist
    umfang
      ? ladeAufgaben(db, lagerId, {
          fristBis: bis,
          offen: true,
          eigeneVon: zugriff.personId,
          limit: MAX_AUFGABEN,
        })
      : undefined,
    mitSchichten ? ladeSchichtplan(db, lagerId) : undefined,
    hoeckArt
      ? ladeHoecks(db, lagerId, hoeckArt, { von, bis, limit: MAX_HOECKS })
      : undefined,
    ladeMeinBereich(db, zugriff),
  ]);

  const dienste = new Map(plan?.dienste.map((d) => [d.id, d]));
  return {
    von,
    bis,
    aufgaben: aufgaben ? aufgaben.aufgaben : null,
    schichten: plan
      ? plan.schichten
          .filter(
            (s) =>
              s.personId === zugriff.personId &&
              s.datum >= von &&
              s.datum <= bis,
          )
          .map((s) => ({
            ...s,
            dienst: dienste.has(s.dienstId)
              ? {
                  id: s.dienstId,
                  name: dienste.get(s.dienstId)!.name,
                  nacht: dienste.get(s.dienstId)!.nacht,
                }
              : null,
          }))
      : null,
    hoecks: hoeckArt ? (hoecks?.hoecks ?? []) : null,
    ...meins,
  };
}

// Start des Lagers (start.lesen): Abfragen: Zahlen der Aufgaben (1), überfällige (höchstens 2) und eigene Aufgaben (höchstens 2), der Zeitplan (1), dazu Mein Bereich (höchstens 5), der nächste Dienst (1), die Umfrage und der Lager-Check, alles parallel. Zahlen und Überfälliges brauchen das Recht auf alle Aufgaben; Lagerleitung und Leitung behalten ohne es die Sicht auf die eigenen (wie vor #919)
export async function ladeStart(db: Leser, zugriff: LagerZugriff, jetzt: Date) {
  const lagerId = zugriff.lager.id;
  const heute = datumInZuerich(jetzt);
  const umfang = leseUmfang(zugriff);
  const zahlenUmfang =
    umfang === "alle" ||
    zugriff.rolle === "lagerleitung" ||
    zugriff.rolle === "leitung"
      ? umfang
      : undefined;
  const nurEigene = umfang === "eigene" ? zugriff.personId : undefined;

  const [
    zahlen,
    ueberfaellig,
    eigene,
    zeitplan,
    meins,
    dienste,
    umfrage,
    check,
  ] = await Promise.all([
    zahlenUmfang
      ? db
          .select({
            gesamt: sql<number>`count(*)`.mapWith(Number),
            erledigt:
              sql<number>`count(*) filter (where ${aufgabe.status} = 'erledigt')`.mapWith(
                Number,
              ),
            ueberfaellig:
              sql<number>`count(*) filter (where ${aufgabe.status} <> 'erledigt' and ${aufgabe.frist} < ${heute})`.mapWith(
                Number,
              ),
          })
          .from(aufgabe)
          .leftJoin(ressort, ressortJoin)
          .where(
            and(
              eq(aufgabe.lagerId, lagerId),
              nurEigene ? beteiligt(nurEigene) : undefined,
            ),
          )
          .then((z) => z[0]!)
      : undefined,
    zahlenUmfang
      ? ladeAufgaben(db, lagerId, {
          fristBis: addiereTage(heute, -1),
          offen: true,
          eigeneVon: nurEigene,
          limit: MAX_AUFGABEN,
        })
      : undefined,
    umfang
      ? ladeAufgaben(db, lagerId, {
          offen: true,
          eigeneVon: zugriff.personId,
          limit: MAX_AUFGABEN,
        })
      : undefined,
    darf(zugriff, "zeitplan.lesen") ? ladeZeitplan(db, lagerId) : undefined,
    ladeMeinBereich(db, zugriff),
    darf(zugriff, "einteilung.lesen")
      ? ladeEigeneDienste(db, zugriff, gte(lagertag.datum, heute), 1)
      : undefined,
    darf(zugriff, "pinnwand.lesen")
      ? ladeOffeneUmfrage(db, zugriff)
      : undefined,
    darf(zugriff, "check.lesen") ? ladeCheck(db, zugriff, jetzt) : undefined,
  ]);
  const hinweise = check?.pruefer.flatMap((p) => p.hinweise);

  const { von, bis } = zugriff.lager;
  return {
    heute,
    countdown: {
      von,
      bis,
      tageBisBeginn: tageBis(heute, von),
      tageBisEnde: tageBis(heute, bis),
    },
    fortschritt: {
      aufgaben: zahlen ?? null,
      meilensteine: zeitplan
        ? {
            gesamt: zeitplan.meilensteine.length,
            vergangen: zeitplan.meilensteine.filter((m) => m.datum < heute)
              .length,
            naechster:
              zeitplan.meilensteine.find((m) => m.datum >= heute) ?? null,
          }
        : null,
    },
    ueberfaellig: ueberfaellig ? ueberfaellig.aufgaben : null,
    eigene: eigene ? eigene.aufgaben : null,
    ...meins,
    naechsterDienst: dienste?.[0] ?? null,
    umfrage: umfrage ?? null,
    check: check
      ? {
          stand: check.stand,
          offen: hinweise!.filter((h) => h.schwere === "offen").length,
          hinweise: hinweise!.filter((h) => h.schwere === "hinweis").length,
        }
      : null,
  };
}

// Titel eines freien Textes fürs Widget und die Benachrichtigungen: die erste nicht leere Zeile, gekürzt mit «…»; null, wenn der Text leer ist
export function widgetTitel(text: string, max = WIDGET_TITEL) {
  const zeile = text
    .split("\n")
    .map((z) => z.trim())
    .find((z) => z);
  if (!zeile) return null;
  const zeichen = Array.from(zeile);
  return zeichen.length <= max
    ? zeile
    : `${zeichen
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`;
}

// Kompakter Stand für die Widgets der Apps (#848, #871): ein Aufruf mit Zahlen und Daten, dazu genau die Texte, die W3 und W4 zeigen: die eigenen Dienste heute (Dienst, Tagesabschnitt, Beginn und Ende), höchstens zwei Titel «Wichtig heute» und die nächsten drei eigenen offenen Aufgaben (ID, Titel, Frist). Nie Namen von Personen. Jeder Teil folgt dem Leserecht seiner Quelle wie «Heute» und «Meine Woche»; fehlt es, ist der Teil null. Die Tage bis Beginn und Ende und die ungelesenen Benachrichtigungen sieht jedes Mitglied, darum nie 403. Abfragen: fünf, parallel und unabhängig von der Zahl der Zeilen
export async function ladeWidget(
  db: Leser,
  zugriff: LagerZugriff,
  jetzt: Date,
) {
  const lagerId = zugriff.lager.id;
  const heute = datumInZuerich(jetzt);
  const ich = zugriff.personId;
  // Nur die eigenen Aufgaben, auch wenn die Rolle alle liest (wie «Meine Woche»)
  const eigeneOffen = and(
    eq(aufgabe.lagerId, lagerId),
    sql`${aufgabe.status} <> 'erledigt'`,
    beteiligt(ich),
  );
  const mitAufgaben = leseUmfang(zugriff);

  const [dienste, wichtig, aufgaben, naechste, ungelesen] = await Promise.all([
    // Je Lagertag und Abschnitt hat eine Person höchstens einen Dienst: die Liste ist so lang wie die Zahl der Abschnitte
    darf(zugriff, "einteilung.lesen")
      ? ladeEigeneDienste(
          db,
          zugriff,
          eq(lagertag.datum, heute),
          MAX_ABSCHNITTE,
        ).then((z) =>
          z.map(({ dienst, abschnitt, zeit, ende }) => ({
            dienst,
            abschnitt,
            zeit,
            ende,
          })),
        )
      : undefined,
    // Die ersten Blöcke in der Reihenfolge der Tagesseite, die Zahl aller Blöcke steht in jeder Zeile
    darf(zugriff, "tagesseiten.lesen")
      ? db
          .select({
            text: tagesseiteBlock.text,
            anzahl: sql<number>`count(*) over ()`.mapWith(Number),
          })
          .from(tagesseiteBlock)
          .innerJoin(
            tagesseite,
            and(
              eq(tagesseite.lagerId, tagesseiteBlock.lagerId),
              eq(tagesseite.id, tagesseiteBlock.seiteId),
            ),
          )
          .innerJoin(
            lagertag,
            and(
              eq(lagertag.lagerId, tagesseite.lagerId),
              eq(lagertag.id, tagesseite.lagertagId),
            ),
          )
          .where(
            and(
              eq(tagesseiteBlock.lagerId, lagerId),
              eq(tagesseiteBlock.art, "wichtig"),
              eq(lagertag.datum, heute),
            ),
          )
          .orderBy(asc(tagesseiteBlock.reihenfolge), asc(tagesseiteBlock.id))
          .limit(WIDGET_WICHTIG)
      : undefined,
    mitAufgaben
      ? db
          .select({
            offen: sql<number>`count(*)`.mapWith(Number),
            ueberfaellig:
              sql<number>`count(*) filter (where ${aufgabe.frist} < ${heute})`.mapWith(
                Number,
              ),
            heute:
              sql<number>`count(*) filter (where ${aufgabe.frist} = ${heute})`.mapWith(
                Number,
              ),
            naechsteFrist: sql<
              string | null
            >`min(${aufgabe.frist}) filter (where ${aufgabe.frist} >= ${heute})`,
          })
          .from(aufgabe)
          .leftJoin(ressort, ressortJoin)
          .where(eigeneOffen)
          .then((z) => z[0]!)
      : undefined,
    // Sortiert wie «Meine Aufgaben» nach Frist in den Apps: Frist (ohne zuletzt), Reihenfolge, Titel
    mitAufgaben
      ? db
          .select({
            id: aufgabe.id,
            titel: aufgabe.titel,
            frist: aufgabe.frist,
          })
          .from(aufgabe)
          .leftJoin(ressort, ressortJoin)
          .where(eigeneOffen)
          .orderBy(
            sql`${aufgabe.frist} asc nulls last`,
            asc(aufgabe.reihenfolge),
            sql`lower(${aufgabe.titel})`,
            asc(aufgabe.id),
          )
          .limit(WIDGET_AUFGABEN)
      : undefined,
    db
      .select({ anzahl: count() })
      .from(lagerBenachrichtigung)
      .where(
        and(
          eq(lagerBenachrichtigung.lagerId, lagerId),
          eq(lagerBenachrichtigung.personId, ich),
          isNull(lagerBenachrichtigung.gelesenAm),
        ),
      )
      .then((z) => z[0]!.anzahl),
  ]);

  return {
    heute,
    tageBisBeginn: tageBis(heute, zugriff.lager.von),
    tageBisEnde: tageBis(heute, zugriff.lager.bis),
    eigeneDiensteHeute: dienste ? dienste.length : null,
    eigeneDienste: dienste ?? null,
    wichtigHeute: wichtig ? (wichtig[0]?.anzahl ?? 0) : null,
    wichtigTitel: wichtig
      ? wichtig.flatMap((b) => widgetTitel(b.text) ?? [])
      : null,
    eigeneAufgaben: aufgaben ?? null,
    naechsteAufgaben: naechste ?? null,
    ungelesen,
  };
}
