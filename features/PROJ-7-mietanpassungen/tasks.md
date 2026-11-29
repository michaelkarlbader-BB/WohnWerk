# PROJ-7 Aufgaben – Mietanpassungen

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan – die Brücke zwischen Vertrag (WAS) und Umsetzung (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe sind disjunkt zu allen anderen `[P]`-Aufgaben derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe verweist auf die AC-IDs aus `spec.md` – die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung, die nur du im Dashboard eines Anbieters machen kannst: `where:` statt `files:`, nie `[P]`, von dir abgehakt – `/build` übergibt sie, `/deploy` liefert nicht aus, solange sie offen ist.
> `[user go-live]` = dasselbe, braucht aber die Produktiv-URL bzw. das Prod-Projekt: niemand kann sie vor `/deploy` machen, sie blockiert weder `/qa` noch Approved.
> Owner: `/tasks` erstellt diese Datei; `/build` hakt die Kästchen ab – außer `[user]`-Aufgaben, die hakst du ab.
> Kein Statusfeld hier – der Status des Features steht AUSSCHLIESSLICH in `features/INDEX.md`.

Pfade ohne Präfix liegen unter `src/features/mietvertraege/`.

**Voraussetzungen:**
- PROJ-1, PROJ-2, PROJ-3, PROJ-5 und PROJ-6 sind gebaut (`zugangPruefen`, Rahmen-Schnittstelle mit Bestätigung und Laden, `Rueckfrage`, `FeldZeile`, `BetragFeld`, `fehlerCode`, `src/lib/betrag-datum.rules.ts`, `private.zweite_stufe_erfuellt()`, `private.set_updated_at()`, `save_lease` und `istUuid` als Muster).
- Eigener Zweig `feat/PROJ-7-mietanpassungen`, abgezweigt von `feat/PROJ-6-mietvertraege` (PROJ-6 ist noch nicht in `main`).
- Die Integrationstests in T1, T5 und T6 brauchen die beiden QA-Konten im Dev-Projekt (Variablen wie in PROJ-3/5/6); ohne sie werden sie übersprungen.

**Keine `[user]`-Aufgaben:** `design.md` → „Einstellungen, die du selbst machst“: keine. Die Migration spielt `/build` ins Dev-Projekt ein, `/deploy` ins Prod-Projekt.

## Ebene 1 — Datenbank & reine Regeln

- [x] T1 [P]  Migration laut `design.md` → Datenmodell und Abläufe: Tabellen `rent_adjustments` (ID vom Browser, Eigentümer mit Mitlöschen beim Konto, Vertrag über (Vertrag, Eigentümer) mit Mitlöschen, Version ≥ 1, Gültig ab, Grund getrimmt 1–200, Indexstand in Zehnteln 1–99.999 optional; eindeutig (Vertrag, Gültig ab) und (ID, Vertrag, Eigentümer)) und `rent_adjustment_changes` (Verweis auf Anpassung mit Mitlöschen, Verweis auf Bestandteil über (Bestandteil, Vertrag, Eigentümer) mit „Löschen verhindern“ und Prüfung am Ende der Anweisung, neuer Betrag in Cent 0–9.999.999 oder leer = entfällt, jeder Bestandteil höchstens einmal je Anpassung); Zeitstempel-Trigger `private.set_updated_at()`; je Tabelle vier Eigentümer-Regeln + einschränkende 2FA-Regel (ADR-001); `lease_rent_items`: Spalte „hinzugefügt durch“ (Verweis über (Anpassung, Vertrag, Eigentümer), Mitlöschen), Kaltmiete nur ohne „hinzugefügt durch“, Eindeutigkeit je Art auf „ab Beginn“ bzw. je Anpassung beschränkt, neue Eindeutigkeit (ID, Vertrag, Eigentümer); Funktionen mit Aufrufer-Rechten, nur für angemeldete Nutzer: `private.mietverlauf_pruefen` (Bestandteil gilt am Vortag nicht, Kaltmiete entfällt/0, zwei BK/HK an einem Tag → Anpassungs-ID + Datum), `public.save_rent_adjustment` (Vertragssperre zuerst; `nicht_gefunden`, Neu/ID-Wiederholung bei Version 1, `konflikt`, `ausserhalb_zeitraum` + Beginn/Ende, `datum_belegt` auch im Wettlauf, hinzugefügte Bestandteile abgleichen, Positionen ersetzen, Mietverlauf-Prüfung → `ungueltig` bzw. `bestandteil_spaeter_geaendert` + Datum, `keine_aenderung`; höchstens 30 Positionen und 20 hinzugefügte), `public.delete_rent_adjustment` (Vertragssperre, nicht vorhanden = erledigt, Mietverlauf-Prüfung → `bestandteil_spaeter_geaendert`), neue Fassung `public.save_lease` (Bestandteile ab Beginn abgleichen statt ersetzen, hinzugefügte unberührt, `anpassung_ausserhalb` + früheste Gültig ab, `bestandteil_in_anpassung` + Bestandteil-ID + Datum, Mietverlauf-Prüfung nach dem Schreiben; alle bisherigen PROJ-6-Codes unverändert); ins Dev-Projekt einspielen; **Probe der Kontolöschung** in einer zurückgerollten Transaktion (QA-Konto mit Vertrag, Anpassung mit hinzugefügtem und geändertem Bestandteil → `delete_own_account` → alle Tabellen leer für diese Konto-ID → Rücknahme), Ergebnis im Build-Bericht  · files: supabase/migrations/<zeit>_mietanpassungen.sql  · → AC-7, AC-8, AC-18, AC-19, AC-20, AC-21, AC-22, AC-23, AC-24, AC-25, AC-26, AC-31, AC-32, AC-35, EC-1, EC-2, EC-3, EC-4, EC-5, EC-7, EC-8, EC-10
- [x] T2 [P]  Reine Regeln mit Stichtag als Eingabe (eigene Eingabetypen für Anpassung und Bestandteil mit „hinzugefügt durch“; aus `mietvertrag.rules` nur `import type`, die Datei selbst bleibt unverändert): Miete an einem Tag, Stand am Vortag ohne eine bestimmte Anpassung, Mietverlauf neueste zuerst mit Änderungstext („Kaltmiete 650,00 → 680,00 €; Stellplatz neu 50,00 €; Garten entfällt; Index 123,4“), Gesamtmiete danach, Status geplant/wirksam, hervorgehobene Zeile (nur wenn heute im Vermietungszeitraum) und Startzeile „Miete bei Vermietungsbeginn“; Basis-Indexstand und Index-Vorschlag ganzzahlig (Cent × Zehntel, kaufmännisch gerundet) mit Rechnungstext; Stichtag für Listen (aktiv/künftig/beendet); „Aktuelle Miete (ab …)“ und „Nächste Anpassung ab …“; Prüfung Gültig ab im Vermietungszeitraum; Meldungstexte AC-16, AC-19, AC-20, AC-23, AC-25, AC-26, AC-30, EC-4 + Test (frühere Anpassung ändern → „alt“ der späteren neu, „neu“ gleich; Gültig ab heute → wirksam, morgen → geplant; 650,00 × 123,4 ÷ 117,6 = 682,06; Grenzwerte 99.999,99 € und 9.999,9; hinzufügen/entfallen/0,00 €; Startzeile ohne Anpassungen)  · files: src/features/mietvertraege/mietanpassung.rules.ts, src/features/mietvertraege/mietanpassung.rules.test.ts  · → AC-3, AC-4, AC-6, AC-9, AC-13, AC-15, AC-16, AC-17, AC-19, AC-27, AC-28, AC-29, EC-4, EC-7, EC-10
- [x] T3 [P]  Schema für Dialogfenster und Server: Gültig ab (gültiges Datum), Grund (getrimmt 1–200), Indexstand „123,4“ → Zehntel (> 0, ≤ 9.999,9, höchstens eine Nachkommastelle, leer = keiner), Änderungen (Bestandteil-ID als UUID, neuer Betrag nach PROJ-6 AC-19 oder „entfällt“; höchstens 30, keine ID doppelt), hinzugefügte Bestandteile (ID als UUID, Art Zuschlag/BK/HK, Zuschlag mit Bezeichnung 1–50, Betrag ≥ 0 und ≤ 99.999,99 €, Pauschale nur BK/HK, höchstens 20, je Art BK/HK höchstens einer), mindestens eine Änderung oder ein hinzugefügter Bestandteil, Version, IDs; jede Meldung deutsch und feldbezogen + Test (Grenzwerte beidseitig)  · files: src/features/mietvertraege/mietanpassung.schema.ts, src/features/mietvertraege/mietanpassung.schema.test.ts  · → AC-6, AC-7, AC-8, AC-18, AC-21, AC-22, AC-33, EC-10

## Ebene 2 — Vertragsregeln & Speichern der Anpassung

- [x] T4 [P]  Vertragsregeln erweitern: `VertragUebersicht` und `Mietvertrag` tragen die Anpassungen, Bestandteile tragen ID und „hinzugefügt durch“; Listenzeile, aktive Verträge je Wohnung und Vertragszeilen je Wohnung/Mieter rechnen Kaltmiete und Gesamtmiete mit der Miete am Stichtag (`mietanpassung.rules`); Löschfrage „… Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten.“ + Test (je Status aktiv/künftig/beendet mit wirksamer und geplanter Anpassung; beendeter Vertrag mit Anpassung am letzten Tag; Vertrag ohne Anpassungen unverändert)  · files: src/features/mietvertraege/mietvertrag.rules.ts, src/features/mietvertraege/mietvertrag.rules.test.ts  · → AC-24, AC-28, AC-29
- [x] T5 [P]  Datenzugriff (server-only) mit festen Ergebnis-Codes: speichern über `save_rent_adjustment`, löschen über `delete_rent_adjustment` (nicht vorhanden = erledigt); `istUuid` aus `mietvertrag.data` + Integrationstest gegen Dev mit beiden QA-Konten: anlegen/ändern/löschen; zweite Anpassung mit gleichem Datum → `datum_belegt`, direkter Insert gleiches Datum abgelehnt; zweimal „neu“ mit derselben ID → eine Anpassung; gleiche Version zweimal → `konflikt`, Daten = erster Stand; gelöschte Anpassung bearbeiten → `konflikt`; am/vor Beginn bzw. nach Ende → `ausserhalb_zeitraum`, am Vermietungsende → `ok`, beendeter Vertrag innerhalb → `ok`; „neu = bisher“ → `keine_aenderung`; Kaltmiete „entfällt“ → `ungueltig`; BK hinzufügen bei bestehender BK → `ungueltig`; A fügt Stellplatz hinzu, B ändert ihn: A löschen bzw. A nach B verschieben → `bestandteil_spaeter_geaendert` mit B's Datum, alles unverändert; Betrag 0,00 € bleibt bestehen; nach Ändern nur der neue Stand; Vertrag fremd/gelöscht → `nicht_gefunden`; Fremdzugriff (lesen/einfügen/ändern/löschen/beide Funktionen) auf beide Tabellen; direkter Insert mit ungültigen Werten abgelehnt; Vertragslöschung entfernt Anpassungen, Positionen und hinzugefügte Bestandteile  · files: src/features/mietvertraege/mietanpassung.data.ts, src/features/mietvertraege/mietanpassung.data.test.ts  · → AC-10, AC-11, AC-18, AC-19, AC-20, AC-21, AC-22, AC-23, AC-24, AC-30, AC-31, AC-35, EC-1, EC-2, EC-4, EC-5, EC-9, EC-10

## Ebene 3 — Datenzugriff des Vertrags & Actions

- [x] T6 [P]  Vertrags-Datenzugriff erweitern: Übersicht liest zusätzlich je Bestandteil ID und „hinzugefügt durch“, je Anpassung ID, Gültig ab und Änderungspositionen – **nie Grund oder Indexstand**; Einzellesen liest alle Bestandteile und alle Anpassungen vollständig (Version, Grund, Indexstand, Positionen); Speichern sendet nur Bestandteile ab Beginn; neue Codes `anpassung_ausserhalb` (+ Datum) und `bestandteil_in_anpassung` (+ Bestandteil-ID, Datum) + Integrationstest: Zeitraum verkürzen mit Anpassung im wegfallenden Teil → `anpassung_ausserhalb`; Zuschlag mit Anpassung entfernen → `bestandteil_in_anpassung`, ohne Anpassung → `ok`; Grundmiete ändern → `ok`, Anpassungen unverändert; BK ab Beginn neu, obwohl eine Anpassung BK hinzufügt → `bestandteil_in_anpassung`; Übersicht ohne Grund; bestehende PROJ-6-Fälle bleiben grün  · files: src/features/mietvertraege/mietvertrag.data.ts, src/features/mietvertraege/mietvertrag.data.test.ts  · → AC-25, AC-26, AC-28, EC-3, EC-7
- [x] T7 [P]  Server Actions `mietanpassungSpeichern` und `mietanpassungLoeschen`: Zugang prüfen (fail closed), Eingabe mit dem Schema prüfen, Datenmodul aufrufen, Ergebnis-Code zurückgeben (`ungueltig` + Feldfehler, `ausserhalb_zeitraum` mit Beginn/Ende aus der Datenbank, `bestandteil_spaeter_geaendert` mit Datum); Protokoll nur Code, Bereich `mietanpassung`, Datensatz-ID + Test (Abbildung aller Codes, nicht angemeldet → abgelehnt, Protokoll ohne Eingabewerte)  · files: src/features/mietvertraege/mietanpassung.actions.ts, src/features/mietvertraege/mietanpassung.actions.test.ts  · → AC-10, AC-23, AC-31, AC-34
- [x] T8 [P]  Vertrags-Actions: neue Codes `anpassung_ausserhalb` und `bestandteil_in_anpassung` mit ihren Angaben durchreichen + Test  · files: src/features/mietvertraege/mietvertrag.actions.ts, src/features/mietvertraege/mietvertrag.actions.test.ts  · → AC-25, AC-26

## Ebene 4 — Dialogfenster & Registerkarte „Miete“

- [x] T9 [P]  Dialogfenster „Mietanpassung“ (react-hook-form + Schema, `method="post"`): Gültig ab*, Grund* mit festem Hinweis zu sensiblen Angaben; Bestandteilzeilen „bisher / neu / entfällt“ (nicht bei Kaltmiete) zum Vortag von Gültig ab ohne die bearbeitete Anpassung, ohne gültiges Datum Stand heute bzw. Vermietungsbeginn; Eingaben hängen an der Bestandteil-ID, Zeilen verschwinden mit dem Bestandteil; „Zuschlag hinzufügen“, „Betriebskosten/Heizkosten hinzufügen“ nur ohne solche Position am Vortag; laufend „Gesamtmiete bisher → neu“; Indexfeld bei Indexmiete oder vorhandenem Indexstand, Rechenhilfe beim Verlassen (überschreibbar, späteres Datumsändern überschreibt die Kaltmiete nicht) bzw. Hinweis „Kein Ausgangswert …“; „neu = bisher“ wird nicht mitgeschickt; OK während der Anfrage gesperrt; Fehler je Code (Feldfehler, `keine_aenderung` über den Bestandteilen, Meldungsfenster EC-4, Konflikt mit „Neu laden“/„Abbrechen“, „Speichern hat nicht geklappt …“ mit offenem Dialog, `nicht_gefunden`); am Handy bildschirmfüllend, Zeilen ≥ 44 px + Test  · files: src/features/mietvertraege/components/anpassung-dialog.tsx, src/features/mietvertraege/components/anpassung-dialog.test.tsx  · → AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-14, AC-15, AC-16, AC-17, AC-18, AC-20, AC-21, AC-22, AC-30, AC-33, EC-1, EC-4, EC-5, EC-6, EC-8
- [x] T10 [P]  Registerkarte „Miete“: Bestandteile ab Beginn wie bisher (hinzugefügte ausgeblendet); darunter „Aktuelle Miete (ab <Datum>)“ mit allen geltenden Bestandteilen und Gesamtmiete (nur wenn mind. eine Anpassung wirksam) und „Nächste Anpassung ab <Datum>: Gesamtmiete <Betrag>“; Feldfehler AC-26 am Bestandteil; bisheriger Hinweis auf Mietanpassungen entfällt + Test  · files: src/features/mietvertraege/components/register-miete.tsx, src/features/mietvertraege/components/register-miete.test.tsx  · → AC-26, AC-27, EC-7

## Ebene 5 — Registerkarte „Anpassungen“

- [ ] T11 [P]  Inhalt der Registerkarte: Leerzustand „Noch keine Mietanpassungen erfasst“ + Startzeile; Knopfzeile [Neue Anpassung…] [Bearbeiten…] [Löschen] (Bearbeiten/Löschen nur mit Markierung; alle gesperrt mit Hinweis „Bitte zuerst den Vertrag speichern.“, solange das Formular ungespeichert ist); Tabelle ab `md` (Gültig ab · Grund · Änderungen · Gesamtmiete/Monat danach · Status), heute geltende Zeile hervorgehoben, geplante kursiv, Klick markiert, Doppelklick/Enter bearbeitet; Kartenliste unter `md`, Tippen bearbeitet; öffnet das Dialogfenster (neue ID im Browser); Löschen-Rückfrage, „Löschen“ während der Anfrage gesperrt, Meldungsfenster EC-4 und „Löschen hat nicht geklappt …“; nach Speichern/Löschen Serverdaten neu laden und Statusleiste „Mietanpassung gespeichert.“/„… gelöscht.“ + Test  · files: src/features/mietvertraege/components/register-anpassungen.tsx, src/features/mietvertraege/components/register-anpassungen.test.tsx  · → AC-2, AC-3, AC-4, AC-5, AC-10, AC-11, AC-12, AC-23, EC-1, EC-4, EC-6

## Ebene 6 — Vertragsdetail

- [ ] T12 [P]  Vertragsdetail: Registerkarten Allgemein · Miete · Anpassungen · Kaution; unter `/mietvertraege/neu` „Anpassungen“ ausgegraut mit Hinweis „Bitte zuerst den Vertrag speichern.“; gibt „ungespeichert“ an die Registerkarte weiter; `anpassung_ausserhalb` → Meldungsfenster AC-25 (Registerkarte Allgemein), `bestandteil_in_anpassung` → Feldfehler AC-26 am Bestandteil (Registerkarte Miete), Eingaben und „ungespeichert“ bleiben; Löschfrage aus den Regeln (AC-24) + Test (bestehende Detail-Tests bleiben grün)  · files: src/features/mietvertraege/components/mietvertrag-detail.tsx, src/features/mietvertraege/components/mietvertrag-detail.test.tsx  · → AC-1, AC-12, AC-24, AC-25, AC-26, AC-29

## AC-Abdeckung

| AC/EC | Aufgaben |
| --- | --- |
| AC-1 | T12 |
| AC-2 – AC-5 | T2, T11 |
| AC-6 – AC-9 | T1, T2, T3, T9 |
| AC-10 – AC-11 | T5, T7, T9, T11 |
| AC-12 | T11, T12 |
| AC-13 | T2 |
| AC-14 – AC-17 | T2, T9 |
| AC-18 | T1, T3, T5, T9 |
| AC-19 | T1, T2, T5 |
| AC-20 – AC-22 | T1, T3, T5, T9 |
| AC-23 | T1, T5, T7, T11 |
| AC-24 | T1, T4, T5, T12 |
| AC-25 – AC-26 | T1, T6, T8, T10, T12 |
| AC-27 | T2, T10 |
| AC-28 | T2, T4, T6 |
| AC-29 | T2, T4, T12 |
| AC-30 | T5, T9 |
| AC-31 | T1, T5, T7 |
| AC-32 | T1 (zurückgerollte Probe) |
| AC-33 | T3, T9 |
| AC-34 | T7 |
| AC-35 | T1, T5 |
| EC-1 | T1, T5, T9, T11 |
| EC-2 | T1, T5 |
| EC-3 | T1, T6 |
| EC-4 | T1, T2, T5, T9, T11 |
| EC-5 | T1, T5, T9 |
| EC-6 | T9, T11 |
| EC-7 | T1, T2, T6, T10 |
| EC-8 | T1, T9 |
| EC-9 | T5 |
| EC-10 | T1, T2, T3, T5 |

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene startet erst, wenn die vorige vollständig integriert und gegen ihre AC-IDs geprüft ist: Datenbank & Regeln (E1) → Vertragsregeln & Speichern (E2) → Vertrags-Datenzugriff & Actions (E3) → Dialogfenster & „Miete“ (E4) → „Anpassungen“ (E5) → Vertragsdetail (E6).
- **Warum sechs Ebenen:** Die Komponenten bilden eine Import-Kette (Dialogfenster → Registerkarte „Anpassungen“ → Vertragsdetail); jede baut auf der fertigen vorigen auf, statt gegen eine noch nicht vorhandene Schnittstelle zu raten. Ebenso brauchen `mietvertrag.data` (T6) die erweiterten Typen aus T4 und die Actions (T7, T8) die Datenmodule.
- **`[P]` verlangt disjunkte Dateien.** Innerhalb jeder Ebene teilen sich die `[P]`-Aufgaben keine Datei; T2 liest `mietvertrag.rules.ts` nur über `import type` und ändert es nicht.
- **Grob, nicht mikro – und nie größer als ein Subagenten-Kontext.** Jede Aufgabe hat ein Anliegen und zwei Dateien (Modul + Test); nur T1 ist eine einzelne, umfangreiche Migration.
- Während `/build` läuft jede `[P]`-Aufgabe der aktiven Ebene in einem eigenen Subagenten; der Hauptagent integriert, prüft gegen die AC-IDs der Ebene und hakt hier ab. Subagenten erklären sich nie selbst für fertig – es gibt einen Prüfverantwortlichen.
