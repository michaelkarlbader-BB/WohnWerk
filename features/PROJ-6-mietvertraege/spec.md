# PROJ-6: Mietverträge

## Abhängigkeiten
- Benötigt: PROJ-1 (Benutzerkonto & Login) – jeder Mietvertrag gehört über seine Wohnung genau einem Nutzer
- Benötigt: PROJ-2 (App-Rahmen & Navigation) – Bereich „Mietverträge“ (`/mietvertraege`), Seitenmuster Liste/Detail mit Registerkarten, Werkzeugleiste, Statusleiste, Rückfrage bei ungespeicherten Änderungen
- Benötigt: PROJ-3 (Wohnungen) – Auswahl der Wohnung; erweitert Wohnungsliste und -detail um Mieter, Miete und Verträge und setzt den Löschschutz aus PROJ-3 AC-29 um
- Benötigt: PROJ-5 (Mieter) – Auswahl der Mieter; erweitert Mieterliste und -detail um Wohnung und Verträge und setzt den Löschschutz aus PROJ-5 AC-17 um
- Wird genutzt von: PROJ-7 (Mietanpassungen – Änderungen der Mietbestandteile, Staffelstufen, Indexanpassungen), PROJ-10 (Export & Import), PROJ-15 (Betriebskostenabrechnung – Vorauszahlungen und Pauschalen), spätere Anlage-V-Jahresübersicht (Mieteinnahmen je Wohnung und Jahr)

## User Stories
- Als Kleinvermieter möchte ich je Wohnung festhalten, wer sie ab wann zu welcher Miete gemietet hat, damit ich Mieteinnahmen und Mieterhistorie an einem Ort habe.
- Als Kleinvermieter möchte ich die Miete aufgeteilt in Kaltmiete, Betriebs- und Heizkosten-Vorauszahlung und Zuschläge (z. B. Stellplatz) erfassen, damit ich sie für die Anlage V und die spätere Nebenkostenabrechnung getrennt habe.
- Als Kleinvermieter möchte ich alle laufenden und künftigen Verträge in einer Liste mit der aktuellen Miete sehen, damit ich meinen Mietbestand auf einen Blick habe.
- Als Kleinvermieter möchte ich die Kaution mit Art, Eingang, Kautionskonto und Rückzahlung festhalten, damit ich beim Auszug weiß, was ich schulde und wo das Geld liegt.
- Als Kleinvermieter, der eine Wohnung vermietet gekauft hat, möchte ich den ursprünglichen Mietbeginn und den Beginn meiner eigenen Vermietung getrennt erfassen, damit die Einnahmen erst ab meiner Übernahme zählen.
- Als Kleinvermieter möchte ich bei Wohnung und Mieter sehen, welche Verträge daran hängen, und sie nicht versehentlich löschen können, damit die Vertragshistorie 10 Jahre nachvollziehbar bleibt.
- Als Nutzer möchte ich, dass nur ich meine Mietverträge sehe und sie mit meinem Konto vollständig verschwinden.

## Außerhalb des Umfangs
- Jede Änderung der Miete nach Vertragsbeginn – Staffelstufen, Indexanpassungen, Mieterhöhungen, neue Vorauszahlungen – PROJ-7; bis dahin gilt die Miete ab Vertragsbeginn als aktuelle Miete
- Berechnung von Indexanpassungen aus dem Verbraucherpreisindex – PROJ-7 (hier wird nur der Ausgangswert erfasst)
- Kündigungsverwaltung (gekündigt am/durch), Kündigungsfristen, Befristungsart, Mindestlaufzeit, Erinnerungen an Termine
- Zahlungseingänge, Mietrückstände, Mahnwesen – PROJ-12/PROJ-13 bzw. Nicht-Ziel laut PRD
- Betriebskostenabrechnung – PROJ-15 (der Schalter „Pauschale“ wird hier schon erfasst)
- Kautionsraten (§ 551 BGB), Kautionszinsen, Kautionsabrechnung, Begründung eines Einbehalts (nur der Betrag wird angezeigt)
- Mieter im Vertrag neu anlegen – Mieter werden unter „Mieter“ angelegt und im Vertrag nur ausgewählt
- Mietminderung, Untermiete, Gewerbemiete, Umsatzsteuer, separate Stellplatzverträge
- Mieteinnahmen je Jahr für die Anlage V – späteres eigenes Feature (siehe PROJ-4 Offene Fragen)
- Vertragsdokumente, Vertragsvorlagen oder Erstellen von Mietverträgen – Nicht-Ziel im MVP
- Suche in der Vertragsliste (≤ ca. 100 Verträge)
- Export – PROJ-10; Import aus Excel – PROJ-16

