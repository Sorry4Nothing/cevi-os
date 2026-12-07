import { z } from "zod";

// Compose gibt eine leere Zeile in deploy/.env als leere Zeichenkette weiter; sie gilt als nicht gesetzt
const freiwillig = <T extends z.ZodType>(schema: T) =>
  z.preprocess((wert) => (wert === "" ? undefined : wert), schema.optional());

// Öffentliche Angaben mit fester Vorgabe; eine leere Variable (compose gibt sie so weiter) gilt als nicht gesetzt
const mitVorgabe = (schema: z.ZodType<string>, vorgabe: string) =>
  z.preprocess(
    (wert) => (wert === "" ? undefined : wert),
    schema.default(vorgabe),
  );

// Medienspeicher (#335): ohne alle fünf startet die API ohne Medien, mit einigen nicht
const MEDIEN_PFLICHT = [
  "MEDIEN_S3_ENDPOINT",
  "MEDIEN_S3_REGION",
  "MEDIEN_S3_BUCKET",
  "MEDIEN_S3_ZUGANGSSCHLUESSEL",
  "MEDIEN_S3_GEHEIMSCHLUESSEL",
] as const;

// Statische Auslieferung der Website (#351): ohne alle drei läuft die Erzeugung nicht, mit einigen startet die API nicht
const WEBSITE_PFLICHT = [
  "WEBSITE_AUSGABE_PFAD",
  "WEBSITE_ABTEILUNG_ID",
  "WEBSITE_BASIS_URL",
] as const;
// Cevi-Datenbank (#691): ohne beide läuft die Anmeldung ohne Vorbefüllung, mit einer allein startet die API nicht
const CEVI_DB_PFLICHT = ["CEVI_DB_URL", "CEVI_DB_TOKEN"] as const;
// Fotos aus Flickr (#690): Schlüssel und Secret gehören zusammen, ebenso Token und Token-Secret; ein Token ohne Schlüssel gibt es nicht (geprüft unten). Alle vier sind Geheimnisse und stehen nur in deploy/.env
const FLICKR_SCHLUESSEL = ["FLICKR_API_KEY", "FLICKR_API_SECRET"] as const;
// FLICKR_KONTO ist kein Geheimnis, gehört aber zum Token: Nur für dieses Konto signiert der Server (#777)
const FLICKR_TOKEN = [
  "FLICKR_OAUTH_TOKEN",
  "FLICKR_OAUTH_TOKEN_SECRET",
  "FLICKR_KONTO",
] as const;
// App-Nachweis (#785): Je Plattform gehören alle Angaben zusammen, und ausser im Modus «aus» braucht es beide Plattformen (die App gibt es für Android und iOS). Das Dienstkonto steht nur als Datei, nie in der Umgebung
const ANDROID_NACHWEIS = [
  "ANDROID_PAKETNAME",
  "ANDROID_ZERTIFIKAT_SHA256",
  "ANDROID_NACHWEIS_DIENSTKONTO_DATEI",
] as const;
const IOS_NACHWEIS = [
  "IOS_TEAM_ID",
  "IOS_BUNDLE_ID",
  "IOS_NACHWEIS_UMGEBUNG",
] as const;
// Outlook schreiben (#835): Mandant und Client-ID der App-Registrierung gehören zusammen und sind Geheimnisse (nur in deploy/.env); mit dem Schalter OUTLOOK_GRAPH=true sind sie Pflicht
const OUTLOOK_IDS = ["OUTLOOK_TENANT_ID", "OUTLOOK_CLIENT_ID"] as const;
const GRUPPEN: readonly (readonly (keyof z.infer<typeof schema>)[])[] = [
  MEDIEN_PFLICHT,
  WEBSITE_PFLICHT,
  FLICKR_SCHLUESSEL,
  FLICKR_TOKEN,
  CEVI_DB_PFLICHT,
  ANDROID_NACHWEIS,
  IOS_NACHWEIS,
  OUTLOOK_IDS,
];

// Fingerabdrücke SHA-256 des App-Zertifikats, wie die Play Console sie zeigt (AB:CD:…) oder ohne Doppelpunkte; getrennt durch Komma oder Leerraum. Gespeichert wird kleingeschrieben, ohne Doppelpunkte
const fingerabdruecke = z
  .string()
  .transform((t) =>
    t
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((f) => f.replaceAll(":", "").toLowerCase()),
  )
  .pipe(
    z
      .array(z.string().regex(/^[0-9a-f]{64}$/))
      .min(1)
      .max(10),
  );
