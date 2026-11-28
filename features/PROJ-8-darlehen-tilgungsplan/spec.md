# PROJ-8: Darlehen & Tilgungsplan

## Abhängigkeiten
- Benötigt: PROJ-1 (Benutzerkonto & Login) – jedes Darlehen gehört genau einem Konto; Kontolöschung löscht alles mit
- Benötigt: PROJ-2 (App-Rahmen & Navigation) – Bereich „Darlehen“ (`/darlehen`), Seitenmuster Liste/Detail mit Registerkarten, Werkzeugleiste, Statusleiste, Rückfrage bei ungespeicherten Änderungen, Warnfarbe für „Abweichung Restschuld“ (`docs/design-system.md`)
- Wird genutzt von: PROJ-9 (Darlehensverteilung – teilt Zins, Tilgung und Restschuld auf Wohnungen auf; fügt die Registerkarte „Wohnungen“ hinzu und verweigert das Löschen zugeordneter Darlehen), PROJ-10 (Export & Import), später eine Anlage-V-Jahresübersicht (siehe PROJ-4, Offene Fragen)

## User Stories
- Als Kleinvermieter möchte ich alle meine Darlehen mit Darlehensgeber, Betrag, Zins, Rate und Zinsbindung in einer Liste sehen, damit ich meine Finanzierung auf einen Blick habe.
- Als Kleinvermieter möchte ich je Darlehen einen berechneten Tilgungsplan mit Zinsen, Tilgung und Restschuld je Jahr und je Rate sehen, damit ich die Werte nicht mehr in Excel nachrechnen muss.
- Als Kleinvermieter möchte ich die Zinsmethode, den Ratenrhythmus und die Zinsverrechnung meiner Bank einstellen, damit die berechnete Restschuld um weniger als 1 € vom Bankauszug abweicht.
- Als Kleinvermieter möchte ich die Restschuld laut Bank zu einem Stichtag eintragen und die Abweichung zum berechneten Wert sehen, damit ich Fehler erkenne und der Plan ab dort mit dem Bankwert weiterrechnet.
- Als Bauherr möchte ich Teilauszahlungen, Bereitstellungszinsen und tilgungsfreie Anlaufzeiten erfassen, damit auch Neubau- und KfW-Darlehen richtig gerechnet werden.
- Als Kleinvermieter möchte ich Sondertilgungen und Konditionsänderungen (z. B. nach Ablauf der Zinsbindung) erfassen, damit der Plan meine tatsächliche Finanzierung abbildet.
- Als Kleinvermieter möchte ich je Jahr die Schuldzinsen des Darlehens ablesen, damit ich sie für die Anlage V habe.
- Als Kleinvermieter mit Privatdarlehen möchte ich auch Darlehen von Privatpersonen ohne festes Laufzeitende erfassen, damit alle meine Finanzierungen und ihre Zinsen an einem Ort stehen.
- Als Kleinvermieter möchte ich rechtzeitig sehen, wann eine Zinsbindung endet, damit ich die Anschlussfinanzierung nicht verpasse.

## Außerhalb des Umfangs
- Zuordnung eines Darlehens zu Wohnungen und Aufteilung von Zins, Tilgung und Restschuld (Fläche, Kaufpreis, feste Prozente) – PROJ-9
- Registerkarte „Darlehen“ im Wohnungsdetail und Löschschutz für Wohnungen mit Darlehen – PROJ-9
- Ratentilgungsdarlehen (feste Tilgung, sinkende Rate)
- Zinsansammlung (Zinsen werden nicht gezahlt, sondern der Restschuld zugeschlagen und am Ende zurückgezahlt) – kommt im eigenen Bestand nicht vor
- Bausparverträge, Lebensversicherungen und andere Tilgungsersatzprodukte beim endfälligen Darlehen – nur das Darlehen selbst wird erfasst
- Variable Darlehen mit automatischer Zinsanpassung an einen Referenzzins – Zinsänderungen werden als Konditionsänderung von Hand erfasst
- Verschieben von Fälligkeiten auf Bankarbeitstage (Wochenende, Feiertage)
- Gebühren, Disagio/Damnum, Schätz- und Bearbeitungskosten
- Vorfälligkeitsentschädigung (Berechnung); eine gezahlte Entschädigung kann vorerst nur in der Notiz stehen
- Umschuldung als eigener Vorgang – neues Darlehen anlegen, altes mit Sondertilgung über die Restschuld tilgen
- Abgleich mit Kontobuchungen (tatsächlich gezahlte Raten) – PROJ-12/PROJ-13
- Anlage-V-Übersicht über alle Darlehen und Wohnungen – späteres eigenes Feature; Export/Druck des Plans – PROJ-10
- Suche und Filter außer „Getilgte anzeigen“

## Acceptance Criteria

