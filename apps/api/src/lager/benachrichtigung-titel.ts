import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { eingang, type ErwaehnungQuelle } from "../db/schema.js";
import { widgetTitel } from "./aggregate.js";
import { titelDerInhalte } from "./erwaehnungen.js";
import { lesbareBeitraege } from "./pinnwand.js";
import { darf, type LagerZugriff } from "./policy.js";

// Titel der Sache für die Liste der Benachrichtigungen (#919): die erste Zeile, höchstens 80 Zeichen, nur mit dem Leserecht auf das Objekt zum Zeitpunkt des Lesens. Gespeichert wird nichts, und der Push bleibt ohne Inhalt (benachrichtigung.ts). Diensttausch, Anwesenheits-Anfrage und Adressbuch haben keinen eigenen Titel: Dort stünden nur Namen von Personen
const MAX_TITEL = 80;

// objektTyp der Benachrichtigung -> Inhaltsart der Erwähnungen (die Pinnwand heisst in beiden verschieden)
const INHALT: Record<string, ErwaehnungQuelle> = {
  aufgabe: "aufgabe",
  traktandum: "traktandum",
  beschluss: "beschluss",
  pinnwand: "pinnwand",
  pinnwand_beitrag: "pinnwand",
};

// Eine eigene Meldung liest, wer sie senden darf; fremde nur mit eingang.lesen
async function titelDerEingaenge(db: Db, zugriff: LagerZugriff, ids: string[]) {
  const alle = darf(zugriff, "eingang.lesen");
  if (ids.length === 0 || (!alle && !darf(zugriff, "eingang.senden"))) {
    return [];
  }
  return db
    .select({ id: eingang.id, text: eingang.text })
    .from(eingang)
    .where(
      and(
        eq(eingang.lagerId, zugriff.lager.id),
        inArray(eingang.id, ids),
        alle ? undefined : eq(eingang.personId, zugriff.personId),
      ),
    );
}

// objektId -> Titel; was fehlt, hat keinen Titel für diese Person
export async function ladeObjektTitel(
  db: Db,
  zugriff: LagerZugriff,
  objekte: readonly { objektTyp: string; objektId: string }[],
) {
  const inhalte = objekte.flatMap((o) => {
    const quelleTyp = INHALT[o.objektTyp];
    return quelleTyp ? [{ quelleTyp, quelleId: o.objektId }] : [];
  });
  const beitraege = inhalte.flatMap((i) =>
    i.quelleTyp === "pinnwand" ? [i.quelleId] : [],
  );
  const [titel, lesbar, eingaenge] = await Promise.all([
    titelDerInhalte(db, zugriff, inhalte),
    // Die Erwähnungen prüfen das Zeitfenster der Pinnwand nicht, die Pinnwand selbst schon
    beitraege.length ? lesbareBeitraege(db, zugriff, beitraege) : undefined,
    titelDerEingaenge(
      db,
      zugriff,
      objekte.flatMap((o) => (o.objektTyp === "eingang" ? [o.objektId] : [])),
    ),
  ]);
  for (const id of beitraege) if (!lesbar?.has(id)) titel.delete(id);
  for (const e of eingaenge) titel.set(e.id, e.text);
  return new Map(
    [...titel].map(([id, text]) => [id, widgetTitel(text, MAX_TITEL)]),
  );
}
