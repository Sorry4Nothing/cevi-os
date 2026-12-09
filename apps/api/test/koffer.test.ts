import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { erstelleAktivitaetsprotokoll } from "../src/aktivitaet.js";
import { erstelleApp } from "../src/app.js";
import {
  erstelleSchalterZustand,
  type SchalterArt,
  type SchalterBereich,
} from "../src/bereichsschalter.js";
import { erstelleDb } from "../src/db/client.js";
import * as schema from "../src/db/schema.js";
import {
  erzeugeKofferSchluessel,
  KOFFER_SCHLUESSEL_FORMAT,
  widerrufeKofferSchluessel,
} from "../src/koffer.js";
import { KOFFER_ANFRAGEN } from "../src/routes/koffer.js";
import { ladeSeiten } from "../src/seiten.js";
import {
  bereiteAuthTestsVor,
  erstelleTestAuth,
  zufallsIp,
} from "./hilfen/auth.js";
import { API_URL } from "./hilfen/datenbank.js";
import {
  erstelleWelt,
  legePersonaAn,
  type PersonaKonto,
  type Welt,
} from "./hilfen/personas.js";

// Outpost-Koffer (#932): Geräteschlüssel, die vier Routen und die Lagersanität. Alle Schlüssel entstehen hier im Test.
bereiteAuthTestsVor();

const sql = postgres(API_URL);
const db = erstelleDb(sql);
const auth = erstelleTestAuth(db);
const zustand = erstelleSchalterZustand();
const protokoll = erstelleAktivitaetsprotokoll(db, { taktMs: null });
const neueApp = () =>
  erstelleApp({
    appMinVersion: "1.2.0",
    sql,
    db,
    auth,
    seiten: ladeSeiten(),
    schalter: zustand,
    aktivitaet: protokoll,
  });
const app = neueApp();
afterAll(async () => {
  protokoll.stopp();
  await sql.end();
});

const PERSONEN = "/api/v1/koffer/personen";
const LAGER = "/api/v1/koffer/lager";
const mitgliederVon = (id: string) => `${LAGER}/${id}/mitglieder`;
const kontakteVon = (id: string) => `${LAGER}/${id}/notfallkontakte`;

let welt: Welt;
let admin: PersonaKonto;
let leitende: PersonaKonto;
let koffer: { id: string; schluessel: string };
let demoKoffer: { id: string; schluessel: string };
let ids: Record<
  | "mitCeviName"
  | "gesperrt"
  | "deaktiviert"
  | "kind"
  | "entwickler"
  | "gesperrterEntwickler"
  | "fremd",
  string
>;
let lagerIds: Record<
  "aktiv" | "entwurf" | "abgeschlossen" | "archiviert" | "fremd",
  string
>;

async function konto(extra: Partial<typeof schema.user.$inferInsert> = {}) {
  const [zeile] = await db
    .insert(schema.user)
    .values({
      name: "Erfundene Person",
      email: `${randomUUID()}@example.org`,
      username: `koffer.${randomUUID().slice(0, 8)}`,
      abteilungId: welt.testabteilungId,
      mussPasswortAendern: false,
      ...extra,
    })
    .returning({ id: schema.user.id });
  return zeile!.id;
}

// Ohne eigene Adresse teilten sich alle Tests die Begrenzung
const hole = (
  pfad: string,
  schluessel?: string,
  kopf: Record<string, string> = {},
  ziel = app,
) =>
  ziel.request(pfad, {
    headers: {
      "x-forwarded-for": zufallsIp(),
      ...(schluessel && { authorization: `Bearer ${schluessel}` }),
      ...kopf,
    },
  });
const json = async <T>(antwort: Response) => (await antwort.json()) as T;
type Person = {
  id: string;
  name: string;
  ceviName: string | null;
  entwickler: boolean;
};
// Die Testdatenbank teilen sich alle Dateien: Entwickler anderer Dateien stehen mit in der Liste und zählen hier nicht
const ohneAndereEntwickler = (liste: Person[]) =>
  liste.filter((p) => !p.entwickler || p.id === ids.entwickler);
const personen = async (schluessel: string) =>
  ohneAndereEntwickler(
    (await json<{ personen: Person[] }>(await hole(PERSONEN, schluessel)))
      .personen,
  );

