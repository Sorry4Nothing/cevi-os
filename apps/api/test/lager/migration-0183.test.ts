import { randomUUID } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { afterAll, beforeAll, expect, test } from "vitest";
import { SUPERUSER_URL } from "../hilfen/datenbank.js";

// 0183 und ihr Rückweg gegen eine eigene Datenbank: Der Einkauf geht samt Daten und Rechte-Einstellungen, die Packliste bleibt
const dbName = `cevi_os_mig943_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
const url = `postgres://cevi_os_besitzer@localhost:5432/${dbName}`;
const drizzleOrdner = new URL("../../drizzle/", import.meta.url);
const temp = mkdtempSync(join(tmpdir(), "mig943-"));
const bisVorher = join(temp, "vorher");
const komplett = join(temp, "komplett");

const superuser = postgres(SUPERUSER_URL, { max: 1, onnotice: () => {} });
let besitzer: postgres.Sql;

function ordnerBauen(ziel: string, bis: number) {
  mkdirSync(join(ziel, "meta"), { recursive: true });
  const journal = JSON.parse(
    readFileSync(new URL("meta/_journal.json", drizzleOrdner), "utf8"),
  ) as { entries: { idx: number; tag: string }[] };
  const eintraege = journal.entries.filter((e) => e.idx <= bis);
  writeFileSync(
    join(ziel, "meta", "_journal.json"),
    JSON.stringify({ ...journal, entries: eintraege }),
  );
  for (const e of eintraege) {
    cpSync(new URL(`${e.tag}.sql`, drizzleOrdner), join(ziel, `${e.tag}.sql`));
  }
}

beforeAll(async () => {
  await superuser.unsafe(`create database ${dbName} owner cevi_os_besitzer`);
  besitzer = postgres(url, { max: 1, onnotice: () => {} });
  ordnerBauen(bisVorher, 182);
  ordnerBauen(komplett, 183);
});

afterAll(async () => {
  await besitzer?.end();
  await superuser.unsafe(`drop database if exists ${dbName} with (force)`);
  await superuser.end();
  rmSync(temp, { recursive: true, force: true });
});

const tabellen = async () =>
  (
    await besitzer`select table_name from information_schema.tables where table_schema = 'public' and (table_name like 'einkauf%' or table_name like 'packliste%') order by 1`
  ).map((z) => z.table_name);
const PACKLISTE = ["packliste_abhaken", "packliste_eigen", "packliste_punkt"];
const EINKAUF = [
  "einkauf_artikel",
  "einkauf_artikelstamm",
  "einkauf_vorschlag",
];

test("0183 löscht den Einkauf, lässt die Packliste stehen, der Rückweg legt leere Tabellen an", async () => {
  await migrate(drizzle(besitzer), { migrationsFolder: bisVorher });
  const [abteilung] =
    await besitzer`insert into abteilung (name) values ('Abteilung Eins') returning id`;
  const [lager] =
    await besitzer`insert into lager (abteilung_id, titel, von, bis) values (${abteilung.id}, 'Lager', '2027-07-10', '2027-07-24') returning id`;
  await besitzer`insert into einkauf_artikel (lager_id, name, name_norm, warengruppe, lager_seq) values (${lager.id}, 'Reis', 'reis', 'vorrat', 1)`;
  await besitzer`insert into packliste_punkt (lager_id, abschnitt, text, lager_seq) values (${lager.id}, 'Kleidung', 'Regenjacke', 2)`;
  await besitzer`insert into lager_rolle_recht (lager_id, rolle, recht, erlaubt) values (${lager.id}, 'leitung', 'einkauf.lesen', true), (${lager.id}, 'leitung', 'packliste.lesen', true)`;

  await migrate(drizzle(besitzer), { migrationsFolder: komplett });
  expect(await tabellen()).toEqual(PACKLISTE);
  expect(await besitzer`select * from packliste_punkt`).toHaveLength(1);
  expect(
    (await besitzer`select recht from lager_rolle_recht`).map((z) => z.recht),
  ).toEqual(["packliste.lesen"]);

  await besitzer.unsafe(
    readFileSync(
      new URL("rueckweg/0183_einkauf_entfernt.sql", drizzleOrdner),
      "utf8",
    ),
  );
  expect(await tabellen()).toEqual([...EINKAUF, ...PACKLISTE]);
  expect(await besitzer`select * from einkauf_artikel`).toHaveLength(0);

  // Erneut vorwärts: Der Rückweg hinterlässt einen Stand, auf dem 0183 wieder läuft
  await migrate(drizzle(besitzer), { migrationsFolder: komplett });
  expect(await tabellen()).toEqual(PACKLISTE);
}, 60_000);
