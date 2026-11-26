# PROJ-5: Mieter

## Abhängigkeiten
- Benötigt: PROJ-1 (Benutzerkonto & Login) – jeder Mieter gehört genau einem Nutzer
- Benötigt: PROJ-2 (App-Rahmen & Navigation) – Bereich „Mieter“ (`/mieter`), Seitenmuster Liste/Detail, Werkzeugleiste, Statusleiste, Rückfrage bei ungespeicherten Änderungen
- Wird genutzt von: PROJ-6 (Mietverträge – verknüpft Mieter über die Vertragspartei mit einem Vertrag), PROJ-10 (Export & Import), PROJ-15 (Betriebskostenabrechnung – Anschrift für den Versand)

## User Stories
- Als Kleinvermieter möchte ich alle meine Mieter in einer Liste mit Telefon und E-Mail sehen, damit ich sie schnell erreiche.
- Als Kleinvermieter möchte ich einen Mieter mit wenigen Angaben anlegen – mindestens dem Nachnamen –, damit ich ihn danach einem Mietvertrag zuordnen kann.
- Als Kleinvermieter möchte ich die Kontaktdaten eines Mieters ändern und eine weitere Anschrift (z. B. nach dem Auszug) festhalten, damit ich ihn auch später für Kaution oder Abrechnung erreiche.
- Als Kleinvermieter möchte ich beim Anlegen gewarnt werden, wenn es den Namen schon gibt, damit ich niemanden versehentlich doppelt erfasse.
- Als Kleinvermieter möchte ich einen versehentlich angelegten Mieter löschen, ohne dass dabei Vertragshistorie verloren geht.
- Als Nutzer möchte ich, dass nur ich meine Mieter sehe und ihre Daten mit meinem Konto vollständig verschwinden.

## Außerhalb des Umfangs
- Zuordnung von Mietern zu Mietverträgen, Spalte „Wohnung“ in der Liste, Registerkarte „Verträge“ im Detail und Filter „Ehemalige anzeigen“ – PROJ-6
- Verweigern des Löschens bei verknüpftem Mietvertrag – umgesetzt mit PROJ-6 (Grundsatz siehe AC-17)
- Automatisches Löschen oder Erinnerungen zum Löschen ehemaliger Mieter – der Vermieter entscheidet selbst, wann er löscht
- Geburtsdatum, Bankverbindung (IBAN), Ausweis-, Bonitäts- oder Einkommensdaten – bewusst nicht erfasst (Datensparsamkeit)
- Firmen oder Behörden als Mieter mit eigenen Feldern (Firmenname, Ansprechpartner) – Mieter sind Privatpersonen
- Zweites Telefonfeld, Suche und Filter (≤ ca. 50 Mieter)
- Zusammenführen von Dubletten
- Mieterportal / Zugang für Mieter, E-Mail-Versand aus WohnWerk – Nicht-Ziele laut PRD
- Dokumente / Dateianhänge (Ausweiskopie, Selbstauskunft) – Nicht-Ziel im MVP
- Export – PROJ-10; Import aus Excel – PROJ-16

## Acceptance Criteria

### Liste
- [ ] **AC-1** — Angenommen der Nutzer hat noch keinen Mieter, wenn er den Bereich „Mieter“ öffnet, dann sieht er den grauen Hinweis „Noch keine Mieter erfasst“ mit dem Button „Neuer Mieter…“.
- [ ] **AC-2** — Angenommen der Nutzer hat Mieter, wenn er den Bereich „Mieter“ öffnet, dann sieht er eine Tabelle mit den Spalten Name („Nachname, Vorname“), Telefon und E-Mail, sortiert nach Name; ein Klick auf einen Spaltenkopf sortiert nach dieser Spalte (erneuter Klick kehrt die Richtung um).
- [ ] **AC-3** — Angenommen die Liste wird angezeigt, wenn sie geladen ist, dann zeigt die Statusleiste die Anzahl der Mieter (z. B. „12 Mieter“, bei einem „1 Mieter“).
- [ ] **AC-4** — Angenommen der Nutzer ist am Handy (unter `md`), wenn er die Liste öffnet, dann sieht er statt der Tabelle eine Kartenliste mit Name, Telefon und E-Mail; Tippen auf die Telefonnummer startet einen Anruf, Tippen auf die E-Mail öffnet das Mailprogramm, Tippen auf die übrige Karte öffnet das Detail.
- [ ] **AC-5** — Angenommen ein Mieter in der Liste, wenn der Nutzer doppelklickt (am Handy tippt) oder ihn markiert und „Bearbeiten“ wählt, dann öffnet sich sein Detail unter `/mieter/<id>`.

