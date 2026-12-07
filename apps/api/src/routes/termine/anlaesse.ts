import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { merkeNummer } from "../../cevi-db/vorschlag.js";
import type { CeviDbDienst } from "../../cevi-db/dienst.js";
import { log } from "../../log.js";
import type { Db } from "../../db/client.js";
import {
  anlass,
  anlassAnmeldung,
  anlassFeld,
  auditLog,
  chat,
  kind,
  kindZugang,
  programm,
  tag,
  user,
} from "../../db/schema.js";
import { eingabe } from "../../eingabe.js";
import {
  MAX_ANTWORT_SCHLUESSEL,
  pruefeAntworten,
} from "../../termine/anlass-antworten.js";
import {
  anlassSichtbar,
  anmeldungOffenSql,
  anmeldungStatusSql,
  kindInZielgruppe,
  selbstInZielgruppe,
} from "../../termine/anlass-sicht.js";
import { chatMitglieder, type Person } from "../../rechte.js";
import { sichtbarkeitAusSpalten } from "../../sichtbarkeit.js";
import type { TermineEnv } from "./index.js";

// Anmeldung zu einem Anlass über das Konto (#443, Epic #430): Vorlage, Anmelden, Ändern, Abmelden.
// Wer den Anlass sehen darf (termine/anlass-sicht.ts, sichtbarkeit.ts), meldet an, wer zur Zielgruppe gehört (#844): sich selbst und seine verbundenen aktiven Kinder (als Elternteil oder über das eigene Konto des Kindes). Unsichtbare Anlässe und fremde Kinder sind 404, wer nicht zur Zielgruppe gehört, ist 403.
// Abfragen: GET 3 (Anlass mit Termin, Name und Feldern; eigene Anmeldung; Kinder mit Anmeldungen), PUT höchstens 4 und DELETE höchstens 4 in einer Transaktion (Anlass sperren und lesen, Kind prüfen, Schreiben, Audit). Nie je Kind.

const pfadSchema = z.strictObject({ id: z.uuid() });
const putSchema = z.strictObject({
  kindId: z.uuid().optional(),
  // Die Werte prüft pruefeAntworten gegen die Felder; hier nur die Form (höchstens so viele Schlüssel wie ein Anlass Felder hat)
  antworten: z
    .record(z.string().max(60), z.unknown())
    .refine((a) => Object.keys(a).length <= MAX_ANTWORT_SCHLUESSEL),
});
const deleteSchema = z.strictObject({ kindId: z.uuid().optional() });

const ANMELDUNG_GESCHLOSSEN = {
  code: "ANMELDUNG_GESCHLOSSEN",
  message: "Die Anmeldung ist geschlossen.",
} as const;
const NICHT_IN_ZIELGRUPPE = {
  code: "NICHT_IN_ZIELGRUPPE",
  message: "Dieser Anlass richtet sich an eine andere Gruppe.",
} as const;
const ANTWORTEN_UNGUELTIG = {
  code: "ANTWORTEN_UNGUELTIG",
  message: "Die Antworten passen nicht zu den Feldern des Anlasses.",
} as const;

