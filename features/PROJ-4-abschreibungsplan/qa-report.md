# QA-Bericht – PROJ-4: Abschreibungsplan

**Geprüft:** 2026-11-26 · Branch `feat/PROJ-4-abschreibungsplan` @ `ef3d076`
**App-URL:** `http://localhost:3000` (`probe.kind: http`, laufender `npm run dev` aus diesem Projektordner; Supabase-Dev-Projekt)
**Prüfer:** QA Engineer (KI). Drei unabhängige `qa-engineer`-Lanes (Abnahme, Sicherheit, Regression), die den Build nie gesehen haben. Zusammenführung, Unit-Tests und Bericht durch den Owner.
**Umfang:** `full` – erster `/qa`-Lauf für PROJ-4.

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)

## Läufe und Werkzeuge

- [x] **Testsuite** einmal vor den Lanes: `npm test` → **46 Dateien, 939 bestanden, 0 fehlgeschlagen, 0 übersprungen** (`scratchpad/qa-proj4-suite.log`). Der Integrationstest `wohnung.data.test.ts` lief also wirklich gegen das Dev-Projekt.
- [x] **E2E-Suite** aus `/e2e-tests PROJ-3` einmal als Regression: `npm run test:e2e` → **106 bestanden** (3,2 min; Chromium, Firefox, WebKit, Mobile Safari; `scratchpad/qa-proj4-e2e.log`).
- [x] **Migrationen im Dev-Projekt:** `supabase migration list --remote` → `20261126120000` und `20261126130000` lokal = remote (Sicherheits-Lane, nur lesend).
- [!] **Migrations-Roundtrip** (zurücksetzen und neu einspielen) – NOT VERIFIED: kein lokaler Supabase-Stack (Strategie `two-projects`), das Dev-Projekt wird nicht zurückgesetzt. Reihenfolge und Verträglichkeit statisch geprüft (Regressions-Lane).
- [x] **Laufzeitproben:**
  - Beide QA-Konten über temporäre Einzeltest-Dateien nach dem Muster von `wohnung.data.test.ts`; Zugangsdaten nur im Speicher.
  - Seiten per GET, Server Action per `Next-Action`-POST, direkte RPC- und Tabellenzugriffe.
  - Eine temporäre Playwright-Probe (Chromium) für Liste, Kauf & AfA, Registerkarten und die Rückfrage bei ungespeicherten Änderungen.
  - Aufgeräumt: alle Probe-Dateien gelöscht (`git status --short` zeigt nur die Dateien dieses Berichts), Testzeilen `QA-PROJ4-*` gelöscht (Rest 0 bei beiden Konten).
- [x] **Rechenregeln unabhängig nachgerechnet** (Abnahme-Lane) gegen § 7 Abs. 4/5a, § 7a Abs. 9, § 7b, § 52 Abs. 15a EStG in der Auslegung des BMF-Schreibens vom 21.05.2025, Beispiel 7; Abweichung zu den BMF-Zahlen ≤ 0,31 € je Jahr.

## Acceptance Criteria

### Eingaben auf der Registerkarte

#### AC-1: Eingaben je Kombination, nicht geltende ausgeblendet
- [x] Felder je Kombination – `wohnung.schema.ts:529-538` (`geltendeFelder`), gerendert in `register-abschreibungsplan.tsx:120-151`; Tests `register-abschreibungsplan.test.tsx:69,80` grün.

#### AC-2: Speichern mit der Wohnung, Erfolgsmeldung, Rückfrage, Konflikt
- [x] Gleiche Transaktion – `20261126120000_abschreibung.sql` (`save_apartment`); Diff gegen `20261123120000_wohnung_wiederholung.sql` zeigt nur die sechs Spalten und `coalesce(acquisition_type,'kauf')`.
- [x] Speichern, Zurücklesen, Konflikt bei alter Version – `wohnung.data.test.ts:303-326` gegen Dev, grün.
- [x] Erfolgsmeldung und „ungespeichert“ – `wohnung-detail.test.tsx:389-405`; Rückfrage beim Verlassen per Browser-Probe bestätigt (Regressions-Lane).

#### AC-3: Ungültige Werte werden nicht gespeichert, Fehler am Feld
- [x] Grenzwerte per Schema-Probe: Bemessungsgrundlage 0 / 0,00 / −1 abgelehnt, 0,01 angenommen; Fertigstellung 1799-12-31 und 2030-01-01 abgelehnt, 1800-01-01 und 2029-12-31 angenommen; Bauantrag nach Fertigstellung bzw. Übergang abgelehnt, gleiches Datum angenommen; Baubeginn vor Bauantrag bzw. nach Fertigstellung abgelehnt; Wechseljahr = erstes Jahr abgelehnt, mit § 7b erst ab erstem Jahr + 4 – `wohnung.schema.ts:437-466`.
- [x] Feldfehler, „!“ an der Registerkarte, Sprung dorthin – `wohnung-detail.test.tsx:377`.
- [x] Datenbank als zweite Linie – `wohnung.data.test.ts:337-374` grün; 35 direkte RPC-Proben mit falschen Typen und Werten → `ungueltig` (Sicherheits-Lane).
- [x] Neu von QA: `abschreibung.grenzwerte.test.ts` (Formularregeln an den Grenzen).

