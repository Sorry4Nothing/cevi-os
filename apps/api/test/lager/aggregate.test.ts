import { eq } from "drizzle-orm";
import postgres from "postgres";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { erstelleApp } from "../../src/app.js";
import { erstelleDb } from "../../src/db/client.js";
import * as schema from "../../src/db/schema.js";
import {
  addiereTage,
  datumInZuerich,
  tageBis,
  widgetTitel,
} from "../../src/lager/aggregate.js";
import type { WetterTag } from "../../src/lager/wetter-openmeteo.js";
import { aufgeloest, dienst } from "./wetter-hilfen.js";
import { ladeSeiten } from "../../src/seiten.js";
import { bereiteAuthTestsVor, erstelleTestAuth } from "../hilfen/auth.js";
import { API_URL } from "../hilfen/datenbank.js";
import { antwortVerletzungen } from "../hilfen/vertrag.js";
import {
  erstelleWelt,
  legePersonaAn,
  type PersonaKonto,
  type Welt,
} from "../hilfen/personas.js";
import { KONTO_FUER, LAGER_PERSONAS, type LagerPersona } from "./matrix.js";

bereiteAuthTestsVor();

let abfragen = 0;
const sql = postgres(API_URL, { debug: () => abfragen++ });
const db = erstelleDb(sql);
const auth = erstelleTestAuth(db);

// Feste Uhr (Zürcher Zeit: 12. Juni 2041, 10:00) und eine Attrappe statt des Wetterdienstes: kein Netz, jeder Abruf wird gezählt
const HEUTE = "2041-06-12";
let jetzt = new Date("2041-06-12T08:00:00Z");
let wetterAbrufe = 0;
const wetterTag = (datum: string): WetterTag => ({
  datum,
  code: 1,
  tmax: 22,
  tmin: 12,
  regen: 0,
  boeen: 20,
});
const app = erstelleApp({
  appMinVersion: "1.2.0",
  sql,
  db,
  auth,
  seiten: ladeSeiten(),
  jetzt: () => jetzt,
  wetter: dienst(async () => {
    wetterAbrufe++;
    return [wetterTag(HEUTE)];
  }),
});
afterAll(() => sql.end());

let welt: Welt;
// Dazu zwei weitere Mitglieder mit der Rolle leitung
type Wer = LagerPersona | "mitglied" | "zweite";
let konten: Record<Wer, PersonaKonto>;

beforeEach(() => {
  jetzt = new Date("2041-06-12T08:00:00Z");
  wetterAbrufe = 0;
  vi.spyOn(console, "log").mockImplementation(() => {});
});

const MITGLIEDER = [
  ["lagerleitung", "lagerleitung"],
  ["leitung", "leitung"],
  ["mitglied", "leitung"],
  ["zweite", "leitung"],
] as const;

type Lager = Awaited<ReturnType<typeof neuesLager>>;

// Ein Lager mit allem, was die Aggregate zeigen. Datenbank direkt, nicht über die API
async function neuesLager(
  p: { status?: "aktiv" | "abgeschlossen"; ort?: boolean } = {},
) {
  const [zeile] = await db
    .insert(schema.lager)
    .values({
      abteilungId: welt.testabteilungId,
      titel: "Aggregatelager",
      von: "2041-06-20",
      bis: "2041-07-04",
      status: p.status ?? "aktiv",
      ...(p.ort ? aufgeloest(47.38, 8.54) : {}),
    })
    .returning({ id: schema.lager.id });
  const id = zeile!.id;
  await db.insert(schema.lagerMitglied).values(
    MITGLIEDER.map(([persona, rolle]) => ({
      lagerId: id,
      personId: konten[persona].id!,
      rolle,
    })),
  );
  const person = (p: Wer) => konten[p].id!;

  const [abschnitt] = await db
    .insert(schema.tagesabschnitt)
    .values({ lagerId: id, name: "Tag", lagerSeq: 0 })
    .returning({ id: schema.tagesabschnitt.id });
  const tage = await db
    .insert(schema.lagertag)
    .values(
      [HEUTE, addiereTage(HEUTE, 2), addiereTage(HEUTE, 10)].map((datum) => ({
        lagerId: id,
        lagerSeq: 0,
        datum,
        label: `Tag ${datum}`,
      })),
    )
    .returning({ id: schema.lagertag.id, datum: schema.lagertag.datum });
  const tag = (datum: string) => tage.find((t) => t.datum === datum)!.id;

  const [seite] = await db
    .insert(schema.tagesseite)
    .values({
      lagerId: id,
      lagerSeq: 0,
      lagertagId: tag(HEUTE),
      notiz: "Ausflugstag",
    })
    .returning({ id: schema.tagesseite.id });
  await db.insert(schema.tagesseiteBlock).values({
    lagerId: id,
    lagerSeq: 0,
    seiteId: seite!.id,
    art: "wichtig",
    text: "Sonnencreme",
  });

  const [dienst] = await db
    .insert(schema.dienst)
    .values({
      lagerId: id,
      lagerSeq: 0,
      name: "Küche",
      tagesabschnittId: abschnitt!.id,
    })
    .returning({ id: schema.dienst.id });
  const schicht = (datum: string, p: Wer) => ({
    lagerId: id,
    lagerSeq: 0,
    lagertagId: tag(datum),
    tagesabschnittId: abschnitt!.id,
    dienstId: dienst!.id,
    personId: person(p),
  });
  await db
    .insert(schema.schicht)
    .values([
      schicht(HEUTE, "mitglied"),
      schicht(HEUTE, "leitung"),
      schicht(addiereTage(HEUTE, 2), "mitglied"),
      schicht(addiereTage(HEUTE, 10), "mitglied"),
    ]);

  await db.insert(schema.anwesenheit).values(
    (["lagerleitung", "mitglied", "zweite"] as const).map((p) => ({
      lagerId: id,
      lagerSeq: 0,
      lagertagId: tag(HEUTE),
      tagesabschnittId: abschnitt!.id,
      personId: person(p),
      wert: "A" as const,
    })),
  );

  const hoeck = (
    art: "lagerleitung" | "team",
    datum: string,
    titel: string,
  ) => ({
    lagerId: id,
    lagerSeq: 0,
    art,
    datum,
    titel,
  });
  await db
    .insert(schema.hoeck)
    .values([
      hoeck("lagerleitung", HEUTE, "Leitungshöck"),
      hoeck("team", HEUTE, "Teamhöck"),
      hoeck("team", addiereTage(HEUTE, 3), "Später"),
      hoeck("lagerleitung", addiereTage(HEUTE, 9), "Zu spät"),
    ]);

  await db.insert(schema.meilenstein).values([
    {
      lagerId: id,
      lagerSeq: 0,
      titel: "Anmeldeschluss",
      datum: addiereTage(HEUTE, -5),
    },
    {
      lagerId: id,
      lagerSeq: 0,
      titel: "Material bestellt",
      datum: addiereTage(HEUTE, 4),
    },
  ]);

  const aufgabe = (
    titel: string,
    wer: Wer,
    frist: string | null,
    extra: Partial<typeof schema.aufgabe.$inferInsert> = {},
  ) => ({
    lagerId: id,
    lagerSeq: 0,
    titel,
    verantwortlichPersonId: person(wer),
    frist,
    ...extra,
  });
  await db.insert(schema.aufgabe).values([
    aufgabe("Zelte", "lagerleitung", addiereTage(HEUTE, -2)),
    aufgabe("Küchenplan", "mitglied", addiereTage(HEUTE, -5), {
      status: "erledigt",
      erledigtAm: new Date(),
    }),
    aufgabe("Material", "mitglied", addiereTage(HEUTE, 3)),
    aufgabe("Wasser", "mitglied", addiereTage(HEUTE, 20), { status: "laeuft" }),
    aufgabe("Ohne Frist", "mitglied", null),
    aufgabe("Elternbrief", "leitung", addiereTage(HEUTE, 1)),
    aufgabe("Heutiges", "leitung", HEUTE),
  ]);
  return { id, abschnittId: abschnitt!.id, tag };
}

