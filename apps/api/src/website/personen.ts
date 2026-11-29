import { createHash } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { personTag, profilbild, tag, user } from "../db/schema.js";
import { keinKindKonto } from "../kind-konto.js";
import type { Baustein } from "./bausteine.js";
import type { Seitendokument } from "./dokument.js";
import type { StufenMitglied, WebsitePerson } from "./rendern.js";

// Personen der Plattform auf der öffentlichen Website (#560, Regel seit #610): Eine Person erscheint, wenn sie eine Rolle mit Aussenwirkung hat, und aktiv ist (Konto nicht gesperrt oder deaktiviert).
// Das ist keine Wahl der Person und keine Freigabe: Wer Leitung oder Stufenleitung einer Stufe ist, steht auf der Seite der Stufe. Kinder sind eigene Datensätze (Tabelle kind) und kommen hier nie vor; keine E-Mail, kein Telefon.
// Das Bild ist ihr Profilbild. Der Abgleich legt es als Datei in die Ausgabe: Besucher rufen nie die Route der Plattform ab, und die Adresse verrät keine ID.

// Dateien der Profilbilder in der Ausgabe; der Abgleich löscht, was er nicht mehr braucht (neues Bild, Rolle weg, Konto weg)
export const PERSON_DATEI = /^website\/person-[0-9a-f]{16}\.jpg$/;

// Rollen mit Aussenwirkung (Stufenrollen, siehe schema.ts «rolle»); weitere Rollen kommen mit dem Rollenkatalog (#585)
export const AUSSENROLLEN = ["leitung", "stufenleitung"] as const;
const ROLLEN_SQL = sql.raw(AUSSENROLLEN.map((r) => `'${r}'`).join(", "));

// Hat die Person (in der Abfrage auf «user») eine Rolle mit Aussenwirkung in einer Stufe ihrer Abteilung? Das Konto eines Kindes nie, auch wenn eine Zuordnung dort stünde (Verteidigung in der Tiefe, die Routen vergeben ihm keine Rolle)
export const hatAussenrolle = sql<boolean>`(${keinKindKonto(user.id)} and exists (select 1 from person_tag as aussen_pt inner join tag as aussen_tag on aussen_tag.id = aussen_pt.tag_id where aussen_pt.user_id = ${user.id} and aussen_tag.typ = 'stufe' and aussen_tag.abteilung_id = ${user.abteilungId} and aussen_pt.rolle in (${ROLLEN_SQL})))`;

// IDs der Personen, die in Bausteinen «personen» stehen
export function personenIn(dokumente: Iterable<Seitendokument>): string[] {
  const ids = new Set<string>();
  for (const dok of dokumente) {
    for (const b of dok.bausteine as Baustein[]) {
      if (b.typ === "personen") {
        b.daten.eintraege.forEach((e) => ids.add(e.personId.toLowerCase()));
      }
    }
  }
  return [...ids];
}

// Anzeigename: der Cevi-Name, sonst der Vorname (das erste Wort des Namens im Konto); nie der ganze Name
export const anzeigename = (ceviName: string | null, name: string) =>
  ceviName?.trim() || name.trim().split(/\s+/)[0] || "";

const AKTIV = and(isNull(user.deaktiviertAm), sql`${user.banned} is not true`);

// Cevi-Name und Funktion, nie der Name im Konto: Wer keinen Cevi-Namen hat, erscheint auf der Website nicht, ein Kind-Konto nie
export const sichtbarePerson = and(
  AKTIV,
  isNotNull(user.ceviName),
  keinKindKonto(user.id),
);

// Die Rolle als Funktion im Leitungsteam einer Stufe
export const funktionsname = (rolle: string | null) =>
  rolle === "stufenleitung" ? "Stufenleitung" : "Leitung";

// Die Stufenleitung der Stufen-Tags in der Reihenfolge der Website: nach der Reihenfolge der Kontakte (null zuletzt) und dem Namen. Die Leitung erscheint im Leitungsteam nie (#902, Entscheid des Auftraggebers), sonst aber weiter mit Aussenrolle (Baustein «personen»). Einzige Quelle für die Website (ladeWebsitePersonen) und die Anzeige im Editor (GET /redaktion/leitungsteam); mitBild: mit den Bytes des Bildes (die Website), sonst ohne (der Editor braucht nur bildStand)
export function stufenteamZeilen(
  db: Pick<Db, "select">,
  abteilungId: string,
  stufenIds: string[],
  mitBild: boolean,
) {
  return db
    .select({
      tagId: personTag.tagId,
      userId: user.id,
      name: user.name,
      ceviName: user.ceviName,
      rolle: personTag.rolle,
      bild: mitBild ? profilbild.inhalt : sql<null>`null`,
      bildStand: profilbild.geaendertAm,
    })
    .from(personTag)
    .innerJoin(
      tag,
      and(
        eq(tag.id, personTag.tagId),
        eq(tag.typ, "stufe"),
        eq(tag.abteilungId, abteilungId),
      ),
    )
    .innerJoin(
      user,
      and(eq(user.id, personTag.userId), eq(user.abteilungId, abteilungId)),
    )
    .leftJoin(profilbild, eq(profilbild.userId, user.id))
    .where(
      and(
        inArray(personTag.tagId, stufenIds),
        eq(personTag.rolle, "stufenleitung"),
        AKTIV,
        keinKindKonto(user.id),
      ),
    )
    .orderBy(
      sql`${personTag.prioritaet} asc nulls last`,
      asc(user.name),
      asc(user.id),
    );
}

