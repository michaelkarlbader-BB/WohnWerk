# PROJ-3 Aufgaben – Wohnungen

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan – die Brücke zwischen Vertrag (WAS) und Umsetzung (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe sind disjunkt zu allen anderen `[P]`-Aufgaben derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe verweist auf die AC-IDs aus `spec.md` – die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung, die nur du im Dashboard eines Anbieters machen kannst: `where:` statt `files:`, nie `[P]`, von dir abgehakt – `/build` übergibt sie, `/deploy` liefert nicht aus, solange sie offen ist.
> `[user go-live]` = dasselbe, braucht aber die Produktiv-URL bzw. das Prod-Projekt: niemand kann sie vor `/deploy` machen, sie blockiert weder `/qa` noch Approved – `/deploy` erledigt sie in Schritt 2 und hakt sie in Schritt 4 ab, sobald sie nachweislich wirkt.
> Owner: `/tasks` erstellt diese Datei; `/build` hakt die Kästchen ab – außer `[user]`-Aufgaben, die hakst du ab.
> Kein Statusfeld hier – der Status des Features steht AUSSCHLIESSLICH in `features/INDEX.md`.

Pfade ohne Präfix liegen unter `src/features/wohnungen/`; Routen unter `src/app/(angemeldet)/`.

**Voraussetzung:** PROJ-1 und PROJ-2 sind gebaut (`seiteSchuetzen`, `zugangPruefen`, Rahmen-Schnittstelle, Inhaltsmeldungen, `private.zweite_stufe_erfuellt()`, `private.set_updated_at()`). Der Integrationstest in T4 braucht die zwei Testkonten im Dev-Projekt (wie PROJ-1).

**Keine `[user]`-Aufgaben:** `design.md` → „Einstellungen, die du selbst machst“: keine. Die Migration spielt `/build` ins Dev-Projekt ein, `/deploy` ins Prod-Projekt.

## Ebene 1 — Datenbank & reine Regeln

- [x] T1 [P]  Migration: Tabellen `apartments`, `apartment_co_owners`, `apartment_fee_advances`, `apartment_fee_settlements` laut `design.md` → Datenmodell (Cent-Ganzzahlen, Prüfregeln als zweite Linie, Zeitstempel-Trigger `private.set_updated_at()`); eindeutige Indizes (Eigentümer + kleingeschriebene Bezeichnung, Wohnung + Gültig-ab, Wohnung + Abrechnungsjahr); Kind-Tabellen verweisen über (Wohnung, Eigentümer); Mitlöschen mit Wohnung bzw. Konto; je Tabelle vier Eigentümer-Regeln + einschränkende 2FA-Regel; Funktion `public.save_apartment(…)` mit Aufrufer-Rechten (neu/ID-Wiederholung, Versionsprüfung, Einträge abgleichen, Anteile = 100 %, Alleineigentum löscht Miteigentümer, Codes `konflikt`/`nicht_gefunden`/`bezeichnung_vergeben`/`eintrag_doppelt`/`anteile_ungleich_100`/`ungueltig`); ins Dev-Projekt einspielen  · files: supabase/migrations/<zeit>_wohnungen.sql  · → AC-9, AC-16, AC-24, AC-27, AC-28, AC-29, AC-30, AC-32, AC-33, AC-34, EC-1, EC-2, EC-6
- [x] T2 [P]  Reine Regeln mit Stichtag: aktuelle Vorauszahlung und „geplant“ je Eintrag, verkauft ja/nein, fehlende Angaben, Bemessungsgrundlage in Cent (Ganzzahl, kaufmännisch gerundet; „–“ ohne Kaufpreis/Grundanteil), Listensortierung (deutsch, natürliche Zahlen), Anzeigeformate (Euro, m², Anschrift), „N Wohnungen“ / „1 Wohnung“, heute in Europe/Berlin aus Zeitpunkt + Test mit Grenzfällen  · files: src/features/wohnungen/wohnung.rules.ts, src/features/wohnungen/wohnung.rules.test.ts  · → AC-2, AC-3, AC-4, AC-14, AC-18, AC-25, AC-28, EC-4, EC-7, EC-8

## Ebene 2 — Eingaberegeln & Datenzugriff

- [ ] T3 [P]  Schema für Formular und Server: alle Felder mit Längen/Bereichen, deutsche Eingaben („1.234,56“ → Cent, „62,5“ → Dezimal, max. 2 Nachkommastellen), Pflichtfelder, Regeln über mehrere Felder (Übergang ≥ Kaufdatum, Verkauf ≥ Übergang, Baujahr 1800 … aktuelles Jahr + 3, Grundanteil € < Kaufpreis bzw. % in [0, 100), Anteile = 100 % mit aktueller Summe, eindeutige Gültig-ab/Abrechnungsjahre, Abrechnungsbetrag ≥ 0), Bezeichnung getrimmt ≤ 50, E-Mail/Telefon/PLZ, leer = kein Wert; aktuelles Jahr als Eingabe + Test  · files: src/features/wohnungen/wohnung.schema.ts, src/features/wohnungen/wohnung.schema.test.ts  · → AC-8, AC-9, AC-11, AC-12, AC-13, AC-19, AC-20, AC-21, AC-22, AC-23, AC-24, AC-26, AC-27, AC-34, EC-5, EC-9
- [ ] T4 [P]  Datenzugriff (server-only): Liste lesen (Listenfelder + Vorauszahlungen), Wohnung vollständig lesen (mit Einträgen und Version), speichern über `save_apartment`, löschen (nicht vorhanden = erledigt); Ergebnisse mit festen Codes statt Datenbankfehlern + Integrationstest gegen Dev mit zwei Testkonten: Konflikt bei gleicher Version, `nicht_gefunden` ohne Neuanlage, Doppelanlage gleiche ID → eine Zeile, Bezeichnung vergeben, doppelter Eintrag, Anteile ≠ 100 % direkt aufgerufen, Fremdzugriff (lesen/ändern/löschen/einfügen mit fremder Wohnungs-ID/Funktion mit fremder ID), Kontolöschung leert alle vier Tabellen, geleerte Felder und entfernte Einträge sind weg  · files: src/features/wohnungen/wohnung.data.ts, src/features/wohnungen/wohnung.data.test.ts  · → AC-9, AC-24, AC-27, AC-29, AC-30, AC-32, AC-33, AC-34, EC-1, EC-2

## Ebene 3 — Server Actions & Betragsfeld

- [ ] T5 [P]  Server Actions `wohnungSpeichern`, `wohnungLoeschen`: Zugang prüfen (fail closed, wie `seiteSchuetzen`), Schema mit Server-Stichtag/aktuellem Jahr, Datenmodul aufrufen, `{ ok: false, code, feld? }` zurückgeben; Protokoll nur Bereich, Datensatz-ID, Code – Datenbankfehler vorher auf Code reduziert + Test (Fehlerabbildung, keine Eingabewerte im Protokoll, Ablehnung ohne Zugang)  · files: src/features/wohnungen/wohnung.actions.ts, src/features/wohnungen/wohnung.actions.test.ts  · → AC-7, AC-8, AC-9, AC-16, AC-19, AC-20, AC-21, AC-22, AC-23, AC-24, AC-29, AC-30, AC-32, AC-36, EC-1, EC-3
- [ ] T6 [P]  Betragsfeld für Beträge/Dezimalzahlen in deutscher Schreibweise (Anzeige „1.234,56“, Prüfung über das Schema) + Test  · files: src/features/wohnungen/components/betrag-feld.tsx, src/features/wohnungen/components/betrag-feld.test.tsx  · → AC-19, AC-20

## Ebene 4 — Liste & Registerkarten

- [ ] T7 [P]  Wohnungsliste: Leerzustand „Noch keine Wohnungen erfasst“ + [Neue Wohnung…], Tabelle ab `md` (Bezeichnung · Anschrift · Wohnfläche · Hausgeld/Monat · Hinweis) mit sortierbaren Spaltenköpfen, Schalter „Verkaufte anzeigen“ (ausgegraut + „verkauft“), Klick markiert / Doppelklick/Enter öffnet, Kartenliste unter `md` (Tippen öffnet), Meldungen an den Rahmen (Neu, Bearbeiten/Löschen nur mit Markierung, Aktualisieren, Anzahl) + Test  · files: src/features/wohnungen/components/wohnungen-liste.tsx, src/features/wohnungen/components/wohnungen-liste.test.tsx  · → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-18, AC-31, EC-7, EC-8
- [ ] T8 [P]  Registerkarten Allgemein, WEG und Abschreibungsplan (Platzhalter „folgt mit dem nächsten Ausbau“) mit Feldfehlern unter den Feldern + Test  · files: src/features/wohnungen/components/register-allgemein.tsx, src/features/wohnungen/components/register-weg.tsx, src/features/wohnungen/components/register-abschreibungsplan.tsx, src/features/wohnungen/components/register-stammdaten.test.tsx  · → AC-8, AC-11, AC-12, AC-15, AC-23, AC-34
- [ ] T9 [P]  Registerkarte Kauf & AfA: Daten, Beträge, Grundanteil wahlweise € / %, Baujahr, AfA-Modell, Sonder-AfA, Verkaufsdatum/-preis, Anzeige Bemessungsgrundlage (sonst „–“) + Test  · files: src/features/wohnungen/components/register-kauf-afa.tsx, src/features/wohnungen/components/register-kauf-afa.test.tsx  · → AC-13, AC-14, AC-19, AC-21, AC-22, AC-28, EC-5
- [ ] T10 [P]  Registerkarte Eigentum: Allein-/Miteigentum, mein Anteil, Miteigentümer-Tabelle mit Dialog (+ / ✎ / − mit Rückfrage), Summenanzeige + Fehler mit aktueller Summe + Test  · files: src/features/wohnungen/components/register-eigentum.tsx, src/features/wohnungen/components/register-eigentum.test.tsx  · → AC-24, AC-34
- [ ] T11 [P]  Registerkarte Hausgeld: Vorauszahlungen (nach Datum sortierte Historie, „aktuell“/„geplant“) und Jahresabrechnungen (Nach-/Rückzahlung, Betrag ≥ 0, Zahlungsdatum, optional Rücklage/umlagefähig), je Dialog anlegen/bearbeiten, Entfernen nach Rückfrage, Hinweis bei doppeltem Datum/Jahr + Test  · files: src/features/wohnungen/components/register-hausgeld.tsx, src/features/wohnungen/components/register-hausgeld.test.tsx  · → AC-25, AC-26, AC-27, EC-4

## Ebene 5 — Detail & Listenseite

- [ ] T12 [P]  Wohnungsdetail: react-hook-form + Schema über alle Registerkarten, Kopfzeile „<Bezeichnung> – <Straße Nr.>“, Hinweis „Angaben unvollständig: …“, Speichern (Knopf während Anfrage gesperrt, Statusleiste „Wohnung gespeichert.“, nach Neuanlage zum Detail) / Abbrechen, Sprung zur ersten Registerkarte mit Fehler + rotes „!“, Dialoge (Löschen-Rückfrage mit Spec-Text → „Wohnung gelöscht.“ und Liste, Konflikt mit „Neu laden“/„Abbrechen“, Miteigentümer entfernen?, Speichern fehlgeschlagen), `nicht_gefunden` → Nicht-gefunden-Anzeige, Meldungen an den Rahmen (Detailtitel, ungespeichert, Neu, Löschen, Aktualisieren) + Test  · files: src/features/wohnungen/components/wohnung-detail.tsx, src/features/wohnungen/components/wohnung-detail.test.tsx  · → AC-7, AC-10, AC-16, AC-17, AC-18, AC-29, AC-30, AC-31, EC-1, EC-2, EC-3, EC-6
- [ ] T13 [P]  Listenseite ersetzt die Übergangsseite: `seiteSchuetzen`, Liste auf dem Server laden, Stichtag übergeben, Tab-Titel aus `tabTitel('wohnungen')`; Zugangstest an die neue Seite anpassen  · files: src/app/(angemeldet)/wohnungen/page.tsx, src/app/(angemeldet)/zugang.test.tsx  · → AC-1, AC-2, AC-3, AC-4, AC-31, AC-35

## Ebene 6 — Detailrouten & Rahmen-Tests

- [ ] T14 [P]  Detailroute: `seiteSchuetzen`; ID keine UUID oder Wohnung nicht gefunden/fremd → Nicht-gefunden-Anzeige des Rahmens; sonst Detail mit Stichtag; Tab-Titel nur „WohnWerk – Wohnungen“ + Test  · files: src/app/(angemeldet)/wohnungen/[id]/page.tsx, src/app/(angemeldet)/wohnungen/[id]/page.test.tsx  · → AC-6, AC-10, AC-32, AC-35, EC-1
- [ ] T15 [P]  Neu-Route: `seiteSchuetzen`; leeres Detail mit neuer, im Browser vergebener ID, Registerkarte „Allgemein“ geöffnet; Tab-Titel nur „WohnWerk – Wohnungen“ + Test  · files: src/app/(angemeldet)/wohnungen/neu/page.tsx, src/app/(angemeldet)/wohnungen/neu/page.test.tsx  · → AC-7, AC-35, EC-2
- [ ] T16 [P]  Bestehende Rahmen-E2E-Tests von der Übergangsseite („Die Wohnungsverwaltung folgt…“) auf die Wohnungsliste umstellen (Leerzustand bzw. Liste)  · files: tests/rahmen-navigation.spec.ts, tests/rahmen-handy.spec.ts  · → AC-31

## AC-Abdeckung

| AC/EC | Aufgaben |
| --- | --- |
| AC-1 – AC-6 | T2, T7, T13, T14 |
| AC-7 – AC-9 | T1, T3, T4, T5, T12, T15 |
| AC-10 – AC-15 | T2, T3, T8, T9, T12, T14 |
| AC-16 – AC-18 | T1, T2, T7, T12 |
| AC-19 – AC-23 | T3, T5, T6, T8, T9 |
| AC-24 | T1, T3, T4, T5, T10 |
| AC-25 – AC-27 | T1, T2, T3, T4, T11 |
| AC-28 – AC-30 | T1, T2, T4, T5, T9, T12 |
| AC-31 | T7, T12, T13, T16 |
| AC-32 – AC-36 | T1, T4, T5, T13, T14, T15 |
| EC-1 – EC-9 | T1, T2, T3, T4, T5, T9, T11, T12, T14, T15 |

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene startet erst, wenn die vorige vollständig integriert und gegen ihre AC-IDs geprüft ist: Datenbank/Regeln (E1) → Schema/Datenzugriff (E2) → Actions (E3) → Bausteine (E4) → Detail/Listenseite (E5) → Routen (E6).
- **`[P]` verlangt disjunkte Dateien.** Alle `[P]`-Aufgaben einer Ebene haben getrennte `files:`-Mengen (geprüft).
- **Grob, aber nie größer als ein Subagent-Kontext.** Ein Anliegen und höchstens etwa fünf Dateien je Aufgabe.
- Während `/build` läuft jede `[P]`-Aufgabe der aktiven Ebene in einem eigenen Subagenten; der Hauptagent integriert, prüft gegen die AC-IDs der Ebene und hakt hier ab. Subagenten erklären sich nie selbst für fertig – es gibt einen Prüfverantwortlichen.