beforeAll(async () => {
  welt = await erstelleWelt(db, auth);
  [admin, leitende] = await Promise.all([
    legePersonaAn(welt, "admin"),
    legePersonaAn(welt, "leitendeA"),
  ]);
  const demo = welt.demoAbteilungId;
  ids = {
    mitCeviName: await konto({ ceviName: "Biber" }),
    gesperrt: await konto({ banned: true }),
    deaktiviert: await konto({ deaktiviertAm: new Date() }),
    kind: await konto(),
    entwickler: await konto({ abteilungId: demo }),
    gesperrterEntwickler: await konto({ abteilungId: demo, banned: true }),
    fremd: await konto({ abteilungId: demo }),
  };
  await db
    .update(schema.kind)
    .set({ userId: ids.kind })
    .where(eq(schema.kind.id, welt.kindAId));
  await db
    .insert(schema.plattformEntwickler)
    .values([{ userId: ids.entwickler }, { userId: ids.gesperrterEntwickler }]);

  const lager = async (
    status: (typeof schema.lager.$inferSelect)["status"],
    abteilungId = welt.testabteilungId,
    ort: { ort: string; adresse: string } | null = null,
  ) =>
    (
      await db
        .insert(schema.lager)
        .values({
          abteilungId,
          titel: `Testlager ${status}`,
          von: "2027-07-10",
          bis: "2027-07-24",
          status,
          ...ort,
        })
        .returning({ id: schema.lager.id })
    )[0]!.id;
  lagerIds = {
    aktiv: await lager("aktiv", welt.testabteilungId, {
      ort: "Musterhausen",
      adresse: "Waldweg 1, 9999 Musterhausen",
    }),
    entwurf: await lager("entwurf"),
    abgeschlossen: await lager("abgeschlossen"),
    archiviert: await lager("archiviert"),
    fremd: await lager("aktiv", demo),
  };
  await db.insert(schema.lagerMitglied).values([
    { lagerId: lagerIds.aktiv, personId: leitende.id!, rolle: "lagerleitung" },
    {
      lagerId: lagerIds.aktiv,
      personId: ids.mitCeviName,
      rolle: "leitung",
      sanitaet: true,
    },
    { lagerId: lagerIds.aktiv, personId: ids.gesperrt, rolle: "leitung" },
    { lagerId: lagerIds.aktiv, personId: ids.deaktiviert, rolle: "leitung" },
    { lagerId: lagerIds.aktiv, personId: ids.kind, rolle: "leitung" },
    // Eine falsche Zeile einer fremden Abteilung gibt nichts frei
    { lagerId: lagerIds.aktiv, personId: ids.fremd, rolle: "lagerleitung" },
  ]);

  // Notfallkontakte des aktiven Lagers: erfasste (Name, Konto mit eigener Nummer) und Ressort «si» mit Teilbereich. Alle Nummern sind erfunden
  const nummer = (n: string) => `+41 79 555 ${n}`;
  await Promise.all([
    db
      .update(schema.user)
      .set({ telefon: nummer("01 01") })
      .where(eq(schema.user.id, ids.mitCeviName)),
    db
      .update(schema.user)
      .set({ telefon: nummer("09 09") })
      .where(eq(schema.user.id, leitende.id!)),
    db
      .update(schema.user)
      .set({ telefon: nummer("03 03") })
      .where(eq(schema.user.id, ids.fremd)),
  ]);
  const kontakt = (
    reihenfolge: number,
    funktion: string,
    wer: { name: string } | { personId: string },
    telefon: string | null,
  ) => ({
    lagerId: lagerIds.aktiv,
    lagerSeq: 0,
    reihenfolge,
    funktion,
    telefon,
    ...wer,
  });
  await db
    .insert(schema.notfallKontakt)
    .values([
      kontakt(0, "Arzt", { name: "Erfundener Arzt" }, nummer("00 00")),
      kontakt(1, "Küche", { personId: leitende.id! }, nummer("02 02")),
      kontakt(2, "Kind", { personId: ids.kind }, nummer("04 04")),
      kontakt(3, "Gesperrt", { personId: ids.gesperrt }, nummer("05 05")),
      kontakt(4, "Deaktiviert", { personId: ids.deaktiviert }, nummer("06 06")),
    ]);
  const [sicherheit] = await db
    .insert(schema.ressort)
    .values({
      lagerId: lagerIds.aktiv,
      lagerSeq: 0,
      kuerzel: "si",
      name: "Sicherheit",
      leitungPersonId: ids.mitCeviName,
      stvPersonId: ids.fremd,
      reihenfolge: 0,
    })
    .returning({ id: schema.ressort.id });
  await db.insert(schema.ressort).values({
    lagerId: lagerIds.aktiv,
    lagerSeq: 0,
    kuerzel: "si-feuer",
    name: "Feuer",
    parentId: sicherheit!.id,
    leitungPersonId: ids.entwickler,
    reihenfolge: 1,
  });

  const neu = (abteilungId: string, name: string) =>
    erzeugeKofferSchluessel(db, { abteilungId, name, tage: 30 });
  koffer = await neu(welt.testabteilungId, "Koffer 1");
  demoKoffer = await neu(demo, "Demo-Koffer");
});

