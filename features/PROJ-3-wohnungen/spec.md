# PROJ-3: Wohnungen

## Abhängigkeiten
- Benötigt: PROJ-1 (Benutzerkonto & Login) – jede Wohnung gehört genau einem Nutzer
- Benötigt: PROJ-2 (App-Rahmen & Navigation) – Bereich „Wohnungen“ (`/wohnungen`, Startseite), Seitenmuster Liste/Detail, Werkzeugleiste, Statusleiste, Rückfrage bei ungespeicherten Änderungen
- Wird genutzt von: PROJ-4 (Abschreibungsplan – liest die AfA-Eingaben), PROJ-6 (Mietverträge), PROJ-9 (Darlehensverteilung – Wohnfläche, Kaufpreis), PROJ-10 (Export & Import), PROJ-15 (Betriebskostenabrechnung – Jahresabrechnung)

## User Stories
- Als Kleinvermieter möchte ich alle meine Wohnungen in einer Liste sehen, damit ich meinen Bestand auf einen Blick habe.
- Als Kleinvermieter möchte ich eine Wohnung zunächst nur mit Bezeichnung und Anschrift anlegen und die übrigen Angaben später nachtragen, damit ich meinen Bestand schnell erfasst bekomme.
- Als Kleinvermieter möchte ich Objekt-, WEG-, Kauf- und AfA-Angaben je Wohnung pflegen, damit Abschreibung und Darlehensverteilung später darauf aufbauen können.
- Als Kleinvermieter möchte ich das monatliche Hausgeld mit Gültig-ab-Datum und die jährliche Abrechnung der WEG festhalten, damit ich Werbungskosten und spätere Nebenkostenabrechnungen belegen kann.
- Als Kleinvermieter möchte ich eine verkaufte Wohnung als verkauft markieren, ohne ihre Daten zu verlieren, damit die Steuerunterlagen der Vorjahre nachvollziehbar bleiben.
- Als Kleinvermieter möchte ich das Eigentumsverhältnis (Allein- oder Miteigentum, Anteile) festhalten, damit ich weiß, wem welcher Anteil gehört.
- Als Nutzer möchte ich, dass nur ich meine Wohnungen sehe und sie mit meinem Konto vollständig verschwinden.

## Außerhalb des Umfangs
- Berechnung des Abschreibungsplans, Jahresbeträge, Restwert und Plausibilitätsregeln zur AfA-Berechtigung (degressiv, § 7b) – PROJ-4; die Registerkarte „Abschreibungsplan“ ist hier ein Platzhalter
- Aufteilung des Hausgelds in umlagefähig / nicht umlagefähig je Monat und Aufteilung der Jahresabrechnung nach Kostenarten – PROJ-15
- Rücklagenzuführung je Monat (nur in der Jahresabrechnung)
- Mietverträge, Miete und Mieter je Wohnung (Spalten und Registerkarte „Verträge“) – PROJ-6
- Darlehen je Wohnung (Registerkarte „Darlehen“) – PROJ-9
- Verweigern des Löschens bei verknüpften Verträgen/Darlehen – umgesetzt mit PROJ-6 bzw. PROJ-9 (Grundsatz siehe AC-29)
- Suche und Filter außer „Verkaufte anzeigen“ (≤ 20 Wohnungen)
- WEG bzw. Verwaltung als eigene, wiederverwendbare Einträge – Angaben stehen an der Wohnung
- Dokumente / Dateianhänge (Kaufvertrag, Abrechnungen) – Nicht-Ziel im MVP
- Import aus Excel – PROJ-16; Export – PROJ-10

## Acceptance Criteria

