import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  pgView,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
// Zyklus mit schema-anlass.ts, harmlos: Der Verweis steht nur in einer Funktion, die erst beim Aufbau des Fremdschlüssels läuft
import { anlass } from "./schema-anlass.js";
// Ebenso: Die Gruppenrolle der Zuordnung (#643)
import { gruppenRolle } from "./schema-plattform.js";

const id = () =>
  uuid("id")
    .primaryKey()
    .default(sql`uuidv7()`);
const bytea = customType<{ data: Uint8Array }>({
  dataType: () => "bytea",
});
const zeitpunkt = (name: string) => timestamp(name, { withTimezone: true });

export const abteilung = pgTable("abteilung", {
  id: id(),
  name: text("name").notNull(),
  // Die geheime iCal-Adresse (https) des Outlook-Kalenders; der Name stammt aus der Zeit vor Outlook. Steht nur in der Datenbank, nie im Repo
  googleKalenderId: text("google_kalender_id"),
  syncOkAm: zeitpunkt("sync_ok_am"),
  syncFehler: text("sync_fehler"),
  // Erlaubte Hosts für Datei-Links im Lager (#370), kleingeschrieben; NULL = keine Einschränkung
  dateiHosts: text("datei_hosts").array(),
  // Logo im Kopf der Website (#550): ein Bild der Abteilung im Medienspeicher; fällt es weg, zeigt der Kopf nur den Namen
  websiteLogoMediumId: uuid("website_logo_medium_id").references(
    (): AnyPgColumn => medium.id,
    { onDelete: "set null" },
  ),
  // Fassung des Logos für den dunklen Modus (#558), zum Beispiel mit heller Schrift; ohne sie gilt das Logo oben auch dort
  websiteLogoDunkelMediumId: uuid("website_logo_dunkel_medium_id").references(
    (): AnyPgColumn => medium.id,
    { onDelete: "set null" },
  ),
  // Quadratisches Zeichen für das Favicon der Website (#558); ohne es gilt das Cevi-Zeichen der Plattform
  websiteZeichenMediumId: uuid("website_zeichen_medium_id").references(
    (): AnyPgColumn => medium.id,
    { onDelete: "set null" },
  ),
  // Bild für die Fehlerseiten der Website (#567); ohne es gilt das Titelbild der Startseite
  websiteFehlerbildMediumId: uuid("website_fehlerbild_medium_id").references(
    (): AnyPgColumn => medium.id,
    { onDelete: "set null" },
  ),
});

// Tabellen von better-auth: Der Adapter findet sie über den Export-Namen und ihre Spalten über die Eigenschaft, darum genau seine Namen
export const user = pgTable(
  "user",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    // Bleibt leer; better-auth verlangt die Spalte
    image: text("image"),
    createdAt: zeitpunkt("created_at").notNull().defaultNow(),
    updatedAt: zeitpunkt("updated_at").notNull().defaultNow(),
    username: text("username").unique(),
    displayUsername: text("display_username"),
    // Freiwilliger Cevi-Name (Spitzname), höchstens 50 Zeichen; null = nicht gesetzt
    ceviName: text("cevi_name"),
    // Freiwillige Angabe (#817): w oder m (seit #849 ohne d); null = keine Angabe. Bestimmt nur, wie die Verwaltung die Rolle der Person nennt («Stufenleiterin», «Stufenleiter», sonst «Stufenleitung»)
    geschlecht: text("geschlecht"),
    // true, sobald jemand die Angabe im Blatt der Person gesetzt oder geändert hat (#843): Dann übernimmt Cevi OS sie nie mehr aus der Cevi-Datenbank
    geschlechtVonHand: boolean("geschlecht_von_hand").notNull().default(false),
    // Nummer der Person in der Cevi-Datenbank (#691), vom Server nach einem eindeutigen Treffer gemerkt; null = unbekannt
    ceviDbId: text("cevi_db_id"),
    // Nur noch die Spalte, die das admin-Plugin von better-auth in seinem Schema verlangt: immer «user» (CHECK), nirgends gelesen. Die Rollen stehen in abteilungsleitung_person und plattform_entwickler (#784)
    role: text("role"),
    banned: boolean("banned").default(false),
    banReason: text("ban_reason"),
    banExpires: zeitpunkt("ban_expires"),
    twoFactorEnabled: boolean("two_factor_enabled").default(false),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    // Im Zweifel muss die Person das Passwort wechseln
    mussPasswortAendern: boolean("muss_passwort_aendern")
      .notNull()
      .default(true),
    startpasswortGueltigBis: zeitpunkt("startpasswort_gueltig_bis"),
    // AES-GCM-verschlüsselt, nur solange das Startpasswort offen ist; die Verwaltung zeigt es an
    startpasswortVerschluesselt: text("startpasswort_verschluesselt"),
    fehlversuche: integer("fehlversuche").notNull().default(0),
    naechsterVersuchAb: zeitpunkt("naechster_versuch_ab"),
    deaktiviertAm: zeitpunkt("deaktiviert_am"),
    telefon: text("telefon"),
    pushChat: boolean("push_chat").notNull().default(true),
    pushProgramme: boolean("push_programme").notNull().default(true),
    pushAnmeldungen: boolean("push_anmeldungen").notNull().default(true),
    // Entscheid zum eigenen Terminvorschlag und zur eigenen Raumanfrage (#847)
    pushTerminEntscheid: boolean("push_termin_entscheid")
      .notNull()
      .default(true),
    pushRaumEntscheid: boolean("push_raum_entscheid").notNull().default(true),
    pushRaumAnfrage: boolean("push_raum_anfrage").notNull().default(true),
    pushLadenBestellung: boolean("push_laden_bestellung")
      .notNull()
      .default(true),
    datenschutzGelesenAm: zeitpunkt("datenschutz_gelesen_am"),
  },
  (t) => [
    check("user_role_nur_user", sql`${t.role} is null or ${t.role} = 'user'`),
    check(
      "user_geschlecht_check",
      sql`${t.geschlecht} is null or ${t.geschlecht} in ('w', 'm')`,
    ),
  ],
);

