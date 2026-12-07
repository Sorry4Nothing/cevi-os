import {
  and,
  eq,
  getTableColumns,
  getTableName,
  inArray,
  sql,
} from "drizzle-orm";
import { getTableConfig, type AnyPgColumn } from "drizzle-orm/pg-core";
import { HTTPException } from "hono/http-exception";
import type { Db } from "../db/client.js";
import { erwaehnung, lager, lagerAenderung, reaktion } from "../db/schema.js";
import { fehlerCode } from "../kalender/fehler.js";
import {
  holeLagerTabelle,
  listeLagerTabellen,
  type LagerSpaltenTabelle,
} from "./tabellen.js";

// Sync-Kern des Lager-Backends (#366). Jede Lager-Tabelle schreibt ausschliesslich über legeZeileAn, aendereZeile und loescheZeile; ein eigenes INSERT, UPDATE oder DELETE in einer Route umgeht Version, Folgenummer und Feed.
//
// Das Muster für ein neues Modul (alle Lager-Issues gleich):
//   1. Schema: pgTable("name", { ...lagerSpalten(), eigeneSpalten }) in db/schema-lager.ts und einen Index auf lager_id; Spalten in datenkategorien.ts mit LAGER_BASIS_SPALTEN
//   2. Anmelden: registriereLagerTabelle({ tabelle, recht, sichtbar? }) beim Laden der Routen (lager/tabellen.ts). Ohne Anmeldung schreibt dieser Kern nicht
//   3. Route: lagerZugriff(db, { recht }) vorhängen (Lager, Mitgliedschaft, Recht, Schreibschutz), Eingabe mit z.strictObject() prüfen, danach in EINER Transaktion schreiben:
//        const zeile = await db.transaction((tx) =>
//          aendereZeile(tx, meineTabelle, { lagerId: zugriff.lager.id, personId: person.id }, { id, version, werte, ansicht: meineAnsicht }),
//        );
//      Die Route prüft vorher selbst, ob die Rolle diese Zeile ändern darf (Rechte und Zeilenfilter); der Kern kennt die Rolle nicht. Er prüft nur, dass die Zeile zum Lager gehört
//   4. Antworten über eine feste Ansicht (nie die ganze Zeile), die die Rolle nur sehen lässt, was sie lesen darf. Dieselbe Ansicht liefert den Stand in der Konfliktantwort
//   5. Änderungen mehrerer Zeilen (zum Beispiel Aufgabe und ihre Checkliste) laufen in derselben Transaktion; jede Zeile bekommt ihre eigene Folgenummer
//
// Löschen ist endgültig (#427, Entscheid vom 22.11.2026: «gelöscht ist gelöscht»): loescheZeile und loescheZeilen entfernen die Zeile mit DELETE, es gibt keinen Papierkorb, keine Wiederherstellung und keinen Verlauf. Der Feed behält den Eintrag «geloescht» (Tabelle, ID, Version), damit Apps die Löschung übernehmen; der Aufräumlauf (lager/aufraeumen.ts) entfernt ihn nach 30 Tagen. Abhängige Zeilen gehen in derselben Transaktion mit und melden sich im Feed: Zeilen mit ON DELETE CASCADE werden gelöscht, Zeilen mit ON DELETE SET NULL verlieren den Verweis (neue Version, Feed «geaendert»). Die Fremdschlüssel liest loescheKinder aus den Schemas; Zeilen in Tabellen ohne Feed erledigt die Datenbank selbst. Verweise ohne Fremdschlüssel (Erwähnungen, Reaktionen) räumt raeumeVerweise auf. Hängt noch eine Zeile mit RESTRICT oder NO ACTION daran (Datei im Dokument, Höck mit Protokoll), antwortet der Kern mit 409 IN_VERWENDUNG
//
// Ablauf eines Schreibvorgangs: Das Lager wird gesperrt (UPDATE lager SET seq = seq + 1, die Zeilensperre hält bis zum Ende der Transaktion), die Zeile mit WHERE version = erwartet geschrieben, ein Eintrag in lager_aenderung angelegt. Weil die Sperre die Schreiber eines Lagers ordnet, steigen Folgenummer und Commit gleich, ein Rollback gibt die Nummer zurück (keine Lücken), und der Feed sieht nie eine spätere Nummer vor einer früheren. Preis: Schreibvorgänge eines Lagers laufen nacheinander. Darum halten Aufrufer die Transaktion kurz (kein Netzwerk, keine Dateien darin), und Massenläufe (Übernahme, Wiederherstellen) teilen sich in Stapel.
// shortcut: eine Sperre je Lager serialisiert alle Schreiber, genug für rund 100 Personen; bei Engpass die Folgenummer aus einer Sequenz je Lager ziehen und den Feed nur bis zur ersten Lücke ausliefern

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export type SchreibKontext = { lagerId: string; personId: string };

