# QA-Ergebnisse – PROJ-6 Mietverträge

**Getestet:** 2026-11-28 (Nachprüfung; erster Lauf 2026-11-27/28)
**App-URL:** http://localhost:3000 (`probe.kind: http`, Dev-Server, Dev-Supabase-Projekt „WohnWerk Dev“ mit zwei QA-Konten)
**Tester:** QA Engineer (AI) – drei unabhängige `qa-engineer`-Lanes (Abnahme, Sicherheit, Regression) ohne Kenntnis des Baus; zusammengeführt vom QA-Owner
**Umfang:** **Nachprüfung** nach dem Fix von BUG-1/BUG-2. Grundlage: `git diff --stat cb13876..HEAD` (cb13876 = letzter Stand dieses Berichts). Geänderte Produktivdatei:
- `supabase/migrations/20261128120000_eigentuemer_in_eindeutigkeitsregeln.sql` (5 Regeln mit `owner_id`, `save_lease` neu angelegt)

Dazu kam der Test `src/features/mietvertraege/mietvertrag.data.test.ts` (+1 Test, nichts abgeschwächt). Weil eine Migration gemeinsames Schema berührt (auch die Hausgeld-Tabellen von PROJ-3), lief die Prüfung **in voller Breite** mit allen drei Lanes. Alle AC/EC unten sind **in diesem Lauf** geprüft.

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft geprüft · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)

**Testläufe (einmal, vom Owner vor dem Auffächern):**
- Vitest `npm test`: 72 Dateien, **1376 bestanden**, 0 übersprungen; die Integrationstests gegen Dev sind gelaufen (`wohnung.data`, `mieter.data`, `mietvertrag.data`). Log: `scratchpad/suite-run.log`
- Playwright `npm run test:e2e` (vorhandene Suite PROJ-2 bis PROJ-5): **115 bestanden**, 0 rot, 0 flaky. Log: `scratchpad/e2e-run.log`
- Migrationsabgleich: `supabase migration list --remote` → alle 10 Migrationen lokal = Dev, auch 20261128120000; `db push --dry-run` → „Remote database is up to date“
- **Production-Build, Lint, Typecheck:** übersprungen, unverändert seit 2026-11-28. `git diff --stat cb13876..HEAD -- src` zeigt nur eine Testdatei, kein App-Code geändert.

## Akzeptanzkriterien

### Liste
- [x] **AC-1** Konto ohne Verträge: `GET /mietvertraege` zeigt „Noch keine Mietverträge erfasst“ und „Neuer Mietvertrag…“ (lane1 `http.mjs`)
- [x] **AC-2** Server-HTML:
  - alle 7 Spaltenköpfe vorhanden
  - Mieter erscheinen als „Müller, Thomas; Müller, Anna“
  - Sortierung natürlich (WE 02 < 10 < 11 < 12)
  - Umsortieren per Klick nur über den Komponententest `mietvertraege-liste.test.tsx` (Suite grün)
- [x] **AC-3**
  - Server-HTML: aktive und künftige Verträge sichtbar, der beendete fehlt; Schalter „Beendete anzeigen“ vorhanden
  - Ausgrauen nur im Komponententest
- [x] **AC-4** Zähltext aus `mietvertrag.rules.ts:161-163`, gemeldet in `mietvertraege-liste.tsx:100` · [!] Anzeige in der Statusleiste nur im Browser sichtbar
- [x] **AC-5** Kartenliste `md:hidden` im HTML · [!] Darstellung unter `md` nicht prüfbar (kein Viewport)
- [x] **AC-6** `GET /mietvertraege/<id>` → 200 mit Detail; Doppelklick über Komponententests · [!] echte Mausbedienung nicht prüfbar

### Anlegen
- [x] **AC-7** `save_lease` neu → `{ok, version 1}`, Zeile in der DB vorhanden; Meldung und `router.replace` in `mietvertrag-detail.tsx:235-239`
- [x] **AC-8** In der DB jeweils `ungueltig`:
  - kein Mieter
  - keine Kaltmiete
  - zwei Kaltmieten
  - kein Mietbeginn

  Ohne Wohnung → `wohnung_fehlt`. Feldfehler aus `mietvertrag.actions.ts:74-75`.

