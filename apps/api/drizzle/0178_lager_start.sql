-- Lager-Start und Widgets (#919): Ende eines Tagesabschnitts (freiwillig) und wer erwähnt hat. Bestehende Zeilen bleiben leer.
-- Rückweg: drizzle/rueckweg/0178_lager_start.sql
ALTER TABLE "tagesabschnitt" ADD COLUMN "ende" text;--> statement-breakpoint
ALTER TABLE "tagesabschnitt" ADD CONSTRAINT "tagesabschnitt_ende_check" CHECK ("tagesabschnitt"."ende" is null or "tagesabschnitt"."ende" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');--> statement-breakpoint
ALTER TABLE "erwaehnung" ADD COLUMN "erstellt_von" uuid;--> statement-breakpoint
ALTER TABLE "erwaehnung" ADD CONSTRAINT "erwaehnung_erstellt_von_user_id_fk" FOREIGN KEY ("erstellt_von") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
