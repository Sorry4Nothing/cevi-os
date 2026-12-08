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

// 0182 (#942) und ihr Rückweg gegen eine eigene Datenbank: erst bis 0181 migrieren, Zeilen anlegen, dann 0182 durch den echten Migrator, dann der Rückweg
const dbName = `cevi_os_mig942_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
const url = (benutzer: string) =>
  `postgres://${benutzer}@localhost:5432/${dbName}`;
const drizzleOrdner = new URL("../../drizzle/", import.meta.url);
const temp = mkdtempSync(join(tmpdir(), "mig942-"));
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
  besitzer = postgres(url("cevi_os_besitzer"), { max: 1, onnotice: () => {} });
  ordnerBauen(bisVorher, 181);
  ordnerBauen(komplett, 182);
}, 60_000);

afterAll(async () => {
  await besitzer?.end();
  await superuser.unsafe(`drop database if exists ${dbName} with (force)`);
  await superuser.end();
  rmSync(temp, { recursive: true, force: true });
}, 60_000);

test("0182: team und lesen werden leitung, Empfänger bleiben eingeschränkt; der Rückweg erlaubt die alten Rollen wieder", async () => {
  await migrate(drizzle(besitzer), { migrationsFolder: bisVorher });
  const [abteilung] =
    await besitzer`insert into abteilung (name) values ('Abteilung Eins') returning id`;
  const [lager] =
    await besitzer`insert into lager (abteilung_id, titel, von, bis) values (${abteilung.id}, 'Lager', '2027-07-10', '2027-07-24') returning id`;
  for (const rolle of ["lagerleitung", "leitung", "team", "lesen"]) {
    const [person] =
      await besitzer`insert into "user" (name, email, abteilung_id) values (${rolle}, ${`${randomUUID()}@example.org`}, ${abteilung.id}) returning id`;
    await besitzer`insert into lager_mitglied (lager_id, person_id, rolle) values (${lager.id}, ${person.id}, ${rolle})`;
    if (rolle !== "lagerleitung")
      await besitzer`insert into lager_rolle_recht (lager_id, rolle, recht, erlaubt) values (${lager.id}, ${rolle}, 'zeitplan.lesen', true)`;
  }
  // Ein Beitrag je Kombination: danach hat jeder genau eine Zeile «leitung»
  const kombinationen = [["team"], ["lesen", "team"], ["leitung", "lesen"]];
  for (const [i, rollen] of kombinationen.entries()) {
    const [beitrag] =
      await besitzer`insert into pinnwand_beitrag (lager_id, titel, lager_seq) values (${lager.id}, ${`Beitrag ${i}`}, ${i + 1}) returning id`;
    for (const rolle of rollen)
      await besitzer`insert into pinnwand_empfaenger (lager_id, beitrag_id, rolle) values (${lager.id}, ${beitrag.id}, ${rolle})`;
  }

  await migrate(drizzle(besitzer), { migrationsFolder: komplett });

  expect(
    (await besitzer`select rolle from lager_mitglied order by rolle`).map(
      (z) => z.rolle,
    ),
  ).toEqual(["lagerleitung", "leitung", "leitung", "leitung"]);
  expect(
    (await besitzer`select rolle from lager_rolle_recht`).map((z) => z.rolle),
  ).toEqual(["leitung"]);
  expect(
    await besitzer`select rolle, count(*)::int as n from pinnwand_empfaenger group by beitrag_id, rolle`,
  ).toEqual(Array(3).fill({ rolle: "leitung", n: 1 }));
  await expect(
    besitzer`update lager_mitglied set rolle = 'team'`,
  ).rejects.toMatchObject({ code: "23514" });

  await besitzer.begin((tx) =>
    tx.unsafe(
      readFileSync(
        new URL(
          "../../drizzle/rueckweg/0182_lager_zwei_rollen.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  );
  await besitzer`update lager_mitglied set rolle = 'team' where rolle = 'leitung'`;
});