#### AC-4: Nicht geltende Felder werden beim Speichern geleert
- [x] Schema-Probe: Herstellung → Kauf mit linear leert Fertigstellung, Bauantrag, Baubeginn, Wechseljahr; ungültige Werte in ausgeblendeten Feldern blockieren nicht – `wohnung.schema.ts:540-550`.
- [x] Serverseitig mit echter Action und echter Datenbank: alle vier Spalten `null` (Sicherheits-Lane).

### Grundlagen der Berechnung

#### AC-5: AfA-Beginn je Erwerbsart
- [x] Kauf im Monat des Übergangs (07/2024 → 6 Monate), Herstellung im Monat der Fertigstellung (09/2027 → 4 Monate) – `abschreibung.rules.ts:168-170`, Probe.

#### AC-6: Bemessungsgrundlage laut Kostenabrechnung vor errechnetem Wert
- [x] Vorrang und Herkunft – `abschreibung.rules.ts:157-165`, `:438-441`; Herstellung ohne Wert → „fehlt“; Tests `register-abschreibungsplan.test.tsx:90,97`.

#### AC-7: Teiljahre monatsgenau
- [x] Beginn Juli → 6 Monate = 3.000,00 € bei 300.000 € und 2 %; Verkauf 30.04.2031 → 4 Monate × Festbetrag ÷ 12 = 1.574,71 € – `abschreibung.rules.ts:264-265`, Probe.

#### AC-8: Rundung auf Cent, Restwert = BMG − Summe, Ende bei 0,00 €
- [x] Kaufmännische Rundung `abschreibung.rules.ts:139-143`, Restwert `:300-301`; Probe linear 2/2,5/3 %, degressiv mit Wechsel, § 7b, BMG 1 ct / 7 ct / 1,00 €: Summe = BMG, Ende bei 0,00 €, nichts negativ.
- [ ] BUG-1: degressiv **ohne** Wechseljahr endet nach 120 Jahren mit Restwert > 0 (siehe unten).

#### AC-9: „für Anlage V“ auf volle Euro aufgerundet
- [x] `abschreibung.rules.ts:146-148` (`Math.ceil`); Test `abschreibungsplan-tabelle.test.tsx:59`; neu von QA: `abschreibung.grenzwerte.test.ts` (0, 1, 100, 101, 412.000, 412.001 Cent).

### Modelle

#### AC-10: Linear 2 / 2,5 / 3 %
- [x] Linear 2 % mit Teiljahr → 51 Zeilen, letzte Zeile 3.000 € Rest; linear 3 % bei 333.333,33 € ab Mai → 34 Zeilen, letzte Zeile 6.666,66 € – `abschreibung.rules.ts:286-289`, Probe.

#### AC-11: Degressiv 5 % vom Restwert des Vorjahres
- [x] Probe 500.000 € ab März: Jahre 1–14 centgenau gleich der Referenzrechnung (20.833,33 €, 23.958,33 €, 22.760,42 € …) – `abschreibung.rules.ts:282-285`.

#### AC-12: Wechsel zu linear
- [x] Wechsel 2038 (Planjahr 15, ND 33): A = Restwert ÷ 19 = 12.946,13 €, „ab hier linear“, letztes Jahr nimmt den Rest (12.946,06 €), 33 Zeilen, Ende bei 0; im Verkaufsjahr A × Monate ÷ 12 – `abschreibung.rules.ts:269-281,425-427`, `abschreibungsplan-tabelle.tsx:22`, Probe.

#### AC-13: Vorschlag Wechseljahr mit „Übernehmen“
- [x] ND 33 → 2038 (Planjahr 15), ND 50 → 2055 (Planjahr 32), mit gesetztem Wechseljahr kein Vorschlag – `abschreibung.rules.ts:325-329`; „Übernehmen“ ändert nur das Formular – `register-abschreibungsplan.tsx:111-114`, Test `register-abschreibungsplan.test.tsx:107`.