### Liste
- [ ] **AC-1** — Angenommen der Nutzer hat noch keine Wohnung, wenn er den Bereich „Wohnungen“ öffnet, dann sieht er den grauen Hinweis „Noch keine Wohnungen erfasst“ mit dem Button „Neue Wohnung…“.
- [ ] **AC-2** — Angenommen der Nutzer hat Wohnungen, wenn er den Bereich „Wohnungen“ öffnet, dann sieht er eine Tabelle mit den Spalten Bezeichnung, Anschrift, Wohnfläche, aktuelles Hausgeld/Monat und Hinweis, sortiert nach Bezeichnung; ein Klick auf einen Spaltenkopf sortiert nach dieser Spalte (erneuter Klick kehrt die Richtung um).
- [ ] **AC-3** — Angenommen der Nutzer hat aktive und verkaufte Wohnungen, wenn er die Liste öffnet, dann sieht er nur die aktiven; schaltet er „Verkaufte anzeigen“ ein, erscheinen die verkauften zusätzlich ausgegraut mit dem Hinweis „verkauft“.
- [ ] **AC-4** — Angenommen die Liste wird angezeigt, wenn sie geladen ist, dann zeigt die Statusleiste die Anzahl der angezeigten Wohnungen (z. B. „4 Wohnungen“).
- [ ] **AC-5** — Angenommen der Nutzer ist am Handy (unter `md`), wenn er die Liste öffnet, dann sieht er statt der Tabelle eine Kartenliste mit Bezeichnung, Anschrift und Hinweis; Tippen öffnet das Detail.
- [ ] **AC-6** — Angenommen eine Wohnung in der Liste, wenn der Nutzer doppelklickt (am Handy tippt) oder sie markiert und „Bearbeiten“ wählt, dann öffnet sich ihr Detail unter `/wohnungen/<id>`.

### Anlegen
- [ ] **AC-7** — Angenommen der Nutzer wählt „Neu“ (Werkzeugleiste, Menü Datei → Neu… oder Leerzustand), wenn er Bezeichnung und Anschrift (Straße mit Hausnummer, PLZ, Ort) eingibt und speichert, dann ist die Wohnung angelegt, ihr Detail öffnet sich und die Statusleiste meldet „Wohnung gespeichert.“
- [ ] **AC-8** — Angenommen der Nutzer speichert eine neue oder bestehende Wohnung, wenn Bezeichnung, Straße, PLZ oder Ort fehlen, dann wird nicht gespeichert und unter jedem fehlenden Feld steht eine Fehlermeldung.
- [ ] **AC-9** — Angenommen der Nutzer hat bereits eine Wohnung „WE 03“, wenn er eine weitere Wohnung mit der Bezeichnung „WE 03“ speichert (Groß-/Kleinschreibung und Leerzeichen am Rand egal), dann wird nicht gespeichert und unter der Bezeichnung steht „Diese Bezeichnung gibt es schon.“