### Detail und Bearbeiten
- [x] **AC-9** Kopfzeile „WE 12 Zwei – Müller, Thomas; Müller, Anna (aktiv)“ und Reiter Allgemein · Miete · Kaution im HTML
- [x] **AC-10** Hin- und Rückweg aller Felder in der DB:
  - einschließlich `let_from`/`let_until`, Index, Kaution, Notiz
  - Mieter in der erfassten Reihenfolge
- [x] **AC-11**
  - Doppelter Mieter über `save_lease` → `ungueltig`
  - eigener doppelter Direkt-Insert → 23505 (neuer Primärschlüssel `(lease_id, tenant_id, owner_id)`)
  - Auswahl und Sortierung im Komponententest `mieter-auswahl.test.tsx`
  - BUG-4 bleibt Deferred
- [x] **AC-12** „2023-10-01“ / 1176 gespeichert; das Detail zeigt „10.2023“ und „117,6“
- [x] **AC-13**
  - Erlaubt: BK als Pauschale, HK und 2 Zuschläge → `ok`
  - Abgelehnt: zwei BK → `ungueltig`; Pauschale an der Kaltmiete → `ungueltig`; eigene zweite Kaltmiete direkt → 23505
- [x] **AC-14** HTML zeigt „Miete ab …“, auch mit „vermietet ab“, die Gesamtmiete 1.000,00 € (800 + 150 Pauschale + 50) und den Hinweis auf Mietanpassungen
- [x] **AC-15** Einbehalt 400,00 € (2.400 − 2.000) im Detail; `mietvertrag.rules.ts:132`
- [x] **AC-16** Live „(aktiv)“, „(künftig)“ bei Beginn 2027, „beendet“ bei vergangenem Vermietungsende; Zeitraum ab „vermietet ab“
- [x] **AC-17** Speichern mit Version 1 → `{ok, version 2}` (über das neue Konfliktziel); „Abbrechen“ setzt mit `form.reset()` zurück (`mietvertrag-detail.tsx:288-291`)
- [x] **AC-18** `ungespeichert: !weg && isDirty` (`mietvertrag-detail.tsx:342`) · [!] Rückfrage im Browser nicht prüfbar

### Prüfregeln
- [x] **AC-19** DB-Direkt-Inserts → 23514: Kaltmiete 0, Monatsbetrag 10.000.000 Cent, Kaution 100.000.000 Cent; deutsche Schreibweise per Schematest (Suite grün)
- [x] **AC-20** DB → 23514 bei:
  - Ende < Beginn
  - „vermietet ab“ < Beginn
  - „vermietet bis“ > Ende
  - Rückzahlung < Eingang
- [x] **AC-21** DB → 23514 bei:
  - Bezeichnung mit 51 Zeichen
  - ungetrimmter Bezeichnung
  - Notiz mit 1001 Zeichen
  - Kautionskonto mit 201 Zeichen
- [x] **AC-22** DB → 23514 bei nur Monat, bei Indexstand 0 und bei Indexfeldern am Standardvertrag; „eine Nachkommastelle“ per Schematest
- [x] **AC-23** DB → 23514 bei nur Rückzahlungsdatum

### Ein Vertrag je Wohnung und Zeitraum
- [x] **AC-24**
  - 1 Tag Überschneidung → `ueberschneidung` mit Mieter und Beginn
  - erlaubt: Ende am Vortag, Leerstand
  - „vermietet ab/bis“ verschiebt den Zeitraum; ein offenes Ende kollidiert mit dem späteren Vertrag
  - Garantie: Ausschlussregel `20261128120000_…sql:18-24` (jetzt mit `owner_id`); eigener Direkt-Insert und -Update → 23P01
- [x] **AC-25** Hinweis zur Eigentumszeit im Detail-HTML bei Beginn vor dem Übergang, ohne Übergang kein Hinweis; Speichern trotzdem `ok`

### Löschen
- [x] **AC-26** Vertrag gelöscht: Bestandteile 0, Mieterzuordnungen 0, Mieter und Wohnung bleiben; Texte der Rückfrage in `mietvertrag.rules.ts:166-168` · [!] Dialogbedienung nur im Komponententest