export const CLIENT_ARTEN = [
  "web",
  "app_nachgewiesen",
  "app_ungeprueft",
] as const;

export const session = pgTable(
  "session",
  {
    id: id(),
    expiresAt: zeitpunkt("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: zeitpunkt("created_at").notNull().defaultNow(),
    updatedAt: zeitpunkt("updated_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Bleibt leer, es gibt keine Identitätsübernahme; better-auth verlangt die Spalte
    impersonatedBy: text("impersonated_by"),
    // Wahr nur, wenn diese Sitzung mit dem Code des zweiten Faktors begann (verify-totp, verify-backup-code, #721). Die Anmeldung der App kommt ohne Code zu einer Sitzung: Sie bleibt falsch und öffnet weder die Verwaltung noch Rechte mit «erweitert»
    zweiterFaktorGeprueft: boolean("zweiter_faktor_geprueft")
      .notNull()
      .default(false),
    // Woher die Sitzung kommt (#785): «web», «app_nachgewiesen» (die Anmeldung trug einen gültigen Nachweis des Betriebssystems, Play Integrity oder App Attest) oder «app_ungeprueft» (Origin der App ohne Nachweis, nur in den Modi «aus» und «pruefen»). Gesetzt nur im Hook in auth.ts, nie aus einer Anfrage
    clientArt: text("client_art", { enum: CLIENT_ARTEN })
      .notNull()
      .default("web"),
  },
  (t) => [
    index("session_user_id_idx").on(t.userId),
    check(
      "session_client_art_check",
      sql`${t.clientArt} in ('web', 'app_nachgewiesen', 'app_ungeprueft')`,
    ),
    // better-auth verlangt beide Spalten; der Hook in auth.ts leert sie, und die Datenbank lehnt jeden Wert ab
    check(
      "session_ohne_ip_und_user_agent",
      sql`${t.ipAddress} is null and ${t.userAgent} is null`,
    ),
  ],
);

export const account = pgTable(
  "account",
  {
    id: id(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: zeitpunkt("access_token_expires_at"),
    refreshTokenExpiresAt: zeitpunkt("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: zeitpunkt("created_at").notNull().defaultNow(),
    updatedAt: zeitpunkt("updated_at").notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: id(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: zeitpunkt("expires_at").notNull(),
    createdAt: zeitpunkt("created_at").notNull().defaultNow(),
    updatedAt: zeitpunkt("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// Herausforderung für den App-Nachweis (#785): Die Nonce steht nur als Hash hier. Einmal verwendbar (eingeloest_am), 5 Minuten gültig; nach geprüftem Nachweis trägt dieselbe Zeile das Ticket für die Anmeldung (nur als Hash, 2 Minuten, einmal)
export const appNachweisChallenge = pgTable(
  "app_nachweis_challenge",
  {
    id: id(),
    nonceHash: text("nonce_hash").notNull().unique(),
    plattform: text("plattform", { enum: ["android", "ios"] }).notNull(),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
    laeuftAbAm: zeitpunkt("laeuft_ab_am").notNull(),
    eingeloestAm: zeitpunkt("eingeloest_am"),
    benutzername: text("benutzername"),
    ticketHash: text("ticket_hash").unique(),
    ticketLaeuftAbAm: zeitpunkt("ticket_laeuft_ab_am"),
    // Nur iOS: der Schlüssel des Geräts, dem der Nachweis gehört
    schluesselId: text("schluessel_id"),
    verbrauchtAm: zeitpunkt("verbraucht_am"),
  },
  (t) => [
    check(
      "app_nachweis_challenge_plattform_check",
      sql`${t.plattform} in ('android', 'ios')`,
    ),
    index("app_nachweis_challenge_laeuft_ab_idx").on(t.laeuftAbAm),
  ],
);

// Schlüssel der Geräte mit Apple App Attest (#785): öffentlicher Schlüssel und Zähler der Assertions. Das Konto trägt die erste Anmeldung, die den Schlüssel nutzte; es bindet nichts (ein Gerät kann mehrere Konten haben)
export const appNachweisGeraet = pgTable(
  "app_nachweis_geraet",
  {
    schluesselId: text("schluessel_id").primaryKey(),
    oeffentlicherSchluessel: text("oeffentlicher_schluessel").notNull(),
    zaehler: bigint("zaehler", { mode: "number" }).notNull().default(0),
    userId: uuid("user_id").references(() => user.id, { onDelete: "cascade" }),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  (t) => [
    check(
      "app_nachweis_geraet_zaehler_check",
      sql`${t.zaehler} between 0 and 4294967295`,
    ),
    index("app_nachweis_geraet_user_id_idx").on(t.userId),
  ],
);

export const rateLimit = pgTable("rate_limit", {
  id: id(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  // Ohne Standardwert: Das Rate-Limit schreibt die Zeit immer selbst
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// Idempotenz-Schlüssel der Direktanlagen (#873, idempotenz.ts): je Person, Methode mit Pfad und Schlüssel der Hash des Körpers und die erste Antwort 2xx. Ohne Status läuft die Anfrage noch. Der Körper der Antwort steht nur, wenn er klein ist, sonst nur seine ID. Ein Eintrag gilt 24 Stunden, der tägliche Lauf löscht ältere
export const idempotenz = pgTable(
  "idempotenz",
  {
    personId: uuid("person_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    route: text("route").notNull(),
    schluessel: text("schluessel").notNull(),
    hash: text("hash").notNull(),
    status: smallint("status"),
    antwort: jsonb("antwort"),
    erstelltAm: timestamp("erstellt_am", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.personId, t.route, t.schluessel] }),
    index("idempotenz_erstellt_am_idx").on(t.erstelltAm),
  ],
);

export const twoFactor = pgTable(
  "two_factor",
  {
    id: id(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    // better-auth setzt hier keine Löschregel; ohne CASCADE scheitert das Löschen einer Person mit zweitem Faktor
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: zeitpunkt("locked_until"),
  },
  (t) => [
    index("two_factor_secret_idx").on(t.secret),
    index("two_factor_user_id_idx").on(t.userId),
  ],
);

// Kompatibilitätsschicht (#332): «stufe» und «rolle» sind seit Migration 0035 beschreibbare Sichten auf tag (Typ «stufe») und person_tag (Rolle «leitung» oder «stufenleitung»); die Daten liegen dort. Die Fremdschlüssel zeigen auf tag.id. Löschbar ist eine Stufe nur ohne Kinder und Leitung: Die Fremdschlüssel sind RESTRICT.
// Als pgTable beschrieben, weil Drizzle auf einer pgView nicht schreibt; Migrationen entstehen von Hand. Der Abbau der Schicht ersetzt beide durch tag und personTag
export const stufe = pgTable("stufe", {
  id: id(),
  abteilungId: uuid("abteilung_id").notNull(),
  name: text("name").notNull(),
  kuerzel: text("kuerzel").notNull(),
});

// Optionales Logo der Stufe; ohne Zeile gilt in den Clients das Cevi-Logo
export const stufenlogo = pgTable(
  "stufenlogo",
  {
    stufeId: uuid("stufe_id")
      .primaryKey()
      .references(() => tag.id, { onDelete: "restrict" }),
    inhalt: bytea("inhalt").notNull(),
    geaendertAm: zeitpunkt("geaendert_am").notNull().defaultNow(),
  },
  (t) => [
    // Die Route kodiert auf wenige KB; die Grenze fängt einen Fehler im Code ab, bevor die Tabelle wächst
    check("stufenlogo_inhalt_klein", sql`octet_length(${t.inhalt}) <= 262144`),
  ],
);

// Dass Person, Kind und Stufe zur selben Abteilung gehören, prüfen die Routen, nicht die Datenbank. Sicht auf person_tag, siehe stufe
export const rolle = pgTable("rolle", {
  userId: uuid("user_id").notNull(),
  stufeId: uuid("stufe_id").notNull(),
  typ: text("typ", { enum: ["leitung", "stufenleitung"] }).notNull(),
  // Reihenfolge der SL einer Stufe in den Kontakten: 1 = erster Ansprechpartner; null = nicht eingereiht, steht hinter den anderen
  prioritaet: integer("prioritaet"),
  erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
});

// Tags (#331): Gruppenzugehörigkeit einer Person. Eine Stufe ist ein Tag vom Typ «stufe» mit ihrer bisherigen ID (#332)
export const tag = pgTable(
  "tag",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    typ: text("typ", {
      enum: ["stufe", "funktion", "team", "lager", "anlass"],
    }).notNull(),
    name: text("name").notNull(),
    kuerzel: text("kuerzel").notNull(),
    // Nur bei Typ «anlass» (#626): der Anlass der Gruppe, zum Beispiel das OK. Fällt der Anlass weg, bleibt die Gruppe ohne Verknüpfung. Dass der Anlass zur Abteilung gehört und die Art «anlass» hat (kein Lager), prüft die Route
    anlassId: uuid("anlass_id").references((): AnyPgColumn => anlass.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    // Über alle Typen und ohne Gross-/Kleinschreibung, wie stufe_name_pro_abteilung
    uniqueIndex("tag_name_pro_abteilung").on(
      t.abteilungId,
      sql`lower(${t.name})`,
    ),
    // text({ enum }) prüft nur in TypeScript, nicht in der Datenbank
    check(
      "tag_typ_check",
      sql`${t.typ} in ('stufe', 'funktion', 'team', 'lager', 'anlass')`,
    ),
    check(
      "tag_anlass_check",
      sql`${t.typ} = 'anlass' or ${t.anlassId} is null`,
    ),
    // Höchstens eine Gruppe je Anlass
    uniqueIndex("tag_anlass_eindeutig")
      .on(t.anlassId)
      .where(sql`${t.anlassId} is not null`),
  ],
);

// Dass Person und Tag zur selben Abteilung gehören, prüfen die Routen, nicht die Datenbank. Löschen lässt sich ein Tag nur ohne Zuordnung (RESTRICT)
export const personTag = pgTable(
  "person_tag",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "restrict" }),
    // Freier Text, zum Beispiel «Stufenleitung»; null = keine Rolle
    rolle: text("rolle"),
    // Reihenfolge innerhalb des Tags: 1 = zuerst; null = nicht eingereiht
    prioritaet: integer("prioritaet"),
    // Die Gruppenrolle der Person in dieser Gruppe (#643): sie trägt die Rechte. Dass die Rolle zur Gruppe gehört, prüfen die Routen und jede Abfrage des Rechtemodells. Der Trigger person_tag_rolle_abgleich führt die Systemrollen dem Freitext «rolle» nach
    rolleId: uuid("rolle_id").references((): AnyPgColumn => gruppenRolle.id, {
      onDelete: "set null",
    }),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.tagId] }),
    index("person_tag_tag_id_idx").on(t.tagId),
    index("person_tag_rolle_id_idx").on(t.rolleId),
    check("person_tag_prioritaet_check", sql`${t.prioritaet} >= 1`),
  ],
);

// Bearbeitungsrechte (#334): Sonderrechte pro Objekt für genau eine Person oder einen Tag. objekt_id ist Pflicht (seit #426): «alle Seiten» ist das Plattformrecht «Seiten bearbeiten» der Rolle Webmaster; das Recht steht hier, nie am Tag selbst.
// Dass Person und Tag zur Abteilung gehören, prüfen die Routen und jede Abfrage in bearbeiten.ts. Fällt eine Person oder ein Tag weg, fällt das Recht mit
export const bearbeiter = pgTable(
  "bearbeiter",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    objektTyp: text("objekt_typ", { enum: ["seite"] }).notNull(),
    objektId: uuid("objekt_id").notNull(),
    userId: uuid("user_id").references(() => user.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").references(() => tag.id, { onDelete: "cascade" }),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  (t) => [
    unique("bearbeiter_eindeutig")
      .on(t.abteilungId, t.objektTyp, t.objektId, t.userId, t.tagId)
      .nullsNotDistinct(),
    index("bearbeiter_user_id_idx").on(t.userId),
    index("bearbeiter_tag_id_idx").on(t.tagId),
    // text({ enum }) prüft nur in TypeScript, nicht in der Datenbank
    check("bearbeiter_objekt_typ_check", sql`${t.objektTyp} in ('seite')`),
    check(
      "bearbeiter_person_oder_tag_check",
      sql`(${t.userId} is null) <> (${t.tagId} is null)`,
    ),
  ],
);

export const kind = pgTable("kind", {
  id: id(),
  abteilungId: uuid("abteilung_id")
    .notNull()
    .references(() => abteilung.id, { onDelete: "restrict" }),
  vorname: text("vorname").notNull(),
  nachname: text("nachname").notNull(),
  // Freiwilliger Cevi-Name (Spitzname), höchstens 50 Zeichen; null = nicht gesetzt
  ceviName: text("cevi_name"),
  // Nummer in der Cevi-Datenbank (#691), vom Server nach einem eindeutigen Treffer gemerkt; null = unbekannt
  ceviDbId: text("cevi_db_id"),
  stufeId: uuid("stufe_id")
    .notNull()
    .references(() => tag.id, { onDelete: "restrict" }),
  stufeSeit: zeitpunkt("stufe_seit").notNull().defaultNow(),
  // Ohne Datum ist das Kind aktiv
  inaktivSeit: zeitpunkt("inaktiv_seit"),
  // Das eigene Konto des Kindes (#644); ein Konto gehört zu höchstens einem Kind. Fällt das Konto weg, bleibt das Kind ohne Konto. Die Stufe steht nur im Kind, das Konto hat keine Stufenrolle
  userId: uuid("user_id")
    .unique()
    .references(() => user.id, { onDelete: "set null" }),
  kontoSeit: zeitpunkt("konto_seit"),
  // Vermerk der Abteilung, dass die Eltern vom Konto wissen (Datum der Mitteilung); der Text der Einwilligung bleibt ausserhalb von Cevi OS
  elternInformiertAm: date("eltern_informiert_am", { mode: "string" }),
  // Sehen die verknüpften Eltern weiter, was das Kind sieht? Gilt nur, solange das Kind ein Konto hat (Sicht kind_zugang)
  elternEinsicht: boolean("eltern_einsicht").notNull().default(true),
});

// Einstellungen der Konten für Kinder je Abteilung (#644). Ohne Zeile gelten die Vorgaben aus kind-konto.ts: Konten aus, Chat aus
export const KIND_CHAT_ARTEN = ["aus", "lesen", "schreiben"] as const;
export const kindKontoEinstellung = pgTable(
  "kind_konto_einstellung",
  {
    abteilungId: uuid("abteilung_id")
      .primaryKey()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    erlaubt: boolean("erlaubt").notNull().default(false),
    chat: text("chat", { enum: KIND_CHAT_ARTEN }).notNull().default("aus"),
    // Hinweis für die Abteilungsleitung beim Erstellen; Cevi OS kennt das Alter der Kinder nicht und prüft es nicht
    mindestalter: smallint("mindestalter"),
    elternEinsichtVorgabe: boolean("eltern_einsicht_vorgabe")
      .notNull()
      .default(true),
  },
  (t) => [
    check(
      "kind_konto_einstellung_chat_check",
      sql`${t.chat} in ('aus', 'lesen', 'schreiben')`,
    ),
    check(
      "kind_konto_einstellung_mindestalter_check",
      sql`${t.mindestalter} is null or ${t.mindestalter} between 6 and 18`,
    ),
  ],
);

// Sicht (Migration 0144): Wer ein Kind sehen darf. Die verknüpften Eltern, solange das Kind kein Konto hat oder die Einsicht der Eltern gilt (eigen = false), und das eigene Konto (eigen = true). Jede Sichtregel für Eltern fragt diese Sicht statt kind_eltern
export const kindZugang = pgView("kind_zugang", {
  kindId: uuid("kind_id").notNull(),
  userId: uuid("user_id").notNull(),
  erstelltAm: zeitpunkt("erstellt_am").notNull(),
  eigen: boolean("eigen").notNull(),
}).existing();

export const kindEltern = pgTable(
  "kind_eltern",
  {
    kindId: uuid("kind_id")
      .notNull()
      .references(() => kind.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.kindId, t.userId] })],
);

export const programm = pgTable(
  "programm",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    googleEventId: text("google_event_id").notNull(),
    // Roher recurringEventId; #28 kürzt den Stamm (_R…) erst beim Suchen
    googleSerie: text("google_serie"),
    titel: text("titel").notNull(),
    ganztaegig: boolean("ganztaegig").notNull(),
    beginn: zeitpunkt("beginn"),
    ende: zeitpunkt("ende"),
    tagVon: date("tag_von"),
    // iCal-Enddatum ist exklusiv; hier steht der letzte Programmtag
    tagBis: date("tag_bis"),
    status: text("status", { enum: ["aktiv", "abgesagt", "pruefen"] })
      .notNull()
      .default("aktiv"),
    // Rohe Kategorien des Outlook-Termins (CATEGORIES), für die Warnliste; die Tags stehen in programm_tag (#432)
    kategorien: text("kategorien")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    // LOCATION des Termins (#432)
    ort: text("ort"),
  },
  (t) => [
    unique("programm_abteilung_google_event_eindeutig").on(
      t.abteilungId,
      t.googleEventId,
    ),
    check(
      "programm_status_check",
      sql`${t.status} in ('aktiv', 'abgesagt', 'pruefen')`,
    ),
    // Ganztägig genau dann, wenn Tage gesetzt und Zeitpunkte leer sind
    check(
      "programm_zeiten_passen_zu_ganztaegig",
      sql`(${t.ganztaegig} and ${t.tagVon} is not null and ${t.tagBis} is not null and ${t.beginn} is null and ${t.ende} is null) or (not ${t.ganztaegig} and ${t.beginn} is not null and ${t.ende} is not null and ${t.tagVon} is null and ${t.tagBis} is null)`,
    ),
  ],
);

// Orte der Abteilung (#646): Treffpunkte und Schlussorte, die oft vorkommen, einmal angelegt und per Auswahl gewählt (routes/redaktion/orte.ts).
// Der Standort steht in höchstens einer Form: Adresse zum Suchen, Koordinaten oder ein geprüfter Link von Google Maps (karten-standort.ts); den Link zur Karte erzeugt der Server selbst
export const ort = pgTable(
  "ort",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    // Adresszeile oder Hinweis («Beim Hintereingang»); steht auf der Website unter dem Namen
    beschreibung: text("beschreibung"),
    karteAdresse: text("karte_adresse"),
    breite: doublePrecision("breite"),
    laenge: doublePrecision("laenge"),
    karteUrl: text("karte_url"),
    reihenfolge: integer("reihenfolge").notNull().default(0),
    // Nicht aktive Orte bleiben in der Verwaltung, erscheinen aber nicht mehr in der Auswahl
    aktiv: boolean("aktiv").notNull().default(true),
    zuletztVerwendetAm: zeitpunkt("zuletzt_verwendet_am"),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("ort_name_pro_abteilung").on(
      t.abteilungId,
      sql`lower(${t.name})`,
    ),
    index("ort_abteilung_idx").on(t.abteilungId, t.reihenfolge),
    check(
      "ort_laenge_check",
      sql`char_length(${t.name}) between 1 and 100 and (${t.beschreibung} is null or char_length(${t.beschreibung}) <= 200) and (${t.karteAdresse} is null or char_length(${t.karteAdresse}) <= 200) and (${t.karteUrl} is null or char_length(${t.karteUrl}) <= 500)`,
    ),
    check(
      "ort_koordinaten_check",
      sql`(${t.breite} is null) = (${t.laenge} is null) and (${t.breite} is null or (${t.breite} between -90 and 90 and ${t.laenge} between -180 and 180))`,
    ),
    check(
      "ort_eine_form_check",
      sql`(case when ${t.karteAdresse} is null then 0 else 1 end) + (case when ${t.breite} is null then 0 else 1 end) + (case when ${t.karteUrl} is null then 0 else 1 end) <= 1`,
    ),
  ],
);

// Die festen Felder der Stufenseite, im Editor gepflegt (routes/redaktion/eckdaten.ts), nicht aus dem Kalender: Der Kalender-Upsert berührt sie nie.
// Der Schlüssel ist Stufe und Tag; die Route hängt sie über beides an das Programm
export const programmEckdaten = pgTable(
  "programm_eckdaten",
  {
    stufeId: uuid("stufe_id")
      .notNull()
      .references(() => tag.id, { onDelete: "restrict" }),
    tag: date("tag").notNull(),
    // HH:mm
    treffZeit: text("treff_zeit"),
    // Der Text ist der Name zum Zeitpunkt der Wahl (Schnappschuss): Er bleibt, wenn der Ort gelöscht wird; die Kennung führt zur Karte (#646)
    treffpunkt: text("treffpunkt"),
    treffpunktOrtId: uuid("treffpunkt_ort_id").references(() => ort.id, {
      onDelete: "set null",
    }),
    schlussOrt: text("schluss_ort"),
    schlussOrtId: uuid("schluss_ort_id").references(() => ort.id, {
      onDelete: "set null",
    }),
    // HH:mm
    schlussZeit: text("schluss_zeit"),
    mitnehmen: text("mitnehmen"),
    abgerufenAm: zeitpunkt("abgerufen_am").notNull().defaultNow(),
    // Nur noch «seite» (gepflegt im Editor, #355); «web» war das Auslesen der alten Webseiten, das #361 entfernt hat
    quelle: text("quelle", { enum: ["seite"] })
      .notNull()
      .default("seite"),
  },
  (t) => [
    primaryKey({ columns: [t.stufeId, t.tag] }),
    check("programm_eckdaten_quelle_check", sql`${t.quelle} = 'seite'`),
    index("programm_eckdaten_treffpunkt_ort_idx")
      .on(t.treffpunktOrtId)
      .where(sql`${t.treffpunktOrtId} is not null`),
    index("programm_eckdaten_schluss_ort_idx")
      .on(t.schlussOrtId)
      .where(sql`${t.schlussOrtId} is not null`),
  ],
);

// Ohne Zeile gilt «offen»; ein Kind ohne Antwort ist keine Absage
export const teilnahme = pgTable(
  "teilnahme",
  {
    programmId: uuid("programm_id")
      .notNull()
      .references(() => programm.id, { onDelete: "cascade" }),
    kindId: uuid("kind_id")
      .notNull()
      .references(() => kind.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["ja", "nein"] }).notNull(),
    geaendertVon: uuid("geaendert_von").references(() => user.id, {
      onDelete: "set null",
    }),
    geaendertAm: zeitpunkt("geaendert_am").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.programmId, t.kindId] }),
    // text({ enum }) prüft nur in TypeScript, nicht in der Datenbank
    check("teilnahme_status_check", sql`${t.status} in ('ja', 'nein')`),
  ],
);

