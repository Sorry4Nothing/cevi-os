import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { erstelleApp } from "../src/app.js";
import { erstelleDb } from "../src/db/client.js";
import * as schema from "../src/db/schema.js";
import { ladeSeiten } from "../src/seiten.js";
import { bereiteAuthTestsVor, erstelleTestAuth } from "./hilfen/auth.js";
import { API_URL } from "./hilfen/datenbank.js";
import {
  erstelleWelt,
  legePersonaAn,
  type PersonaKonto,
  type Welt,
} from "./hilfen/personas.js";

// Lädeli für die Apps (#915): Merkmal «aktiv», Bemerkung, Ort und Zeit der Übergabe, Push «Bestellung bereit»
const fcm = bereiteAuthTestsVor();
const sql = postgres(API_URL);
const db = erstelleDb(sql);
const auth = erstelleTestAuth(db);
const app = erstelleApp({
  appMinVersion: "1.2.0",
  sql,
  db,
  auth,
  fcm,
  seiten: ladeSeiten(),
});
afterAll(() => sql.end());

let welt: Welt;
let admin: PersonaKonto;
let eltern: PersonaKonto;
let artikelId: string;

beforeAll(async () => {
  welt = await erstelleWelt(db, auth);
  admin = await legePersonaAn(welt, "admin");
  eltern = await legePersonaAn(welt, "elternA");
});

const aufruf = (
  konto: PersonaKonto,
  methode: string,
  pfad: string,
  body?: unknown,
) =>
  app.request(`/api/v1${pfad}`, {
    method: methode,
    headers: body
      ? { ...konto.headers, "content-type": "application/json" }
      : konto.headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const json = async (r: Response) => (await r.json()) as any;
const ABHOLUNG = "Abholung im Lädeli";
const bestelle = (mehr: Record<string, unknown> = {}) =>
  aufruf(eltern, "POST", "/laden/bestellungen", {
    positionen: [{ artikelId, menge: 1 }],
    uebergabe: ABHOLUNG,
    ...mehr,
  });
const stand = (id: string, status: string) =>
  aufruf(admin, "POST", `/admin/laden/bestellungen/${id}/status`, { status });
const laden = async () => json(await aufruf(eltern, "GET", "/laden"));

test("einstellungen.aktiv: erst mit einem Artikel", async () => {
  await db
    .delete(schema.ladenArtikel)
    .where(eq(schema.ladenArtikel.abteilungId, welt.testabteilungId));
  expect((await laden()).einstellungen.aktiv).toBe(false);
  const [a] = await db
    .insert(schema.ladenArtikel)
    .values({
      abteilungId: welt.testabteilungId,
      name: `Artikel ${randomUUID().slice(0, 8)}`,
      preisRappen: 1500,
    })
    .returning({ id: schema.ladenArtikel.id });
  artikelId = a!.id;
  expect((await laden()).einstellungen.aktiv).toBe(true);
});

test("Ort und Zeit je Übergabeart: nur passende, in der Reihenfolge der Arten; nur mit Recht setzbar", async () => {
  const setze = (konto: PersonaKonto, body: unknown) =>
    aufruf(konto, "PUT", "/admin/laden/einstellungen", body);
  const body = {
    uebergabearten: [ABHOLUNG, "Am Elternabend"],
    uebergabeDetails: [
      { art: "Gibt es nicht", ort: "X", zeit: "" },
      { art: "Am Elternabend", ort: "", zeit: "" },
      { art: ABHOLUNG, ort: " Lagerhaus ", zeit: "Samstags, 17 Uhr" },
    ],
  };
  expect((await setze(eltern, body)).status).toBe(403);
  expect((await setze(admin, body)).status).toBe(204);
  const d = await laden();
  expect(d.uebergabeDetails).toEqual([
    { art: ABHOLUNG, ort: "Lagerhaus", zeit: "Samstags, 17 Uhr" },
  ]);
  expect(d.einstellungen).not.toHaveProperty("uebergabeDetails");
  // Fällt die Art weg, fallen ihre Angaben mit
  await setze(admin, { uebergabearten: ["Am Elternabend"] });
  expect((await laden()).uebergabeDetails).toEqual([]);
  await setze(admin, { uebergabearten: [ABHOLUNG] });
});

describe("Bemerkung und Push", () => {
  test("die Bemerkung steht bei der eigenen Bestellung und in der Verwaltung; zu lang ist 400", async () => {
    expect((await bestelle({ bemerkung: "x".repeat(201) })).status).toBe(400);
    const b = await json(await bestelle({ bemerkung: "  Bitte am Abend  " }));
    expect(b.bemerkung).toBe("Bitte am Abend");
    const alle = await json(
      await aufruf(admin, "GET", "/admin/laden/bestellungen"),
    );
    expect(
      alle.bestellungen.find((x: { id: string }) => x.id === b.id).bemerkung,
    ).toBe("Bitte am Abend");
    expect(
      (await json(await bestelle({ bemerkung: "" }))).bemerkung,
    ).toBeNull();
  });

  test("«bereit» sendet einen Push ohne Inhalt an die bestellende Person; ausgeschaltet keinen", async () => {
    const token = `fcm-test-${randomUUID()}`;
    const registriert = await aufruf(eltern, "PUT", "/push-token", {
      token,
      plattform: "android",
    });
    expect(registriert.status).toBe(204);
    const { id } = await json(await bestelle({ bemerkung: "Geheim XY" }));
    fcm.zuruecksetzen();
    expect((await stand(id, "bereit")).status).toBe(200);
    expect(fcm.nachrichten).toHaveLength(1);
    expect(fcm.nachrichten[0]).toMatchObject({
      token,
      data: { typ: "laden_bestellung", id },
      android: { notification: { channelId: "laden" } },
    });
    expect(JSON.stringify(fcm.nachrichten)).not.toContain("Geheim");
    // Derselbe Stand nochmals: kein zweiter Push
    fcm.zuruecksetzen();
    await stand(id, "bereit");
    expect(fcm.nachrichten).toEqual([]);

    await aufruf(eltern, "PATCH", "/ich", { pushLadenBestellung: false });
    await stand(id, "offen");
    await stand(id, "bereit");
    expect(fcm.nachrichten).toEqual([]);
  });
});