### Liste
- [ ] **AC-1** — Angenommen der Nutzer öffnet `/darlehen`, wenn er Darlehen hat, dann sieht er eine Tabelle mit Bezeichnung · Darlehensgeber · Art · Sollzins (aktuell) · Rate (aktuell) · aktuelle Restschuld · Zinsbindung bis · Hinweis, sortiert nach Bezeichnung.
- [ ] **AC-2** — Angenommen der Nutzer hat noch kein Darlehen, wenn er `/darlehen` öffnet, dann sieht er den grauen Hinweis „Noch keine Darlehen erfasst.“ mit dem Button „Neu…“.
- [ ] **AC-3** — Angenommen der Nutzer hat laufende und getilgte Darlehen (aktuelle Restschuld 0,00 €), wenn er die Liste öffnet, dann sieht er nur die laufenden; schaltet er „Getilgte anzeigen“ ein, erscheinen die getilgten zusätzlich ausgegraut mit dem Hinweis „getilgt“.
- [ ] **AC-4** — Angenommen die Liste wird angezeigt, wenn sie geladen ist, dann zeigt die Statusleiste Anzahl und Summe der aktuellen Restschulden der angezeigten Darlehen (z. B. „3 Darlehen · Restschuld 412.345,67 €“).
- [ ] **AC-5** — Angenommen ein Darlehen hat einen Hinweis, wenn die Liste angezeigt wird, dann steht in der Spalte „Hinweis“ je nach Fall „Zinsbindung endet am <Datum>“ (ab 6 Monaten vor Ablauf), „Abweichung zur Bank“ (AC-27), „Rate deckt die Zinsen nicht“ (AC-24) bzw. „Angaben unvollständig“ (AC-30); mehrere Hinweise erscheinen nacheinander.
- [ ] **AC-6** — Angenommen der Nutzer ist am Handy (unter `md`), wenn er die Liste öffnet, dann sieht er statt der Tabelle eine Kartenliste mit Bezeichnung, Darlehensgeber, aktueller Restschuld und Hinweis; Tippen öffnet das Detail.
- [ ] **AC-7** — Angenommen ein Darlehen in der Liste, wenn der Nutzer doppelklickt (am Handy tippt) oder es markiert und „Bearbeiten“ wählt, dann öffnet sich sein Detail unter `/darlehen/<id>`.

### Detail und Stammdaten
- [ ] **AC-8** — Angenommen der Nutzer wählt „Neu“ oder öffnet ein Darlehen, wenn das Detail erscheint, dann hat es die Registerkarten Allgemein · Konditionen · Auszahlungen · Ereignisse · Restschuld laut Bank · Tilgungsplan; die Kopfzeile zeigt die Bezeichnung (bei „Neu“ „Neues Darlehen“) mit Speichern / Abbrechen.
- [ ] **AC-9** — Angenommen die Registerkarte „Allgemein“, wenn der Nutzer sie bearbeitet, dann kann er Bezeichnung (Pflicht, max. 50 Zeichen, je Konto eindeutig), Darlehensgeber (optional; Bank oder Privatperson, max. 100 Zeichen), Darlehensnummer (optional), Art („Annuitätendarlehen“ – Standard – oder „Endfälliges Darlehen“), Darlehensbetrag laut Vertrag (Pflicht) und Notiz (optional) erfassen.
- [ ] **AC-10** — Angenommen die Registerkarte „Konditionen“, wenn der Nutzer sie bearbeitet, dann kann er erfassen: Sollzins % p. a. (Pflicht, bis 3 Nachkommastellen), Zinsmethode (30/360 – Standard –, act/360, act/365, act/act), Ratenrhythmus (monatlich – Standard –, vierteljährlich, halbjährlich, jährlich), Zinsverrechnung („mit jeder Rate“ – Standard –, „vierteljährlich“, „jährlich“), erste Zahlung am (Pflicht), Zinsbindung bis (optional), Bereitstellungszins % p. a. und „bereitstellungszinsfrei bis“ (beide optional), Sondertilgungslimit je Kalenderjahr in € oder % des Darlehensbetrags (optional). Nur beim Annuitätendarlehen zusätzlich: Rate in € (Pflicht) und Tilgungsbeginn (optional, Standard = erste Zahlung); nur beim endfälligen Darlehen zusätzlich: fällig am (optional – leer bedeutet „unbefristet“).
- [ ] **AC-11** — Angenommen ein Annuitätendarlehen, wenn der Nutzer statt einer Rate einen anfänglichen Tilgungssatz in % eingibt, dann wird die Rate als (Sollzins + Tilgungssatz) × Darlehensbetrag ÷ Raten je Jahr, kaufmännisch auf Cent gerundet, ins Feld „Rate“ eingetragen; der Nutzer kann sie überschreiben. Gespeichert wird nur die Rate.
- [ ] **AC-12** — Angenommen die Registerkarte „Auszahlungen“, wenn der Nutzer Auszahlungen mit Datum und Betrag hinzufügt, ändert oder entfernt, dann erscheinen sie nach Datum sortiert mit Summe und „noch nicht ausgezahlt“ (Darlehensbetrag minus Summe); bei einer Vollauszahlung genügt eine Zeile.
- [ ] **AC-13** — Angenommen die Registerkarte „Ereignisse“, wenn der Nutzer ein Ereignis hinzufügt, dann wählt er „Sondertilgung“ (Datum, Betrag) oder „Konditionsänderung“ (gültig ab, neuer Sollzins und/oder neue Rate, optional neue „Zinsbindung bis“); die Ereignisse erscheinen nach Datum sortiert und lassen sich ändern und entfernen.
- [ ] **AC-14** — Angenommen die Registerkarte „Restschuld laut Bank“, wenn der Nutzer einen Stichtag mit Datum und Restschuld hinzufügt, dann erscheint er nach Datum sortiert mit berechneter Restschuld und Abweichung (AC-27); Stichtage lassen sich ändern und entfernen.
- [ ] **AC-15** — Angenommen der Nutzer hat im Detail etwas geändert, wenn er „Speichern“ wählt, dann werden Stammdaten, Konditionen, Auszahlungen, Ereignisse und Stichtage gemeinsam gespeichert, die Statusleiste meldet „Darlehen gespeichert.“ und bei „Neu“ wechselt die Adresse auf `/darlehen/<id>`; „Abbrechen“ verwirft alle ungespeicherten Änderungen nach Rückfrage. Verlassen mit ungespeicherten Änderungen löst die Rückfrage des Rahmens aus.

