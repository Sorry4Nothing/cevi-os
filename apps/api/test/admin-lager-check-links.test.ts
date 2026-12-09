import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test, vi } from "vitest";

// Lager-Check mit Links und linke Leiste (#944), ohne Browser
type Modul = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let check: Modul;
let aufgaben: Modul;
let logik: Modul;
let rahmen: Modul;

beforeAll(async () => {
  vi.stubGlobal("document", { addEventListener: () => {} });
  vi.stubGlobal("window", { addEventListener: () => {}, history: {} });
  const lade = (name: string) =>
    import(/* @vite-ignore */ `../public/admin/${name}`) as Promise<Modul>;
  check = await lade("lager-m-check.js");
  aufgaben = await lade("lager-m-aufgaben.js");
  logik = await lade("lager-aufgaben-logik.js");
  rahmen = await lade("lager-rahmen.js");
  vi.unstubAllGlobals();
});

const lager = {
  id: "L",
  rechte: ["aufgaben.lesen_alle", "zeitplan.lesen", "adressbuch.lesen"],
};
const basis = "#lager/lager/L";
const b = { id: "B" };

describe("Lager-Check: Ziele", () => {
  test("mehrere Fälle führen zur gefilterten Liste, jedes Beispiel zum Eintrag", () => {
    const z = check.zieleVon(lager, {
      code: "AUFGABEN_UEBERFAELLIG",
      anzahl: 3,
      beispiele: [b],
    });
    expect(z.liste).toBe(`${basis}/aufgaben/ueberfaellig`);
    expect(z.eintrag(b)).toBe(`${basis}/aufgaben/B`);
  });

  test("ein einziger Fall führt direkt zu ihm", () => {
    const z = check.zieleVon(lager, {
      code: "MEILENSTEINE_NAH",
      anzahl: 1,
      beispiele: [b],
    });
    expect(z.liste).toBe(`${basis}/zeitplan/B`);
  });

  test("ohne Recht und bei eigenen Punkten kein Link", () => {
    for (const code of ["NOTFALL_OHNE_KONTAKT", "EIGENE_OFFEN"]) {
      const z = check.zieleVon(lager, { code, anzahl: 1, beispiele: [b] });
      expect(z.liste).toBeNull();
      expect(z.eintrag(b)).toBeNull();
    }
  });

  test("der Filter der Adresse zeigt dieselben Fälle, die der Check zählt", () => {
    const offen = {
      status: "offen",
      frist: "2026-01-01",
      verantwortlich: null,
    };
    const liste = [
      offen,
      { ...offen, status: "erledigt" },
      { ...offen, frist: null, verantwortlich: { id: "P" } },
    ];
    for (const wort of ["ueberfaellig", "ohne-verantwortliche"]) {
      expect(
        logik.filtere(liste, aufgaben.FILTER_ADRESSE[wort], "2026-02-01"),
      ).toEqual([offen]);
    }
  });
});

describe("Lager: linke Leiste", () => {
  const eintrag = (offen: boolean, hoehe: number) => ({
    offsetTop: 100,
    offsetHeight: 44,
    closest: () => ({
      hasAttribute: () => offen,
      offsetTop: 44,
      offsetHeight: hoehe,
    }),
  });

  test("die Marke steht nur hinter einem ganz aufgeklappten Eintrag", () => {
    expect(rahmen.imBild(eintrag(true, 100))).toBe(true);
    expect(rahmen.imBild(eintrag(true, 60))).toBe(false);
    expect(rahmen.imBild(eintrag(false, 100))).toBe(false);
  });

  test("die Leiste hält das Scrollen der Seite nicht fest", () => {
    const css = readFileSync(
      new URL("../public/admin/lager-rahmen.css", import.meta.url),
      "utf8",
    );
    expect(css).not.toContain("overscroll-behavior:");
  });
});
