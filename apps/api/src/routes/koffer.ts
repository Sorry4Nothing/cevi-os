import { and, asc, eq, exists, inArray, isNull, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { routePath } from "hono/route";
import { z } from "zod";
import type {
  AktivitaetSenke,
  AktivitaetVariablen,
} from "../aktivitaet-middleware.js";
import {
  bereichVon,
  gesperrt,
  type SchalterZustand,
} from "../bereichsschalter.js";
import { clientIp } from "../client-ip.js";
import type { Db } from "../db/client.js";
import {
  lager,
  lagerMitglied,
  plattformEntwickler,
  user,
} from "../db/schema.js";
import { eingabe } from "../eingabe.js";
import { erstelleBegrenzung } from "../fotos/begrenzung.js";
import { keinKindKonto } from "../kind-konto.js";
import { ladeAlleKontakte } from "../lager/lagerinfos.js";
import { pruefeKofferSchluessel } from "../koffer.js";
import { log } from "../log.js";

// Schnittstelle der Outpost-Koffer (#932), unter /api/v1/koffer und vor der Sitzung eingehängt (app.ts): Hier zählt nur der Geräteschlüssel (Authorization: Bearer), nie ein Cookie; anderswo zählt der Schlüssel nie. Nur lesend, jede Abfrage auf die Abteilung des Schlüssels begrenzt, genau die Felder des Vertrags mit dem Koffer.

// Obergrenzen der Listen. Nie abschneiden: Der Koffer hält fehlende Einträge für weggefallen. Darüber antwortet die Route 409 LISTE_ZU_GROSS
export const KOFFER_MAX = {
  personen: 5000,
  lager: 200,
  mitglieder: 500,
  notfallkontakte: 100,
};
// Je Adresse (auch Fehlversuche) und je Schlüssel; ein Abgleich braucht 2 Anfragen und eine je Lager
export const KOFFER_ANFRAGEN = { max: 120, fensterMs: 15 * 60 * 1000 };

const ABGEWIESEN = {
  code: "KOFFER_SCHLUESSEL_UNGUELTIG",
  message: "Geräteschlüssel fehlt oder ist ungültig",
};
const ZU_GROSS = {
  code: "LISTE_ZU_GROSS",
  message: "Die Liste ist grösser als erlaubt",
};

type Env = {
  Variables: AktivitaetVariablen & {
    koffer: { id: string; abteilungId: string; name: string };
  };
};

export function erstelleKofferRouten({
  db,
  schalter,
  aktivitaet,
}: {
  db: Db;
  schalter: SchalterZustand;
  aktivitaet?: AktivitaetSenke;
}) {
  const jeAdresse = erstelleBegrenzung(KOFFER_ANFRAGEN);
  const jeSchluessel = erstelleBegrenzung(KOFFER_ANFRAGEN);

  // Konten, die auf einen Koffer dieser Abteilung dürfen: die eigenen und alle Entwickler, nie gesperrt, deaktiviert oder das Konto eines Kindes. Gilt für die Personen und für die Mitglieder, damit eine gesperrte Person am Koffer auch keine Lagerrolle behält
  const aufDemKoffer = (abteilungId: string) =>
    and(
      isNull(user.deaktiviertAm),
      sql`${user.banned} is not true`,
      keinKindKonto(user.id),
      or(eq(user.abteilungId, abteilungId), istEntwicklerKonto()),
    );
  const istEntwicklerKonto = () =>
    exists(
      db
        .select({ eins: sql`1` })
        .from(plattformEntwickler)
        .where(eq(plattformEntwickler.userId, user.id)),
    );
  // Lager der Abteilung, die der Koffer laden kann
  const offeneLager = (abteilungId: string) =>
    and(
      eq(lager.abteilungId, abteilungId),
      inArray(lager.status, ["entwurf", "aktiv"]),
    );

  // Ein Lager der Abteilung, das der Koffer laden kann; sonst 404 (fremd, geschlossen und unbekannt sehen gleich aus)
  const ladeOffenesLager = async (abteilungId: string, id: string) => {
    const [ziel] = await db
      .select({ id: lager.id })
      .from(lager)
      .where(and(eq(lager.id, id), offeneLager(abteilungId)));
    if (!ziel) throw new HTTPException(404);
    return ziel;
  };

  const zugang = createMiddleware<Env>(async (c, next) => {
    // Ohne Schlüssel-ID, wenn schon die Adresse zu oft anfragt: Dann wird der Schlüssel nicht geprüft
    const zuViele = (schluesselId?: string) => {
      log(c, {
        ereignis: "koffer",
        ergebnis: "begrenzt",
        route: routePath(c, -1),
        status: 429,
        schluesselId,
      });
      c.header("Retry-After", String(KOFFER_ANFRAGEN.fensterMs / 1000));
      return c.json(
        { code: "ZU_VIELE_ANFRAGEN", message: "Zu viele Anfragen" },
        429,
      );
    };
    const ip = clientIp(c.req.header("x-forwarded-for"));
    if (!jeAdresse(ip ?? "unbekannt")) return zuViele();
    const ergebnis = await pruefeKofferSchluessel(
      db,
      /^Bearer (\S+)$/.exec(c.req.header("Authorization") ?? "")?.[1],
    );
    // Jede Abfrage und jeder Fehlversuch, nie mit dem Schlüssel (SR-50, SR-52)
    const protokolliere = (status: number) => {
      const koffer = "koffer" in ergebnis ? ergebnis.koffer : undefined;
      log(c, {
        ereignis: "koffer",
        ergebnis: ergebnis.ok ? "abfrage" : ergebnis.grund,
        route: routePath(c, -1),
        status,
        schluesselId: koffer?.id,
      });
      aktivitaet?.erfasse({
        zeit: new Date(),
        ...(ergebnis.ok
          ? {
              art: "system",
              akteur: "system",
              aktion: "koffer_abfrage",
              beschreibung: `Koffer «${koffer!.name}» hat Daten abgefragt`,
            }
          : {
              art: "sicherheit",
              akteur: "anonym",
              aktion: "(koffer abgewiesen)",
              fehlerCode: `KOFFER_${ergebnis.grund.toUpperCase()}`,
              anzahl: 1,
            }),
        abteilungId: koffer?.abteilungId,
        objektTyp: koffer && "koffer_schluessel",
        objektId: koffer?.id,
        methode: c.req.method,
        bereich: "koffer",
        status,
        ergebnis: status < 400 ? "erfolg" : "fehler",
        herkunft: aktivitaet.herkunft(ip),
        anfrageId: c.get("requestId"),
      });
    };
    if (!ergebnis.ok) {
      protokolliere(401);
      c.header("WWW-Authenticate", "Bearer");
      return c.json(ABGEWIESEN, 401);
    }
    if (!jeSchluessel(ergebnis.koffer.id)) {
      return zuViele(ergebnis.koffer.id);
    }
    c.set("koffer", ergebnis.koffer);
    // Die Informationssperre (#425) gilt auch für das Gerät; die Wartung lässt Lesen zu
    const sperre = schalter.trifft(
      ergebnis.koffer.abteilungId,
      bereichVon(c.req.path),
      "sperre",
    );
    if (sperre) {
      protokolliere(423);
      return c.json(gesperrt(sperre.bereich), 423);
    }
    await next();
    protokolliere(c.res.status);
  });

  return (
    new Hono<Env>()
      .use("*", zugang)
      .get("/personen", async (c) => {
        const personen = await db
          .select({
            id: user.id,
            name: user.name,
            ceviName: user.ceviName,
            entwickler: sql<boolean>`${istEntwicklerKonto()}`,
          })
          .from(user)
          .where(aufDemKoffer(c.get("koffer").abteilungId))
          .orderBy(asc(user.name), asc(user.id))
          .limit(KOFFER_MAX.personen + 1);
        if (personen.length > KOFFER_MAX.personen) return c.json(ZU_GROSS, 409);
        return c.json({ stand: new Date().toISOString(), personen });
      })
      .get("/lager", async (c) => {
        const zeilen = await db
          .select({
            id: lager.id,
            titel: lager.titel,
            von: lager.von,
            bis: lager.bis,
            ort: lager.ort,
            adresse: lager.adresse,
          })
          .from(lager)
          .where(offeneLager(c.get("koffer").abteilungId))
          .orderBy(asc(lager.von), asc(lager.id))
          .limit(KOFFER_MAX.lager + 1);
        if (zeilen.length > KOFFER_MAX.lager) return c.json(ZU_GROSS, 409);
        return c.json(zeilen);
      })
      .get(
        "/lager/:id/mitglieder",
        eingabe("param", z.strictObject({ id: z.uuid() })),
        async (c) => {
          const { abteilungId } = c.get("koffer");
          const ziel = await ladeOffenesLager(
            abteilungId,
            c.req.valid("param").id,
          );
          const zeilen = await db
            .select({
              personId: lagerMitglied.personId,
              rolle: lagerMitglied.rolle,
              sanitaet: lagerMitglied.sanitaet,
            })
            .from(lagerMitglied)
            .innerJoin(user, eq(user.id, lagerMitglied.personId))
            .where(
              and(
                eq(lagerMitglied.lagerId, ziel.id),
                aufDemKoffer(abteilungId),
              ),
            )
            .orderBy(asc(lagerMitglied.personId))
            .limit(KOFFER_MAX.mitglieder + 1);
          if (zeilen.length > KOFFER_MAX.mitglieder) {
            return c.json(ZU_GROSS, 409);
          }
          return c.json(zeilen);
        },
      )
      // Notfall-Kontakte wie in der Notfall-Ansicht des Lagers (erfasste Kontakte, dann Ressort «si»), nur mit Funktion, Name und Nummer. Info-Abschnitte, Notrufnummern, Kartenlink und Koordinaten gehören nie dazu. Die Nummern stehen nie im Log
      .get(
        "/lager/:id/notfallkontakte",
        eingabe("param", z.strictObject({ id: z.uuid() })),
        async (c) => {
          const { abteilungId } = c.get("koffer");
          const ziel = await ladeOffenesLager(
            abteilungId,
            c.req.valid("param").id,
          );
          const kontakte = await ladeAlleKontakte(db, ziel.id);
          // Wer am Koffer nie erscheint (Kind, gesperrt, deaktiviert, fremde Abteilung), erscheint auch als Kontakt nicht
          const personIds = [
            ...new Set(
              kontakte.flatMap((k) => (k.personId ? [k.personId] : [])),
            ),
          ];
          const erlaubt = new Set(
            personIds.length === 0
              ? []
              : (
                  await db
                    .select({ id: user.id })
                    .from(user)
                    .where(
                      and(
                        inArray(user.id, personIds),
                        aufDemKoffer(abteilungId),
                      ),
                    )
                ).map((p) => p.id),
          );
          const liste = kontakte
            .filter((k) => !k.personId || erlaubt.has(k.personId))
            .map((k) => ({
              funktion: k.funktion,
              name: k.name || null,
              telefon: k.telefon,
            }));
          if (liste.length > KOFFER_MAX.notfallkontakte) {
            return c.json(ZU_GROSS, 409);
          }
          return c.json(liste);
        },
      )
      // Alles andere endet hier: Es fiele sonst zur Sitzung durch
      .all("*", () => {
        throw new HTTPException(404);
      })
  );
}