describe("Geräteschlüssel", () => {
  test("gespeichert ist nur der Hash; erzeugen und widerrufen stehen im Audit-Log", async () => {
    expect(koffer.schluessel).toMatch(KOFFER_SCHLUESSEL_FORMAT);
    const weg = await erzeugeKofferSchluessel(db, {
      abteilungId: welt.testabteilungId,
      name: "Weg",
      tage: 1,
    });
    const [zeile] = await db
      .select()
      .from(schema.kofferSchluessel)
      .where(eq(schema.kofferSchluessel.id, weg.id));
    expect(JSON.stringify(zeile)).not.toContain(weg.schluessel.slice(4));
    expect(await widerrufeKofferSchluessel(db, weg.id)).toBe(true);
    expect(await widerrufeKofferSchluessel(db, weg.id)).toBe(false);
    const audit = await db
      .select()
      .from(schema.auditLog)
      .where(eq(schema.auditLog.zielId, weg.id));
    expect(audit.map((a) => [a.akteurId, a.aktion]).sort()).toEqual([
      ["cli", "koffer_schluessel_erzeugt"],
      ["cli", "koffer_schluessel_widerrufen"],
    ]);
  });

  test.each([0, 731, 1.5])("%s Tage Gültigkeit gibt es nicht", async (tage) => {
    await expect(
      erzeugeKofferSchluessel(db, {
        abteilungId: welt.testabteilungId,
        name: "X",
        tage,
      }),
    ).rejects.toThrow(RangeError);
  });

  test("jede Route weist ohne, mit falschem, widerrufenem und abgelaufenem Schlüssel und mit einer Sitzung ab", async () => {
    const widerrufen = await erzeugeKofferSchluessel(db, {
      abteilungId: welt.testabteilungId,
      name: "Widerrufen",
      tage: 1,
    });
    await widerrufeKofferSchluessel(db, widerrufen.id);
    const abgelaufen = await erzeugeKofferSchluessel(db, {
      abteilungId: welt.testabteilungId,
      name: "Abgelaufen",
      tage: 1,
    });
    await db
      .update(schema.kofferSchluessel)
      .set({ ablaufAm: new Date(Date.now() - 1000) })
      .where(eq(schema.kofferSchluessel.id, abgelaufen.id));
    const faelle: [string, string | undefined, Record<string, string>][] = [
      ["ohne", undefined, {}],
      ["falsch", `cvk_${"a".repeat(43)}`, {}],
      ["kein Format", "geheim", {}],
      ["widerrufen", widerrufen.schluessel, {}],
      ["abgelaufen", abgelaufen.schluessel, {}],
      ["Sitzung der Abteilungsleitung", undefined, admin.headers],
      ["Basic", undefined, { authorization: `Basic ${koffer.schluessel}` }],
    ];
    for (const pfad of [
      PERSONEN,
      LAGER,
      mitgliederVon(lagerIds.aktiv),
      kontakteVon(lagerIds.aktiv),
      "/api/v1/koffer/gibt-es-nicht",
    ]) {
      for (const [fall, schluessel, kopf] of faelle) {
        const antwort = await hole(pfad, schluessel, kopf);
        expect(antwort.status, `${fall} ${pfad}`).toBe(401);
        expect(antwort.headers.get("www-authenticate")).toBe("Bearer");
        expect(antwort.headers.get("cache-control")).toBe("no-store");
        // Immer dieselbe Antwort: Der Grund steht nur im Protokoll
        expect(await antwort.json()).toEqual({
          code: "KOFFER_SCHLUESSEL_UNGUELTIG",
          message: "Geräteschlüssel fehlt oder ist ungültig",
        });
      }
    }
  });

  test("ausserhalb von /api/v1/koffer bewirkt der Schlüssel nichts und öffnet keine Sitzung", async () => {
    const routen = new Set(
      app.routes
        .filter(
          (r) =>
            r.method !== "ALL" &&
            r.path.startsWith("/api/") &&
            !r.path.startsWith("/api/v1/koffer"),
        )
        .map((r) => `${r.method} ${r.path.replace(/:\w+/g, "x")}`),
    );
    const abweichler: string[] = [];
    for (const route of routen) {
      const [method, pfad] = route.split(" ") as [string, string];
      // Je eigene Adresse, damit keine Begrenzung den Vergleich stört
      const status = async (kopf: Record<string, string>) =>
        (
          await app.request(pfad, {
            method,
            headers: { "x-forwarded-for": zufallsIp(), ...kopf },
          })
        ).status;
      const ohne = await status({});
      const mit = await status({
        authorization: `Bearer ${koffer.schluessel}`,
      });
      if (mit !== ohne) abweichler.push(`${route} ${ohne} ${mit}`);
    }
    expect(abweichler).toEqual([]);
    expect((await hole("/api/v1/ich", koffer.schluessel)).status).toBe(401);
    const sitzung = await hole("/api/auth/get-session", koffer.schluessel);
    expect(await sitzung.json()).toBeNull();
    expect(sitzung.headers.get("set-cookie")).toBeNull();
  });

  test("die Antworten setzen kein Cookie, und es gibt nur Lesen", async () => {
    const antwort = await hole(PERSONEN, koffer.schluessel);
    expect(antwort.headers.get("set-cookie")).toBeNull();
    expect(antwort.headers.get("access-control-allow-origin")).toBeNull();
    expect(
      (
        await app.request(PERSONEN, {
          method: "POST",
          headers: { authorization: `Bearer ${koffer.schluessel}` },
        })
      ).status,
    ).toBe(404);
  });
});

describe("GET /api/v1/koffer/personen", () => {
  test("genau die Felder des Vertrags, vollständig, ohne Kinder, gesperrte und deaktivierte", async () => {
    const antwort = await hole(PERSONEN, koffer.schluessel);
    expect(antwort.status).toBe(200);
    expect(antwort.headers.get("cache-control")).toBe("no-store");
    const body = await json<{ stand: string; personen: Person[] }>(antwort);
    expect(Object.keys(body).sort()).toEqual(["personen", "stand"]);
    expect(new Date(body.stand).toISOString()).toBe(body.stand);
    for (const p of body.personen) {
      expect(Object.keys(p).sort()).toEqual([
        "ceviName",
        "entwickler",
        "id",
        "name",
      ]);
    }
    const nach = new Map(body.personen.map((p) => [p.id, p]));
    expect(nach.has(ids.gesperrterEntwickler)).toBe(false);
    expect(
      ohneAndereEntwickler(body.personen)
        .map((p) => p.id)
        .sort(),
    ).toEqual(
      [admin.id!, leitende.id!, ids.mitCeviName, ids.entwickler].sort(),
    );
    expect(nach.get(ids.mitCeviName)).toMatchObject({
      ceviName: "Biber",
      entwickler: false,
    });
    expect(nach.get(admin.id!)).toMatchObject({
      ceviName: null,
      entwickler: false,
    });
    expect(nach.get(ids.entwickler)!.entwickler).toBe(true);
  });

  test("der Schlüssel der anderen Abteilung sieht nur deren Konten und die Entwickler", async () => {
    expect((await personen(demoKoffer.schluessel)).map((p) => p.id).sort())
      // Der Entwickler gehört selbst zur Demo-Abteilung
      .toEqual([ids.entwickler, ids.fremd].sort());
  });
});