### Detail und Bearbeiten
- [ ] **AC-10** — Angenommen der Nutzer öffnet eine Wohnung, wenn das Detail angezeigt wird, dann zeigt die Kopfzeile „<Bezeichnung> – <Straße mit Hausnummer>“ und darunter die Registerkarten Allgemein · WEG · Kauf & AfA · Eigentum · Hausgeld · Abschreibungsplan.
- [ ] **AC-11** — Angenommen die Registerkarte „Allgemein“, wenn der Nutzer sie bearbeitet, dann kann er Bezeichnung, Anschrift, Lage/Etage, Wohnfläche (m²), Zimmer, Miteigentumsanteil (Text, z. B. „125,4/1000“), Nummer im Aufteilungsplan, Stellplatz/Keller (Text) und Notiz erfassen.
- [ ] **AC-12** — Angenommen die Registerkarte „WEG“, wenn der Nutzer sie bearbeitet, dann kann er Name der Wohnanlage, Verwaltung (Firmenname, Ansprechpartner, Telefon, E-Mail) sowie Grundbuch (Amtsgericht, Blatt) erfassen.
- [ ] **AC-13** — Angenommen die Registerkarte „Kauf & AfA“, wenn der Nutzer sie bearbeitet, dann kann er Kaufdatum, Übergang von Nutzen und Lasten, Kaufpreis, Anteil Grund und Boden (wahlweise in € oder %), Anschaffungsnebenkosten (eine Summe), Baujahr bzw. Fertigstellung, AfA-Modell (linear 2 %, linear 2,5 %, linear 3 %, degressiv § 7 Abs. 5a EStG) und Sonder-AfA § 7b (ja/nein) erfassen.
- [ ] **AC-14** — Angenommen Kaufpreis und Anteil Grund und Boden sind erfasst, wenn die Registerkarte „Kauf & AfA“ angezeigt wird, dann zeigt sie die Bemessungsgrundlage des Gebäudes = (Kaufpreis + Anschaffungsnebenkosten) × (1 − Grundanteil), wobei der Grundanteil bei Eingabe in € als Anteil am Kaufpreis gilt; fehlt eine der beiden Angaben, steht dort „–“.
- [ ] **AC-15** — Angenommen die Registerkarte „Abschreibungsplan“, wenn der Nutzer sie öffnet, dann sieht er den Hinweis, dass der Abschreibungsplan mit dem nächsten Ausbau folgt.
- [ ] **AC-16** — Angenommen der Nutzer hat im Detail etwas geändert, wenn er „Speichern“ wählt, dann werden alle Registerkarten gemeinsam gespeichert und die Statusleiste meldet „Wohnung gespeichert.“; wählt er „Abbrechen“, werden die Änderungen verworfen.
- [ ] **AC-17** — Angenommen der Nutzer hat ungespeicherte Änderungen, wenn er den Bereich wechselt, zurück navigiert oder sich abmeldet, dann fragt der Rahmen nach („Verwerfen“ / „Abbrechen“).
- [ ] **AC-18** — Angenommen einer Wohnung fehlt Wohnfläche, Kaufpreis, Anteil Grund und Boden, Übergang von Nutzen und Lasten oder AfA-Modell, wenn die Liste oder das Detail angezeigt wird, dann steht dort der Hinweis „Angaben unvollständig“ (im Detail mit den fehlenden Feldern); Speichern ist trotzdem möglich.

### Prüfregeln
- [ ] **AC-19** — Angenommen der Nutzer gibt Beträge ein, wenn er speichert, dann werden sie in deutscher Schreibweise („1.234,56“) mit höchstens 2 Nachkommastellen angenommen; negative Werte für Kaufpreis, Nebenkosten, Verkaufspreis und Hausgeld werden mit Feldfehler abgelehnt.
- [ ] **AC-20** — Angenommen der Nutzer gibt eine Wohnfläche ein, wenn sie 0 oder kleiner bzw. größer als 1.000 m² ist oder mehr als 2 Nachkommastellen hat, dann wird nicht gespeichert und das Feld zeigt einen Fehler.
- [ ] **AC-21** — Angenommen der Nutzer gibt den Anteil Grund und Boden ein, wenn er in € nicht kleiner als der Kaufpreis oder in % nicht zwischen 0 und 100 (ausschließlich 100) liegt, dann wird nicht gespeichert und das Feld zeigt einen Fehler.
- [ ] **AC-22** — Angenommen der Nutzer gibt Daten ein, wenn der Übergang von Nutzen und Lasten vor dem Kaufdatum oder das Verkaufsdatum vor dem Übergang liegt, oder das Baujahr außerhalb 1800 bis aktuelles Jahr + 3, dann wird nicht gespeichert und das betroffene Feld zeigt einen Fehler.
- [ ] **AC-23** — Angenommen der Nutzer gibt Texte ein, wenn die Bezeichnung länger als 50 Zeichen ist oder die E-Mail der Verwaltung keine gültige Adresse ist, dann wird nicht gespeichert und das Feld zeigt einen Fehler.

### Eigentum
- [ ] **AC-24** — Angenommen die Registerkarte „Eigentum“, wenn der Nutzer „Alleineigentum“ wählt, dann gibt es keine Miteigentümer; wählt er „Miteigentum“, erfasst er seinen eigenen Anteil in % und beliebig viele Miteigentümer mit Name und Anteil in %, und es wird nur gespeichert, wenn alle Anteile zusammen genau 100 % ergeben (sonst Fehler mit der aktuellen Summe).