#### AC-14: Sonder-AfA § 7b und § 7a Abs. 9
- [x] BMF Beispiel 7 nachgerechnet: Teil 3 Jahr 4 42.868,75 € (BMF 42.869 €), Jahr 5 30.725,31 € (BMF 30.725 €), Sonder-AfA mindert den degressiven Buchwert in Jahr 1–4 nicht; Teil 1 Restwert 613.700,00 €, ab Jahr 5 13.341,30 € (÷ 46).
- [x] Linear 3 % + § 7b ab Dezember: volle 5 % ohne Zwölftelung, ab Jahr 5 ÷ 29; degressiv + § 7b mit Wechsel in Jahr 5: 614.506,25 € ÷ 29 = 21.189,87 €; Verkauf vor Jahr 5 beendet die Sonder-AfA – `abschreibung.rules.ts:273-294`, Probe.

#### AC-15: § 7b-Zeiträume, Grenzen, Ende 2026
- [x] Stichtage 31.08.2018 / 01.09.2018 / 31.12.2021 / 01.01.2022 / 31.12.2022 / 01.01.2023 / 30.09.2029 / 01.10.2029 korrekt; Baukostenobergrenze bei Gleichstand erlaubt, 1 ct darüber nicht (5.200 und 3.000 €/m²); Bauantrag 2020 und Beginn 06/2025 → Sonder-AfA nur 2025 und 2026, ab Jahr 5 trotzdem ÷ 29 – `abschreibung.rules.ts:123-126,191-217`; Kopf zeigt beide Werte – `register-abschreibungsplan.tsx:77-86`.
- [x] Neu von QA: `abschreibung.grenzwerte.test.ts` (alle Stichtage, Grenze ±1 ct, Ende 2026).

#### AC-16: Keine Sonder-AfA mit Grund, reguläre AfA trotzdem
- [x] Gründe Bauantrag fehlt / Wohnfläche fehlt / außerhalb / Obergrenze überschritten, zusätzlich `sonder_nach_2026` (in design.md dokumentiert); reguläre AfA läuft weiter, Spalte „–“ – `abschreibung.rules.ts:379-381`, Test `register-abschreibungsplan.test.tsx:135`.

### Verkauf, Miteigentum

#### AC-17: Ende im Verkaufsjahr
- [x] Verkauf 30.04.2031 → letzte Zeile 2031, 4 Monate, Restwert 125.977,01 € – `abschreibung.rules.ts:262-265,321`, Probe.

#### AC-18: Spalte „mein Anteil“
- [x] 33,33 % von 4.000,00 € = 1.333,20 €, Anlage V 1.334 €; bei Alleineigentum keine Spalte – `abschreibung.rules.ts:303,314-315`, `abschreibungsplan-tabelle.tsx:45-50`, Test `:98`.

### Anzeige

#### AC-19: Kopf und Tabelle
- [x] Kopf `register-abschreibungsplan.tsx:64-93`; Spalten und „bisher abgeschrieben bis Ende <Vorjahr>“ `abschreibungsplan-tabelle.tsx:36-52,150-152`; Tests `register-abschreibungsplan.test.tsx:90`, `abschreibungsplan-tabelle.test.tsx:49,77`.
- [ ] BUG-1: bei degressiv ohne Wechseljahr läuft die Tabelle nicht „bis zum Restwert 0“.

#### AC-20: Aktuelles Jahr hervorgehoben und sichtbar, „geplant“
- [x] Logik und jsdom: `aktuell`/`geplant` gegen das Stichtagsjahr vom Server, `scrollIntoView` – `abschreibungsplan-tabelle.tsx:11-27,107-109`, Test `:65`.
- [x] Tatsächliches Scrollen im Browser (Chromium) – nachgeholt durch `/e2e-tests`: `tests/PROJ-4-abschreibungsplan-kauf.spec.ts` (`aria-current` + `toBeInViewport` bei einer Zeile weit unten in der Tabelle). Firefox/Safari NOT VERIFIED.
- [ ] BUG-2: Scrollen wiederholt sich, wenn die Tabelle beim Tippen aus- und wieder eingehängt wird.

#### AC-21: Sofortige Neuberechnung mit ungespeicherten Eingaben
- [x] Komponenten-Probe mit `WohnungDetail`: Änderungen auf „Kauf & AfA“ (300.000 €, linear 3 %), „Allgemein“ (80 m²) und „Eigentum“ (50 %) → „Abschreibungsplan“ zeigt sofort 7.200,00 €, „mein Anteil (50 %)“ 3.600,00 €, Nur-Lese-Zeile aktuell; keine Speicher-Aktion – `register-abschreibungsplan.tsx:106-108`.

#### AC-22: Grauer Hinweis bei fehlenden Angaben
- [x] `abschreibung.rules.ts:128-134,230-234`, `register-abschreibungsplan.tsx:160-161`; halb getippte Beträge gelten als fehlend (`abschreibung.schema.ts:25,38`); Test `register-abschreibungsplan.test.tsx:120`.