## Acceptance Criteria

### Liste
- [ ] **AC-1** — Angenommen der Nutzer hat noch keinen Mietvertrag, wenn er den Bereich „Mietverträge“ öffnet, dann sieht er den grauen Hinweis „Noch keine Mietverträge erfasst“ mit dem Button „Neuer Mietvertrag…“.
- [ ] **AC-2** — Angenommen der Nutzer hat Mietverträge, wenn er den Bereich „Mietverträge“ öffnet, dann sieht er eine Tabelle mit den Spalten Wohnung (Bezeichnung), Mieter („Müller, Thomas; Müller, Anna“), Mietbeginn, Mietende, Kaltmiete/Monat, Gesamtmiete/Monat und Status, sortiert nach Wohnung; ein Klick auf einen Spaltenkopf sortiert nach dieser Spalte (erneuter Klick kehrt die Richtung um).
- [ ] **AC-3** — Angenommen der Nutzer hat aktive, künftige und beendete Verträge, wenn er die Liste öffnet, dann sieht er nur die aktiven und künftigen; schaltet er „Beendete anzeigen“ ein, erscheinen die beendeten zusätzlich ausgegraut.
- [ ] **AC-4** — Angenommen die Liste wird angezeigt, wenn sie geladen ist, dann zeigt die Statusleiste die Anzahl der angezeigten Verträge (z. B. „5 Mietverträge“, bei einem „1 Mietvertrag“).
- [ ] **AC-5** — Angenommen der Nutzer ist am Handy (unter `md`), wenn er die Liste öffnet, dann sieht er statt der Tabelle eine Kartenliste mit Wohnung, Mieter, Gesamtmiete/Monat und Status; Tippen öffnet das Detail.
- [ ] **AC-6** — Angenommen ein Vertrag in der Liste, wenn der Nutzer doppelklickt (am Handy tippt) oder ihn markiert und „Bearbeiten“ wählt, dann öffnet sich sein Detail unter `/mietvertraege/<id>`.

### Anlegen
- [ ] **AC-7** — Angenommen der Nutzer wählt „Neu“ (Werkzeugleiste, Menü Datei → Neu… oder Leerzustand), wenn er Wohnung, mindestens einen Mieter, Mietbeginn und Kaltmiete angibt und speichert, dann ist der Vertrag angelegt, sein Detail öffnet sich und die Statusleiste meldet „Mietvertrag gespeichert.“
- [ ] **AC-8** — Angenommen der Nutzer speichert einen neuen oder bestehenden Vertrag, wenn Wohnung, Mieter, Mietbeginn oder Kaltmiete fehlen, dann wird nicht gespeichert und am jeweiligen Feld steht eine Fehlermeldung.

