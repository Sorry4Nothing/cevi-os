import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { erstelleApp } from "../../src/app.js";
import { erstelleDb } from "../../src/db/client.js";
import * as schema from "../../src/db/schema.js";
import { ladeSeiten } from "../../src/seiten.js";
import { bereiteAuthTestsVor, erstelleTestAuth } from "../hilfen/auth.js";
import { API_URL } from "../hilfen/datenbank.js";
import {
  erstelleWelt,
  legePersonaAn,
  type PersonaKonto,
  type Welt,
} from "../hilfen/personas.js";
import { legeProgrammAn } from "../hilfen/programme.js";

// Angaben für die Apps (#918): Stand der Anmeldung, Terminfelder und belegte Raumzeiten, mit den Sichten je Konto

bereiteAuthTestsVor();

const sql = postgres(API_URL);
const db = erstelleDb(sql);
const auth = erstelleTestAuth(db);
const app = erstelleApp({
  appMinVersion: "1.2.0",
  sql,
  db,
  auth,
  seiten: ladeSeiten(),
});
afterAll(() => sql.end());

let welt: Welt;
let admin: PersonaKonto;
let leitung: PersonaKonto;
let eltern: PersonaKonto;
let andereEltern: PersonaKonto;
let kindKonto: PersonaKonto;
let eigenesKindId: string;