### Prüfregeln beim Speichern
- [ ] **AC-16** — Angenommen der Nutzer speichert, wenn eine der folgenden Regeln verletzt ist, dann wird nicht gespeichert und das betroffene Feld bzw. die Zeile zeigt einen Fehler: Pflichtfeld leer · Bezeichnung schon vergeben · Darlehensbetrag nicht über 0 oder über 10.000.000 € · Sollzins oder Bereitstellungszins unter 0 % oder über 20 % · Rate nicht über 0 · ein Datum außerhalb 1950–2100 · Summe der Auszahlungen über dem Darlehensbetrag · eine Auszahlung, Sondertilgung oder Rate nicht über 0 · erste Zahlung nicht nach der ersten Auszahlung · Tilgungsbeginn vor der ersten Zahlung · „fällig am“ nicht nach der ersten Zahlung · „Zinsbindung bis“ vor der ersten Auszahlung · eine Restschuld laut Bank unter 0 · zwei Stichtage oder zwei Konditionsänderungen am selben Datum · ein Ereignis oder Stichtag vor der ersten Auszahlung (Ausnahme AC-29) · Konditionsänderung ohne neuen Zins und ohne neue Rate.

### Berechnung des Tilgungsplans
- [ ] **AC-17** — Angenommen ein Annuitätendarlehen, wenn der Plan berechnet wird, dann ist jede Zahlung ab dem Tilgungsbeginn die Rate; ihr Zinsanteil ist der seit der letzten Zahlung aufgelaufene Zins auf die Restschuld, ihr Tilgungsanteil Rate minus Zinsanteil. Zahlungen vor dem Tilgungsbeginn (tilgungsfreie Anlaufzeit, Bauphase) bestehen nur aus den aufgelaufenen Zinsen und Bereitstellungszinsen; die Restschuld bleibt gleich.
- [ ] **AC-18** — Angenommen ein endfälliges Darlehen, wenn der Plan berechnet wird, dann besteht jede Zahlung nur aus den aufgelaufenen Zinsen; am Datum „fällig am“ wird zusätzlich die gesamte Restschuld getilgt und der Plan endet. Ohne „fällig am“ (unbefristet) laufen die Zinszahlungen bis zum Planende nach AC-37 weiter; die Rückzahlung wird, sobald sie feststeht, als Sondertilgung erfasst bzw. „fällig am“ nachgetragen.
- [ ] **AC-19** — Angenommen eine Zinsmethode ist gewählt, wenn Zinsen für einen Zeitraum berechnet werden, dann gilt: 30/360 – jeder Monat zählt 30 Tage, das Jahr 360 (ein ganzer Monatszeitraum ergibt genau 1/12 Jahreszins, auch der Februar); act/360 – tatsächliche Tage ÷ 360; act/365 – tatsächliche Tage ÷ 365; act/act – tatsächliche Tage ÷ tatsächliche Tage des jeweiligen Jahres (365 oder 366, bei Zeiträumen über den Jahreswechsel je Jahr anteilig). Der Zins je Zahlung bzw. Verrechnung wird kaufmännisch auf Cent gerundet.
- [ ] **AC-20** — Angenommen „erste Zahlung am“ und Ratenrhythmus sind erfasst, wenn die Fälligkeiten berechnet werden, dann folgen die Zahlungen im Rhythmus auf demselben Tag des Monats; ist der erste Zahlungstag der letzte Tag seines Monats oder gibt es den Tag im Monat nicht (z. B. 31.), gilt jeweils der letzte Tag des Monats. Wochenenden und Feiertage verschieben nichts. Der erste Zeitraum (Auszahlung bis erste Zahlung) wird mit seinen tatsächlichen Zinstagen nach der Zinsmethode gerechnet.
- [ ] **AC-21** — Angenommen die Zinsverrechnung ist „vierteljährlich“ oder „jährlich“, wenn der Plan berechnet wird, dann laufen die Zinsen zwischen den Verrechnungsterminen (Quartals- bzw. Jahresende) auf und werden erst zum Termin belastet; die Raten dazwischen mindern die Restschuld in voller Höhe. Bei „mit jeder Rate“ wird der Zins mit jeder Zahlung verrechnet.
- [ ] **AC-22** — Angenommen Teilauszahlungen und ein Bereitstellungszins sind erfasst, wenn der Plan berechnet wird, dann erhöht jede Auszahlung ab ihrem Datum die Restschuld, Sollzinsen laufen nur auf den ausgezahlten Betrag und Bereitstellungszinsen auf den noch nicht ausgezahlten Betrag ab „bereitstellungszinsfrei bis“ (ohne Datum ab Vertragsbeginn = erste Auszahlung) bis zur letzten Auszahlung; sie werden zusammen mit den Sollzinsen fällig, aber getrennt ausgewiesen.
- [ ] **AC-23** — Angenommen Ereignisse sind erfasst, wenn der Plan berechnet wird, dann mindert eine Sondertilgung die Restschuld an ihrem Datum (Zinsen davor auf die alte, danach auf die neue Restschuld); eine Konditionsänderung gilt für Zinsen ab ihrem Datum und für die neue Rate ab der ersten Zahlung an oder nach ihrem Datum. Am selben Tag gilt die Reihenfolge: Auszahlung → Konditionsänderung → Zahlung → Sondertilgung → Stichtag laut Bank.
- [ ] **AC-24** — Angenommen die Rate deckt ab dem Tilgungsbeginn die Zinsen einer Zahlung nicht, wenn der Plan berechnet wird, dann ist der Tilgungsanteil negativ, die Restschuld steigt entsprechend und Plan, Detail und Liste zeigen den Hinweis „Rate deckt die Zinsen nicht“ mit dem ersten betroffenen Datum.
- [ ] **AC-25** — Angenommen die Restschuld wird durch eine Rate kleiner als die Rate, wenn diese letzte Zahlung berechnet wird, dann ist sie eine Schlussrate aus Restschuld plus Zinsen und der Plan endet bei genau 0,00 €; eine Sondertilgung über der Restschuld wird auf die Restschuld begrenzt (Hinweis „Sondertilgung auf die Restschuld begrenzt“) und spätere Ereignisse und Zahlungen entfallen mit dem Hinweis „Ereignisse nach der vollständigen Tilgung werden ignoriert“.
- [ ] **AC-26** — Angenommen die Summe der Sondertilgungen eines Kalenderjahres übersteigt das erfasste Sondertilgungslimit, wenn der Plan angezeigt wird, dann rechnet er trotzdem mit allen Sondertilgungen und zeigt den Hinweis „Sondertilgungslimit <Jahr> überschritten“; ohne Limit gibt es keine Prüfung.