### Detail und Bearbeiten
- [ ] **AC-9** — Angenommen der Nutzer öffnet einen Vertrag, wenn das Detail angezeigt wird, dann zeigt die Kopfzeile „<Wohnung> – <Mieter>“ (z. B. „WE 03 – Müller, Thomas; Müller, Anna“) mit dem Status und darunter die Registerkarten Allgemein · Miete · Kaution.
- [ ] **AC-10** — Angenommen die Registerkarte „Allgemein“, wenn der Nutzer sie bearbeitet, dann kann er Wohnung, Mieter, Mietbeginn, Mietende, „von mir vermietet ab“, „von mir vermietet bis“, Vertragsart (Standard / Staffelmiete / Indexmiete) und eine Notiz erfassen.
- [ ] **AC-11** — Angenommen der Nutzer wählt Mieter aus, wenn er die Auswahl öffnet, dann sieht er seine eigenen Mieter nach Name sortiert („Nachname, Vorname“), kann beliebig viele hinzufügen und wieder entfernen, jeden Mieter aber nur einmal je Vertrag; einen neuen Mieter legt er im Bereich „Mieter“ an.
- [ ] **AC-12** — Angenommen der Nutzer wählt die Vertragsart „Indexmiete“, wenn er die Registerkarte „Allgemein“ bearbeitet, dann kann er zusätzlich optional den Ausgangsmonat (Monat/Jahr) und den Indexstand des Verbraucherpreisindex (z. B. „117,6“) erfassen; bei „Standard“ und „Staffelmiete“ gibt es keine weiteren Angaben.
- [ ] **AC-13** — Angenommen die Registerkarte „Miete“, wenn der Nutzer sie bearbeitet, dann kann er Kaltmiete (Pflicht), Betriebskosten-Vorauszahlung und Heizkosten-Vorauszahlung (optional, jeweils mit dem Schalter „Pauschale statt Vorauszahlung“) sowie beliebig viele Zuschläge mit Bezeichnung und Betrag (z. B. „Stellplatz“) erfassen – alle als Monatsbeträge.
- [ ] **AC-14** — Angenommen die Registerkarte „Miete“ wird angezeigt, wenn Beträge erfasst sind, dann zeigt sie die Überschrift „Miete ab <von mir vermietet ab, sonst Mietbeginn>“, die Gesamtmiete/Monat als Summe aller Bestandteile und den Hinweis, dass spätere Änderungen mit den Mietanpassungen erfasst werden.
- [ ] **AC-15** — Angenommen die Registerkarte „Kaution“, wenn der Nutzer sie bearbeitet, dann kann er vereinbarten Betrag, Art (Barkaution/Überweisung, Kautionskonto/Sparbuch, Bürgschaft), „erhalten am“, ein Textfeld „Kautionskonto“ (z. B. Bank und Kontonummer), „zurückgezahlt am“ und den Rückzahlungsbetrag erfassen; ist der Rückzahlungsbetrag kleiner als der vereinbarte Betrag, wird die Differenz als „Einbehalt“ angezeigt.
- [ ] **AC-16** — Angenommen ein Vertrag, wenn Liste oder Detail angezeigt werden, dann ist sein Status „künftig“, solange der Vermietungsbeginn in der Zukunft liegt, „beendet“, sobald das Vermietungsende vor heute liegt, und sonst „aktiv“ – dabei gilt als Vermietungsbeginn „von mir vermietet ab“, sonst der Mietbeginn, und als Vermietungsende „von mir vermietet bis“, sonst das Mietende (ohne Ende unbefristet aktiv).
- [ ] **AC-17** — Angenommen der Nutzer hat im Detail etwas geändert, wenn er „Speichern“ wählt, dann werden alle Registerkarten gemeinsam gespeichert und die Statusleiste meldet „Mietvertrag gespeichert.“; wählt er „Abbrechen“, werden die Änderungen verworfen.
- [ ] **AC-18** — Angenommen der Nutzer hat ungespeicherte Änderungen, wenn er den Bereich wechselt, zurück navigiert oder sich abmeldet, dann fragt der Rahmen nach („Verwerfen“ / „Abbrechen“).

