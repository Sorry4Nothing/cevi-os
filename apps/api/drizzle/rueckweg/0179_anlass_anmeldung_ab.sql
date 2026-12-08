-- Rückweg zu 0179_anlass_anmeldung_ab (#918), als Besitzer der Datenbank in einer Transaktion ausführen:
--   psql -1 -f rueckweg/0179_anlass_anmeldung_ab.sql
-- Danach den Code auf den Stand vor 0179 zurückstellen. Verlustbehaftet: Die Anmeldebeginne sind weg; wer die Anmeldung offen hat, ist danach sofort anmeldbar.
ALTER TABLE "anlass" DROP COLUMN "anmeldung_ab";--> statement-breakpoint
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "id" = (SELECT max("id") FROM "drizzle"."__drizzle_migrations");
