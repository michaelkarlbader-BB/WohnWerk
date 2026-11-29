# QA-Bericht – PROJ-3: Wohnungen

**Geprüft:** 2026-11-28/29 · Branch `feat/PROJ-6-mietvertraege` @ `99994f3`
**App-URL:** `http://localhost:3000` (`probe.kind: http`, laufender Dev-Server, Supabase-Projekt „WohnWerk Dev“ mit zwei QA-Konten)
**Prüfer:** QA Engineer (KI). Drei unabhängige `qa-engineer`-Lanes (Akzeptanz, Sicherheit, Regression), die den Build nie gesehen haben. Zusammenführung und Bericht durch den Owner.
**Umfang:** **Nachprüfung in voller Breite.** Der vorige Bericht stammt aus Commit `b691b79` (2026-11-26). Diff seither: `git diff --stat b691b79..HEAD -- src supabase tests` → 109 Dateien. Anlass war der Fix für PROJ-6 BUG-1/2, der zwei Hausgeld-Regeln von PROJ-3 änderte; dazu kommen PROJ-4, -5 und -6, die PROJ-3-Code erweitert und umgebaut haben. Für PROJ-3 relevante Produktionsdateien:
- Migrationen `20261126120000_abschreibung.sql` (`save_apartment` neu, AfA-Spalten), `20261126130000_abschreibung_pruefregeln.sql`, `20261127130000_mietvertraege.sql` (Verweis Vertrag → Wohnung, Löschschutz), `20261128120000_eigentuemer_in_eindeutigkeitsregeln.sql` (Hausgeld-Regeln mit `owner_id`)
- `src/features/wohnungen/**` (actions, data, schema, rules, Komponenten), `src/app/(angemeldet)/wohnungen/**`
- gemeinsamer Code: `src/components/formular/*` (aus `wohnungen` verschoben), `src/lib/betrag-datum.rules.ts`, `src/lib/fehler-code.ts`, `src/components/rahmen/navigation.rules.ts`

Die Spec ist seit dem letzten Bericht unverändert (`git log b691b79..HEAD -- features/PROJ-3-wohnungen/` leer). Jedes AC und jeder EC wurde in diesem Lauf neu geprüft; nichts ist unbesehen übernommen.

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)

## Läufe und Werkzeuge

- [x] **Vitest** einmal vor den Lanes: `npm test` → **72 Dateien, 1376 bestanden**, 0 fehlgeschlagen, 0 übersprungen (`scratchpad/p3/suite-run.log`). Alle 72 Testdateien liefen, auch die Dev-DB-Tests mit `skipIf(!BEREIT)`.
- [x] **Playwright** (vorhandene Suite) einmal vor den Lanes: `npm run test:e2e` → **115 bestanden**, 0 rot (`scratchpad/p3/e2e-run.log`). Darunter alle 5 PROJ-3-Specs (Chromium).
- [x] **Gegenprobe Einzeldatei** (Lane 3): `npx vitest run src/features/wohnungen/wohnung.data.test.ts --reporter=verbose` → 32/32 bestanden, 0 übersprungen
- [x] **Typecheck und Struktur** (Lane 3): `npm run typecheck` → 0 Fehler; `npm run check:structure` → 191 Module, 0 Fehler
- [x] **Migrationsstand** (Lane 3): `supabase migration list --linked` → 10/10 lokal = Dev; `db push --dry-run` → „Remote database is up to date“. Nur neue Migrationsdateien, keine alte umgeschrieben.
- [!] **Production-Build und Lint:** nicht ausgeführt. Der Build würde den laufenden Dev-Server zerschießen. Typecheck und Struktur sind grün; der Build gehört zu `/deploy`.
- [!] **Migrations-Roundtrip:** kein lokaler Supabase-Stack (Strategie `two-projects`); Dev wird nicht zurückgesetzt.

## Akzeptanzkriterien

### Liste
- [x] **AC-1** Konto B (0 Wohnungen): SSR `/wohnungen` → „Noch keine Wohnungen erfasst“ und „Neue Wohnung…“, keine Tabelle (`wohnungen-liste.tsx:144-153`)
- [x] **AC-2**
  - SSR-Spalten: Bezeichnung · Anschrift · Wohnfläche · Hausgeld/Monat · Mieter · Gesamtmiete/Monat · Hinweis (Mieter und Gesamtmiete aus PROJ-6 AC-27)
  - natürlich sortiert: „WE 2“ vor „WE 10“
  - Umkehren per Klick nur im Komponententest „(AC-2)“ · [!] echter Klick nicht prüfbar
- [x] **AC-3** SSR: verkaufte Wohnung (2024-06-30) fehlt; Schalter „Verkaufte anzeigen“ vorhanden; „verkauft“ in `wohnung.rules.ts:270`; E2E `PROJ-3-wohnungen-verkauf-loeschen.spec.ts` grün
- [x] **AC-4** `anzahlText` (`wohnung.rules.ts:226-228`), Unit-Test „(AC-4)“, E2E `rahmen-menue-status.spec.ts:162` grün
- [x] **AC-5** SSR `<ul aria-label="Wohnungen">` mit Bezeichnung, Anschrift und Hinweis (`wohnungen-liste.tsx:243-261`) · [!] Umschalten bei `md` nicht prüfbar (kein Viewport)
- [x] **AC-6** Doppelklick/Enter `wohnungen-liste.tsx:213-215`, „Bearbeiten“ nur mit Markierung `:97-101`, Tests „(AC-6)“ · [!] echte Klicks nicht prüfbar