// Nur die Herkunft, ohne Pfad und Schrägstrich am Ende: Daraus entstehen canonical und Sitemap
const basisUrl = (protokoll: RegExp) =>
  freiwillig(
    z.url({ protocol: protokoll }).transform((u) => new URL(u).origin),
  );

// Adresse der Cevi-Datenbank: nur die Herkunft; http nur für den eigenen Rechner (Test-Double), sonst https. Die Produktion verlangt immer https
const ceviDbUrl = (nurHttps: boolean) =>
  freiwillig(
    z
      .url({ protocol: /^https?$/ })
      .refine(
        (u) => {
          const x = new URL(u);
          return (
            x.protocol === "https:" ||
            (!nurHttps &&
              ["localhost", "127.0.0.1", "[::1]"].includes(x.hostname))
          );
        },
        { message: "https verlangt" },
      )
      .transform((u) => new URL(u).origin),
  );

// Pflicht und ohne Rückfall; die übrigen Variablen der Umgebung bleiben unbeachtet
const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  APP_MIN_VERSION: z.string().regex(/^\d+\.\d+\.\d+$/),
  // Freiwillig: Adresse der App im Store, steht im 426 für den Weg zum Update
  STORE_URL_ANDROID: freiwillig(z.url({ protocol: /^https$/ })),
  STORE_URL_IOS: freiwillig(z.url({ protocol: /^https$/ })),
  PORT: z.coerce.number().int().min(1).max(65535),
  // Beide liest better-auth selbst aus der Umgebung; hier nur geprüft, damit der Start ohne sie scheitert
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  // Freiwillig: Pfad zur Schlüsseldatei des Firebase-Dienstkontos für FCM; ohne sie startet die API und sendet keine Pushes
  FCM_SCHLUESSEL_DATEI: z.string().min(1).optional(),
  // Eigener Bucket für Bilder und PDFs, getrennt vom Backup (docs/betrieb.md); die Zugangsdaten stehen nur in deploy/.env
  MEDIEN_S3_ENDPOINT: freiwillig(z.url({ protocol: /^https$/ })),
  MEDIEN_S3_REGION: freiwillig(z.string().min(1)),
  MEDIEN_S3_BUCKET: freiwillig(z.string().min(1)),
  MEDIEN_S3_ZUGANGSSCHLUESSEL: freiwillig(z.string().min(1)),
  MEDIEN_S3_GEHEIMSCHLUESSEL: freiwillig(z.string().min(1)),
  // «true», wenn der Anbieter den Bucket im Pfad statt im Hostnamen verlangt
  MEDIEN_S3_PFADSTIL: freiwillig(z.enum(["true", "false"])),
  // Verzeichnis für die erzeugten Dateien der Website (eigenes Verzeichnis: der Abgleich löscht dort Seitendateien, die nicht mehr gebraucht werden), die Abteilung, deren Seiten erscheinen, und die Adresse der Website. Domain und Hosting stehen noch nicht fest
  WEBSITE_AUSGABE_PFAD: freiwillig(z.string().min(1)),
  WEBSITE_ABTEILUNG_ID: freiwillig(z.uuid()),
  WEBSITE_BASIS_URL: basisUrl(/^https?$/),
  // Verantwortliche Stelle, ihre Anschrift und E-Mail-Adresse für /konto-loeschen und /support; alle drei sind öffentlich, darum feste Vorgaben, die die Variablen überschreiben
  VERANTWORTLICHE_STELLE: mitVorgabe(
    z.string().trim().min(1).max(200),
    "Abteilungsleitung Cevi Stäfa-Hombi",
  ),
  VERANTWORTLICHE_ADRESSE: mitVorgabe(
    z.string().trim().min(1).max(200),
    "Oetwilerstrasse 35, 8634 Hombrechtikon",
  ),
  KONTAKT_EMAIL: mitVorgabe(z.email(), "cevi-al@cevi-staefa-hombi.ch"),
  // Rechtemodell (#643): welcher Weg Rechte durchsetzt. «schatten» (Vorgabe): der alte Weg und die Rollen der Gruppen, verglichen mit dem neuen; «alt»: nur der alte (Notschalter); «neu»: nur der neue
  RECHTE_MODELL: freiwillig(z.enum(["alt", "schatten", "neu"])),
  // Aktivitätsprotokoll (#637): Aufbewahrung in Tagen (die Datenbank löscht nie vor 7) und Obergrenze der Zeilen (nie unter 10000); darüber löscht der nächtliche Lauf die ältesten
  PROTOKOLL_TAGE: freiwillig(z.coerce.number().int().min(7).max(365)),
  PROTOKOLL_MAX_ZEILEN: freiwillig(
    z.coerce.number().int().min(10000).max(5_000_000),
  ),
  // Cevi-Datenbank (#691): Adresse der Instanz und Dienstkonto-Token der Abteilung (nur lesen, Recht «Personen dieser Ebene»). Beides steht nur in der Umgebung, nie im Repo, nie in einer Antwort oder einem Log
  CEVI_DB_URL: ceviDbUrl(false),
  CEVI_DB_TOKEN: freiwillig(z.string().regex(/^\S{16,200}$/)),
  // Fotos aus Flickr (#690): Schlüssel und Secret der App bei Flickr, dazu das Token des Kontos (nur Lesen, OAuth 1.0a; apps/api/scripts/flickr-token.mjs holt es). Ohne Schlüssel gibt es keine Fotos; ohne Token sieht der Server nur die öffentlichen Fotos. Welches Konto und welche Alben, stellt die Abteilung in der Verwaltung ein
  FLICKR_API_KEY: freiwillig(z.string().regex(/^[0-9a-zA-Z]{8,64}$/)),
  FLICKR_API_SECRET: freiwillig(z.string().regex(/^[0-9a-zA-Z]{8,64}$/)),
  FLICKR_OAUTH_TOKEN: freiwillig(z.string().regex(/^[0-9a-zA-Z-]{8,128}$/)),
  FLICKR_OAUTH_TOKEN_SECRET: freiwillig(
    z.string().regex(/^[0-9a-zA-Z]{8,64}$/),
  ),
  // Kennung des Kontos, dem das Token gehört (das Skript flickr-token.mjs nennt sie), zum Beispiel 12345678@N00
  FLICKR_KONTO: freiwillig(z.string().regex(/^[0-9]{1,20}@N[0-9]{2}$/)),
  // App-Nachweis (#785): «aus» (Vorgabe) erkennt die App wie bisher am Header Origin; «pruefen» prüft den Nachweis des Betriebssystems und meldet das Ergebnis im Log, ohne etwas abzulehnen; «pflicht» lässt die Anmeldung der App nur mit gültigem Nachweis zu. Ausser bei «aus» sind beide Plattformen Pflicht (Anleitung: docs/betrieb.md)
  APP_NACHWEIS: z.preprocess(
    (wert) => (wert === "" ? undefined : wert),
    z.enum(["aus", "pruefen", "pflicht"]).default("aus"),
  ),
  // Android (Google Play Integrity): Paketname der App, erlaubte SHA-256-Fingerabdrücke des App-Zertifikats (Liste) und die Schlüsseldatei des Google-Cloud-Dienstkontos, das Tokens dekodieren darf (nur als Datei, nie im Repo). ANDROID_NACHWEIS_MIN_GERAETE: das geforderte Gerätesiegel, Vorgabe MEETS_DEVICE_INTEGRITY
  ANDROID_PAKETNAME: freiwillig(
    z
      .string()
      .regex(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/)
      .max(150),
  ),
  ANDROID_ZERTIFIKAT_SHA256: freiwillig(fingerabdruecke),
  ANDROID_NACHWEIS_DIENSTKONTO_DATEI: freiwillig(z.string().min(1)),
  ANDROID_NACHWEIS_MIN_GERAETE: freiwillig(
    z.enum([
      "MEETS_BASIC_INTEGRITY",
      "MEETS_DEVICE_INTEGRITY",
      "MEETS_STRONG_INTEGRITY",
    ]),
  ),
  // iOS (Apple App Attest): Team-ID und Bundle-ID der App und die Umgebung des Schlüssels (production für den App Store und TestFlight, development für Debug-Builds)
  IOS_TEAM_ID: freiwillig(z.string().regex(/^[A-Z0-9]{10}$/)),
  IOS_BUNDLE_ID: freiwillig(
    z
      .string()
      .regex(/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/)
      .max(155),
  ),
  IOS_NACHWEIS_UMGEBUNG: freiwillig(z.enum(["production", "development"])),
  // Nur für Tests und lokale Läufe mit einer Attrappe von Flickr; in Produktion verboten (unten): Dort sind die Adressen von Flickr fest im Code
  FLICKR_API_BASIS: freiwillig(z.url({ protocol: /^https?$/ })),
  FLICKR_BILD_BASIS: freiwillig(z.url({ protocol: /^https?$/ })),
  // Outlook schreiben (#835): «false» (Vorgabe) liest den Kalender wie bisher nur; «true» führt Kategorien und Termin-Kategorien in Outlook nach (Microsoft Graph, delegierte Anmeldung, einmal verbunden mit «npm run kalender:outlook-verbinden»). Mandant und Client-ID sind Geheimnisse und stehen nur in der Umgebung; das Token liegt verschlüsselt in der Datenbank
  OUTLOOK_GRAPH: z.preprocess(
    (wert) => (wert === "" ? undefined : wert),
    z.enum(["true", "false"]).default("false"),
  ),
  OUTLOOK_TENANT_ID: freiwillig(
    z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9.-]{2,99}$/)
      .refine(
        (t) => !["common", "organizations", "consumers"].includes(t),
        "nur der eigene Mandant",
      ),
  ),
  OUTLOOK_CLIENT_ID: freiwillig(z.uuid()),
  // Nur für Tests und lokale Läufe mit einer Attrappe von Microsoft; in Produktion verboten (unten)
  OUTLOOK_GRAPH_BASIS: freiwillig(z.url({ protocol: /^https?$/ })),
  OUTLOOK_LOGIN_BASIS: freiwillig(z.url({ protocol: /^https?$/ })),
  // Telefon der Abteilung für Fuss und Kontaktkarte der Website (#549); öffentlich, steht nur in der Umgebung, nie im Repo. Ohne Angabe fehlt es dort. Anschrift und E-Mail sind die der verantwortlichen Stelle
  KONTAKT_TELEFON: freiwillig(
    z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9 ]{4,24}$/),
  ),
});