### Erweiterung Wohnungen
- [x] **AC-27** `/wohnungen` mit den Spalten „Mieter“ und „Gesamtmiete/Monat“; Wohnung nur mit künftigem Vertrag → „–“ · [!] Handy-Karte nicht prüfbar
- [x] **AC-28**
  - Reiter „Verträge“ vorhanden, Zeilen im Payload neueste zuerst
  - `neu?wohnung=<eigene>` belegt die Wohnung vor; Link in `vertraege-register.tsx:25`
- [x] **AC-29** Wohnung mit Vertrag löschen → 23503, die Wohnung bleibt

### Erweiterung Mieter
- [x] **AC-30** `/mieter` mit der Spalte „Wohnung“ und dem Schalter „Ehemalige anzeigen“; die Einstufung „ehemalig“ belegen Code `mietvertrag.rules.ts:340-357` und Komponententest
- [x] **AC-31** `/mieter/<id>` mit den Reitern „Kontaktdaten“ und „Verträge“, Zeilen neueste zuerst
- [x] **AC-32** Mieter mit Vertrag löschen → 23503; nach dem Entfernen aus dem Vertrag löschbar

### Gleichzeitiges Bearbeiten
- [x] **AC-33** Zweites Speichern mit Version 1 → `konflikt`, der erste Stand bleibt. Garantie: `for update` und Versionsvergleich (`20261128120000_…sql:115-121`) · [!] Dialogbedienung nur im Komponententest

### Rahmen
- [x] **AC-34** `<a aria-current="page" href="/mietvertraege">`; `navigation.rules.ts:28`

### Datenschutz
- [x] **AC-35** (BUG-2 geschlossen) Konto B gegen die Zeilen von Konto A:
  - select/update/delete auf alle drei Tabellen → 0 Zeilen, Daten von A unverändert
  - Insert an den Vertrag von A in `lease_rent_items` (vorhandene wie freie Art) und `lease_tenants` (Partei wie Nicht-Partei) → durchgehend 23503, wie bei zufälliger ID
  - Insert mit `owner_id=A` → 42501
  - Seiten mit fremder, zufälliger und ungültiger ID → Titel „Seite nicht gefunden“ und 404-Digest, 0 Treffer auf Daten von A; das HTML ist bis auf die Request-ID identisch
- [x] **AC-36** (BUG-1 geschlossen) Konto B gegen die Wohnungen und Mieter von Konto A:
  - Direkter Insert an die Wohnung von A, Zeitraum belegt, gleich oder frei, oder zufällige Wohnung → durchgehend 23503
  - eigenen Vertrag auf die Wohnung von A verschoben → 23503
  - `save_lease` mit der Wohnung bzw. dem Mieter von A → `wohnung_fehlt`/`mieter_fehlt`, wie bei zufälliger ID
  - Löschschutz-Antwort ununterscheidbar
  - `neu?wohnung=<A>` ohne Vorbelegung
- [!] **AC-37** NOT VERIFIED zur Laufzeit – QA-Konten dürfen nicht gelöscht werden. Die Garantie im Code ist unverändert: `on delete cascade` an allen drei Tabellen (`20261127130000_mietvertraege.sql:29,113,149`); die neue Migration ändert keine Verweise
- [x] **AC-38** Geleert bzw. entfernt → danach `null` bzw. Zeile weg:
  - Notiz, Kautionskonto, Kaution, Rückzahlung, Index
  - BK, Zuschlag, Mieter

  IDs der verbliebenen Posten bleiben erhalten.
- [x] **AC-39** Hinweistexte wörtlich im Detail-HTML; Kautionskonto und Notiz: 0 Treffer in Listen- und Detailseiten von Wohnungen und Mietern
- [x] **AC-40** `<title>WohnWerk – Mietverträge</title>` bei Liste, Detail und Neu; Adresse nur mit ID; `method="post"`
- [x] **AC-41** Protokollstellen mit nur Bereich, ID und Code: `mietvertrag.actions.ts:33`, `[id]/page.tsx:39`, `neu/page.tsx:23` · [!] echte Protokollausgabe nicht eingesehen

