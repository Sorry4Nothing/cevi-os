-- Rückweg zu 0180_app_hinweise_laden (#915), als Besitzer der Datenbank in einer Transaktion ausführen:
--   psql -1 -f rueckweg/0180_app_hinweise_laden.sql
-- Danach den Code auf den Stand vor 0180 zurückstellen. Verloren gehen die beiden Schalter, die Bemerkungen der Bestellungen und Ort und Zeit der Übergabearten.
ALTER TABLE "laden_einstellung" DROP COLUMN "uebergabe_details";--> statement-breakpoint
ALTER TABLE "laden_bestellung" DROP COLUMN "bemerkung";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "push_laden_bestellung";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "push_raum_anfrage";--> statement-breakpoint
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "id" = (SELECT max("id") FROM "drizzle"."__drizzle_migrations");
