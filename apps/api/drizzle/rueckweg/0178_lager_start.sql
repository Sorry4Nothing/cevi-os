-- Rückweg zu 0178_lager_start (#919), als Besitzer der Datenbank in einer Transaktion ausführen:
--   psql -1 -f rueckweg/0178_lager_start.sql
-- Danach den Code auf den Stand vor 0178 zurückstellen. Verloren gehen die Enden der Tagesabschnitte und die Angabe, wer erwähnt hat.
ALTER TABLE "erwaehnung" DROP COLUMN "erstellt_von";--> statement-breakpoint
ALTER TABLE "tagesabschnitt" DROP CONSTRAINT "tagesabschnitt_ende_check";--> statement-breakpoint
ALTER TABLE "tagesabschnitt" DROP COLUMN "ende";--> statement-breakpoint
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "id" = (SELECT max("id") FROM "drizzle"."__drizzle_migrations");