// Spalten, die nur dieser Kern setzt
type Systemspalten =
  | "lagerId"
  | "version"
  | "erstelltAm"
  | "erstelltVon"
  | "geaendertAm"
  | "geaendertVon"
  | "lagerSeq";
export type AnlegeWerte<T extends LagerSpaltenTabelle> = Omit<
  T["$inferInsert"],
  Systemspalten
>;
export type AendereWerte<T extends LagerSpaltenTabelle> = Partial<
  Omit<T["$inferInsert"], Systemspalten | "id">
>;

// Was die Konfliktantwort von der Zeile zeigt: eine Funktion des Moduls, die nur liefert, was die Rolle lesen darf (dieselbe wie für GET). Die Schlüssel heissen wie die Schlüssel der Werte (camelCase der Spalten)
export type Ansicht<T extends LagerSpaltenTabelle> = (
  zeile: T["$inferSelect"],
) => Record<string, unknown>;

// Antwort mit festem Status und Body, die die Transaktion zurückrollt (409 VERSION_KONFLIKT, 400 für eine Prüfung der Warteschlange); app.ts gibt sie unverändert aus
export class LagerAntwortFehler extends Error {
  constructor(
    readonly status: 400 | 409,
    readonly body: Record<string, unknown>,
  ) {
    super(String(body.code));
  }
}

export type SchreibArt = "neu" | "geaendert" | "geloescht";

export type SchreibEreignis = {
  lagerId: string;
  personId: string;
  // Name der Tabelle, auch Objekttyp im Feed
  tabelle: string;
  zeileId: string;
  art: SchreibArt;
  version: number;
  seq: number;
  // Zeile vor dem Schreiben (nur bei «geaendert» und «geloescht») und danach
  vorher?: Record<string, unknown>;
  nachher: Record<string, unknown>;
};
export type SchreibHaken = (tx: Tx, ereignis: SchreibEreignis) => Promise<void>;
const haken: SchreibHaken[] = [];
// Die Zeile vor dem Schreiben kostet eine Abfrage; sie wird nur geladen, wenn ein Haken sie braucht
let brauchtVorher = false;

// Haken für die Ereignisse offener Ansichten (#367); Papierkorb, Revisionen und Verlauf entfallen (#427, #368), heute benutzt ihn nichts. Er läuft in der Transaktion des Schreibvorgangs, nach dem Eintrag im Feed; wirft er, wird nichts geschrieben. Wer «vorher» nicht liest, setzt ohneVorher und spart die Abfrage
export function registriereSchreibHaken(
  h: SchreibHaken,
  optionen?: { ohneVorher?: true },
) {
  haken.push(h);
  if (!optionen?.ohneVorher) brauchtVorher = true;
}

async function naechsteFolgenummer(tx: Tx, lagerId: string) {
  const [zeile] = await tx
    .update(lager)
    .set({ seq: sql`${lager.seq} + 1` })
    .where(eq(lager.id, lagerId))
    .returning({ seq: lager.seq });
  // Das Lager wurde zwischen Prüfung und Schreiben gelöscht
  if (!zeile) throw new HTTPException(404);
  return zeile.seq;
}

function pruefeAnmeldung(tabelle: LagerSpaltenTabelle) {
  const name = getTableName(tabelle);
  if (!holeLagerTabelle(name)) {
    throw new Error(
      `Lager-Tabelle ${name} ist nicht angemeldet (registriereLagerTabelle)`,
    );
  }
  return name;
}

type Zeile = Record<string, unknown> & { id: string; version: number };

