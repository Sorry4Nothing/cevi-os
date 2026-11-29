-- Formulare der Website ohne eigenen Datenschutzhinweis (#896) und ohne Löschfrist (#897): Die Antworten bleiben, bis jemand mit dem Recht sie löscht.
-- Die Frist je Antwort fällt weg, und aus jedem gespeicherten Baustein «formular» (Entwurf und alle Versionen der Seiten) fallen «datenschutz» und «aufbewahrenTage».
-- Rückweg: drizzle/rueckweg/0177_formular_ohne_frist.sql
DROP INDEX "formular_antwort_loeschen_idx";--> statement-breakpoint
ALTER TABLE "formular_antwort" DROP COLUMN "loeschen_am";--> statement-breakpoint
CREATE OR REPLACE FUNCTION pg_temp.formular_ohne_alte_werte(dok jsonb) RETURNS jsonb LANGUAGE sql AS $$
  SELECT CASE WHEN jsonb_typeof(dok -> 'bausteine') = 'array' THEN jsonb_set(dok, '{bausteine}', (
    SELECT coalesce(jsonb_agg(
      CASE WHEN b ->> 'typ' = 'formular' AND jsonb_typeof(b -> 'daten') = 'object'
      THEN jsonb_set(b, '{daten}', (b -> 'daten') - 'datenschutz' - 'aufbewahrenTage')
      ELSE b END ORDER BY i), '[]'::jsonb)
    FROM jsonb_array_elements(dok -> 'bausteine') WITH ORDINALITY AS e(b, i)))
  ELSE dok END
$$;--> statement-breakpoint
UPDATE "seite" SET "entwurf" = pg_temp.formular_ohne_alte_werte("entwurf") WHERE "entwurf"::text LIKE '%"formular"%';--> statement-breakpoint
UPDATE "seite_version" SET "inhalt" = pg_temp.formular_ohne_alte_werte("inhalt") WHERE "inhalt"::text LIKE '%"formular"%';--> statement-breakpoint
DROP FUNCTION pg_temp.formular_ohne_alte_werte(jsonb);
