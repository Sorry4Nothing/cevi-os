import { describe, expect, test } from "vitest";
import { meintest } from "../src/lager/suche.js";

// «Meintest du …» der Lagersuche (#921), ohne Datenbank
describe("meintest", () => {
  const texte = ["Zelt aufstellen", "Zeltplatz Küche"];

  test("Tippfehler: das nächste Wort aus den Treffern, in seiner Schreibweise", () => {
    expect(meintest(["zeltpltz"], texte)).toBe("Zeltplatz");
    expect(meintest(["Kuche", "Zelt"], texte)).toBe("Küche Zelt");
  });

  test("Kein Vorschlag bei Wortanfang, anderer Wortform, zu kurzem oder fremdem Wort", () => {
    for (const wort of ["Zeltpl", "Zelte", "Zlt", "Velo"]) {
      expect(meintest([wort], texte), wort).toBeNull();
    }
    expect(meintest(["Zeltplatz"], [])).toBeNull();
  });
});