### Prüfregeln
- [ ] **AC-19** — Angenommen der Nutzer gibt Beträge ein, wenn er speichert, dann werden sie in deutscher Schreibweise („1.234,56“) mit höchstens 2 Nachkommastellen angenommen; die Kaltmiete muss größer als 0 sein, alle übrigen Beträge dürfen nicht negativ sein, Monatsbeträge höchstens 99.999,99 € und Kautionsbeträge höchstens 999.999,99 € – sonst wird nicht gespeichert und das Feld zeigt einen Fehler.
- [ ] **AC-20** — Angenommen der Nutzer gibt Daten ein, wenn das Mietende vor dem Mietbeginn liegt, „von mir vermietet ab“ vor dem Mietbeginn oder nach dem Mietende, „von mir vermietet bis“ nach dem Mietende oder vor „von mir vermietet ab“ bzw. dem Mietbeginn, oder „zurückgezahlt am“ vor „erhalten am“, dann wird nicht gespeichert und das betroffene Feld zeigt einen Fehler.
- [ ] **AC-21** — Angenommen der Nutzer gibt Texte ein, wenn eine Zuschlags-Bezeichnung fehlt (bei erfasstem Betrag) oder länger als 50 Zeichen ist, das Kautionskonto länger als 200 Zeichen oder die Notiz länger als 1.000 Zeichen ist, dann wird nicht gespeichert und das Feld zeigt einen Fehler; Leerzeichen am Rand werden beim Speichern entfernt.
- [ ] **AC-22** — Angenommen der Nutzer erfasst bei einer Indexmiete nur Ausgangsmonat oder nur Indexstand, oder einen Indexstand, der nicht größer als 0 ist bzw. mehr als eine Nachkommastelle hat, wenn er speichert, dann wird nicht gespeichert und das Feld zeigt einen Fehler.
- [ ] **AC-23** — Angenommen der Nutzer erfasst die Kaution, wenn er nur „zurückgezahlt am“ oder nur den Rückzahlungsbetrag angibt, dann wird nicht gespeichert und das fehlende Feld zeigt einen Fehler.

### Ein Vertrag je Wohnung und Zeitraum
- [ ] **AC-24** — Angenommen für eine Wohnung gibt es bereits einen Vertrag, wenn der Nutzer einen Vertrag dieser Wohnung speichert, dessen Vermietungszeitraum (AC-16) sich mit dem des bestehenden um mindestens einen Tag überschneidet, dann wird nicht gespeichert und es erscheint „Überschneidet sich mit dem Vertrag <Mieter> ab <Vermietungsbeginn>. Bitte dort zuerst das Mietende eintragen.“; ein Ende am Vortag des neuen Beginns und Leerstand dazwischen sind erlaubt.
- [ ] **AC-25** — Angenommen die Wohnung hat einen Übergang von Nutzen und Lasten bzw. ein Verkaufsdatum, wenn der Vermietungszeitraum vor dem Übergang beginnt oder über das Verkaufsdatum hinausreicht (oder kein Ende hat), dann zeigt das Detail den Hinweis „Der Vermietungszeitraum liegt teilweise außerhalb der Eigentumszeit der Wohnung.“; Speichern ist trotzdem möglich.

### Löschen
- [ ] **AC-26** — Angenommen der Nutzer wählt bei einem Vertrag „Löschen“, wenn er die Rückfrage („Mietvertrag <Wohnung> – <Mieter> endgültig löschen? Miete und Kaution werden mitgelöscht, die Mieter bleiben erhalten.“ – bei beendeten Verträgen ergänzt um „Beendete Verträge besser behalten – sie belegen die Mieteinnahmen.“) bestätigt, dann ist der Vertrag mit Mietbestandteilen, Kaution und Mieterzuordnung endgültig gelöscht, die Liste wird angezeigt und die Statusleiste meldet „Mietvertrag gelöscht.“; bei „Abbrechen“ bleibt alles unverändert.

### Erweiterung Wohnungen (PROJ-3)
- [ ] **AC-27** — Angenommen der Nutzer öffnet die Wohnungsliste, wenn sie angezeigt wird, dann hat sie zusätzlich die Spalten „Mieter“ und „Gesamtmiete/Monat“ aus dem aktiven Vertrag der Wohnung (ohne aktiven Vertrag „–“); am Handy zeigt die Karte zusätzlich die Mieter.
- [ ] **AC-28** — Angenommen der Nutzer öffnet eine Wohnung, wenn er die neue Registerkarte „Verträge“ wählt, dann sieht er alle Verträge dieser Wohnung, neueste zuerst, mit Mieter, Vermietungszeitraum, Kaltmiete und Status; ein Klick öffnet den Vertrag, und „Neuer Mietvertrag…“ öffnet einen neuen Vertrag mit dieser Wohnung vorbelegt.
- [ ] **AC-29** — Angenommen an einer Wohnung hängt mindestens ein Mietvertrag, wenn der Nutzer sie löschen will, dann wird das Löschen verweigert mit „Die Wohnung hat Mietverträge und kann nicht gelöscht werden. Verkaufte Wohnungen bitte als verkauft markieren.“ und es bleibt alles unverändert (setzt PROJ-3 AC-29 um).