beforeAll(async () => {
  welt = await erstelleWelt(db, auth);
  admin = await legePersonaAn(welt, "admin");
  leitung = await legePersonaAn(welt, "leitendeA");
  eltern = await legePersonaAn(welt, "elternA");
  andereEltern = await legePersonaAn(welt, "elternB");
  // Ein Konto eines Kindes in Stufe A, neben dem Kind der Welt: ohne Elternverknüpfung
  kindKonto = await legePersonaAn(welt, "elternA");
  await db
    .delete(schema.kindEltern)
    .where(eq(schema.kindEltern.userId, kindKonto.id!));
  const [k] = await db
    .insert(schema.kind)
    .values({
      abteilungId: welt.testabteilungId,
      vorname: "Eigen",
      nachname: "Konto",
      stufeId: welt.stufeAId,
      userId: kindKonto.id!,
      kontoSeit: new Date(),
    })
    .returning({ id: schema.kind.id });
  eigenesKindId = k!.id;
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Antworten der Routen sind in den Tests untypisiert
type Json = any;
async function anfrage(
  konto: PersonaKonto,
  methode: string,
  pfad: string,
  body?: unknown,
): Promise<{ status: number; body: Json }> {
  const res = await app.request(`/api/v1${pfad}`, {
    method: methode,
    headers:
      body === undefined
        ? konto.headers
        : { ...konto.headers, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const TAG = "2027-03-06";
const FENSTER = `von=${TAG}&bis=${TAG}`;
const MORGEN = new Date(Date.now() + 86_400_000);
const GESTERN = new Date(Date.now() - 86_400_000);

async function neuerAnlass(werte: Partial<typeof schema.anlass.$inferInsert>) {
  const termin = await legeProgrammAn(db, {
    abteilungId: welt.testabteilungId,
    stufen: [welt.stufeAId],
  });
  const [a] = await db
    .insert(schema.anlass)
    .values({
      abteilungId: welt.testabteilungId,
      programmId: termin.id,
      anmeldungOffen: true,
      sichtbarkeit: "tags",
      sichtbarkeitTags: [welt.stufeAId],
      ...werte,
    })
    .returning({ id: schema.anlass.id });
  return { id: a!.id, programmId: termin.id };
}
const imKalender = async (konto: PersonaKonto, programmId: string) =>
  (
    await anfrage(konto, "GET", `/termine/mein?${FENSTER}&limit=100`)
  ).body.termine.find((t: Json) => t.id === programmId);

describe("Stand der Anmeldung", () => {
  test("vor dem Anmeldebeginn ist An- und Abmelden 409, danach geht es", async () => {
    const a = await neuerAnlass({ anmeldungAb: MORGEN });
    const body = { kindId: welt.kindAId, antworten: {} };
    const pfad = `/anlaesse/${a.id}/anmeldung`;
    expect((await anfrage(eltern, "PUT", pfad, body)).body.code).toBe(
      "ANMELDUNG_GESCHLOSSEN",
    );
    expect(
      (await anfrage(eltern, "DELETE", `${pfad}?kindId=${welt.kindAId}`))
        .status,
    ).toBe(409);
    expect((await imKalender(eltern, a.programmId)).anlass).toMatchObject({
      anmeldungStatus: "noch_nicht_offen",
      anmeldungOffen: false,
      anmeldungAb: MORGEN.toISOString(),
    });
    await db
      .update(schema.anlass)
      .set({ anmeldungAb: GESTERN })
      .where(eq(schema.anlass.id, a.id));
    expect((await anfrage(eltern, "PUT", pfad, body)).status).toBe(200);
  });

  test.each([
    ["offen", {}],
    ["geschlossen", { anmeldungOffen: false, anmeldungAb: MORGEN }],
    ["frist_vorbei", { frist: GESTERN }],
  ])("%s", async (erwartet, werte) => {
    const a = await neuerAnlass(werte);
    const r = await anfrage(eltern, "GET", `/anlaesse/${a.id}`);
    expect(r.body.anmeldungStatus).toBe(erwartet);
    expect(r.body.anmeldungOffen).toBe(erwartet === "offen");
  });

  test("Zahlen und Kinder nur für die Person: das Kinder-Konto sieht nie ein fremdes Kind", async () => {
    const a = await neuerAnlass({});
    await anfrage(eltern, "PUT", `/anlaesse/${a.id}/anmeldung`, {
      kindId: welt.kindAId,
      antworten: {},
    });
    expect((await imKalender(eltern, a.programmId)).anlass).toMatchObject({
      anmeldungen: 1,
      teilnehmendeZahl: 1,
      kinder: [{ id: welt.kindAId, vorname: "Kind", angemeldet: true }],
    });
    const liste = await imKalender(kindKonto, a.programmId);
    expect(liste.anlass).toMatchObject({
      anmeldungen: 0,
      teilnehmendeZahl: 1,
      kinder: [{ id: eigenesKindId, vorname: "Eigen", angemeldet: false }],
    });
    for (const pfad of [
      `/termine/${a.programmId}`,
      `/programme/${a.programmId}`,
    ]) {
      const r = await anfrage(kindKonto, "GET", pfad);
      expect(
        r.body.kinder.map((k: Json) => k.id),
        pfad,
      ).toEqual([eigenesKindId]);
    }
    const formular = await anfrage(kindKonto, "GET", `/anlaesse/${a.id}`);
    expect(formular.body.teilnehmende.map((t: Json) => t.kindId)).toEqual([
      eigenesKindId,
    ]);
    expect(formular.body).toMatchObject({
      anmeldungen: 0,
      teilnehmendeZahl: 1,
    });
  });

  test("leitungsChatId: nur der eigene, schon bestehende Einzelchat und nur bei nicht offener Anmeldung", async () => {
    const zu = await neuerAnlass({ frist: GESTERN });
    const offen = await neuerAnlass({});
    const lies = async (konto: PersonaKonto, id: string) =>
      (await anfrage(konto, "GET", `/anlaesse/${id}`)).body;
    expect((await lies(eltern, zu.id)).leitungsChatId).toBeNull();
    const [chat] = await db
      .insert(schema.chat)
      .values({
        abteilungId: welt.testabteilungId,
        typ: "direkt",
        stufeId: welt.stufeAId,
        elternUserId: eltern.id!,
      })
      .returning({ id: schema.chat.id });
    expect((await lies(eltern, zu.id)).leitungsChatId).toBe(chat!.id);
    expect((await lies(eltern, offen.id)).leitungsChatId).toBeNull();
    expect((await lies(kindKonto, zu.id)).leitungsChatId).toBeNull();
    expect((await lies(admin, zu.id)).leitungsChatId).toBeNull();
  });

  test("Anmeldebeginn nach dem Anmeldeschluss ist 400", async () => {
    const a = await neuerAnlass({ frist: GESTERN });
    const r = await anfrage(admin, "PATCH", `/admin/anlaesse/${a.id}`, {
      anmeldungAb: MORGEN.toISOString(),
    });
    expect(r).toMatchObject({
      status: 400,
      body: { code: "ANMELDEBEGINN_NACH_SCHLUSS" },
    });
  });
});

describe("Terminfelder", () => {
  test("darfAnmeldungenSehen, Treffpunkt und eigene Anmeldung", async () => {
    const termin = await legeProgrammAn(db, {
      abteilungId: welt.testabteilungId,
      stufen: [welt.stufeAId],
    });
    await db.insert(schema.programmEckdaten).values({
      stufeId: welt.stufeAId,
      tag: TAG,
      treffpunkt: "Treffpunkt Test",
    });
    for (const [konto, darf] of [
      [leitung, true],
      [eltern, false],
      [kindKonto, false],
    ] as const) {
      const r = await anfrage(konto, "GET", `/termine/${termin.id}`);
      expect(r.body.darfAnmeldungenSehen).toBe(darf);
    }
    // Eine andere Stufe sieht den Termin gar nicht
    expect(
      (await anfrage(andereEltern, "GET", `/termine/${termin.id}`)).status,
    ).toBe(404);

    expect(await imKalender(leitung, termin.id)).toMatchObject({
      treffpunkt: "Treffpunkt Test",
      eigeneAnmeldung: "offen",
    });
    await anfrage(leitung, "PUT", `/programme/${termin.id}/leitung`, {
      status: "ja",
    });
    expect((await imKalender(leitung, termin.id)).eigeneAnmeldung).toBe("ja");
    expect(await imKalender(eltern, termin.id)).not.toHaveProperty(
      "eigeneAnmeldung",
    );
  });
});

describe("Belegte Raumzeiten", () => {
  test("alle ausser Kinder-Konten, nur Bestätigtes, ohne Zweck und Namen", async () => {
    const [raum] = await db
      .insert(schema.raum)
      .values({
        abteilungId: welt.testabteilungId,
        name: `Frei ${randomUUID().slice(0, 8)}`,
      })
      .returning({ id: schema.raum.id });
    await db.insert(schema.raumBuchung).values(
      (["bestaetigt", "angefragt"] as const).map((status, i) => ({
        raumId: raum!.id,
        userId: leitung.id!,
        beginn: new Date(`2099-03-0${i + 2}T08:00:00.000Z`),
        ende: new Date(`2099-03-0${i + 2}T09:00:00.000Z`),
        zweck: "Geheimer Zweck",
        status,
        entschiedenAm: status === "angefragt" ? null : new Date(),
      })),
    );
    const pfad = `/raeume/belegt?von=2099-03-01&bis=2099-03-07&raumId=${raum!.id}`;
    const r = await anfrage(eltern, "GET", pfad);
    expect(r.status).toBe(200);
    expect(r.body.belegt).toEqual([
      {
        raumId: raum!.id,
        beginn: "2099-03-02T08:00:00.000Z",
        ende: "2099-03-02T09:00:00.000Z",
      },
    ]);
    expect(JSON.stringify(r.body)).not.toContain("Geheimer");
    expect((await anfrage(kindKonto, "GET", pfad)).status).toBe(403);
    expect((await anfrage(eltern, "GET", `${pfad}&anfragen=ja`)).status).toBe(
      400,
    );
  });
});