### Stichtage laut Bank (Ankerpunkte)
- [ ] **AC-27** — Angenommen ein Stichtag mit Restschuld laut Bank ist erfasst, wenn der Plan berechnet wird, dann zeigt er am Stichtag berechnete Restschuld, Bankwert und Abweichung (Bank minus berechnet) und rechnet ab dem Stichtag mit dem Bankwert weiter; ab einer Abweichung von 1,00 € ist die Abweichung in der Warnfarbe hervorgehoben und das Darlehen zeigt den Hinweis „Abweichung zur Bank“, darunter ist sie nur als Zahl sichtbar.
- [ ] **AC-28** — Angenommen mehrere Stichtage, wenn der Plan berechnet wird, dann wird jeder gegen die Rechnung seit dem vorherigen Stichtag (bzw. seit der ersten Auszahlung) verglichen; der Hinweis „Abweichung zur Bank“ bezieht sich nur auf den jüngsten Stichtag mit Abweichung ≥ 1,00 €.
- [ ] **AC-29** — Angenommen der Nutzer kennt die Historie eines alten Darlehens nicht und setzt in „Konditionen“ den Schalter „Berechnung ab erstem Stichtag laut Bank“, wenn der Plan berechnet wird, dann beginnt er am ersten Stichtag mit dessen Restschuld; Auszahlungen sind dann nicht Pflicht, Ereignisse vor diesem Stichtag sind nicht erlaubt (AC-16), das Jahr des Stichtags ist als „unvollständig – Werte erst ab <Datum>“ gekennzeichnet und frühere Jahre erscheinen nicht.

