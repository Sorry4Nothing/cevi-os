import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "./db/client.js";
import { abteilung, auditLog, kofferSchluessel } from "./db/schema.js";

// Geräteschlüssel der Outpost-Koffer (#932): ein Gerät, nie eine Person und nie eine Sitzung. Erzeugen kann nur die Kommandozeile (cli/koffer-schluessel.ts); verlängern und widerrufen auch die Abteilungsleitung in der Verwaltung (routes/admin/koffer.ts, #937).
// Wie beim Kalender-Token (termine/ical-token.ts): 256 Bit Zufall, in der Datenbank nur der SHA-256-Hash. Dieses Modul loggt nichts; den Klartext gibt nur erzeugeKofferSchluessel() zurück.
// Das API-Key-Plugin von better-auth (@better-auth/api-key) bindet Schlüssel an ein Konto oder eine Organisation seines Plugins; eine Abteilung ist beides nicht.

// Das Präfix macht einen versehentlich eingecheckten Schlüssel für Suchläufe erkennbar
export const KOFFER_SCHLUESSEL_FORMAT = /^cvk_[A-Za-z0-9_-]{43}$/;
export const KOFFER_TAGE_MAX = 730;
// So viele Tage vor dem Ablauf gilt ein Schlüssel als «läuft bald ab» (Verwaltung und «Jetzt zu tun»)
export const KOFFER_WARN_TAGE = 30;

const hashVon = (schluessel: string) =>
  createHash("sha256").update(schluessel).digest("hex");

export async function erzeugeKofferSchluessel(
  db: Db,
  {
    abteilungId,
    name,
    tage,
  }: { abteilungId: string; name: string; tage: number },
) {
  if (!Number.isInteger(tage) || tage < 1 || tage > KOFFER_TAGE_MAX) {
    throw new RangeError(`tage: 1 bis ${KOFFER_TAGE_MAX}`);
  }
  const schluessel = `cvk_${randomBytes(32).toString("base64url")}`;
  return db.transaction(async (tx) => {
    const [neu] = await tx
      .insert(kofferSchluessel)
      .values({
        abteilungId,
        name,
        schluesselHash: hashVon(schluessel),
        ablaufAm: sql`now() + make_interval(days => ${tage})`,
      })
      .returning({
        id: kofferSchluessel.id,
        ablaufAm: kofferSchluessel.ablaufAm,
      });
    await tx.insert(auditLog).values({
      abteilungId,
      akteurId: "cli",
      aktion: "koffer_schluessel_erzeugt",
      zielTyp: "koffer_schluessel",
      zielId: neu!.id,
    });
    return { id: neu!.id, ablaufAm: neu!.ablaufAm, schluessel };
  });
}

// false: unbekannt oder schon widerrufen
export async function widerrufeKofferSchluessel(
  db: Db,
  id: string,
  akteurId = "cli",
) {
  return db.transaction(async (tx) => {
    const [weg] = await tx
      .update(kofferSchluessel)
      .set({ widerrufenAm: sql`now()` })
      .where(
        and(eq(kofferSchluessel.id, id), isNull(kofferSchluessel.widerrufenAm)),
      )
      .returning({ abteilungId: kofferSchluessel.abteilungId });
    if (!weg) return false;
    await tx.insert(auditLog).values({
      abteilungId: weg.abteilungId,
      akteurId,
      aktion: "koffer_schluessel_widerrufen",
      zielTyp: "koffer_schluessel",
      zielId: id,
    });
    return true;
  });
}

// Derselbe Schlüssel, neues Ablaufdatum ab jetzt: Auf dem Koffer ist nichts zu tun. null: widerrufen (oder unbekannt), das bleibt so
export async function verlaengereKofferSchluessel(
  db: Db,
  id: string,
  akteurId: string,
) {
  return db.transaction(async (tx) => {
    const [neu] = await tx
      .update(kofferSchluessel)
      .set({ ablaufAm: sql`now() + make_interval(days => ${KOFFER_TAGE_MAX})` })
      .where(
        and(eq(kofferSchluessel.id, id), isNull(kofferSchluessel.widerrufenAm)),
      )
      .returning({
        abteilungId: kofferSchluessel.abteilungId,
        ablaufAm: kofferSchluessel.ablaufAm,
      });
    if (!neu) return null;
    await tx.insert(auditLog).values({
      abteilungId: neu.abteilungId,
      akteurId,
      aktion: "koffer_schluessel_verlaengert",
      zielTyp: "koffer_schluessel",
      zielId: id,
    });
    return { ablaufAm: neu.ablaufAm };
  });
}

// Für die Verwaltung: nur die eigene Abteilung, feste Felder, nie der Hash. Widerrufene stehen am Ende
export function kofferSchluesselDerAbteilung(db: Db, abteilungId: string) {
  return db
    .select({
      id: kofferSchluessel.id,
      name: kofferSchluessel.name,
      ablaufAm: kofferSchluessel.ablaufAm,
      zustand: sql<"gueltig" | "laeuft_ab" | "abgelaufen" | "widerrufen">`case
        when ${kofferSchluessel.widerrufenAm} is not null then 'widerrufen'
        when ${kofferSchluessel.ablaufAm} <= now() then 'abgelaufen'
        when ${kofferSchluessel.ablaufAm} <= now() + make_interval(days => ${KOFFER_WARN_TAGE}) then 'laeuft_ab'
        else 'gueltig' end`,
    })
    .from(kofferSchluessel)
    .where(eq(kofferSchluessel.abteilungId, abteilungId))
    .orderBy(
      sql`${kofferSchluessel.widerrufenAm} is not null`,
      kofferSchluessel.ablaufAm,
      kofferSchluessel.id,
    );
}

// Für die Kommandozeile; ohne Hash
export function listeKofferSchluessel(db: Db) {
  return db
    .select({
      id: kofferSchluessel.id,
      name: kofferSchluessel.name,
      abteilung: abteilung.name,
      erstelltAm: kofferSchluessel.erstelltAm,
      ablaufAm: kofferSchluessel.ablaufAm,
      widerrufenAm: kofferSchluessel.widerrufenAm,
    })
    .from(kofferSchluessel)
    .innerJoin(abteilung, eq(abteilung.id, kofferSchluessel.abteilungId))
    .orderBy(kofferSchluessel.erstelltAm);
}

// Der Grund einer Ablehnung bleibt im Protokoll; der Client erfährt ihn nie
export async function pruefeKofferSchluessel(
  db: Db,
  schluessel: string | undefined,
) {
  if (!schluessel || !KOFFER_SCHLUESSEL_FORMAT.test(schluessel)) {
    return { ok: false, grund: schluessel ? "unbekannt" : "fehlt" } as const;
  }
  const [zeile] = await db
    .select({
      id: kofferSchluessel.id,
      abteilungId: kofferSchluessel.abteilungId,
      name: kofferSchluessel.name,
      widerrufenAm: kofferSchluessel.widerrufenAm,
      abgelaufen: sql<boolean>`${kofferSchluessel.ablaufAm} <= now()`,
    })
    .from(kofferSchluessel)
    .where(eq(kofferSchluessel.schluesselHash, hashVon(schluessel)));
  if (!zeile) return { ok: false, grund: "unbekannt" } as const;
  const { widerrufenAm, abgelaufen, ...koffer } = zeile;
  if (widerrufenAm || abgelaufen) {
    return {
      ok: false,
      grund: widerrufenAm ? "widerrufen" : "abgelaufen",
      koffer,
    } as const;
  }
  return { ok: true, koffer } as const;
}