### Anlegen
- [x] **AC-7** Action `neu` → `{"ok":true,"version":1}`; `GET /wohnungen/<id>` → 200 mit Kopfzeile; E2E `PROJ-3-wohnungen-anlegen.spec.ts` grün
- [x] **AC-8** Leer, nur Leerzeichen, auch beim Bearbeiten → `eingabe` mit Feldfehlern an bezeichnung, strasse, plz und ort
- [x] **AC-9** „  qa-p3l1 we 10  “ neben „QA-P3L1 WE 10“ → `bezeichnung_vergeben` („Diese Bezeichnung gibt es schon.“), Anzahl unverändert. Garantie: Index `(owner_id, lower(name))` in `20261122120000_wohnungen.sql:115`, abgebildet in `20261126120000_abschreibung.sql:209-210`

### Detail und Bearbeiten
- [x] **AC-10** SSR-Kopfzeile „… – Hauptstraße 5a“; Registerkarten Allgemein · WEG · Kauf & AfA · Eigentum · Hausgeld · Abschreibungsplan, dazu „Verträge“ aus PROJ-6 AC-28
- [x] **AC-11** Ein Speichervorgang, in der DB gespeichert:
  - Stammdaten: Lage „2. OG links“, Fläche 62,5, Zimmer 2,5, Miteigentumsanteil „125,4/1000“, Teilungsplan, Stellplatz/Keller, Notiz
- [x] **AC-12** WEG-Felder in der DB: Anlage, Verwaltung, Ansprechpartner, Telefon „+49 (89) 123-45/6“, E-Mail, Amtsgericht, Blatt
- [x] **AC-13** Kaufdaten in der DB:
  - Kaufpreis 123456789 Cent aus „1.234.567,89“
  - Grundanteil 25,5 %, alternativ 6000050 Cent in €
  - Nebenkosten, Baujahr
  - alle AfA-Modelle (linear 2 %/2,5 %/3 %, degressiv 5a) und § 7b
- [x] **AC-14** Rechnung nachgeprüft mit `wohnung.rules.ts`:
  - (1.234.567,89 + 10.000) × (1 − 25,5 %) → 92720308 Cent
  - Grundanteil in €: 110.000 − 20.000 → 8800000 Cent
  - Fehlt Kaufpreis oder Grundanteil → „–“
  - Anzeige in `register-kauf-afa.tsx:87,110-112`; Tests „(AC-14)“
  - [!] Anzeige im Client-Tab nicht prüfbar
- [x] **AC-15** **Durch PROJ-4 ersetzt** (`features/PROJ-4-abschreibungsplan/spec.md:4`: „ersetzt PROJ-3 AC-15“). Die Karte zeigt jetzt den Plan (`register-abschreibungsplan.tsx`); belegt durch E2E `PROJ-4-abschreibungsplan-{kauf,bauherr,wechsel}.spec.ts` (3/3 grün). Der Platzhaltertest ist mit Begründung entfallen (`features/PROJ-4-abschreibungsplan/design.md:63`). Die PROJ-3-Spec (`spec.md:18,50`) ist nicht nachgezogen, siehe Beobachtungen.
- [x] **AC-16** Ein Aufruf speichert Stammdaten, 1 Miteigentümer, 3 Vorauszahlungen und 2 Abrechnungen; DB-Kinder 1/3/2; „Wohnung gespeichert.“ in `wohnung-detail.tsx:196`; „Abbrechen“ mit `form.reset()` in `:250-252`
- [x] **AC-17** `ungespeichert` an den Rahmen (`wohnung-detail.tsx:299`), Test `wohnung-detail.test.tsx:181` · [!] Rückfrage im Browser nicht prüfbar
- [x] **AC-18** SSR-Liste „Angaben unvollständig“; Detail mit allen vier fehlenden Angaben im Wortlaut; Speichern trotzdem `ok`; vollständige Wohnung ohne Hinweis

### Prüfregeln (zur Laufzeit über die Action)
- [x] **AC-19**
  - Negativwerte (Kaufpreis, Nebenkosten, Verkaufspreis, Vorauszahlung, Abrechnung) → „Der Betrag darf nicht negativ sein.“
  - „1.234,567“ → „Höchstens 2 Nachkommastellen.“
  - „1234.56“ → Formatfehler
  - „1.234.567,89“ → 123456789 Cent
- [x] **AC-20**
  - Wohnfläche „0“ und „1.000,01“ → Bereichsfehler; „12,345“ → Nachkommastellen-Fehler
  - „1.000,00“ und „0,01“ → ok
  - Negativwerte werden abgelehnt, aber mit Geld-Wortlaut (BUG-9)
