-- Rückweg zu 0177_formular_ohne_frist (#896, #897), als Besitzer der Datenbank in einer Transaktion ausführen:
--   psql -1 -f rueckweg/0177_formular_ohne_frist.sql
-- Danach den Code auf den Stand vor 0177 zurückstellen. Verlustbehaftet: Die früheren Datenschutzhinweise und Fristen der Formulare sind weg. Jeder Baustein «formular» bekommt den Hinweis «Es gilt die Datenschutzerklärung.» (der alte Code verlangt einen) und die frühere Vorgabe von 180 Tagen; jede Antwort die Frist 180 Tage nach der Antwort.
-- Achtung: Der alte Code löscht beim nächsten täglichen Lauf alle Antworten, die älter als 180 Tage sind.
CREATE OR REPLACE FUNCTION pg_temp.formular_mit_alten_werten(dok jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT CASE WHEN jsonb_typeof(dok -> 'bausteine') = 'array' THEN jsonb_set(dok, '{bausteine}', (
    SELECT coalesce(jsonb_agg(
      CASE WHEN b ->> 'typ' = 'formular' AND jsonb_typeof(b -> 'daten') = 'object'
      THEN jsonb_set(b, '{daten}', jsonb_build_object('datenschutz', 'Es gilt die Datenschutzerklärung.', 'aufbewahrenTage', 180) || (b -> 'daten'))
      ELSE b END ORDER BY i), '[]'::jsonb)
    FROM jsonb_array_elements(dok -> 'bausteine') WITH ORDINALITY AS e(b, i)))
  ELSE dok END
$$;--> statement-breakpoint
UPDATE "seite" SET "entwurf" = pg_temp.formular_mit_alten_werten("entwurf") WHERE "entwurf"::text LIKE '%"formular"%';--> statement-breakpoint
UPDATE "seite_version" SET "inhalt" = pg_temp.formular_mit_alten_werten("inhalt") WHERE "inhalt"::text LIKE '%"formular"%';--> statement-breakpoint
DROP FUNCTION pg_temp.formular_mit_alten_werten(jsonb);--> statement-breakpoint
ALTER TABLE "formular_antwort" ADD COLUMN "loeschen_am" timestamp with time zone;--> statement-breakpoint
UPDATE "formular_antwort" SET "loeschen_am" = "erstellt_am" + interval '180 days';--> statement-breakpoint
ALTER TABLE "formular_antwort" ALTER COLUMN "loeschen_am" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "formular_antwort_loeschen_idx" ON "formular_antwort" USING btree ("loeschen_am");--> statement-breakpoint
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "id" = (SELECT max("id") FROM "drizzle"."__drizzle_migrations");