describe("GET /api/v1/koffer/lager", () => {
  test("nur Entwurf und aktiv der eigenen Abteilung, genau sechs Felder, ohne Hülle", async () => {
    const liste = await json<Record<string, string | null>[]>(
      await hole(LAGER, koffer.schluessel),
    );
    expect(liste.map((l) => l.id).sort()).toEqual(
      [lagerIds.aktiv, lagerIds.entwurf].sort(),
    );
    expect(liste.find((l) => l.id === lagerIds.aktiv)).toEqual({
      id: lagerIds.aktiv,
      titel: "Testlager aktiv",
      von: "2027-07-10",
      bis: "2027-07-24",
      ort: "Musterhausen",
      adresse: "Waldweg 1, 9999 Musterhausen",
    });
    // Ohne Angabe null, und immer genau diese Felder: Koordinaten, Kontakte und Personen gehören nicht dazu
    for (const l of liste)
      expect(Object.keys(l).sort()).toEqual([
        "adresse",
        "bis",
        "id",
        "ort",
        "titel",
        "von",
      ]);
    expect(liste.find((l) => l.id === lagerIds.entwurf)).toMatchObject({
      ort: null,
      adresse: null,
    });
    const demo = await json<{ id: string }[]>(
      await hole(LAGER, demoKoffer.schluessel),
    );
    expect(demo.map((l) => l.id)).toEqual([lagerIds.fremd]);
  });

  test("Mitglieder: nur Zeilen des Lagers, ohne gesperrte, deaktivierte, Kinder und Fremde", async () => {
    const antwort = await hole(
      mitgliederVon(lagerIds.aktiv),
      koffer.schluessel,
    );
    expect(antwort.status).toBe(200);
    const liste = await json<{ personId: string }[]>(antwort);
    // Die Abteilungsleitung ohne Eintrag fehlt
    expect(liste).toEqual(
      [
        { personId: leitende.id!, rolle: "lagerleitung", sanitaet: false },
        { personId: ids.mitCeviName, rolle: "leitung", sanitaet: true },
      ].sort((a, b) => a.personId.localeCompare(b.personId)),
    );
  });

  test("die Abteilungsleitung und Entwickler haben keinen Sonderzugang: Es zählt nur die gespeicherte Rolle", async () => {
    const liste = async () =>
      json<{ personId: string; rolle: string }[]>(
        await hole(mitgliederVon(lagerIds.aktiv), koffer.schluessel),
      );
    const rolleVon = async (personId: string) =>
      (await liste()).find((m) => m.personId === personId)?.rolle;
    expect(await rolleVon(admin.id!)).toBeUndefined();
    expect(await rolleVon(ids.entwickler)).toBeUndefined();
    const dazu = await db
      .insert(schema.lagerMitglied)
      .values([
        { lagerId: lagerIds.aktiv, personId: admin.id!, rolle: "leitung" },
        {
          lagerId: lagerIds.aktiv,
          personId: ids.entwickler,
          rolle: "lagerleitung",
        },
      ])
      .returning({ personId: schema.lagerMitglied.personId });
    expect(await rolleVon(admin.id!)).toBe("leitung");
    expect(await rolleVon(ids.entwickler)).toBe("lagerleitung");
    for (const { personId } of dazu) {
      await db
        .delete(schema.lagerMitglied)
        .where(eq(schema.lagerMitglied.personId, personId));
    }
  });

  test("fremdes, geschlossenes und unbekanntes Lager sind 404, eine ungültige ID 400", async () => {
    for (const id of [
      lagerIds.fremd,
      lagerIds.abgeschlossen,
      lagerIds.archiviert,
      randomUUID(),
    ]) {
      expect(
        (await hole(mitgliederVon(id), koffer.schluessel)).status,
        id,
      ).toBe(404);
    }
    expect(
      (await hole(mitgliederVon(lagerIds.aktiv), demoKoffer.schluessel)).status,
    ).toBe(404);
    expect((await hole(mitgliederVon("x"), koffer.schluessel)).status).toBe(
      400,
    );
  });
});