// Keine Zeile heisst «offen»; dass die Person Leitung einer Stufe des Programms ist, prüft die Route
export const leitungAnmeldung = pgTable(
  "leitung_anmeldung",
  {
    programmId: uuid("programm_id")
      .notNull()
      .references(() => programm.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["ja", "nein"] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.programmId, t.userId] }),
    // text({ enum }) prüft nur in TypeScript, nicht in der Datenbank
    check("leitung_anmeldung_status_check", sql`${t.status} in ('ja', 'nein')`),
  ],
);

// Was die Leitung nach dem Programm festhält; unabhängig von der Zusage der Eltern. Keine Zeile heisst «nicht erfasst»
export const anwesenheitKind = pgTable(
  "anwesenheit_kind",
  {
    programmId: uuid("programm_id")
      .notNull()
      .references(() => programm.id, { onDelete: "cascade" }),
    kindId: uuid("kind_id")
      .notNull()
      .references(() => kind.id, { onDelete: "cascade" }),
    da: boolean("da").notNull(),
    erfasstVon: uuid("erfasst_von").references(() => user.id, {
      onDelete: "set null",
    }),
    erfasstAm: zeitpunkt("erfasst_am").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.programmId, t.kindId] })],
);

export const anwesenheitLeitung = pgTable(
  "anwesenheit_leitung",
  {
    programmId: uuid("programm_id")
      .notNull()
      .references(() => programm.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    da: boolean("da").notNull(),
    erfasstVon: uuid("erfasst_von").references(() => user.id, {
      onDelete: "set null",
    }),
    erfasstAm: zeitpunkt("erfasst_am").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.programmId, t.userId] })],
);

