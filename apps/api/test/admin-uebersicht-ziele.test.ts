import { beforeAll, describe, expect, test, vi } from "vitest";

// «Jetzt zu tun» führt präzise zum Fall (#894): ein Fall direkt zum Objekt, mehrere zur gefilterten Liste. Dazu die Filter, die die Listen aus der Adresse lesen.
type Modul = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let kacheln: Modul;
let personen: Modul;
let seiten: Modul;
let anlaesse: Modul;

beforeAll(async () => {
  vi.stubGlobal("document", { addEventListener: () => {} });
  vi.stubGlobal("window", { addEventListener: () => {}, history: {} });
  // Als Text, damit tsc die Browserdateien nicht als Module des Programms prüft
  const lade = (name: string) =>
    import(/* @vite-ignore */ `../public/admin/${name}`) as Promise<Modul>;
  kacheln = await lade("uebersicht-kacheln.js");
  personen = await lade("personen.js");
  seiten = await lade("website-seiten.js");
  anlaesse = await lade("termine-anlaesse.js");
  vi.unstubAllGlobals();
});

const KENNUNG = "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b";
const admin = { ich: { abteilungsleitung: true }, zugang: null };
const ziel = (
  schluessel: string,
  n: number,
  kennung?: string,
  ctx: object = admin,
) =>
  kacheln.aufgabeZiel(
    kacheln.AUFGABEN.find(
      (d: { schluessel: string }) => d.schluessel === schluessel,
    ),
    n,
    kennung,
    ctx,
  );

describe("Adressen der Zeilen in «Jetzt zu tun»", () => {
  test("mehrere Fälle: die Liste, gefiltert auf genau diese Fälle", () => {
    expect(ziel("kontenOhneZweitenFaktor", 3)).toBe(
      "#personen/personen/ohne-faktor",
    );
    expect(ziel("websiteAenderungen", 2)).toBe("#website/seiten/geaendert");
    expect(ziel("websiteEntwuerfe", 2)).toBe("#website/seiten/entwurf");
    expect(ziel("anmeldefristen", 2)).toBe("#anlaesse/fristen");
    expect(ziel("terminVorschlaege", 2)).toBe("#termine/vorschlaege");
    expect(ziel("bestellungenBereit", 2)).toBe("#laedeli/bestellungen/bereit");
    expect(ziel("bestellungenOffen", 2)).toBe("#laedeli/bestellungen");
    expect(ziel("raumanfragen", 2)).toBe("#raeume/anfragen");
    expect(ziel("termineOhneKategorie", 2)).toBe("#termine/warnliste");
    expect(ziel("kalenderFehler", 1)).toBe("#termine/outlook");
    expect(ziel("kofferSchluessel", 1)).toBe("#system/koffer");
  });

  test("genau ein Fall mit Kennung: direkt zum Objekt", () => {
    expect(ziel("kontenOhneZweitenFaktor", 1, KENNUNG)).toBe(
      `#personen/personen/${KENNUNG}`,
    );
    expect(ziel("websiteAenderungen", 1, KENNUNG)).toBe(
      `#website/seiten/${KENNUNG}`,
    );
    expect(ziel("websiteEntwuerfe", 1, KENNUNG)).toBe(
      `#website/seiten/${KENNUNG}`,
    );
    expect(ziel("anmeldefristen", 1, KENNUNG)).toBe(`#anlaesse/${KENNUNG}`);
    expect(ziel("terminVorschlaege", 1, KENNUNG)).toBe(
      `#termine/vorschlaege/${KENNUNG}`,
    );
  });

  test("ohne Kennung oder bei mehreren Fällen bleibt es die gefilterte Liste", () => {
    expect(ziel("websiteEntwuerfe", 1)).toBe("#website/seiten/entwurf");
    expect(ziel("websiteEntwuerfe", 2, KENNUNG)).toBe(
      "#website/seiten/entwurf",
    );
    // Bestellungen haben keine eigene Seite: auch ein einziger Fall führt zur gefilterten Liste
    expect(ziel("bestellungenBereit", 1, KENNUNG)).toBe(
      "#laedeli/bestellungen/bereit",
    );
  });

  test("ohne Recht auf die Zielseite kein Link", () => {
    const stufenleitung = {
      ich: { abteilungsleitung: false },
      zugang: { bereiche: ["website"] },
    };
    expect(ziel("websiteEntwuerfe", 1, KENNUNG, stufenleitung)).toBe(
      `#website/seiten/${KENNUNG}`,
    );
    expect(ziel("kontenOhneZweitenFaktor", 1, KENNUNG, stufenleitung)).toBe(
      null,
    );
  });
});

describe("Filter aus der Adresse", () => {
  const person = {
    id: "p",
    deaktiviert: false,
    zweiterFaktor: false,
    abteilungsleitung: false,
    entwickler: false,
  };
  test("Personen ohne zweiten Faktor: wie die Zahl der Übersicht", () => {
    const f = personen.KONTO["ohne-faktor"];
    const keine = new Set<string>();
    expect(f({ ...person, abteilungsleitung: true }, keine)).toBe(true);
    expect(f({ ...person, entwickler: true }, keine)).toBe(true);
    expect(f(person, new Set(["p"]))).toBe(true);
    // Ohne erweitertes Recht braucht es keinen Faktor
    expect(f(person, keine)).toBe(false);
    expect(
      f({ ...person, abteilungsleitung: true, zweiterFaktor: true }, keine),
    ).toBe(false);
    expect(
      f({ ...person, abteilungsleitung: true, deaktiviert: true }, keine),
    ).toBe(false);
  });

  test("Seiten mit Änderungen und Entwürfe", () => {
    expect(seiten.FILTER.geaendert({ aenderungen: true })).toBe(true);
    expect(seiten.FILTER.geaendert({ aenderungen: false })).toBe(false);
    expect(seiten.FILTER.entwurf({ veroeffentlicht: false })).toBe(true);
  });

  test("Anlässe, deren Frist in sieben Tagen endet", () => {
    const jetzt = new Date("2026-11-29T12:00:00Z");
    const in_ = (tage: number) =>
      new Date(jetzt.getTime() + tage * 86_400_000).toISOString();
    const a = { art: "anlass", anmeldungOffen: true, frist: in_(5) };
    expect(anlaesse.fristBald(a, jetzt)).toBe(true);
    expect(anlaesse.fristBald({ ...a, frist: in_(8) }, jetzt)).toBe(false);
    expect(anlaesse.fristBald({ ...a, frist: in_(-1) }, jetzt)).toBe(false);
    expect(anlaesse.fristBald({ ...a, anmeldungOffen: false }, jetzt)).toBe(
      false,
    );
    expect(anlaesse.fristBald({ ...a, art: "lager" }, jetzt)).toBe(false);
    expect(anlaesse.fristBald({ ...a, frist: null }, jetzt)).toBe(false);
  });
});