describe("GET /api/v1/koffer/lager/{id}/notfallkontakte", () => {
  type Kontakt = {
    funktion: string;
    name: string | null;
    telefon: string | null;
  };
  const holeKontakte = async (id = lagerIds.aktiv) =>
    json<Kontakt[]>(await hole(kontakteVon(id), koffer.schluessel));

  test("genau funktion, name und telefon in der Reihenfolge der Notfall-Ansicht, ohne Hülle", async () => {
    // Karte, Notrufnummern und Info-Abschnitte stehen nie in der Antwort
    await db
      .update(schema.lager)
      .set({ kartenLink: "https://karte.example.org/lager" })
      .where(eq(schema.lager.id, lagerIds.aktiv));
    const antwort = await hole(kontakteVon(lagerIds.aktiv), koffer.schluessel);
    expect(antwort.status).toBe(200);
    expect(antwort.headers.get("cache-control")).toBe("no-store");
    expect(antwort.headers.get("set-cookie")).toBeNull();
    const text = await antwort.text();
    expect(text).not.toContain("karte.example.org");
    const liste = JSON.parse(text) as Kontakt[];
    expect(Array.isArray(liste)).toBe(true);
    for (const k of liste) {
      expect(Object.keys(k).sort()).toEqual(["funktion", "name", "telefon"]);
    }
    expect(liste).toEqual([
      // Erfasst mit Name und eigener Nummer
      {
        funktion: "Arzt",
        name: "Erfundener Arzt",
        telefon: "+41 79 555 00 00",
      },
      // Konto mit eigener Nummer: sie geht der Nummer des Kontos vor
      {
        funktion: "Küche",
        name: expect.any(String),
        telefon: "+41 79 555 02 02",
      },
      // Ressort «si» und sein Teilbereich: die Nummer kommt aus dem Konto, ohne Mitgliedschaft im Lager fehlt sie
      {
        funktion: "Sicherheit: Leitung",
        name: "Erfundene Person",
        telefon: "+41 79 555 01 01",
      },
      { funktion: "Feuer: Leitung", name: "Erfundene Person", telefon: null },
    ]);
  });

  test("ein Konto ohne eigene Nummer liefert die Nummer aus dem Konto", async () => {
    const [zeile] = await db
      .insert(schema.notfallKontakt)
      .values({
        lagerId: lagerIds.aktiv,
        lagerSeq: 0,
        reihenfolge: 50,
        funktion: "Hilfe",
        personId: ids.mitCeviName,
      })
      .returning({ id: schema.notfallKontakt.id });
    const liste = await holeKontakte();
    await db
      .delete(schema.notfallKontakt)
      .where(eq(schema.notfallKontakt.id, zeile!.id));
    // Wer schon erfasst ist, kommt nicht noch einmal aus dem Ressort
    expect(liste.map((k) => k.funktion)).toEqual([
      "Arzt",
      "Küche",
      "Hilfe",
      "Feuer: Leitung",
    ]);
    expect(liste.find((k) => k.funktion === "Hilfe")!.telefon).toBe(
      "+41 79 555 01 01",
    );
  });

  test("Kinder, gesperrte, deaktivierte und fremde Konten fehlen, auch als Ressort-Leitung", async () => {
    const text = JSON.stringify(await holeKontakte());
    for (const nummer of ["04 04", "05 05", "06 06", "03 03"]) {
      expect(text).not.toContain(nummer);
    }
    for (const funktion of ["Kind", "Gesperrt", "Deaktiviert"]) {
      expect(text).not.toContain(funktion);
    }
    // Die Stellvertretung der Sicherheit ist ein Konto der fremden Abteilung
    expect(text).not.toContain("Sicherheit: Stellvertretung");
  });

  test("ein Lager ohne Kontakte ist eine leere Liste", async () => {
    expect(await holeKontakte(lagerIds.entwurf)).toEqual([]);
  });

  test("fremdes, geschlossenes und unbekanntes Lager sind 404, eine ungültige ID 400", async () => {
    for (const id of [
      lagerIds.fremd,
      lagerIds.abgeschlossen,
      lagerIds.archiviert,
      randomUUID(),
    ]) {
      expect((await hole(kontakteVon(id), koffer.schluessel)).status, id).toBe(
        404,
      );
    }
    expect(
      (await hole(kontakteVon(lagerIds.aktiv), demoKoffer.schluessel)).status,
    ).toBe(404);
    expect((await hole(kontakteVon("x"), koffer.schluessel)).status).toBe(400);
  });

  test("über der Obergrenze antwortet die Route 409 und kürzt nie", async () => {
    const [voll] = await db
      .insert(schema.lager)
      .values({
        abteilungId: welt.testabteilungId,
        titel: "Volles Lager",
        von: "2027-08-01",
        bis: "2027-08-02",
        status: "aktiv",
      })
      .returning({ id: schema.lager.id });
    try {
      const zeilen = (anzahl: number) =>
        Array.from({ length: anzahl }, (_, i) => ({
          lagerId: voll!.id,
          lagerSeq: 0,
          reihenfolge: i,
          funktion: "Kontakt",
          name: "Erfundene Person",
          telefon: "+41 79 555 00 00",
        }));
      await db.insert(schema.notfallKontakt).values(zeilen(100));
      expect(await holeKontakte(voll!.id)).toHaveLength(100);
      await db
        .insert(schema.notfallKontakt)
        .values(zeilen(1).map((z) => ({ ...z, reihenfolge: 100 })));
      const antwort = await hole(kontakteVon(voll!.id), koffer.schluessel);
      expect(antwort.status).toBe(409);
      expect(await antwort.json()).toEqual({
        code: "LISTE_ZU_GROSS",
        message: "Die Liste ist grösser als erlaubt",
      });
    } finally {
      await db.delete(schema.lager).where(eq(schema.lager.id, voll!.id));
    }
  });

  test("Log und Protokoll nennen nie eine Nummer", async () => {
    const zeilen = vi.spyOn(console, "log").mockImplementation(() => {});
    await holeKontakte();
    await protokoll.leere();
    const log = zeilen.mock.calls.map((a) => String(a[0])).join("\n");
    zeilen.mockRestore();
    expect(log).toContain('"ereignis":"koffer"');
    expect(log).not.toMatch(/79 555|Erfundener Arzt/);
    const eintraege = await db
      .select()
      .from(schema.aktivitaet)
      .where(eq(schema.aktivitaet.objektId, koffer.id));
    expect(JSON.stringify(eintraege)).not.toMatch(/79 555|Erfundener Arzt/);
  });
});

