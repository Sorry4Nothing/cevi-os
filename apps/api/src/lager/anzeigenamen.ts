import { sql } from "drizzle-orm";
import { bildUrlImLager } from "../bild.js";
import type { Db } from "../db/client.js";

// Anzeigenamen im Lager, aus zimmer.ts herausgelöst (#921): Der Sync-Kern braucht sie, ohne Tabellen und Suchquellen der Zimmer anzumelden

export type Anzeigeperson = {
  id: string;
  vorname: string;
  nachname: string;
  ceviName: string | null;
};

// Anzeigenamen für Aushänge und Türschilder (#385, benutzt von #405). Stufe 1: der Cevi-Name, sonst der Vorname. Ist der Name im ganzen Lager nicht eindeutig (ohne Beachtung der Gross- und Kleinschreibung), gilt für alle, die ihn teilen, Stufe 2: der Vorname. Bleibt er gleich, Stufe 3: Vorname und Anfangsbuchstabe des Nachnamens («Anna M.»). Weiter geht es nicht: Zwei gleiche Vornamen mit gleichem Anfangsbuchstaben behalten denselben Namen. Es wird so lange neu verglichen, bis sich keine Stufe mehr ändert, damit ein Vorname der Stufe 2 nie auf einen Cevi-Namen der Stufe 1 trifft
export function berechneAnzeigenamen(personen: Anzeigeperson[]) {
  const stufeVon = new Map(personen.map((p) => [p.id, 1]));
  const name = (p: Anzeigeperson, stufe: number) => {
    const roh =
      stufe === 1
        ? (p.ceviName ?? p.vorname)
        : stufe === 2
          ? p.vorname
          : p.nachname
            ? `${p.vorname} ${[...p.nachname][0]!.toUpperCase()}.`
            : p.vorname;
    return roh.trim();
  };
  for (let aenderung = true; aenderung;) {
    aenderung = false;
    const gruppen = new Map<string, Anzeigeperson[]>();
    for (const p of personen) {
      const schluessel = name(p, stufeVon.get(p.id)!).toLowerCase();
      gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), p]);
    }
    for (const gruppe of gruppen.values()) {
      if (gruppe.length < 2) continue;
      for (const p of gruppe) {
        const s = stufeVon.get(p.id)!;
        if (s < 3) {
          stufeVon.set(p.id, s + 1);
          aenderung = true;
        }
      }
    }
  }
  return new Map(personen.map((p) => [p.id, name(p, stufeVon.get(p.id)!)]));
}

// Die Anzeigenamen aller Teilnehmenden und Mitglieder des Lagers (Konten der Abteilung des Lagers, aktiv), in einer Abfrage: ID der teilnehmenden Person oder des Kontos -> Name. Mitglieder haben im Konto nur einen Namen: Der erste Teil ist der Vorname, der Rest der Nachname. Wer den Namen eines Lagers braucht (Aushang, Türschild, Listen), ruft diese Funktion einmal je Lager und nie je Person auf
export async function anzeigeNamenLager(
  db: Pick<Db, "execute">,
  lagerId: string,
  mitCeviNameTeilnehmer = true,
) {
  return (await anzeigeNamenUndBilder(db, lagerId, mitCeviNameTeilnehmer))
    .namen;
}

// Wie anzeigeNamenLager, dazu die Profilbild-Pfade der Konten (ID -> Pfad; nur Mitglieder dieses Lagers mit Bild, Regel von bildUrlImLager, nie Teilnehmende) aus derselben Abfrage: Antworten, die Personen nur als ID und Namen führen, brauchen so keine zweite Abfrage
export async function anzeigeNamenUndBilder(
  db: Pick<Db, "execute">,
  lagerId: string,
  // false: Der Cevi-Name der Teilnehmenden zählt nicht (wer teilnehmer.bearbeiten nicht hat, sieht ihn nirgends, #384); der Name fällt auf den Vornamen zurück. Die Cevi-Namen der Konten (Leitende) bleiben
  mitCeviNameTeilnehmer = true,
) {
  const zeilen = await db.execute<{
    id: string;
    vorname: string;
    nachname: string;
    ceviName: string | null;
    konto: boolean;
    bildUrl: string | null;
  }>(sql`
    select t.id, t.vorname, t.nachname, ${mitCeviNameTeilnehmer ? sql`t.cevi_name` : sql`null::text`} as "ceviName", false as konto, null::text as "bildUrl"
    from teilnehmer t
    where t.lager_id = ${lagerId}
    union all
    select u.id, u.name, '', u.cevi_name, true, ${bildUrlImLager(sql`u.id`, lagerId)}
    from lager_mitglied m
    join lager l on l.id = m.lager_id
    join "user" u on u.id = m.person_id and u.abteilung_id = l.abteilung_id
    where m.lager_id = ${lagerId} and u.deaktiviert_am is null and coalesce(u.banned, false) = false`);
  const namen = berechneAnzeigenamen(
    zeilen.map((z) => {
      if (!z.konto) return z;
      const [vorname = "", ...rest] = z.vorname.trim().split(/\s+/);
      return {
        ...z,
        vorname: vorname || z.vorname,
        nachname: rest.join(" "),
      };
    }),
  );
  const bilder = new Map(
    zeilen.flatMap((z) => (z.bildUrl ? [[z.id, z.bildUrl] as const] : [])),
  );
  return { namen, bilder };
}