### Erweiterung Mieter (PROJ-5)
- [ ] **AC-30** — Angenommen der Nutzer öffnet die Mieterliste, wenn sie angezeigt wird, dann hat sie zusätzlich die Spalte „Wohnung“ mit der Bezeichnung der Wohnung(en) aus aktiven und künftigen Verträgen des Mieters (sonst „–“); ehemalige Mieter – mit mindestens einem Vertrag, aber keinem aktiven oder künftigen – sind ausgeblendet und erscheinen mit „Ehemalige anzeigen“ zusätzlich ausgegraut mit dem Hinweis „ehemalig“; Mieter ohne Vertrag werden immer angezeigt, und die Statusleiste zählt die angezeigten Mieter.
- [ ] **AC-31** — Angenommen der Nutzer öffnet einen Mieter, wenn das Detail angezeigt wird, dann hat es die Registerkarten „Kontaktdaten“ (das bisherige Formular) und „Verträge“ mit allen Verträgen des Mieters (Wohnung, Vermietungszeitraum, Status), neueste zuerst; ein Klick öffnet den Vertrag.
- [ ] **AC-32** — Angenommen ein Mieter ist mindestens einem Mietvertrag zugeordnet, wenn der Nutzer ihn löschen will, dann wird das Löschen verweigert mit „Der Mieter ist einem Mietvertrag zugeordnet und kann nicht gelöscht werden.“ und es bleibt alles unverändert (setzt PROJ-5 AC-17 um).

### Gleichzeitiges Bearbeiten
- [ ] **AC-33** — Angenommen der Vertrag wurde nach dem Öffnen an anderer Stelle (anderes Gerät oder Tab) geändert, wenn der Nutzer speichert, dann wird nichts überschrieben und ein Meldungsfenster zeigt „Dieser Mietvertrag wurde inzwischen an anderer Stelle geändert.“ mit „Neu laden“ (Eingaben verwerfen, aktuellen Stand anzeigen) und „Abbrechen“ (Eingaben bleiben im Formular stehen).

### Rahmen
- [ ] **AC-34** — Angenommen PROJ-6 ist gebaut, wenn der Nutzer angemeldet ist, dann ist der Bereich „Mietverträge“ nicht mehr ausgegraut, `/mietvertraege` zeigt die Liste statt der Übergangsseite, und Neu / Bearbeiten / Löschen / Aktualisieren in Werkzeugleiste und Menü wirken auf die Mietverträge (Bearbeiten und Löschen nur verfügbar, wenn ein Vertrag markiert bzw. geöffnet ist).

