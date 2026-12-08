import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { bildUrlImLager } from "../../bild.js";
import type { Db } from "../../db/client.js";
import { eingabe } from "../../eingabe.js";
import { darf, lagerZugriff, type LagerEnv } from "../../lager/policy.js";
import { anzeigeNamenLager } from "../../lager/zimmer.js";

const lagerPfad = z.strictObject({ id: z.uuid() });
const MAX = 500;

// Mitglieder des Lagers ohne Abteilungsleitung (#520), für Namen und Auswahllisten der Apps (Schichtplan, Diensttausch, Gruppen, Einkäufer, Tageschef). Pro Person nur: ID, Anzeigename, Profilbild (bildUrl, null ohne Bild), Rolle und die Kürzel ihrer Ressorts (zugeordnet, Leitung oder Stellvertretung); nie Cevi-Name ohne Recht (Regel von anzeigeNamenLager), keine Telefonnummer, keine E-Mail.
// Wer sieht wen: Recht einteilung.lesen wie bei Zimmern, Gruppen und Schichtplan; wer es hat, sieht alle aktiven Mitglieder. Zwei Abfragen, unabhängig von der Zahl der Mitglieder
export function erstelleMitgliederRouten({ db }: { db: Db }) {
  return new Hono<LagerEnv>().get(
    "/:id/mitglieder",
    lagerZugriff(db, { recht: "einteilung.lesen" }),
    eingabe("param", lagerPfad),
    async (c) => {
      const zugriff = c.get("lager");
      const lagerId = zugriff.lager.id;
      const [zeilen, namen] = await Promise.all([
        db.execute<{
          id: string;
          rolle: string;
          bildUrl: string | null;
          ressorts: string[];
        }>(sql`
          select m.person_id as id, m.rolle, ${bildUrlImLager(sql`m.person_id`, lagerId)} as "bildUrl",
            coalesce((
              select array_agg(distinct r.kuerzel order by r.kuerzel) from ressort r
              where r.lager_id = m.lager_id
                and (r.id = m.ressort_id or r.leitung_person_id = m.person_id or r.stv_person_id = m.person_id)
            ), '{}') as ressorts
          from lager_mitglied m
          join "user" u on u.id = m.person_id and u.abteilung_id = ${zugriff.lager.abteilungId}
            and u.deaktiviert_am is null and coalesce(u.banned, false) = false
          where m.lager_id = ${lagerId}
          limit ${MAX}`),
        anzeigeNamenLager(db, lagerId, darf(zugriff, "teilnehmer.bearbeiten")),
      ]);
      return c.json({
        mitglieder: zeilen
          .flatMap((z) => {
            const name = namen.get(z.id);
            return name
              ? [
                  {
                    personId: z.id,
                    name,
                    bildUrl: z.bildUrl,
                    rolle: z.rolle,
                    ressorts: z.ressorts,
                  },
                ]
              : [];
          })
          .sort((a, b) => a.name.localeCompare(b.name, "de")),
      });
    },
  );
}