## Edge Cases
- [x] **EC-1** `neu=false` mit unbekannter bzw. gerade gelöschter ID → `nicht_gefunden`, 0 Zeilen angelegt
- [x] **EC-2** Gleiche ID nacheinander → `ok` v1, `ok` v2, danach `konflikt`; 3 echt parallele Anfragen → genau 1 Vertrag. Eine der parallelen Anfragen antwortet aber `ungueltig` → **BUG-5** (Low)
- [x] **EC-3** Eingaben bleiben erhalten, Meldung in `mietvertrag-detail.tsx:222-224,277` · [!] echter Netzabbruch nicht prüfbar
- [x] **EC-4** Echter Wettlauf, 2 Sitzungen, 8 Runden: jedes Mal genau ein `ok` und ein `ueberschneidung`. Garantie: Ausschlussregel mit `owner_id` und zweite Suche (`20261128120000_…sql:203-209`)
- [x] **EC-5** Gelöschter Mieter bzw. gelöschte Wohnung → `mieter_fehlt`/`wohnung_fehlt` mit genau dieser ID
- [x] **EC-6** Echter Wettlauf, je 6 Runden Löschen gegen Speichern: beide Ausgänge kamen vor, nie ein Vertrag ohne Wohnung oder Mieter; Verweisnamen unverändert
- [x] **EC-7** Laufzeit mit einem Konto ohne Wohnung und Mieter: `/mietvertraege/neu` zeigt „Lege zuerst eine Wohnung und einen Mieter an.“
- [x] **EC-8** Mietende entfernt → `ueberschneidung` gegen den späteren Vertrag
- [x] **EC-9** Umstellung Index → Staffel: Indexfelder `null`; Direkt-Update mit Indexfeldern am Standardvertrag → 23514
- [x] **EC-10** Pauschale zählt zur Gesamtmiete (800 + 150 P + 50 = 1.000,00); entfernte BK → keine Zeile
- [x] **EC-11** „(verkauft)“ in `register-allgemein.tsx:33`, Komponententest grün · [!] zur Laufzeit nicht geprüft
- [x] **EC-12** Status bei jedem Request aus dem Stichtag berechnet (Payload `stichtag:"2026-11-28"`); `leases` hat keine Statusspalte

## Sicherheitsprüfung (Red Team)

Geprüfte Kontrollen aus `docs/kit/guides/security.md`: SEC-01, SEC-02, SEC-03, SEC-05, SEC-06, SEC-08. SEC-04 entfällt (das Feature prüft keine Zugangsdaten). Prüfskripte unter `scratchpad/lane2/`; alle Testdaten wieder gelöscht.

- [x] **Orakel-Klasse von BUG-1/BUG-2 (SEC-03) geschlossen.** Konto B gegen Konto A, Fehlercodes je Fall:

  | Regel | fremde Zeile vorhanden | fremd, aber frei | zufällige ID |
  |---|---|---|---|
  | `leases` Überschneidung | 23503 | 23503 | 23503 |
  | `lease_rent_items` Art | 23503 | 23503 | 23503 |
  | `lease_tenants` Primärschlüssel | 23503 | 23503 | 23503 |
  | `apartment_fee_advances` (PROJ-3) | 23503 | 23503 | 23503 |
  | `apartment_fee_settlements` (PROJ-3) | 23503 | 23503 | 23503 |
  | UPDATE: eigene Zeile auf Wohnung/Vertrag von A verschoben | 23503 | 23503 | 23503 |

  Weitere Fälle:
  - `owner_id=A` untergeschoben → 42501
  - `save_lease`/`save_apartment` als B: belegt, frei und zufällig liefern dieselbe Antwort
  - Gegenprobe im eigenen Konto: Die Regeln greifen weiter (23P01 bzw. 23505, `eintrag_doppelt`)
