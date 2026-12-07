import {
  and,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  not,
  sql,
} from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { SchalterBereich, SchalterZustand } from "../bereichsschalter.js";
import type { Db } from "../db/client.js";
import {
  anlass,
  ladenBestellung,
  lager,
  lagerBenachrichtigung,
  lagerMitglied,
  programm,
  raum,
  raumBuchung,
  terminVorschlag,
} from "../db/schema.js";
import { eingabe } from "../eingabe.js";
import {
  ARTEN,
  type BenachrichtigungsArt,
} from "../lager/benachrichtigung-arten.js";
import type { LagerPushTyp } from "../push.js";
import { siehtAlles, type Person } from "../rechte.js";
import {
  angemeldetSql,
  anlassSichtbar,
  anmeldungOffenSql,
} from "../termine/anlass-sicht.js";
import { hatRaeume, raeumeMit } from "../termine/rechte.js";
import { ladeSichtTags, meineTermine } from "../termine/sicht.js";
import { ungeleseneJeChat } from "./chats.js";
import { offeneZumEntscheid } from "./termine/raum-anfragen.js";

// Sammelroute «Was ist neu» (BE-05, F-58) für die Marken der Apps: nur Zahlen und Lager-IDs, nie Namen, Titel oder Inhalte. Jede Zahl folgt derselben Bedingung wie die Liste dahinter.
// Ein Teil fehlt, wenn sein Bereich gesperrt ist oder die Person nicht zuständig ist; «alles» sperrt schon die Route. Eine feste Zahl gebündelter Abfragen, keine je Zeile
const abfrage = z.strictObject({
  // Wann die Person «Meine Anfragen» zuletzt gesehen hat. Der Server merkt sich das nicht; ohne Angabe fehlt der Teil «anfragen»
  anfragenSeit: z.iso.datetime({ offset: true }).optional(),
});

// Jede Art zählt in genau einem Bereich: Die Summe gleicht GET /lager/{id}/benachrichtigungen/ungelesen
const LAGER_BEREICH = {
  lager_aufgabe: "aufgaben",
  lager_erwaehnung: "erwaehnungen",
  lager_pinnwand: "pinnwand",
  lager_eingang: "eingang",
  lager_einteilung: "einteilung",
  lager_anwesenheit: "einteilung",
} as const satisfies Record<LagerPushTyp, string>;

async function anzahl(q: PromiseLike<{ n: number }[]>) {
  return (await q)[0]!.n;
}

async function offeneAnmeldungen(db: Db, person: Person) {
  const sichtTags = await ladeSichtTags(db, person);
  return anzahl(
    db
      .select({ n: count() })
      .from(anlass)
      .innerJoin(programm, eq(programm.id, anlass.programmId))
      .where(
        and(
          eq(anlass.abteilungId, person.abteilungId),
          meineTermine(person, sichtTags),
          anlassSichtbar(person),
          anmeldungOffenSql,
          not(angemeldetSql(person.id)),
        ),
      ),
  );
}

// Entscheide anderer zu eigenen Raumanfragen und Terminvorschlägen seit dem Zeitpunkt
async function neueEntscheide(db: Db, person: Person, seit: Date) {
  const [raeume, vorschlaege] = await Promise.all([
    anzahl(
      db
        .select({ n: count() })
        .from(raumBuchung)
        .innerJoin(raum, eq(raum.id, raumBuchung.raumId))
        .where(
          and(
            eq(raumBuchung.userId, person.id),
            eq(raum.abteilungId, person.abteilungId),
            inArray(raumBuchung.status, ["bestaetigt", "abgelehnt"]),
            gt(raumBuchung.entschiedenAm, seit),
            sql`${raumBuchung.entschiedenVon} is distinct from ${person.id}`,
          ),
        ),
    ),
    anzahl(
      db
        .select({ n: count() })
        .from(terminVorschlag)
        .where(
          and(
            eq(terminVorschlag.vorgeschlagenVon, person.id),
            eq(terminVorschlag.abteilungId, person.abteilungId),
            gt(terminVorschlag.entschiedenAm, seit),
            sql`${terminVorschlag.entschiedenVon} is distinct from ${person.id}`,
          ),
        ),
    ),
  ]);
  return raeume + vorschlaege;
}