### Anzeige des Plans
- [ ] **AC-30** — Angenommen es fehlt eine für den Plan nötige Angabe (Darlehensbetrag, Sollzins, erste Zahlung, beim Annuitätendarlehen die Rate, mindestens eine Auszahlung bzw. bei AC-29 ein Stichtag), wenn der Nutzer die Registerkarte „Tilgungsplan“ öffnet, dann sieht er statt des Plans den grauen Hinweis „Für den Tilgungsplan fehlen: <Felder>“; Liste und Detail zeigen „Angaben unvollständig“, Speichern bleibt möglich.
- [ ] **AC-31** — Angenommen alle Angaben liegen vor, wenn der Nutzer die Registerkarte „Tilgungsplan“ öffnet, dann sieht er oben: aktuelle Restschuld heute, Restschuld zum Ende der Zinsbindung (falls erfasst), voraussichtliches Laufzeitende (Datum der Restschuld 0,00 € bzw. „fällig am“; beim unbefristeten endfälligen Darlehen „unbefristet“), Summe der Zinsen bisher und Summe der Zinsen bis zum Laufzeitende.
- [ ] **AC-32** — Angenommen der Plan wird angezeigt, wenn er geladen ist, dann zeigt die Jahresansicht eine Zeile je Kalenderjahr mit Jahr · Auszahlungen · Sollzinsen · Bereitstellungszinsen · Schuldzinsen gesamt (Summe beider) · Tilgung · Sondertilgung · Restschuld 31.12. (im Endjahr am Endtag), von der ersten Auszahlung bis zum Laufzeitende; alle Beträge auf den Cent für das ganze Darlehen.
- [ ] **AC-33** — Angenommen die Jahresansicht, wenn der Nutzer eine Jahreszeile aufklappt, dann sieht er die einzelnen Vorgänge des Jahres in Reihenfolge (AC-23): Zahlungen mit Datum · Zahlung · Zinsanteil · Tilgungsanteil · Restschuld sowie Auszahlungen, Sondertilgungen, Konditionsänderungen, Zinsverrechnungen und Stichtage als eigens gekennzeichnete Zeilen (Stichtage mit Bankwert und Abweichung).
- [ ] **AC-34** — Angenommen der Plan wird angezeigt, wenn er geladen ist, dann ist die Zeile des aktuellen Jahres hervorgehoben und in den sichtbaren Bereich gescrollt; Jahre und Vorgänge nach dem heutigen Datum sind als „geplant“ erkennbar.
- [ ] **AC-35** — Angenommen der Nutzer ändert Eingaben auf einer anderen Registerkarte, wenn er zur Registerkarte „Tilgungsplan“ wechselt, dann zeigt der Plan sofort das Ergebnis mit den aktuellen, auch noch ungespeicherten Eingaben.
- [ ] **AC-36** — Angenommen der Nutzer ist am Handy (unter `md`), wenn er den Plan öffnet, dann zeigt die Jahresansicht nur Jahr · Schuldzinsen gesamt · Tilgung (inkl. Sondertilgung) · Restschuld; Tippen auf eine Zeile zeigt alle Werte und die Vorgänge des Jahres.
- [ ] **AC-37** — Angenommen ein Plan erreicht 50 Jahre nach der ersten Auszahlung (bzw. dem ersten Stichtag) keine Restschuld 0,00 €, wenn er berechnet wird, dann endet er dort mit dem Hinweis „Mit dieser Rate wird das Darlehen nicht in 50 Jahren getilgt“; beim endfälligen Darlehen ohne „fällig am“ lautet der Hinweis stattdessen „Unbefristet – Plan zeigt 50 Jahre“.

### Aktuelle Werte und Zinsbindung
- [ ] **AC-38** — Angenommen heute ist ein bestimmter Tag, wenn Liste, Detail oder Plan die aktuelle Restschuld zeigen, dann ist es die Restschuld nach allen Vorgängen bis einschließlich heute; Sollzins und Rate in der Liste sind die heute geltenden Werte nach Konditionsänderungen.
- [ ] **AC-39** — Angenommen „Zinsbindung bis“ liegt höchstens 6 Monate in der Zukunft, wenn Liste oder Detail angezeigt werden, dann erscheint der Hinweis „Zinsbindung endet am <Datum>“; eine Konditionsänderung mit neuer „Zinsbindung bis“ ab einem Datum bis einschließlich heute ersetzt das alte Datum, liegt sie in der Zukunft, gilt der Hinweis weiter, bis ihr Datum erreicht ist.