- [x] **AC-21**
  - 200.000 € Grundanteil bei 200.000 € Kaufpreis → „…kleiner als der Kaufpreis…“
  - 100 % und −1 % → Prozentfehler
  - 99,99 %, 0 % und 199.999,99 € → ok
- [x] **AC-22**
  - Fehler: Übergang vor Kauf; Verkauf vor Übergang; Verkauf vor Kauf
  - Baujahr: 1799 und 2030 → Fehler; 1800 und 2029 → ok; drei gleiche Tage → ok
- [x] **AC-23** Bezeichnung 51 Zeichen → Fehler, 50 → ok; „x@y“ → E-Mail-Fehler

### Eigentum
- [x] **AC-24**
  - 50 % + 49,99 % → „Die Anteile ergeben zusammen 99,99 % statt 100 %.“; 50 + 25 + 25 → ok
  - Miteigentum ohne Miteigentümer → Fehler
  - DB-Garantie: RPC mit Summe 90 → `anteile_ungleich_100`, nichts geändert (`20261126120000_abschreibung.sql:183-187`)

### Hausgeld
- [x] **AC-25** Vorauszahlungen 2024 = 250, 2025 = 300, 2027 = 350 → die Liste zeigt 300,00 €; Historie sortiert (`wohnung.rules.ts:139-141`), Test „(AC-25, EC-4)“
- [x] **AC-26**
  - Gespeichert: Rückzahlung 0 € ohne Zahlungsdatum; Nachzahlung mit Datum, Rücklage und umlagefähigen Kosten
  - Abgelehnt: Betrag −1; Jahr 2028 und 1989
  - Jahr 2027 → ok
- [x] **AC-27**
  - Schema: gleiches „gültig ab“ bzw. gleiches Jahr → Hinweis „…bestehenden Eintrag bearbeiten“
  - DB-Garantie: RPC → `eintrag_doppelt`, beim Anlegen und Bearbeiten (Regeln jetzt `20261128120000_…sql:37-43` mit `owner_id`, Namen erhalten, Abbildung `20261126120000_abschreibung.sql:211-212`)
  - Gleiches Datum an einer zweiten Wohnung → ok
  - Bearbeiten bei gleicher ID und Entfernen funktionieren; Rückfrage beim Löschen im Test `register-hausgeld.test.tsx:124`

### Verkauf und Löschen
- [x] **AC-28** Verkaufsdatum mit Preis → nicht in der Tabelle; beides geleert → wieder gelistet, `sale_date`/`sale_price` `null`, übrige Daten erhalten
- [x] **AC-29**
  - Löschen → `{"ok":true}`, Wohnung und 0/0/0 Kind-Zeilen weg; zweites Löschen → ok
  - Rückfragetext wörtlich (`components/rueckfrage.tsx:55-57`)
  - Löschschutz aus PROJ-6: Wohnung mit Vertrag → `{"ok":false,"code":"hat_vertraege"}`, die Wohnung bleibt
  - E2E grün

### Gleichzeitiges Bearbeiten
- [x] **AC-30** Zweimal mit Version 2 → erster `{"ok":true,"version":3}`, zweiter `konflikt`; die DB behält den ersten Stand. Garantie: `for update` und Versionsvergleich (`20261126120000_abschreibung.sql:106-112`). E2E `PROJ-3-wohnungen-konflikt.spec.ts` grün. Randfall auf `/wohnungen/neu`: BUG-11 (Deferred) besteht weiter

### Rahmen
- [x] **AC-31** SSR `<a aria-current="page" href="/wohnungen">`; Werkzeugleiste: Bearbeiten/Löschen nur mit Auswahl (`wohnungen-liste.tsx:94-107`, `wohnung-detail.tsx:282-300`), Tests „(AC-6, AC-31)“ · [!] Wirkung im Browser nicht prüfbar

### Datenschutz
- [x] **AC-32** Konto B gegen die Wohnungen von A:
  - Detailseite → „WohnWerk – Seite nicht gefunden“, 0 von 4 Markern von A; normalisiertes HTML für A1 und eine zufällige ID identisch
  - Actions als B: ändern → `nicht_gefunden`; `neu` mit derselben ID → `ungueltig`; löschen → ok ohne Wirkung
  - direkt auf alle 4 Tabellen: 0 Zeilen gelesen, geändert oder gelöscht; Einfügen an A1 → 23503
  - A danach unverändert
- [!] **AC-33** NOT VERIFIED zur Laufzeit – kein QA-Konto gelöscht. Garantie im Code:
  - `owner_id … on delete cascade` (`20261122120000_wohnungen.sql:14,123,143,164`)
  - Kinder über `apartments` (`:131,150,180`)
  - Vertrag → Wohnung NO ACTION (`20261127130000_mietvertraege.sql:70-72`), blockiert die Kontolöschung also nicht
