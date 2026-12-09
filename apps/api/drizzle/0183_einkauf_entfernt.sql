-- Einkauf im Lager entfällt (#943): Material wird im eCamp geführt. Löscht die Tabellen einkauf_artikel, einkauf_artikelstamm und einkauf_vorschlag samt Inhalt und die gespeicherten Einstellungen der Rechte einkauf.*. Die Packliste ist nicht betroffen. Einträge von einkauf_artikel im Änderungsfeed tragen keinen Inhalt, kommen ohne angemeldete Tabelle nie in eine Antwort und laufen nach 30 Tagen aus.
-- Rückweg (Migrationen laufen nur vorwärts): drizzle/rueckweg/0183_einkauf_entfernt.sql legt nur leere Tabellen an; die gelöschten Daten kommen nur aus einer Sicherung zurück.
DELETE FROM "lager_rolle_recht" WHERE "recht" IN ('einkauf.lesen', 'einkauf.bearbeiten');--> statement-breakpoint
DROP TABLE "einkauf_vorschlag";--> statement-breakpoint
DROP TABLE "einkauf_artikelstamm";--> statement-breakpoint
DROP TABLE "einkauf_artikel";
