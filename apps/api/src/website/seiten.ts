import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { TEAM_ROLLE } from "../bearbeiten.js";
import type { Db } from "../db/client.js";
import { abteilung, bearbeiter, personTag, seite, tag } from "../db/schema.js";
import {
  BEREICH_RECHTE,
  PLATTFORM_RECHT_NAMEN,
  plattformRechtSql,
} from "../plattform.js";
import { siehtAlles, type Person } from "../rechte.js";
import { darfEines } from "../rechtemodell/darf.js";
import { rechteModus } from "../rechtemodell/modus.js";
import { ladeRechteSatz } from "../rechtemodell/satz.js";

// Eine veröffentlichte Seite, deren Entwurf vom veröffentlichten Stand abweicht: «Veröffentlichen» brächte etwas Neues. Die Übersicht zählt damit, die Liste der Seiten filtert damit (#894)
export const hatAenderungenSql = sql<boolean>`(${seite.veroeffentlichteVersionId} is not null and ${seite.entwurf} is not null and ${seite.entwurf} is distinct from (select v.inhalt from seite_version v where v.id = ${seite.veroeffentlichteVersionId}))`;

// Ein Pfadstück der Adresse: a-z, 0-9 und «-» (die Datenbank prüft dasselbe mit CHECK)
export const adresseSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);
export const MAX_TIEFE = 5;
// Auf der obersten Ebene gehören diese Adressen der API, der Verwaltung und den Dateien der Website; Unterseiten dürfen sie tragen.
// «sitemap.xml», «robots.txt» und «.well-known» scheitern schon am Format, stehen hier aber mit, damit die Liste die Regel nennt
export const RESERVIERTE_ADRESSEN: readonly string[] = [
  "api",
  "admin",
  "health",
  "datenschutz",
  "konto-loeschen",
  "support",
  "website",
  "anmelden",
  "medien",
  "ical",
  // Die Seiten für Termine und Anlässe (#530)
  "termine",
  "anlass",
  // Termin mit Antwort je Kind und Mein Konto (#671)
  "termin",
  "konto",
  // Die feste Datenschutzseite für Cevi OS (#712)
  "datenschutz-cevi-os",
  "sitemap.xml",
  "robots.txt",
  ".well-known",
];

export type SeitenKnoten = {
  id: string;
  elternId: string | null;
  adresse: string;
  reihenfolge: number;
  tagId: string | null;
};
export type Knoten = Map<string, SeitenKnoten>;

// Ketten über elternId, wie viele Schritte höchstens: Eine kaputte Zeile in der Datenbank darf nie eine Endlosschleife machen
const SCHUTZ = 100;

// Adressen von der Wurzel bis zur Seite; leer, wenn die Seite fehlt
export function adressenVon(knoten: Knoten, id: string): string[] {
  const kette: string[] = [];
  for (
    let k = knoten.get(id), n = 0;
    k && n < SCHUTZ;
    k = k.elternId ? knoten.get(k.elternId) : undefined, n++
  ) {
    kette.unshift(k.adresse);
  }
  return kette;
}

// Ebenen von der Wurzel bis zur Seite (Wurzelseite = 1)
export const tiefeVon = (knoten: Knoten, id: string) =>
  adressenVon(knoten, id).length;

// Ebenen im Teilbaum unter der Seite, sie selbst eingerechnet
export function hoeheVon(knoten: Knoten, id: string, n = 0): number {
  if (n >= SCHUTZ) return n;
  let tiefste = 0;
  for (const k of knoten.values()) {
    if (k.elternId === id)
      tiefste = Math.max(tiefste, hoeheVon(knoten, k.id, n + 1));
  }
  return tiefste + 1;
}

// Hängt «id» unter «elternId» (null = Wurzel; id undefined = neue Seite), ohne Zyklus und höchstens MAX_TIEFE Ebenen?
export function pruefeLage(
  knoten: Knoten,
  id: string | undefined,
  elternId: string | null,
): "ok" | "zyklus" | "zu_tief" {
  if (id !== undefined && elternId !== null) {
    // Zyklus: Die Seite ist selbst oder ein Vorfahre der neuen Elternseite
    const vorfahren = new Set<string>();
    for (
      let k = knoten.get(elternId), n = 0;
      k && n < SCHUTZ;
      k = k.elternId ? knoten.get(k.elternId) : undefined, n++
    ) {
      vorfahren.add(k.id);
    }
    if (vorfahren.has(id)) return "zyklus";
  }
  const oben = elternId === null ? 0 : tiefeVon(knoten, elternId);
  const unten = id === undefined ? 1 : hoeheVon(knoten, id);
  return oben + unten > MAX_TIEFE ? "zu_tief" : "ok";
}