### Datenschutz (aus der Datenschutzprüfung)
- [ ] **AC-35** — Angenommen ein Nutzer ruft `/mietvertraege/<id>` eines Vertrags eines anderen Nutzers oder eines nicht existierenden Vertrags auf, wenn die Seite lädt, dann sieht er „Diese Seite gibt es nicht.“ und keinerlei Daten des fremden Vertrags; auch direkte Datenzugriffe auf fremde Verträge, Mietbestandteile, Kautionsangaben und Mieterzuordnungen liefern nichts und ändern nichts (Art. 5 Abs. 1 lit. f, Art. 32 DSGVO).
- [ ] **AC-36** — Angenommen ein Nutzer speichert einen Vertrag, wenn die übermittelte Wohnung oder ein übermittelter Mieter einem anderen Nutzer gehört, dann wird nicht gespeichert und er erhält dieselbe Meldung wie bei einer nicht existierenden Wohnung bzw. einem nicht existierenden Mieter (EC-5); Auswahllisten, Überschneidungsprüfung (AC-24) und Löschschutz-Meldungen (AC-29, AC-32) berücksichtigen nur eigene Daten und verraten nichts über fremde (Art. 5 Abs. 1 lit. f DSGVO).
- [ ] **AC-37** — Angenommen ein Nutzer löscht sein Konto (PROJ-1), wenn die Löschung abgeschlossen ist, dann sind alle seine Mietverträge mit Mietbestandteilen, Kaution, Kautionskonto und Mieterzuordnungen sofort und endgültig gelöscht (Art. 17 DSGVO).
- [ ] **AC-38** — Angenommen der Nutzer will eine Angabe korrigieren oder entfernen, wenn er ein optionales Feld leert (z. B. Kautionskonto, Notiz, Rückzahlung, Zuschlag) oder einen Mieter aus dem Vertrag entfernt und speichert, dann ist der alte Wert bzw. die Zuordnung nicht mehr gespeichert (Art. 16, Art. 5 Abs. 1 lit. c DSGVO).
- [ ] **AC-39** — Angenommen das Detail eines Vertrags, wenn Notizfeld und Feld „Kautionskonto“ angezeigt werden, dann steht an der Notiz der Hinweis „Bitte keine Angaben zu Gesundheit, Religion oder anderen sensiblen Themen.“ und am Kautionskonto „Nur Angaben zum Kautionskonto – keine weiteren Bankdaten des Mieters.“; das Kautionskonto erscheint in keiner Liste, nur im Detail auf der Registerkarte „Kaution“ (Art. 5 Abs. 1 lit. c, Art. 9, Art. 25 DSGVO).
- [ ] **AC-40** — Angenommen ein Vertrag ist geöffnet, wenn Adresszeile und Browser-Tab-Titel angezeigt werden, dann enthält die Adresse nur die Datensatz-ID und der Tab-Titel nur „WohnWerk – Mietverträge“ – Wohnung, Mieternamen und Beträge erscheinen nur in der Titelleiste im Fenster (Art. 25 DSGVO; app-shell).
- [ ] **AC-41** — Angenommen beim Speichern oder Laden eines Vertrags tritt ein Fehler auf, wenn er protokolliert wird, dann enthält das Protokoll nur Bereich, Datensatz-ID und Fehlerart, keine Eingabewerte (Mieternamen, Beträge, Daten, Kautionskonto, Notiz) (Art. 5 Abs. 1 lit. c DSGVO).