### Löschen, gleichzeitiges Bearbeiten, Rahmen
- [ ] **AC-40** — Angenommen der Nutzer wählt bei einem Darlehen „Löschen“, wenn er die Rückfrage („Darlehen <Bezeichnung> endgültig löschen? Auszahlungen, Ereignisse und Stichtage werden mitgelöscht. Getilgte Darlehen bleiben besser erhalten.“) bestätigt, dann ist das Darlehen mit allen zugehörigen Einträgen endgültig gelöscht, die Liste wird angezeigt und die Statusleiste meldet „Darlehen gelöscht.“; bei „Abbrechen“ bleibt alles unverändert.
- [ ] **AC-41** — Angenommen das Darlehen wurde nach dem Öffnen an anderer Stelle (anderes Gerät oder Tab) geändert, wenn der Nutzer speichert, dann wird nichts überschrieben und ein Meldungsfenster zeigt „Dieses Darlehen wurde inzwischen an anderer Stelle geändert.“ mit „Neu laden“ (Eingaben verwerfen, aktuellen Stand anzeigen) und „Abbrechen“ (Eingaben bleiben im Formular stehen).
- [ ] **AC-42** — Angenommen PROJ-8 ist gebaut, wenn der Nutzer angemeldet ist, dann ist der Bereich „Darlehen“ nicht mehr ausgegraut, `/darlehen` zeigt die Liste, und Neu / Bearbeiten / Löschen / Aktualisieren in Werkzeugleiste und Menü wirken auf die Darlehen (Bearbeiten und Löschen nur verfügbar, wenn ein Darlehen markiert bzw. geöffnet ist).

### Datenschutz (aus der Datenschutzprüfung)
- [ ] **AC-43** — Angenommen ein Nutzer ruft `/darlehen/<id>` eines Darlehens eines anderen Nutzers oder eines nicht existierenden Darlehens auf, wenn die Seite lädt, dann sieht er „Diese Seite gibt es nicht.“ und keinerlei Daten des fremden Darlehens; auch direkte Datenzugriffe auf fremde Darlehen, Auszahlungen, Ereignisse und Stichtage liefern nichts und ändern nichts (Art. 5 Abs. 1 lit. f, Art. 32 DSGVO).
- [ ] **AC-44** — Angenommen ein Nutzer löscht sein Konto (PROJ-1), wenn die Löschung abgeschlossen ist, dann sind alle seine Darlehen samt Auszahlungen, Ereignissen und Stichtagen sofort und endgültig gelöscht (Art. 17 DSGVO).
- [ ] **AC-45** — Angenommen der Nutzer will eine Angabe korrigieren oder entfernen, wenn er ein optionales Feld leert (z. B. Darlehensgeber, Darlehensnummer, Notiz) oder eine Zeile entfernt und speichert, dann ist der alte Wert nicht mehr gespeichert (Art. 16, Art. 5 Abs. 1 lit. c DSGVO).
- [ ] **AC-46** — Angenommen ein Darlehen ist geöffnet, wenn Adresszeile und Browser-Tab-Titel angezeigt werden, dann enthält die Adresse nur die Datensatz-ID und der Tab-Titel nur „WohnWerk – Darlehen“ – Bezeichnung, Darlehensgeber und Darlehensnummer erscheinen nur in der Titelleiste im Fenster (Art. 25 DSGVO; app-shell).
- [ ] **AC-47** — Angenommen beim Speichern, Laden oder Berechnen eines Darlehens tritt ein Fehler auf, wenn er protokolliert wird, dann enthält das Protokoll nur Bereich, Datensatz-ID und Fehlerart, keine Eingabewerte (Darlehensgeber, Darlehensnummer, Beträge, Zinssätze, Notiz) (Art. 5 Abs. 1 lit. c DSGVO).