async function melde(
  tx: Tx,
  name: string,
  k: SchreibKontext,
  seq: number,
  art: SchreibArt,
  nachher: Zeile,
  vorher?: Zeile,
) {
  await tx.insert(lagerAenderung).values({
    lagerId: k.lagerId,
    seq,
    tabelle: name,
    zeileId: nachher.id,
    art,
    version: nachher.version,
  });
  await rufeHaken(tx, name, k, seq, art, nachher, vorher);
}

async function rufeHaken(
  tx: Tx,
  name: string,
  k: SchreibKontext,
  seq: number,
  art: SchreibArt,
  nachher: Zeile,
  vorher?: Zeile,
) {
  for (const h of haken) {
    await h(tx, {
      lagerId: k.lagerId,
      personId: k.personId,
      tabelle: name,
      zeileId: nachher.id,
      art,
      version: nachher.version,
      seq,
      vorher,
      nachher,
    });
  }
}

async function ladeZeile(
  tx: Tx,
  t: LagerSpaltenTabelle,
  k: SchreibKontext,
  id: string,
) {
  const [zeile] = await tx
    .select()
    .from(t)
    .where(and(eq(t.id, id), eq(t.lagerId, k.lagerId)));
  return zeile as Zeile | undefined;
}

// Anzeigewerte der Statusfelder, dieselben Wörter wie in der Verwaltung; die Werte sind über alle Tabellen eindeutig
const STATUS_ANZEIGE: Record<string, string> = {
  offen: "Offen",
  laeuft: "Läuft",
  wartet: "Wartet",
  erledigt: "Erledigt",
  naechster_hoeck: "Nächster Höck",
  besprochen: "Besprochen",
  angenommen: "Angenommen",
  abgelehnt: "Abgelehnt",
  zurueckgezogen: "Zurückgezogen",
  neu: "Neu",
  in_arbeit: "In Arbeit",
};
const PERSONEN_FELD = /(personId|PersonId|entschiedenVon)$/;

// Was die Konfliktantwort zum Lesen dazugibt (#921): wer zuletzt geändert hat und wann, dazu Anzeigewerte für die Personen- und Statusfelder von «stand». Namen nur von Mitgliedern des Lagers (wer keines mehr ist: null) und nie von Teilnehmenden
export async function konfliktAngaben(
  tx: Tx,
  lagerId: string,
  zeile: Record<string, unknown>,
  stand: Record<string, unknown>,
) {
  // Erst hier geladen: Ein fester Import würde die Reihenfolge der Anmeldungen (Tabellen, Suchquellen) ändern
  const { anzeigeNamenLager } = await import("./zimmer.js");
  const personen = Object.entries(stand).filter(
    ([feld, wert]) => PERSONEN_FELD.test(feld) && typeof wert === "string",
  ) as [string, string][];
  const von = zeile.geaendertVon as string | null | undefined;
  const namen =
    von || personen.length > 0
      ? await anzeigeNamenLager(tx, lagerId, false)
      : new Map<string, string>();
  const name = (id: string) => namen.get(id) ?? null;
  const anzeige: Record<string, string> = {};
  for (const [feld, id] of personen) {
    const n = name(id);
    if (n) anzeige[feld] = n;
  }
  const status = STATUS_ANZEIGE[stand.status as string];
  if (status) anzeige.status = status;
  return {
    geaendertVon: von ? name(von) : null,
    geaendertAm: (zeile.geaendertAm as Date | undefined)?.toISOString() ?? null,
    anzeige,
  };
}

// Keine Zeile getroffen: Gibt es die Zeile in diesem Lager nicht (mehr), 404 (auch für eine Zeile eines fremden Lagers); sonst stimmt die Version nicht, 409 mit dem aktuellen Stand und den Feldern, die der Aufrufer ändern wollte und die jetzt anders stehen. Nur Felder, die die Ansicht zeigt, kommen in die Liste
async function werfeKeineZeile<T extends LagerSpaltenTabelle>(
  tx: Tx,
  t: T,
  k: SchreibKontext,
  id: string,
  werte: Record<string, unknown>,
  ansicht: Ansicht<T>,
): Promise<never> {
  const aktuell = await ladeZeile(tx, t, k, id);
  if (!aktuell) throw new HTTPException(404);
  const stand = ansicht(aktuell as T["$inferSelect"]);
  throw new LagerAntwortFehler(409, {
    code: "VERSION_KONFLIKT",
    message: "Der Eintrag wurde inzwischen geändert.",
    aktuell: stand,
    abweichend: Object.keys(werte).filter(
      (feld) =>
        feld in stand &&
        JSON.stringify(stand[feld]) !== JSON.stringify(werte[feld]),
    ),
    ...(await konfliktAngaben(tx, k.lagerId, aktuell, stand)),
  });
}