describe("Middlewares", () => {
  const setze = (bereich: SchalterBereich, art: SchalterArt) =>
    zustand.setze({
      id: randomUUID(),
      abteilungId: welt.testabteilungId,
      bereich,
      art,
      hinweis: "intern",
      ende: null,
      websiteOffline: false,
      ausgeloestVon: admin.id!,
      ausgeloestAm: new Date(),
    });
  const stati = async (schluessel = koffer.schluessel) =>
    Promise.all(
      [
        PERSONEN,
        LAGER,
        mitgliederVon(lagerIds.aktiv),
        kontakteVon(lagerIds.aktiv),
      ].map(async (pfad) => (await hole(pfad, schluessel)).status),
    );

  test("die Informationssperre gilt, die Wartung lässt Lesen zu", async () => {
    setze("lager", "sperre");
    expect(await stati()).toEqual([200, 423, 423, 423]);
    zustand.hebeAuf(welt.testabteilungId, "lager", "sperre");
    setze("alles", "sperre");
    expect(await stati()).toEqual([423, 423, 423, 423]);
    expect((await hole(PERSONEN, demoKoffer.schluessel)).status).toBe(200);
    zustand.hebeAuf(welt.testabteilungId, "alles", "sperre");
    setze("alles", "wartung");
    expect(await stati()).toEqual([200, 200, 200, 200]);
    zustand.hebeAuf(welt.testabteilungId, "alles", "wartung");
  });

  test("eine veraltete X-App-Version ist 426", async () => {
    const antwort = await hole(PERSONEN, koffer.schluessel, {
      "x-app-version": "1.0.0",
    });
    expect(antwort.status).toBe(426);
  });

  test("Begrenzung je Adresse (auch Fehlversuche) und je Schlüssel", async () => {
    const zeilen = vi.spyOn(console, "log").mockImplementation(() => {});
    const eigene = neueApp();
    const ip = { "x-forwarded-for": zufallsIp() };
    for (let i = 0; i < KOFFER_ANFRAGEN.max; i++) {
      expect((await hole(PERSONEN, undefined, ip, eigene)).status).toBe(401);
    }
    const zuViel = await hole(PERSONEN, koffer.schluessel, ip, eigene);
    expect(zuViel.status).toBe(429);
    expect(zuViel.headers.get("retry-after")).toBe("900");
    expect(await zuViel.json()).toMatchObject({ code: "ZU_VIELE_ANFRAGEN" });

    for (let i = 0; i < KOFFER_ANFRAGEN.max; i++) {
      expect((await hole(LAGER, koffer.schluessel, {}, eigene)).status).toBe(
        200,
      );
    }
    expect((await hole(LAGER, koffer.schluessel, {}, eigene)).status).toBe(429);

    // Auch die Ablehnungen stehen im Log (SR-52): je Adresse ohne, je Schlüssel mit der ID
    const log = zeilen.mock.calls.map((a) => String(a[0]));
    zeilen.mockRestore();
    const begrenzt = log
      .filter((z) => z.includes('"ergebnis":"begrenzt"'))
      .map((z) => JSON.parse(z) as Record<string, unknown>);
    expect(begrenzt.map((z) => [z.ereignis, z.status, z.schluesselId])).toEqual(
      [
        ["koffer", 429, undefined],
        ["koffer", 429, koffer.id],
      ],
    );
    expect(log.join()).not.toContain(koffer.schluessel.slice(4));
  });

  test("jede Abfrage und jeder Fehlversuch steht in Log und Protokoll, nie der Schlüssel", async () => {
    const zeilen = vi.spyOn(console, "log").mockImplementation(() => {});
    const eigener = await erzeugeKofferSchluessel(db, {
      abteilungId: welt.testabteilungId,
      name: "Protokoll",
      tage: 1,
    });
    await hole(PERSONEN, eigener.schluessel);
    await widerrufeKofferSchluessel(db, eigener.id);
    await hole(PERSONEN, eigener.schluessel);
    await protokoll.leere();
    const log = zeilen.mock.calls.map((a) => String(a[0])).join("\n");
    zeilen.mockRestore();
    expect(log).toContain('"ergebnis":"abfrage"');
    expect(log).toContain('"ergebnis":"widerrufen"');
    expect(log).not.toContain(eigener.schluessel.slice(4));

    const eintraege = await db
      .select()
      .from(schema.aktivitaet)
      .where(eq(schema.aktivitaet.objektId, eigener.id));
    expect(
      eintraege.map((e) => [e.art, e.aktion, e.status, e.fehlerCode]).sort(),
    ).toEqual([
      ["audit", "koffer_schluessel_erzeugt", null, null],
      ["audit", "koffer_schluessel_widerrufen", null, null],
      ["sicherheit", "(koffer abgewiesen)", 401, "KOFFER_WIDERRUFEN"],
      ["system", "koffer_abfrage", 200, null],
    ]);
    expect(JSON.stringify(eintraege)).not.toContain(
      eigener.schluessel.slice(4),
    );
  });
});

