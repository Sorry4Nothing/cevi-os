import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { verbindeDatenbank } from "../datenbank.js";
import { erstelleDb } from "../db/client.js";
import { abteilung } from "../db/schema.js";
import {
  erzeugeKofferSchluessel,
  KOFFER_TAGE_MAX,
  listeKofferSchluessel,
  widerrufeKofferSchluessel,
} from "../koffer.js";

// Geräteschlüssel der Outpost-Koffer (#932): nur hier, nie über eine Route oder die Oberfläche. Auf dem Server immer mit «docker compose exec», nie «run»: Die Ausgabe von «run» steht 14 Tage im journald (docs/betrieb.md, «Outpost-Koffer»).
const VERWENDUNG = `Verwendung: npm run koffer:schluessel -w apps/api -- erzeugen --abteilung "<Name>" --name "<Koffer>" --tage <1-${KOFFER_TAGE_MAX}>
            npm run koffer:schluessel -w apps/api -- liste
            npm run koffer:schluessel -w apps/api -- widerrufen --id <ID>`;

const argumenteSchema = z.discriminatedUnion("aktion", [
  z.strictObject({
    aktion: z.literal("erzeugen"),
    abteilung: z.string().trim().min(1),
    // Bezeichnung des Geräts, nie der Name einer Person
    name: z.string().trim().min(1).max(60),
    tage: z.coerce.number().int().min(1).max(KOFFER_TAGE_MAX),
  }),
  z.strictObject({ aktion: z.literal("liste") }),
  z.strictObject({ aktion: z.literal("widerrufen"), id: z.uuid() }),
]);

// Die Meldung eines parseArgs-Fehlers nie ausgeben: Sie wiederholt ein positionales Argument
function leseArgumente() {
  try {
    const { values, positionals } = parseArgs({
      options: {
        abteilung: { type: "string" },
        name: { type: "string" },
        tage: { type: "string" },
        id: { type: "string" },
      },
      strict: true,
      allowPositionals: true,
    });
    const [aktion, ...rest] = positionals;
    if (rest.length > 0) return null;
    return argumenteSchema.safeParse({ aktion, ...values }).data ?? null;
  } catch {
    return null;
  }
}

const argumente = leseArgumente();
if (!argumente) {
  console.error(VERWENDUNG);
  process.exitCode = 1;
} else {
  const url = process.env.DATABASE_URL;
  // Nur der Name: Die URL kann ein Passwort enthalten
  if (!url) throw new Error("Fehlende Umgebungsvariable: DATABASE_URL");
  const sql = verbindeDatenbank(url);
  try {
    const db = erstelleDb(sql);
    if (argumente.aktion === "liste") {
      for (const z of await listeKofferSchluessel(db)) {
        const stand = z.widerrufenAm
          ? "widerrufen"
          : z.ablaufAm <= new Date()
            ? "abgelaufen"
            : "gültig";
        console.log(
          `${z.id}  ${stand}  bis ${z.ablaufAm.toISOString().slice(0, 10)}  «${z.name}» (${z.abteilung})`,
        );
      }
    } else if (argumente.aktion === "widerrufen") {
      if (await widerrufeKofferSchluessel(db, argumente.id)) {
        console.log("Der Schlüssel ist widerrufen und gilt ab sofort nicht.");
      } else {
        console.error("Kein gültiger Schlüssel mit dieser ID.");
        process.exitCode = 1;
      }
    } else {
      const treffer = await db
        .select({ id: abteilung.id })
        .from(abteilung)
        .where(eq(abteilung.name, argumente.abteilung));
      if (treffer.length !== 1) {
        console.error(
          `Keine eindeutige Abteilung mit dem Namen «${argumente.abteilung}».`,
        );
        process.exitCode = 1;
      } else {
        const neu = await erzeugeKofferSchluessel(db, {
          abteilungId: treffer[0]!.id,
          name: argumente.name,
          tage: argumente.tage,
        });
        console.log(
          `Schlüssel (nur jetzt sichtbar, auf dem Koffer eintragen):\n${neu.schluessel}\nID: ${neu.id}\nGültig bis: ${neu.ablaufAm.toISOString()}`,
        );
      }
    }
  } finally {
    await sql.end();
  }
}
