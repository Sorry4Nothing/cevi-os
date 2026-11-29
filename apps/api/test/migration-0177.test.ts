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
import { SUPERUSER_URL } from "./hilfen/datenbank.js";

// 0177 (Formulare ohne Datenschutzhinweis und ohne Löschfrist, #896, #897) mit Rückweg gegen eine eigene Datenbank mit Daten
const dbName = `cevi_os_mig897_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
const url = (benutzer: string) =>
  `postgres://${benutzer}@localhost:5432/${dbName}`;
const drizzleOrdner = new URL("../drizzle/", import.meta.url);
const temp = mkdtempSync(join(tmpdir(), "mig897-"));
const bis176 = join(temp, "bis176");
const bis177 = join(temp, "bis177");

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
  besitzer = postgres(url("cevi_os_besitzer"), { max: 1, onnotice: () => {} });
  ordnerBauen(bis176, 176);
  ordnerBauen(bis177, 177);
});

afterAll(async () => {
  await besitzer?.end();
  await superuser.unsafe(`drop database if exists ${dbName} with (force)`);
  await superuser.end();
  rmSync(temp, { recursive: true, force: true });
});

const anzahlMigrationen = async () =>
  (
    await besitzer`select count(*)::int as n from drizzle.__drizzle_migrations`
  )[0].n as number;
const spalte = async () =>
  (
    await besitzer`select count(*)::int as n from information_schema.columns where table_name = 'formular_antwort' and column_name = 'loeschen_am'`
  )[0].n === 1;

test("0177: Frist und Hinweis fallen aus Antworten, Entwurf und Versionen, alles andere bleibt; der Rückweg setzt Ersatzwerte", async () => {
  await migrate(drizzle(besitzer), { migrationsFolder: bis176 });
  const vorher = await anzahlMigrationen();
  const abteilung = (
    await besitzer`insert into abteilung (name) values ('Eins') returning id`
  )[0].id as string;
  const formularId = randomUUID();
  const ueberschrift = {
    id: randomUUID(),
    typ: "ueberschrift",
    daten: { ebene: 2, text: "Mitmachen" },
    sichtbarkeit: "erbt",
  };
  const felder = [
    { id: randomUUID(), typ: "text", beschriftung: "Name", pflicht: true },
  ];
  const dok = {
    bausteine: [
      ueberschrift,
      {
        id: formularId,
        typ: "formular",
        daten: {
          felder,
          datenschutz: "Alter Hinweis",
          absenden: "Senden",
          aufbewahrenTage: 30,
          maxAntworten: 50,
        },
        sichtbarkeit: "erbt",
      },
    ],
  };
  const [seite] =
    await besitzer`insert into seite (abteilung_id, adresse, titel, sichtbarkeit, entwurf) values (${abteilung}, 'mitmachen', 'Mitmachen', 'oeffentlich', ${JSON.stringify(dok)}::jsonb) returning id`;
  const [version] =
    await besitzer`insert into seite_version (seite_id, nr, inhalt) values (${seite.id}, 1, ${JSON.stringify(dok)}::jsonb) returning id`;
  await besitzer`insert into formular_antwort (abteilung_id, seite_id, formular_id, version_id, antworten, erstellt_am, loeschen_am) values (${abteilung}, ${seite.id}, ${formularId}, ${version.id}, '{"x":"Pia"}'::jsonb, '2026-01-01T00:00:00Z', '2026-01-31T00:00:00Z')`;

  await migrate(drizzle(besitzer), { migrationsFolder: bis177 });
  expect(await anzahlMigrationen()).toBe(vorher + 1);
  expect(await spalte()).toBe(false);
  const erwartet = [
    ueberschrift,
    {
      ...dok.bausteine[1],
      daten: { felder, absenden: "Senden", maxAntworten: 50 },
    },
  ];
  const [s] = await besitzer`select entwurf from seite where id = ${seite.id}`;
  expect(s.entwurf.bausteine).toEqual(erwartet);
  const [v] =
    await besitzer`select inhalt from seite_version where id = ${version.id}`;
  expect(v.inhalt.bausteine).toEqual(erwartet);
  // Entwurf und Version bleiben gleich: Die Verwaltung zeigt keine unveröffentlichten Änderungen
  expect(
    (
      await besitzer`select (s.entwurf = v.inhalt) as gleich from seite s join seite_version v on v.seite_id = s.id`
    )[0].gleich,
  ).toBe(true);
  expect(
    (await besitzer`select antworten from formular_antwort`)[0].antworten,
  ).toEqual({ x: "Pia" });

  await besitzer.unsafe(
    readFileSync(
      new URL(
        "../drizzle/rueckweg/0177_formular_ohne_frist.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(await anzahlMigrationen()).toBe(vorher);
  expect(await spalte()).toBe(true);
  const [a] =
    await besitzer`select (loeschen_am - erstellt_am) = interval '180 days' as frist from formular_antwort`;
  expect(a.frist).toBe(true);
  const [r] = await besitzer`select entwurf from seite where id = ${seite.id}`;
  expect(r.entwurf.bausteine[0]).toEqual(ueberschrift);
  expect(r.entwurf.bausteine[1].daten).toEqual({
    felder,
    absenden: "Senden",
    maxAntworten: 50,
    datenschutz: "Es gilt die Datenschutzerklärung.",
    aufbewahrenTage: 180,
  });

  // Erneut vorwärts
  await migrate(drizzle(besitzer), { migrationsFolder: bis177 });
  expect(await spalte()).toBe(false);
}, 120_000);