### Anlegen
- [ ] **AC-6** — Angenommen der Nutzer wählt „Neu“ (Werkzeugleiste, Menü Datei → Neu… oder Leerzustand), wenn er mindestens den Nachnamen eingibt und speichert, dann ist der Mieter angelegt, sein Detail öffnet sich und die Statusleiste meldet „Mieter gespeichert.“
- [ ] **AC-7** — Angenommen der Nutzer speichert einen neuen oder bestehenden Mieter, wenn der Nachname fehlt (oder nur aus Leerzeichen besteht), dann wird nicht gespeichert und unter dem Feld steht eine Fehlermeldung.
- [ ] **AC-8** — Angenommen es gibt bereits einen Mieter „Müller, Thomas“, wenn der Nutzer einen weiteren Mieter mit gleichem Vor- und Nachnamen speichert (Groß-/Kleinschreibung und Leerzeichen am Rand egal) oder einen bestehenden so umbenennt, dann erscheint die Rückfrage „Es gibt bereits einen Mieter ‚Müller, Thomas‘. Trotzdem speichern?“ mit „Speichern“ (wird gespeichert) und „Abbrechen“ (nichts gespeichert, Eingaben bleiben stehen).

### Detail und Bearbeiten
- [ ] **AC-9** — Angenommen der Nutzer öffnet einen Mieter, wenn das Detail angezeigt wird, dann zeigt die Kopfzeile „Nachname, Vorname“ (ohne Vorname nur den Nachnamen) und darunter ein Formular ohne Registerkarten mit allen gespeicherten Angaben.
- [ ] **AC-10** — Angenommen das Detail eines Mieters, wenn der Nutzer es bearbeitet, dann kann er Anrede (Frau / Herr / keine Angabe), Vorname, Nachname, Telefon, E-Mail, eine weitere Anschrift (Straße mit Hausnummer, PLZ, Ort) und eine Notiz erfassen.
- [ ] **AC-11** — Angenommen der Nutzer hat im Detail etwas geändert, wenn er „Speichern“ wählt, dann wird gespeichert und die Statusleiste meldet „Mieter gespeichert.“; wählt er „Abbrechen“, werden die Änderungen verworfen.
- [ ] **AC-12** — Angenommen der Nutzer hat ungespeicherte Änderungen, wenn er den Bereich wechselt, zurück navigiert oder sich abmeldet, dann fragt der Rahmen nach („Verwerfen“ / „Abbrechen“).

### Prüfregeln
- [ ] **AC-13** — Angenommen der Nutzer gibt Namen ein, wenn Vor- oder Nachname länger als 50 Zeichen ist, dann wird nicht gespeichert und das Feld zeigt einen Fehler; Leerzeichen am Rand werden beim Speichern entfernt.
- [ ] **AC-14** — Angenommen der Nutzer gibt Kontaktdaten ein, wenn die E-Mail keine gültige Adresse ist oder die Telefonnummer länger als 30 Zeichen ist bzw. andere Zeichen als Ziffern, Leerzeichen und `+ / - ( )` enthält, dann wird nicht gespeichert und das Feld zeigt einen Fehler.
- [ ] **AC-15** — Angenommen der Nutzer füllt die weitere Anschrift teilweise aus, wenn Straße, PLZ oder Ort fehlt, dann wird nicht gespeichert und unter jedem fehlenden Feld steht ein Fehler; die PLZ ist nicht auf 5 Ziffern beschränkt (auch ausländische Anschriften), höchstens 10 Zeichen.
- [ ] **AC-16** — Angenommen der Nutzer gibt eine Notiz ein, wenn sie länger als 1.000 Zeichen ist, dann wird nicht gespeichert und das Feld zeigt einen Fehler.

### Löschen
- [ ] **AC-17** — Angenommen der Nutzer wählt bei einem Mieter „Löschen“, wenn er die Rückfrage („Mieter <Nachname, Vorname> endgültig löschen?“) bestätigt, dann ist der Mieter mit allen Angaben endgültig gelöscht, die Liste wird angezeigt und die Statusleiste meldet „Mieter gelöscht.“; bei „Abbrechen“ bleibt alles unverändert. Grundsatz für PROJ-6: Hängt ein Mietvertrag am Mieter, wird das Löschen verweigert (umgesetzt mit PROJ-6).

### Gleichzeitiges Bearbeiten
- [ ] **AC-18** — Angenommen der Mieter wurde nach dem Öffnen an anderer Stelle (anderes Gerät oder Tab) geändert, wenn der Nutzer speichert, dann wird nichts überschrieben und ein Meldungsfenster zeigt „Dieser Mieter wurde inzwischen an anderer Stelle geändert.“ mit „Neu laden“ (Eingaben verwerfen, aktuellen Stand anzeigen) und „Abbrechen“ (Eingaben bleiben im Formular stehen).

