import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
  type MockInstance,
} from "vitest";
import { erstelleApp } from "../src/app.js";
import { erstelleDb } from "../src/db/client.js";
import * as schema from "../src/db/schema.js";
import { ladeSeiten } from "../src/seiten.js";
import {
  APP,
  bereiteAuthTestsVor,
  cookiesAus,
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
beforeAll(async () => {
  welt = await erstelleWelt(db, auth);
});

// Jede Anfrage schreibt sonst eine Log-Zeile in die Testausgabe
let ausgabe: MockInstance<typeof console.log>;
beforeEach(() => {
  ausgabe = vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => ausgabe.mockRestore());

async function ich(konto: PersonaKonto) {
  return app.request("/api/v1/ich", { headers: konto.headers });
}

// Eine zweite Sitzung derselben Person, wie auf einem zweiten Gerät
async function zweiteSitzung(konto: PersonaKonto) {
  const anmeldung = await auth.api.signInUsername({
    body: { username: konto.benutzername!, password: konto.passwort! },
    returnHeaders: true,
  });
  return {
    "expo-origin": APP,
    "x-forwarded-for": zufallsIp(),
    cookie: cookiesAus(anmeldung),
  };
}

describe("GET /api/v1/ich", () => {
  test("liefert Profil, Rollen, Stufen und Kinder, ohne E-Mail und Bremsfelder", async () => {
    const konto = await legePersonaAn(welt, "leitendeAElternB");
    const antwort = await ich(konto);
    expect(antwort.status).toBe(200);
    const koerper = await antwort.json();
    expect(koerper).toEqual({
      id: konto.id,
      name: "Leitende A und zugleich Elternteil B",
      ceviName: null,
      geschlecht: null,
      benutzername: konto.benutzername,
      abteilungsleitung: false,
      entwickler: false,
      zweiterFaktor: false,
      // Anmeldung der Tests ohne Origin der App (#785)
      clientArt: "web",
      mussPasswortAendern: false,
      datenschutzGelesenAm: null,
      telefon: null,
      bildUrl: null,
      pushChat: true,
      pushProgramme: true,
      pushAnmeldungen: true,
      pushTerminEntscheid: true,
      pushRaumEntscheid: true,
      pushRaumAnfrage: true,
      pushLadenBestellung: true,
      rollen: [{ stufeId: welt.stufeAId, typ: "leitung" }],
      // Die Rechte der Leitung: Standard der Stufenrolle, ohne zweiten Faktor sichtbar (#650)
      rechte: [
        { recht: "vorschlag.einreichen", geltung: "alle" },
        { recht: "raum.belegung", geltung: "alle" },
        { recht: "anwesenheit.fuehren", geltung: "eigene" },
        { recht: "stufe.einblick", geltung: "eigene" },
      ],
      // Kein Raum-Team, kein Recht (#858)
      raumAnfragenEntscheiden: false,
      // Die Stufen der Rollen und der Kinder, nach Name
      stufen: [
        { id: welt.stufeAId, name: "Stufe A", kuerzel: "A" },
        { id: welt.stufeBId, name: "Stufe B", kuerzel: "B" },
      ],
      kinder: [
        {
          id: welt.kindBId,
          vorname: "Kind",
          nachname: "B",
          stufeId: welt.stufeBId,
        },
      ],
      tags: [],
    });
  });

  test("Raumanfragen entscheiden und eigene Gruppen (#858): Team des Raums ohne Rolle, nur Team und Lager", async () => {
    const konto = await legePersonaAn(welt, "elternA");
    const andere = await legePersonaAn(welt, "leitendeA");
    const zusatz = randomUUID().slice(0, 8);
    const gruppe = (typ: "team" | "lager" | "funktion", name: string) =>
      db
        .insert(schema.tag)
        .values({
          abteilungId: welt.testabteilungId,
          typ,
          name: `${name} ${zusatz}`,
          kuerzel: name.slice(0, 2),
        })
        .returning({ id: schema.tag.id })
        .then(([t]) => t!.id);
    const [team, lager, funktion] = await Promise.all([
      gruppe("team", "Hausteam"),
      gruppe("lager", "Auffahrtslager"),
      gruppe("funktion", "Kasse"),
    ]);
    await db.insert(schema.raum).values({
      abteilungId: welt.testabteilungId,
      name: `Saal ${zusatz}`,
      teamTagId: team,
    });
    await db.insert(schema.personTag).values(
      [team, lager, funktion].map((tagId) => ({
        userId: konto.id!,
        tagId,
      })),
    );
    expect(await (await ich(konto)).json()).toMatchObject({
      raumAnfragenEntscheiden: true,
      // Nach Name; die Funktion fehlt
      tags: [
        { id: lager, name: `Auffahrtslager ${zusatz}`, art: "lager" },
        { id: team, name: `Hausteam ${zusatz}`, art: "team" },
      ],
    });
    // Wer nicht im Team ist, sieht weder den Einstieg noch fremde Gruppen
    expect(await (await ich(andere)).json()).toMatchObject({
      raumAnfragenEntscheiden: false,
      tags: [],
    });
  });

  test("Raumanfragen entscheiden: die Abteilungsleitung entscheidet für Räume ohne Team", async () => {
    const konto = await legePersonaAn(welt, "admin");
    expect(await (await ich(konto)).json()).toMatchObject({
      raumAnfragenEntscheiden: true,
    });
  });

  test("Abteilungsleitung ohne Rollen und Kinder: abteilungsleitung true, leere Listen", async () => {
    const konto = await legePersonaAn(welt, "admin");
    const koerper = await (await ich(konto)).json();
    expect(koerper).toMatchObject({
      abteilungsleitung: true,
      rollen: [],
      stufen: [],
      kinder: [],
    });
  });

  test("Rollen des Vertrags (#736): abteilungsleitung und entwickler, kein Feld admin", async () => {
    const al = await (await ich(await legePersonaAn(welt, "admin"))).json();
    expect(al).toMatchObject({ abteilungsleitung: true, entwickler: false });
    expect(al).not.toHaveProperty("admin");
    // Der Entwickler steht in plattform_entwickler, nicht in user.role
    const dev = await legePersonaAn(welt, "elternA");
    await db.insert(schema.plattformEntwickler).values({ userId: dev.id! });
    const koerper = await (await ich(dev)).json();
    expect(koerper).toMatchObject({
      abteilungsleitung: false,
      entwickler: true,
    });
    expect(koerper).not.toHaveProperty("admin");
    const eltern = await (
      await ich(await legePersonaAn(welt, "elternB"))
    ).json();
    expect(eltern).toMatchObject({
      abteilungsleitung: false,
      entwickler: false,
    });
  });

  test("SL A: Rolle stufenleitung und die Stufe A", async () => {
    const konto = await legePersonaAn(welt, "slA");
    const koerper = await (await ich(konto)).json();
    expect(koerper).toMatchObject({
      abteilungsleitung: false,
      rollen: [{ stufeId: welt.stufeAId, typ: "stufenleitung" }],
      stufen: [{ id: welt.stufeAId, name: "Stufe A", kuerzel: "A" }],
      kinder: [],
    });
  });

  test("mit offenem Pflichtwechsel bleibt GET /ich offen und meldet das Flag", async () => {
    const konto = await legePersonaAn(welt, "mussPasswortAendern");
    const antwort = await ich(konto);
    expect(antwort.status).toBe(200);
    expect(await antwort.json()).toMatchObject({
      mussPasswortAendern: true,
      kinder: [{ id: welt.kindAId }],
    });
  });

  test("ein Kind der Demo-Abteilung und ein inaktives Kind bleiben draussen", async () => {
    const konto = await legePersonaAn(welt, "elternB");
    // Verknüpfung über die Abteilungsgrenze und ein inaktives Kind in einer eigenen Stufe
    const [stufeC] = await db
      .insert(schema.stufe)
      .values({
        abteilungId: welt.testabteilungId,
        name: "Stufe C",
        kuerzel: "C",
      })
      .returning();
    const [inaktiv] = await db
      .insert(schema.kind)
      .values({
        abteilungId: welt.testabteilungId,
        vorname: "Kind",
        nachname: "Inaktiv",
        stufeId: stufeC.id,
        inaktivSeit: new Date(),
      })
      .returning();
    await db.insert(schema.kindEltern).values([
      { kindId: welt.demoKindId, userId: konto.id! },
      { kindId: inaktiv.id, userId: konto.id! },
    ]);
    const koerper = await (await ich(konto)).json();
    expect(koerper).toMatchObject({
      kinder: [{ id: welt.kindBId }],
      stufen: [{ id: welt.stufeBId }],
    });
  });
});

describe("POST /api/v1/ich/datenschutz", () => {
  test("setzt das Datum einmal; ein zweiter Aufruf lässt das erste stehen", async () => {
    const konto = await legePersonaAn(welt, "elternA");
    const datum = async () =>
      (await (await ich(konto)).json()).datenschutzGelesenAm as string | null;
    expect(await datum()).toBeNull();

    const erste = await app.request("/api/v1/ich/datenschutz", {
      method: "POST",
      headers: konto.headers,
    });
    expect(erste.status).toBe(204);
    const gelesenAm = await datum();
    expect(gelesenAm).not.toBeNull();

    const zweite = await app.request("/api/v1/ich/datenschutz", {
      method: "POST",
      headers: konto.headers,
    });
    expect(zweite.status).toBe(204);
    expect(await datum()).toBe(gelesenAm);
  });
});

describe("PATCH /api/v1/ich", () => {
  async function patch(konto: PersonaKonto, body: unknown) {
    return app.request("/api/v1/ich", {
      method: "PATCH",
      headers: { ...konto.headers, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  async function schalter(konto: PersonaKonto) {
    const profil = await (await ich(konto)).json();
    const [zeile] = await db
      .select({
        pushChat: schema.user.pushChat,
        pushProgramme: schema.user.pushProgramme,
      })
      .from(schema.user)
      .where(eq(schema.user.id, konto.id!));
    // Die Antwort von GET /ich und die Zeile müssen übereinstimmen
    expect({
      pushChat: profil.pushChat,
      pushProgramme: profil.pushProgramme,
    }).toEqual(zeile);
    return zeile;
  }

  test.each(["elternA", "leitendeA", "slA", "admin"] as const)(
    "%s schaltet beide Pushes aus und wieder ein, je ein Schalter für sich",
    async (persona) => {
      const konto = await legePersonaAn(welt, persona);
      const andere = await legePersonaAn(welt, "elternB");
      expect(await schalter(konto)).toEqual({
        pushChat: true,
        pushProgramme: true,
      });

      expect((await patch(konto, { pushChat: false })).status).toBe(204);
      expect(await schalter(konto)).toEqual({
        pushChat: false,
        pushProgramme: true,
      });

      expect((await patch(konto, { pushProgramme: false })).status).toBe(204);
      expect(await schalter(konto)).toEqual({
        pushChat: false,
        pushProgramme: false,
      });

      expect(
        (await patch(konto, { pushChat: true, pushProgramme: true })).status,
      ).toBe(204);
      expect(await schalter(konto)).toEqual({
        pushChat: true,
        pushProgramme: true,
      });
      // Eine andere Person bleibt, wie sie war
      expect(await schalter(andere)).toEqual({
        pushChat: true,
        pushProgramme: true,
      });
    },
  );

  test.each([
    ["ein leerer Body", {}],
    ["ein Wert, der kein Boolean ist", { pushChat: "nein" }],
    ["ein fremdes Feld", { abteilungId: "x" }],
    // Das Geschlecht ändert nur, wer Personen bearbeiten darf (#817)
    ["das Geschlecht", { geschlecht: "w" }],
    [
      "ein fremdes Feld neben einem Schalter",
      { pushChat: false, email: "x@example.org" },
    ],
  ])("%s ergibt 400 und ändert nichts", async (_titel, body) => {
    const konto = await legePersonaAn(welt, "elternA");

    const antwort = await patch(konto, body);

    expect(antwort.status).toBe(400);
    expect(await schalter(konto)).toEqual({
      pushChat: true,
      pushProgramme: true,
    });
  });
});

describe("Schalter pushTerminEntscheid und pushRaumEntscheid (#847)", () => {
  test.each(["elternA", "leitendeA", "admin"] as const)(
    "%s sieht beide, standardmässig an, und schaltet jeden für sich",
    async (persona) => {
      const konto = await legePersonaAn(welt, persona);
      const stand = async () => {
        const p = await (await ich(konto)).json();
        return {
          pushTerminEntscheid: p.pushTerminEntscheid,
          pushRaumEntscheid: p.pushRaumEntscheid,
        };
      };
      const patchen = (body: object) =>
        app.request("/api/v1/ich", {
          method: "PATCH",
          headers: { ...konto.headers, "content-type": "application/json" },
          body: JSON.stringify(body),
        });
      expect(await stand()).toEqual({
        pushTerminEntscheid: true,
        pushRaumEntscheid: true,
      });
      expect((await patchen({ pushRaumEntscheid: false })).status).toBe(204);
      expect(await stand()).toEqual({
        pushTerminEntscheid: true,
        pushRaumEntscheid: false,
      });
      expect((await patchen({ pushTerminEntscheid: false })).status).toBe(204);
      expect(await stand()).toEqual({
        pushTerminEntscheid: false,
        pushRaumEntscheid: false,
      });
      expect((await patchen({ pushTerminEntscheid: "ja" })).status).toBe(400);
    },
  );
});

describe("Schalter pushRaumAnfrage und pushLadenBestellung (#915)", () => {
  test.each(["elternA", "leitendeA", "admin"] as const)(
    "%s sieht beide, standardmässig an, und schaltet einen aus",
    async (persona) => {
      const konto = await legePersonaAn(welt, persona);
      const stand = async () => {
        const p = await (await ich(konto)).json();
        return [p.pushRaumAnfrage, p.pushLadenBestellung];
      };
      expect(await stand()).toEqual([true, true]);
      const antwort = await app.request("/api/v1/ich", {
        method: "PATCH",
        headers: { ...konto.headers, "content-type": "application/json" },
        body: JSON.stringify({ pushLadenBestellung: false }),
      });
      expect(antwort.status).toBe(204);
      expect(await stand()).toEqual([true, false]);
    },
  );
});

describe("Schalter pushAnmeldungen", () => {
  test("Leitende sehen ihn und schalten ihn aus und ein", async () => {
    const konto = await legePersonaAn(welt, "leitendeA");
    expect((await (await ich(konto)).json()).pushAnmeldungen).toBe(true);

    const patchen = (wert: boolean) =>
      app.request("/api/v1/ich", {
        method: "PATCH",
        headers: { ...konto.headers, "content-type": "application/json" },
        body: JSON.stringify({ pushAnmeldungen: wert }),
      });
    expect((await patchen(false)).status).toBe(204);
    expect((await (await ich(konto)).json()).pushAnmeldungen).toBe(false);
    expect((await patchen(true)).status).toBe(204);
    expect((await (await ich(konto)).json()).pushAnmeldungen).toBe(true);
  });

  test.each(["elternA", "admin"] as const)(
    "%s ohne Stufenrolle bekommt ihn nicht zu sehen",
    async (persona) => {
      const konto = await legePersonaAn(welt, persona);
      expect(await (await ich(konto)).json()).not.toHaveProperty(
        "pushAnmeldungen",
      );
    },
  );
});

describe("Sitzungen", () => {
  test("«Überall abmelden» beendet jede Sitzung der Person, keine einer anderen", async () => {
    const konto = await legePersonaAn(welt, "elternA");
    const andere = await legePersonaAn(welt, "elternB");
    const zweitgeraet = await zweiteSitzung(konto);
    expect((await ich(konto)).status).toBe(200);
    expect(
      (await app.request("/api/v1/ich", { headers: zweitgeraet })).status,
    ).toBe(200);

    const antwort = await app.request("/api/auth/revoke-sessions", {
      method: "POST",
      headers: konto.headers,
    });
    expect(antwort.status).toBe(200);

    expect((await ich(konto)).status).toBe(401);
    expect(
      (await app.request("/api/v1/ich", { headers: zweitgeraet })).status,
    ).toBe(401);
    const sitzung = await app.request("/api/auth/get-session", {
      headers: konto.headers,
    });
    expect(await sitzung.json()).toBeNull();
    expect((await ich(andere)).status).toBe(200);
  });

  test("Passwort ändern ohne Pflichtwechsel beendet die andere Sitzung; das neue Cookie gilt", async () => {
    const konto = await legePersonaAn(welt, "elternA");
    const zweitgeraet = await zweiteSitzung(konto);

    const antwort = await app.request("/api/auth/change-password", {
      method: "POST",
      headers: { ...konto.headers, "content-type": "application/json" },
      body: JSON.stringify({
        currentPassword: konto.passwort,
        newPassword: "nur-fuer-tests-neu-1",
      }),
    });
    expect(antwort.status).toBe(200);

    const neu = {
      "expo-origin": APP,
      "x-forwarded-for": zufallsIp(),
      cookie: cookiesAus(antwort),
    };
    expect((await app.request("/api/v1/ich", { headers: neu })).status).toBe(
      200,
    );
    expect(
      (await app.request("/api/v1/ich", { headers: zweitgeraet })).status,
    ).toBe(401);
  });
});

describe("Herkunft der App", () => {
  test("cevi-os:// und cevi-os://<host:port> sind vertraut, exp://… nicht", async () => {
    const konto = await legePersonaAn(welt, "elternA");
    const abmelden = (origin: string, cookie: string) =>
      app.request("/api/auth/sign-out", {
        method: "POST",
        headers: {
          "expo-origin": origin,
          "x-forwarded-for": zufallsIp(),
          cookie,
        },
      });

    const fremd = await abmelden("exp://192.0.2.1:8081", konto.headers.cookie);
    expect(fremd.status).toBe(403);
    expect(await fremd.json()).toMatchObject({ code: "INVALID_ORIGIN" });

    // Wie ein Release-Build; die Sitzung lebt noch, der fremde Ursprung wurde vor dem Handler abgewiesen
    expect((await abmelden("cevi-os://", konto.headers.cookie)).status).toBe(
      200,
    );

    // Wie ein Dev-Build, der den Metro-Host in die Herkunft nimmt
    const zweitgeraet = await zweiteSitzung(konto);
    expect(
      (await abmelden("cevi-os://192.0.2.1:8081", zweitgeraet.cookie)).status,
    ).toBe(200);
  });
});

describe("Kein Löschen durch die Person", () => {
  test("DELETE /api/v1/ich gibt es nicht: 404, das Konto bleibt", async () => {
    const konto = await legePersonaAn(welt, "elternA");
    const antwort = await app.request("/api/v1/ich", {
      method: "DELETE",
      headers: { ...konto.headers, "content-type": "application/json" },
      body: JSON.stringify({ passwort: konto.passwort }),
    });
    expect(antwort.status).toBe(404);
    expect((await ich(konto)).status).toBe(200);
  });
});

describe("Keine Freigabe für die Website (#610)", () => {
  test("«Mein Profil» kennt das Feld nicht mehr: PATCH lehnt es ab, GET nennt es nicht", async () => {
    const konto = await legePersonaAn(welt, "elternA");
    const antwort = await app.request("/api/v1/ich", {
      method: "PATCH",
      headers: { ...konto.headers, "content-type": "application/json" },
      body: JSON.stringify({ websiteFreigabe: true }),
    });
    expect(antwort.status).toBe(400);
    expect(await (await ich(konto)).json()).not.toHaveProperty(
      "websiteFreigabe",
    );
  });
});