- [x] **AC-34** Geleerte Felder (Notiz „  “, Ansprechpartner, Telefon, E-Mail, Lage) → `null`. Wechsel auf Alleineigentum → 0 Miteigentümer. Entfernte Vorauszahlung bzw. Abrechnung → gelöscht.
- [x] **AC-35**
  - Titel „WohnWerk – Wohnungen“ auf Liste, Neu und Detail; unbekannte und ungültige Adressen → „Seite nicht gefunden“
  - die Adresse enthält nur die UUID (`wohnung-detail.tsx:199`)
  - SSR-`<form method="post">` auf `/neu` und `/<id>`; Eintragsdialog `rueckfrage.tsx:31-32`
- [x] **AC-36** Protokolliert nur `{bereich, id, code}` (`wohnung.actions.ts:34-36`, `wohnungen/page.tsx:23`, `[id]/page.tsx:43`); `fehlerCode` gibt nie die Meldung aus (`src/lib/fehler-code.ts:6-11`) · [!] echte Protokollausgabe nicht eingesehen

## Edge Cases
- [x] **EC-1** Gelöscht, dann `neu:false` speichern → `nicht_gefunden`, keine Zeile angelegt; GET → „Seite nicht gefunden“ (`20261126120000_abschreibung.sql:106-109`)
- [x] **EC-2** Gleiche ID zweimal `neu` → v1, dann v2 mit der Korrektur, genau 1 Zeile. Drei parallele Anfragen → `[konflikt, v1, v2]`, genau 1 Zeile. Garantie: ID vom Browser, Knopfsperre `laeuft`, `for update` und Primärschlüssel (`abschreibung.sql:98-102`).
- [x] **EC-3** Bei Verbindungsfehler → `dienst_nicht_erreichbar` → Dialog, Eingaben bleiben (`wohnung-detail.tsx:184-186,231-232`), Test „(EC-3)“ · [!] echter Abbruch nicht herstellbar
- [x] **EC-4** Eintrag 2027 → die Liste zeigt weiter 300,00 €; „geplant“ in `register-hausgeld.tsx:170`
- [x] **EC-5** Grundanteil 50.000 € bei 100.000 €, dann Kaufpreis 40.000 € → Fehler; RPC ohne Schema → DB-Regel `ungueltig`
- [x] **EC-6** Wechsel auf Alleineigentum mit Miteigentümer → v2, 0 Miteigentümer, `own_share` `null`; Rückfrage `wohnung-detail.tsx:241-244`, Test „(EC-6)“ · [!] Dialog im Browser nicht prüfbar
- [x] **EC-7** Verkaufsdatum in der Zukunft → bleibt in der Liste, ohne „verkauft“
- [x] **EC-8** Ohne Vorauszahlung bzw. nur mit einer künftigen → „–“
- [x] **EC-9** Zweite Wohnung mit gleicher Anschrift → ok

**Weitere Randfälle (Lane 1, kein Bug):**
- Abgelehnt mit passender Meldung: PLZ „1234“/„abcde“, Telefon „089 ABC“, Datum 2024-02-30, Verkaufspreis ohne Datum, eigener Anteil 100, Zimmer „20,5“/„2,55“, Kaufpreis 1 Mrd. €, Rücklage −1
- `owner_id`/`version` in `werte` werden ignoriert

## Sicherheitsprüfung (Red Team)

Geprüfte Kontrollen aus `docs/kit/guides/security.md`: SEC-01, -02, -03, -05, -06, -08. SEC-04 entfällt (PROJ-3 prüft keine Zugangsdaten), SEC-07 entfällt (kein Modell). Probe-Dateien in `scratchpad/p3/lane2/`, alle Testdaten gelöscht.

- [x] **Authentifizierung:** ohne Sitzung → 307 auf `/anmelden?weiter=…`:
  - 7 Varianten von `/wohnungen…`, darunter `?_rsc=1`, Großschreibung, Prozent-Kodierung und Header `x-middleware-subrequest`
  - nativer POST, keine Eingaben in der Weiterleitung
  - Action ohne Sitzung, nichts ausgeführt
  - Prüfung in der Action selbst: `wohnung.actions.ts:39-47,79,115`
- [x] **Autorisierung (SEC-03):** B gegen A auf allen 4 Tabellen:
  - select/update/delete → 0 Zeilen
  - Einfügen mit `owner_id=A` → 42501; Umhängen an A1 → 23503; `upsert` auf eine ID von A → 42501
  - anon → 42501
- [x] **`save_apartment`:**
  - security invoker, `search_path=''`, EXECUTE nur `authenticated` (`20261126120000_abschreibung.sql:63-65,226-227`)
  - B mit `neu=true` auf A1, alle Versionen → `ungueltig`, nie `konflikt`: kein Versions-Orakel
  - `neu=false` → `nicht_gefunden`