#### AC-23: Handy-Ansicht
- [x] Logik und jsdom: Liste mit Jahr · Summe · für Anlage V · Restwert, Tippen klappt alle Werte auf – `abschreibungsplan-tabelle.tsx:55-96`, Test `:108`.
- [!] Darstellung bei 375 / 768 / 1440 px und Umschalten über `md` – NOT VERIFIED: kein Viewport.

### Plausibilitätshinweise

#### AC-24: Gelbe Hinweise, Plan trotzdem berechnet
- [x] Matrix an den Grenzen: linear 3 % bei 2022 ja / 2023 nein; 2 % bei 1924 ja / 1925 nein; 2,5 % bei 1924 nein / 1925 ja; degressiv Kauf 30.09.2023 ja / 01.10.2023 nein / Übergang ≠ Fertigstellungsjahr ja; degressiv Herstellung ohne Baubeginn ja / 01.10.2023 nein / 01.10.2029 ja; § 7b Kauf nicht neu ja; Baujahr ≠ Fertigstellung ja – `abschreibung.rules.ts:390-422`, Probe.
- [x] Neu von QA: `abschreibung.grenzwerte.test.ts` (Fenster 01.10.2023–30.09.2029 für Kauf und Baubeginn).
- [ ] BUG-3: Hinweis „Wechseljahr liegt nicht mehr im Plan“ mit falscher Begründung bei zu frühem Wechseljahr (nur Live-Vorschau).

#### AC-25: Fester § 7b-Hinweis
- [x] Text wie in der Spec – `abschreibung.rules.ts:386-387,420`, Test `abschreibung.rules.test.ts:449`.

#### AC-26: Keine Plausibilitätshinweise in der Wohnungsliste
- [x] `grep "abschreibung" src/features/wohnungen/components/wohnungen-liste.tsx` → 0 Treffer; Test `wohnung-detail.test.tsx` (AC-26); Browser-Probe der Liste ohne Plan-Hinweise (Regressions-Lane).

### Datenschutz

#### AC-27: Protokolle ohne Beträge und Daten; Zugriff und Löschen wie die Wohnung
- [x] Einzige Protokollstelle `wohnung.actions.ts:31-33`. Echte Ablehnung und DB-Fehlerpfad: `console.error` erhielt nur Bereich, ID, Code; keiner der eingeschleusten Werte im Protokoll (Sicherheits-Lane). Rechenfunktion ohne `console` und `throw`.
- [x] Zugriff und Löschen über die bestehenden Regeln von `apartments` (`20261122120000_wohnungen.sql:14,201-218`); keine neuen Grants oder Policies; Fremdzugriff siehe Sicherheit.

## Edge Cases

#### EC-1: Beginn in der Zukunft
- [x] Fertigstellung 09/2027 bei Stichtag 26.11.2026: alle Zeilen „geplant“, bisher 0,00 € – Probe.

#### EC-2: Verkauf im Beginnjahr
- [x] § 7b, Beginn 03/2025, Verkauf 15.08.2025: genau eine Zeile, 6 Monate, AfA 3.000 € + volle 5 % Sonder-AfA – Probe.

#### EC-3: Verkauf vor AfA-Beginn
- [x] Fertigstellung 01.09.2027, Verkauf 31.08.2027 → „Verkauf vor AfA-Beginn – kein Abschreibungsplan“; auch im selben Monat vor dem Fertigstellungstag – `abschreibung.rules.ts:237`, `register-abschreibungsplan.tsx:163`.

#### EC-4: Wechseljahr nach Verkauf oder Planende
- [x] Wechsel 2040 bei Verkauf 03/2038: durchgehend degressiv, Hinweis `wechsel_ausserhalb` – `abschreibung.rules.ts:419`, Probe.

#### EC-5: Spätere Änderung rechnet alles neu
- [x] Keine Planwerte gespeichert (Migration legt nur sechs Eingabe-Spalten an); jede Anzeige rechnet neu (AC-21-Probe).

#### EC-6: Sehr kleine Bemessungsgrundlage
- [x] Alle vier Modelle × 1 ct / 7 ct / 1,00 € × Beginn Januar und Juli: nichts negativ, Summe = BMG, Ende bei 0,00 € – `abschreibung.rules.ts:289,293,298`.

#### EC-7: Modellwechsel wirkt rückwirkend
- [x] Keine Modell-Historie – `abschreibung.rules.test.ts:367`, AC-21-Probe.

#### EC-8: Bauantrag 2022
- [x] 01.01.2022 und 31.12.2022 → keine Sonder-AfA, Hinweis „Bauantrag außerhalb der § 7b-Zeiträume“ – Probe, `abschreibung.grenzwerte.test.ts`.

### Weitere geprüfte Grenzfälle ohne Befund
Herstellung mit zusätzlichem Übergangsdatum (Beginn = Fertigstellung) · Wechsel im Verkaufsjahr zeitanteilig · ND degressiv bei Baujahr 2000 = 50 · Höchstwert × Wohnfläche ohne Rundungsfehler · halb getipptes Wechseljahr wird ignoriert · Wechselfeld bei linear wird ignoriert.