### Hausgeld
- [ ] **AC-25** — Angenommen die Registerkarte „Hausgeld“, wenn der Nutzer eine Vorauszahlung mit „gültig ab“ und Monatsbetrag hinzufügt, dann erscheint sie in einer nach Datum sortierten Historie; das aktuelle Hausgeld (Liste, Detail) ist der Eintrag mit dem spätesten „gültig ab“, das nicht in der Zukunft liegt.
- [ ] **AC-26** — Angenommen die Registerkarte „Hausgeld“, wenn der Nutzer eine Jahresabrechnung hinzufügt, dann erfasst er Abrechnungsjahr, Ergebnis (Nachzahlung oder Rückzahlung) mit nicht negativem Betrag (0 € = ausgeglichen), Datum der Zahlung sowie optional Zuführung zur Erhaltungsrücklage und umlagefähige Kosten.
- [ ] **AC-27** — Angenommen es gibt für eine Wohnung schon eine Vorauszahlung mit demselben „gültig ab“ bzw. eine Jahresabrechnung für dasselbe Jahr, wenn der Nutzer einen weiteren solchen Eintrag speichert, dann wird er abgelehnt mit dem Hinweis, den bestehenden Eintrag zu bearbeiten; bestehende Einträge lassen sich bearbeiten und nach Rückfrage löschen.

### Verkauf und Löschen
- [ ] **AC-28** — Angenommen der Nutzer trägt bei einer Wohnung Verkaufsdatum (und optional Verkaufspreis) ein, wenn er speichert, dann gilt die Wohnung ab dem Verkaufsdatum als „verkauft“; alle Daten bleiben erhalten und bearbeitbar, und wird das Verkaufsdatum wieder entfernt, ist sie wieder aktiv.
- [ ] **AC-29** — Angenommen der Nutzer wählt bei einer Wohnung „Löschen“, wenn er die Rückfrage („Wohnung <Bezeichnung> endgültig löschen? Hausgeld, Jahresabrechnungen und Miteigentümer werden mitgelöscht. Verkaufte Wohnungen besser als verkauft markieren.“) bestätigt, dann ist die Wohnung mit allen zugehörigen Einträgen endgültig gelöscht, die Liste wird angezeigt und die Statusleiste meldet „Wohnung gelöscht.“; bei „Abbrechen“ bleibt alles unverändert. Grundsatz für spätere Features: Hängen Mietverträge oder Darlehenszuordnungen an der Wohnung, wird das Löschen verweigert (umgesetzt mit PROJ-6 / PROJ-9).

### Gleichzeitiges Bearbeiten
- [ ] **AC-30** — Angenommen die Wohnung wurde nach dem Öffnen an anderer Stelle (anderes Gerät oder Tab) geändert, wenn der Nutzer speichert, dann wird nichts überschrieben und ein Meldungsfenster zeigt „Diese Wohnung wurde inzwischen an anderer Stelle geändert.“ mit „Neu laden“ (Eingaben verwerfen, aktuellen Stand anzeigen) und „Abbrechen“ (Eingaben bleiben im Formular stehen).

### Rahmen
- [ ] **AC-31** — Angenommen PROJ-3 ist gebaut, wenn der Nutzer angemeldet ist, dann ist der Bereich „Wohnungen“ nicht mehr ausgegraut, `/wohnungen` zeigt die Liste statt der Übergangsseite, und Neu / Bearbeiten / Löschen / Aktualisieren in Werkzeugleiste und Menü wirken auf die Wohnungen (Bearbeiten und Löschen nur verfügbar, wenn eine Wohnung markiert bzw. geöffnet ist).