- [x] **Funktionen:** neue `save_lease` ist SECURITY INVOKER mit `search_path=''` (`20261128120000_…sql:59-60`). Einziger Unterschied zur alten Fassung ist das Konfliktziel (Z. 195). `create or replace` behält die Rechte, anon → 42501. `private.mietvertrag_ueberschneidung` ist über PostgREST nicht erreichbar (PGRST202)
- [x] **Autorisierung (Lesen/Ändern/Löschen):**
  - B gegen A, direkt: 0 Zeilen, Daten unverändert
  - App-Seiten als B mit IDs von A: „Seite nicht gefunden“, wie bei zufälliger ID
- [x] **Mass Assignment:** `owner_id`, `version`, `id`, `created_at` in `p_daten` werden ignoriert. Der Vertrag gehört danach weiter B, Version 2
- [x] **Authentifizierung:** ohne Sitzung leiten 8 Pfade (`/mietvertraege`, `/neu`, `/<uuid>`, `/neu?wohnung=…`, `/abc`, `/wohnungen`, `/mieter`, `/konto`) mit 307 auf `/anmelden` um; Guard in `src/proxy.ts:56-59`
- [x] **Eingabe / Injektion (SEC-02, SEC-05):** XSS-Payloads in Notiz und Bezeichnung sowie ein SQL-Text im Kautionskonto werden wörtlich gespeichert, im HTML maskiert ausgegeben, die Tabelle bleibt intakt
- [x] **Keine Geheimnisse im Client-Bundle (SEC-01):** 232 Dateien in `.next/static` und `.next/dev/static` gegen die Werte aller 8 Server-Variablen geprüft: 0 Treffer; Schlüsselmuster ebenfalls 0. Der Diff enthält keine Schlüssel
- [x] **Sicherheits-Header (SEC-06):** am laufenden Server gesehen: `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, HSTS
- [x] **Keine Daten in der URL:** `method="post"` mit `onSubmit` (`mietvertrag-detail.tsx:351`)
- [x] **SEC-08:** Der neue Test in `mietvertrag.data.test.ts` fügt nur Prüfungen hinzu; keine Prüf-Einstellung geändert
- [!] **Rate Limiting:** NOT VERIFIED – nicht implementiert (optional für MVP); 30 `save_lease`-Aufrufe in 2,1 s ohne Drosselung
- [!] **Brute Force / Konto-Enumeration:** NOT VERIFIED – entfällt, kein Login, keine Registrierung, kein Reset in diesem Feature
- [!] **2FA-Einschränkung zur Laufzeit:** NOT VERIFIED – kein QA-Konto mit 2FA; die Regel steht im Code (`20261127130000_mietvertraege.sql:196-200`) und ist vom Diff nicht berührt
- [!] **Server Actions (Auth, CSRF) über HTTP:** NOT VERIFIED in diesem Lauf – kein App-Code geändert; zuletzt geprüft am 2026-11-28 im ersten Lauf (CSRF-Probe mit fremdem `Origin` abgelehnt)
- [!] **Funktionsattribute im Katalog:** NOT VERIFIED – kein Katalogzugriff über PostgREST; belegt über Code und Laufzeitverhalten

## Regression

- [x] **PROJ-3 Wohnungen** (eigene Tabellen von der Migration berührt):
  - AC-27: Ein doppeltes „gültig ab“ bzw. Abrechnungsjahr liefert über `save_apartment` beim Anlegen und Bearbeiten weiter `eintrag_doppelt` statt einer allgemeinen Ablehnung. Weg zur Meldung: `wohnung.data.ts:43` → `wohnung-detail.tsx:218-221`.
  - Gleiche Daten an einer zweiten Wohnung → `ok`.
  - Erneutes Speichern unveränderter Einträge → `ok`.
  - AC-30 `konflikt` und AC-9 `bezeichnung_vergeben` unverändert.
  - Einzeldatei `wohnung.data.test.ts` 32/32 grün; E2E PROJ-3 grün.
- [x] **PROJ-4 Abschreibungsplan:** Spalten nicht berührt; Eingabeprüfungen in `wohnung.data.test.ts` grün; E2E kauf/bauherr/wechsel grün
- [x] **PROJ-5 Mieter:** Löschschutz bei Vertrag → 23503 → `hat_vertraege` (`mieter.data.ts:171`); ohne Vertrag löschbar; `/mieter` und `/mieter/<id>` → 200; E2E PROJ-5 grün
- [x] **PROJ-6 Kernabläufe mit der neuen `save_lease`:** anlegen, wiederholen, umsortieren der Mieter (Konfliktziel `do update position`), Mieter tauschen, veraltete Version, Überschneidung, Löschen mit Mitlöschen; PostgREST-Einbettungen über die Verweisnamen funktionieren
- [x] **PROJ-1 Login:** 7 geschützte Pfade → 307; Anmelden beider QA-Konten; E2E `@abmelden` grün
- [x] **PROJ-2 App-Rahmen:** angemeldete Seiten mit Navigation 3/3; E2E `rahmen-*` 102 Tests grün
- [x] **Verweise auf die geänderten Schlüssel:**
  - `grep -rn -i "on conflict" supabase/migrations src` → 2 Treffer, beide passend
  - Regelnamen in `v_constraint`-Abfragen (15 Treffer) alle erhalten
  - TS-Code nutzt nur Verweisnamen, die die Migration nicht ändert
- Keine Deployed-Features vorhanden (INDEX → Deployments enthält nur die Vorlagenzeile)

## Unit-Tests (von `/qa` geschrieben)

- **In diesem Lauf keine neuen:** Der Diff enthält keine isolierte App-Logik, nur Datenbankregeln. Der Fix bringt seinen Klassen-Test in `mietvertrag.data.test.ts` mit (laut Commit vor der Migration rot, danach grün; in diesem Suite-Lauf grün).
- Aus dem ersten Lauf (unverändert seit 2026-11-28, in diesem Lauf in der Suite mitgelaufen und grün): `src/features/mietvertraege/mietvertrag.grenzwerte.test.ts`, 37 Tests, Rot-Probe damals gemacht.

## E2E-Tests
- Status: **für PROJ-6 nicht vorhanden** (die vorhandene Suite PROJ-2 bis PROJ-5 lief als Regression, 115/115) – `/e2e-tests PROJ-6` für die kritischen Abläufe

## In diesem Lauf nicht geprüft

- [!] Browser-Bedienung: Spaltensortierung per Klick, Doppelklick, Dialoge, Rückfrage bei ungespeicherten Änderungen, Statusleiste (AC-2, AC-4, AC-6, AC-18, AC-26, AC-33, EC-3) – `/qa` läuft ohne Browser; Beleg nur über Komponententests und Code
- [!] Handy-Darstellung unter `md` (AC-5, AC-27 Karte) – kein Viewport
- [!] Text „Diese Seite gibt es nicht.“ (AC-35, EC-1) – wird erst im Client gerendert; belegt sind Titel und 404-Digest
- [!] Kontolöschung als Echtlauf (AC-37, PROJ-1) – QA-Konten dürfen nicht gelöscht werden
- [!] echte Protokollausgabe (AC-41) – nur Code geprüft
- [!] EC-11 zur Laufzeit – nur Code und Komponententest
- [!] Rate Limiting – nicht implementiert (optional für MVP)
- [!] 2FA-Einschränkung zur Laufzeit – kein QA-Konto mit 2FA
- [!] Server Actions über HTTP (Auth/CSRF) – App-Code unverändert, nicht erneut ausgeführt

## Gefundene Bugs

#### BUG-1: Überschneidungssperre verrät Belegungszeiten fremder Wohnungen
- **Schwere:** Medium
- **Status:** Closed (Nachprüfung 2026-11-28)
- **Class:** Ausschluss- und Eindeutigkeitsregeln ohne `owner_id`, die vor der Eigentümer-/Verweisprüfung greifen und so zum Existenz- oder Belegungs-Orakel über fremde Zeilen werden
- **Kontrolle / AC:** SEC-03; AC-36; `design.md:133` („kein Existenz-Orakel“)
- **Sweep:** `grep -nE "exclude using|create unique index|unique \(|primary key \(" supabase/migrations/*.sql | grep -v owner_id` – 6 Treffer, **keiner wirksam**:
  - 5 Treffer sind die ursprünglichen Definitionen in `20261122120000_wohnungen.sql:152,182` und `20261127130000_mietvertraege.sql:96,138,155`. Alle werden in `20261128120000_…sql:18-43` gelöscht und mit `owner_id` und gleichem Namen neu angelegt.
  - 1 Treffer ist ein Zeilen-Fehltreffer (`20261128120000_…sql:20`, `owner_id` steht in Z. 22).

  Der grep arbeitet zeilenweise über die Historie. Maßgeblich ist der Laufzeitbefund: alle fünf Regeln liefern 23503 für fremd und zufällig (siehe Sicherheitsprüfung).
- **Behebung:** Commit 91f760a, Migration `20261128120000_eigentuemer_in_eindeutigkeitsregeln.sql`

#### BUG-2: Eindeutigkeitsregeln an Mietbestandteilen und Vertragsparteien verraten Details fremder Verträge
- **Schwere:** Low
- **Status:** Closed (Nachprüfung 2026-11-28)
- **Class:** wie BUG-1
- **Kontrolle / AC:** SEC-03; AC-35
- **Sweep:** wie BUG-1
- **Behebung:** wie BUG-1

#### BUG-3: Mengengrenzen gelten nur in der Action, nicht in der Datenbank
- **Schwere:** Low
- **Status:** Deferred (vom Nutzer am 2026-11-28 entschieden) – vom Diff nicht berührt, in diesem Lauf nicht erneut geprüft
- **Class:** Mengengrenzen nur im App-Schema, nicht an der zweiten Eintrittsgrenze (PostgREST/RPC)
- **Kontrolle / AC:** SEC-02; Schutzgrenzen aus `design.md:292` (AC-11, AC-13)
- **Sweep:**
  - App: `grep -rnE "\.max\(" src/features/*/*.schema.ts` – 5 Array-Grenzen (`mietvertrag.schema.ts:166,189`; `wohnung.schema.ts:311-313`)
  - DB: `grep -nE "jsonb_array_length|cardinality\(.*\) *> *[0-9]" supabase/migrations/*.sql` – 0 Obergrenzen
- **Reproduktion:**
  1. `rpc('save_lease')` direkt mit 1000 Zuschlägen aufrufen.
  2. Erwartet: Ablehnung wie in der Action.
  3. Tatsächlich: `ok`, 1001 Zeilen.

#### BUG-4: Mietersuche findet auch über die Datensatz-ID
- **Schwere:** Low
- **Status:** Deferred (vom Nutzer am 2026-11-28 entschieden) – vom Diff nicht berührt
- **Class:** Suchwert mischt interne Schlüssel in den durchsuchbaren Anzeigetext
- **Kontrolle / AC:** AC-11
- **Sweep:** `grep -rnE 'value=\{`\$\{[^}]+\} \$\{[^}]+\.id\}`\}' src` – 1 Treffer (`mieter-auswahl.tsx:94`)
- **Reproduktion:**
  1. „Mieter hinzufügen…“ öffnen und „4“ eingeben.
  2. Tatsächlich: Fast alle Mieter bleiben in der Liste, weil `value` auch die UUID enthält.

#### BUG-5: Gleichzeitige Wiederholungen derselben Anlage melden einmal „ungültig“
- **Schwere:** Low (neu in dieser Nachprüfung, schon vor dem Fix vorhanden)
- **Status:** Deferred (vom Nutzer am 2026-11-28 entschieden)
- **Class:** Anlegen-oder-Wiederholen ohne Sperre auf die noch nicht vorhandene ID: `select … for update` findet keine Zeile und sperrt nichts. Der zweite gleichzeitige Insert scheitert am Primärschlüssel und landet im Zweig `integrity_constraint_violation` → `ungueltig`.
- **Kontrolle / AC:** EC-2 (Wiederholung nach verlorener Antwort soll `ok` liefern bzw. einen Vertrag ergeben)
- **Sweep:** `grep -nE "v_anlegen := not found" supabase/migrations/*.sql` – 5 Treffer, davon 3 aktuell wirksame Funktionen:
  - `20261126120000_abschreibung.sql:99` (`save_apartment`)
  - `20261127120000_mieter.sql:126` (`save_tenant`)
  - `20261128120000_eigentuemer_in_eindeutigkeitsregeln.sql:108` (`save_lease`)

  Die anderen 2 Treffer sind überholte Fassungen.
- **Reproduktion:**
  1. 3× gleichzeitig `rpc('save_lease', {p_neu:true, p_id:<gleiche neue ID>, …})` aufrufen.
  2. Erwartet: alle `ok` (bzw. `konflikt`).
  3. Tatsächlich: `[ungueltig, ok v1, ok v2]`. Es entsteht trotzdem genau ein Vertrag, keine Daten gehen verloren.
  4. Die Oberfläche zeigt dann „Speichern hat nicht geklappt…“, ein erneuter Versuch klappt. Im selben Tab verhindert die Knopfsperre (`mietvertrag-detail.tsx:214`) den Fall; er tritt nur bei wiederholten Netzanfragen auf.

**Kleine Beobachtungen ohne Bug-Einstufung:**
- **Existenz einer fremden UUID ablesbar:** Wer eine fremde UUID schon kennt, kann ihre Existenz an der Antwort ablesen. Upsert auf eine fremde Hausgeld-ID → 42501 statt 23503; `save_lease` neu mit fremder Vertrags-ID → `ungueltig`. Das nimmt `design.md:133` bewusst hin („keine Eindeutigkeit außer IDs“); eine UUID lässt sich nicht raten. Diese Ausnahme ist aber nicht in `docs/decisions.md` festgehalten (SEC-08: Ausnahmen dokumentieren).
- **Not-found mit HTTP 200:** Detailseiten mit unbekannter ID antworten im Dev-Modus mit HTTP 200 und Not-found-Inhalt (Streaming). Fremde und zufällige IDs sind dabei gleich, also kein Orakel. Bestand schon vorher.
- **Liegengebliebene E2E-Mieter:** Im QA-Konto 1 sind E2E-Mieter liegen geblieben (`E2E-P5-dublette-…`, `E2E-P5-anlegen-…`); die E2E-Specs von PROJ-5 räumen offenbar nicht vollständig auf.
- **Aktivitäts-Cookie (PROJ-1, außerhalb dieses Features):** Das Cookie `ww-aktiv` für die Inaktivitäts-Abmeldung setzt der Client selbst. Wer ein gültiges Sitzungstoken hat, kann die 30-Minuten-Grenze damit verlängern. Das betrifft nur den Fall „Gerät unbeaufsichtigt“, nicht fremde Konten. Nicht bewertet; gehört zu PROJ-1.

## Zusammenfassung
- **Akzeptanzkriterien:** 40/41 bestanden, AC-37 zur Laufzeit nicht prüfbar (Garantie im Code). AC-35 und AC-36 sind jetzt grün. Browser-Teilaspekte von AC-2, 4, 5, 6, 18, 26, 27, 33 sind nicht geprüft.
- **Edge Cases:** 12/12 bestanden. EC-2 mit Nebenbefund BUG-5; EC-4 und EC-6 mit echten Wettläufen belegt; EC-7 diesmal zur Laufzeit belegt.
- **Bugs:** 5 (0 Critical, 0 High, 1 Medium, 4 Low) – Closed: 2 (BUG-1, BUG-2), Deferred: 3 (BUG-3, BUG-4, BUG-5), Open: 0
- **Sicherheit:** 10 Prüfungen verifiziert (alle bestanden, darunter die Orakel-Klasse mit 6 Regel-/Wegvarianten), 5 nicht verifiziert (Rate Limiting, Brute Force entfällt, 2FA zur Laufzeit, Server Actions über HTTP, Funktionsattribute im Katalog)
- **Regression:** keine – Vitest 1376/1376, Playwright 115/115, PROJ-3-Hausgeld-Doppelte weiter korrekt gemeldet
- **Produktionsreif:** **JA** – keine Critical/High-Bugs, kein Bug `Open`. Gilt mit den NOT-VERIFIED-Punkten oben (Browser-Bedienung, Handy-Darstellung, Kontolöschung als Echtlauf).

> „Produktionsreif: JA“ heißt *keine Critical/High-Bugs* – nicht, dass alles geprüft wurde. Die NOT-VERIFIED-Punkte oben bleiben offen und brauchen einen Menschen oder `/e2e-tests`.