// Die beiden Wege zum Zugang ohne Amt, als SQL-Bedingung: eine Zeile in «bearbeiter» für Seiten (auf die Person oder einen Tag, den sie trägt) und die Verantwortung für ein Team (#352)
const bearbeiterZugang = (person: Person) =>
  sql`exists (select 1 from ${bearbeiter} where ${bearbeiter.abteilungId} = ${person.abteilungId} and ${bearbeiter.objektTyp} = 'seite' and (${bearbeiter.userId} = ${person.id} or ${bearbeiter.tagId} in (select ${personTag.tagId} from ${personTag} inner join ${tag} on ${tag.id} = ${personTag.tagId} and ${tag.abteilungId} = ${person.abteilungId} where ${personTag.userId} = ${person.id})))`;
const teamZugang = (person: Person) =>
  sql`exists (select 1 from ${personTag} inner join ${tag} on ${tag.id} = ${personTag.tagId} where ${personTag.userId} = ${person.id} and lower(${personTag.rolle}) = ${TEAM_ROLLE} and ${tag.typ} = 'team' and ${tag.abteilungId} = ${person.abteilungId})`;

// Zugang zur Verwaltung der Website (Namensraum /api/v1/redaktion): Abteilungsleitung, Stufenleitung, ein Plattformrecht des Bereichs (BEREICH_RECHTE: Seiten, Medien, Weiterleitungen, Vorlagen; Rolle Webmaster, Entwickler), Verantwortliche eines Teams (#352) oder eine Zeile in «bearbeiter» für Seiten (auf die Person oder einen Tag, den sie trägt).
// Das Recht an einer einzelnen Seite prüft darfBearbeiten, das an Medien, Weiterleitungen, Vorlagen und am Anlegen die Route selbst (verlange, rechtemodell/darf.ts); dies ist nur die Tür.
// Seit #648 öffnen auch die Rechte aus Plattform- und Gruppenrollen die Tür (darfEines); der alte Weg zählt bis zum Modus «neu» weiter, dort trägt der Rechtesatz alles (Stufenleitung, Zeilen in «bearbeiter», Verantwortliche des Teams)
export async function hatWebsiteZugang(db: Db, person: Person) {
  if (rechteModus() !== "neu" && (await hatWebsiteZugangAlt(db, person))) {
    return true;
  }
  return darfEines(db, person, BEREICH_RECHTE);
}

async function hatWebsiteZugangAlt(db: Db, person: Person) {
  if (
    siehtAlles(person) ||
    person.rollen.some((r) => r.typ === "stufenleitung")
  ) {
    return true;
  }
  const [zeile] = await db
    .select({
      ok: sql<boolean>`${plattformRechtSql(person, BEREICH_RECHTE)} or ${bearbeiterZugang(person)} or ${teamZugang(person)}`,
    })
    .from(abteilung)
    .where(eq(abteilung.id, person.abteilungId));
  return zeile?.ok === true;
}

// Hat die Person ein erweitertes Recht (#423)? Das sind die Abteilungsleitung, jede Plattformrolle mit einem Recht (und der Entwickler), eine Zeile in «bearbeiter» und die Verantwortung für ein Team. Einfach ist nur das Amt der Stufenleitung an der eigenen Stufenseite: Wer sonst nichts hat, braucht keinen zweiten Faktor.
// Eine Abfrage für den alten Weg, eine für den Rechtesatz; sie entfallen für die Abteilungsleitung und für Personen, die den zweiten Faktor schon haben (der Aufrufer prüft das zuerst). Seit #648 zählen auch die Rechte aus Plattform- und Gruppenrollen (im Modus «neu» alle Quellen des Satzes): Das Recht muss den zweiten Faktor verlangen, die Stufenleitung an der eigenen Stufenseite nicht
export async function hatErweitertesRecht(db: Db, person: Person) {
  if (person.abteilungsleitung) return true;
  if (rechteModus() !== "neu" && (await hatErweitertesRechtAlt(db, person))) {
    return true;
  }
  const satz = await ladeRechteSatz(db, person);
  const neu = rechteModus() === "neu";
  return PLATTFORM_RECHT_NAMEN.some(
    (r) => (neu ? satz.hat(r) : satz.ausRollen(r)) && satz.braucht2Faktor(r),
  );
}

async function hatErweitertesRechtAlt(db: Db, person: Person) {
  const [zeile] = await db
    .select({
      ok: sql<boolean>`${plattformRechtSql(person, PLATTFORM_RECHT_NAMEN)} or ${bearbeiterZugang(person)} or ${teamZugang(person)}`,
    })
    .from(abteilung)
    .where(eq(abteilung.id, person.abteilungId));
  return zeile?.ok === true;
}
