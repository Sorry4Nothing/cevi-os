-- Anmeldebeginn eines Anlasses (#918): vorher ist die Anmeldung noch nicht offen; leer = sofort.
-- Rückweg: drizzle/rueckweg/0179_anlass_anmeldung_ab.sql
ALTER TABLE "anlass" ADD COLUMN "anmeldung_ab" timestamp with time zone;