### Datenschutz (aus der Datenschutzprüfung)
- [ ] **AC-32** — Angenommen ein Nutzer ruft `/wohnungen/<id>` einer Wohnung eines anderen Nutzers oder einer nicht existierenden Wohnung auf, wenn die Seite lädt, dann sieht er „Diese Seite gibt es nicht.“ und keinerlei Daten der fremden Wohnung; auch direkte Datenzugriffe auf fremde Wohnungen, Hausgeld-Einträge, Jahresabrechnungen und Miteigentümer liefern nichts und ändern nichts (Art. 5 Abs. 1 lit. f, Art. 32 DSGVO).
- [ ] **AC-33** — Angenommen ein Nutzer löscht sein Konto (PROJ-1), wenn die Löschung abgeschlossen ist, dann sind alle seine Wohnungen samt Hausgeld, Jahresabrechnungen, Miteigentümern und Verwaltungs-Kontaktdaten sofort und endgültig gelöscht (Art. 17 DSGVO).
- [ ] **AC-34** — Angenommen der Nutzer will eine Angabe korrigieren oder entfernen, wenn er ein optionales Feld leert (z. B. Ansprechpartner, Telefon, Notiz, Miteigentümer) und speichert, dann ist der alte Wert nicht mehr gespeichert (Art. 16, Art. 5 Abs. 1 lit. c DSGVO).
- [ ] **AC-35** — Angenommen eine Wohnung ist geöffnet, wenn Adresszeile und Browser-Tab-Titel angezeigt werden, dann enthält die Adresse nur die Datensatz-ID und der Tab-Titel nur „WohnWerk – Wohnungen“ – Bezeichnung, Anschrift und Namen erscheinen nur in der Titelleiste im Fenster (Art. 25 DSGVO; app-shell).
- [ ] **AC-36** — Angenommen beim Speichern oder Laden einer Wohnung tritt ein Fehler auf, wenn er protokolliert wird, dann enthält das Protokoll nur Bereich, Datensatz-ID und Fehlerart, keine Eingabewerte (Anschrift, Namen, Telefon, E-Mail, Notiz, Beträge) (Art. 5 Abs. 1 lit. c DSGVO).

## Edge Cases
- **EC-1** — Angenommen die Wohnung wurde auf einem anderen Gerät gelöscht, wenn der Nutzer sie im offenen Detail speichert oder aktualisiert, dann sieht er „Diese Seite gibt es nicht.“ mit „Zu den Wohnungen“; es entsteht keine neue Wohnung.
- **EC-2** — Angenommen der Nutzer klickt beim Anlegen mehrfach schnell auf „Speichern“ oder die Anfrage wird wiederholt, wenn die Speicherung verarbeitet wird, dann entsteht genau eine Wohnung.
- **EC-3** — Angenommen die Verbindung bricht beim Speichern ab, wenn die Anfrage fehlschlägt, dann bleiben die Eingaben im Formular stehen, der Zustand bleibt „ungespeichert“ und ein Meldungsfenster bittet, es erneut zu versuchen; die Statusleiste zeigt den Verbindungshinweis.
- **EC-4** — Angenommen eine Hausgeld-Vorauszahlung hat ein „gültig ab“ in der Zukunft, wenn Liste und Detail angezeigt werden, dann bleibt das aktuelle Hausgeld der bisherige Betrag; der künftige Eintrag ist in der Historie als „geplant“ markiert und gilt automatisch ab seinem Datum.
- **EC-5** — Angenommen der Nutzer ändert den Kaufpreis so, dass der in € erfasste Grund-und-Boden-Anteil nicht mehr kleiner ist, wenn er speichert, dann greift AC-21 und es wird nicht gespeichert.
- **EC-6** — Angenommen der Nutzer stellt eine Wohnung mit Miteigentümern auf „Alleineigentum“ um, wenn er speichert, dann fragt WohnWerk nach, ob die Miteigentümer entfernt werden sollen; nur nach Bestätigung werden sie gelöscht.
- **EC-7** — Angenommen ein Verkaufsdatum liegt in der Zukunft, wenn die Liste angezeigt wird, dann ist die Wohnung bis zu diesem Datum aktiv und erscheint ab dann nur noch mit „Verkaufte anzeigen“.
- **EC-8** — Angenommen es gibt noch keine Hausgeld-Vorauszahlung oder alle liegen in der Zukunft, wenn die Liste angezeigt wird, dann steht in der Spalte „aktuelles Hausgeld/Monat“ „–“.
- **EC-9** — Angenommen zwei Wohnungen haben dieselbe Anschrift (gleiches Haus), wenn der Nutzer sie anlegt, dann ist das erlaubt – eindeutig muss nur die Bezeichnung sein.