beforeAll(async () => {
  welt = await erstelleWelt(db, auth);
  const liste = await Promise.all(
    LAGER_PERSONAS.map(
      async (p) => [p, await legePersonaAn(welt, KONTO_FUER[p])] as const,
    ),
  );
  konten = Object.fromEntries(liste) as Record<Wer, PersonaKonto>;
  konten.mitglied = await legePersonaAn(welt, "leitendeA");
  konten.zweite = await legePersonaAn(welt, "leitendeB");
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Antwort = { status: number; body: any };
async function lies(konto: PersonaKonto, pfad: string): Promise<Antwort> {
  const res = await app.request(pfad, { headers: konto.headers });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const heute = (l: Lager, p: Wer) =>
  lies(konten[p], `/api/v1/lager/${l.id}/heute`);
const woche = (l: Lager, p: Wer) =>
  lies(konten[p], `/api/v1/lager/${l.id}/meine-woche`);
const start = (l: Lager, p: Wer) =>
  lies(konten[p], `/api/v1/lager/${l.id}/start`);
const widget = (l: Lager, p: Wer) =>
  lies(konten[p], `/api/v1/lager/${l.id}/widget`);
const titel = (liste: { titel: string }[]) => liste.map((x) => x.titel).sort();

// Entzieht der Leitung Rechte (Zeile in lager_rolle_recht)
async function entziehe(l: Lager, rechte: string[]) {
  await db.insert(schema.lagerRolleRecht).values(
    rechte.map((recht) => ({
      lagerId: l.id,
      rolle: "leitung" as const,
      recht,
      erlaubt: false,
    })),
  );
}
const freigeben = (l: Lager) =>
  db
    .delete(schema.lagerRolleRecht)
    .where(eq(schema.lagerRolleRecht.lagerId, l.id));

// Ohne diese Rechte liest die Leitung nur das Eigene und das, was an alle geht
const ALLES_LESEN = [
  "aufgaben.lesen_alle",
  "aufgaben.bearbeiten",
  "check.lesen",
  "hoecks.lesen_alle",
  "hoecks.bearbeiten",
  "anwesenheit.lesen_alle",
  "tagesseiten.lesen",
  "tagesseiten.bearbeiten",
];

describe("Hilfen für die Zeit", () => {
  test("Zürcher Datum, Tage addieren und zählen", () => {
    // Sommerzeit: 22:30 UTC ist schon der nächste Tag in Zürich
    expect(datumInZuerich(new Date("2041-06-11T22:30:00Z"))).toBe(HEUTE);
    expect(datumInZuerich(new Date("2041-12-31T23:30:00Z"))).toBe("2042-01-01");
    expect(addiereTage("2041-02-27", 2)).toBe("2041-03-01");
    expect(addiereTage(HEUTE, -12)).toBe("2041-05-31");
    expect(tageBis(HEUTE, "2041-06-20")).toBe(8);
    expect(tageBis("2041-06-20", HEUTE)).toBe(-8);
  });
});

describe("Rechte", () => {
  const lesen: Record<LagerPersona, number> = {
    abteilungsleitung: 200,
    lagerleitung: 200,
    leitung: 200,
    ohneMitgliedschaft: 404,
    fremdeAbteilung: 404,
    ohneLogin: 401,
  };
  test.each(LAGER_PERSONAS)("%s: Heute, Meine Woche, Start", async (p) => {
    const l = await neuesLager();
    expect((await heute(l, p)).status).toBe(lesen[p]);
    expect((await woche(l, p)).status).toBe(lesen[p]);
    expect((await start(l, p)).status).toBe(lesen[p]);
  });

  test("ein Lager einer fremden Abteilung ist 404, auch mit der Rolle dort", async () => {
    const l = await neuesLager();
    expect((await heute(l, "fremdeAbteilung")).status).toBe(404);
  });

  test("ein abgeschlossenes Lager lässt sich lesen", async () => {
    const l = await neuesLager({ status: "abgeschlossen" });
    expect((await heute(l, "mitglied")).status).toBe(200);
    expect((await start(l, "leitung")).status).toBe(200);
  });

  test("fehlt der Rolle jeder Teil, ist es 403; ein Teil genügt für 200", async () => {
    const l = await neuesLager();
    await entziehe(l, [
      ...ALLES_LESEN,
      "wetter.lesen",
      "einteilung.lesen",
      "einteilung.bearbeiten",
    ]);
    // Höcks der Art team bleiben
    const a = await heute(l, "mitglied");
    expect(a.status).toBe(200);
    expect(a.body.wetter).toBeNull();
    expect(a.body.schichten).toBeNull();
    expect(a.body.tagesseite).toBeNull();
    expect(a.body.anwesenheit).toBeNull();
    expect(titel(a.body.hoecks)).toEqual(["Teamhöck"]);
    await entziehe(l, ["hoecks.team_lesen"]);
    expect((await heute(l, "mitglied")).status).toBe(403);
    // Meine Woche: die eigenen Aufgaben (aufgaben.eigene) sind noch da
    expect((await woche(l, "mitglied")).status).toBe(200);
    await entziehe(l, ["aufgaben.eigene"]);
    expect((await woche(l, "mitglied")).status).toBe(403);
  });
});

describe("Heute", () => {
  test("die Lagerleitung sieht alle Teile des Tages", async () => {
    const l = await neuesLager({ ort: true });
    const a = await heute(l, "lagerleitung");
    expect(a.status).toBe(200);
    expect(a.body.datum).toBe(HEUTE);
    expect(a.body.lagertag).toMatchObject({ id: l.tag(HEUTE), datum: HEUTE });
    expect(a.body.tagesseite.seite.notiz).toBe("Ausflugstag");
    expect(
      a.body.tagesseite.bloecke.map((b: { text: string }) => b.text),
    ).toEqual(["Sonnencreme"]);
    // Die Aufgaben mit Frist heute stehen in der Tagesseite
    expect(titel(a.body.tagesseite.aufgaben)).toEqual(["Heutiges"]);
    expect(a.body.wetter.tag).toMatchObject({ datum: HEUTE });
    expect(a.body.wetter.stand).not.toBeNull();
    // Zusammenfassung nur dieses Tages: drei Leitende anwesend
    expect(a.body.anwesenheit.zeilen).toEqual([
      expect.objectContaining({
        lagertagId: l.tag(HEUTE),
        wert: "A",
        leitende: 3,
        teilnehmende: 0,
      }),
    ]);
    // Nur die Schichten dieses Tages
    expect(a.body.schichten.dienste).toHaveLength(1);
    expect(a.body.schichten.schichten).toHaveLength(2);
    expect(titel(a.body.hoecks)).toEqual(["Leitungshöck", "Teamhöck"]);
    // Kein Notfall in den Aggregaten (gehört zu #393)
    expect(JSON.stringify(a.body)).not.toMatch(/notfall/i);
  });

  test("ohne die Rechte auf alles nur, was an alle geht", async () => {
    const l = await neuesLager({ ort: true });
    await entziehe(l, ALLES_LESEN);
    const a = await heute(l, "mitglied");
    expect(a.status).toBe(200);
    // Tagesseiten und Anwesenheit aller fehlen
    expect(a.body.tagesseite).toBeNull();
    expect(a.body.anwesenheit).toBeNull();
    expect(a.body.wetter.tag).toMatchObject({ datum: HEUTE });
    expect(a.body.schichten.schichten).toHaveLength(2);
    // Nur Team-Höcks und davon nur Datum, Zeit, Titel und Ort
    expect(a.body.hoecks).toHaveLength(1);
    expect(a.body.hoecks[0]).toMatchObject({ titel: "Teamhöck" });
    expect(a.body.hoecks[0]).not.toHaveProperty("art");
    expect(a.body.hoecks[0]).not.toHaveProperty("gaeste");
    expect(JSON.stringify(a.body)).not.toContain("Ausflugstag");
    expect(JSON.stringify(a.body)).not.toContain("Leitungshöck");
  });

  test("die Leitung sieht Tagesseite, Anwesenheit, alle Höcks und die Aufgaben des Tages", async () => {
    const l = await neuesLager();
    const a = await heute(l, "zweite");
    expect(a.body.tagesseite.seite.notiz).toBe("Ausflugstag");
    expect(a.body.anwesenheit.zeilen).toHaveLength(1);
    expect(titel(a.body.hoecks)).toEqual(["Leitungshöck", "Teamhöck"]);
    // Die Leitung hat aufgaben.lesen_alle: die Aufgabe des Tages gehört dazu
    expect(titel(a.body.tagesseite.aufgaben)).toEqual(["Heutiges"]);
  });

  test("ohne Ort kein Wetter und kein Abruf; ein Tag ohne Lagertag zeigt die übrigen Teile", async () => {
    const l = await neuesLager();
    const a = await heute(l, "lagerleitung");
    expect(a.body.wetter).toEqual({ tag: null, stand: null });
    expect(wetterAbrufe).toBe(0);
    jetzt = new Date("2041-06-13T08:00:00Z");
    const b = await heute(l, "lagerleitung");
    expect(b.body.lagertag).toBeNull();
    expect(b.body.tagesseite).toBeNull();
    expect(b.body.anwesenheit).toEqual({ zeilen: [] });
    expect(b.body.schichten).toEqual({
      dienste: expect.any(Array),
      schichten: [],
    });
    expect(b.body.hoecks).toEqual([]);
  });

  test("das Wetter wird höchstens einmal abgerufen, auch mit Tagesseite", async () => {
    const l = await neuesLager({ ort: true });
    await heute(l, "lagerleitung");
    await heute(l, "mitglied");
    await heute(l, "zweite");
    expect(wetterAbrufe).toBe(1);
  });

  test("die Uhr ist Zürcher Zeit", async () => {
    const l = await neuesLager();
    jetzt = new Date("2041-06-11T22:30:00Z");
    expect((await heute(l, "lagerleitung")).body.datum).toBe(HEUTE);
  });
});

describe("Meine Woche", () => {
  test("ein Mitglied ohne die Rechte auf alles sieht nur Eigenes", async () => {
    const l = await neuesLager();
    await entziehe(l, ALLES_LESEN);
    const a = await woche(l, "mitglied");
    expect(a.status).toBe(200);
    expect(a.body).toMatchObject({ von: HEUTE, bis: "2041-06-18" });
    // Offen, eigene, Frist bis Ende der Woche (auch Überfälliges); nicht: erledigt, später, ohne Frist, fremde
    expect(titel(a.body.aufgaben)).toEqual(["Material"]);
    // Eigene Schichten der Woche: heute und in zwei Tagen, nicht in zehn Tagen, nicht die der Leitung
    expect(
      a.body.schichten.map((s: { datum: string }) => s.datum).sort(),
    ).toEqual([HEUTE, addiereTage(HEUTE, 2)]);
    expect(a.body.schichten[0].dienst).toMatchObject({ name: "Küche" });
    expect(
      a.body.schichten.every(
        (s: { personId: string }) => s.personId === konten.mitglied.id,
      ),
    ).toBe(true);
    // Team-Höcks der Woche, reduziert
    expect(titel(a.body.hoecks)).toEqual(["Später", "Teamhöck"]);
    expect(a.body.hoecks[0]).not.toHaveProperty("art");
  });

  test("auch mit dem Recht auf alle Aufgaben nur die eigenen, mit Überfälligem", async () => {
    const l = await neuesLager();
    expect(titel((await woche(l, "lagerleitung")).body.aufgaben)).toEqual([
      "Zelte",
    ]);
    expect(titel((await woche(l, "leitung")).body.aufgaben)).toEqual([
      "Elternbrief",
      "Heutiges",
    ]);
    const a = await woche(l, "lagerleitung");
    expect(titel(a.body.hoecks)).toEqual([
      "Leitungshöck",
      "Später",
      "Teamhöck",
    ]);
  });

  test("Teile ohne Recht sind null", async () => {
    const l = await neuesLager();
    await entziehe(l, [
      "aufgaben.eigene",
      "einteilung.lesen",
      "einteilung.bearbeiten",
    ]);
    // Mit aufgaben.lesen_alle bleiben die Aufgaben, die Schichten fallen weg
    const a = await woche(l, "zweite");
    expect(a.body.schichten).toBeNull();
    expect(a.body.aufgaben).not.toBeNull();
    await entziehe(l, ALLES_LESEN);
    const t = await woche(l, "mitglied");
    expect(t.body.aufgaben).toBeNull();
    expect(t.body.schichten).toBeNull();
    expect(t.body.hoecks).toHaveLength(2);
  });

  test("die Woche rückt mit der Uhr", async () => {
    const l = await neuesLager();
    jetzt = new Date("2041-06-14T08:00:00Z");
    const a = await woche(l, "mitglied");
    expect(a.body).toMatchObject({ von: "2041-06-14", bis: "2041-06-20" });
    // Die Schicht von heute (12.) fällt weg, die vom 14. bleibt
    expect(a.body.schichten.map((s: { datum: string }) => s.datum)).toEqual([
      "2041-06-14",
    ]);
  });
});

describe("Start", () => {
  test("Countdown, Fortschritt, überfällige und eigene Aufgaben", async () => {
    const l = await neuesLager();
    const a = await start(l, "lagerleitung");
    expect(a.status).toBe(200);
    expect(a.body.countdown).toEqual({
      von: "2041-06-20",
      bis: "2041-07-04",
      tageBisBeginn: 8,
      tageBisEnde: 22,
    });
    expect(a.body.fortschritt.aufgaben).toEqual({
      gesamt: 7,
      erledigt: 1,
      ueberfaellig: 1,
    });
    expect(a.body.fortschritt.meilensteine).toMatchObject({
      gesamt: 2,
      vergangen: 1,
      naechster: { titel: "Material bestellt" },
    });
    expect(titel(a.body.ueberfaellig)).toEqual(["Zelte"]);
    expect(titel(a.body.eigene)).toEqual(["Zelte"]);
  });

  test("der Countdown wird negativ, sobald das Lager läuft", async () => {
    const l = await neuesLager();
    jetzt = new Date("2041-06-25T08:00:00Z");
    const a = await start(l, "lagerleitung");
    expect(a.body.countdown).toMatchObject({
      tageBisBeginn: -5,
      tageBisEnde: 9,
    });
  });

  test("die Leitung sieht alle Aufgaben; ohne das Recht nur ihre eigenen", async () => {
    const l = await neuesLager();
    const alle = await start(l, "leitung");
    expect(alle.body.fortschritt.aufgaben.gesamt).toBe(7);
    expect(titel(alle.body.ueberfaellig)).toEqual(["Zelte"]);
    expect(titel(alle.body.eigene)).toEqual(["Elternbrief", "Heutiges"]);
    await entziehe(l, [
      "aufgaben.lesen_alle",
      "aufgaben.bearbeiten",
      "zeitplan.lesen",
    ]);
    const eigene = await start(l, "leitung");
    expect(eigene.status).toBe(200);
    expect(eigene.body.fortschritt.aufgaben).toEqual({
      gesamt: 2,
      erledigt: 0,
      ueberfaellig: 0,
    });
    expect(eigene.body.ueberfaellig).toEqual([]);
    expect(titel(eigene.body.eigene)).toEqual(["Elternbrief", "Heutiges"]);
    // Ohne zeitplan.lesen keine Meilensteine
    expect(eigene.body.fortschritt.meilensteine).toBeNull();
    expect(eigene.body.countdown.tageBisBeginn).toBe(8);
  });

  test("ohne Leserecht auf Aufgaben sind deren Teile null", async () => {
    const l = await neuesLager();
    await entziehe(l, [
      "aufgaben.lesen_alle",
      "aufgaben.bearbeiten",
      "aufgaben.eigene",
    ]);
    const a = await start(l, "leitung");
    expect(a.body.fortschritt.aufgaben).toBeNull();
    expect(a.body.ueberfaellig).toBeNull();
    expect(a.body.eigene).toBeNull();
  });
});

describe("Start und Mein Bereich für alle Rollen (#919)", () => {
  // Ein Zimmer, eine Fahrt und eine Gruppe mit dem Mitglied und einem Kind, eine Packliste, To-dos und eine Umfrage
  async function bestuecke(l: Lager) {
    const basis = { lagerId: l.id, lagerSeq: 0 };
    const team = konten.mitglied.id!;
    const [kind] = await db
      .insert(schema.teilnehmer)
      .values({ ...basis, vorname: "Bereichkind", nachname: "Geheimname" })
      .returning({ id: schema.teilnehmer.id });
    const [z] = await db
      .insert(schema.zimmer)
      .values({ ...basis, name: "Eiger", art: "zimmer", plaetze: 6 })
      .returning({ id: schema.zimmer.id });
    await db.insert(schema.zimmerZuordnung).values([
      { ...basis, zimmerId: z!.id, personId: team },
      { ...basis, zimmerId: z!.id, teilnehmerId: kind!.id },
    ]);
    const [f] = await db
      .insert(schema.fahrt)
      .values({
        ...basis,
        richtung: "hin",
        art: "oev",
        zeit: "08:00",
        treffpunkt: "Bahnhof",
      })
      .returning({ id: schema.fahrt.id });
    await db
      .insert(schema.fahrtMitfahrer)
      .values({ ...basis, fahrtId: f!.id, richtung: "hin", personId: team });
    const [g] = await db
      .insert(schema.gruppe)
      .values({ ...basis, name: "Wölfe" })
      .returning({ id: schema.gruppe.id });
    await db
      .insert(schema.gruppeZuordnung)
      .values({ ...basis, gruppeId: g!.id, personId: team });
    await db.insert(schema.packlistePunkt).values([
      { ...basis, abschnitt: "Kleider", text: "Regenjacke" },
      {
        ...basis,
        abschnitt: "Intern",
        text: "Kasse",
        nurLagerleitung: true,
      },
    ]);
    await db.insert(schema.packlisteEigen).values({
      lagerId: l.id,
      personId: team,
      abschnitt: "Eigenes",
      text: "Buch",
      abgehakt: true,
    });
    await db.insert(schema.todoPrivat).values([
      { lagerId: l.id, personId: team, text: "Packen" },
      { lagerId: l.id, personId: team, text: "Fertig", erledigt: true },
    ]);
    const [beitrag] = await db
      .insert(schema.pinnwandBeitrag)
      .values({ ...basis, titel: "Lagerlied", text: "Welches?" })
      .returning({ id: schema.pinnwandBeitrag.id });
    const [u] = await db
      .insert(schema.umfrage)
      .values({ ...basis, beitragId: beitrag!.id })
      .returning({ id: schema.umfrage.id });
    const [o] = await db
      .insert(schema.umfrageOption)
      .values({ ...basis, umfrageId: u!.id, text: "A", reihenfolge: 0 })
      .returning({ id: schema.umfrageOption.id });
    await db.insert(schema.umfrageStimme).values({
      ...basis,
      umfrageId: u!.id,
      optionId: o!.id,
      personId: team,
    });
    return { beitragId: beitrag!.id };
  }

  test("ohne die Rechte auf alles: Start mit dem Eigenen, Zahlen nur der eigenen, ohne Check, nie ein Kind", async () => {
    const l = await neuesLager();
    await entziehe(l, ALLES_LESEN);
    const { beitragId } = await bestuecke(l);
    const a = await start(l, "mitglied");
    expect(a.status).toBe(200);
    // Ohne das Recht auf alle zählt die Leitung nur die eigenen
    expect(a.body.fortschritt.aufgaben).toEqual({
      gesamt: 4,
      erledigt: 1,
      ueberfaellig: 0,
    });
    expect(a.body.check).toBeNull();
    expect(titel(a.body.eigene)).toEqual(["Material", "Ohne Frist", "Wasser"]);
    expect(a.body).toMatchObject({
      zimmer: { name: "Eiger", art: "zimmer" },
      fahrten: [{ richtung: "hin", zeit: "08:00", treffpunkt: "Bahnhof" }],
      gruppe: { name: "Wölfe" },
      packliste: { punkte: 2, gepackt: 1 },
      todos: { offen: 1 },
      naechsterDienst: { datum: HEUTE, dienst: "Küche", ende: null },
      // Alle vier Mitglieder dürfen abstimmen
      umfrage: { beitragId, titel: "Lagerlied", teilnehmende: 1 },
    });
    expect(a.body.umfrage.berechtigte).toBe(4);
    expect(JSON.stringify(a.body)).not.toMatch(/Bereichkind|Geheimname/);
    expect(
      antwortVerletzungen("/api/v1/lager/{id}/start", "get", 200, a.body),
    ).toEqual([]);

    const w = await woche(l, "mitglied");
    expect(w.body).toMatchObject({
      zimmer: { name: "Eiger" },
      gruppe: { name: "Wölfe" },
      packliste: { punkte: 2, gepackt: 1 },
      todos: { offen: 1 },
    });
    expect(JSON.stringify(w.body)).not.toMatch(/Bereichkind|Geheimname/);
    // Fremdes bleibt fremd
    expect((await woche(l, "leitung")).body).toMatchObject({
      zimmer: null,
      fahrten: [],
      gruppe: null,
      todos: { offen: 0 },
    });
  });

  test("ohne das Recht der Quelle ist der Teil null; ohne start.lesen 403", async () => {
    const l = await neuesLager();
    await bestuecke(l);
    await entziehe(l, [
      "einteilung.lesen",
      "einteilung.bearbeiten",
      "packliste.lesen",
      "pinnwand.lesen",
      "pinnwand.bearbeiten",
    ]);
    expect((await start(l, "mitglied")).body).toMatchObject({
      zimmer: null,
      fahrten: null,
      gruppe: null,
      packliste: null,
      naechsterDienst: null,
      umfrage: null,
      todos: { offen: 1 },
    });
    await entziehe(l, ["start.lesen"]);
    expect((await start(l, "mitglied")).status).toBe(403);
  });

  test("Lagerleitung: Check-Stand in Zahlen; Heute nennt Fälliges und To-dos", async () => {
    const l = await neuesLager();
    const a = await start(l, "lagerleitung");
    expect(a.body.check).toMatchObject({
      stand: "offen",
      offen: expect.any(Number),
      hinweise: expect.any(Number),
    });
    const h = await heute(l, "leitung");
    expect(titel(h.body.faellig)).toEqual(["Heutiges"]);
    expect(h.body.todos).toEqual({ offen: 0 });
  });
});

describe("Datenbanklast", () => {
  test("die Zahl der Abfragen hängt nicht von der Datenmenge ab", async () => {
    const l = await neuesLager({ ort: true });
    const zaehle = async (pfad: string, p: Wer) => {
      const vor = abfragen;
      expect((await lies(konten[p], pfad)).status).toBe(200);
      return abfragen - vor;
    };
    const pfade = (["heute", "meine-woche", "start"] as const).map(
      (teil) => `/api/v1/lager/${l.id}/${teil}`,
    );
    // Einmal warm laufen lassen: Der Wetterabruf und sein Zwischenspeicher zählen sonst mit
    for (const pfad of pfade) await zaehle(pfad, "lagerleitung");
    const wenige = [];
    for (const pfad of pfade) wenige.push(await zaehle(pfad, "lagerleitung"));

    await db.insert(schema.aufgabe).values(
      Array.from({ length: 60 }, (_, i) => ({
        lagerId: l.id,
        lagerSeq: 0,
        titel: `Masse ${i}`,
        verantwortlichPersonId: konten.lagerleitung.id!,
        frist: i % 2 ? HEUTE : addiereTage(HEUTE, -1),
      })),
    );
    await db.insert(schema.hoeck).values(
      Array.from({ length: 40 }, (_, i) => ({
        lagerId: l.id,
        lagerSeq: 0,
        art: "team" as const,
        datum: HEUTE,
        titel: `Masse ${i}`,
      })),
    );
    await db.insert(schema.meilenstein).values(
      Array.from({ length: 30 }, (_, i) => ({
        lagerId: l.id,
        lagerSeq: 0,
        titel: `Masse ${i}`,
        datum: addiereTage(HEUTE, i),
      })),
    );
    const viele = [];
    for (const pfad of pfade) viele.push(await zaehle(pfad, "lagerleitung"));

    expect(viele).toEqual(wenige);
    // Policy 4 (Sitzung, Konto, Lager mit Rolle, Rechte). Seit #919 dazu: Heute 2 (To-dos, Fälliges), Meine Woche 5 (Mein Bereich), Start 15 (Mein Bereich, Dienst, Umfrage, Lager-Check)
    const [h, w, s] = viele as [number, number, number];
    expect(h).toBeLessThanOrEqual(16);
    expect(w).toBeLessThanOrEqual(13);
    expect(s).toBeLessThanOrEqual(26);
  });
});

describe("Widget-Stand (#848)", () => {
  test.each(LAGER_PERSONAS)("%s: Rechte wie das Lager selbst", async (p) => {
    const l = await neuesLager();
    const erwartet: Record<LagerPersona, number> = {
      abteilungsleitung: 200,
      lagerleitung: 200,
      leitung: 200,
      ohneMitgliedschaft: 404,
      fremdeAbteilung: 404,
      ohneLogin: 401,
    };
    expect((await widget(l, p)).status).toBe(erwartet[p]);
  });

  test("unbekanntes Lager ist 404, ein abgeschlossenes lässt sich lesen", async () => {
    expect(
      (
        await lies(
          konten.lagerleitung,
          "/api/v1/lager/00000000-0000-4000-8000-000000000000/widget",
        )
      ).status,
    ).toBe(404);
    const l = await neuesLager({ status: "abgeschlossen" });
    expect((await widget(l, "mitglied")).status).toBe(200);
  });

  test("nur Zahlen und Daten, je Rolle mit dem Leserecht der Quelle", async () => {
    const l = await neuesLager();
    await db.insert(schema.lagerBenachrichtigung).values(
      [null, null, new Date()].map((gelesenAm) => ({
        lagerId: l.id,
        personId: konten.mitglied.id!,
        art: "pinnwand",
        objektTyp: "pinnwand",
        objektId: l.id,
        gelesenAm,
      })),
    );
    // Ein Kind im selben Dienst heute: Es zählt nicht und sein Name erscheint nie
    const [kind] = await db
      .insert(schema.teilnehmer)
      .values({
        lagerId: l.id,
        lagerSeq: 0,
        vorname: "Widgetkind",
        nachname: "Geheimname",
      })
      .returning({ id: schema.teilnehmer.id });
    const [kueche] = await db
      .select({ id: schema.dienst.id })
      .from(schema.dienst)
      .where(eq(schema.dienst.lagerId, l.id));
    await db.insert(schema.schicht).values({
      lagerId: l.id,
      lagerSeq: 0,
      lagertagId: l.tag(HEUTE),
      tagesabschnittId: l.abschnittId,
      dienstId: kueche!.id,
      teilnehmerId: kind!.id,
    });
    await entziehe(l, ["tagesseiten.lesen", "tagesseiten.bearbeiten"]);
    const team = await widget(l, "mitglied");
    expect(team.body).toEqual({
      heute: HEUTE,
      tageBisBeginn: 8,
      tageBisEnde: 22,
      eigeneDiensteHeute: 1,
      eigeneDienste: [
        { dienst: "Küche", abschnitt: "Tag", zeit: null, ende: null },
      ],
      // Ohne tagesseiten.lesen
      wichtigHeute: null,
      wichtigTitel: null,
      eigeneAufgaben: {
        offen: 3,
        ueberfaellig: 0,
        heute: 0,
        naechsteFrist: addiereTage(HEUTE, 3),
      },
      // Nach Frist, ohne Frist zuletzt; erledigte fehlen
      naechsteAufgaben: [
        {
          id: expect.any(String),
          titel: "Material",
          frist: addiereTage(HEUTE, 3),
        },
        {
          id: expect.any(String),
          titel: "Wasser",
          frist: addiereTage(HEUTE, 20),
        },
        { id: expect.any(String), titel: "Ohne Frist", frist: null },
      ],
      ungelesen: 2,
    });
    expect(
      antwortVerletzungen("/api/v1/lager/{id}/widget", "get", 200, team.body),
    ).toEqual([]);
    // Keine Namen von Personen, keine Texte ausser denen von W3 und W4
    expect(JSON.stringify(team.body)).not.toMatch(
      /Widgetkind|Geheimname|Küchenplan|Tag 20|Aggregatelager|Ausflugstag|personId|teilnehmer/,
    );

    await freigeben(l);
    const leitung = await widget(l, "leitung");
    expect(leitung.body).toMatchObject({
      eigeneDiensteHeute: 1,
      wichtigHeute: 1,
      wichtigTitel: ["Sonnencreme"],
      eigeneAufgaben: {
        offen: 2,
        ueberfaellig: 0,
        heute: 1,
        naechsteFrist: HEUTE,
      },
      ungelesen: 0,
    });
    // Nur die eigenen Aufgaben, obwohl die Leitung alle liest
    expect(
      leitung.body.naechsteAufgaben.map((a: { titel: string }) => a.titel),
    ).toEqual(["Heutiges", "Elternbrief"]);
    const lagerleitung = await widget(l, "lagerleitung");
    expect(lagerleitung.body).toMatchObject({
      eigeneDiensteHeute: 0,
      eigeneDienste: [],
      eigeneAufgaben: {
        offen: 1,
        ueberfaellig: 1,
        heute: 0,
        naechsteFrist: null,
      },
      naechsteAufgaben: [{ titel: "Zelte", frist: addiereTage(HEUTE, -2) }],
    });
  });

  test("ohne Leserecht der Quelle ist der Teil null", async () => {
    const l = await neuesLager();
    await entziehe(l, [
      ...ALLES_LESEN,
      "einteilung.lesen",
      "einteilung.bearbeiten",
      "aufgaben.eigene",
    ]);
    const a = await widget(l, "mitglied");
    expect(a.status).toBe(200);
    expect(a.body).toMatchObject({
      eigeneDiensteHeute: null,
      eigeneDienste: null,
      wichtigHeute: null,
      wichtigTitel: null,
      eigeneAufgaben: null,
      naechsteAufgaben: null,
      ungelesen: 0,
      tageBisBeginn: 8,
    });

    // Ohne Tagesseiten fehlt «Wichtig heute» auch der Leitung, der Rest bleibt
    await freigeben(l);
    await entziehe(l, ["tagesseiten.lesen", "tagesseiten.bearbeiten"]);
    const b = await widget(l, "leitung");
    expect(b.body).toMatchObject({
      wichtigHeute: null,
      wichtigTitel: null,
      eigeneDiensteHeute: 1,
    });
    expect(b.body.naechsteAufgaben).toHaveLength(2);
  });

  test("Grenzen: höchstens zwei Titel «Wichtig», drei Aufgaben, Dienste nach Abschnitt", async () => {
    const l = await neuesLager();
    const [seite] = await db
      .select({ id: schema.tagesseite.id })
      .from(schema.tagesseite)
      .where(eq(schema.tagesseite.lagerId, l.id));
    await db.insert(schema.tagesseiteBlock).values(
      ["\n  Zweite Zeile zuerst  \nRest", "x".repeat(70), "Dritter"].map(
        (text, i) => ({
          lagerId: l.id,
          lagerSeq: 0,
          seiteId: seite!.id,
          art: "wichtig" as const,
          text,
          reihenfolge: i + 1,
        }),
      ),
    );
    await db.insert(schema.aufgabe).values(
      ["B", "a", "C"].map((t, i) => ({
        lagerId: l.id,
        lagerSeq: 0,
        titel: t,
        verantwortlichPersonId: konten.leitung.id!,
        frist: addiereTage(HEUTE, -1),
        reihenfolge: i === 2 ? 0 : 5,
      })),
    );
    // Ein zweiter Abschnitt vor dem ersten, mit Zeit
    const [frueh] = await db
      .insert(schema.tagesabschnitt)
      .values({
        lagerId: l.id,
        lagerSeq: 0,
        name: "Morgen",
        zeit: "07:30",
        ende: "09:00",
        reihenfolge: 0,
      })
      .returning({ id: schema.tagesabschnitt.id });
    await db
      .update(schema.tagesabschnitt)
      .set({ reihenfolge: 1 })
      .where(eq(schema.tagesabschnitt.id, l.abschnittId));
    const [zmorge] = await db
      .insert(schema.dienst)
      .values({
        lagerId: l.id,
        lagerSeq: 0,
        name: "Zmorge",
        tagesabschnittId: frueh!.id,
      })
      .returning({ id: schema.dienst.id });
    await db.insert(schema.schicht).values({
      lagerId: l.id,
      lagerSeq: 0,
      lagertagId: l.tag(HEUTE),
      tagesabschnittId: frueh!.id,
      dienstId: zmorge!.id,
      personId: konten.leitung.id!,
    });

    const { body } = await widget(l, "leitung");
    expect(body.wichtigHeute).toBe(4);
    // Reihenfolge der Tagesseite: «Sonnencreme» steht zuerst
    expect(body.wichtigTitel).toEqual(["Sonnencreme", "Zweite Zeile zuerst"]);
    expect(body.eigeneDiensteHeute).toBe(2);
    expect(body.eigeneDienste).toEqual([
      { dienst: "Zmorge", abschnitt: "Morgen", zeit: "07:30", ende: "09:00" },
      { dienst: "Küche", abschnitt: "Tag", zeit: null, ende: null },
    ]);
    expect(body.eigeneAufgaben.offen).toBe(5);
    // Gleiche Frist: zuerst die Reihenfolge, dann der Titel ohne Gross- und Kleinschreibung
    expect(
      body.naechsteAufgaben.map((a: { titel: string }) => a.titel),
    ).toEqual(["C", "a", "B"]);
    expect(
      antwortVerletzungen("/api/v1/lager/{id}/widget", "get", 200, body),
    ).toEqual([]);
  });

  test("Titel fürs Widget: erste nicht leere Zeile, höchstens 60 Zeichen", () => {
    expect(widgetTitel("  \n Zelte  \nmehr")).toBe("Zelte");
    expect(widgetTitel(" \n  ")).toBeNull();
    expect(widgetTitel("x".repeat(60))).toBe("x".repeat(60));
    expect(widgetTitel(`${"x".repeat(58)} yyy`)).toBe(`${"x".repeat(58)}…`);
    expect(Array.from(widgetTitel("😀".repeat(70))!)).toHaveLength(60);
  });

  test("Datenbanklast: die Zahl der Abfragen hängt nicht von der Zahl der Zeilen ab", async () => {
    const l = await neuesLager();
    abfragen = 0;
    await widget(l, "leitung");
    const wenige = abfragen;
    await db.insert(schema.aufgabe).values(
      Array.from({ length: 30 }, (_, i) => ({
        lagerId: l.id,
        lagerSeq: 0,
        titel: `Mehr ${i}`,
        verantwortlichPersonId: konten.leitung.id!,
        frist: addiereTage(HEUTE, i),
      })),
    );
    abfragen = 0;
    await widget(l, "leitung");
    expect(abfragen).toBe(wenige);
  });
});