// Die Mitglieder jedes anderen Teams (Tag ohne Typ «stufe», zum Beispiel Vorstand oder Kasse) als einfache Liste, wie die Website sie zeigt: Cevi-Name und Rolle als Text, nach Reihenfolge der Kontakte (null zuletzt) und Name.
// Hier gilt bewusst nicht die Aussenrolle: Eine Funktionsgruppe hat keine Stufenrolle, ihre Rolle ist die Funktion (#776). Wer keine Rolle in der Gruppe hat (Eltern, Teilnehmende), erscheint nie, ein Kind-Konto ebenso nicht
export function teamZeilen(
  db: Pick<Db, "select">,
  abteilungId: string,
  tagIds: string[],
) {
  return db
    .select({
      tagId: personTag.tagId,
      userId: user.id,
      name: user.ceviName,
      funktion: personTag.rolle,
    })
    .from(personTag)
    .innerJoin(user, eq(user.id, personTag.userId))
    .where(
      and(
        inArray(personTag.tagId, tagIds),
        eq(user.abteilungId, abteilungId),
        isNotNull(personTag.rolle),
        sichtbarePerson,
      ),
    )
    .orderBy(
      sql`${personTag.prioritaet} asc nulls last`,
      asc(user.ceviName),
      asc(user.id),
    );
}

// Darf die Person (in der Abfrage auf «user») auf der Website erscheinen? Rolle mit Aussenwirkung und aktives Konto, wie ladeWebsitePersonen
export const aufWebsite = sql<boolean>`(${hatAussenrolle} and ${user.deaktiviertAm} is null and ${user.banned} is not true)`;

// Eine Abfrage je Art für alle Seiten des Laufs. ids: Personen der Bausteine «personen»; stufenIds: Stufen-Tags der Bausteine «leitungsteam».
// dateien: [Pfad in der Ausgabe, Bytes] je Bild
export async function ladeWebsitePersonen(
  db: Pick<Db, "select">,
  abteilungId: string,
  ids: string[],
  stufenIds: string[] = [],
): Promise<{
  personen: Map<string, WebsitePerson>;
  stufenteams: Map<string, StufenMitglied[]>;
  dateien: [string, Uint8Array][];
}> {
  const personen = new Map<string, WebsitePerson>();
  const stufenteams = new Map<string, StufenMitglied[]>();
  const dateien = new Map<string, Uint8Array>();
  // Der Name der Datei ist der Hash des Inhalts: ein neues Bild hat eine neue Adresse, und sie nennt keine Person
  const bildAdresse = (inhalt: Buffer | Uint8Array | null) => {
    if (!inhalt) return undefined;
    const bytes = new Uint8Array(inhalt);
    const pfad = `website/person-${createHash("sha256").update(bytes).digest("hex").slice(0, 16)}.jpg`;
    dateien.set(pfad, bytes);
    return `/${pfad}`;
  };
  if (ids.length > 0) {
    const zeilen = await db
      .select({
        id: user.id,
        name: user.name,
        ceviName: user.ceviName,
        bild: profilbild.inhalt,
      })
      .from(user)
      .leftJoin(profilbild, eq(profilbild.userId, user.id))
      .where(
        and(
          eq(user.abteilungId, abteilungId),
          inArray(user.id, ids),
          hatAussenrolle,
          AKTIV,
        ),
      );
    for (const z of zeilen) {
      const name = anzeigename(z.ceviName, z.name);
      if (name === "") continue;
      const bild = bildAdresse(z.bild);
      personen.set(z.id, { name, ...(bild && { bild }) });
    }
  }
  if (stufenIds.length > 0) {
    // Jede Stufe hat ein Team, auch ein leeres: Der Baustein bleibt dann leer, statt auf die Liste der Mitglieder auszuweichen
    for (const id of stufenIds) stufenteams.set(id, []);
    const zeilen = await stufenteamZeilen(db, abteilungId, stufenIds, true);
    for (const z of zeilen) {
      const name = anzeigename(z.ceviName, z.name);
      if (name === "") continue;
      const bild = bildAdresse(z.bild);
      stufenteams.get(z.tagId)!.push({
        name,
        funktion: funktionsname(z.rolle),
        ...(bild && { bild }),
      });
    }
  }
  return { personen, stufenteams, dateien: [...dateien] };
}
