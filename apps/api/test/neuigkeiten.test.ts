import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { erstelleApp } from "../src/app.js";
import { erstelleSchalterZustand } from "../src/bereichsschalter.js";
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

// Sammelroute «Was ist neu» (#915): nur eigene Zahlen, Teile ohne Recht fehlen, keine Namen oder Inhalte
bereiteAuthTestsVor();
const sql = postgres(API_URL);
const db = erstelleDb(sql);
const auth = erstelleTestAuth(db);
const schalter = erstelleSchalterZustand();
const app = erstelleApp({
  appMinVersion: "1.2.0",
  sql,
  db,
  auth,
  schalter,
  seiten: ladeSeiten(),
});
afterAll(() => sql.end());

const SEIT = "?anfragenSeit=2000-01-01T00:00:00Z";
let welt: Welt;
let admin: PersonaKonto;
let eltern: PersonaKonto;
let andere: PersonaKonto;
let lagerId: string;

const lies = async (konto: PersonaKonto, abfrage = "") => {
  const r = await app.request(`/api/v1/neuigkeiten${abfrage}`, {
    headers: konto.headers,
  });
  expect(r.status).toBe(200);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (await r.json()) as any;
};

beforeAll(async () => {
  welt = await erstelleWelt(db, auth);
  admin = await legePersonaAn(welt, "admin");
  eltern = await legePersonaAn(welt, "elternA");
  andere = await legePersonaAn(welt, "elternB");
  const a = welt.testabteilungId;

  // Zwei Bestellungen im Stand «bereit» und eine offene
  await db.insert(schema.ladenBestellung).values(
    (["bereit", "bereit", "offen"] as const).map((status) => ({
      abteilungId: a,
      userId: eltern.id!,
      status,
      uebergabe: "Abholung im Lädeli",
      summeRappen: 0,
    })),
  );

  // Ein Lager mit der Person als Mitglied und eines ohne: Nur das erste zählt
  const lagerZeilen = await db
    .insert(schema.lager)
    .values(
      [1, 2].map(() => ({
        abteilungId: a,
        titel: "Geheimlager",
        von: "2041-06-20",
        bis: "2041-07-04",
        status: "aktiv" as const,
      })),
    )
    .returning({ id: schema.lager.id });
  lagerId = lagerZeilen[0]!.id;
  await db
    .insert(schema.lagerMitglied)
    .values({ lagerId, personId: eltern.id!, rolle: "leitung" });
  await db.insert(schema.lagerBenachrichtigung).values(
    [
      { lagerId, art: "frist" },
      { lagerId, art: "aufgabe_zugeteilt" },
      { lagerId, art: "anwesenheit_entscheid" },
      { lagerId, art: "pinnwand_wichtig", gelesenAm: new Date() },
      { lagerId: lagerZeilen[1]!.id, art: "frist" },
    ].map((z) => ({
      ...z,
      personId: eltern.id!,
      objektTyp: "aufgabe",
      objektId: randomUUID(),
    })),
  );

  // Eine offene Anfrage in einem Raum ohne Team (entscheidet die Abteilungsleitung) und ein Entscheid der Abteilungsleitung
  const [r] = await db
    .insert(schema.raum)
    .values({ abteilungId: a, name: `Geheimraum ${randomUUID()}` })
    .returning({ id: schema.raum.id });
  await db.insert(schema.raumBuchung).values(
    (["angefragt", "abgelehnt"] as const).map((status, i) => ({
      raumId: r!.id,
      userId: eltern.id!,
      beginn: new Date(Date.UTC(2100, 0, 1 + i, 10)),
      ende: new Date(Date.UTC(2100, 0, 1 + i, 12)),
      zweck: "Geheimzweck",
      status,
      ...(status === "abgelehnt" && {
        entschiedenVon: admin.id!,
        entschiedenAm: new Date(),
        begruendung: "Nein",
      }),
    })),
  );

  // Ein Anlass mit offener Anmeldung für die Stufe des Kindes
  const [p] = await db
    .insert(schema.programm)
    .values({
      abteilungId: a,
      googleEventId: randomUUID(),
      titel: "Geheimanlass",
      ganztaegig: false,
      beginn: new Date(Date.UTC(2100, 0, 1, 10)),
      ende: new Date(Date.UTC(2100, 0, 1, 12)),
    })
    .returning({ id: schema.programm.id });
  await db
    .insert(schema.programmTag)
    .values({ programmId: p!.id, tagId: welt.stufeAId });
  await db.insert(schema.anlass).values({
    abteilungId: a,
    programmId: p!.id,
    sichtbarkeit: "angemeldet",
    anmeldungOffen: true,
  });
});

describe("GET /neuigkeiten", () => {
  test("zählt nur die eigenen Sachen, ohne Namen oder Inhalte", async () => {
    const d = await lies(eltern, SEIT);
    expect(d).toMatchObject({
      chat: 0,
      anfragen: { entschieden: 1 },
      laden: { bereit: 2 },
    });
    expect(d.anlaesse.offeneAnmeldungen).toBeGreaterThanOrEqual(1);
    expect(d.lager).toEqual([
      {
        lagerId,
        aufgaben: 2,
        erwaehnungen: 0,
        pinnwand: 0,
        eingang: 0,
        einteilung: 1,
      },
    ]);
    // Wer über nichts entscheidet, bekommt den Teil nicht
    expect(d).not.toHaveProperty("anfragenEntscheiden");
    expect(JSON.stringify(d)).not.toContain("Geheim");
  });

  test("andere Personen sehen davon nichts; ohne anfragenSeit fehlt «anfragen»", async () => {
    const d = await lies(andere);
    expect(d.laden).toEqual({ bereit: 0 });
    expect(d.lager).toEqual([]);
    expect(d).not.toHaveProperty("anfragen");
  });

  test("anfragenSeit nach dem Entscheid zählt nichts; ungültig ist 400", async () => {
    const d = await lies(eltern, "?anfragenSeit=2100-01-01T00:00:00Z");
    expect(d.anfragen).toEqual({ entschieden: 0 });
    const r = await app.request("/api/v1/neuigkeiten?anfragenSeit=gestern", {
      headers: eltern.headers,
    });
    expect(r.status).toBe(400);
  });

  test("Zuständige bekommen dieselbe Zahl wie die Liste der offenen Anfragen", async () => {
    const liste = await app.request("/api/v1/raeume/anfragen/offen?limit=100", {
      headers: admin.headers,
    });
    const { anfragen } = (await liste.json()) as { anfragen: unknown[] };
    expect((await lies(admin)).anfragenEntscheiden).toEqual({
      offen: anfragen.length,
    });
  });

  test.each([
    ["chat", ["chat"]],
    ["programme", ["anlaesse", "anfragen"]],
    ["website", ["laden"]],
    ["lager", ["lager"]],
  ] as const)("Sperre «%s»: die Teile %j fehlen", async (bereich, teile) => {
    schalter.setze({
      id: randomUUID(),
      abteilungId: welt.testabteilungId,
      bereich,
      art: "sperre",
      hinweis: null,
      ende: null,
      websiteOffline: false,
      ausgeloestVon: admin.id!,
      ausgeloestAm: new Date(),
    });
    try {
      const d = await lies(eltern, SEIT);
      for (const teil of teile) expect(d).not.toHaveProperty(teil);
    } finally {
      schalter.hebeAuf(welt.testabteilungId, bereich, "sperre");
    }
  });

  test("ohne Sitzung 401", async () => {
    expect((await app.request("/api/v1/neuigkeiten")).status).toBe(401);
  });
});
