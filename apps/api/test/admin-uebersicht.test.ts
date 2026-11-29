import { eq } from "drizzle-orm";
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
  legePersonaMitFaktorAn,
  type PersonaKonto,
  type Welt,
} from "./hilfen/personas.js";
import { macheWebmaster } from "./hilfen/webmaster.js";
import { antwortVerletzungen } from "./hilfen/vertrag.js";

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
let adminOhne: PersonaKonto;
let slA: PersonaKonto;
let webmaster: PersonaKonto;
let webmasterOhneFaktor: PersonaKonto;
let eltern: PersonaKonto;
let leitende: PersonaKonto;
// Kennungen der Fälle, zu denen «Jetzt zu tun» direkt führt (#894)
let anlassKommendId: string;
let seiteStufeId: string;
let seiteGeaendertId: string;

const hole = (konto: PersonaKonto, pfad = "/api/v1/admin/uebersicht") =>
  app.request(pfad, { headers: konto.headers });
const tage = (n: number) => new Date(Date.now() + n * 86_400_000);

beforeAll(async () => {
  welt = await erstelleWelt(db, auth);
  [admin, adminOhne, slA, webmaster, webmasterOhneFaktor, eltern, leitende] =
    await Promise.all([
      legePersonaAn(welt, "admin"),
      legePersonaAn(welt, "adminOhneZweitenFaktor"),
      legePersonaAn(welt, "slA"),
      legePersonaMitFaktorAn(welt, "leitendeA"),
      legePersonaAn(welt, "leitendeB"),
      legePersonaAn(welt, "elternA"),
      legePersonaAn(welt, "leitendeAElternB"),
    ]);
  await macheWebmaster(db, welt.testabteilungId, webmaster.id!);
  await macheWebmaster(db, welt.testabteilungId, webmasterOhneFaktor.id!);
  const a = welt.testabteilungId;
  // Offene Punkte: zwei Vorschläge, ein Termin ohne Tag, drei Bestellungen (2 offen, 1 bereit), eine Anfrage
  await db.insert(schema.terminVorschlag).values(
    [1, 2].map((n) => ({
      abteilungId: a,
      vorgeschlagenVon: slA.id!,
      titel: `Vorschlag ${n}`,
      ganztaegig: false,
      beginn: tage(10 + n),
      ende: tage(10 + n + 0.05),
      tagIds: [welt.stufeAId],
    })),
  );
  await db.insert(schema.programm).values({
    abteilungId: a,
    googleEventId: "uebersicht-ohne-tag",
    titel: "Ohne Tag",
    ganztaegig: false,
    beginn: tage(3),
    ende: tage(3.05),
  });
  for (const status of ["offen", "offen", "bereit"] as const) {
    await db.insert(schema.ladenBestellung).values({
      abteilungId: a,
      userId: eltern.id!,
      uebergabe: "Abholung",
      summeRappen: 100,
      status,
    });
  }
  // Zwei Anlässe: ein kommender mit Frist in fünf Tagen und zwei Anmeldungen (eine von heute), einer mit Frist vor 30 Tagen
  const [pk, pv] = await db
    .insert(schema.programm)
    .values([
      {
        abteilungId: a,
        googleEventId: "uebersicht-anlass-kommend",
        titel: "Anlass kommend",
        ganztaegig: false,
        beginn: tage(20),
        ende: tage(20.1),
      },
      {
        abteilungId: a,
        googleEventId: "uebersicht-anlass-vorbei",
        titel: "Anlass vorbei",
        ganztaegig: false,
        beginn: tage(-20),
        ende: tage(-19.9),
      },
    ])
    .returning({ id: schema.programm.id });
  const [ak, av] = await db
    .insert(schema.anlass)
    .values(
      [
        { programmId: pk.id, frist: tage(5), anmeldungOffen: true },
        { programmId: pv.id, frist: tage(-30), anmeldungOffen: false },
      ].map((x) => ({
        abteilungId: a,
        sichtbarkeit: "oeffentlich" as const,
        ...x,
      })),
    )
    .returning({ id: schema.anlass.id });
  anlassKommendId = ak.id;
  await db.insert(schema.anlassAnmeldung).values([
    { anlassId: ak.id, userId: eltern.id!, status: "angemeldet" as const },
    { anlassId: ak.id, userId: slA.id!, status: "angemeldet" as const },
    { anlassId: ak.id, userId: leitende.id!, status: "abgemeldet" as const },
    {
      anlassId: av.id,
      userId: eltern.id!,
      status: "angemeldet" as const,
      erstelltAm: tage(-40),
    },
  ]);
  // Zwei Seiten: ein Entwurf der Stufe A und eine veröffentlichte Seite mit geändertem Entwurf
  const [s1] = await db
    .insert(schema.seite)
    .values({
      abteilungId: a,
      adresse: "stufe-a",
      titel: "Stufe A",
      sichtbarkeit: "oeffentlich",
      tagId: welt.stufeAId,
    })
    .returning({ id: schema.seite.id });
  seiteStufeId = s1.id;
  const [s2] = await db
    .insert(schema.seite)
    .values({
      abteilungId: a,
      adresse: "andere",
      titel: "Andere",
      sichtbarkeit: "oeffentlich",
      entwurf: { neu: true },
    })
    .returning({ id: schema.seite.id });
  seiteGeaendertId = s2.id;
  const [v] = await db
    .insert(schema.seiteVersion)
    .values({ seiteId: s2.id, nr: 1, inhalt: { alt: true } })
    .returning({ id: schema.seiteVersion.id });
  await db
    .update(schema.seite)
    .set({ veroeffentlichteVersionId: v.id })
    .where(eq(schema.seite.id, s2.id));
});