### Rahmen
- [ ] **AC-19** — Angenommen PROJ-5 ist gebaut, wenn der Nutzer angemeldet ist, dann ist der Bereich „Mieter“ nicht mehr ausgegraut, `/mieter` zeigt die Liste statt der Übergangsseite, und Neu / Bearbeiten / Löschen / Aktualisieren in Werkzeugleiste und Menü wirken auf die Mieter (Bearbeiten und Löschen nur verfügbar, wenn ein Mieter markiert bzw. geöffnet ist).

### Datenschutz (aus der Datenschutzprüfung)
- [ ] **AC-20** — Angenommen ein Nutzer ruft `/mieter/<id>` eines Mieters eines anderen Nutzers oder eines nicht existierenden Mieters auf, wenn die Seite lädt, dann sieht er „Diese Seite gibt es nicht.“ und keinerlei Daten des fremden Mieters; auch direkte Datenzugriffe auf fremde Mieter liefern nichts und ändern nichts (Art. 5 Abs. 1 lit. f, Art. 32 DSGVO).
- [ ] **AC-21** — Angenommen ein Nutzer prüft beim Speichern auf gleiche Namen (AC-8), wenn ein anderer Nutzer einen Mieter mit diesem Namen hat, dann erscheint keine Rückfrage – die Prüfung berücksichtigt nur die eigenen Mieter und verrät nichts über fremde Daten (Art. 5 Abs. 1 lit. f DSGVO).
- [ ] **AC-22** — Angenommen ein Nutzer löscht sein Konto (PROJ-1), wenn die Löschung abgeschlossen ist, dann sind alle seine Mieter mit allen Angaben sofort und endgültig gelöscht (Art. 17 DSGVO).
- [ ] **AC-23** — Angenommen der Nutzer will eine Angabe korrigieren oder entfernen, wenn er ein optionales Feld leert (z. B. Telefon, E-Mail, weitere Anschrift, Notiz) und speichert, dann ist der alte Wert nicht mehr gespeichert (Art. 16, Art. 5 Abs. 1 lit. c DSGVO).
- [ ] **AC-24** — Angenommen das Detail eines Mieters, wenn das Notizfeld angezeigt wird, dann steht direkt am Feld der Hinweis „Bitte keine Angaben zu Gesundheit, Religion oder anderen sensiblen Themen.“ (Art. 9, Art. 25 DSGVO).
- [ ] **AC-25** — Angenommen ein Mieter ist geöffnet, wenn Adresszeile und Browser-Tab-Titel angezeigt werden, dann enthält die Adresse nur die Datensatz-ID und der Tab-Titel nur „WohnWerk – Mieter“ – Namen und Kontaktdaten erscheinen nur in der Titelleiste im Fenster (Art. 25 DSGVO; app-shell).
- [ ] **AC-26** — Angenommen beim Speichern oder Laden eines Mieters tritt ein Fehler auf, wenn er protokolliert wird, dann enthält das Protokoll nur Bereich, Datensatz-ID und Fehlerart, keine Eingabewerte (Namen, Telefon, E-Mail, Anschrift, Notiz) (Art. 5 Abs. 1 lit. c DSGVO).