// Nur Räume, wie GET /raeume/anfragen/offen; Terminvorschläge entscheidet die Abteilungsleitung im Web (F-25). Ohne Zuständigkeit undefined
async function offeneEntscheide(db: Db, person: Person) {
  const sicht = await raeumeMit(db, person, ["raum.anfrage_entscheiden"]);
  if (!hatRaeume(sicht)) return undefined;
  return anzahl(
    db
      .select({ n: count() })
      .from(raumBuchung)
      .innerJoin(raum, eq(raum.id, raumBuchung.raumId))
      .where(offeneZumEntscheid(person, sicht)),
  );
}

// Die ungelesenen Benachrichtigungen je Lager und Bereich; Lager ohne Neues fehlen. Sichtbar wie in GET /lager: Mitglieder, dazu Abteilungsleitung und Entwickler
async function lagerZahlen(db: Db, person: Person) {
  const zeilen = await db
    .select({
      lagerId: lager.id,
      art: lagerBenachrichtigung.art,
      n: count(),
    })
    .from(lagerBenachrichtigung)
    .innerJoin(
      lager,
      and(
        eq(lager.id, lagerBenachrichtigung.lagerId),
        eq(lager.abteilungId, person.abteilungId),
      ),
    )
    .leftJoin(
      lagerMitglied,
      and(
        eq(lagerMitglied.lagerId, lager.id),
        eq(lagerMitglied.personId, person.id),
      ),
    )
    .where(
      and(
        eq(lagerBenachrichtigung.personId, person.id),
        isNull(lagerBenachrichtigung.gelesenAm),
        siehtAlles(person) ? undefined : isNotNull(lagerMitglied.personId),
      ),
    )
    .groupBy(lager.id, lagerBenachrichtigung.art)
    .orderBy(desc(lager.von), lager.id);
  const jeLager = new Map<
    string,
    Record<(typeof LAGER_BEREICH)[LagerPushTyp], number>
  >();
  for (const z of zeilen) {
    const zahlen = jeLager.get(z.lagerId) ?? {
      aufgaben: 0,
      erwaehnungen: 0,
      pinnwand: 0,
      eingang: 0,
      einteilung: 0,
    };
    // Die Tabelle hat keinen CHECK auf «art»: eine unbekannte zählt nirgends
    const art = ARTEN[z.art as BenachrichtigungsArt];
    if (!art) continue;
    zahlen[LAGER_BEREICH[art.push]] += z.n;
    jeLager.set(z.lagerId, zahlen);
  }
  return [...jeLager].map(([lagerId, zahlen]) => ({ lagerId, ...zahlen }));
}

export function erstelleNeuigkeitenRouten({
  db,
  schalter,
}: {
  db: Db;
  schalter: SchalterZustand;
}) {
  return new Hono<{ Variables: { person: Person } }>().get(
    "/",
    eingabe("query", abfrage),
    async (c) => {
      const person = c.get("person");
      const { anfragenSeit } = c.req.valid("query");
      const offen = (bereich: SchalterBereich) =>
        !schalter.trifft(person.abteilungId, bereich, "sperre");
      const programme = offen("programme");
      const [chat, anmeldungen, entschieden, zuEntscheiden, bereit, jeLager] =
        await Promise.all([
          offen("chat")
            ? ungeleseneJeChat(db, person).then((z) =>
                z.reduce((summe, k) => summe + k.anzahl, 0),
              )
            : undefined,
          programme ? offeneAnmeldungen(db, person) : undefined,
          programme && anfragenSeit
            ? neueEntscheide(db, person, new Date(anfragenSeit))
            : undefined,
          programme ? offeneEntscheide(db, person) : undefined,
          // Das Lädeli gehört zum Bereich «website»
          offen("website")
            ? anzahl(
                db
                  .select({ n: count() })
                  .from(ladenBestellung)
                  .where(
                    and(
                      eq(ladenBestellung.userId, person.id),
                      eq(ladenBestellung.abteilungId, person.abteilungId),
                      eq(ladenBestellung.status, "bereit"),
                    ),
                  ),
              )
            : undefined,
          offen("lager") ? lagerZahlen(db, person) : undefined,
        ]);
      c.header("Cache-Control", "private, no-store");
      // undefined fällt aus dem JSON: Der Teil fehlt
      return c.json({
        chat,
        anlaesse:
          anmeldungen === undefined
            ? undefined
            : { offeneAnmeldungen: anmeldungen },
        anfragen: entschieden === undefined ? undefined : { entschieden },
        anfragenEntscheiden:
          zuEntscheiden === undefined ? undefined : { offen: zuEntscheiden },
        laden: bereit === undefined ? undefined : { bereit },
        lager: jeLager,
      });
    },
  );
}
