-- Rückweg zu 0182_lager_zwei_rollen (#942), als Besitzer der Datenbank in einer Transaktion ausführen:
--   psql -1 -f rueckweg/0182_lager_zwei_rollen.sql
-- Danach den Code auf den Stand vor 0182 zurückstellen. Er erlaubt die Rollen «team» und «lesen» wieder, stellt aber nicht wieder her, wer sie hatte: Alle bleiben «leitung», bis jemand sie von Hand umstellt. Auch die Empfänger der Pinnwand bleiben «leitung»; für die beiden Rollen gelten die Standardrechte.
ALTER TABLE "lager_mitglied" DROP CONSTRAINT "lager_mitglied_rolle_check";--> statement-breakpoint
ALTER TABLE "lager_mitglied" ADD CONSTRAINT "lager_mitglied_rolle_check" CHECK ("lager_mitglied"."rolle" in ('lagerleitung', 'leitung', 'team', 'lesen'));--> statement-breakpoint
ALTER TABLE "lager_rolle_recht" DROP CONSTRAINT "lager_rolle_recht_rolle_check";--> statement-breakpoint
ALTER TABLE "lager_rolle_recht" ADD CONSTRAINT "lager_rolle_recht_rolle_check" CHECK ("lager_rolle_recht"."rolle" in ('leitung', 'team', 'lesen'));--> statement-breakpoint
ALTER TABLE "pinnwand_empfaenger" DROP CONSTRAINT "pinnwand_empfaenger_check";--> statement-breakpoint
ALTER TABLE "pinnwand_empfaenger" ADD CONSTRAINT "pinnwand_empfaenger_check" CHECK (((case when "pinnwand_empfaenger"."rolle" is null then 0 else 1 end) + (case when "pinnwand_empfaenger"."person_id" is null then 0 else 1 end) + (case when "pinnwand_empfaenger"."ressort_id" is null then 0 else 1 end) + (case when "pinnwand_empfaenger"."gruppe_id" is null then 0 else 1 end)) = 1 and ("pinnwand_empfaenger"."rolle" is null or "pinnwand_empfaenger"."rolle" in ('leitung', 'team', 'lesen')));--> statement-breakpoint
DELETE FROM "drizzle"."__drizzle_migrations" WHERE "id" = (SELECT max("id") FROM "drizzle"."__drizzle_migrations");
