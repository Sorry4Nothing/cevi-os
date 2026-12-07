-- Schalter für die Pushes «Neue Raumanfrage» und «Bestellung bereit», Bemerkung zur Bestellung und Ort und Zeit je Übergabeart (#915); alles additiv mit Vorgaben.
-- Rückweg: drizzle/rueckweg/0178_app_hinweise_laden.sql
ALTER TABLE "user" ADD COLUMN "push_raum_anfrage" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "push_laden_bestellung" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "laden_bestellung" ADD COLUMN "bemerkung" text;--> statement-breakpoint
ALTER TABLE "laden_bestellung" ADD CONSTRAINT "laden_bestellung_bemerkung_check" CHECK ("laden_bestellung"."bemerkung" is null or char_length("laden_bestellung"."bemerkung") between 1 and 200);--> statement-breakpoint
ALTER TABLE "laden_einstellung" ADD COLUMN "uebergabe_details" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "laden_einstellung" ADD CONSTRAINT "laden_einstellung_details_check" CHECK (jsonb_typeof("laden_einstellung"."uebergabe_details") = 'array' and jsonb_array_length("laden_einstellung"."uebergabe_details") <= 5);
