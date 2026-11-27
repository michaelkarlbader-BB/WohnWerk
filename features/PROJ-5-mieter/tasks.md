# PROJ-5 Aufgaben – Mieter

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan – die Brücke zwischen Vertrag (WAS) und Umsetzung (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe sind disjunkt zu allen anderen `[P]`-Aufgaben derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe verweist auf die AC-IDs aus `spec.md` – die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung, die nur du im Dashboard eines Anbieters machen kannst: `where:` statt `files:`, nie `[P]`, von dir abgehakt – `/build` übergibt sie, `/deploy` liefert nicht aus, solange sie offen ist.
> `[user go-live]` = dasselbe, braucht aber die Produktiv-URL bzw. das Prod-Projekt: niemand kann sie vor `/deploy` machen, sie blockiert weder `/qa` noch Approved.
> Owner: `/tasks` erstellt diese Datei; `/build` hakt die Kästchen ab – außer `[user]`-Aufgaben, die hakst du ab.
> Kein Statusfeld hier – der Status des Features steht AUSSCHLIESSLICH in `features/INDEX.md`.

Pfade ohne Präfix liegen unter `src/features/mieter/`; Routen unter `src/app/(angemeldet)/`.

**Voraussetzungen:**
- PROJ-1, PROJ-2 und PROJ-3 sind gebaut (`seiteSchuetzen`, `zugangPruefen`, Rahmen-Schnittstelle, Inhaltsmeldungen, `private.zweite_stufe_erfuellt()`, `private.set_updated_at()`, `Rueckfrage`, `FeldZeile`, `fehlerCode`).
- Eigener Zweig `feat/PROJ-5-mieter`; nicht committete Arbeit an `src/features/wohnungen/**` (PROJ-4) ist vorher committet, weil T3 und T4 dort Importe umstellen.
- Der Integrationstest in T6 braucht die beiden QA-Konten im Dev-Projekt (Variablen wie in PROJ-3).

**Keine `[user]`-Aufgaben:** `design.md` → „Einstellungen, die du selbst machst“: keine. Die Migration spielt `/build` ins Dev-Projekt ein, `/deploy` ins Prod-Projekt.

## Ebene 1 — Datenbank, reine Regeln, gemeinsame Bausteine

- [x] T1 [P]  Migration: Tabelle `tenants` laut `design.md` → Datenmodell (ID vom Browser, Eigentümer mit Mitlöschen beim Konto, Version ≥ 1, Anrede Frau/Herr/kein Wert, Namen, Telefon, E-Mail, weitere Anschrift ganz oder gar nicht, Notiz ≤ 1.000; **alle** Feldregeln als Prüfregeln; keine Eindeutigkeitsregel außer der ID); Zeitstempel-Trigger `private.set_updated_at()`; vier Eigentümer-Regeln + einschränkende 2FA-Regel; Funktion `public.save_tenant(…)` mit Aufrufer-Rechten, nur für angemeldete Nutzer ausführbar (neu / ID-Wiederholung bei Version 1 = Änderung, sonst `konflikt`; Versionsprüfung; `nicht_gefunden` ohne Neuanlage; Dubletten-Prüfung nur bei neuem oder geändertem Namensschlüssel und ohne Bestätigung, nur unter eigenen Mietern → `name_vorhanden` + Anzeigename; schreibt immer alle Felder); ins Dev-Projekt einspielen  · files: supabase/migrations/<zeit>_mieter.sql  · → AC-6, AC-8, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18, AC-20, AC-21, AC-22, AC-23, EC-1, EC-2, EC-5
- [x] T2 [P]  Reine Regeln: Anzeigename „Nachname, Vorname“ bzw. nur Nachname, Namensschlüssel (getrimmt, kleingeschrieben, Vorname leer = leer), Sortierung nach Name/Telefon/E-Mail in deutscher Schreibweise (Ä bei A, Groß/klein egal) mit leeren Werten am Ende in beiden Richtungen, Anruf-Ziel (nur `+` und Ziffern), „N Mieter“ / „1 Mieter“, Löschfrage-Text + Test  · files: src/features/mieter/mieter.rules.ts, src/features/mieter/mieter.rules.test.ts  · → AC-2, AC-3, AC-4, AC-8, AC-9, AC-17, EC-4, EC-5, EC-6
- [x] T3 [P]  Formular-Bausteine verschieben (rein mechanisch, ohne Verhaltensänderung): `Rueckfrage` → `src/components/formular/rueckfrage.tsx`; `FeldZeile` + `fehlerAttribute` (+ `feldId` mit Präfix als Eingabe) → `src/components/formular/feld-zeile.tsx`; `EintragDialog`, `loeschFrage` und die ans Wohnungsformular gebundenen Felder bleiben in `wohnungen`; Importe umstellen. Die vorhandenen PROJ-3-Komponententests bleiben unverändert grün  · files: src/components/formular/rueckfrage.tsx, src/components/formular/feld-zeile.tsx, src/features/wohnungen/components/rueckfrage.tsx, src/features/wohnungen/components/formular-feld.tsx, src/features/wohnungen/components/register-eigentum.tsx, src/features/wohnungen/components/register-hausgeld.tsx, src/features/wohnungen/components/register-kauf-afa.tsx, src/features/wohnungen/components/wohnung-detail.tsx, src/features/wohnungen/components/wohnungen-liste.tsx  · → AC-8, AC-17, AC-18
- [x] T4 [P]  `fehlerCode` nach `src/lib/fehler-code.ts` verschieben (rein mechanisch), seinen Test aus `wohnung.actions.test.ts` mitnehmen; Importe in Datenmodul, Actions und den beiden Wohnungs-Seiten umstellen  · files: src/lib/fehler-code.ts, src/lib/fehler-code.test.ts, src/features/wohnungen/wohnung.data.ts, src/features/wohnungen/wohnung.actions.ts, src/features/wohnungen/wohnung.actions.test.ts, src/app/(angemeldet)/wohnungen/page.tsx, src/app/(angemeldet)/wohnungen/[id]/page.tsx  · → AC-26

## Ebene 2 — Eingaberegeln & Datenzugriff

- [x] T5 [P]  Schema für Formular und Server: Anrede, Vorname ≤ 50, Nachname Pflicht 1–50 (nur Leerzeichen = fehlt), Telefon ≤ 30 mit erlaubten Zeichen, E-Mail gültig ≤ 254, weitere Anschrift ganz oder gar nicht (Fehler unter jedem fehlenden Feld; PLZ 1–10 Buchstaben/Ziffern/Leerzeichen/Bindestrich), Notiz ≤ 1.000; trimmen, leer = kein Wert; Namen mit Umlauten, ß, Akzenten, Bindestrich, Apostroph unverändert; Version 1 … 2.147.483.647; jede Meldung deutsch und feldbezogen + Test  · files: src/features/mieter/mieter.schema.ts, src/features/mieter/mieter.schema.test.ts  · → AC-6, AC-7, AC-10, AC-13, AC-14, AC-15, AC-16, AC-23, EC-6
- [x] T6 [P]  Datenzugriff (server-only): Liste lesen (ID, Vorname, Nachname, Telefon, E-Mail), Mieter vollständig lesen (mit Version), speichern über `save_tenant`, löschen (nicht vorhanden = erledigt); feste Ergebnis-Codes statt Datenbankfehlern + Integrationstest gegen Dev mit beiden QA-Konten: Konflikt bei gleicher Version, `nicht_gefunden` ohne Neuanlage, Doppelanlage gleiche ID → eine Zeile (auch nach bestätigter Dublette), `name_vorhanden` bei neuem und umbenanntem Mieter, keine Rückfrage bei unverändertem Namen, keine Rückfrage über Kontogrenzen, Fremdzugriff (lesen/ändern/löschen/Funktion mit fremder ID), direkter Insert mit ungültigen Werten abgelehnt, geleerte Felder weg, Mitlöschen am Migrationstext belegt  · files: src/features/mieter/mieter.data.ts, src/features/mieter/mieter.data.test.ts  · → AC-8, AC-17, AC-18, AC-20, AC-21, AC-22, AC-23, EC-1, EC-2, EC-5

## Ebene 3 — Server Actions

- [x] T7  Server Actions `mieterSpeichern` (mit „gleicher Name bestätigt“) und `mieterLoeschen`: Zugang prüfen (fail closed), Schema prüfen, Datenmodul aufrufen, `{ ok: false, code, feldFehler? }` bzw. `name_vorhanden` mit Anzeigename zurückgeben; Protokoll nur Bereich, Datensatz-ID, `fehlerCode` + Test (Fehlerabbildung, keine Eingabewerte im Protokoll, Ablehnung ohne Zugang)  · files: src/features/mieter/mieter.actions.ts, src/features/mieter/mieter.actions.test.ts  · → AC-6, AC-8, AC-11, AC-17, AC-18, AC-20, AC-26, EC-1, EC-3

## Ebene 4 — Liste & Detail

- [x] T8 [P]  Mieterliste: Leerzustand „Noch keine Mieter erfasst“ + [Neuer Mieter…], Tabelle ab `md` (Name · Telefon · E-Mail, leer = „–“) mit sortierbaren Spaltenköpfen, Klick markiert / Doppelklick/Enter öffnet, Kartenliste unter `md` (Telefon als Anruf-Link, E-Mail als Mail-Link, übrige Karte öffnet; Zielflächen ≥ 44 px), Löschen eines markierten Mieters mit Rückfrage → „Mieter gelöscht.“, Meldungen an den Rahmen (Neu, Bearbeiten/Löschen nur mit Markierung, Aktualisieren, Anzahl) + Test  · files: src/features/mieter/components/mieter-liste.tsx, src/features/mieter/components/mieter-liste.test.tsx  · → AC-1, AC-2, AC-3, AC-4, AC-5, AC-17, AC-19, EC-4, EC-6
- [x] T9 [P]  Mieterdetail: react-hook-form + Schema, Formular mit `method="post"`, Gruppen Person (Anrede als Optionsgruppe, Standard „keine Angabe“) · Kontakt · Weitere Anschrift (mit Hinweis) · Notiz (fester Hinweis zu sensiblen Angaben); Kopfzeile „Nachname, Vorname“; Fokus auf Vorname bei Neu; Speichern (Knopf während Anfrage gesperrt, „Mieter gespeichert.“, nach Neuanlage Adresse `/mieter/<id>` ohne Verlaufseintrag) / Abbrechen; Fokus auf erstes fehlerhaftes Feld; Dialoge: Dublette („Speichern“ sendet mit Bestätigung erneut / „Abbrechen“), Löschen → „Mieter gelöscht.“ und Liste, Konflikt („Neu laden“ – auf `/neu` öffnet es `/mieter/<id>` –, „Abbrechen“), Speichern fehlgeschlagen; `nicht_gefunden` → Nicht-gefunden-Anzeige; Meldungen an den Rahmen (Detailtitel, ungespeichert, Neu, Löschen, Aktualisieren mit Rückfrage bei ungespeicherten Änderungen) + Test  · files: src/features/mieter/components/mieter-detail.tsx, src/features/mieter/components/mieter-detail.test.tsx  · → AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-17, AC-18, AC-24, EC-1, EC-2, EC-3, EC-5

## Ebene 5 — Routen & Rahmen

- [x] T10 [P]  Listenseite `/mieter` (bisher von der Auffangroute bedient): `seiteSchuetzen`, Liste auf dem Server laden, Tab-Titel „WohnWerk – Mieter“; Zugangstest um `/mieter` ergänzen  · files: src/app/(angemeldet)/mieter/page.tsx, src/app/(angemeldet)/zugang.test.tsx  · → AC-1, AC-2, AC-3, AC-19, AC-25
- [x] T11 [P]  Detailroute: `seiteSchuetzen`; ID keine UUID oder Mieter fehlt/fremd → Nicht-gefunden-Anzeige des Rahmens; Tab-Titel per `generateMetadata` („WohnWerk – Mieter“, sonst „Seite nicht gefunden“), Lesen einmal je Anfrage (React `cache`); Ladefehler nur mit `fehlerCode` protokolliert + Test  · files: src/app/(angemeldet)/mieter/[id]/page.tsx, src/app/(angemeldet)/mieter/[id]/page.test.tsx  · → AC-5, AC-9, AC-20, AC-25, AC-26, EC-1
- [x] T12 [P]  Neu-Route: `seiteSchuetzen`; leeres Detail mit neuer, im Browser vergebener ID; Tab-Titel nur „WohnWerk – Mieter“ + Test  · files: src/app/(angemeldet)/mieter/neu/page.tsx, src/app/(angemeldet)/mieter/neu/page.test.tsx  · → AC-6, AC-25, EC-2
- [x] T13 [P]  Bereich freischalten: `mieter` in `navigation.rules.ts` auf `gebaut: true`; Rahmen-Unit-Tests, die „Mieter“ als ausgegrauten Bereich erwarten, auf „Mietverträge“ als Beispiel umstellen (nur Testerwartungen, kein Rahmenverhalten)  · files: src/components/rahmen/navigation.rules.ts, src/components/rahmen/navigation.rules.test.ts, src/components/rahmen/bereichsliste.test.tsx, src/components/rahmen/menueleiste.test.tsx, src/components/rahmen/schublade.test.tsx, src/components/rahmen/use-menues.test.tsx, src/components/rahmen/rahmen.rules.test.ts, src/components/rahmen/rahmen-kontext.test.tsx, src/components/rahmen/ungespeichert-waechter.test.tsx  · → AC-19
- [x] T14 [P]  Rahmen-E2E-Tests: „Mieter“ als ausgegrauten/deaktivierten Bereich auf „Mietverträge“ umstellen  · files: tests/rahmen-handy.spec.ts, tests/rahmen-menue-status.spec.ts, tests/rahmen-navigation.spec.ts  · → AC-19

## AC-Abdeckung

| AC/EC | Aufgaben |
| --- | --- |
| AC-1 – AC-5 | T2, T8, T10, T11 |
| AC-6 – AC-8 | T1, T2, T3, T5, T6, T7, T9, T12 |
| AC-9 – AC-12 | T2, T5, T7, T9, T11 |
| AC-13 – AC-16 | T1, T5, T9 |
| AC-17 | T1, T2, T3, T6, T7, T8, T9 |
| AC-18 | T1, T3, T6, T7, T9 |
| AC-19 | T8, T10, T13, T14 |
| AC-20 – AC-23 | T1, T5, T6, T7, T11 |
| AC-24 | T9 |
| AC-25 | T10, T11, T12 |
| AC-26 | T4, T7, T11 |
| EC-1 – EC-3 | T1, T6, T7, T9, T11, T12 |
| EC-4 – EC-6 | T1, T2, T5, T6, T8, T9 |

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene startet erst, wenn die vorige vollständig integriert und gegen ihre AC-IDs geprüft ist: Datenbank/Regeln/Bausteine (E1) → Schema/Datenzugriff (E2) → Actions (E3) → Liste/Detail (E4) → Routen/Rahmen (E5).
- **`[P]` verlangt disjunkte Dateien.** Alle `[P]`-Aufgaben einer Ebene haben getrennte `files:`-Mengen (geprüft).
- **Grob, aber nie größer als ein Subagent-Kontext.** T3, T4 und T13 liegen über fünf Dateien, ändern aber nur Importpfade bzw. Testerwartungen.
- Während `/build` läuft jede `[P]`-Aufgabe der aktiven Ebene in einem eigenen Subagenten; der Hauptagent integriert, prüft gegen die AC-IDs der Ebene und hakt hier ab. Subagenten erklären sich nie selbst für fertig – es gibt einen Prüfverantwortlichen.