## Edge Cases
- **EC-1** — Angenommen das Darlehen wurde auf einem anderen Gerät gelöscht, wenn der Nutzer es im offenen Detail speichert oder aktualisiert, dann sieht er „Diese Seite gibt es nicht.“ mit „Zu den Darlehen“; es entsteht kein neues Darlehen.
- **EC-2** — Angenommen der Nutzer klickt beim Anlegen mehrfach schnell auf „Speichern“ oder die Anfrage wird wiederholt, wenn die Speicherung verarbeitet wird, dann entsteht genau ein Darlehen mit genau einem Satz Auszahlungen, Ereignisse und Stichtage.
- **EC-3** — Angenommen die Verbindung bricht beim Speichern ab, wenn die Anfrage fehlschlägt, dann bleiben alle Eingaben aller Registerkarten stehen, der Zustand bleibt „ungespeichert“, ein Meldungsfenster bittet, es erneut zu versuchen, und es ist nichts teilweise gespeichert (nicht Stammdaten ohne Ereignisse o. Ä.).
- **EC-4** — Angenommen alle Auszahlungen und die erste Zahlung liegen in der Zukunft (Darlehen zugesagt, noch nicht ausgezahlt), wenn Liste und Plan angezeigt werden, dann ist die aktuelle Restschuld 0,00 €, das Darlehen gilt **nicht** als getilgt (bleibt in der Liste) und alle Vorgänge sind „geplant“.
- **EC-5** — Angenommen der Darlehensbetrag ist noch nicht vollständig ausgezahlt und der Tilgungsbeginn ist erreicht, wenn der Plan berechnet wird, dann läuft die Annuität auf den ausgezahlten Betrag und der Hinweis „Noch <Betrag> nicht ausgezahlt“ erscheint im Plan; spätere Auszahlungen erhöhen die Restschuld, die Rate bleibt bis zu einer Konditionsänderung gleich.
- **EC-6** — Angenommen ein Stichtag fällt auf einen Zahlungstag, wenn der Plan rechnet, dann gilt der Bankwert als Restschuld **nach** der Zahlung dieses Tages (AC-23).
- **EC-7** — Angenommen der Sollzins ist 0 % (z. B. Förder- oder Familiendarlehen), wenn der Plan berechnet wird, dann ist jede Zahlung reine Tilgung und es entstehen keine Zinsen und keine Fehler.
- **EC-8** — Angenommen die erste Auszahlung ist am 15.3. und die erste Zahlung am 30.4. bei 30/360, wenn der erste Zinsbetrag berechnet wird, dann zählt der Zeitraum 45 Zinstage; bei einer Auszahlung am 31. eines Monats zählt sie wie der 30.
- **EC-9** — Angenommen der Nutzer ändert nachträglich Sollzins, Zinsmethode oder eine Auszahlung eines Darlehens, für das Jahre vergangen sind, wenn der Plan angezeigt wird, dann wird er vollständig neu berechnet, auch rückwirkend (keine gespeicherten Planwerte); bestehende Stichtage zeigen danach die neuen Abweichungen.
- **EC-10** — Angenommen der Nutzer stellt die Art von „Annuitätendarlehen“ auf „Endfälliges Darlehen“ um oder umgekehrt, wenn er speichert, dann werden die nicht mehr geltenden Felder geleert (Rate und Tilgungsbeginn bzw. „fällig am“).
- **EC-11** — Angenommen ein Darlehen wird vollständig getilgt und der Nutzer erfasst danach eine Auszahlung (Fehleingabe), wenn der Plan berechnet wird, dann greift AC-25: Vorgänge nach der vollständigen Tilgung werden ignoriert und ein Hinweis nennt sie.
- **EC-12** — Angenommen ein Plan mit 40 Jahren monatlicher Zahlungen, 30 Ereignissen und 40 Stichtagen, wenn der Nutzer eine Eingabe ändert und zur Registerkarte „Tilgungsplan“ wechselt, dann ist der Plan auf einem Mittelklasse-Smartphone (gemessen mit 4-facher CPU-Drosselung in den Browser-Entwicklerwerkzeugen) in höchstens 1 Sekunde aktualisiert.

## Technische Anforderungen (optional)
- Beträge exakt auf den Cent (keine Gleitkomma-Rundungsfehler); Grundlage für Erfolgskriterium 2: höchstens 1 € Abweichung zur Restschuld laut Bank (AC-19, AC-21, AC-27).
- Der Plan wird immer frisch aus den erfassten Daten berechnet, nicht gespeichert (Datenmodell: „Berechnet, nicht gespeichert“).
- Datenmenge laut PRD: ≤ 20 Darlehen je Nutzer, je Darlehen bis ~600 Zahlungen; Leistung siehe EC-12.
- Das Datenmodell sieht bisher „Zins- oder Ratenänderung“ als getrennte Ereignisse vor; mit PROJ-8 werden sie zur Konditionsänderung, dazu kommen Auszahlungen – `/architecture` passt `docs/data-model.md` an.

