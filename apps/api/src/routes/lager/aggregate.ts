import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { Db } from "../../db/client.js";
import { eingabe } from "../../eingabe.js";
import {
  ladeHeute,
  ladeMeineWoche,
  ladeStart,
  ladeWidget,
} from "../../lager/aggregate.js";
import { lagerZugriff, type LagerEnv } from "../../lager/policy.js";
import type { Wetterdienst } from "../../lager/wetter-openmeteo.js";

const lagerPfad = z.strictObject({ id: z.uuid() });

// Aggregate «Heute», «Meine Woche» und Start des Lagers (#395, #919), Beschreibung in lager/aggregate.ts. Nur lesend: jeder Teil folgt dem Leserecht seiner Quelle; fehlt der Rolle jeder Teil von «Heute» oder «Meine Woche», ist es 403. Der Start braucht start.lesen. jetzt und wetter spritzt die Fabrik ein (Tests: feste Zeit, keine Abrufe ins Netz)
export function erstelleAggregateRouten({
  db,
  wetter,
  jetzt,
}: {
  db: Db;
  wetter: Wetterdienst;
  jetzt: () => Date;
}) {
  const zugriff = lagerZugriff(db);

  return (
    new Hono<LagerEnv>()
      .get("/:id/heute", zugriff, eingabe("param", lagerPfad), async (c) => {
        const antwort = await ladeHeute(db, c.get("lager"), jetzt(), wetter);
        if (!antwort) throw new HTTPException(403);
        return c.json(antwort);
      })
      .get(
        "/:id/meine-woche",
        zugriff,
        eingabe("param", lagerPfad),
        async (c) => {
          const antwort = await ladeMeineWoche(db, c.get("lager"), jetzt());
          if (!antwort) throw new HTTPException(403);
          return c.json(antwort);
        },
      )
      .get(
        "/:id/start",
        lagerZugriff(db, { recht: "start.lesen" }),
        eingabe("param", lagerPfad),
        async (c) => c.json(await ladeStart(db, c.get("lager"), jetzt())),
      )
      // Kompakter Stand für die Widgets (#848, #871): Zahlen und genau die Texte von W3 und W4, jeder Teil mit dem Leserecht seiner Quelle
      .get("/:id/widget", zugriff, eingabe("param", lagerPfad), async (c) =>
        c.json(await ladeWidget(db, c.get("lager"), jetzt())),
      )
  );
}