- [x] **Löschpfad mit Mietvertrag:** B löscht A1, A2 (mit Vertrag), eine zufällige ID oder einen SQL-Text → jeweils `{"ok":true}` ohne Wirkung. Kein Orakel, denn RLS filtert vor der Verweisprüfung.
- [x] **Hausgeld-Orakel (BUG-7-Teil):** Vorauszahlung mit vorhandenem oder freiem Datum, Abrechnung mit vorhandenem oder freiem Jahr, Miteigentümer, zufällige Wohnung → durchgehend 23503
- [x] **Mass Assignment:** `owner_id`, `version: 999`, `id`, `created_at` über RPC und Action werden ignoriert; Eigentümer bleibt B, Version +1 (`abschreibung.sql:118-130`)
- [x] **Injektion (SEC-02, SEC-05):** XSS- und SQL-Payloads in 5 Textfeldern wörtlich gespeichert, in Liste und Detail maskiert; `id`-Injektion → `ungueltig`; `__proto__` → `eingabe`
- [x] **CSRF:** `Origin: https://evil.example` bzw. `null` → „Invalid Server Actions request“, nichts angelegt
- [x] **Keine Daten in der URL:** 21 Formulare im Code, 0 ohne `method=`/`action=` (`grep -rn -A3 "<form" src --include=*.tsx`)
- [x] **Keine Geheimnisse im Client (SEC-01):** 232 Dateien in `.next/static`/`.next/dev/static` gegen die Werte von 7 Server-Variablen → 0 Treffer; `service_role`/`sb_secret_` → 0; `git log -p b691b79..HEAD` ohne Schlüssel
- [x] **Sensible Felder:** Antworten der Actions nur `{ok, code, version, feldFehler}`; `owner_id`/UID 0-mal im HTML
- [x] **Sicherheits-Header (SEC-06):** lokal `X-Frame-Options: DENY`, CSP mit `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, Permissions-Policy, HSTS
- [x] **SEC-08 (abgeschwächte Prüfungen):** keine. Jede entfernte Erwartung ist umgezogen (`src/lib/betrag-datum.rules.test.ts`, `src/lib/fehler-code.test.ts`) oder mit Begründung ersetzt (AC-15 durch PROJ-4). Weitere Änderungen:
  - Zellindex `[4]` → `[6]` wegen neuer Spalten
  - `toBeUndefined` → `toBe('geloescht')` wegen eines neuen Rückgabetyps
  - Rahmentests jetzt strenger (exakte Liste)
  - Konfiguration, Skripte und `src/proxy.ts` unverändert; keine neuen `.skip`/`@ts-ignore`
- [ ] **BUG-7 (Rest):** Kennt jemand eine fremde UUID schon, erkennt er an einer Primärschlüssel-Kollision, ob es sie gibt (siehe BUG-7)
- [ ] **BUG-8:** direkte Tabellenschreibzugriffe umgehen Fachregeln (nur eigene Daten), unverändert
- [ ] **BUG-13:** Version 2147483648 → `dienst_nicht_erreichbar`, unverändert
- [!] **Rate Limiting:** NOT VERIFIED – nicht umgesetzt (optional für das MVP); 30 Aufrufe in 10,8 s ohne Drosselung
- [!] **Brute Force / Konto-Enumeration:** NOT VERIFIED – entfällt, PROJ-3 prüft keine Zugangsdaten
- [!] **2FA-Regel zur Laufzeit:** NOT VERIFIED – kein QA-Konto mit TOTP; die Regel ist unverändert (`20261122120000_wohnungen.sql:217-221`), keine spätere Migration ändert Rechte der 4 Tabellen
- [!] **Header, Logs, Fehlerseiten auf Vercel:** NOT VERIFIED – kein Deployment
- [!] **Klick vor der Hydration:** NOT VERIFIED – kein Browser; Markup `method="post"` belegt

## Regression

- [x] **PROJ-1:**
  - 11 geschützte Pfade ohne Sitzung → 307; Action ohne Sitzung → 307
  - B sieht über die Detailseiten von Wohnungen, Mietern und Verträgen keine Daten von A
  - Kontolöschung: Kaskade im Code für alle neuen Tabellen (`20261127120000_mieter.sql:10`, `20261127130000_mietvertraege.sql:29,113,149`) · [!] Echtlauf nicht möglich
- [x] **PROJ-2:** Bereichslinks Wohnungen, Mieter und Mietverträge im SSR, Titel stimmen; E2E `rahmen-*` grün (Chrome, Firefox, WebKit, Mobile Safari)
- [x] **PROJ-4:** Registerkarte „Abschreibungsplan“ vorhanden; Anlegen mit Kaufdaten über HTTP ok; E2E 3/3 grün; Prüfregeln in `wohnung.data.test.ts` grün
- [x] **PROJ-5:** `/mieter` und `/mieter/<id>` → 200; verschobene Formular-Bausteine verhaltensgleich (`betrag-feld` R100/R089 nur Importe, `feld-zeile` wörtlich übernommen); E2E 4/4 grün
- [x] **PROJ-6:**
  - Wohnungsliste zeigt Mieter und 850,00 € (700 + 150)
  - Wohnung bzw. Mieter mit Vertrag löschen → `hat_vertraege`; nach dem Löschen des Vertrags löschbar, Kaskade auf Hausgeld
  - `/mietvertraege/neu?wohnung=<id>` belegt die Wohnung vor
- Keine Deployed-Features vorhanden (INDEX → Deployments enthält nur die Vorlagenzeile).

## Unit-Tests (von `/qa` geschrieben)

- **In diesem Lauf keine neuen:** Die Diff-Anteile mit isolierter Logik brachten ihre Tests mit; `src/lib/betrag-datum.rules.test.ts` und `src/lib/fehler-code.test.ts` übernehmen die bisherigen Erwartungen vollständig. Alle liefen in der grünen Suite.
- `wohnung.grenzwerte.test.ts` aus dem ersten QA-Lauf (Gegenprobe 2026-11-23: 20/20 rot): Seither hat sich nur der Import von `dezimalLesen` geändert; die Datei lief grün in der Suite.

## E2E-Tests

Geschrieben mit `/e2e-tests` am 2026-11-26. **In diesem Lauf ausgeführt:** alle 5 PROJ-3-Specs grün im Vollauf (`scratchpad/p3/e2e-run.log`, 115/115).

| Ablauf | AC-IDs | Datei | Ergebnis |
|---|---|---|---|
| 1 · Wohnung anlegen | AC-2, AC-7, AC-8, AC-10, AC-35 | `tests/PROJ-3-wohnungen-anlegen.spec.ts` | [x] bestanden |
| 2 · Bearbeiten über mehrere Registerkarten | AC-11, AC-16, AC-24, AC-25 | `tests/PROJ-3-wohnungen-bearbeiten.spec.ts` | [x] bestanden |
| 3 · Verkaufen und Löschen | AC-3, AC-28, AC-29 | `tests/PROJ-3-wohnungen-verkauf-loeschen.spec.ts` | [x] bestanden |
| 4 · Gleichzeitig in zwei Tabs | AC-30 | `tests/PROJ-3-wohnungen-konflikt.spec.ts` | [x] bestanden |
| 5 · Unbekannte Wohnungsadresse | AC-32, AC-35 | `tests/PROJ-3-wohnungen-nicht-gefunden.spec.ts` | [x] bestanden |

Nur Chromium (Desktop). Die Rahmen-Tests von PROJ-2 laufen in allen Browsern.

## In diesem Lauf nicht geprüft

- [!] **Kein Browser, kein Viewport:**
  - Klick-Sortierung (AC-2), Karten unter `md` (AC-5), echte Klicks (AC-6)
  - Anzeige der Bemessungsgrundlage (AC-14), Rückfrage bei ungespeicherten Änderungen (AC-17)
  - Werkzeugleiste (AC-31), Dialoge (AC-29, AC-30, EC-6)
  - PROJ-3-Abläufe in Firefox und Safari
- [!] **AC-33 / Kontolöschung als Echtlauf:** QA-Konten dürfen nicht gelöscht werden
- [!] **AC-36:** echte Protokollausgabe des Dev-Servers nicht eingesehen
- [!] **EC-3:** echter Verbindungsabbruch nicht herstellbar
- [!] **Sicherheit:** Rate Limiting (nicht umgesetzt), 2FA zur Laufzeit, Header/Logs auf Vercel, Klick vor der Hydration
- [!] **Production-Build, Lint, Migrations-Roundtrip:** siehe „Läufe und Werkzeuge“

## Gefundene Bugs

### BUG-1 bis BUG-6 — behoben
Behoben in `591e5b6`, nachgeprüft am 2026-11-26. Die Einzelheiten stehen im Commit `b691b79` dieses Berichts.
- BUG-1 (High): Formular ohne `method="post"`. **Sweep in diesem Lauf erneut:** 21 Formulare, 0 ohne `method=`/`action=` (Lane 2).
- BUG-2 bis BUG-6 (Medium): nicht erneut aufgerollt. Der Diff berührt `inhalt-meldungen.tsx` nicht, und die Rahmen- und E2E-Tests dazu sind grün.

### BUG-7 — Andere Konten können am Fehlercode erkennen, ob es eine fremde ID gibt
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23) – **teilweise behoben** durch `20261128120000_eigentuemer_in_eindeutigkeitsregeln.sql` (PROJ-6, Commit 91f760a)
- **Class:** Eindeutigkeitsregeln auf mandantenbezogenen Tabellen ohne die Eigentümer-Spalte
- **Control / AC:** SEC-03 · AC-32
- **Sweep:** `grep -nE "unique \((apartment_id|id)," supabase/migrations/*.sql | grep -v owner_id` → 2 Treffer (`20261122120000_wohnungen.sql:152,182`). Beide Regeln sind **nicht mehr wirksam**: `20261128120000_…sql:37-43` löscht sie und legt sie mit `owner_id` neu an. Zur Laufzeit liefern vorhandenes und freies Datum bzw. Jahr jetzt beide 23503.
- **Was bleibt** (vorher schon als Sweep „none“ ausgenommen): die Primärschlüssel `id` aller 4 Tabellen (`20261122120000_wohnungen.sql:13,121,141,162`).

  | Probe als B | Fremde ID von A | Zufällige ID |
  |---|---|---|
  | Einfügen in `apartment_fee_advances` bzw. `apartments` mit der ID von A | 23505 | ok |
  | `save_apartment` `neu=true` bzw. eigene Wohnung mit fremder Kind-ID | `ungueltig` | ok |

  Voraussetzung: Die UUID v4 ist bekannt. Es wird nichts gelesen oder geändert. Derselbe Fall ist in PROJ-6 als Beobachtung vermerkt (`design.md:133`: „keine Eindeutigkeit außer IDs“).

### BUG-8 — Fachregeln lassen sich über direkte Tabellenschreibzugriffe umgehen (nur eigene Daten)
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23) – reproduziert weiter
- **Class:** Fachliche Regeln nur in der Speicherfunktion bzw. Server Action durchgesetzt, während direkte Tabellen-Schreibrechte gewährt sind
- **Control / AC:** SEC-02 · AC-24, AC-26, AC-30
- **Sweep:** `grep -c "grant select, insert, update, delete" supabase/migrations/20261122120000_wohnungen.sql` → 1 (Schleife über 4 Tabellen, `:203`); keine spätere Migration entzieht Rechte
- **Steps to Reproduce:** Als B auf die eigene Wohnung mit Alleineigentum, jeweils → `ok`:
  - Miteigentümer direkt einfügen
  - `update apartments set version=1` (setzt den Konfliktschutz von AC-30 zurück)
  - Abrechnungsjahr 2199
  - Baujahr 2199

  `save_apartment` begrenzt die Arrays weiterhin nicht.

### BUG-9 — Negative Wohnfläche, Zimmerzahl oder negativer Anteil meldet „Der Betrag darf nicht negativ sein.“
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23) – reproduziert weiter
- **Class:** Allgemeine Zahl-Fehlermeldung mit Geld-Wortlaut auch für Felder, die kein Geld sind
- **Control / AC:** AC-20
- **Sweep:** `grep -n "dezimal(" src/features/wohnungen/wohnung.schema.ts | grep -v "function dezimal"` → 3 Treffer (`:234`, `:276`, `:277`); Ursache `dezimalPruefen` (`:154-167`)
- **Steps to Reproduce:** Wohnfläche „-5“, Zimmer „-1“ oder Miteigentumsanteil „-1“ speichern → „Der Betrag darf nicht negativ sein.“

### BUG-10 — Englische Standardmeldungen bei Eingaben außerhalb der Oberfläche
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23) – reproduziert weiter; **in diesem Lauf um eine Stelle erweitert** (AfA-Modell, gleiche Klasse; neuer nicht blockierender Befund einer Nachprüfung → Deferred)
- **Class:** Zod-Prüfungen ohne eigene deutsche Meldung
- **Control / AC:** AC-24, AC-13
- **Sweep (erweitert):** `grep -nE "z\.(enum|boolean|uuid)\(|\.max\([0-9]+\)" src/features/wohnungen/wohnung.schema.ts` → 10 Treffer (`:226`, `:248`, `:301`, `:305`, `:306`, `:309`, `:311-314`). Die alte Sweep `\.max\([0-9]+\)` findet 3 davon.
- **Steps to Reproduce:**
  - 51 Miteigentümer → „Too big: expected array to have <=50 items“
  - `afaModell: "unbekannt"` → „Invalid option: expected one of …“
  - Über die Oberfläche praktisch nicht erreichbar (Auswahlfelder)

### BUG-11 — Konflikt beim wiederholten Neuanlegen lässt sich auf „Neue Wohnung“ nicht auflösen
- **Severity:** Medium
- **Status:** Deferred (vom Nutzer entschieden 2026-11-26) – reproduziert weiter
- **Class:** Konflikt-Antwort auf einen Auftrag im Neu-Modus, die der Client nicht auflösen kann: Er bleibt mit `neu:true` auf einer Route, die keinen gespeicherten Stand laden kann
- **Control / AC:** AC-30, EC-2, EC-3
- **Sweep:** `grep -n "is distinct from 1" supabase/migrations/*.sql` → jetzt 5 Treffer:
  - wirksam für PROJ-3: `20261126120000_abschreibung.sql:100`
  - überholt: `20261123120000_wohnung_wiederholung.sql:52`
  - **dasselbe Muster in PROJ-5/PROJ-6:** `20261127120000_mieter.sql:127`, `20261127130000_mietvertraege.sql:315`, `20261128120000_…sql:109`

  `grep -rn "wohnung={null}" src/app` → 1 Treffer. Deren `/neu`-Routen beim Fix mitprüfen.
- **Steps to Reproduce:** Wiederholtes `neu` auf eine inzwischen geänderte Wohnung (v2) → `konflikt`. „Neu laden“ bleibt auf `/wohnungen/neu`, weil:
  - `neu/page.tsx:13` übergibt `wohnung={null}`
  - `wohnung-detail.tsx:150-151` kehrt sofort zurück
  - `setNeu(false)` folgt nur bei `ok` (`:197-198`)

  Ausweg: die Wohnung über die Liste öffnen. Es gehen keine Daten verloren.

### BUG-12 — Strg-/Cmd-Klick auf „Zu den Wohnungen“ in der Fehlermeldung öffnet keinen neuen Tab
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-26) – vom Diff nicht berührt (`inhalt-meldungen.tsx` unverändert), in diesem Lauf nicht erneut geprüft
- **Class:** Eigener `onClick` an `RahmenLink`, der `preventDefault()` aufruft, ohne die Ausnahmen für Zusatztasten bzw. neuen Tab zu beachten
- **Control / AC:** PROJ-2 AC-32
- **Sweep:** `grep -rn -A3 "<RahmenLink" src --include=*.tsx | grep -v "\.test\." | grep onClick` → 3 Treffer, betroffen nur `inhalt-meldungen.tsx:21` (Stand 2026-11-26)
- **Steps to Reproduce:** Liste nicht laden lassen → Strg-Klick auf „Zu den Wohnungen“ → laut Code „Erneut versuchen“ im aktuellen Tab statt eines neuen Tabs. Laufzeit [!] NOT VERIFIED (kein Browser).

### BUG-13 — Versionsnummer über dem `integer`-Bereich endet als „Dienst nicht erreichbar“
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-26) – reproduziert weiter
- **Class:** Ganzzahl-Grenzen an der Eingangsprüfung passen nicht zum Spaltentyp
- **Control / AC:** SEC-02 · AC-30
- **Sweep:** `grep -rnE "VERSION_MAX\s*=|isSafeInteger\(a\.version\)|version: z\.number" src --include=*.ts | grep -v "\.test\."` → 5 Treffer. Mieter und Mietverträge begrenzen mit `VERSION_MAX = 2_147_483_647` (`mieter.schema.ts:108,118`, `mietvertrag.schema.ts:294,304`). **Nur `wohnung.actions.ts:59` fehlt die Grenze.**
- **Steps to Reproduce:** `wohnungSpeichern({neu:false, id:<eigene>, version:2147483648, …})` → `dienst_nicht_erreichbar` statt `ungueltig`; 2147483647 → `konflikt`.

## Weitere Beobachtungen (kein Bug dieses Features)

- **Spec-Drift AC-15:** `spec.md:18,50` beschreibt die Registerkarte „Abschreibungsplan“ noch als Platzhalter, obwohl PROJ-4 sie ersetzt. Der Spec-Text gehört nachgezogen (`/refine PROJ-3` oder ein Vermerk bei der nächsten Änderung).
- **Statischer Kaskaden-Test:** Der AC-33-Test (`wohnung.data.test.ts:489-500`) liest nur `20261122120000_wohnungen.sql`. Eine spätere Migration, die Verweise ändert, fiele ihm nicht auf. Heute ohne Folgen.
- **E2E-Reste:** Im QA-Konto 1 liegen 11 Wohnungen `E2E-P3-*` (Version 1). Das `afterEach` räumt bei manchen Läufen offenbar nicht auf; ähnlich bei PROJ-5-Mietern.
- **`generateMetadata` vor `seiteSchuetzen()`:** `[id]/page.tsx:22-30` gegen `:35`, unverändert. Kein Leck nachweisbar.
- **Not-found mit HTTP 200:** app-weit im Dev-Modus (Streaming), mit `noindex`; nicht neu.
- Aus früheren Läufen weiter offen: Datenschutzerklärung zu Daten Dritter (`/dsgvo`); Vorlagenzeile unter INDEX → Deployments; `crypto.randomUUID()` braucht einen sicheren Kontext.

## Zusammenfassung

- **Akzeptanzkriterien:** 35/36 in diesem Lauf bestanden (AC-15 durch PROJ-4 ersetzt und dort belegt); AC-33 zur Laufzeit nicht prüfbar (Garantie im Code). Browser-Teilaspekte von AC-2, 5, 6, 14, 17, 31 nicht geprüft.
- **Edge Cases:** 9/9 bestanden (EC-3 und EC-6 nur ohne Browser).
- **Regression:** keine. Vitest 1376/1376, Playwright 115/115; PROJ-1, 2, 4, 5 und 6 funktionieren mit dem geänderten PROJ-3-Code und -Schema.
- **Bugs:** 13 gesamt (0 Critical, 1 High, 6 Medium, 6 Low)
  - Fixed: 6 (BUG-1 bis BUG-6)
  - Deferred: 7 (BUG-7 bis BUG-13); BUG-7 teilweise behoben, BUG-10 um das AfA-Modell erweitert
  - **Open: 0**, kein neuer blockierender Befund
- **Sicherheit:** 13 Prüfungen verifiziert (alle bestanden) und 3 Befunde aus den zurückgestellten Bugs (BUG-7-Rest, BUG-8, BUG-13); 5 NOT VERIFIED (Rate Limiting, Brute Force entfällt, 2FA zur Laufzeit, Vercel, Klick vor der Hydration)
- **Production Ready:** **JA** – keine Critical-/High-Bugs, keine offenen Bugs, alle Laufzeit-ACs gegen die laufende App geprüft. Offen sind die NOT-VERIFIED-Punkte oben (Browser-Bedienung, Handy-Darstellung, Kontolöschung als Echtlauf).

> „Production Ready: JA“ heißt nur: keine Critical-/High-Bugs. Es heißt nicht, dass alles geprüft wurde. Die NOT-VERIFIED-Punkte oben brauchen einen Menschen oder `/e2e-tests`.
