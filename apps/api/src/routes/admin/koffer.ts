import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { Db } from "../../db/client.js";
import { kofferSchluessel } from "../../db/schema.js";
import { eingabe } from "../../eingabe.js";
import {
  kofferSchluesselDerAbteilung,
  verlaengereKofferSchluessel,
  widerrufeKofferSchluessel,
} from "../../koffer.js";
import type { Person } from "../../rechte.js";
import { verlange } from "../../rechtemodell/darf.js";

// Koffer-Schlüssel in der Verwaltung (#937): ansehen, verlängern, widerrufen. Nur mit dem festen Recht «koffer.verwalten» (Abteilungsleitung und Entwickler, mit zweitem Faktor). Keine Route erzeugt einen Schlüssel oder gibt Schlüssel oder Hash heraus.
const pfad = z.strictObject({ id: z.uuid() });

const WIDERRUFEN = {
  code: "KOFFER_SCHLUESSEL_WIDERRUFEN",
  message: "Dieser Schlüssel ist widerrufen und lässt sich nicht verlängern.",
} as const;

export function erstelleAdminKofferRouten({ db }: { db: Db }) {
  // In SQL auf die Abteilung der Sitzung gefiltert: fremde wie unbekannte IDs sind 404, erst danach zählt das Recht
  async function pruefeZiel(person: Person, id: string) {
    const [ziel] = await db
      .select({ id: kofferSchluessel.id })
      .from(kofferSchluessel)
      .where(
        and(
          eq(kofferSchluessel.id, id),
          eq(kofferSchluessel.abteilungId, person.abteilungId),
        ),
      );
    if (!ziel) throw new HTTPException(404);
    await verlange(db, person, "koffer.verwalten");
  }

  return new Hono<{ Variables: { person: Person } }>()
    .get("/", async (c) => {
      const person = c.get("person");
      await verlange(db, person, "koffer.verwalten");
      c.header("Cache-Control", "private, no-store");
      return c.json({
        schluessel: await kofferSchluesselDerAbteilung(db, person.abteilungId),
      });
    })
    .post("/:id/verlaengern", eingabe("param", pfad), async (c) => {
      const person = c.get("person");
      const { id } = c.req.valid("param");
      await pruefeZiel(person, id);
      const neu = await verlaengereKofferSchluessel(db, id, person.id);
      return neu ? c.json(neu) : c.json(WIDERRUFEN, 409);
    })
    .post("/:id/widerrufen", eingabe("param", pfad), async (c) => {
      const person = c.get("person");
      const { id } = c.req.valid("param");
      await pruefeZiel(person, id);
      // Schon widerrufen: dasselbe Ergebnis, kein zweiter Eintrag im Audit-Log
      await widerrufeKofferSchluessel(db, id, person.id);
      return c.body(null, 204);
    });
}
