# PROJ-4 Aufgaben – Abschreibungsplan

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan – die Brücke zwischen Vertrag (WAS) und Umsetzung (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe sind disjunkt zu allen anderen `[P]`-Aufgaben derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe verweist auf die AC-IDs aus `spec.md` – die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung, die nur du im Dashboard eines Anbieters machen kannst: `where:` statt `files:`, nie `[P]`, von dir abgehakt – `/build` übergibt sie, `/deploy` liefert nicht aus, solange sie offen ist.
> `[user go-live]` = dasselbe, braucht aber die Produktiv-URL bzw. das Prod-Projekt: niemand kann sie vor `/deploy` machen, sie blockiert weder `/qa` noch Approved.
> Owner: `/tasks` erstellt diese Datei; `/build` hakt die Kästchen ab – außer `[user]`-Aufgaben, die hakst du ab.
> Kein Statusfeld hier – der Status des Features steht AUSSCHLIESSLICH in `features/INDEX.md`.

Pfade ohne Präfix liegen unter `src/features/wohnungen/`.

**Voraussetzung:** PROJ-3 ist gebaut (Wohnungs-Detail, `save_apartment` aus `20261123120000_wohnung_wiederholung.sql`, `bemessungsgrundlageCent`, `betrag-feld`, `formular-feld`). Der Branch `feat/PROJ-4-abschreibungsplan` entsteht nach dem Merge von PROJ-3 von `main` (oder vorher von `feat/PROJ-3-wohnungen`). Der Integrationstest in T4 braucht die zwei QA-Konten im Dev-Projekt (wie PROJ-3).

**Keine `[user]`-Aufgaben:** `design.md` → „Einstellungen, die du selbst machst“: keine. Die Migration spielt `/build` ins Dev-Projekt ein, `/deploy` ins Prod-Projekt.

**Rechenregeln:** maßgeblich ist `design.md` → „Rechenregeln“ (Regeln 1–11); die Abnahmezahlen stammen aus dem BMF-Schreiben vom 21.05.2025, Beispiel 7 a–c.

## Ebene 1 — Datenbank, Typen, Rechenkern

- [x] T1 [P]  Migration: Spalten `acquisition_type` (Pflicht, Standard `kauf`), `completion_date`, `building_basis_cents`, `building_application_date`, `construction_start_date`, `linear_switch_year` an `apartments` mit Prüfregeln laut `design.md` → Datenmodell (Liste, Betrag > 0, bedingte Felder nur unter ihrer Bedingung, Datum-Reihenfolgen, Jahre 1800–2200); `public.save_apartment` per „create or replace“ mit gleicher Signatur und Aufrufer-Rechten, Spaltenlisten bei Anlegen/Ändern um die sechs Spalten erweitert, sonst identisch zum Stand aus `20261123120000_wohnung_wiederholung.sql`; ins Dev-Projekt einspielen  · files: supabase/migrations/<zeit>_abschreibung.sql  · → AC-1, AC-2, AC-3, AC-4
- [x] T2 [P]  Rechenkern `abschreibungsplan(eingabe, stichtag)` mit eigener Eingabe-Schnittstelle (Regeln 1–10): fehlende Angaben / „Verkauf vor AfA-Beginn“, Zeitraum und Monate, typisierte Nutzungsdauer, Betrag × Monate ÷ 12 kaufmännisch auf Cent (BigInt), linear, degressiv, Wechsel mit festem Restwert-Betrag, § 7b (Zeiträume, Höchstwert/Baukostengrenze, Sonder-AfA bis 2026 bei Altfällen, reguläre AfA in Jahren 1–4 ohne Sonder-AfA-Abzug, ab Jahr 5 § 7a Abs. 9), Vorschlag Wechseljahr, Zeilenwerte (Summe, Anlage V aufgerundet, Restwert = BMG − Summe, mein Anteil, geplant, bisher abgeschrieben), Abbruch spätestens nach 120 Jahren; Ergebnistyp enthält bereits eine (noch leere) Liste von Hinweis-Codes; Anzeigeformate für die Tabelle + Test: BMF-Beispiel 7a (2 %, 13.342 € ab Jahr 5), 7b (3 %, § 7b nur 2026, 23.390 € ab Jahr 5), 7c (degressiv + § 7b, 42.869 € in Jahr 4, 30.725 € in Jahr 5) mit ±1 € je Jahr; Summe aller Beträge = BMG für jedes Modell; BMG 1 Cent/1,00 €; Verkauf im Beginnjahr; Beginn in der Zukunft; Wechsel in Jahr 15 bei ND 33  · files: src/features/wohnungen/abschreibung.rules.ts, src/features/wohnungen/abschreibung.rules.test.ts  · → AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-22, EC-1, EC-2, EC-3, EC-5, EC-6, EC-7
- [x] T3 [P]  Typen: `Erwerbsart` (`kauf` | `herstellung`) und die sechs Felder in `WohnungEingabe` (Erwerbsart, Fertigstellung, BMG laut Kostenabrechnung in Cent, Bauantrag, Baubeginn, Wechseljahr)  · files: src/features/wohnungen/wohnung.rules.ts  · → AC-1

## Ebene 2 — Schema, Datenzugriff, Hinweise

- [x] T4 [P]  Datenzugriff: sechs Spalten in `zeileZuWohnung` lesen und in `speicherArgumente` schreiben + Integrationstest gegen Dev: neue Felder speichern und wieder laden; widersprüchliche Felder direkt an `save_apartment` (z. B. Wechseljahr ohne degressiv, Fertigstellung bei Kauf) → `ungueltig`; Konflikt bei gleicher Version unverändert; bestehende Wohnung ohne neue Felder hat `kauf`  · files: src/features/wohnungen/wohnung.data.ts, src/features/wohnungen/wohnung.data.test.ts  · → AC-2, AC-3, AC-4, AC-27
- [x] T5 [P]  Schema: sechs Felder in `WohnungFormular`, `leeresFormular` (Erwerbsart `kauf`), `alsFormular`, `wohnungSchema` mit Feldregeln (Betrag > 0, Fertigstellungsjahr ≤ aktuelles Jahr + 3), Querprüfungen von AC-3 (Bauantrag ≤ AfA-Beginn, Bauantrag ≤ Baubeginn ≤ Fertigstellung, Wechseljahr > Beginnjahr, bei § 7b ≥ Beginnjahr + 4), Leeren nicht geltender Felder beim Speichern (AC-4), Feldfehler-Texte; kein Import aus `abschreibung.*` + Test  · files: src/features/wohnungen/wohnung.schema.ts, src/features/wohnungen/wohnung.schema.test.ts  · → AC-1, AC-3, AC-4
- [x] T6 [P]  Hinweise (Regel 11): Codes und feste Texte für AC-24 (Satz/Fertigstellung, degressiv bei Kauf, degressiv bei Herstellung mit Baubeginn, § 7b bei Kauf nicht neu, Baujahr ≠ Fertigstellungsjahr), AC-16 (Bauantrag fehlt, Wohnfläche fehlt, Bauantrag außerhalb der Zeiträume inkl. 2022, Baukostenobergrenze überschritten), AC-25 (fester § 7b-Hinweis), EC-4 (Wechseljahr außerhalb des Plans) + Test je Code mit und ohne Auslöser  · files: src/features/wohnungen/abschreibung.rules.ts, src/features/wohnungen/abschreibung.rules.test.ts  · → AC-16, AC-24, AC-25, EC-4, EC-8

## Ebene 3 — Umwandlung und Tabelle

- [x] T7 [P]  `planEingabeAusFormular(formular)`: Formularwerte → Eingabe der Rechenfunktion; BMG laut Kostenabrechnung vor errechneter BMG (Herkunft mitgeben), AfA-Beginn je Erwerbsart, Fertigstellungsjahr aus Datum sonst Baujahr; unlesbare/halb getippte Werte gelten als fehlend + Test  · files: src/features/wohnungen/abschreibung.schema.ts, src/features/wohnungen/abschreibung.schema.test.ts  · → AC-6, AC-21, AC-22
- [x] T8 [P]  Plan-Tabelle: ab `md` Jahr · Monate · AfA · Sonder-AfA § 7b · Summe · für Anlage V · Restwert 31.12. (+ mein Anteil (x %) und Anlage V bei Miteigentum), Kennzeichen „ab hier linear“ und „geplant“, aktuelles Jahr hervorgehoben und beim ersten Anzeigen einmal in den sichtbaren Bereich gescrollt, Zeile „bisher abgeschrieben bis Ende <Vorjahr>“; unter `md` Jahr · Summe · Anlage V · Restwert mit Aufklappen aller Werte per Tippen + Test  · files: src/features/wohnungen/components/abschreibungsplan-tabelle.tsx, src/features/wohnungen/components/abschreibungsplan-tabelle.test.tsx  · → AC-18, AC-19, AC-20, AC-23, EC-1

## Ebene 4 — Registerkarte

- [ ] T9 [P]  Registerkarte „Abschreibungsplan“ ersetzt den Platzhalter: Eingaben (Erwerbsart, Fertigstellung, BMG laut Kostenabrechnung, Bauantrag, Baubeginn, Wechseljahr) mit Ein-/Ausblenden je Kombination, Nur-Lese-Zeile AfA-Modell/Sonder-AfA/Wohnfläche, Kopf (AfA-Beginn, BMG mit Herkunft, § 7b-BMG und Höchstwert), gelbe Hinweise, Vorschlag mit [Übernehmen] (setzt das Feld, Wohnung „ungespeichert“), grauer Fehlt-Hinweis bzw. „Verkauf vor AfA-Beginn“, Live-Berechnung über `useWatch` mit `stichtag`; `wohnung-detail.tsx` gibt `stichtag` weiter; Platzhalter-Test in `register-stammdaten.test.tsx` entfernen + Test (Felder ein-/ausblenden, Wert ändern → Tabelle ändert sich ohne Speichern, Übernehmen, Fehlt-Hinweis)  · files: src/features/wohnungen/components/register-abschreibungsplan.tsx, src/features/wohnungen/components/register-abschreibungsplan.test.tsx, src/features/wohnungen/components/wohnung-detail.tsx, src/features/wohnungen/components/register-stammdaten.test.tsx  · → AC-1, AC-6, AC-13, AC-15, AC-16, AC-19, AC-21, AC-22, AC-24, AC-25, EC-3

## Ebene 5 — Zusammenspiel

- [ ] T10  Detail-Test: Feldfehler auf „Abschreibungsplan“ markieren die Registerkarte mit „!“ und springen dorthin; Speichern übergibt die neuen Felder; Umschalten des AfA-Modells auf linear leert beim Speichern das Wechseljahr; Wohnungsliste zeigt keine Plausibilitätshinweise; Fehlerprotokoll beim Speichern enthält keine Beträge  · files: src/features/wohnungen/components/wohnung-detail.test.tsx  · → AC-2, AC-3, AC-4, AC-26, AC-27

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene beginnt erst, wenn die vorige vollständig integriert und gegen ihre AC-IDs geprüft ist.
- **`[P]` verlangt disjunkte Dateien.** T2 und T6 schreiben dieselbe Datei, liegen aber in verschiedenen Ebenen. T6 nutzt den Ergebnistyp aus T2 (Hinweis-Liste), T7 und T8 nutzen ihn ebenfalls – deshalb legt T2 ihn vollständig fest.
- **Grob, aber nie größer als ein Subagent-Kontext.** Ein Anliegen je Aufgabe, höchstens vier Dateien.
- Während `/build` läuft jede `[P]`-Aufgabe der aktiven Ebene in einem eigenen Subagenten; der Hauptagent integriert, prüft gegen die AC-IDs der Ebene und hakt hier ab.