describe("GET /api/v1/admin/uebersicht", () => {
  test("Abteilungsleitung: alle Teile mit den Zahlen der Abteilung", async () => {
    const antwort = await hole(admin);
    expect(antwort.status).toBe(200);
    expect(antwort.headers.get("cache-control")).toBe("private, no-store");
    const d = await antwort.json();
    expect(Object.keys(d).sort()).toEqual([
      "aktivitaet",
      "anlaesse",
      "aufgaben",
      "aufgabenZiele",
      "betrieb",
      "erzeugtAm",
      "fehlt",
      "kennzahlen",
      "kinderJeStufe",
      "kommend",
      "zustand",
    ]);
    expect(d.fehlt).toEqual([]);
    expect(d.aufgaben).toMatchObject({
      terminVorschlaege: 2,
      termineOhneKategorie: 2, // «Ohne Tag» und der kommende Anlass
      bestellungenOffen: 2,
      bestellungenBereit: 1,
      websiteEntwuerfe: 1,
      websiteAenderungen: 1,
      raumanfragen: 0,
      kalenderFehler: false,
    });
    expect(d.kennzahlen.fenster).toBe(52);
    expect(d.kennzahlen.personen.verlauf).toHaveLength(52);
    expect(d.kennzahlen.anmeldungen.verlauf).toHaveLength(52);
    expect(d.kennzahlen.personen.verlauf.at(-1)).toBe(
      d.kennzahlen.personen.jetzt,
    );
    expect(d.kennzahlen.bestellungen.verlauf).toHaveLength(52);
    expect(d.kennzahlen.bestellungen.verlauf.at(-1)).toBe(3);
    // Der Verlauf der Personen steigt nie und endet bei der heutigen Zahl
    const pv: number[] = d.kennzahlen.personen.verlauf;
    expect(pv.every((w, i) => i === 0 || w >= pv[i - 1])).toBe(true);
    expect(d.aktivitaet.letzteBestellungAm).toEqual(expect.any(String));
    expect(d.aktivitaet.letzterVorschlagAm).toEqual(expect.any(String));
    // Anlässe: Titel, Zeiten und Zahlen; abgemeldete zählen nicht, nie Personen
    expect(d.anlaesse).toHaveLength(2);
    expect(d.anlaesse[0]).toMatchObject({
      titel: "Anlass kommend",
      kommend: true,
      angemeldet: 2,
      neu7: 2,
    });
    expect(d.anlaesse[1]).toMatchObject({
      titel: "Anlass vorbei",
      kommend: false,
      angemeldet: 1,
      neu7: 0,
    });
    expect(Object.keys(d.anlaesse[0]).sort()).toEqual([
      "angemeldet",
      "beginn",
      "frist",
      "kommend",
      "letzteAm",
      "neu7",
      "tagVon",
      "titel",
    ]);
    // Die Anmeldungen der letzten 40 Tage stehen im Verlauf: zwei in der jüngsten Woche
    expect(d.kennzahlen.anmeldungen.verlauf.at(-1)).toBe(2);
    expect(
      d.kennzahlen.anmeldungen.verlauf.reduce(
        (s: number, w: number) => s + w,
        0,
      ),
    ).toBe(3);
    expect(d.kommend.termineProWoche).toHaveLength(8);
    expect(d.kommend.termine.map((t: { titel: string }) => t.titel)).toContain(
      "Ohne Tag",
    );
    expect(d.zustand.website).toMatchObject({
      seiten: 2,
      veroeffentlicht: 1,
      wartung: false,
      sperre: false,
    });
    expect(d.zustand.datenbank.erreichbar).toBe(true);
    expect(d.zustand.kalender.eingerichtet).toBe(false);
    expect(d.betrieb.stunden).toHaveLength(24);
    // Keine Namen oder Adressen in der Antwort; Kennungen nur in aufgabenZiele
    const text = JSON.stringify({ ...d, aufgabenZiele: undefined });
    expect(text).not.toContain(anlassKommendId);
    expect(text).not.toContain("Vorschlag 1");
    expect(text).not.toMatch(/@|uebersicht-ohne-tag/);
  });

  test("aufgabenZiele: bei genau einem Fall seine Kennung, sonst kein Schlüssel (#894)", async () => {
    const d = await (await hole(admin)).json();
    expect(d.aufgabenZiele).toMatchObject({
      anmeldefristen: anlassKommendId,
      websiteEntwuerfe: seiteStufeId,
      websiteAenderungen: seiteGeaendertId,
    });
    // Zwei offene Vorschläge: kein einzelnes Ziel
    expect(d.aufgabenZiele).not.toHaveProperty("terminVorschlaege");
    // Konten ohne zweiten Faktor: Kennung genau dann, wenn es eines ist, und dann eines mit erweitertem Recht
    const ohne = d.aufgaben.kontenOhneZweitenFaktor;
    if (ohne === 1) {
      expect([adminOhne.id, webmasterOhneFaktor.id]).toContain(
        d.aufgabenZiele.kontenOhneZweitenFaktor,
      );
    } else {
      expect(d.aufgabenZiele).not.toHaveProperty("kontenOhneZweitenFaktor");
    }
    // Für jeden Schlüssel ist die Zahl genau 1
    for (const k of Object.keys(d.aufgabenZiele)) {
      expect(d.aufgaben[k]).toBe(1);
    }
  });

  test("Liste der Seiten: «aenderungen» wie die Zahl der Übersicht, nur bearbeitbare Seiten", async () => {
    const liste = await (
      await hole(webmaster, "/api/v1/redaktion/seiten")
    ).json();
    const nach = new Map(
      liste.seiten.map((s: { id: string; aenderungen: boolean }) => [
        s.id,
        s.aenderungen,
      ]),
    );
    expect(nach.get(seiteGeaendertId)).toBe(true);
    expect(nach.get(seiteStufeId)).toBe(false);
    expect(
      antwortVerletzungen("/api/v1/redaktion/seiten", "get", 200, liste),
    ).toEqual([]);
    const sl = await (await hole(slA, "/api/v1/redaktion/seiten")).json();
    expect(sl.seiten.map((s: { id: string }) => s.id)).toEqual([seiteStufeId]);
  });

  test("Die Antwort entspricht dem Vertrag", async () => {
    const d = await (await hole(admin)).json();
    expect(
      antwortVerletzungen("/api/v1/admin/uebersicht", "get", 200, d),
    ).toEqual([]);
    const w = await (await hole(webmaster)).json();
    expect(
      antwortVerletzungen("/api/v1/admin/uebersicht", "get", 200, w),
    ).toEqual([]);
  });

  test("Webmaster: nur Website, Medien und Kommendes, keine Zahlen der Abteilungsleitung", async () => {
    const d = await (await hole(webmaster)).json();
    expect(Object.keys(d).sort()).toEqual([
      "aufgaben",
      "aufgabenZiele",
      "erzeugtAm",
      "fehlt",
      "kommend",
      "zustand",
    ]);
    expect(d.aufgaben).toEqual({ websiteEntwuerfe: 1, websiteAenderungen: 1 });
    expect(d.aufgabenZiele).toEqual({
      websiteEntwuerfe: seiteStufeId,
      websiteAenderungen: seiteGeaendertId,
    });
    expect(Object.keys(d.zustand).sort()).toEqual(["medien", "website"]);
    expect(d).not.toHaveProperty("kennzahlen");
    expect(d).not.toHaveProperty("anlaesse");
    expect(d).not.toHaveProperty("aktivitaet");
    expect(d).not.toHaveProperty("betrieb");
    expect(d).not.toHaveProperty("kinderJeStufe");
  });

  test("Stufenleitung: nur die eigene Stufenseite und die eigene Stufe", async () => {
    const d = await (await hole(slA)).json();
    expect(d.aufgaben).toEqual({ websiteEntwuerfe: 1, websiteAenderungen: 0 });
    // Nur die eigene Stufenseite; ohne Fall keine Kennung
    expect(d.aufgabenZiele).toEqual({ websiteEntwuerfe: seiteStufeId });
    expect(d.kinderJeStufe).toHaveLength(1);
    expect(d.kommend.lager).toEqual([]);
    expect(d).not.toHaveProperty("betrieb");
    expect(d).not.toHaveProperty("anlaesse");
    expect(d).not.toHaveProperty("aktivitaet");
    expect(d.zustand.website.seiten).toBe(1);
  });

  test("ohne Recht: Eltern und Leitende 403, ohne zweiten Faktor 403 mit Code", async () => {
    expect((await hole(eltern)).status).toBe(403);
    expect((await hole(leitende)).status).toBe(403);
    const ohne = await hole(adminOhne);
    expect(ohne.status).toBe(403);
    expect((await ohne.json()).code).toBe("ZWEITER_FAKTOR_FEHLT");
    const wm = await hole(webmasterOhneFaktor);
    expect(wm.status).toBe(403);
    expect((await wm.json()).code).toBe("ZWEITER_FAKTOR_FEHLT");
    expect((await app.request("/api/v1/admin/uebersicht")).status).toBe(401);
  });

  test("Zwischenspeicher: der zweite Abruf liefert denselben Stand, «frisch» erst nach zehn Sekunden", async () => {
    const eins = await (await hole(admin)).json();
    await db.insert(schema.ladenBestellung).values({
      abteilungId: welt.testabteilungId,
      userId: eltern.id!,
      uebergabe: "Abholung",
      summeRappen: 100,
    });
    const zwei = await (await hole(admin)).json();
    expect(zwei.erzeugtAm).toBe(eins.erzeugtAm);
    expect(zwei.aufgaben.bestellungenOffen).toBe(
      eins.aufgaben.bestellungenOffen,
    );
    const drei = await (
      await hole(admin, "/api/v1/admin/uebersicht?frisch=1")
    ).json();
    // Innerhalb der Mindestfrist bleibt auch «frisch» beim Stand
    expect(drei.erzeugtAm).toBe(eins.erzeugtAm);
  });
});

describe("Wartung und Sperre der Website", () => {
  test("stehen im Zustand der Website, nur für Personen mit Website-Teil", async () => {
    const schalter = erstelleSchalterZustand();
    schalter.setze({
      id: randomUUID(),
      abteilungId: welt.testabteilungId,
      bereich: "website",
      art: "wartung",
      hinweis: null,
      ende: null,
      websiteOffline: false,
      ausgeloestVon: admin.id!,
      ausgeloestAm: new Date(),
    });
    const mitSchalter = erstelleApp({
      appMinVersion: "1.2.0",
      sql,
      db,
      auth,
      seiten: ladeSeiten(),
      schalter,
    });
    const antwort = await mitSchalter.request("/api/v1/admin/uebersicht", {
      headers: admin.headers,
    });
    expect(antwort.status).toBe(200);
    const d = await antwort.json();
    expect(d.zustand.website).toMatchObject({ wartung: true, sperre: false });
  });
});