## Offene Fragen
- [ ] Verrechnung bei „vierteljährlich“/„jährlich“ (AC-21) beim ersten Abgleich mit einem echten Kontoauszug prüfen – Banken unterscheiden sich darin, ob Raten zwischen den Terminen sofort tilgen.
- [ ] Rundung des Zinses je Zahlung (kaufmännisch auf Cent) gegen die eigenen Bankauszüge prüfen; falls eine Bank abschneidet statt rundet, per `/refine` als Einstellung ergänzen.

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Arten: Annuitätendarlehen (mit optionaler tilgungsfreier Anlaufzeit über „Tilgungsbeginn“) und endfälliges Darlehen; kein Ratentilgungsdarlehen; Bauspar-/Tilgungsersatzprodukte nicht | Deckt Bank- und KfW-Kredite des Zielbilds ab; Ratentilgung ist bei Wohnungsfinanzierung selten | 2026-11-28 |
| Vier Zinsmethoden je Darlehen (30/360, act/360, act/365, act/act), Standard 30/360 | Methode der Bank nachbilden, damit die Restschuld < 1 € abweicht (PRD) | 2026-11-28 |
| Ratenrhythmus (monatlich bis jährlich) und Zinsverrechnung (mit jeder Rate, vierteljährlich, jährlich) als getrennte Felder | Manche Banken belasten Zinsen seltener als die Rate fließt; sonst bleibt eine Restschuld-Abweichung | 2026-11-28 |
| Teilauszahlungen und Bereitstellungszinsen werden erfasst; Bereitstellungszinsen getrennt ausgewiesen | Neubau-/Bauherrendarlehen im eigenen Bestand; Bereitstellungszinsen sind ebenfalls Schuldzinsen für die Anlage V | 2026-11-28 |
| Stichtage laut Bank vergleichen **und** setzen den Plan neu auf; Warnung ab 1,00 € Abweichung | Rundungsdifferenzen summieren sich nicht; Erfolgskriterium 2 wird sichtbar geprüft | 2026-11-28 |
| Alte Darlehen können ab dem ersten Stichtag gerechnet werden, ohne Auszahlungshistorie | Für ältere Darlehen fehlen oft die frühen Unterlagen | 2026-11-28 |
| Eine Ereignisart „Konditionsänderung“ (Zins und/oder Rate, optional neue Zinsbindung) statt getrennter Zins- und Ratenänderung | Bei Prolongation ändern sich meist beide; eine Eingabe statt zwei | 2026-11-28 |
| Feld „Zinsbindung bis“ mit Hinweis 6 Monate vor Ablauf | Anschlussfinanzierung rechtzeitig angehen | 2026-11-28 |
| Umschuldung = neues Darlehen + Sondertilgung über die Restschuld beim alten | Kein eigener Vorgang nötig; beide Darlehen bleiben nachvollziehbar | 2026-11-28 |
| Sondertilgungslimit optional, Überschreitung nur als Hinweis | WohnWerk kennt Vertragsdetails nicht; rechnet trotzdem mit dem, was tatsächlich gezahlt wurde | 2026-11-28 |
| Jahresansicht als Standard, je Jahr aufklappbar bis zur einzelnen Rate; Schuldzinsen gesamt (Soll- + Bereitstellungszinsen) für das ganze Darlehen | Jahreswerte für die Steuer, Raten für den Abgleich mit der Bank; Aufteilung auf Wohnungen macht PROJ-9 | 2026-11-28 |
| Zins je Zahlung kaufmännisch auf Cent gerundet | Übliches Vorgehen der Banken | 2026-11-28 |
| Rate in € wird gespeichert; Tilgungssatz nur als Eingabehilfe | Die Rate steht im Vertrag und auf dem Kontoauszug; aus dem Tilgungssatz gerechnete Raten weichen oft um einen Cent ab | 2026-11-28 |
| Pflichtfeld „erste Zahlung am“, Folgezahlungen am selben Tag, Monatsende bleibt Monatsende, keine Verschiebung auf Bankarbeitstage | Banken rechnen mit dem Sollfälligkeitstag | 2026-11-28 |
| Deckt die Rate die Zinsen nicht, wird mit negativer Tilgung weitergerechnet und gewarnt | Zeigt transparent, was tatsächlich passiert, statt Zinsen zu verstecken | 2026-11-28 |
| Liste wie bei den Wohnungen: getilgte Darlehen ausgeblendet mit „Getilgte anzeigen“, Löschen nur für Fehleingaben; Summe der Restschulden in der Statusleiste | 10 Jahre Nachvollziehbarkeit; einheitliche Bedienung | 2026-11-28 |
| Auszahlungen, Ereignisse und Stichtage werden mit dem Darlehen gemeinsam gespeichert (wie Hausgeld), nicht einzeln sofort (wie Mietanpassungen) | Ein Darlehen ist ein zusammenhängender Rechensatz; der Plan zeigt ungespeicherte Änderungen sofort | 2026-11-28 |
| Plan endet spätestens nach 50 Jahren | Verhindert endlose Pläne bei zu kleiner Rate | 2026-11-28 |
| Feld „Darlehensgeber“ statt „Bank“ (Bank oder Privatperson), optional | Privatdarlehen im eigenen Bestand | 2026-11-28 |
| „Fällig am“ beim endfälligen Darlehen optional (leer = unbefristet); Rückzahlung als Sondertilgung | Privatdarlehen laufen oft unbefristet und sind kündbar | 2026-11-28 |
| Keine Zinsansammlung; Privatdarlehen mit jährlicher Zinszahlung über Ratenrhythmus „jährlich“, zinslose über 0 % | Zinsansammlung kommt im eigenen Bestand nicht vor | 2026-11-28 |