export async function legeZeileAn<T extends LagerSpaltenTabelle>(
  tx: Tx,
  tabelle: T,
  k: SchreibKontext,
  werte: AnlegeWerte<T>,
): Promise<T["$inferSelect"]> {
  const name = pruefeAnmeldung(tabelle);
  const seq = await naechsteFolgenummer(tx, k.lagerId);
  const [neu] = await tx
    .insert(tabelle)
    .values({
      ...werte,
      lagerId: k.lagerId,
      version: 1,
      erstelltVon: k.personId,
      geaendertVon: k.personId,
      lagerSeq: seq,
    } as never)
    .returning();
  await melde(tx, name, k, seq, "neu", neu as Zeile);
  return neu as T["$inferSelect"];
}

export async function aendereZeile<T extends LagerSpaltenTabelle>(
  tx: Tx,
  tabelle: T,
  k: SchreibKontext,
  p: {
    id: string;
    // Die Version, die der Client zuletzt gesehen hat
    version: number;
    werte: AendereWerte<T>;
    ansicht: Ansicht<T>;
  },
): Promise<T["$inferSelect"]> {
  const name = pruefeAnmeldung(tabelle);
  const seq = await naechsteFolgenummer(tx, k.lagerId);
  const vorher = brauchtVorher
    ? await ladeZeile(tx, tabelle, k, p.id)
    : undefined;
  const [neu] = await tx
    .update(tabelle)
    .set({
      ...p.werte,
      version: sql`${tabelle.version} + 1`,
      geaendertAm: sql`now()`,
      geaendertVon: k.personId,
      lagerSeq: seq,
    } as never)
    .where(
      and(
        eq(tabelle.id, p.id),
        eq(tabelle.lagerId, k.lagerId),
        eq(tabelle.version, p.version),
      ),
    )
    .returning();
  if (!neu) {
    return werfeKeineZeile(tx, tabelle, k, p.id, p.werte, p.ansicht);
  }
  await melde(tx, name, k, seq, "geaendert", neu as Zeile, vorher);
  return neu as T["$inferSelect"];
}

// Endgültig löschen: DELETE mit Prüfung der Version, der Feed meldet «geloescht» (Version im Feed: die der gelöschten Zeile plus 1). Gibt es die Zeile nicht (mehr), 404; steht sie in einer anderen Version, 409 mit dem aktuellen Stand. Abhängige Zeilen gehen in derselben Transaktion mit (siehe oben)
export async function loescheZeile<T extends LagerSpaltenTabelle>(
  tx: Tx,
  tabelle: T,
  k: SchreibKontext,
  p: { id: string; version: number; ansicht: Ansicht<T> },
): Promise<T["$inferSelect"]> {
  const name = pruefeAnmeldung(tabelle);
  const seq = await naechsteFolgenummer(tx, k.lagerId);
  const kinder = kindFremdschluessel(name);
  // Die Abhängigen brauchen die ID, solange die Zeile noch steht; ohne sie (Blatt der Tabellen) genügt der DELETE mit Versionsprüfung
  if (kinder.length > 0) {
    const vorher = await ladeZeile(tx, tabelle, k, p.id);
    if (!vorher || vorher.version !== p.version) {
      return werfeKeineZeile(tx, tabelle, k, p.id, {}, p.ansicht);
    }
    await loescheKinder(tx, k, kinder, [p.id]);
  }
  const [weg] = (await mitVerwendung(() =>
    tx
      .delete(tabelle)
      .where(
        and(
          eq(tabelle.id, p.id),
          eq(tabelle.lagerId, k.lagerId),
          eq(tabelle.version, p.version),
        ),
      )
      .returning(),
  )) as Zeile[];
  if (!weg) return werfeKeineZeile(tx, tabelle, k, p.id, {}, p.ansicht);
  await raeumeVerweise(tx, k, name, [p.id]);
  await melde(
    tx,
    name,
    k,
    seq,
    "geloescht",
    { ...weg, version: weg.version + 1 },
    weg,
  );
  return weg as T["$inferSelect"];
}

