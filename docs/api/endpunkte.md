# Endpunkte und Zugriff

Erzeugt aus den Rechte-Matrizen (`apps/api/test/rechte-matrix.test.ts`, `apps/api/test/lager/matrix/*.ts`, `apps/api/test/termine/matrix/*.ts`) und `docs/api/openapi.yaml`; nicht von Hand ändern. Neu erzeugen: siehe [postman.md](postman.md).

Je Route steht, welche Persona welchen Status bekommt. 2xx heisst erlaubt, 401 nicht angemeldet, 403 angemeldet ohne Recht, 404 das Objekt gehört einer anderen Stufe oder Abteilung und ist unsichtbar. Die Personas beschreibt `apps/api/test/hilfen/personas.ts`. Die Personas `admin`, `adminOhneZweitenFaktor` und `demoAdmin` sind Konten der Abteilungsleitung; die Schlüssel behalten ihren alten Namen, damit die Matrizen unverändert bleiben (es gibt keine Rolle «Admin» mehr).

Die Abschnitte «Lager» gelten für ein aktives Lager der Testabteilung. Die Rolle im Lager steht in der Spalte (abteilungsleitung ohne Zeile in `lager_mitglied`, lagerleitung, leitung; ohneMitgliedschaft ist ein Konto der Abteilung ohne Rolle, fremdeAbteilung die Lagerleitung einer anderen Abteilung), die Zuordnung zu den Personas steht in `apps/api/test/lager/matrix.ts`. Antwortet ein abgeschlossenes Lager anders (Schreiben: 409), steht das in einer zweiten Zeile. Die Abschnitte «Termine» nennen die Personas der Termine (`apps/api/test/termine/matrix.ts`). Die Anmeldung der Personas in der Matrix läuft wie im Browser (mit Code, wo ein zweiter Faktor besteht). Die App meldet sich mit `Origin: cevi-os://` an und bekommt auch bei einem Konto mit zweitem Faktor eine Sitzung ohne Code (#721): Sie darf alles ausser `/api/v1/admin/*` und Rechten mit «erweitert» (403 `ZWEITER_FAKTOR_SITZUNG`); die Tests dazu stehen in `apps/api/test/app-ohne-zweiten-faktor.test.ts`.

## Seiten und Gesundheit

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /health` | Gesundheitsprüfung | **200** alle |
| `GET /datenschutz` | Alte Adresse der Datenschutzerklärung, leitet weiter | **308** alle |
| `GET /konto-loeschen` | Hinweis zum Löschen des Kontos als HTML-Seite | **200** alle |
| `GET /support` | Support-Seite als HTML-Seite | **200** alle |
| `GET /favicon.ico` | Favicon der Abteilung | **200** alle |
| `GET /apple-touch-icon.png` | Symbol der Abteilung für den Startbildschirm | **200** alle |
| `GET /admin` | Verwaltung im Browser als HTML-Seite | **200** alle |
| `GET /admin/admin.css` | Stilvorlage der Verwaltung | **200** alle |
| `GET /admin/admin.js` | Hauptskript der Verwaltung (Anmeldung und Navigation) | **200** alle |
| `GET /admin/archivo-latin.woff2` | Schrift der Website für die Vorschau im Editor | **200** alle |
| `GET /admin/api.js` | Skript der Verwaltung – Aufrufe gegen die API | **200** alle |
| `GET /admin/dom.js` | Skript der Verwaltung – Bausteine der Oberfläche | **200** alle |
| `GET /admin/favicon.svg` | Cevi-Zeichen der Plattform | **200** alle |
| `GET /admin/hintergrund.svg` | Logo als Hintergrund der Verwaltung | **200** alle |
| `GET /admin/kinder.js` | Skript der Verwaltung – Bereich Kinder | **200** alle |
| `GET /admin/website-fotos.js` | Skript der Verwaltung – Bereich Website, Fotos | **200** alle |
| `GET /admin/website-fotos-alben.js` | Skript der Verwaltung – Bereich Website, Fotos, Albumliste | **200** alle |
| `GET /admin/website-fotos-logik.js` | Skript der Verwaltung – Bereich Website, Fotos, Logik der Albumliste | **200** alle |
| `GET /admin/website-fotos.css` | Stilvorlage der Verwaltung – Bereich Website, Fotos | **200** alle |
| `GET /admin/kinder-konto.js` | Skript der Verwaltung – Konto eines Kindes | **200** alle |
| `GET /admin/mitteilungen.js` | Skript der Verwaltung – Bereich Mitteilungen | **200** alle |
| `GET /admin/personen.js` | Skript der Verwaltung – Bereich Personen | **200** alle |
| `GET /admin/stufen.js` | Skript der Verwaltung – Bereich Stufen | **200** alle |
| `GET /admin/system.js` | Skript der Verwaltung – Bereich System | **200** alle |
| `GET /admin/plattform.js` | Skript der Verwaltung – Bereich Plattform | **200** alle |
| `GET /admin/tags.js` | Skript der Verwaltung – Bereich Tags | **200** alle |
| `GET /admin/uebersicht.js` | Skript der Verwaltung – Bereich Übersicht | **200** alle |
| `GET /admin/uebersicht-kacheln.js` | Skript der Verwaltung – Aufgaben, Kennzahlen und Zustand der Übersicht | **200** alle |
| `GET /admin/uebersicht-diagramme.js` | Skript der Verwaltung – Diagramme der Übersicht | **200** alle |
| `GET /admin/uebersicht-verlauf.js` | Skript der Verwaltung – Hauptdiagramm der Übersicht | **200** alle |
| `GET /admin/uebersicht-kommend.js` | Skript der Verwaltung – Kommendes, Aktivität und Teilnahme der Übersicht | **200** alle |
| `GET /admin/uebersicht.css` | Stilvorlage der Verwaltung – Bereich Übersicht | **200** alle |
| `GET /admin/hinweisband.js` | Skript der Verwaltung – Hinweisband bei Wartung und Informationssperre | **200** alle |
| `GET /admin/system.css` | Stilvorlage der Verwaltung – System, Plattform, Erinnerungen, Mitteilungen | **200** alle |
| `GET /admin/konto.js` | Skript der Verwaltung – Seite Mein Konto | **200** alle |
| `GET /admin/konto.css` | Stilvorlage der Verwaltung – Seite Mein Konto | **200** alle |
| `GET /admin/qr.js` | Skript der Verwaltung – QR-Code zeichnen | **200** alle |
| `GET /admin/zweiter-faktor-einrichten.js` | Skript der Verwaltung – Zweiten Faktor einrichten | **200** alle |
| `GET /admin/zweiter-faktor.css` | Stilvorlage der Verwaltung – Zweiten Faktor einrichten | **200** alle |
| `GET /admin/sicht.js` | Skript der Verwaltung – Wer die Person ist | **200** alle |
| `GET /admin/zuschneiden.js` | Skript der Verwaltung – Bild zuschneiden | **200** alle |
| `GET /admin/zuschneiden.css` | Stilvorlage der Verwaltung – Bild zuschneiden | **200** alle |
| `GET /admin/zeitregeln.js` | Skript der Verwaltung – Bereich Erinnerungen | **200** alle |
| `GET /admin/cevi-db.js` | Skript der Verwaltung – Cevi-Datenbank | **200** alle |
| `GET /admin/koffer.js` | Skript der Verwaltung – Outpost-Koffer | **200** alle |
| `GET /admin/laedeli.js` | Skript der Verwaltung – Bereich Lädeli | **200** alle |
| `GET /admin/mitglieder.js` | Skript der Verwaltung – Mitglieder-Darstellung | **200** alle |
| `GET /admin/laedeli.css` | Stilvorlage der Verwaltung – Bereich Lädeli | **200** alle |
| `GET /admin/csv.js` | Skript der Verwaltung – CSV-Leser | **200** alle |
| `GET /admin/anwesenheit.js` | Skript der Verwaltung – Bereich Anwesenheit | **200** alle |
| `GET /admin/anwesenheit.css` | Stilvorlage der Verwaltung – Bereich Anwesenheit | **200** alle |
| `GET /admin/liste-hilfen.js` | Skript der Verwaltung – Hilfen für Listen | **200** alle |
| `GET /admin/personen-blatt.js` | Skript der Verwaltung – Seitenblatt einer Person | **200** alle |
| `GET /admin/personen-wahl.js` | Skript der Verwaltung – Personen und Kinder zuordnen, Datei wählen | **200** alle |
| `GET /admin/telefon.js` | Skript der Verwaltung – Telefonnummer schreiben | **200** alle |
| `GET /admin/rollenname.js` | Skript der Verwaltung – Rollenname nach Geschlecht | **200** alle |
| `GET /admin/sicht-rollen.js` | Skript der Verwaltung – Rollen in der Sichtbarkeit «Bestimmte Gruppen» | **200** alle |
| `GET /admin/tags-anlass.js` | Skript der Verwaltung – Gruppen zu einem Anlass | **200** alle |
| `GET /admin/tags-raeume.js` | Skript der Verwaltung – Räume eines Teams in der Gruppenansicht | **200** alle |
| `GET /admin/tags-detail.js` | Skript der Verwaltung – Gruppe und ihre Dialoge | **200** alle |
| `GET /admin/personen.css` | Stilvorlage der Verwaltung – Personen, Gruppen und Tags | **200** alle |
| `GET /admin/import.js` | Skript der Verwaltung – Bereich Import | **200** alle |
| `GET /admin/website-baum.js` | Skript der Verwaltung – Bereich Website, Seitenbaum | **200** alle |
| `GET /admin/website-baumansicht.js` | Skript der Verwaltung – Bereich Website, Seitenbaum als Baumansicht | **200** alle |
| `GET /admin/website-skizzen.js` | Skript der Verwaltung – Bereich Website, Skizzen der Seitenvorlagen | **200** alle |
| `GET /admin/website-unteransicht.js` | Skript der Verwaltung – Bereich Website, Unteransicht im Panel | **200** alle |
| `GET /admin/website-bausteine.js` | Skript der Verwaltung – Bereich Website, Bausteine hinzufügen und bearbeiten | **200** alle |
| `GET /admin/website-dialoge.js` | Skript der Verwaltung – Bereich Website, Fenster und Hinweise | **200** alle |
| `GET /admin/website-felder.js` | Skript der Verwaltung – Bereich Website, Felder und Typen der Bausteine | **200** alle |
| `GET /admin/website-felder-handlung.js` | Skript der Verwaltung – Bereich Website, Felder der Bausteine «Einstieg und Handlung» | **200** alle |
| `GET /admin/website-felder-medien.js` | Skript der Verwaltung – Bereich Website, Felder der Bilder und Medien | **200** alle |
| `GET /admin/website-felder-text.js` | Skript der Verwaltung – Bereich Website, Felder der Bausteine Text und Gestaltung | **200** alle |
| `GET /admin/website-felder-dynamisch.js` | Skript der Verwaltung – Bereich Website, Felder der Bausteine aus Cevi OS | **200** alle |
| `GET /admin/website-personenwahl.js` | Skript der Verwaltung – Bereich Website, Personenwahl mit Foto und Leitungsteam | **200** alle |
| `GET /admin/melden.js` | Skript der Verwaltung – Rückmeldungen als Toast (für Dateien ohne ctx) | **200** alle |
| `GET /admin/website-sichtbarkeit.js` | Skript der Verwaltung – Bereich Website, Sichtbarkeit | **200** alle |
| `GET /admin/website-symbole.js` | Skript der Verwaltung – Bereich Website, Symbole | **200** alle |
| `GET /admin/website-veroeffentlichen.js` | Skript der Verwaltung – Bereich Website, Veröffentlichen und Versionen | **200** alle |
| `GET /admin/website.css` | Stilvorlage der Verwaltung – Bereich Website (gemeinsame Bausteine) | **200** alle |
| `GET /admin/website-seiten.js` | Skript der Verwaltung – Bereich Website, Seiten | **200** alle |
| `GET /admin/website-seiten.css` | Stilvorlage der Verwaltung – Bereich Website, Seiten | **200** alle |
| `GET /admin/website-editor.js` | Skript der Verwaltung – Bereich Website, Editor | **200** alle |
| `GET /admin/website-editor.css` | Stilvorlage der Verwaltung – Bereich Website, Editor | **200** alle |
| `GET /admin/website-richtext.js` | Skript der Verwaltung – Bereich Website, Rich Text | **200** alle |
| `GET /admin/website-vorschau.css` | Stilvorlage der Website für die Vorschau in der Verwaltung | **200** alle |
| `GET /admin/website-vorschau.js` | Skript der Verwaltung – Bereich Website, Vorschau einzelner Bausteine | **200** alle |
| `GET /admin/website-medien.js` | Skript der Verwaltung – Bereich Website, Medien | **200** alle |
| `GET /admin/website-medien.css` | Stilvorlage der Verwaltung – Bereich Website, Medien | **200** alle |
| `GET /admin/website-stufenfakten.js` | Skript der Verwaltung – Bereich Website, Samstagsangaben der Stufen | **200** alle |
| `GET /admin/website-stufenfakten.css` | Stilvorlage der Verwaltung – Bereich Website, Samstagsangaben der Stufen | **200** alle |
| `GET /admin/website-orte.js` | Skript der Verwaltung – Bereich Website, Orte der Samstagsangaben | **200** alle |
| `GET /admin/website-orte.css` | Stilvorlage der Verwaltung – Bereich Website, Orte der Samstagsangaben | **200** alle |
| `GET /admin/orte-logik.js` | Skript der Verwaltung – Orte der Samstagsangaben, reine Logik | **200** alle |
| `GET /admin/ort-suche.js` | Skript der Verwaltung – Adresssuche der Orte (Kombinationsfeld) | **200** alle |
| `GET /admin/bildwahl.js` | Skript der Verwaltung – Bildwahl im Fluss | **200** alle |
| `GET /admin/bildwahl.css` | Stilvorlage der Verwaltung – Bildwahl im Fluss | **200** alle |
| `GET /admin/website-einstellungen.css` | Stilvorlage der Verwaltung – Bereich Website, Einstellungen | **200** alle |
| `GET /admin/website-einstellungen.js` | Skript der Verwaltung – Bereich Website, Einstellungen | **200** alle |
| `GET /admin/geruest.css` | Stilvorlage der Verwaltung – Gerüst (Kopf, Leisten, Zustände) | **200** alle |
| `GET /admin/komponenten.css` | Stilvorlage der Verwaltung – Bausteine (Skeleton, Schalter, Pillen) | **200** alle |
| `GET /admin/fluss.css` | Stilvorlage der Verwaltung – Seiten im Fluss statt Dialoge | **200** alle |
| `GET /admin/fluss.js` | Skript der Verwaltung – Seiten im Fluss, Verlauf und Rückfrage bei ungespeicherten Eingaben | **200** alle |
| `GET /admin/verlauf.js` | Skript der Verwaltung – Verlauf, Zurück und Scrollposition | **200** alle |
| `GET /admin/toast.css` | Stilvorlage der Verwaltung – Toasts mit Rückgängig | **200** alle |
| `GET /admin/tipp.css` | Stilvorlage der Verwaltung – eigener Hinweis statt Tooltip des Browsers | **200** alle |
| `GET /admin/tipp.js` | Skript der Verwaltung – eigener Hinweis statt Tooltip des Browsers | **200** alle |
| `GET /admin/ungespeichert.js` | Skript der Verwaltung – Wächter für ungespeicherte Änderungen (Menü, Link, Zurück, Tab schliessen) | **200** alle |
| `GET /admin/rueckgaengig.js` | Skript der Verwaltung – Aktionen mit Rückgängig und zweistufige Knöpfe | **200** alle |
| `GET /admin/tokens.css` | Tokens und Schrift – gemeinsam mit der Website (Farben, Radien, Bewegung, Scrollleisten) | **200** alle |
| `GET /admin/theme.js` | Skript der Verwaltung – Umschalter Hell und Dunkel (dieselbe Datei wie die Website) | **200** alle |
| `GET /admin/werkzeuge.css` | Stilvorlage der Verwaltung – Querschnitt-Komponenten (Sortierliste, Filterleiste, Datum, geteilter Knopf) | **200** alle |
| `GET /admin/sortieren.js` | Skript der Verwaltung – Sortierliste | **200** alle |
| `GET /admin/schrittfolge.js` | Skript der Verwaltung – Schrittfolge | **200** alle |
| `GET /admin/filterleiste.js` | Skript der Verwaltung – Filterleiste | **200** alle |
| `GET /admin/datumsfeld.js` | Skript der Verwaltung – Felder für Datum, Zeit und Zahl | **200** alle |
| `GET /admin/aktionen.js` | Skript der Verwaltung – geteilter Knopf und Bestätigung am Ort | **200** alle |
| `GET /admin/befehlspalette.js` | Skript der Verwaltung – Befehlspalette | **200** alle |
| `GET /admin/formularraster.js` | Skript der Verwaltung – Formularraster | **200** alle |
| `GET /admin/auswahl.js` | Skript der Verwaltung – eigenes Auswahlfeld (dieselbe Datei wie die Website) | **200** alle |
| `GET /admin/auswahl.css` | Stilvorlage der Verwaltung – eigenes Auswahlfeld (dieselbe Datei wie die Website) | **200** alle |
| `GET /admin/navigation.js` | Skript der Verwaltung – Navigation (Bereiche und Unterseiten) | **200** alle |
| `GET /admin/rahmen.js` | Skript der Verwaltung – Rahmen (Kopf, Leisten, Rückmeldungen) | **200** alle |
| `GET /admin/lader.js` | Skript der Verwaltung – Laden mit Skeleton | **200** alle |
| `GET /admin/zustaende.js` | Skript der Verwaltung – Zustandsseiten | **200** alle |
| `GET /admin/platzhalter.js` | Skript der Verwaltung – Seite im Aufbau | **200** alle |
| `GET /admin/komponenten.js` | Skript der Verwaltung – Komponenten (Skeleton-Galerie und Zustandstafel) | **200** alle |
| `GET /admin/termine.css` | Stilvorlage der Verwaltung – Bereich Termine (Rahmen und Reiter) | **200** alle |
| `GET /admin/termine-warnliste.js` | Skript der Verwaltung – Bereich Termine, Reiter Warnliste | **200** alle |
| `GET /admin/termine-warnliste.css` | Stilvorlage der Verwaltung – Bereich Termine, Reiter Warnliste | **200** alle |
| `GET /admin/termine-kategorien.js` | Skript der Verwaltung – Bereich Termine, Reiter Kategorien | **200** alle |
| `GET /admin/termine-kategorien.css` | Stilvorlage der Verwaltung – Bereich Termine, Reiter Kategorien | **200** alle |
| `GET /admin/termine-vorschlaege.js` | Skript der Verwaltung – Bereich Termine, Reiter Vorschläge | **200** alle |
| `GET /admin/termine-vorschlaege.css` | Stilvorlage der Verwaltung – Bereich Termine, Reiter Vorschläge | **200** alle |
| `GET /admin/termine-anlaesse.js` | Skript der Verwaltung – Bereich Termine, Reiter Anlässe | **200** alle |
| `GET /admin/termine-anlaesse.css` | Stilvorlage der Verwaltung – Bereich Termine, Reiter Anlässe | **200** alle |
| `GET /admin/termine-raeume.js` | Skript der Verwaltung – Bereich Termine, Reiter Räume | **200** alle |
| `GET /admin/termine-raeume.css` | Stilvorlage der Verwaltung – Bereich Termine, Reiter Räume | **200** alle |
| `GET /admin/termine-belegung.js` | Skript der Verwaltung – Bereich Räume, Belegungsplan | **200** alle |
| `GET /admin/termine-belegung.css` | Stilvorlage der Verwaltung – Bereich Räume, Belegungsplan | **200** alle |
| `GET /admin/belegung-layout.js` | Skript der Verwaltung – Rechnen für den Belegungsplan | **200** alle |
| `GET /admin/kalenderhilfen.js` | Skript der Verwaltung – Gemeinsame Bausteine der Bereiche Termine, Räume und Anlässe | **200** alle |
| `GET /admin/termine-kalender.js` | Skript der Verwaltung – Bereich Termine, Unterseite Kalender | **200** alle |
| `GET /admin/termine-monat.js` | Skript der Verwaltung – Bereich Termine, Monatsansicht des Kalenders | **200** alle |
| `GET /admin/termine-tags.js` | Skript der Verwaltung – Bereich Termine, Tags eines Termins ändern | **200** alle |
| `GET /admin/termine-outlook.js` | Skript der Verwaltung – Bereich Termine, Unterseite Outlook | **200** alle |
| `GET /admin/termine-anfragen.js` | Skript der Verwaltung – Bereich Räume, Unterseite Anfragen | **200** alle |
| `GET /admin/termine-anmeldungen.js` | Skript der Verwaltung – alte Adresse der Anmeldungen, leitet auf den Anlass um | **200** alle |
| `GET /admin/anlass-anmeldungen.js` | Skript der Verwaltung – Bereich Anlässe, Reiter Anmeldungen eines Anlasses | **200** alle |
| `GET /admin/anlass-felder.js` | Skript der Verwaltung – Bereich Anlässe, Reiter Zusatzfelder eines Anlasses | **200** alle |
| `GET /admin/anlass-gemeinsam.js` | Skript der Verwaltung – Bereich Anlässe, gemeinsame Teile | **200** alle |
| `GET /admin/lager.js` | Skript der Verwaltung – Bereich Lager, Liste und Detail | **200** alle |
| `GET /admin/lager.css` | Stilvorlage der Verwaltung – Bereich Lager | **200** alle |
| `GET /admin/lager-gemeinsam.js` | Skript der Verwaltung – Bereich Lager, gemeinsame Bausteine | **200** alle |
| `GET /admin/lager-anlegen.js` | Skript der Verwaltung – Bereich Lager, Lager anlegen | **200** alle |
| `GET /admin/lager-mitglieder.js` | Skript der Verwaltung – Bereich Lager, Mitglieder und Rechte | **200** alle |
| `GET /admin/lager-ausdrucke.js` | Skript der Verwaltung – Bereich Lager, Ausdrucke | **200** alle |
| `GET /admin/lager-vorlagen.js` | Skript der Verwaltung – Bereich Lager, Vorlagen | **200** alle |
| `GET /admin/lager-personenwahl.js` | Skript der Verwaltung – Bereich Lager, Personen für ein Lager wählen | **200** alle |
| `GET /admin/lager-rechte.js` | Skript der Verwaltung – Bereich Lager, Rechte der Rollen | **200** alle |
| `GET /admin/lager-detail.js` | Skript der Verwaltung – Bereich Lager, Detailansicht | **200** alle |
| `GET /admin/lager-ereignisse.js` | Skript der Verwaltung – Bereich Lager, Ereignisse | **200** alle |
| `GET /admin/lager-konflikt.js` | Skript der Verwaltung – Bereich Lager, Konflikte | **200** alle |
| `GET /admin/lager-m-benachrichtigungen.js` | Skript der Verwaltung – Bereich Lager, Modul Benachrichtigungen | **200** alle |
| `GET /admin/lager-m-check.js` | Skript der Verwaltung – Bereich Lager, Modul Check | **200** alle |
| `GET /admin/lager-m-heute.js` | Skript der Verwaltung – Bereich Lager, Modul Heute | **200** alle |
| `GET /admin/lager-m-ressorts.js` | Skript der Verwaltung – Bereich Lager, Modul Ressorts | **200** alle |
| `GET /admin/lager-m-suche.js` | Skript der Verwaltung – Bereich Lager, Modul Suche | **200** alle |
| `GET /admin/lager-m-woche.js` | Skript der Verwaltung – Bereich Lager, Modul Woche | **200** alle |
| `GET /admin/lager-module.js` | Skript der Verwaltung – Bereich Lager, Register der Module | **200** alle |
| `GET /admin/lager-rahmen.css` | Stilvorlage der Verwaltung – Bereich Lager, Arbeitsbereich | **200** alle |
| `GET /admin/lager-rahmen.js` | Skript der Verwaltung – Bereich Lager, Rahmen des Arbeitsbereichs | **200** alle |
| `GET /admin/lager-start-teile.js` | Skript der Verwaltung – Bereich Lager, Teile der Startseite | **200** alle |
| `GET /admin/lager-anim.css` | Stilvorlage der Verwaltung – Bereich Lager, Animationen | **200** alle |
| `GET /admin/lager-anim.js` | Skript der Verwaltung – Bereich Lager, Animationen | **200** alle |
| `GET /admin/lager-einteilung-laden.js` | Skript der Verwaltung – Bereich Lager, Einteilung laden | **200** alle |
| `GET /admin/lager-bewegung.js` | Skript der Verwaltung – Bereich Lager, Bewegung | **200** alle |
| `GET /admin/lager-skeleton.js` | Skript der Verwaltung – Bereich Lager, Ladezustände | **200** alle |
| `GET /admin/lager-status.js` | Skript der Verwaltung – Bereich Lager, Status | **200** alle |
| `GET /admin/lager-aufgaben-detail.js` | Skript der Verwaltung – Bereich Lager, aufgaben detail | **200** alle |
| `GET /admin/lager-aufgaben-gemeinsam.js` | Skript der Verwaltung – Bereich Lager, aufgaben gemeinsam | **200** alle |
| `GET /admin/lager-aufgaben-logik.js` | Skript der Verwaltung – Bereich Lager, aufgaben logik | **200** alle |
| `GET /admin/lager-aufgaben-neu.js` | Skript der Verwaltung – Bereich Lager, aufgaben neu | **200** alle |
| `GET /admin/lager-aufgaben.css` | Stilvorlage der Verwaltung – Bereich Lager, aufgaben | **200** alle |
| `GET /admin/lager-m-aufgaben.js` | Skript der Verwaltung – Bereich Lager, m aufgaben | **200** alle |
| `GET /admin/lager-m-todos.js` | Skript der Verwaltung – Bereich Lager, m todos | **200** alle |
| `GET /admin/lager-m-zeitplan.js` | Skript der Verwaltung – Bereich Lager, m zeitplan | **200** alle |
| `GET /admin/lager-m-abzaehlen.js` | Skript der Verwaltung – Bereich Lager, m abzaehlen | **200** alle |
| `GET /admin/lager-m-adressbuch.js` | Skript der Verwaltung – Bereich Lager, m adressbuch | **200** alle |
| `GET /admin/lager-m-anwesenheit.js` | Skript der Verwaltung – Bereich Lager, m anwesenheit | **200** alle |
| `GET /admin/lager-m-diensttausch.js` | Skript der Verwaltung – Bereich Lager, m diensttausch | **200** alle |
| `GET /admin/lager-m-fahrten.js` | Skript der Verwaltung – Bereich Lager, m fahrten | **200** alle |
| `GET /admin/lager-m-gruppen.js` | Skript der Verwaltung – Bereich Lager, m gruppen | **200** alle |
| `GET /admin/lager-m-schichtplan.js` | Skript der Verwaltung – Bereich Lager, m schichtplan | **200** alle |
| `GET /admin/lager-m-teilnehmer.js` | Skript der Verwaltung – Bereich Lager, m teilnehmer | **200** alle |
| `GET /admin/lager-m-zimmer.js` | Skript der Verwaltung – Bereich Lager, m zimmer | **200** alle |
| `GET /admin/lager-menschen-logik.js` | Skript der Verwaltung – Bereich Lager, menschen logik | **200** alle |
| `GET /admin/lager-menschen.css` | Stilvorlage der Verwaltung – Bereich Lager, menschen | **200** alle |
| `GET /admin/lager-menschen.js` | Skript der Verwaltung – Bereich Lager, menschen | **200** alle |
| `GET /admin/lager-ziehen.js` | Skript der Verwaltung – Bereich Lager, ziehen | **200** alle |
| `GET /admin/raeume-meine.js` | Skript der Verwaltung – Bereich Räume, Meine Anfragen | **200** alle |
| `GET /admin/lager-m-dokumente.js` | Skript der Verwaltung – Bereich Lager, m dokumente | **200** alle |
| `GET /admin/lager-m-eingang.js` | Skript der Verwaltung – Bereich Lager, m eingang | **200** alle |
| `GET /admin/lager-m-erwaehnungen.js` | Skript der Verwaltung – Bereich Lager, m erwaehnungen | **200** alle |
| `GET /admin/lager-m-hoecks.js` | Skript der Verwaltung – Bereich Lager, m hoecks | **200** alle |
| `GET /admin/lager-m-pinnwand.js` | Skript der Verwaltung – Bereich Lager, m pinnwand | **200** alle |
| `GET /admin/lager-m-protokolle.js` | Skript der Verwaltung – Bereich Lager, m protokolle | **200** alle |
| `GET /admin/lager-sitzungen.css` | Stilvorlage der Verwaltung – Bereich Lager, sitzungen | **200** alle |
| `GET /admin/lager-sm-gemeinsam.js` | Skript der Verwaltung – Bereich Lager, sm gemeinsam | **200** alle |
| `GET /admin/lager-sm-traktanden.js` | Skript der Verwaltung – Bereich Lager, sm traktanden | **200** alle |
| `GET /admin/lager-m-einkauf.js` | Skript der Verwaltung – Bereich Lager, m einkauf | **200** alle |
| `GET /admin/lager-m-hilfen.js` | Skript der Verwaltung – Bereich Lager, m hilfen | **200** alle |
| `GET /admin/lager-m-infos.js` | Skript der Verwaltung – Bereich Lager, m infos | **200** alle |
| `GET /admin/lager-m-notfall.js` | Skript der Verwaltung – Bereich Lager, m notfall | **200** alle |
| `GET /admin/lager-m-packliste.js` | Skript der Verwaltung – Bereich Lager, m packliste | **200** alle |
| `GET /admin/lager-m-tagesseiten.js` | Skript der Verwaltung – Bereich Lager, m tagesseiten | **200** alle |
| `GET /admin/lager-m-wetter.js` | Skript der Verwaltung – Bereich Lager, m wetter | **200** alle |
| `GET /admin/lager-material.css` | Stilvorlage der Verwaltung – Bereich Lager, material | **200** alle |
| `GET /admin/rechte.js` | Skript der Verwaltung – Rollen und Rechte | **200** alle |
| `GET /admin/rechte.css` | Stilvorlage der Verwaltung – Rollen und Rechte | **200** alle |
| `GET /admin/rechte-rollen.js` | Skript der Verwaltung – Rollen und Rechte, Reiter Rollen | **200** alle |
| `GET /admin/rechte-gruppen.js` | Skript der Verwaltung – Rollen und Rechte, Reiter Gruppen | **200** alle |
| `GET /admin/rechte-uebersicht.js` | Skript der Verwaltung – Rollen und Rechte, Reiter «Was darf wer» | **200** alle |
| `GET /admin/rechte-gemeinsam.js` | Skript der Verwaltung – Rollen und Rechte, gemeinsame Bausteine | **200** alle |
| `GET /admin/rechte-api.js` | Skript der Verwaltung – Rollen und Rechte, Aufrufe der Matrix-API | **200** alle |
| `GET /admin/rechte-matrix.js` | Skript der Verwaltung – Rollen und Rechte, Rechte-Matrix | **200** alle |
| `GET /admin/rechte-modell.js` | Skript der Verwaltung – Rollen und Rechte, Logik | **200** alle |
| `GET /admin/rechte-rolle.js` | Skript der Verwaltung – Rollen und Rechte, Rollen anlegen und Personen zuordnen | **200** alle |
| `GET /admin/rechte-anlass.js` | Skript der Verwaltung – Rollen und Rechte, OK am Anlass anlegen | **200** alle |
| `GET /admin/protokoll.js` | Skript der Verwaltung – Protokoll | **200** alle |
| `GET /admin/protokoll-liste.js` | Skript der Verwaltung – Protokoll, Zeitleiste und Detail | **200** alle |
| `GET /admin/protokoll-text.js` | Skript der Verwaltung – Protokoll, Texte und Zeiten | **200** alle |
| `GET /admin/protokoll.css` | Stilvorlage der Verwaltung – Protokoll | **200** alle |
| `GET /.well-known/apple-app-site-association` | Apple App Site Association (noch leer) | **200** alle |
| `GET /.well-known/assetlinks.json` | Android Digital Asset Links (noch leer) | **200** alle |
| `GET /admin/website-felder-formular.js` | Skript der Verwaltung – Bereich Website, Felder des Bausteins «Formular» | **200** alle |
| `GET /admin/website-formulare.js` | Skript der Verwaltung – Bereich Website, Formulare | **200** alle |
| `GET /admin/website-formulare.css` | Stilvorlage der Verwaltung – Bereich Website, Formulare | **200** alle |

## Anmeldung (better-auth)

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `POST /api/auth/sign-in/username` | Mit Benutzername und Passwort anmelden | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin |
| `POST /api/auth/sign-out` | Abmelden (aktuelle Sitzung beenden) | **200** alle |
| `GET /api/auth/get-session` | Aktuelle Sitzung und Person lesen | **200** alle |
| `POST /api/auth/change-password` | Eigenes Passwort ändern | **400** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin |
| `POST /api/auth/revoke-sessions` | Überall abmelden (alle Sitzungen beenden) | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin |
| `POST /api/auth/two-factor/verify-totp` | TOTP-Code prüfen (Anmeldung oder Einrichtung) | **400** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, mussPasswortAendern, demoEltern<br>**401** admin, elternB, deaktiviert, ohneLogin, demoAdmin |
| `POST /api/auth/two-factor/verify-backup-code` | Ersatzcode prüfen (Anmeldung ohne Authenticator) | **400** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, mussPasswortAendern, demoEltern<br>**401** admin, elternB, deaktiviert, ohneLogin, demoAdmin |
| `POST /api/auth/two-factor/enable` | Zweiten Faktor (TOTP) einrichten | **400** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern<br>**404** deaktiviert, ohneLogin |

## App: app

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `POST /api/v1/app/nachweis/challenge` | Herausforderung für den Nachweis der App holen | **404** alle |
| `POST /api/v1/app/nachweis` | Nachweis der App prüfen | **404** alle |

## App: koffer

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/koffer/personen` | Konten für den Outpost-Koffer | **401** alle |
| `GET /api/v1/koffer/lager` | Lager für den Outpost-Koffer | **401** alle |
| `GET /api/v1/koffer/lager/:id/mitglieder` | Mitglieder eines Lagers für den Outpost-Koffer | **401** alle |

## App: ich

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/ich` | Eigenes Profil mit Rollen, Stufen und Kindern lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin |
| `POST /api/v1/ich/datenschutz` | Kenntnisnahme der Datenschutzerklärung festhalten | **204** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `PATCH /api/v1/ich` | Eigene Push-Schalter und Telefonnummer ändern | **204** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `PUT /api/v1/ich/bild` | Eigenes Profilbild hochladen | **204** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `DELETE /api/v1/ich/bild` | Eigenes Profilbild löschen | **204** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |

## App: programme

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/programme` | Programme eines Zeitfensters auflisten | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `GET /api/v1/programme/:id` | Ein Programm mit Teilnahmen der eigenen Kinder lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** leitendeB, elternB, demoAdmin, demoEltern |
| `GET /api/v1/programme/:id/kontakte` | Kontaktpersonen eines Programms lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** leitendeB, elternB, demoAdmin, demoEltern |
| `PUT /api/v1/programme/:id/teilnahmen/:kindId` | Teilnahme eines Kindes melden oder ändern | **204** admin, adminOhneZweitenFaktor, slA, leitendeA, leitendeAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** slB, mussPasswortAendern<br>**404** leitendeB, elternB, demoAdmin, demoEltern |
| `GET /api/v1/programme/:id/teilnahmen` | Übersicht der Teilnahmen eines Programms lesen | **200** admin, adminOhneZweitenFaktor, slA, leitendeA, leitendeAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** slB, mussPasswortAendern<br>**404** leitendeB, elternB, demoAdmin, demoEltern |
| `PUT /api/v1/programme/:id/leitung` | Eigene Anmeldung als Leitung melden oder ändern | **204** slA, leitendeA, leitendeAElternB<br>**401** deaktiviert, ohneLogin<br>**403** admin, adminOhneZweitenFaktor, slB, elternA, mussPasswortAendern<br>**404** leitendeB, elternB, demoAdmin, demoEltern |

## Verwaltung

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/admin/system` | Zustand der API und Bestand der Abteilung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/system/requests` | Zahlen zu den Anfragen an die API | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/system/syncs` | Stand des Kalender-Abgleichs | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/uebersicht` | Übersicht der Verwaltung in einem Abruf | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/system/syncs/kalender` | Kalender-Sync anstossen | **401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern<br>**501** admin, demoAdmin |
| `GET /api/v1/admin/personen` | Personen, Stufen und Kinder der Abteilung für die Verwaltung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/personen` | Person anlegen und Startpasswort erhalten | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/admin/personen/:id` | Name, Recht der Abteilungsleitung, Stufenrollen und Kinder einer Person ändern | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/personen/:id/startpasswort` | Neues Startpasswort für eine Person erzeugen | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/personen/:id/deaktivieren` | Person deaktivieren | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/personen/:id/aktivieren` | Deaktivierte Person wieder aktivieren | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/personen/:id/zweiter-faktor-zuruecksetzen` | Zweiten Faktor einer Person zurücksetzen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/personen/:id` | Person löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/personen/:id/bild` | Profilbild einer Person entfernen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/medien` | Bild hochladen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/medien` | Medien der Abteilung auflisten | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `DELETE /api/v1/admin/medien/:id` | Medium löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/admin/stufen/:id/logo` | Logo einer Stufe hochladen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/stufen/:id/logo` | Logo einer Stufe löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/stufen` | Stufe anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/admin/stufen/:id` | Stufe ändern | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/admin/stufen/:id/stufenleitung` | Reihenfolge der Stufenleitung festlegen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/stufen/:id` | Stufe löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/mitteilungen` | Mitteilung als Push senden | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/mitteilungen/vorschau` | Empfänger einer Mitteilung zählen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/kinder` | Kinder der Abteilung mit Elternteilen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/kinder` | Kind anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/import/vorschau` | Import prüfen, ohne etwas zu schreiben | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/import` | Kinder und Leitende importieren | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/admin/kinder/:id` | Kind ändern | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/kinder/:id` | Kind löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/kinder/konto-einstellung` | Einstellungen der Konten für Kinder lesen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/admin/kinder/konto-einstellung` | Einstellungen der Konten für Kinder speichern | **204** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/kinder/:id/konto` | Eigenes Konto für ein Kind erstellen | **201** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PATCH /api/v1/admin/kinder/:id/konto` | Einsicht der Eltern am Konto eines Kindes ändern («Konto übergeben») | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/kinder/:id/konto/startpasswort` | Neues Startpasswort für das Konto eines Kindes erzeugen | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/kinder/:id/konto/sperren` | Konto eines Kindes sperren | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/kinder/:id/konto/entsperren` | Konto eines Kindes entsperren | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/kinder/:id/konto` | Konto eines Kindes entfernen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/koffer` | Koffer-Schlüssel der Abteilung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/koffer/:id/verlaengern` | Koffer-Schlüssel verlängern | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/koffer/:id/widerrufen` | Koffer-Schlüssel widerrufen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/zeitregeln` | Erinnerungsregeln der Abteilung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/zeitregeln` | Erinnerungsregel anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/admin/zeitregeln/:id` | Erinnerungsregel ändern | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/zeitregeln/:id` | Erinnerungsregel löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/laden/artikel` | Artikel des Lädelis für die Verwaltung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/laden/artikel` | Artikel anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/admin/laden/artikel/reihenfolge` | Reihenfolge der Artikel setzen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern<br>**404** demoAdmin |
| `PATCH /api/v1/admin/laden/artikel/:id` | Artikel ändern | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/laden/artikel/:id` | Artikel löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/laden/bestellungen` | Bestellungen im Lädeli für die Verwaltung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/laden/bestellungen/:id/status` | Stand einer Bestellung setzen | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/laden/einstellungen` | Einstellungen des Lädelis | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/admin/laden/einstellungen` | Einstellungen des Lädelis speichern | **204** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/fotos` | Fotos für die Verwaltung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/fotos/verbindung` | Verbindung zu Flickr testen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/admin/fotos/einstellung` | Fotoeinstellungen speichern | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/admin/fotos/alben/reihenfolge` | Reihenfolge der Fotoalben setzen | **204** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/admin/fotos/alben/sichtbarkeit` | Sichtbarkeit mehrerer Fotoalben ändern | **401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, mussPasswortAendern<br>**404** admin, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |
| `PUT /api/v1/admin/fotos/alben/:id` | Fotoalbum speichern | **401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, mussPasswortAendern<br>**404** admin, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |
| `GET /api/v1/admin/tags` | Tags der Abteilung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/tags` | Tag anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/tags/:id` | Tag mit Verwendung | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PATCH /api/v1/admin/tags/:id` | Tag umbenennen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/tags/:id` | Tag löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/admin/tags/:id/personen/:userId` | Tag einer Person zuweisen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/tags/:id/personen/:userId` | Tag einer Person entziehen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/bearbeiter` | Bearbeitungsrechte der Abteilung | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/rechte/zuordnungen` | Zuordnungen für «Rollen und Rechte» | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/protokoll` | Änderungsprotokoll lesen (neu zuerst, mit Filtern) | **401** deaktiviert, ohneLogin<br>**403** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern |
| `GET /api/v1/admin/protokoll/verlauf` | Zahl der Änderungen je Stunde oder Tag, dazu die Bereiche und Kennzahlen | **401** deaktiviert, ohneLogin<br>**403** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern |
| `GET /api/v1/admin/protokoll/export.csv` | Gefilterten Ausschnitt des Protokolls als CSV | **401** deaktiviert, ohneLogin<br>**403** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern |
| `GET /api/v1/admin/protokoll/:id` | Einen Eintrag des Protokolls lesen | **401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, mussPasswortAendern<br>**404** admin, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |
| `POST /api/v1/admin/bearbeiter` | Bearbeitungsrecht vergeben | **201** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern<br>**404** demoAdmin |
| `DELETE /api/v1/admin/bearbeiter/:id` | Bearbeitungsrecht entziehen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/plattform/rollen` | Plattformrollen der Abteilung und Rechtekatalog | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/plattform/rollen` | Plattformrolle anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/admin/plattform/rollen/:id` | Name oder Rechte einer Plattformrolle ändern | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/plattform/rollen/:id` | Plattformrolle löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/admin/plattform/rollen/:id/personen/:userId` | Plattformrolle einer Person zuweisen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/plattform/rollen/:id/personen/:userId` | Plattformrolle einer Person entziehen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/rechte/katalog` | Rechtekatalog lesen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/rechte/gruppen` | Gruppen mit Zahl ihrer Rollen und Mitglieder | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/rechte/gruppen/:tagId/rollen` | Rollen einer Gruppe mit Rechten und Mitgliedern | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/rechte/gruppen/:tagId/rollen` | Rolle in einer Gruppe anlegen | **201** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PATCH /api/v1/admin/rechte/gruppen/:tagId/rollen/:rolleId` | Rolle einer Gruppe ändern | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/rechte/gruppen/:tagId/rollen/:rolleId` | Rolle einer Gruppe löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/admin/rechte/gruppen/:tagId/rollen/vorschau` | Vorschau, wer betroffen ist | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/admin/rechte/gruppen/:tagId/personen/:userId/rolle` | Einer Person in der Gruppe eine Rolle zuordnen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/rechte/rollen` | Globale Rollen mit dem ganzen Katalog | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/admin/rechte/rollen` | Globale Rolle anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/admin/rechte/rollen/:id` | Globale Rolle ändern | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/rechte/rollen/:id` | Globale Rolle löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/rechte/personen/:userId` | Was darf diese Person, und woher? | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/rechte/aenderungen` | Änderungen an Rollen und Zuordnungen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/admin/rechte/abteilungsleitung` | Rechte der Abteilungsleitung ändern | **401** deaktiviert, ohneLogin<br>**403** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern |
| `GET /api/v1/admin/formulare` | Formulare der Website mit der Zahl ihrer Antworten | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/admin/formulare/:id` | Ein Formular mit seinen Feldern und den Rechten der Person | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/formulare/:id/antworten` | Antworten eines Formulars, neueste zuerst | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/admin/formulare/:id/antworten.csv` | Antworten eines Formulars als CSV | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PATCH /api/v1/admin/formulare/:id/antworten/:antwortId` | Stand einer Antwort setzen | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/formulare/:id/antworten/:antwortId` | Antwort eines Formulars löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/admin/formulare/:id/antworten` | Alle Antworten eines Formulars löschen | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |

## App: stufen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/stufen` | Alle Stufen der eigenen Abteilung lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `GET /api/v1/stufen/:id/logo` | Logo einer Stufe lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/stufen/:id/kontakte` | SL einer Stufe lesen | **200** admin, adminOhneZweitenFaktor, slA, leitendeA, leitendeAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** slB, leitendeB, elternB, demoAdmin, demoEltern |
| `GET /api/v1/stufen/:id/anwesenheit` | Anwesenheit einer Stufe lesen | **200** admin, adminOhneZweitenFaktor, slA, leitendeA, leitendeAElternB<br>**401** deaktiviert, ohneLogin<br>**403** slB, leitendeB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/stufen/:id/anwesenheit/:programmId/kinder/:kindId` | Anwesenheit eines Kindes erfassen, ändern oder zurücknehmen | **204** admin, adminOhneZweitenFaktor, slA, leitendeA, leitendeAElternB<br>**401** deaktiviert, ohneLogin<br>**403** slB, leitendeB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/stufen/:id/anwesenheit/:programmId/leitende/:userId` | Anwesenheit einer Leitungsperson erfassen, ändern oder zurücknehmen | **204** admin, adminOhneZweitenFaktor, slA, leitendeA, leitendeAElternB<br>**401** deaktiviert, ohneLogin<br>**403** slB, leitendeB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |

## App: medien

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/medien/:id` | Bild aus dem Medienspeicher lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** demoAdmin, demoEltern |

## App: personen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/personen/:id/bild` | Profilbild einer Person lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** leitendeB, elternB, demoAdmin, demoEltern |

## App: laden

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/laden` | Lädeli lesen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `GET /api/v1/laden/bestellungen/meine` | Eigene Bestellungen im Lädeli | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `POST /api/v1/laden/bestellungen` | Im Lädeli bestellen | **201** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `DELETE /api/v1/laden/bestellungen/:id` | Eigene offene Bestellung stornieren | **401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |

## App: fotos

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/fotos/alben` | Fotoalben der Abteilung | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `GET /api/v1/fotos/alben/:id` | Fotoalbum mit seinen Bildern | **401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |
| `GET /api/v1/fotos/alben/:id/titel` | Titelbild eines Fotoalbums | **401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |
| `GET /api/v1/fotos/alben/:id/bilder/:bildId` | Bild eines Fotoalbums | **401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |

## App: redaktion

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `POST /api/v1/redaktion/bausteine/vorschau` | Bausteine als Vorschau rendern, ohne zu speichern | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/redaktion/orte` | Orte der Abteilung | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/redaktion/orte` | Ort anlegen | **201** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/redaktion/orte/suche` | Adresse suchen, mit Vorschlägen für einen Ort | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/redaktion/orte/vorschau` | Standort eines Orts prüfen, ohne zu speichern | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/redaktion/orte/reihenfolge` | Reihenfolge der Orte setzen | **204** admin, slA, slB<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern<br>**404** demoAdmin |
| `PATCH /api/v1/redaktion/orte/:id` | Ort ändern | **204** admin, slA, slB<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/redaktion/orte/:id` | Ort löschen | **204** admin, slA, slB<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/seiten` | Seiten der Website, die die Person bearbeiten darf | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/redaktion/seiten` | Seite anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/redaktion/seiten/:id` | Eine Seite lesen | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PATCH /api/v1/redaktion/seiten/:id` | Struktur einer Seite ändern | **204** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/redaktion/seiten/:id` | Seite löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/website` | Name und Logo der Website lesen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/redaktion/website` | Name und Logo der Website ändern | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/redaktion/weiterleitungen` | Weiterleitungen alter Adressen | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/redaktion/weiterleitungen` | Weiterleitung anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/redaktion/weiterleitungen/:id` | Weiterleitung ändern | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/redaktion/weiterleitungen/:id` | Weiterleitung löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/stufen/:stufeId/eckdaten` | Kommende Felder der Stufenseite | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/stufen/:stufeId/eckdaten/:tag` | Felder der Stufenseite für ein Datum lesen | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/redaktion/stufen/:stufeId/eckdaten/:tag` | Felder der Stufenseite für ein Datum pflegen | **204** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/redaktion/stufen/:stufeId/eckdaten/:tag` | Gepflegte Felder für ein Datum löschen | **204** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/seiten/:id/entwurf` | Entwurf einer Seite lesen | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/seiten/:id/vorschau` | Vorschau des Entwurfs | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `PUT /api/v1/redaktion/seiten/:id/entwurf` | Entwurf speichern | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern<br>**409** slA |
| `POST /api/v1/redaktion/seiten/:id/veroeffentlichen` | Entwurf veröffentlichen | **201** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern<br>**409** slA |
| `GET /api/v1/redaktion/seiten/:id/versionen` | Versionen einer Seite | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/seiten/:id/versionen/:nr` | Eine Version mit ihrem Dokument | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/redaktion/seiten/:id/versionen/:nr/zurueckholen` | Frühere Version in den Entwurf zurückholen | **200** admin, slA<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `POST /api/v1/redaktion/seiten/:id/zurueckziehen` | Veröffentlichung zurückziehen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern<br>**409** slA |
| `GET /api/v1/redaktion/vorlagen` | Vorlagen für neue Seiten | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/redaktion/seiten/aus-vorlage` | Seite aus einer Vorlage anlegen | **201** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/redaktion/ich` | Zugang zur Website-Verwaltung und sichtbare Bereiche | **200** admin, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, mussPasswortAendern |
| `GET /api/v1/redaktion/medien` | Medien der Abteilung auflisten | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `POST /api/v1/redaktion/medien` | Bild hochladen | **201** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PATCH /api/v1/redaktion/medien/:id` | Alt-Text nachtragen oder ändern | **200** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `DELETE /api/v1/redaktion/medien/:id` | Medium löschen | **204** admin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/tags` | Tags der Abteilung für die Auswahl im Editor | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/redaktion/baustein-auswahl` | Anlässe und Orte für die Bausteine aus Cevi OS im Editor | **200** admin, slA, slB, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `GET /api/v1/redaktion/personen` | Leitende für die Auswahl im Editor | **200** admin, slA, slB<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern<br>**404** demoAdmin |
| `GET /api/v1/redaktion/personen/:id/bild` | Profilbild einer Person für die Auswahl im Editor | **200** admin, slA, slB<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern<br>**404** demoAdmin, demoEltern |
| `GET /api/v1/redaktion/leitungsteam` | Wer beim Baustein «Leitungsteam» erscheint | **200** admin, slA, slB<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern<br>**404** demoAdmin |

## App: plattform

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/plattform/schalter` | Aktive Schalter der Abteilung (Wartungsmodus und Informationssperre) | **200** admin, demoAdmin<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoEltern |
| `PUT /api/v1/plattform/schalter` | Wartungsmodus oder Informationssperre für einen Bereich setzen oder ändern | **401** deaktiviert, ohneLogin<br>**403** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern |
| `DELETE /api/v1/plattform/schalter` | Wartungsmodus oder Informationssperre für einen Bereich aufheben | **401** deaktiviert, ohneLogin<br>**403** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, mussPasswortAendern, demoAdmin, demoEltern |

## App: website

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/website/inhalt` | Geschützte Bausteine einer Seite der Website nachladen | **401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern |
| `GET /api/v1/website/konto` | Konto-Menü im Kopf der Website | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `GET /api/v1/website/navigation` | Menü der Website für Angemeldete | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |

## App: push-token

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `PUT /api/v1/push-token` | Push-Token des Geräts für die aktuelle Sitzung hinterlegen | **204** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |

## App: chats

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/chats` | Eigene Chats auflisten | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `GET /api/v1/chats/ungelesen` | Ungelesene Chat-Nachrichten zählen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `POST /api/v1/chats/direkt` | Einzelchat Eltern und Stufenleitung öffnen | **200** slA, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternB, demoAdmin, demoEltern |
| `GET /api/v1/chats/:id/nachrichten` | Nachrichten eines Chats lesen | **200** slA, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternB, demoAdmin, demoEltern |
| `POST /api/v1/chats/:id/nachrichten` | Nachricht in einen Chat senden | **201** slA, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternB, demoAdmin, demoEltern |
| `PUT /api/v1/chats/:id/gelesen` | Chat als gelesen markieren | **204** slA, elternA<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern<br>**404** admin, adminOhneZweitenFaktor, slB, leitendeA, leitendeB, leitendeAElternB, elternB, demoAdmin, demoEltern |

## App: neuigkeiten

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/neuigkeiten` | Was ist neu (Zahlen für Marken) | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |

## App: formulare

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `POST /api/v1/formulare/:id/antworten` | Antwort auf ein Formular der Website senden | **201** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, deaktiviert, ohneLogin, demoAdmin, demoEltern<br>**403** mussPasswortAendern |
| `GET /api/v1/formulare` | Offene Formulare, die die angemeldete Person sieht | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, demoAdmin, demoEltern<br>**401** deaktiviert, ohneLogin<br>**403** mussPasswortAendern |
| `GET /api/v1/formulare/:id` | Veröffentlichte Definition eines Formulars zum Ausfüllen | **200** admin, adminOhneZweitenFaktor, slA, slB, leitendeA, leitendeB, leitendeAElternB, elternA, elternB, deaktiviert, ohneLogin, demoAdmin, demoEltern<br>**403** mussPasswortAendern |

## Lager: adressbuch

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/adressbuch` | Adressbuch des Lagers auflisten | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/adressbuch` | Kontakt im Adressbuch anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/adressbuch/:kontaktId` | Kontakt im Adressbuch lesen | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/adressbuch/:kontaktId` | Kontakt im Adressbuch ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/adressbuch/:kontaktId` | Kontakt im Adressbuch löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: aenderungen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/aenderungen` | Änderungsfeed des Lagers | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/aenderungen` | Offline gesammelte Änderungen des Lagers senden | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: heute

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/heute` | Heute im Lager | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: meine-woche

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/meine-woche` | Meine Woche im Lager | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: widget

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/widget` | Widget-Stand des Lagers | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: start

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/start` | Start des Lagers | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: anwesenheit

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/anwesenheit` | Anwesenheits-Matrix des Lagers lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/anwesenheit` | Anwesenheit für Personen eintragen (Lagerleitung) | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/anwesenheit/eigene` | Eigene Anwesenheit und eigene Anfragen lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/anwesenheit/eigene` | Eigene offene Felder eintragen | **200** lagerleitung, leitung<br>**403** abteilungsleitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/anwesenheit/zusammenfassung` | Zusammenfassung der Anwesenheit | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/anwesenheit/frist` | Frist für die Anwesenheit des Teams setzen | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/anwesenheit/anfragen` | Anfragen des Teams auflisten | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/anwesenheit/anfragen` | Anfrage stellen, ein eingetragenes Feld zu ändern | **403** abteilungsleitung<br>**409** lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/anwesenheit/anfragen/entscheid` | Anfragen annehmen oder ablehnen | **401** ohneLogin<br>**403** leitung<br>**404** abteilungsleitung, lagerleitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: aufgaben

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/aufgaben/duplikate` | Doppelte Aufgaben finden | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/aufgaben/:aufgabeId/details` | Checkliste, Links und Stichworte einer Aufgabe lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/aufgaben/:aufgabeId/verlauf` | Verlauf einer Aufgabe lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/aufgaben/:aufgabeId/checkliste` | Checkpunkt anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/aufgaben/:aufgabeId/checkliste/reihenfolge` | Checkliste neu ordnen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/aufgaben/:aufgabeId/checkliste/:checkpunktId` | Checkpunkt ändern oder abhaken | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/aufgaben/:aufgabeId/checkliste/:checkpunktId` | Checkpunkt löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/aufgaben/:aufgabeId/links` | Link einer Aufgabe anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/aufgaben/:aufgabeId/links/:linkId` | Link einer Aufgabe ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/aufgaben/:aufgabeId/links/:linkId` | Link einer Aufgabe löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/aufgaben/:aufgabeId/stichworte` | Stichworte einer Aufgabe setzen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/aufgaben/:aufgabeId/zusammenfuehren` | Zwei Aufgaben zusammenführen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/aufgaben/schnell` | Aufgaben aus einem Text vorschlagen (Schnelleingabe) | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/aufgaben` | Aufgaben des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/aufgaben` | Aufgabe anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/aufgaben/reihenfolge` | Reihenfolge der Aufgaben ändern | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/aufgaben/:aufgabeId` | Aufgabe lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/aufgaben/:aufgabeId` | Aufgabe ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/aufgaben/:aufgabeId/status` | Status einer Aufgabe setzen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/aufgaben/:aufgabeId` | Aufgabe löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: aushaenge

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/aushaenge/:art` | Aushang als PDF herunterladen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: benachrichtigungen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/benachrichtigungen` | Meine Benachrichtigungen in einem Lager | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/benachrichtigungen/ungelesen` | Ungelesene Benachrichtigungen zählen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/benachrichtigungen/gelesen` | Benachrichtigungen als gelesen markieren | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/aufloesen/:typ/:id` | Ziel eines Lager-Pushes auflösen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `GET /api/v1/ich/lager-benachrichtigungen` | Meine Schalter für Lager-Benachrichtigungen | **200** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `PUT /api/v1/ich/lager-benachrichtigungen` | Schalter für Lager-Benachrichtigungen setzen | **204** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `GET /api/v1/lager` | Meine Lager | **200** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `GET /api/v1/lager/neuigkeiten` | Neuigkeiten-Stand (Punkt an der Pille) | **200** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `GET /api/v1/lager/:id` | Ein Lager | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: check

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/check` | Lager-Check «Sind wir bereit?» | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/check/punkte` | Eigene Check-Punkte lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/check/punkte` | Eigenen Check-Punkt anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/check/punkte/:punktId` | Eigenen Check-Punkt ändern oder abhaken | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/check/punkte/:punktId` | Eigenen Check-Punkt löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: dateien

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `POST /api/v1/lager/:id/dateien` | Datei als Verknüpfung hinzufügen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/dateien/:dateiId` | Verknüpfung lesen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `DELETE /api/v1/lager/:id/dateien/:dateiId` | Verknüpfung löschen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: Verwaltung

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/admin/lager-dateien/hosts` | Erlaubte Hosts für Datei-Links lesen | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `PUT /api/v1/admin/lager-dateien/hosts` | Erlaubte Hosts für Datei-Links festlegen | **204** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `GET /api/v1/admin/lager` | Lager der Abteilung | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `POST /api/v1/admin/lager` | Lager anlegen | **201** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `GET /api/v1/admin/lager/:id` | Lager mit Stammdaten | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung |
| `PATCH /api/v1/admin/lager/:id` | Lager ändern, Status setzen | **204** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**404** fremdeAbteilung<br>**409** abteilungsleitung<br>**undefined** team, lesen |
| `POST /api/v1/admin/lager/:id/seite` | Seite des Lagers auf der Website anlegen | **201** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung |
| `GET /api/v1/admin/lager/:id/mitglieder` | Mitglieder eines Lagers | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung |
| `PUT /api/v1/admin/lager/:id/mitglieder/:personId` | Mitglied setzen oder Rolle ändern | **204** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**404** fremdeAbteilung<br>**409** abteilungsleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/admin/lager/:id/mitglieder/:personId` | Mitglied entfernen | **204** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**404** fremdeAbteilung<br>**409** abteilungsleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/admin/lager/:id` | Lager endgültig löschen | **401** ohneLogin<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**404** fremdeAbteilung<br>**409** abteilungsleitung<br>**undefined** team, lesen |
| `GET /api/v1/admin/lager/:id/rechte` | Rechte der Rollen lesen | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung |
| `PUT /api/v1/admin/lager/:id/rechte` | Rechte der Rollen ändern | **204** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**404** fremdeAbteilung<br>**409** abteilungsleitung<br>**undefined** team, lesen |
| `POST /api/v1/admin/lager/:id/rechte/zuruecksetzen` | Rechte auf den Standard zurücksetzen | **204** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**404** fremdeAbteilung<br>**409** abteilungsleitung<br>**undefined** team, lesen |
| `GET /api/v1/admin/vorlagen` | Vorlagen der Abteilung | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `POST /api/v1/admin/vorlagen` | Vorlage anlegen | **201** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin |
| `GET /api/v1/admin/vorlagen/:id` | Vorlage mit Inhalt | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung |
| `PATCH /api/v1/admin/vorlagen/:id` | Vorlage ändern | **200** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung |
| `DELETE /api/v1/admin/vorlagen/:id` | Vorlage löschen | **204** abteilungsleitung<br>**403** lagerleitung, leitung, ohneMitgliedschaft<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** fremdeAbteilung |

## Lager: diensttausch

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/diensttausch` | Tauschanfragen des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/diensttausch/eigene` | Eigene Tauschanfragen lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/diensttausch` | Diensttausch anfragen | **403** abteilungsleitung<br>**404** lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/diensttausch/:tauschId/entscheid` | Tauschanfrage annehmen oder ablehnen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/diensttausch/:tauschId/entscheid/zuruecknehmen` | Entscheid einer Tauschanfrage zurücknehmen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/diensttausch/:tauschId/zurueckziehen` | Tauschanfrage zurückziehen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: dokumente

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/dokumente` | Dokumente des Lagers auflisten (Sammelabfrage) | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/dokumente` | Dokument anlegen | **400** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/dokumente/:dokumentId` | Dokument lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/dokumente/:dokumentId` | Dokument ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/dokumente/:dokumentId` | Dokument löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: eingang

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `POST /api/v1/lager/:id/eingang` | Idee, Wunsch, Frage oder Feedback an die Lagerleitung senden | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/eingang/eigene` | Eigene nicht anonyme Meldungen lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/eingang/status` | Status und Antwort mit dem Rückfragecode lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/eingang` | Eingang des Lagers auflisten | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/eingang/:eingangId` | Eine Meldung lesen | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/eingang/:eingangId` | Eine Meldung beantworten, ihren Status setzen oder sie zuordnen | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/eingang/:eingangId/traktandum` | Aus einer Meldung ein Traktandum machen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/eingang/:eingangId/traktandum` | «Als Traktandum» zurücknehmen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/eingang/:eingangId` | Eine Meldung endgültig löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: einkauf

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/einkauf` | Einkaufsliste des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/einkauf` | Artikel auf die Einkaufsliste setzen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/einkauf/zusammen` | Einkaufsliste zusammengezählt | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/einkauf/vorschlaege` | Vorschläge für Artikel beim Tippen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/einkauf/:artikelId` | Einen Artikel der Einkaufsliste lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/einkauf/:artikelId` | Artikel ändern oder abhaken | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/einkauf/:artikelId` | Artikel von der Einkaufsliste nehmen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: ereignisse

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/ereignisse` | Ereignisse des Lagers (Server-Sent Events) | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: erwaehnungen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/erwaehnungen` | Eigene Erwähnungen auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/erwaehnungen/:typ/:quelleId` | Erwähnungen eines Inhalts abgleichen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/erwaehnungen/:erwaehnungId` | Erwähnung als erledigt markieren | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/erwaehnungen/:erwaehnungId/als-aufgabe` | Aus einer Erwähnung eine Aufgabe machen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/erwaehnungen/:erwaehnungId/als-aufgabe` | «Als Aufgabe» zurücknehmen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: fahrten

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/fahrten` | Fahrten des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/fahrten` | Fahrt anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/fahrten/ohne` | Personen ohne Fahrt in einer Richtung | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/fahrten/:fahrtId` | Eine Fahrt lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/fahrten/:fahrtId` | Fahrt ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/fahrten/:fahrtId` | Fahrt löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/fahrten/:fahrtId/mitfahrer` | Person oder Teilnehmenden zur Fahrt hinzufügen | **400** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/fahrten/:fahrtId/mitfahrer/:mitfahrerId` | Mitfahrt entfernen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: gruppen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/gruppen` | Programmgruppen lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/gruppen` | Gruppe anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/gruppen/mischen` | Gemischt einteilen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/gruppen/zuordnung` | Teilnehmende und Mitglieder einer Gruppe zuordnen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/gruppen/abgewaehlt` | Teilnehmende abwählen oder wieder zuwählen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/gruppen/:gruppeId` | Gruppe ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/gruppen/:gruppeId` | Gruppe löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: hoecks

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/hoecks` | Höcks des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/hoecks` | Höck anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/hoecks/:hoeckId` | Höck mit Traktanden lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/hoecks/:hoeckId` | Höck ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/hoecks/:hoeckId` | Höck löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/hoecks/:hoeckId.ics` | Höck als Kalenderdatei laden | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/hoecks/:hoeckId/modus` | Höck-Modus laden | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/hoecks/:hoeckId/anwesende/:personId` | Person als anwesend abhaken | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/hoecks/:hoeckId/anwesende/:personId` | Anwesend-Haken entfernen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/hoecks/:hoeckId/traktanden/uebernehmen` | Punkte für den nächsten Höck in diesen Höck übernehmen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: traktanden

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/traktanden/naechster` | Punkte für den nächsten Höck lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/traktanden/reihenfolge` | Reihenfolge der Traktanden ändern | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/traktanden` | Traktandum anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/traktanden/:traktandumId` | Traktandum ändern, verschieben oder entscheiden | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/traktanden/:traktandumId` | Traktandum löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: entscheide

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/entscheide` | Entscheide-Sammlung lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: infos

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/infos` | Info-Abschnitte auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/infos` | Info-Abschnitt anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PUT /api/v1/lager/:id/infos/reihenfolge` | Reihenfolge der Info-Abschnitte ändern | **401** ohneLogin<br>**403** leitung<br>**404** abteilungsleitung, lagerleitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/infos/:abschnittId` | Info-Abschnitt lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/infos/:abschnittId` | Info-Abschnitt ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/infos/:abschnittId` | Info-Abschnitt löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: mitglieder

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/mitglieder` | Mitglieder des Lagers (ohne Abteilungsleitung) | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: notfall

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/notfall` | Notfall-Fenster lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/notfall/karte` | Kartenlink der Lageradresse setzen | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/notfall/kontakte` | Notfall-Kontakt anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/notfall/kontakte/:kontaktId` | Notfall-Kontakt ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/notfall/kontakte/:kontaktId` | Notfall-Kontakt löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: packliste

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/packliste` | Packliste der Person lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/packliste/punkte` | Punkt der Packliste anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/packliste/punkte/:punktId` | Punkt der Packliste ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/packliste/punkte/:punktId` | Punkt der Packliste löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PUT /api/v1/lager/:id/packliste/punkte/:punktId/zustand` | Punkt abhaken, entfernen oder zurücknehmen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/packliste/eigene` | Eigenen Punkt anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/packliste/eigene/:eigenId` | Eigenen Punkt ändern oder abhaken | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/packliste/eigene/:eigenId` | Eigenen Punkt löschen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: pinnwand

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/pinnwand` | Pinnwand des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/pinnwand` | Beitrag auf die Pinnwand setzen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/pinnwand/:beitragId` | Beitrag der Pinnwand lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/pinnwand/gesehen` | Mehrere Beiträge als gesehen melden | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/pinnwand/:beitragId/gesehen` | Einen Beitrag als gesehen melden | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/pinnwand/:beitragId` | Beitrag der Pinnwand ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/pinnwand/:beitragId` | Beitrag von der Pinnwand löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/pinnwand/:beitragId/umfrage` | Umfrage an einen Beitrag hängen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/pinnwand/:beitragId/umfrage` | Umfrage schliessen, öffnen oder umstellen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/pinnwand/:beitragId/umfrage` | Umfrage vom Beitrag entfernen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/pinnwand/:beitragId/umfrage/stimme` | Eigene Stimme setzen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/pinnwand/:beitragId/umfrage/stimme` | Eigene Stimmen zurückziehen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: protokolle

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/protokolle` | Protokolle des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/protokolle` | Protokoll anlegen | **400** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/protokolle/:protokollId` | Protokoll lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/protokolle/:protokollId` | Protokoll ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/protokolle/:protokollId` | Protokoll löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: beschluesse

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/beschluesse` | Beschlüsse des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/beschluesse` | Beschluss anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/beschluesse/:beschlussId` | Beschluss lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/beschluesse/:beschlussId` | Beschluss ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/beschluesse/:beschlussId` | Beschluss löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: rechte

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/rechte` | Rechte der Rollen lesen | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/rechte` | Rechte der Rollen ändern | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/rechte/zuruecksetzen` | Rechte auf den Standard zurücksetzen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: ressorts

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/ressorts` | Ressorts des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/ressorts` | Ressort anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PUT /api/v1/lager/:id/ressorts/reihenfolge` | Reihenfolge der Ressorts ändern | **401** ohneLogin<br>**403** leitung<br>**404** abteilungsleitung, lagerleitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/ressorts/:ressortId` | Ressort lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/ressorts/:ressortId` | Ressort ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/ressorts/:ressortId` | Ressort löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/ressorts/:ressortId/links` | Links eines Ressorts auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/ressorts/:ressortId/links` | Link anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/ressorts/:ressortId/links/:linkId` | Link ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/ressorts/:ressortId/links/:linkId` | Link löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/ressorts/:ressortId/notizen` | Notizen eines Ressorts auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/ressorts/:ressortId/notizen` | Notiz anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/ressorts/:ressortId/notizen/:notizId` | Notiz ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/ressorts/:ressortId/notizen/:notizId` | Notiz löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: schichtplan

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/schichtplan` | Schichtplan lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/schichtplan/dienste` | Dienst anlegen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/schichtplan/dienste/:dienstId` | Dienst ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/schichtplan/dienste/:dienstId` | Dienst löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/schichtplan/schichten` | Dienst an einem Tag besetzen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/schichtplan/vorschlag` | Leere Dienste füllen (Vorschlag) | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: suche

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/suche` | Im Lager suchen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: tagesseiten

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/tagesseiten` | Tage des Lagers mit dem Stand ihrer Seite | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/tagesseiten/:lagertagId` | Tagesseite lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/tagesseiten/:lagertagId` | Tagesseite anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/tagesseiten/:lagertagId` | Tagesseite ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/tagesseiten/:lagertagId/bloecke` | Block einer Tagesseite anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/tagesseiten/:lagertagId/bloecke/:blockId` | Block einer Tagesseite ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/tagesseiten/:lagertagId/bloecke/:blockId` | Block einer Tagesseite löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: teilnehmer

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/teilnehmer` | Teilnehmende des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/teilnehmer` | Teilnehmende Person erfassen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/teilnehmer/import` | Teilnehmende aus eingefügtem Text importieren | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `GET /api/v1/lager/:id/teilnehmer/:teilnehmerId` | Teilnehmende Person lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/teilnehmer/:teilnehmerId` | Teilnehmende Person ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/teilnehmer/:teilnehmerId` | Teilnehmende Person löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: abzaehlen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/abzaehlen` | Abzählliste lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PUT /api/v1/lager/:id/abzaehlen` | Haken setzen oder zurücknehmen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/abzaehlen/zuruecksetzen` | Abzählen für alle zurücksetzen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: todos

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/todos` | Meine privaten To-dos im Lager | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/todos` | Privates To-do anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/todos/:todoId` | Privates To-do ändern oder abhaken | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/todos/:todoId` | Privates To-do löschen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: reaktionen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `PUT /api/v1/lager/:id/reaktionen/:zielTyp/:zielId` | Eigene Reaktion setzen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/reaktionen/:zielTyp/:zielId` | Eigene Reaktion zurücknehmen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: vorlagen

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/vorlagen` | Vorlagen zum Anwenden | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/vorlagen/:vorlageId/anwenden` | Vorlage im Lager anwenden | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: wetter

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/wetter` | Wetter des Lagers lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Lager: zeitplan

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/zeitplan` | Zeitplan des Lagers lesen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/zeitplan/vorschlag` | Vorschlag für Lagertage und Tagesabschnitte | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/zeitplan/uebernehmen` | Lagertage und Tagesabschnitte übernehmen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/zeitplan/meilensteine` | Meilenstein anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/zeitplan/meilensteine/:meilensteinId` | Meilenstein ändern (ohne Datum) | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/zeitplan/meilensteine/:meilensteinId` | Meilenstein löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/zeitplan/meilensteine/:meilensteinId/verschieben` | Meilenstein verschieben (Vorschau und Bestätigung) | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/zeitplan/lagertage` | Lagertag anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/zeitplan/lagertage/:lagertagId` | Lagertag ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/zeitplan/lagertage/:lagertagId` | Lagertag löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `POST /api/v1/lager/:id/zeitplan/tagesabschnitte` | Tagesabschnitt anlegen | **201** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `PATCH /api/v1/lager/:id/zeitplan/tagesabschnitte/:abschnittId` | Tagesabschnitt ändern | **200** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |
| `DELETE /api/v1/lager/:id/zeitplan/tagesabschnitte/:abschnittId` | Tagesabschnitt löschen | **204** abteilungsleitung, lagerleitung<br>**403** leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **401** ohneLogin<br>**403** leitung<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>**409** abteilungsleitung, lagerleitung<br>**undefined** team, lesen |

## Lager: zimmer

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/lager/:id/zimmer` | Zimmer und Zelte des Lagers auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/zimmer` | Zimmer oder Zelt anlegen | **201** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `GET /api/v1/lager/:id/zimmer/offen` | Noch nicht eingeteilte Personen auflisten | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `PATCH /api/v1/lager/:id/zimmer/:zimmerId` | Zimmer oder Zelt ändern | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `DELETE /api/v1/lager/:id/zimmer/:zimmerId` | Zimmer oder Zelt löschen | **204** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/zimmer/:zimmerId/zuordnung` | Personen ins Zimmer einteilen | **404** abteilungsleitung, lagerleitung, leitung, ohneMitgliedschaft, fremdeAbteilung<br>**undefined** team, lesen<br>**401** ohneLogin<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |
| `POST /api/v1/lager/:id/zimmer/:zimmerId/zuordnung/entfernen` | Personen aus dem Zimmer nehmen | **200** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung<br>Lager abgeschlossen: **409** abteilungsleitung, lagerleitung, leitung<br>**undefined** team, lesen<br>**401** ohneLogin<br>**404** ohneMitgliedschaft, fremdeAbteilung |

## Termine: Verwaltung

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `POST /api/v1/admin/anlaesse` | Anlass anlegen | **201** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern<br>**404** fremdeAbteilungsleitung |
| `GET /api/v1/admin/anlaesse` | Anlässe der Abteilung | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `GET /api/v1/admin/anlaesse/gruppen` | Gruppen für die Sichtbarkeit eines Anlasses | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `GET /api/v1/admin/anlaesse/:id` | Anlass mit Zusatzfeldern lesen | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `PATCH /api/v1/admin/anlaesse/:id` | Anmeldung, Frist und Sichtbarkeit eines Anlasses ändern | **204** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `PUT /api/v1/admin/anlaesse/:id/felder` | Zusatzfelder eines Anlasses ersetzen | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `DELETE /api/v1/admin/anlaesse/:id` | Anlass löschen | **204** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/admin/anlaesse/:id/anmeldungen` | Anmeldungen eines Anlasses ansehen | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/admin/anlaesse/:id/anmeldungen.csv` | Anmeldungen eines Anlasses als CSV-Datei exportieren | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `POST /api/v1/admin/raeume` | Raum anlegen | **201** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `GET /api/v1/admin/raeume` | Alle Räume der Abteilung verwalten | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `PATCH /api/v1/admin/raeume/:id` | Raum ändern oder deaktivieren | **204** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `DELETE /api/v1/admin/raeume/:id` | Raum endgültig löschen | **204** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/admin/termin-vorschlaege` | Terminvorschläge der Abteilung | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `GET /api/v1/admin/termin-vorschlaege/:id` | Ein Terminvorschlag mit den Kategorien für Outlook | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `POST /api/v1/admin/termin-vorschlaege/:id/entscheid` | Terminvorschlag freigeben oder ablehnen | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `POST /api/v1/admin/termin-vorschlaege/:id/eingetragen` | Vorschlag als in Outlook eingetragen melden | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/admin/cevi-db` | Stand der Verbindung zur Cevi-Datenbank | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `PUT /api/v1/admin/cevi-db` | Gruppe der Abteilung in der Cevi-Datenbank festlegen | **204** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `POST /api/v1/admin/cevi-db/pruefen` | Verbindung zur Cevi-Datenbank prüfen | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `GET /api/v1/admin/kategorie-zuordnungen` | Zuordnungen von Outlook-Kategorien zu Tags | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `PUT /api/v1/admin/kategorie-zuordnungen` | Kategorie einem Tag zuordnen | **201** abteilungsleitung<br>**400** fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `PUT /api/v1/admin/termine/:id/tags` | Tags eines bestehenden Termins setzen | **200** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `PUT /api/v1/admin/termine/tags` | Dieselben Tags für mehrere Termine setzen (Sammelaktion) | **200** abteilungsleitung<br>**400** fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |
| `DELETE /api/v1/admin/kategorie-zuordnungen/:id` | Zuordnung entfernen | **204** abteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/admin/termine/warnungen` | Warnliste «Termine ohne Kategorie» | **200** abteilungsleitung, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, passwortPflicht, fremdeEltern |

## Termine

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /api/v1/termine/alle` | «Alle Termine» – für das Web, nicht für die Apps | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `GET /api/v1/anlaesse/:id` | Anlass mit Formular und eigener Anmeldung lesen | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `PUT /api/v1/anlaesse/:id/anmeldung` | Zu einem Anlass anmelden oder die Anmeldung ändern | **200** elternA<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternB, fremdeAbteilungsleitung, fremdeEltern |
| `DELETE /api/v1/anlaesse/:id/anmeldung` | Von einem Anlass abmelden | **204** elternA<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternB, fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/cevi-db/vorschlag` | Vorschlag aus der Cevi-Datenbank für eine Anmeldung | **200** elternA<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternB, fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/ich/kalender-link` | Status des persönlichen Kalenderlinks lesen | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `POST /api/v1/ich/kalender-link` | Persönlichen Kalenderlink erzeugen oder ersetzen | **201** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `DELETE /api/v1/ich/kalender-link` | Persönlichen Kalenderlink widerrufen | **204** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `GET /api/v1/termine/mein` | «Mein Kalender» – die persönlichen Termine eines Zeitraums | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `GET /api/v1/termine/:id` | Ein Termin aus «Mein Kalender» im Detail | **200** stufenleitungA, leitungA, leitungAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** abteilungsleitung, adminOhneFaktor, stufenleitungB, leitungB, elternB, fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/termine/:id.ics` | Ein Termin als Kalenderdatei (ICS) | **200** stufenleitungA, leitungA, leitungAElternB, elternA<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** abteilungsleitung, adminOhneFaktor, stufenleitungB, leitungB, elternB, fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/raeume` | Aktive Räume der Abteilung | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `GET /api/v1/raeume/belegt` | Belegte Zeiten der Räume, ohne Namen und Zweck | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `GET /api/v1/raeume/belegung` | Belegungsplan der Räume (nur Leitende) | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** elternA, elternB, passwortPflicht, fremdeEltern |
| `POST /api/v1/raeume/:id/anfragen` | Einen Raum für eine Zeit anfragen | **201** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/raeume/anfragen/meine` | Meine Raumanfragen und Buchungen | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `GET /api/v1/raeume/anfragen/offen` | Offene Raumanfragen, über die ich entscheide | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `DELETE /api/v1/raeume/anfragen/:id` | Eigene Raumanfrage oder Buchung stornieren | **204** elternB<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, fremdeAbteilungsleitung, fremdeEltern |
| `POST /api/v1/raeume/anfragen/:id/entscheid` | Eine Raumanfrage annehmen oder ablehnen | **200** leitungA<br>**401** deaktiviert, ohneLogin<br>**403** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungB, leitungAElternB, elternA, elternB, passwortPflicht<br>**404** fremdeAbteilungsleitung, fremdeEltern |
| `GET /api/v1/termin-vorschlaege/optionen` | Darf ich einen Termin vorschlagen, und mit welchen Kategorien? | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `GET /api/v1/termin-vorschlaege/meine` | Meine Terminvorschläge | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht |
| `POST /api/v1/termin-vorschlaege` | Termin vorschlagen | **201** abteilungsleitung, adminOhneFaktor, stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB<br>**400** fremdeAbteilungsleitung<br>**401** deaktiviert, ohneLogin<br>**403** elternA, elternB, passwortPflicht, fremdeEltern |
| `GET /api/v1/termin-vorschlaege/:id` | Ein Terminvorschlag | **200** abteilungsleitung, adminOhneFaktor, stufenleitungA<br>**401** deaktiviert, ohneLogin<br>**403** passwortPflicht<br>**404** stufenleitungB, leitungA, leitungB, leitungAElternB, elternA, elternB, fremdeAbteilungsleitung, fremdeEltern |
| `DELETE /api/v1/termin-vorschlaege/:id` | Terminvorschlag zurückziehen | **204** elternA<br>**401** deaktiviert, ohneLogin<br>**403** abteilungsleitung, adminOhneFaktor, passwortPflicht<br>**404** stufenleitungA, stufenleitungB, leitungA, leitungB, leitungAElternB, elternB, fremdeAbteilungsleitung, fremdeEltern |

## Termine: Kalenderabo

| Route | Zweck | Status je Persona |
| --- | --- | --- |
| `GET /ical/:datei` | Persönlicher Kalender-Feed (ICS) abonnieren | **404** alle |