// Mitgliedschaften stehen in keiner Tabelle; rechte.ts leitet sie aus Rollen und Kindern ab
export const chat = pgTable(
  "chat",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    typ: text("typ", { enum: ["stufe", "direkt"] }).notNull(),
    stufeId: uuid("stufe_id")
      .notNull()
      .references(() => tag.id, { onDelete: "restrict" }),
    // Nur bei typ direkt: das Elternteil des Einzelchats
    elternUserId: uuid("eltern_user_id").references(() => user.id, {
      onDelete: "cascade",
    }),
  },
  (t) => [
    // NULL gilt im UNIQUE als verschieden, darum Teilindizes statt unique()
    uniqueIndex("chat_gruppe_pro_stufe")
      .on(t.stufeId)
      .where(sql`${t.typ} = 'stufe'`),
    uniqueIndex("chat_direkt_pro_eltern")
      .on(t.stufeId, t.elternUserId)
      .where(sql`${t.typ} = 'direkt'`),
    check("chat_typ_check", sql`${t.typ} in ('stufe', 'direkt')`),
    check(
      "chat_eltern_nur_direkt",
      sql`(${t.typ} = 'stufe') = (${t.elternUserId} is null)`,
    ),
  ],
);

export const nachricht = pgTable("nachricht", {
  id: id(),
  chatId: uuid("chat_id")
    .notNull()
    .references(() => chat.id, { onDelete: "cascade" }),
  autorId: uuid("autor_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  programmId: uuid("programm_id").references(() => programm.id, {
    onDelete: "set null",
  }),
  erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
});