## Sicherheit (Red Team)

Kontrollen nach `docs/kit/guides/security.md`: SEC-01, -02, -03, -05, -06, -08; SEC-04 nur zur Einordnung; SEC-07 entfällt (keine Modell-Anbindung).

- [x] **Ohne Anmeldung (SEC-03):** `/`, `/wohnungen`, `/wohnungen/<uuid>`, `/wohnungen/neu` → `307 → /anmelden`; Server Action ohne Sitzung → `307`; Zugang zuerst geprüft `wohnung.actions.ts:75`, fail closed `:39-46`.
- [x] **Anon-Key direkt:** `rpc save_apartment`, `select` und `PATCH` der neuen Spalten → `42501` (`20261126120000_abschreibung.sql:211`, `revoke … from public, anon`).
- [x] **Inaktivität:** ohne bzw. mit 31 Minuten altem `ww-aktiv`-Cookie → `307 → /anmelden`.
- [x] **Fremde Daten (SEC-03):**
  - Konto B liest die neuen Spalten von A über REST → `[]`; `GET /wohnungen/<A-id>` als B enthält keinen Wert von A.
  - RPC als B gegen A: `p_neu=false` → `nicht_gefunden`, `p_neu=true` → `ungueltig`; A's Zeile unverändert.
  - REST `PATCH`/`DELETE` von B → `[]`, `INSERT` mit `owner_id = A` → `42501`.
  - Server Action über HTTP als B gegen A → `nicht_gefunden` / `ungueltig`, A unverändert.
  - Gefälschte `owner_id`, `version`, `id` in `p_daten` werden ignoriert (`20261126120000_abschreibung.sql:91`); zusätzliche Schlüssel verwirft das Zod-Objekt.
