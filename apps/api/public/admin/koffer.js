import { bestaetigungAmOrt } from "./aktionen.js";
import { anfrage, fehlertext } from "./api.js";
import { aktionenZelle, chip, el, knopf, tabelle } from "./dom.js";
import { leerKarte } from "./zustaende.js";

// Geräteschlüssel der Outpost-Koffer (#937): ansehen, verlängern, widerrufen. Neue Schlüssel entstehen nur auf dem Server (docs/betrieb.md, «Outpost-Koffer»); die API gibt weder Schlüssel noch Hash heraus.
const BASIS = "/api/v1/admin/koffer";

const DATUM = new Intl.DateTimeFormat("de-CH", {
  timeZone: "Europe/Zurich",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

// Der Zustand steht im Wort, nie nur in der Farbe
const ZUSTAND = {
  gueltig: ["Gültig", "ok"],
  laeuft_ab: ["Läuft bald ab", "warn"],
  abgelaufen: ["Abgelaufen", "fehler"],
  widerrufen: ["Widerrufen"],
};

export function zeige(bereich, ctx) {
  ctx.lade(
    () => anfrage("GET", BASIS),
    (daten, neu) => zeichne(bereich, ctx, daten.schluessel, neu),
    { fehlerTitel: "Die Koffer-Schlüssel konnten nicht geladen werden." },
  );
}

function zeichne(bereich, ctx, liste, neu) {
  if (liste.length === 0) {
    bereich.append(
      leerKarte(
        "Es gibt noch keinen Koffer-Schlüssel. Einen neuen Schlüssel erzeugt, wer Zugang zum Server hat.",
      ),
    );
    return;
  }
  // Die Zeile wird neu gezeichnet: Der Fokus geht zur Überschrift
  const danach = (meldung) => {
    ctx.melde(meldung);
    Promise.resolve(neu()).then(() => document.querySelector("h1")?.focus());
  };

  const verlaengern = (k) =>
    knopf("Verlängern", {
      klein: true,
      kontext: k.name,
      onclick: async (e) => {
        const taste = e.currentTarget;
        taste.disabled = true;
        taste.setAttribute("aria-busy", "true");
        try {
          const { ablaufAm } = await anfrage(
            "POST",
            `${BASIS}/${k.id}/verlaengern`,
          );
          danach(
            `«${k.name}» gilt jetzt bis ${DATUM.format(new Date(ablaufAm))}.`,
          );
        } catch (f) {
          taste.disabled = false;
          taste.removeAttribute("aria-busy");
          ctx.melde(`Nicht verlängert. ${fehlertext(f)}`, "fehler");
        }
      },
    });

  const widerrufen = (k) => {
    const frage = bestaetigungAmOrt({
      text: "Widerrufen",
      klein: true,
      frage: `Schlüssel «${k.name}» widerrufen?`,
      folge:
        "Der Koffer kann sich ab sofort nicht mehr abgleichen. Das lässt sich nicht rückgängig machen: Danach braucht er einen neuen Schlüssel vom Server.",
      bestaetigenText: "Endgültig widerrufen",
      ausfuehren: async () => {
        await anfrage("POST", `${BASIS}/${k.id}/widerrufen`);
        danach(`«${k.name}» ist widerrufen.`);
      },
      fehlertext: (f) => `Nicht widerrufen. ${fehlertext(f)}`,
    });
    // Bei mehreren Zeilen sagt der Screenreader, welcher Schlüssel gemeint ist
    frage.ausloeser.setAttribute("aria-label", `Widerrufen: ${k.name}`);
    return frage.wurzel;
  };

  const { wurzel } = tabelle({
    beschriftung: "Koffer-Schlüssel der Abteilung",
    spalten: ["Bezeichnung", "Gültig bis", "Zustand", "Aktionen"],
    zeilen: liste.map((k) =>
      el(
        "tr",
        {},
        el("th", { scope: "row" }, k.name),
        el("td", {}, DATUM.format(new Date(k.ablaufAm))),
        el("td", {}, chip(...ZUSTAND[k.zustand])),
        k.zustand === "widerrufen"
          ? aktionenZelle()
          : aktionenZelle(verlaengern(k), widerrufen(k)),
      ),
    ),
  });
  bereich.append(
    el(
      "p",
      { class: "leise" },
      "«Verlängern» setzt das Ablaufdatum auf zwei Jahre ab heute. Der Schlüssel bleibt derselbe: Am Koffer ist nichts zu tun. Brauchst du einen Schlüssel nicht mehr, widerrufe ihn.",
    ),
    wurzel,
  );
}