// Mit http setzt better-auth Cookies ohne Secure, darum in Produktion nur https (#222); lokal bleibt http://localhost
const produktion = schema.extend({
  BETTER_AUTH_URL: z.url({ protocol: /^https$/ }),
  WEBSITE_BASIS_URL: basisUrl(/^https$/),
  CEVI_DB_URL: ceviDbUrl(true),
  // Keine fremde Adresse für Flickr: Der Server holt nur dort, wo der Code es festlegt
  FLICKR_API_BASIS: freiwillig(z.never()),
  FLICKR_BILD_BASIS: freiwillig(z.never()),
  OUTLOOK_GRAPH_BASIS: freiwillig(z.never()),
  OUTLOOK_LOGIN_BASIS: freiwillig(z.never()),
});

export function ladeKonfiguration(env: Record<string, string | undefined>) {
  const ergebnis = (
    env.NODE_ENV === "production" ? produktion : schema
  ).safeParse(env);
  // Nur die Namen: DATABASE_URL enthält das Passwort
  const namen = new Set<string>(
    ergebnis.success ? [] : ergebnis.error.issues.map((f) => String(f.path[0])),
  );
  if (ergebnis.success) {
    for (const gruppe of GRUPPEN) {
      const gesetzt = gruppe.filter((n) => ergebnis.data[n] !== undefined);
      if (gesetzt.length !== 0 && gesetzt.length !== gruppe.length) {
        for (const n of gruppe) {
          if (ergebnis.data[n] === undefined) namen.add(n);
        }
      }
    }
    // Ausser im Modus «aus» braucht der Nachweis beide Plattformen
    if (ergebnis.data.APP_NACHWEIS !== "aus") {
      for (const n of [...ANDROID_NACHWEIS, ...IOS_NACHWEIS]) {
        if (ergebnis.data[n] === undefined) namen.add(n);
      }
    }
    // Schreiben nach Outlook braucht Mandant und Client-ID
    if (ergebnis.data.OUTLOOK_GRAPH === "true") {
      for (const n of OUTLOOK_IDS) {
        if (ergebnis.data[n] === undefined) namen.add(n);
      }
    }
    // Ein Token ohne Schlüssel und Secret der App kann nichts signieren
    if (
      ergebnis.data.FLICKR_OAUTH_TOKEN !== undefined &&
      ergebnis.data.FLICKR_API_KEY === undefined
    ) {
      for (const n of FLICKR_SCHLUESSEL) namen.add(n);
    }
    if (namen.size === 0) return ergebnis.data;
  }
  throw new Error(
    `Fehlende oder ungültige Umgebungsvariablen: ${[...namen].join(", ")}`,
  );
}