// Eine Zeile entsteht erst mit dem ersten Lesen, darum gelesen_bis NOT NULL
export const chatStatus = pgTable(
  "chat_status",
  {
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chat.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    gelesenBis: zeitpunkt("gelesen_bis").notNull(),
  },
  (t) => [primaryKey({ columns: [t.chatId, t.userId] })],
);

export const blockierung = pgTable(
  "blockierung",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockiertId: uuid("blockiert_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.blockiertId] })],
);

// Ein Token pro Sitzung; endet die Sitzung (Abmelden, überall abmelden, Deaktivieren, Konto löschen, täglicher Job), nimmt CASCADE das Token mit
export const pushToken = pgTable(
  "push_token",
  {
    sessionId: uuid("session_id")
      .primaryKey()
      .references(() => session.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    plattform: text("plattform", { enum: ["ios", "android"] }).notNull(),
    zuletztGesehen: zeitpunkt("zuletzt_gesehen").notNull().defaultNow(),
  },
  (t) => [
    // text({ enum }) prüft nur in TypeScript, nicht in der Datenbank
    check(
      "push_token_plattform_check",
      sql`${t.plattform} in ('ios', 'android')`,
    ),
  ],
);

// Erinnerung an Eltern ohne Antwort (#242); stufe_id leer heisst: alle Stufen. Wochentag ISO (1 Montag bis 7 Sonntag), Uhrzeit HH:mm Schweizer Zeit
export const zeitregel = pgTable(
  "zeitregel",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    // RESTRICT wie jede Stufen-Referenz; die Löschroute der Stufe löscht die Regeln vorher
    stufeId: uuid("stufe_id").references(() => tag.id, {
      onDelete: "restrict",
    }),
    wochentag: integer("wochentag").notNull(),
    uhrzeit: text("uhrzeit").notNull(),
    // Der Push-Titel; {Programm} und {Datum} ersetzt der Server
    text: text("text").notNull(),
    // Der Text unter dem Titel; leer heisst: der Push hat keinen
    beschreibung: text("beschreibung"),
    aktiv: boolean("aktiv").notNull().default(true),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  (t) => [
    check("zeitregel_wochentag_check", sql`${t.wochentag} between 1 and 7`),
    check(
      "zeitregel_uhrzeit_check",
      sql`${t.uhrzeit} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
  ],
);

// Eine Zeile pro gesendeter Erinnerung; sie entsteht vor dem Versand und ist die Sperre gegen Doppelsendung
export const zeitregelGesendet = pgTable(
  "zeitregel_gesendet",
  {
    regelId: uuid("regel_id")
      .notNull()
      .references(() => zeitregel.id, { onDelete: "cascade" }),
    programmId: uuid("programm_id")
      .notNull()
      .references(() => programm.id, { onDelete: "cascade" }),
    gesendetAm: zeitpunkt("gesendet_am").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.regelId, t.programmId] })],
);

// akteur_id und ziel_id ohne Fremdschlüssel, damit das Log Löschungen übersteht
export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    // UUID einer Person, «cli» für die Kommandozeile, die kein Konto hat, oder «system» für die automatische Zuordnung des Kalender-Syncs
    akteurId: text("akteur_id").notNull(),
    aktion: text("aktion").notNull(),
    zielTyp: text("ziel_typ").notNull(),
    zielId: uuid("ziel_id").notNull(),
    // Ohne Personendaten
    details: jsonb("details"),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  // Das Änderungsprotokoll (#662) sucht die Audit-Angaben einer Anfrage nach Zeit
  (t) => [index("audit_log_erstellt_am_idx").on(t.erstelltAm)],
);

// Das Profilbild einer Person (#173): höchstens eines, vom Server auf 256 × 256 JPEG neu kodiert; die Zeile geht mit dem Konto
export const profilbild = pgTable(
  "profilbild",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    inhalt: bytea("inhalt").notNull(),
    geaendertAm: zeitpunkt("geaendert_am").notNull().defaultNow(),
  },
  (t) => [
    // Die Route kodiert auf rund 20 KB; die Grenze fängt einen Fehler im Code ab, bevor die Tabelle wächst
    check("profilbild_inhalt_klein", sql`octet_length(${t.inhalt}) <= 262144`),
  ],
);

// Ein Bild oder PDF im Medienspeicher (#335); der Inhalt liegt im S3 unter speicherSchluessel, nie in der Datenbank. Bilder sind verkleinert und ohne Metadaten (WebP), PDFs unverändert. Die Sichtbarkeit kennt vorerst nur «oeffentlich» und «angemeldet»; die Tag-Menge folgt mit #333. Die Zeile bleibt, wenn das Konto geht
export const medium = pgTable(
  "medium",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    mimeTyp: text("mime_typ").notNull(),
    groesse: integer("groesse").notNull(),
    // Nur bei Bildern
    breite: integer("breite"),
    hoehe: integer("hoehe"),
    // Bild: genau eines von altText und dekorativ; PDF: freiwillige Beschreibung, nie dekorativ
    altText: text("alt_text"),
    dekorativ: boolean("dekorativ").notNull().default(false),
    sichtbarkeit: text("sichtbarkeit", {
      enum: ["oeffentlich", "angemeldet"],
    }).notNull(),
    // Zufällig, ohne Dateinamen der Nutzer
    speicherSchluessel: text("speicher_schluessel").notNull().unique(),
    // Breiten der kleineren Fassungen für srcset (#868), aufsteigend; die Dateien liegen unter variantenSchluessel(). Leer: nur das eine Bild (Bestand vor #868)
    varianten: integer("varianten")
      .array()
      .notNull()
      .default(sql`'{}'`),
    hochgeladenVon: uuid("hochgeladen_von").references(() => user.id, {
      onDelete: "set null",
    }),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
  },
  (t) => [
    index("medium_abteilung").on(t.abteilungId, t.erstelltAm),
    check(
      "medium_sichtbarkeit_check",
      sql`${t.sichtbarkeit} in ('oeffentlich', 'angemeldet')`,
    ),
    check(
      "medium_inhalt_check",
      sql`${t.groesse} > 0 and (
        (${t.mimeTyp} = 'application/pdf' and not ${t.dekorativ} and ${t.breite} is null and ${t.hoehe} is null)
        or (${t.mimeTyp} in ('image/jpeg', 'image/png', 'image/webp') and ${t.breite} > 0 and ${t.hoehe} > 0 and ${t.dekorativ} = (${t.altText} is null))
      )`,
    ),
  ],
);

// Tabellen der Website (#348)
export * from "./schema-website.js";

// Lager-Modul (#364): eigene Datei je Modul, damit parallele Issues sich nicht in dieser Datei begegnen
export * from "./schema-lager.js";
export * from "./schema-lager-vorlagen.js";

// Plattformrollen (#423)
export * from "./schema-plattform.js";

// Termine (Epic #430, Gerüst #431): eine Datei je Bereich, alle fünf hier eingehängt, damit die Folge-Issues schema.ts nicht anfassen
export * from "./schema-termine.js";
export * from "./schema-ical.js";
export * from "./schema-vorschlag.js";
export * from "./schema-anlass.js";
export * from "./schema-raum.js";
// Schreibanbindung an Outlook (#835)
export * from "./schema-outlook.js";

// Bereichsschalter (#424, #425)
export * from "./schema-bereichsschalter.js";

// Lädeli (#566)
export * from "./schema-laden.js";

// Fotos aus Flickr (#690)
export * from "./schema-fotos.js";

// Antworten auf den Baustein «formular» (#819)
export * from "./schema-formular.js";

// Aktivitätsprotokoll (#637)
export * from "./schema-aktivitaet.js";

// Cevi-Datenbank (#691)
export * from "./schema-cevi-db.js";

// Geräteschlüssel der Outpost-Koffer (#932): an eine Abteilung gebunden, nur der SHA-256-Hash; erzeugt und widerrufen nur per Kommandozeile (cli/koffer-schluessel.ts)
export const kofferSchluessel = pgTable(
  "koffer_schluessel",
  {
    id: id(),
    abteilungId: uuid("abteilung_id")
      .notNull()
      .references(() => abteilung.id, { onDelete: "restrict" }),
    // Bezeichnung des Geräts
    name: text("name").notNull(),
    schluesselHash: text("schluessel_hash").notNull().unique(),
    erstelltAm: zeitpunkt("erstellt_am").notNull().defaultNow(),
    ablaufAm: zeitpunkt("ablauf_am").notNull(),
    widerrufenAm: zeitpunkt("widerrufen_am"),
  },
  (t) => [
    check(
      "koffer_schluessel_name_check",
      sql`char_length(${t.name}) between 1 and 60`,
    ),
  ],
);