- [x] **Eingaben (SEC-02):** 35 direkte RPC-Fälle mit Typverwechslung, Grenzwerten und SQL-/Skript-Texten → `ungueltig`, Tabelle intakt; keine dynamische SQL (`set search_path = ''`, `security invoker`). Widersprüchliche Kombinationen an der Datenbank abgelehnt, auch der in `…130000` korrigierte NULL-Fall. Server Action: Typverwechslungen und Injektionstexte → `code: 'eingabe'`.
- [x] **XSS in der Ausgabe:** neue Spalten alle typisiert; `grep -rn "dangerouslySetInnerHTML|innerHTML|eval(|new Function" src` (ohne Tests) → 0; Hinweistexte sind Konstanten.
- [!] **Rate Limiting** – NOT VERIFIED: nicht implementiert (für das MVP optional); 30 abgelehnte Speicheraufrufe ohne Drosselung beobachtet.
- [!] **Brute Force / Konto-Enumeration / Massen-Registrierung (SEC-04)** – NOT VERIFIED: nicht anwendbar. PROJ-4 hat keine eigene Anmeldung, Registrierung oder Prüfung von Zugangsdaten (gehört zu PROJ-1); `tasks.md` hat keine `[user]`-Aufgaben.
- [x] **Zugangsdaten und Personendaten nicht in der URL (SEC-05):** die Registerkarte hat kein eigenes Formular; Felder liegen in `wohnung-detail.tsx:285` (`method="post"`, `handleSubmit`); „Übernehmen“ und Aufklappen sind `type="button"` (`register-abschreibungsplan.tsx:179`, `abschreibungsplan-tabelle.tsx:65`).
- [x] **Keine Geheimnisse im Client-Bundle (SEC-01):** 139 Dateien in `.next/static` und `.next/dev/static`, Serverwerte (`BREVO_API_KEY`, `LOGIN_SPERRE_SCHLUESSEL`, QA-Zugangsdaten) im Speicher verglichen → 0 Treffer; `service_role`, `sb_secret_` → 0; keine neuen Umgebungsvariablen.
- [x] **Keine Geheimnisse in git:** `git log -p --all` nach Schlüsselmustern → 0; nur `.env.local.example` getrackt.
- [x] **Keine sensiblen Felder in Antworten:** Seite enthält weder `owner_id` noch Nutzer-UUID (`wohnung.data.ts:109-177`); Action antwortet nur mit Code und Feldmeldung.
- [x] **Protokolle (AC-27):** siehe AC-27.
- [x] **Browser-Header (SEC-06) auf dem Dev-Server:** `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, HSTS. Produktion bei Vercel nicht geprüft.
- [!] **2FA-Zwang zur Laufzeit (ADR-001)** – NOT VERIFIED: kein QA-Konto mit 2FA. Regel bestätigt: `20261122120000_wohnungen.sql:217-221` gilt `for all` auf `apartments`; Action verlangt `stufe === 'voll'` (`wohnung.actions.ts:42`).
- [!] **Kontolöschung zur Laufzeit** – NOT VERIFIED: QA-Konten werden nicht gelöscht; Fremdschlüssel `owner_id … on delete cascade` bestätigt (`20261122120000_wohnungen.sql:14`).
- [ ] **Bekannt aus PROJ-3 – BUG-8 (Deferred) gilt auch für die neuen Spalten:** Der Eigentümer kann seine eigene Zeile direkt per PostgREST ändern (`grant … update … to authenticated`, `20261122120000_wohnungen.sql:203`). Damit lassen sich Versionsprüfung und die nur im Schema geprüften Regeln aus AC-3 umgehen (z. B. Wechseljahr = erstes Planjahr). Nur eigene Daten; die Datenbank-Prüfregeln und die Rechenfunktion halten. Kein neuer Bug – Behebung mit PROJ-3 BUG-8.

## Regression

- [x] **PROJ-4 berührt nur** `src/features/wohnungen/*` und die zwei Migrationen; `git log --grep=PROJ-4 -- src/components src/app src/lib src/proxy.ts tests` → 0 Commits.
- [x] **Entfernte Tests:** genau einer, der Platzhaltertest für PROJ-3 AC-15 (`register-stammdaten.test.tsx`), legitim laut `spec.md` „ersetzt PROJ-3 AC-15“.
- [x] **PROJ-3 Liste (AC-2, AC-4, AC-18):** `LISTEN_SPALTEN` unverändert; Browser-Probe: Zeile erscheint, „1 Wohnung“, kein Plan-Hinweis.
- [x] **PROJ-3 Kauf & AfA (AC-13, AC-14):** `bemessungAusFormular` 1:1 nach `wohnung.schema.ts:169-185` verschoben; Browser-Probe 300.000 € + 30.000 € bei 20 % → 264.000,00 €, gespeicherte Werte nach Neuladen zurück.
- [x] **PROJ-3 Registerkarten und Fehlermarkierung (AC-10):** Tabs in richtiger Reihenfolge; Kaufpreis „abc“ markiert nur „Kauf & AfA“.
- [x] **Rahmen (PROJ-3 AC-17, PROJ-2 AC-27/29/32):** Öffnen der Registerkarte macht das Formular nicht „ungespeichert“; Rückfrage bei echter Änderung; nach Speichern nicht mehr ungespeichert.
- [x] **Bestehende Wohnungen aus der Zeit vor PROJ-4:** Speichern mit dem alten Payload ohne neue Schlüssel → `ok`, Erwerbsart `kauf`, neue Felder `null`; Formular-Rundweg und erneutes Speichern identisch (Probe gegen Dev). Echte Altbestände gab es in den QA-Konten nicht, daher simuliert.
- [x] **Löschen mit Kaskade (PROJ-3 AC-29, AC-33)** – Probe und Suite-Tests grün.
- [x] **PROJ-1 öffentliche und geschützte Seiten** – `curl`: öffentliche Seiten 200, geschützte 307; Anmeldeformular `method="POST"` mit Turnstile.
- [x] **PROJ-2 Rahmen** – Code unverändert, E2E `rahmen-*` grün.
- [x] **Reihenfolge der Migrationen** – aufsteigend; Migration 2 ändert nur Constraints aus Migration 1; bestehende Zeilen erfüllen alle neuen Prüfregeln.

## Unit-Tests von QA

- [x] **Neu:** `src/features/wohnungen/abschreibung.grenzwerte.test.ts` – 30 Tests zu den genauen Grenzen: § 7b-Stichtage, Baukostenobergrenze ±1 ct, Ende 2026, Fenster für degressive AfA (Kauf und Baubeginn), Aufrundung für die Anlage V, Formularregeln aus AC-3. `npx vitest run src/features/wohnungen/abschreibung.grenzwerte.test.ts` → 30 bestanden.
- [x] **Fehlerrunde:** Runde 1 hat alle Grenzen im Code um einen Schritt verengt (18 rot). Runde 2 hat sie erweitert und das Minimum aus BMG und Höchstwert entfernt (12 rot). Jeder Test wurde in einer der beiden Runden rot. Danach wiederhergestellt, 30 grün.
- Die übrige Logik (Rechenkern, Umwandlung, Schema, Tabelle, Registerkarte) hat bereits eigene Tests neben den Modulen; keine weiteren Hooks oder Hilfsfunktionen ohne Test gefunden.

## E2E Tests

_Geschrieben von `/e2e-tests PROJ-4` am 2026-11-26 – drei kritische Abläufe, vom Nutzer ausgewählt (die Handy-Ansicht bleibt bei den Komponententests). Läuft in Chromium mit dem angemeldeten QA-Konto; jeder Test legt seine eigene Wohnung an und löscht sie wieder._

- [x] **Kauf: Plan live aus den Kaufdaten** (AC-6, AC-7, AC-9, AC-19, AC-20, AC-21) – `tests/PROJ-4-abschreibungsplan-kauf.spec.ts` – bestanden. Prüft Kopf und erstes Teiljahr, die Aufrundung für die Anlage V (4.000,01 € → 4.001 €), die Markierung des aktuellen Jahres, dass es **im sichtbaren Bereich** steht (`toBeInViewport`), „bisher abgeschrieben“ und die sofortige Neuberechnung nach einer ungespeicherten Änderung auf „Kauf & AfA“.
- [x] **Bauherr mit Sonder-AfA § 7b** (AC-1, AC-2, AC-5, AC-14, AC-15, AC-22, AC-25) – `tests/PROJ-4-abschreibungsplan-bauherr.spec.ts` – bestanden. Prüft das Einblenden der Felder, den Fehlt-Hinweis, die volle Sonder-AfA im zeitanteiligen ersten Jahr, die Restwert-AfA ab Jahr 5 (205.500 € ÷ 29 = 7.086,21 €) und dass Eingaben und Plan nach dem Neuladen gleich sind.
- [x] **Degressiv: Wechsel übernehmen** (AC-2, AC-11, AC-12, AC-13) – `tests/PROJ-4-abschreibungsplan-wechsel.spec.ts` – bestanden. Prüft den Vorschlag „lohnt ab 2038“, „Übernehmen“, „ab hier linear“, gleiche Beträge bis zum Restwert 0,00 € in 2056 und das gespeicherte Wechseljahr nach dem Neuladen.
- [x] **Fehlerrunden:** Runde A (Anlage V gerundet statt aufgerundet, Sonder-AfA gezwölftelt, „Übernehmen“ trägt das Folgejahr ein) und Runde B (kein Scrollen, Fertigstellung und Wechseljahr nicht gespeichert). Jeder Test fiel genau am betroffenen Schritt (z. B. `toBeInViewport` → „viewport ratio 0“, Wechselfeld „2039“ statt „2038“), danach zurückgesetzt und grün.
- [x] **Gesamte Suite:** `npm run test:e2e` → 107 bestanden, 1 fehlgeschlagen. Der Fehlschlag ist `tests/rahmen-handy.spec.ts:105` (PROJ-2, Mobile Safari) und hat mit PROJ-4 nichts zu tun: einzeln 3× grün (`--repeat-each=3`), wackelt unter Parallel-Last. Erfasst als TD-1 in `docs/tech-debt.md`.

## Not Verified In This Run

- [!] Darstellung im Browser (Chrome / Firefox / Safari) der Registerkarte – keine Browser-Engine in den Lanes für Darstellung; nur `/e2e-tests`.
- [!] Responsive Darstellung bei 375 / 768 / 1440 px, Umschalten Tabelle ↔ Liste an `md` (AC-23) – kein Viewport.
- Tatsächliches Scrollen zur Zeile des aktuellen Jahres (AC-20) und der Ablauf Ende-zu-Ende über die laufende App – **nachgeholt durch `/e2e-tests` (Chromium)**, siehe E2E Tests. Firefox und Safari bleiben offen.
- [!] Abgleich mit echten Werten des Steuerberaters (Erfolgskriterium 3) – keine echten Werte vorhanden; nur gegen das BMF-Beispiel geprüft. Die Zählweise des anteiligen ersten Jahres ist in der Spec noch offen.
- [!] Migrations-Roundtrip – kein lokaler Supabase-Stack.
- [!] Rate Limiting – nicht implementiert (für das MVP optional).
- [!] Brute Force / Enumeration – nicht anwendbar, PROJ-4 prüft keine Zugangsdaten.
- [!] 2FA-Zwang zur Laufzeit – kein QA-Konto mit 2FA.
- [!] Kontolöschung zur Laufzeit – QA-Konten werden nicht gelöscht.
- [!] Browser-Header in Produktion (Vercel) – nur auf dem Dev-Server geprüft.

## Bugs Found

### BUG-1 — Degressiv ohne Wechseljahr: Plan endet nach 120 Jahren mit Restwert über 0
- **Severity:** Low
- **Status:** Deferred
- **Class:** Ein Modell ohne natürliches Ende wird durch eine technische Grenze abgeschnitten statt durch ein im Vertrag festgelegtes Ende.
- **Control / AC:** AC-8, AC-19
- **Sweep:** `grep -n "MAX_PLANJAHRE" src/features/wohnungen/abschreibung.rules.ts` – 2 Treffer (Definition `:106`, Schleife `:260`), 1 betroffene Stelle.
- **Steps to Reproduce:**
  1. Wohnung mit degressiver AfA, Bemessungsgrundlage 500.000 €, Übergang 01.03.2024, Baujahr 2024, kein Wechseljahr.
  2. Registerkarte „Abschreibungsplan“ öffnen.
  3. Expected: Plan endet laut AC-8 „genau bei 0,00 €“, laut AC-19 „bis zum Restwert 0“; die Spec rechnet mit höchstens ~50 Zeilen.
  4. Actual: 120 Zeilen (2024–2143), letzter Restwert 1.070,52 €.
- **Hinweis:** Kein Jahresbetrag ist falsch; steuerlich erreicht die degressive AfA ohne Wechsel nie 0. Die Abweichung steht nur in den Umsetzungsnotizen von design.md, nicht in der Spec – eine Produktentscheidung (Ende festlegen, Zeilen kürzen oder AC-8/AC-19 anpassen, ggf. per `/refine`).

### BUG-2 — Scrollen zum aktuellen Jahr wiederholt sich beim Tippen
- **Severity:** Low
- **Status:** Deferred
- **Class:** Ein „nur einmal“-Effekt hängt an einer Komponente, die bedingt aus- und wieder eingehängt wird.
- **Control / AC:** AC-20 (design.md: „danach nicht erneut, damit der Nutzer beim Tippen nicht springt“)
- **Sweep:** `grep -rn "scrollIntoView" src --include=*.tsx | grep -v test` – 1 Treffer (`abschreibungsplan-tabelle.tsx:108`).
- **Steps to Reproduce:**
  1. Wohnung mit Erwerbsart „Herstellung als Bauherr“ und Fertigstellungsdatum, Registerkarte „Abschreibungsplan“ öffnen.
  2. Im Feld „Bemessungsgrundlage … laut Kostenabrechnung“ „300.000“ tippen.
  3. Expected: Die Zeile des aktuellen Jahres wird einmal je Öffnen der Registerkarte in den sichtbaren Bereich gescrollt.
  4. Actual: Bei „300.“ gilt der Wert als fehlend, die Tabelle verschwindet; bei „300.000“ erscheint sie neu und scrollt erneut – die Seite kann vom Eingabefeld wegspringen, besonders am Handy. Aus dem Code abgeleitet (`useEffect(…, [])` in `abschreibungsplan-tabelle.tsx:107-109`), im Browser nicht bestätigt.

### BUG-3 — Zu frühes Wechseljahr zeigt in der Vorschau den Hinweis „nicht mehr im Plan“
- **Severity:** Low
- **Status:** Deferred
- **Class:** Ein Sammel-Hinweiscode deckt mehrere Ursachen mit einem Text ab, der nur zu einer passt.
- **Control / AC:** EC-4, AC-24
- **Sweep:** `grep -n "wechsel_ausserhalb" src/features/wohnungen/abschreibung.rules.ts` – 3 Treffer, 1 Stelle setzt den Hinweis (`:419`).
- **Steps to Reproduce:**
  1. Wohnung mit degressiver AfA, Übergang 01.03.2024.
  2. Im Feld „Wechsel zu linear ab Jahr“ „2024“ tippen (bei § 7b auch 2025–2027), nicht speichern.
  3. Expected: Hinweis mit dem richtigen Grund (Wechsel frühestens im zweiten bzw. bei § 7b im fünften Planjahr).
  4. Actual: „Das Wechseljahr liegt nicht mehr im Plan (nach dem Verkauf bzw. dem Planende) …“. Beim Speichern meldet AC-3 den Fehler korrekt; gespeicherte Daten sind nicht betroffen.

## Summary
- **Acceptance Criteria:** 27/27 in ihrer Logik bestanden; AC-8 und AC-19 mit BUG-1, AC-20 mit BUG-2 (alle Low); AC-20 und AC-23 in der Browser-Darstellung NOT VERIFIED. Edge Cases 8/8 bestanden.
- **Bugs Found:** 3 gesamt (0 critical, 0 high, 0 medium, 3 low) – Open: 0, Deferred: 3. Dazu gilt PROJ-3 BUG-8 (Deferred) auch für die neuen Spalten.
- **Security:** 25 Prüfungen verifiziert, 5 NOT VERIFIED (Rate Limiting – nicht implementiert; Brute Force/Enumeration – nicht anwendbar; 2FA-Zwang zur Laufzeit; Kontolöschung zur Laufzeit; Produktions-Header).
- **Production Ready:** YES – keine Critical/High-Bugs; die Browser-Darstellung und der Abgleich mit echten Steuerberater-Werten sind offen.
- **Recommendation:** Freigeben; `/e2e-tests PROJ-4` für den Kernablauf empfohlen, die Low-Bugs gesammelt mit `/build PROJ-4 deferred`.

> „Production Ready: YES“ heißt *keine Critical/High-Bugs* – nicht, dass alles geprüft wurde. Die NOT-VERIFIED-Punkte oben sind weiter offen.