## Technische Anforderungen (optional)
- Datenmenge laut PRD: ≤ 20 Wohnungen je Nutzer, je Wohnung einige Dutzend Hausgeld-/Abrechnungseinträge; keine besondere Leistungsanforderung über die Rahmen-Ladeanzeige hinaus.
- Beträge exakt auf Cent (keine Rundungsfehler durch Gleitkomma) – Grundlage für PROJ-4 und Erfolgskriterium 3.

## Offene Fragen
- [ ] Rollenklärung für Daten Dritter (Verwaltungs-Ansprechpartner, Miteigentümer), sobald andere Vermieter WohnWerk nutzen – Anwaltsfrage in `docs/privacy.md`; betrifft den Eigenbetrieb nicht.

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| PROJ-3 erfasst die AfA-Eingaben, berechnet aber nichts außer der angezeigten Bemessungsgrundlage; Plausibilitätsregeln zur AfA-Berechtigung gehören zu PROJ-4 | Klare Trennung: Stammdaten hier, Steuerlogik an einer Stelle in PROJ-4 | 2026-11-18 |
| Pflicht nur Bezeichnung und Anschrift; alles andere optional mit Hinweis „Angaben unvollständig“ | Bestand schnell grob erfassen, schrittweise vervollständigen | 2026-11-18 |
| Hausgeld als Monatsbetrag mit „gültig ab“ plus Jahresabrechnung (Nach-/Rückzahlung, optional Rücklagenzuführung und umlagefähige Kosten) statt monatlicher Aufteilung umlagefähig/nicht umlagefähig | Die Aufteilung ist erst mit der Jahresabrechnung bekannt; steuerlich zählt die Rücklagenzuführung, nicht die Umlagefähigkeit; Kostenarten folgen mit PROJ-15 | 2026-11-18 |
| Rücklagenzuführung nur in der Jahresabrechnung, nicht je Monat | Steht verlässlich erst in der Abrechnung | 2026-11-18 |
| Verkaufte Wohnungen werden markiert (Verkaufsdatum), nicht gelöscht; Löschen nur für Fehleingaben und später verweigert, wenn Verträge/Darlehen hängen | 10 Jahre Nachvollziehbarkeit der Steuerdaten | 2026-11-18 |
| Liste ohne Suche, Spalten Bezeichnung · Anschrift · Wohnfläche · Hausgeld · Hinweis; Miete/Mieter folgen mit PROJ-6 | ≤ 20 Wohnungen, Überblick reicht | 2026-11-18 |
| Konflikt beim gleichzeitigen Bearbeiten wird erkannt statt „letzter gewinnt“ | Kein stilles Überschreiben von Steuerdaten zwischen Handy und Rechner | 2026-11-18 |
| Bezeichnung je Konto eindeutig, max. 50 Zeichen; gleiche Anschrift mehrfach erlaubt | Wohnungen in Listen und späteren Zuordnungen unterscheidbar; mehrere Wohnungen im selben Haus möglich | 2026-11-18 |
| Miteigentum: eigener Anteil plus Miteigentümer ergeben 100 %; nur zur Information | Keine Berechnung hängt daran (PRD) | 2026-11-18 |
| Verwaltungs-Ansprechpartner mit Telefon und E-Mail werden erfasst | Praktischer Nutzen im Alltag; geschäftliche Kontaktdaten, berechtigtes Interesse (Datenschutzprüfung) | 2026-11-18 |
| Jahresabrechnung mit 0 € erlaubt | Ausgeglichene Abrechnung kommt vor (bestätigt bei `/architecture`) | 2026-11-22 |