describe("Lagersanität in der Verwaltung", () => {
  const setze = (lagerId: string, personId: string, body: object) =>
    app.request(`/api/v1/admin/lager/${lagerId}/mitglieder/${personId}`, {
      method: "PUT",
      headers: { ...admin.headers, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const zeile = async (personId: string) =>
    (
      await db
        .select()
        .from(schema.lagerMitglied)
        .where(eq(schema.lagerMitglied.personId, personId))
    ).find((m) => m.lagerId === lagerIds.entwurf);

  test("setzt, behält beim Rollenwechsel, entzieht und steht im Audit-Log", async () => {
    const person = await konto();
    // Neu ohne Rolle gibt es nicht
    expect(
      (await setze(lagerIds.entwurf, person, { sanitaet: true })).status,
    ).toBe(400);
    expect((await setze(lagerIds.entwurf, person, {})).status).toBe(400);
    expect(
      (await setze(lagerIds.entwurf, person, { rolle: "leitung" })).status,
    ).toBe(204);
    expect(await zeile(person)).toMatchObject({ sanitaet: false });
    await setze(lagerIds.entwurf, person, { sanitaet: true });
    expect(await zeile(person)).toMatchObject({
      rolle: "leitung",
      sanitaet: true,
    });
    await setze(lagerIds.entwurf, person, { rolle: "lagerleitung" });
    expect(await zeile(person)).toMatchObject({
      rolle: "lagerleitung",
      sanitaet: true,
    });
    const { mitglieder } = await json<{
      mitglieder: { personId: string; sanitaet: boolean }[];
    }>(
      await app.request(`/api/v1/admin/lager/${lagerIds.entwurf}/mitglieder`, {
        headers: admin.headers,
      }),
    );
    expect(mitglieder.find((m) => m.personId === person)!.sanitaet).toBe(true);
    await setze(lagerIds.entwurf, person, { sanitaet: false });
    const audit = await db
      .select()
      .from(schema.auditLog)
      .where(eq(schema.auditLog.zielId, lagerIds.entwurf))
      .orderBy(schema.auditLog.erstelltAm);
    expect(
      audit.map((a) => (a.details as { sanitaet?: boolean }).sanitaet),
    ).toEqual([undefined, true, undefined, false]);
  });
});

describe("Koffer-Schlüssel in der Verwaltung (#937)", () => {
  const BASIS = "/api/v1/admin/koffer";
  const sende = (wer: PersonaKonto, id: string, aktion: string) =>
    app.request(`${BASIS}/${id}/${aktion}`, {
      method: "POST",
      headers: wer.headers,
    });
  const lege = (name: string, abteilungId = welt.testabteilungId) =>
    erzeugeKofferSchluessel(db, { abteilungId, name, tage: 365 });
  const laeuftAbIn = (id: string, tage: number) =>
    db
      .update(schema.kofferSchluessel)
      .set({ ablaufAm: new Date(Date.now() + tage * 86_400_000) })
      .where(eq(schema.kofferSchluessel.id, id));
  const zeile = async (id: string) =>
    (
      await db
        .select()
        .from(schema.kofferSchluessel)
        .where(eq(schema.kofferSchluessel.id, id))
    )[0]!;
  const audit = async (id: string) =>
    (
      await db
        .select()
        .from(schema.auditLog)
        .where(eq(schema.auditLog.zielId, id))
    ).map((a) => [a.aktion, a.akteurId]);
  const liste = async (wer: PersonaKonto) => {
    const antwort = await app.request(BASIS, { headers: wer.headers });
    expect(antwort.status).toBe(200);
    const text = await antwort.text();
    expect(text).not.toMatch(/cvk_|hash/i);
    return (
      JSON.parse(text) as {
        schluessel: { id: string; zustand: string; name: string }[];
      }
    ).schluessel;
  };

  test("die Liste zeigt nur die eigene Abteilung, mit Zustand und ohne Schlüssel oder Hash", async () => {
    const [gut, bald, alt, weg] = await Promise.all(
      ["gut", "bald", "alt", "weg"].map((name) => lege(name)),
    );
    await laeuftAbIn(bald!.id, 29);
    await laeuftAbIn(alt!.id, -1);
    await widerrufeKofferSchluessel(db, weg!.id);
    const alle = await liste(admin);
    const zustandVon = (id: string) => alle.find((k) => k.id === id)?.zustand;
    expect([gut, bald, alt, weg].map((k) => zustandVon(k!.id))).toEqual([
      "gueltig",
      "laeuft_ab",
      "abgelaufen",
      "widerrufen",
    ]);
    expect(alle.map((k) => k.id)).not.toContain(demoKoffer.id);
    expect(Object.keys(alle[0]!).sort()).toEqual([
      "ablaufAm",
      "id",
      "name",
      "zustand",
    ]);
  });

  test("verlängern belebt denselben abgelaufenen Schlüssel für 730 Tage", async () => {
    const k = await lege("abgelaufen");
    await laeuftAbIn(k.id, -5);
    expect((await hole(PERSONEN, k.schluessel)).status).toBe(401);
    const antwort = await sende(admin, k.id, "verlaengern");
    expect(antwort.status).toBe(200);
    const { ablaufAm } = await json<{ ablaufAm: string }>(antwort);
    const tage = (Date.parse(ablaufAm) - Date.now()) / 86_400_000;
    expect(tage).toBeGreaterThan(729.9);
    expect(tage).toBeLessThan(730.1);
    expect((await hole(PERSONEN, k.schluessel)).status).toBe(200);
    expect(await audit(k.id)).toContainEqual([
      "koffer_schluessel_verlaengert",
      admin.id,
    ]);
  });

  test("widerrufen bleibt widerrufen", async () => {
    const k = await lege("verloren");
    expect((await sende(admin, k.id, "widerrufen")).status).toBe(204);
    expect((await hole(PERSONEN, k.schluessel)).status).toBe(401);
    const vorher = await zeile(k.id);
    const antwort = await sende(admin, k.id, "verlaengern");
    expect(antwort.status).toBe(409);
    expect((await json<{ code: string }>(antwort)).code).toBe(
      "KOFFER_SCHLUESSEL_WIDERRUFEN",
    );
    expect((await sende(admin, k.id, "widerrufen")).status).toBe(204);
    expect(await zeile(k.id)).toEqual(vorher);
    expect(
      (await audit(k.id)).filter(
        ([aktion]) => aktion === "koffer_schluessel_widerrufen",
      ),
    ).toEqual([["koffer_schluessel_widerrufen", admin.id]]);
  });

  test("fremde Abteilung 404, andere Rollen und ohne zweiten Faktor 403", async () => {
    const k = await lege("bleibt");
    const vorher = await zeile(k.id);
    const [ohneFaktor, demoAdmin] = await Promise.all([
      legePersonaAn(welt, "adminOhneZweitenFaktor"),
      legePersonaAn(welt, "demoAdmin"),
    ]);
    for (const aktion of ["verlaengern", "widerrufen"]) {
      expect((await sende(admin, demoKoffer.id, aktion)).status).toBe(404);
      expect((await sende(admin, randomUUID(), aktion)).status).toBe(404);
      expect((await sende(demoAdmin, k.id, aktion)).status).toBe(404);
      expect((await sende(leitende, k.id, aktion)).status).toBe(403);
      expect((await sende(ohneFaktor, k.id, aktion)).status).toBe(403);
    }
    for (const wer of [leitende, ohneFaktor]) {
      const antwort = await app.request(BASIS, { headers: wer.headers });
      expect(antwort.status).toBe(403);
    }
    expect(await zeile(k.id)).toEqual(vorher);
  });

  test("«Jetzt zu tun» zählt ab 30 Tagen vor Ablauf, nie widerrufene", async () => {
    // Jedes Mal eine neue App: Die Übersicht hat sonst ihren Zwischenspeicher
    const zahl = async () =>
      (
        await json<{ aufgaben: { kofferSchluessel: number } }>(
          await neueApp().request("/api/v1/admin/uebersicht", {
            headers: admin.headers,
          }),
        )
      ).aufgaben.kofferSchluessel;
    const k = await lege("Übersicht");
    const vorher = await zahl();
    await laeuftAbIn(k.id, 31);
    expect(await zahl()).toBe(vorher);
    await laeuftAbIn(k.id, 29);
    expect(await zahl()).toBe(vorher + 1);
    await laeuftAbIn(k.id, -100);
    expect(await zahl()).toBe(vorher + 1);
    await widerrufeKofferSchluessel(db, k.id);
    expect(await zahl()).toBe(vorher);
  });
});

describe("Kommandozeile", () => {
  const starte = (...argumente: string[]) =>
    spawnSync(
      process.execPath,
      ["--import", "tsx", "src/cli/koffer-schluessel.ts", ...argumente],
      {
        cwd: new URL("..", import.meta.url),
        env: { ...process.env, DATABASE_URL: API_URL },
        encoding: "utf8",
        timeout: 60_000,
      },
    );

  test("erzeugt einen gültigen Schlüssel, listet ihn ohne Klartext und widerruft ihn", async () => {
    // Der Name der Abteilung muss eindeutig sein; jede Testdatei legt ihre eigene «Testabteilung» an
    const abteilung = `Kofferabteilung ${randomUUID().slice(0, 8)}`;
    await db.insert(schema.abteilung).values({ name: abteilung });
    const neu = starte(
      "erzeugen",
      "--abteilung",
      abteilung,
      "--name",
      "Koffer CLI",
      "--tage",
      "7",
    );
    expect(neu.status, neu.stderr).toBe(0);
    const schluessel = /cvk_[A-Za-z0-9_-]{43}/.exec(neu.stdout)![0];
    const id = /^ID: (\S+)$/m.exec(neu.stdout)![1]!;
    expect((await hole(PERSONEN, schluessel)).status).toBe(200);
    const liste = starte("liste");
    expect(liste.stdout).toContain(id);
    expect(liste.stdout).not.toContain(schluessel);
    expect(starte("widerrufen", "--id", id).status).toBe(0);
    expect((await hole(PERSONEN, schluessel)).status).toBe(401);
    expect(starte("widerrufen", "--id", id).status).toBe(1);
  });

  test.each([
    [["erzeugen", "--abteilung", "X", "--name", "Y"]],
    [["erzeugen", "--abteilung", "X", "--name", "Y", "--tage", "999"]],
    [["widerrufen", "--id", "keine-uuid"]],
    [["liste", "--id", "x"]],
    [[]],
  ])("%j zeigt die Verwendung und ändert nichts", (argumente) => {
    const lauf = starte(...argumente);
    expect(lauf.status).toBe(1);
    expect(lauf.stderr).toContain("Verwendung:");
  });
});