// Ein DELETE, an dem noch eine Zeile mit RESTRICT (23001) oder NO ACTION (23503) hängt, ist 409 statt eines Serverfehlers
async function mitVerwendung<R>(lauf: () => Promise<R>): Promise<R> {
  try {
    return await lauf();
  } catch (fehler) {
    if (fehlerCode(fehler) === "23503" || fehlerCode(fehler) === "23001") {
      throw new LagerAntwortFehler(409, {
        code: "IN_VERWENDUNG",
        message:
          "Der Eintrag wird noch verwendet und kann nicht gelöscht werden.",
      });
    }
    throw fehler;
  }
}

// Die Fremdschlüssel anderer Lager-Tabellen mit Feed auf eine Tabelle, deren Zeilen beim Löschen mitgehen (CASCADE) oder den Verweis verlieren (SET NULL). Aus den Schemas gelesen und gemerkt, bis sich die Anmeldungen ändern
type KindFremdschluessel = {
  kind: LagerSpaltenTabelle;
  // Die Spalte des Kindes, die auf die ID der gelöschten Zeile zeigt
  spalte: AnyPgColumn;
  art: "cascade" | "set null";
  // Bei SET NULL: die Spalten (ohne lager_id), die der Verweis leert
  leeren: Record<string, null>;
};
let kinderCache:
  { schluessel: string; je: Map<string, KindFremdschluessel[]> } | undefined;

function kindFremdschluessel(elternName: string): KindFremdschluessel[] {
  const eintraege = listeLagerTabellen();
  const schluessel = eintraege.map(([n]) => n).join(",");
  if (kinderCache?.schluessel !== schluessel) {
    const je = new Map<string, KindFremdschluessel[]>();
    for (const [, e] of eintraege) {
      const spalten = getTableColumns(e.tabelle) as Record<string, AnyPgColumn>;
      for (const fk of getTableConfig(e.tabelle).foreignKeys) {
        if (fk.onDelete !== "cascade" && fk.onDelete !== "set null") continue;
        const r = fk.reference();
        const eltern = getTableName(r.foreignTable);
        const i = r.foreignColumns.findIndex((c) => c.name === "id");
        const idSpalte = r.columns[i];
        if (i < 0 || !idSpalte || !holeLagerTabelle(eltern)) continue;
        const leeren: Record<string, null> = {};
        for (const c of r.columns) {
          if (c.name === "lager_id") continue;
          const schl = Object.keys(spalten).find((n) => spalten[n] === c);
          if (schl) leeren[schl] = null;
        }
        je.set(eltern, [
          ...(je.get(eltern) ?? []),
          { kind: e.tabelle, spalte: idSpalte, art: fk.onDelete, leeren },
        ]);
      }
    }
    kinderCache = { schluessel, je };
  }
  return kinderCache.je.get(elternName) ?? [];
}

// Löscht die abhängigen Zeilen der genannten Zeilen (je Fremdschlüssel eine Abfrage) und leert die Verweise; beides meldet der Feed. Läuft vor dem DELETE der Eltern, solange die IDs noch da sind
async function loescheKinder(
  tx: Tx,
  k: SchreibKontext,
  kinder: KindFremdschluessel[],
  ids: string[],
) {
  for (const f of kinder) {
    const spalten = getTableColumns(f.kind) as Record<string, AnyPgColumn>;
    const treffer = await tx
      .select({ id: spalten.id! })
      .from(f.kind)
      .where(and(eq(spalten.lagerId!, k.lagerId), inArray(f.spalte, ids)));
    if (treffer.length === 0) continue;
    const kindIds = treffer.map((z) => z.id as string);
    if (f.art === "cascade") {
      await loescheZeilen(tx, f.kind, k, { ids: kindIds });
    } else {
      await setzeZeilen(tx, f.kind, k, {
        ids: kindIds,
        werte: f.leeren as never,
      });
    }
  }
}

// Verweise ohne Fremdschlüssel, die mit dem Inhalt gehen: die Erwähnungen in ihm (kein Feed) und die Reaktionen auf einen Pinnwand-Beitrag (Feed «geloescht»)
const ERWAEHNUNG_QUELLE: Record<
  string,
  "aufgabe" | "traktandum" | "pinnwand" | "beschluss"