## Edge Cases
- **EC-1** — Angenommen der Mieter wurde auf einem anderen Gerät gelöscht, wenn der Nutzer ihn im offenen Detail speichert oder aktualisiert, dann sieht er „Diese Seite gibt es nicht.“ mit „Zu den Wohnungen“ (Rahmen-Standard); es entsteht kein neuer Mieter.
- **EC-2** — Angenommen der Nutzer klickt beim Anlegen mehrfach schnell auf „Speichern“ oder die Anfrage wird wiederholt, wenn die Speicherung verarbeitet wird, dann entsteht genau ein Mieter (auch nach bestätigter Dubletten-Rückfrage).
- **EC-3** — Angenommen die Verbindung bricht beim Speichern ab, wenn die Anfrage fehlschlägt, dann bleiben die Eingaben im Formular stehen, der Zustand bleibt „ungespeichert“ und ein Meldungsfenster bittet, es erneut zu versuchen; die Statusleiste zeigt den Verbindungshinweis.
- **EC-4** — Angenommen ein Mieter hat keinen Vornamen bzw. keine Telefonnummer oder E-Mail, wenn Liste und Detail angezeigt werden, dann steht in der Liste nur der Nachname bzw. in der leeren Spalte „–“; die Sortierung nach Telefon bzw. E-Mail stellt leere Werte ans Ende.
- **EC-5** — Angenommen der Nutzer bearbeitet einen Mieter, wenn er Vor- und Nachname unverändert lässt und speichert, dann erscheint keine Dubletten-Rückfrage – auch wenn es den Namen ein zweites Mal gibt (die Rückfrage kam bereits beim Anlegen).
- **EC-6** — Angenommen der Nutzer gibt Namen mit Umlauten, ß, Akzenten, Bindestrich oder Apostroph ein (z. B. „Groß-Özdemir“, „D'Angelo“), wenn er speichert, dann wird der Name unverändert gespeichert und angezeigt; die Sortierung folgt der deutschen Schreibweise (Ä bei A).

## Technische Anforderungen (optional)
- Datenmenge laut PRD: ≤ 20 Wohnungen je Nutzer, damit grob ≤ 50 Mieter einschließlich ehemaliger; keine besondere Leistungsanforderung über die Rahmen-Ladeanzeige hinaus.
- Kein neuer Dienstleister: Mieterdaten liegen bei Supabase (Frankfurt) und laufen über Vercel (siehe `docs/privacy.md`).

## Offene Fragen
- keine (Informationspflicht gegenüber den Mietern ist Aufgabe des Vermieters, nicht der App – siehe `docs/privacy.md` → Offene Punkte)

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Felder: Anrede, Vorname, Nachname (Pflicht), Telefon, E-Mail, weitere Anschrift, Notiz – ohne Geburtsdatum und IBAN | Reicht für Kontakt, Kaution und Abrechnung; was nicht erfasst wird, muss nicht geschützt werden (Datensparsamkeit). Kaution gehört zum Vertrag (PROJ-6) | 2026-11-26 |
| Ein Mieter ist eine Person; ein Paar sind zwei Mieter | Laut Datenmodell verbindet die Vertragspartei (PROJ-6) mehrere Mieter mit einem Vertrag | 2026-11-26 |
| Nur Nachname ist Pflicht | Schnelles Anlegen; der Rest wird nachgetragen | 2026-11-26 |
| Weitere Anschrift statt eigener Mieteranschrift | Während der Mietzeit ist die Anschrift die Wohnung; gebraucht wird die neue Anschrift nach dem Auszug (Kaution, Abrechnung). PLZ frei, da auch Ausland möglich | 2026-11-26 |
| Liste: Name · Telefon · E-Mail, ohne Suche; Spalte „Wohnung“ und „Ehemalige anzeigen“ folgen mit PROJ-6 | Überschaubare Anzahl; Zuordnung zu Wohnungen gibt es erst über Verträge | 2026-11-26 |
| Gleiche Namen erlaubt, aber Rückfrage beim Speichern | Namensgleiche Personen gibt es wirklich; versehentliche Dubletten sollen trotzdem auffallen | 2026-11-26 |
| Löschen mit Rückfrage; später verweigert, wenn ein Mietvertrag hängt | Vertragshistorie muss 10 Jahre nachvollziehbar bleiben (wie bei Wohnungen) | 2026-11-26 |
| Detail als ein Formular ohne Registerkarten | Wenige Felder; Registerkarte „Verträge“ kommt erst mit PROJ-6 | 2026-11-26 |
| Konflikt beim gleichzeitigen Bearbeiten wird erkannt statt „letzter gewinnt“ | Gleiches Verhalten wie bei Wohnungen, kein stilles Überschreiben zwischen Handy und Rechner | 2026-11-26 |
| Der Vermieter, der WohnWerk nutzt, ist für seine Mieterdaten verantwortlich; sie bleiben erhalten, bis er sie oder sein Konto löscht – kein automatisches Löschen, keine Erinnerung | Der Vermieter kennt seine Nachweis- und Abwicklungsfristen selbst; WohnWerk stellt Löschen und Leeren einzelner Felder bereit (AC-17, AC-22, AC-23) | 2026-11-26 |
| „Nicht gefunden“ führt wie überall im Rahmen „Zu den Wohnungen“ (EC-1), nicht „Zu den Mietern“ | Einheitliches Rahmenverhalten (PROJ-2), kein Eingriff in den Rahmen; entschieden bei `/architecture` | 2026-11-26 |
| Vercel Hobby ohne AVV bleibt auch mit Mieterdaten (Ausnahme vom 2026-11-15 bestätigt) | Eigenbetrieb; Wechsel auf Vercel Pro vor dem Angebot an Dritte (`docs/pflichtschritte.md` Stufe 4) | 2026-11-26 |