// Je Person höchstens so viele Anmeldungen und Abmeldungen je Minute
export const ANFRAGEN_PRO_MINUTE = 30;

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export function erstelleAnlaesseRouten({
  db,
  ceviDb,
}: {
  db: Db;
  ceviDb?: CeviDbDienst;
}) {
  // shortcut: Zähler im Arbeitsspeicher, ein Neustart setzt ihn zurück und mehrere Instanzen zählen getrennt; in die Datenbank, sobald die API auf mehr als einer Instanz läuft
  const anfragen = new Map<string, number[]>();
  const zuViele = (personId: string) => {
    const jetzt = Date.now();
    const liste = (anfragen.get(personId) ?? []).filter(
      (t) => jetzt - t < 60_000,
    );
    const voll = liste.length >= ANFRAGEN_PRO_MINUTE;
    if (!voll) liste.push(jetzt);
    if (liste.length > 0) anfragen.set(personId, liste);
    else anfragen.delete(personId);
    return voll;
  };

  // Der Anlass mit Termin, Name der Person und allen Feldern in einer Abfrage, nur wenn die Person ihn sehen darf (fremd, unbekannt und unsichtbar sind 404). Mit sperren hält die Transaktion den Anlass fest (FOR SHARE): Die Verwaltung ändert Felder und Sichtbarkeit nur mit FOR UPDATE und wartet, bis die Anmeldung committet ist
  async function ladeAnlass(
    q: Db | Tx,
    person: Person,
    id: string,
    sperren = false,
  ) {
    const abfrage = q
      .select({
        id: anlass.id,
        programmId: anlass.programmId,
        titel: programm.titel,
        ganztaegig: programm.ganztaegig,
        beginn: programm.beginn,
        ende: programm.ende,
        tagVon: programm.tagVon,
        tagBis: programm.tagBis,
        sichtbarkeit: anlass.sichtbarkeit,
        sichtbarkeitTags: anlass.sichtbarkeitTags,
        sichtbarkeitRollen: anlass.sichtbarkeitRollen,
        selbst: selbstInZielgruppe(person),
        frist: anlass.frist,
        anmeldungAb: anlass.anmeldungAb,
        anmeldungStatus: anmeldungStatusSql,
        offen: anmeldungOffenSql,
        ort: programm.ort,
        name: user.name,
        ceviName: user.ceviName,
        feld: {
          schluessel: anlassFeld.schluessel,
          beschriftung: anlassFeld.beschriftung,
          typ: anlassFeld.typ,
          optionen: anlassFeld.optionen,
          pflicht: anlassFeld.pflicht,
          ceviQuelle: anlassFeld.ceviQuelle,
        },
      })
      .from(anlass)
      .innerJoin(programm, eq(programm.id, anlass.programmId))
      .innerJoin(user, eq(user.id, person.id))
      .leftJoin(anlassFeld, eq(anlassFeld.anlassId, anlass.id))
      .where(
        and(
          eq(anlass.id, id),
          eq(anlass.abteilungId, person.abteilungId),
          anlassSichtbar(person),
        ),
      )
      .orderBy(asc(anlassFeld.reihenfolge), asc(anlassFeld.schluessel));
    const zeilen = await (sperren
      ? abfrage.for("share", { of: anlass })
      : abfrage);
    const kopf = zeilen[0];
    if (!kopf) throw new HTTPException(404);
    // Die Felder stehen in felder; «feld» der ersten Zeile bleibt unbenutzt. Ein Kind mit eigenem Konto meldet sich als Kind an, nie als Person
    return {
      ...kopf,
      sicht: sichtbarkeitAusSpalten(kopf),
      selbst: kopf.selbst && !person.kindId,
      felder: zeilen.flatMap((z) => (z.feld?.schluessel ? [z.feld] : [])),
    };
  }

  // Das Kind muss ein aktives Kind der Person in ihrer Abteilung sein, sonst 404 (auch für Kinder anderer Eltern). Gibt seine Stufe zurück
  async function pruefeKind(q: Db | Tx, person: Person, kindId: string) {
    const [eigenes] = await q
      .select({ stufeId: kind.stufeId })
      .from(kind)
      .innerJoin(
        kindZugang,
        and(eq(kindZugang.kindId, kind.id), eq(kindZugang.userId, person.id)),
      )
      .where(
        and(
          eq(kind.id, kindId),
          eq(kind.abteilungId, person.abteilungId),
          isNull(kind.inaktivSeit),
        ),
      );
    if (!eigenes) throw new HTTPException(404);
    return eigenes.stufeId;
  }

  // Für wen angemeldet wird: ohne kindId die Person selbst, sonst ein eigenes Kind (pruefeKind). Beide nur in der Zielgruppe; gibt sonst den Fehler zurück
  async function pruefeZiel(
    q: Db | Tx,
    person: Person,
    a: Awaited<ReturnType<typeof ladeAnlass>>,
    kindId: string | undefined,
  ) {
    if (kindId === undefined) return a.selbst ? null : NICHT_IN_ZIELGRUPPE;
    const stufeId = await pruefeKind(q, person, kindId);
    return kindInZielgruppe(a.sicht, stufeId) ? null : NICHT_IN_ZIELGRUPPE;
  }

  const ausgabe = (z: {
    id: string;
    status: "angemeldet" | "abgemeldet";
    antworten: Record<string, string | boolean>;
    geaendertAm: Date;
  }) => ({
    id: z.id,
    status: z.status,
    antworten: z.antworten,
    geaendertAm: z.geaendertAm,
  });

  // «Chat öffnen» bei geschlossener Anmeldung: der eigene Einzelchat mit der Leitung einer Stufe der Kinder, nur wenn es ihn schon gibt und die Person Mitglied ist (rechte.ts). Legt nie einen an
  async function leitungsChat(person: Person, stufeIds: string[]) {
    if (stufeIds.length === 0) return null;
    const mitglieder = chatMitglieder(db, person.abteilungId);
    const [zeile] = await db
      .select({ id: chat.id })
      .from(chat)
      .innerJoin(mitglieder, eq(mitglieder.chatId, chat.id))
      .innerJoin(tag, eq(tag.id, chat.stufeId))
      .where(
        and(
          eq(mitglieder.userId, person.id),
          eq(chat.typ, "direkt"),
          eq(chat.elternUserId, person.id),
          inArray(chat.stufeId, stufeIds),
        ),
      )
      .orderBy(asc(tag.name), asc(tag.id))
      .limit(1);
    return zeile?.id ?? null;
  }

  return new Hono<TermineEnv>()
    .get("/anlaesse/:id", eingabe("param", pfadSchema), async (c) => {
      const person = c.get("person");
      const { id } = c.req.valid("param");
      const a = await ladeAnlass(db, person, id);
      const anmeldungSpalten = {
        anmeldungId: anlassAnmeldung.id,
        status: anlassAnmeldung.status,
        antworten: anlassAnmeldung.antworten,
        geaendertAm: anlassAnmeldung.geaendertAm,
      };
      const anmeldung = (z: {
        anmeldungId: string | null;
        status: "angemeldet" | "abgemeldet" | null;
        antworten: Record<string, string | boolean> | null;
        geaendertAm: Date | null;
      }) =>
        z.anmeldungId && z.status && z.antworten && z.geaendertAm
          ? ausgabe({
              id: z.anmeldungId,
              status: z.status,
              antworten: z.antworten,
              geaendertAm: z.geaendertAm,
            })
          : null;
      // Was das Konto kennt, steht in «konto» und gehört nicht ins Formular: die App zeigt es als «aus deinem Konto»
      const konto = (eintraege: [string, string, string | null][]) =>
        eintraege.flatMap(([schluessel, beschriftung, wert]) =>
          wert ? [{ schluessel, beschriftung, wert }] : [],
        );
      // Die Person selbst, wenn sie zur Zielgruppe gehört
      const selbst = [];
      if (a.selbst) {
        const [eigene] = await db
          .select(anmeldungSpalten)
          .from(anlassAnmeldung)
          .where(
            and(
              eq(anlassAnmeldung.anlassId, id),
              eq(anlassAnmeldung.userId, person.id),
              isNull(anlassAnmeldung.kindId),
            ),
          );
        selbst.push({
          kindId: null,
          name: a.ceviName ?? a.name,
          konto: konto([
            ["name", "Name", a.name],
            ["cevi_name", "Cevi-Name", a.ceviName],
          ]),
          anmeldung: eigene ? anmeldung(eigene) : null,
        });
      }
      // Die verbundenen aktiven Kinder der Person mit ihrer Anmeldung, eine Abfrage (die Anmeldung gehört dem Kind, auch wenn der andere Elternteil sie angelegt hat); nur die der Zielgruppe
      const kinder = await db
        .select({
          kindId: kind.id,
          vorname: kind.vorname,
          nachname: kind.nachname,
          ceviName: kind.ceviName,
          stufeId: kind.stufeId,
          stufe: tag.name,
          ...anmeldungSpalten,
        })
        .from(kind)
        .innerJoin(
          kindZugang,
          and(eq(kindZugang.kindId, kind.id), eq(kindZugang.userId, person.id)),
        )
        .innerJoin(tag, eq(tag.id, kind.stufeId))
        .leftJoin(
          anlassAnmeldung,
          and(
            eq(anlassAnmeldung.kindId, kind.id),
            eq(anlassAnmeldung.anlassId, id),
          ),
        )
        .where(
          and(
            eq(kind.abteilungId, person.abteilungId),
            isNull(kind.inaktivSeit),
          ),
        )
        .orderBy(asc(kind.vorname), asc(kind.id));
      const zielKinder = kinder.filter((k) =>
        kindInZielgruppe(a.sicht, k.stufeId),
      );
      const teilnehmende = [
        ...selbst,
        ...zielKinder.map((k) => ({
          kindId: k.kindId,
          name: k.ceviName ?? `${k.vorname} ${k.nachname}`,
          konto: konto([
            ["vorname", "Vorname", k.vorname],
            ["nachname", "Nachname", k.nachname],
            ["cevi_name", "Cevi-Name", k.ceviName],
            ["stufe", "Stufe", k.stufe],
          ]),
          anmeldung: anmeldung(k),
        })),
      ];
      return c.json({
        id: a.id,
        terminId: a.programmId,
        titel: a.titel,
        ganztaegig: a.ganztaegig,
        beginn: a.beginn,
        ende: a.ende,
        tagVon: a.tagVon,
        tagBis: a.tagBis,
        ort: a.ort,
        anmeldungOffen: a.offen,
        anmeldungStatus: a.anmeldungStatus,
        anmeldungAb: a.anmeldungAb,
        frist: a.frist,
        anmeldungen: teilnehmende.filter(
          (t) => t.anmeldung?.status === "angemeldet",
        ).length,
        teilnehmendeZahl: teilnehmende.length,
        leitungsChatId: a.offen
          ? null
          : await leitungsChat(
              person,
              zielKinder.map((k) => k.stufeId),
            ),
        // Veraltet (#844), nur noch für ältere Apps: «kind», sobald ein Kind zur Auswahl steht
        anmeldungFuer: teilnehmende.some((t) => t.kindId) ? "kind" : "person",
        felder: a.felder,
        teilnehmende,
      });
    })
    .put(
      "/anlaesse/:id/anmeldung",
      eingabe("param", pfadSchema),
      eingabe("json", putSchema),
      async (c) => {
        const person = c.get("person");
        const { id } = c.req.valid("param");
        const { kindId, antworten } = c.req.valid("json");
        if (zuViele(person.id)) throw new HTTPException(429);
        const ergebnis = await db.transaction(async (tx) => {
          const a = await ladeAnlass(tx, person, id, true);
          const fehlerZiel = await pruefeZiel(tx, person, a, kindId);
          if (fehlerZiel) return { status: 403 as const, body: fehlerZiel };
          if (!a.offen)
            return { status: 409 as const, body: ANMELDUNG_GESCHLOSSEN };
          const geprueft = pruefeAntworten(a.felder, antworten);
          if ("fehler" in geprueft) {
            return {
              status: 400 as const,
              body: { ...ANTWORTEN_UNGUELTIG, fehler: geprueft.fehler },
            };
          }
          // Zwei Eindeutigkeiten (Anlass+Kind, Anlass+Person+Kind) und ein Arbiter: Ohne Sperre verletzt der zweite gleichzeitige Insert die andere mit 23505 (500 statt 200). Der Schlüssel ist das Kind oder die Person, damit auch beide Eltern desselben Kindes sich nicht überholen
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtextextended(${`anmeldung ${id} ${kindId ?? person.id}`}, 0))`,
          );
          // Ein Kind hat eine Anmeldung je Anlass (auch wenn beide Eltern anmelden), eine Person ebenso
          const werte = {
            anlassId: id,
            userId: person.id,
            kindId: kindId ?? null,
            antworten: geprueft.antworten,
            status: "angemeldet" as const,
          };
          const [zeile] = await tx
            .insert(anlassAnmeldung)
            .values(werte)
            .onConflictDoUpdate({
              target: kindId
                ? [anlassAnmeldung.anlassId, anlassAnmeldung.kindId]
                : [
                    anlassAnmeldung.anlassId,
                    anlassAnmeldung.userId,
                    anlassAnmeldung.kindId,
                  ],
              targetWhere: kindId
                ? sql`${anlassAnmeldung.kindId} is not null`
                : undefined,
              set: {
                antworten: werte.antworten,
                status: "angemeldet",
                geaendertAm: sql`now()`,
              },
            })
            .returning({
              id: anlassAnmeldung.id,
              status: anlassAnmeldung.status,
              antworten: anlassAnmeldung.antworten,
              geaendertAm: anlassAnmeldung.geaendertAm,
            });
          // Nur Kennungen, nie Antworten
          await tx.insert(auditLog).values({
            abteilungId: person.abteilungId,
            akteurId: person.id,
            aktion: "anlass_angemeldet",
            zielTyp: "anlass_anmeldung",
            zielId: zeile.id,
            details: { anlassId: id, kind: kindId !== undefined },
          });
          return {
            status: 200 as const,
            body: ausgabe(zeile),
            nutztCevi: a.felder.some(
              (f) =>
                f.ceviQuelle !== null &&
                typeof geprueft.antworten[f.schluessel] === "string",
            ),
          };
        });
        // Hat die Anmeldung ein Feld aus der Cevi-Datenbank beantwortet, merkt sich der Server die Nummer der eindeutig zugeordneten Person (#691). Fällt das aus, bleibt die Anmeldung gespeichert
        if (ceviDb && ergebnis.status === 200 && ergebnis.nutztCevi) {
          try {
            await merkeNummer({ db, dienst: ceviDb, person, kindId });
          } catch {
            log(c, { ereignis: "cevi_db_merken_fehler" });
          }
        }
        return c.json(ergebnis.body, ergebnis.status);
      },
    )
    .delete(
      "/anlaesse/:id/anmeldung",
      eingabe("param", pfadSchema),
      eingabe("query", deleteSchema),
      async (c) => {
        const person = c.get("person");
        const { id } = c.req.valid("param");
        const { kindId } = c.req.valid("query");
        if (zuViele(person.id)) throw new HTTPException(429);
        const fehler = await db.transaction(async (tx) => {
          const a = await ladeAnlass(tx, person, id, true);
          // Abmelden geht ohne Zielgruppe: Wer angemeldet ist, kommt wieder heraus, auch wenn sich die Zielgruppe geändert hat. Ein fremdes Kind bleibt 404
          if (kindId !== undefined) await pruefeKind(tx, person, kindId);
          // Auch das Abmelden endet mit dem Anmeldeschluss: Danach gilt die Anmeldung, die die Leitung plant
          if (!a.offen)
            return { status: 409 as const, body: ANMELDUNG_GESCHLOSSEN };
          // Die Antworten werden gelöscht, die Zeile bleibt bis zur Löschfrist; wer schon abgemeldet ist oder nie angemeldet war, bekommt dasselbe 204
          const zeilen = await tx
            .update(anlassAnmeldung)
            .set({
              status: "abgemeldet",
              antworten: {},
              geaendertAm: sql`now()`,
            })
            .where(
              and(
                eq(anlassAnmeldung.anlassId, id),
                eq(anlassAnmeldung.status, "angemeldet"),
                kindId
                  ? eq(anlassAnmeldung.kindId, kindId)
                  : and(
                      eq(anlassAnmeldung.userId, person.id),
                      isNull(anlassAnmeldung.kindId),
                    ),
              ),
            )
            .returning({ id: anlassAnmeldung.id });
          if (zeilen[0]) {
            await tx.insert(auditLog).values({
              abteilungId: person.abteilungId,
              akteurId: person.id,
              aktion: "anlass_abgemeldet",
              zielTyp: "anlass_anmeldung",
              zielId: zeilen[0].id,
              details: { anlassId: id, kind: kindId !== undefined },
            });
          }
          return null;
        });
        if (fehler) return c.json(fehler.body, fehler.status);
        return c.body(null, 204);
      },
    );
}