## Edge Cases
- **EC-1** — Angenommen der Vertrag wurde auf einem anderen Gerät gelöscht, wenn der Nutzer ihn im offenen Detail speichert oder aktualisiert, dann sieht er „Diese Seite gibt es nicht.“ (Rahmen-Standard); es entsteht kein neuer Vertrag.
- **EC-2** — Angenommen der Nutzer klickt beim Anlegen mehrfach schnell auf „Speichern“ oder die Anfrage wird wiederholt, wenn die Speicherung verarbeitet wird, dann entsteht genau ein Vertrag.
- **EC-3** — Angenommen die Verbindung bricht beim Speichern ab, wenn die Anfrage fehlschlägt, dann bleiben die Eingaben im Formular stehen, der Zustand bleibt „ungespeichert“ und ein Meldungsfenster bittet, es erneut zu versuchen; die Statusleiste zeigt den Verbindungshinweis.
- **EC-4** — Angenommen der Nutzer legt auf zwei Geräten gleichzeitig für dieselbe Wohnung je einen Vertrag mit überschneidendem Zeitraum an, wenn beide fast zeitgleich speichern, dann wird genau einer gespeichert und der andere erhält die Meldung aus AC-24; es entstehen nie zwei überschneidende Verträge.
- **EC-5** — Angenommen die gewählte Wohnung oder ein gewählter Mieter wurde nach dem Öffnen des Vertrags an anderer Stelle gelöscht, wenn der Nutzer speichert, dann wird nicht gespeichert und am betroffenen Feld steht „Diese Wohnung gibt es nicht mehr.“ bzw. „Diesen Mieter gibt es nicht mehr.“
- **EC-6** — Angenommen eine Wohnung oder ein Mieter wird gelöscht, während fast zeitgleich ein Vertrag dafür gespeichert wird, wenn beides verarbeitet ist, dann ist entweder der Vertrag gespeichert und das Löschen verweigert (AC-29/AC-32) oder gelöscht und der Vertrag nicht gespeichert (EC-5) – nie ein Vertrag ohne Wohnung oder Mieter.
- **EC-7** — Angenommen der Nutzer hat noch keine Wohnung oder keinen Mieter, wenn er „Neuer Mietvertrag…“ wählt, dann sieht er den Hinweis „Lege zuerst eine Wohnung und einen Mieter an.“ mit Verweis auf die Bereiche „Wohnungen“ bzw. „Mieter“.
- **EC-8** — Angenommen der Nutzer entfernt bei einem beendeten Vertrag das Mietende (Verlängerung oder Fehleingabe), wenn er speichert, dann wird der Vertrag wieder „aktiv“ und die Überschneidungsprüfung (AC-24) greift erneut gegen spätere Verträge derselben Wohnung.
- **EC-9** — Angenommen der Nutzer stellt die Vertragsart von „Indexmiete“ auf „Standard“ oder „Staffelmiete“ um, wenn er speichert, dann sind Ausgangsmonat und Indexstand nicht mehr gespeichert.
- **EC-10** — Angenommen der Nutzer schaltet bei einer Nebenkostenposition „Pauschale statt Vorauszahlung“ um oder leert ihren Betrag, wenn er speichert, dann zählt der Betrag weiter (bzw. nicht mehr) zur Gesamtmiete; ein leerer Betrag ist gleichbedeutend mit „keine solche Position“.
- **EC-11** — Angenommen die Wohnung ist verkauft, wenn der Nutzer einen Vertrag anlegt oder bearbeitet, dann ist sie in der Auswahl weiterhin wählbar (mit dem Hinweis „verkauft“), damit frühere Verträge nachgetragen werden können; AC-25 weist auf Zeiträume nach dem Verkauf hin.
- **EC-12** — Angenommen der Status eines Vertrags ändert sich nur durch das Datum (z. B. ein künftiger Vertrag beginnt heute), wenn der Nutzer Liste oder Detail neu lädt, dann zeigt er den neuen Status, ohne dass jemand etwas speichern musste; einen Status von Hand setzen gibt es nicht.

## Technische Anforderungen (optional)
- Datenmenge laut PRD: ≤ 20 Wohnungen je Nutzer, damit grob ≤ 100 Verträge einschließlich beendeter; keine besondere Leistungsanforderung über die Rahmen-Ladeanzeige hinaus.
- Beträge exakt auf Cent (keine Rundungsfehler durch Gleitkomma) – Grundlage für die Mieteinnahmen in der Anlage V (Erfolgskriterium 4).
- Kein neuer Dienstleister: Vertragsdaten liegen bei Supabase (Frankfurt) und laufen über Vercel (siehe `docs/privacy.md`).