> = {
  aufgabe: "aufgabe",
  traktandum: "traktandum",
  pinnwand_beitrag: "pinnwand",
  beschluss: "beschluss",
};

async function raeumeVerweise(
  tx: Tx,
  k: SchreibKontext,
  name: string,
  ids: string[],
) {
  const quelle = ERWAEHNUNG_QUELLE[name];
  if (quelle) {
    await tx
      .delete(erwaehnung)
      .where(
        and(
          eq(erwaehnung.lagerId, k.lagerId),
          eq(erwaehnung.quelleTyp, quelle),
          inArray(erwaehnung.quelleId, ids),
        ),
      );
  }
  if (name === "pinnwand_beitrag") {
    const reaktionen = await tx
      .select({ id: reaktion.id })
      .from(reaktion)
      .where(
        and(
          eq(reaktion.lagerId, k.lagerId),
          eq(reaktion.zielTyp, "pinnwand_beitrag"),
          inArray(reaktion.zielId, ids),
        ),
      );
    if (reaktionen.length > 0) {
      await loescheZeilen(tx, reaktion, k, {
        ids: reaktionen.map((r) => r.id),
      });
    }
  }
}

// Sammeloperationen (#384): viele Zeilen in einer Transaktion mit gebündelten Statements (ein Insert, ein Update, ein Feed-Insert) statt drei Abfragen je Zeile. Jede Zeile bekommt weiter ihre eigene Folgenummer und ihren Feed-Eintrag; die Folgenummern werden am Stück reserviert, die Lagersperre hält bis zum Ende der Transaktion. Haken laufen je Zeile in der Reihenfolge der Folgenummer. shortcut: ein Statement je Aufruf, Aufrufer begrenzen die Menge (Import 500, Abzählen 200); bei mehr Zeilen in Stapeln aufrufen, sonst reicht das Limit der Parameter je Statement nicht

async function reserviereFolgenummern(tx: Tx, lagerId: string, anzahl: number) {
  const [zeile] = await tx
    .update(lager)
    .set({ seq: sql`${lager.seq} + ${anzahl}` })
    .where(eq(lager.id, lagerId))
    .returning({ seq: lager.seq });
  if (!zeile) throw new HTTPException(404);
  // Die erste reservierte Nummer
  return zeile.seq - anzahl + 1;
}

async function meldeViele(
  tx: Tx,
  name: string,
  k: SchreibKontext,
  art: SchreibArt,
  zeilen: Zeile[],
  vorher?: Map<string, Zeile>,
) {
  const sortiert = [...zeilen].sort(
    (a, b) => (a.lagerSeq as number) - (b.lagerSeq as number),
  );
  await tx.insert(lagerAenderung).values(
    sortiert.map((z) => ({
      lagerId: k.lagerId,
      seq: z.lagerSeq as number,
      tabelle: name,
      zeileId: z.id,
      art,
      version: z.version,
    })),
  );
  for (const z of sortiert) {
    await rufeHaken(
      tx,
      name,
      k,
      z.lagerSeq as number,
      art,
      z,
      vorher?.get(z.id),
    );
  }
  return sortiert;
}

export async function legeZeilenAn<T extends LagerSpaltenTabelle>(
  tx: Tx,
  tabelle: T,
  k: SchreibKontext,
  liste: AnlegeWerte<T>[],
): Promise<T["$inferSelect"][]> {
  if (liste.length === 0) return [];
  const name = pruefeAnmeldung(tabelle);
  const erste = await reserviereFolgenummern(tx, k.lagerId, liste.length);
  const neu = await tx
    .insert(tabelle)
    .values(
      liste.map((werte, i) => ({
        ...werte,
        lagerId: k.lagerId,
        version: 1,
        erstelltVon: k.personId,
        geaendertVon: k.personId,
        lagerSeq: erste + i,
      })) as never,
    )
    .returning();
  return (await meldeViele(
    tx,
    name,
    k,
    "neu",
    neu as Zeile[],
  )) as T["$inferSelect"][];
}

