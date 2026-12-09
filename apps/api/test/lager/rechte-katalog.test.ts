import { describe, expect, test } from "vitest";
import {
  LAGER_RECHTE,
  LAGER_ROLLEN,
  RECHTE_KATALOG,
  standardErlaubt,
  type LagerRecht,
  type LagerRolle,
} from "../../src/lager/rechte-katalog.js";

// Literale Listen aus dem Plan «Rechtekatalog und Standardmatrix» (Spalte Leitung), nie aus dem Katalog berechnet
const ERLAUBT: Record<Exclude<LagerRolle, "lagerleitung">, string[]> = {
  leitung: [
    "start.lesen",
    "ressorts.lesen",
    "aufgaben.lesen_alle",
    "aufgaben.bearbeiten",
    "aufgaben.eigene",
    "zeitplan.lesen",
    "check.lesen",
    "hoecks.lesen_alle",
    "hoecks.team_lesen",
    "hoecks.bearbeiten",
    "protokolle.lesen",
    "protokolle.bearbeiten",
    "pinnwand.lesen",
    "pinnwand.bearbeiten",
    "interaktion.schreiben",
    "eingang.senden",
    "teilnehmer.lesen",
    "einteilung.lesen",
    "einteilung.bearbeiten",
    "abzaehlen.schreiben",
    "diensttausch.anfragen",
    "diensttausch.entscheiden",
    "anwesenheit.lesen_alle",
    "anwesenheit.eigene",
    "tagesseiten.lesen",
    "tagesseiten.bearbeiten",
    "einkauf.lesen",
    "einkauf.bearbeiten",
    "packliste.lesen",
    "packliste.abhaken",
    "notfall.lesen",
    "infos.lesen",
    "wetter.lesen",
    "dokumente.lesen_alle",
    "dokumente.team_lesen",
    "dokumente.bearbeiten",
    "verlauf.lesen",
  ],
};

describe("Rechtekatalog", () => {
  test("50 Rechte im Schema <bereich>.<aktion>, jedes mit Bedeutung", () => {
    expect(LAGER_RECHTE).toHaveLength(50);
    for (const recht of LAGER_RECHTE) {
      expect(recht).toMatch(/^[a-z]+\.[a-z_]+$/);
      expect(RECHTE_KATALOG[recht].bedeutung.length).toBeGreaterThan(5);
    }
  });

  test("die Lagerleitung hat jedes Recht", () => {
    for (const recht of LAGER_RECHTE) {
      expect(standardErlaubt("lagerleitung", recht), recht).toBe(true);
    }
  });

  test.each(["leitung"] as const)(
    "%s: genau die Rechte der Standardmatrix",
    (rolle) => {
      const erlaubt = LAGER_RECHTE.filter((r) => standardErlaubt(rolle, r));
      expect(erlaubt.sort()).toEqual([...ERLAUBT[rolle]].sort());
    },
  );

  test("nur die Lagerleitung: Eingänge lesen und beantworten, Adressbuch, Vertrauliches, Zeitplan, Teilnehmende und Notfall ändern", () => {
    for (const recht of [
      "eingang.lesen",
      "eingang.antworten",
      "adressbuch.lesen",
      "adressbuch.bearbeiten",
      "vertrauliches.lesen",
      "zeitplan.bearbeiten",
      "teilnehmer.bearbeiten",
      "notfall.bearbeiten",
      "ressorts.bearbeiten",
      "vorlagen.anwenden",
    ] as const) {
      expect(standardErlaubt("leitung", recht), recht).toBe(false);
    }
  });

  test("ein unbekanntes Recht ist für jede Rolle verboten", () => {
    for (const rolle of LAGER_ROLLEN) {
      expect(standardErlaubt(rolle, "gibt.es.nicht" as LagerRecht)).toBe(false);
    }
  });
});