## Offene Fragen
- keine (Informationspflicht gegenüber den Mietern bleibt Aufgabe des Vermieters, nicht der App – siehe `docs/privacy.md` → Offene Punkte)

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| PROJ-6 erfasst die Miete nur ab Vertragsbeginn; jede spätere Änderung, auch vorab vereinbarte Staffelstufen und Indexanpassungen, ist eine Mietanpassung in PROJ-7 | Klare Trennung wie im Datenmodell („vorab hinterlegte Staffeln sind geplante Anpassungen“); eine einzige Stelle für Mietänderungen | 2026-11-27 |
| Mietbestandteile: Kaltmiete (Pflicht), Betriebs- und Heizkosten-Vorauszahlung je mit Schalter „Pauschale“, beliebig viele frei benannte Zuschläge | Deckt die üblichen Fälle bei Eigentumswohnungen ab; Pauschalen werden in PROJ-15 nicht abgerechnet | 2026-11-27 |
| Laufzeit nur Mietbeginn und optionales Mietende; Status (künftig/aktiv/beendet) wird aus den Daten berechnet; keine Kündigungsverwaltung | Schlank; Kündigungsfristen sind kein Ziel des MVP | 2026-11-27 |
| Je Wohnung keine zeitliche Überschneidung von Verträgen – Speichern wird abgelehnt, nicht nur gewarnt | Mieteinnahmen je Wohnung und Jahr müssen eindeutig sein; höchstens ein aktiver Vertrag je Wohnung (Datenmodell) | 2026-11-27 |
| Indexmiete mit optionalem Ausgangsmonat und Indexstand; in PROJ-6 wird nichts berechnet | Grundlage für die Indexanpassung in PROJ-7 | 2026-11-27 |
| Kaution: Betrag, Art, erhalten am, Textfeld Kautionskonto, Rückzahlung (Datum, Betrag), Einbehalt angezeigt; keine Raten, keine Zinsen | Beim Auszug muss klar sein, was geschuldet ist und wo das Geld liegt; das Textfeld Kautionskonto wünscht der Nutzer ausdrücklich | 2026-11-27 |
| Mieter werden im Vertrag nur ausgewählt, nicht neu angelegt; mindestens ein Mieter ist Pflicht | Eine Stelle zum Anlegen von Mietern (PROJ-5) mit Dubletten-Rückfrage; ein Vertrag ohne Mieter ergibt keinen Sinn | 2026-11-27 |
| Liste zeigt aktive und künftige Verträge, „Beendete anzeigen“ blendet beendete ein | Gleiche Bedienung wie „Verkaufte anzeigen“ bei den Wohnungen | 2026-11-27 |
| PROJ-6 liefert alle an PROJ-6 verschobenen Teile von PROJ-3 und PROJ-5: Spalten, Registerkarten „Verträge“, Filter „Ehemalige anzeigen“, Löschschutz | So zugesagt in PROJ-3 und PROJ-5; erst mit Verträgen sinnvoll | 2026-11-27 |
| Zusätzlich zu Mietbeginn/-ende „von mir vermietet ab/bis“; Status, Überschneidung und Miete beziehen sich auf diesen Vermietungszeitraum | Wohnungen werden oft vermietet gekauft oder verkauft; die Einnahmen gehören dem Nutzer nur in seiner Eigentumszeit, der ursprüngliche Mietbeginn bleibt trotzdem dokumentiert | 2026-11-27 |
| Vermietungszeitraum außerhalb der Eigentumszeit der Wohnung ist nur ein Hinweis, keine Sperre | Übergangs- und Verkaufsdaten können unvollständig oder vorläufig sein | 2026-11-27 |
| Verträge dürfen mit deutlicher Rückfrage gelöscht werden, auch beendete | Fehleingaben müssen korrigierbar sein; die Rückfrage rät bei beendeten Verträgen zum Behalten | 2026-11-27 |
| Konflikt beim gleichzeitigen Bearbeiten wird erkannt statt „letzter gewinnt“ | Gleiches Verhalten wie bei Wohnungen und Mietern | 2026-11-27 |
| Wohnungsliste zeigt die Gesamtmiete/Monat des aktiven Vertrags, die Registerkarte „Verträge“ die Kaltmiete je Vertrag | Wunsch des Nutzers beim Review: in der Übersicht zählt, was monatlich insgesamt eingeht | 2026-11-27 |
| Grenzen: Kaltmiete > 0, Monatsbeträge ≤ 99.999,99 €, Kaution ≤ 999.999,99 €; Zuschlags-Bezeichnung ≤ 50, Kautionskonto ≤ 200, Notiz ≤ 1.000 Zeichen | Großzügig für Eigentumswohnungen, verhindert Tippfehler und unbegrenzte Eingaben | 2026-11-27 |
| Ehemalig ist ein Mieter mit Verträgen, aber ohne aktiven oder künftigen; Mieter ohne Vertrag werden immer angezeigt | Neu angelegte Mieter sollen vor dem Vertragsabschluss nicht verschwinden | 2026-11-27 |
| Vercel Hobby ohne AVV bleibt auch mit Miet- und Kautionsdaten einschließlich Kautionskonto (Ausnahme vom 2026-11-15 erneut bestätigt) | Eigenbetrieb; Wechsel auf Vercel Pro vor dem Angebot an Dritte (`docs/pflichtschritte.md` Stufe 4) | 2026-11-27 |