// Setzt dieselben Werte auf alle genannten Zeilen des Lagers, ohne Versionsprüfung: für Zustände, die jeder Schreiber auf denselben Wert setzt (Abzählen), nicht für Änderungen am Inhalt einer Zeile. Unbekannte und fremde Zeilen werden übergangen; Aufrufer, die das nicht wollen, prüfen vorher. Zeilen, die schon stehen, wie sie sollen, filtert der Aufrufer heraus (keine neue Version ohne Änderung). Liefert die geänderten Zeilen
export const setzeZeilen = <T extends LagerSpaltenTabelle>(
  tx: Tx,
  tabelle: T,
  k: SchreibKontext,
  p: { ids: string[]; werte: AendereWerte<T> },
) => schreibeZeilen(tx, tabelle, k, p.ids, p.werte, "geaendert");

// Endgültiges Löschen mehrerer Zeilen (#387, #427), sonst wie setzeZeilen: ohne Versionsprüfung, unbekannte und fremde Zeilen werden übergangen, der Feed meldet «geloescht». Für abhängige Zeilen, die mit ihrer Hauptzeile gehen (Zuordnungen einer Gruppe); eine einzelne Zeile mit Versionsprüfung löscht loescheZeile. Liefert die gelöschten Zeilen
export async function loescheZeilen<T extends LagerSpaltenTabelle>(
  tx: Tx,
  tabelle: T,
  k: SchreibKontext,
  p: { ids: string[] },
): Promise<T["$inferSelect"][]> {
  if (p.ids.length === 0) return [];
  const name = pruefeAnmeldung(tabelle);
  await sperreLager(tx, k.lagerId);
  const t: LagerSpaltenTabelle = tabelle;
  const treffer = (await tx
    .select()
    .from(t)
    .where(
      and(eq(tabelle.lagerId, k.lagerId), inArray(tabelle.id, p.ids)),
    )) as Zeile[];
  if (treffer.length === 0) return [];
  const ids = treffer.map((z) => z.id);
  await loescheKinder(tx, k, kindFremdschluessel(name), ids);
  const erste = await reserviereFolgenummern(tx, k.lagerId, ids.length);
  await mitVerwendung(() =>
    tx
      .delete(tabelle)
      .where(and(eq(tabelle.lagerId, k.lagerId), inArray(tabelle.id, ids))),
  );
  await raeumeVerweise(tx, k, name, ids);
  await meldeViele(
    tx,
    name,
    k,
    "geloescht",
    treffer.map((z, i) => ({
      ...z,
      version: z.version + 1,
      lagerSeq: erste + i,
    })),
    brauchtVorher ? new Map(treffer.map((z) => [z.id, z])) : undefined,
  );
  return treffer as T["$inferSelect"][];
}

// Sperre zuerst: Danach ändert kein anderer Schreiber die Zeilen, die gezählt werden, und die Folgenummern haben keine Lücke
const sperreLager = (tx: Tx, lagerId: string) =>
  tx.execute(sql`select id from lager where id = ${lagerId} for update`);

async function schreibeZeilen<T extends LagerSpaltenTabelle>(
  tx: Tx,
  tabelle: T,
  k: SchreibKontext,
  alleIds: string[],
  werte: Record<string, unknown>,
  art: SchreibArt,
): Promise<T["$inferSelect"][]> {
  const p = { ids: alleIds, werte };
  if (p.ids.length === 0) return [];
  const name = pruefeAnmeldung(tabelle);
  await sperreLager(tx, k.lagerId);
  const t: LagerSpaltenTabelle = tabelle;
  const treffer = (await tx
    .select()
    .from(t)
    .where(
      and(eq(tabelle.lagerId, k.lagerId), inArray(tabelle.id, p.ids)),
    )) as Zeile[];
  if (treffer.length === 0) return [];
  const ids = treffer.map((z) => z.id);
  const erste = await reserviereFolgenummern(tx, k.lagerId, ids.length);
  const reihe = sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const neu = await tx
    .update(tabelle)
    .set({
      ...p.werte,
      version: sql`${tabelle.version} + 1`,
      geaendertAm: sql`now()`,
      geaendertVon: k.personId,
      lagerSeq: sql`${erste}::bigint + array_position(array[${reihe}], ${tabelle.id}) - 1`,
    } as never)
    .where(and(eq(tabelle.lagerId, k.lagerId), inArray(tabelle.id, ids)))
    .returning();
  return (await meldeViele(
    tx,
    name,
    k,
    art,
    neu as Zeile[],
    brauchtVorher ? new Map(treffer.map((z) => [z.id, z])) : undefined,
  )) as T["$inferSelect"][];
}
