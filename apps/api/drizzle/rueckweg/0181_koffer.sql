-- Rückweg zu 0181_koffer (#932), als Besitzer der Datenbank in einer Transaktion ausführen:
--   psql -1 -f rueckweg/0181_koffer.sql
-- Danach den Code auf den Stand vor 0181 zurückstellen. Verloren gehen die Geräteschlüssel (jeder Koffer braucht danach einen neuen) und die Angabe der Lagersanität.
DROP TABLE "koffer_schluessel";--> statement-breakpoint
ALTER TABLE "lager_mitglied" DROP COLUMN "sanitaet";--> statement-breakpoint
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "id" = (SELECT max("id") FROM "drizzle"."__drizzle_migrations");
