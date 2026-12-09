-- Lager nur noch mit den Rollen Lagerleitung und Leitung (#942): Mitglieder mit «team» oder «lesen» werden «leitung» und dürfen damit mehr als bisher; die Rechte-Einstellungen der entfallenen Rollen gehen verloren.
-- Rückweg: drizzle/rueckweg/0182_lager_zwei_rollen.sql (stellt die alten Rollen der Personen nicht wieder her)
UPDATE "lager_mitglied" SET "rolle" = 'leitung' WHERE "rolle" in ('team', 'lesen');--> statement-breakpoint
DELETE FROM "lager_rolle_recht" WHERE "rolle" in ('team', 'lesen');--> statement-breakpoint
-- Empfänger der Pinnwand: Je Beitrag bleibt eine Zeile «leitung», damit ein eingeschränkter Beitrag eingeschränkt bleibt und nicht an alle geht
DELETE FROM "pinnwand_empfaenger" e WHERE e."rolle" in ('team', 'lesen') AND EXISTS (SELECT 1 FROM "pinnwand_empfaenger" x WHERE x."beitrag_id" = e."beitrag_id" AND (x."rolle" = 'leitung' OR (x."rolle" = 'lesen' AND e."rolle" = 'team')));--> statement-breakpoint
UPDATE "pinnwand_empfaenger" SET "rolle" = 'leitung' WHERE "rolle" in ('team', 'lesen');--> statement-breakpoint
ALTER TABLE "lager_mitglied" DROP CONSTRAINT "lager_mitglied_rolle_check";--> statement-breakpoint
ALTER TABLE "lager_mitglied" ADD CONSTRAINT "lager_mitglied_rolle_check" CHECK ("lager_mitglied"."rolle" in ('lagerleitung', 'leitung'));--> statement-breakpoint
ALTER TABLE "lager_rolle_recht" DROP CONSTRAINT "lager_rolle_recht_rolle_check";--> statement-breakpoint
ALTER TABLE "lager_rolle_recht" ADD CONSTRAINT "lager_rolle_recht_rolle_check" CHECK ("lager_rolle_recht"."rolle" = 'leitung');--> statement-breakpoint
ALTER TABLE "pinnwand_empfaenger" DROP CONSTRAINT "pinnwand_empfaenger_check";--> statement-breakpoint
ALTER TABLE "pinnwand_empfaenger" ADD CONSTRAINT "pinnwand_empfaenger_check" CHECK (((case when "pinnwand_empfaenger"."rolle" is null then 0 else 1 end) + (case when "pinnwand_empfaenger"."person_id" is null then 0 else 1 end) + (case when "pinnwand_empfaenger"."ressort_id" is null then 0 else 1 end) + (case when "pinnwand_empfaenger"."gruppe_id" is null then 0 else 1 end)) = 1 and ("pinnwand_empfaenger"."rolle" is null or "pinnwand_empfaenger"."rolle" = 'leitung'));
