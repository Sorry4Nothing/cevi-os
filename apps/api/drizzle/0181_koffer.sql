-- Outpost-Koffer (#932): Geräteschlüssel je Abteilung (nur der Hash) und die Lagersanität je Lagermitglied; alles additiv mit Vorgaben.
-- Rückweg: drizzle/rueckweg/0181_koffer.sql
CREATE TABLE "koffer_schluessel" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"abteilung_id" uuid NOT NULL,
	"name" text NOT NULL,
	"schluessel_hash" text NOT NULL,
	"erstellt_am" timestamp with time zone DEFAULT now() NOT NULL,
	"ablauf_am" timestamp with time zone NOT NULL,
	"widerrufen_am" timestamp with time zone,
	CONSTRAINT "koffer_schluessel_schluessel_hash_unique" UNIQUE("schluessel_hash"),
	CONSTRAINT "koffer_schluessel_name_check" CHECK (char_length("name") between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "koffer_schluessel" ADD CONSTRAINT "koffer_schluessel_abteilung_id_abteilung_id_fk" FOREIGN KEY ("abteilung_id") REFERENCES "public"."abteilung"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lager_mitglied" ADD COLUMN "sanitaet" boolean DEFAULT false NOT NULL;
