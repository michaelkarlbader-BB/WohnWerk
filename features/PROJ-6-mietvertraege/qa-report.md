# QA-Ergebnisse – PROJ-6 Mietverträge

**Getestet:** 2026-11-27 bis 2026-11-28 (Lauf über einen Datumswechsel; unterbrochen durch ein API-Limit und am 28.11. fortgesetzt)
**App-URL:** http://localhost:3000 (`probe.kind: http`, Dev-Server, Dev-Supabase-Projekt mit zwei QA-Konten)
**Tester:** QA Engineer (AI) – drei unabhängige `qa-engineer`-Lanes (Abnahme, Sicherheit, Regression) ohne Kenntnis des Baus; zusammengeführt vom QA-Owner
**Umfang:** `full` (erster QA-Lauf; Branch `feat/PROJ-6-mietvertraege`, HEAD `490d5ab`)

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft geprüft · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)

**Testläufe (einmal, vom Owner vor dem Auffächern):**
- Vitest `npm test`: 71 Dateien, **1338 bestanden**, 0 übersprungen (die Integrationstests gegen Dev sind gelaufen) – Log `scratchpad/suite-run.log`
- Playwright `npm run test:e2e` (vorhandene Suite): Lauf 1 106 grün / 8 rot, Lauf 2 110 grün / 4 rot – alle roten Fälle Zeitüberschreitungen nach dem ersten Speichern unter Last, einzeln wiederholt alle grün, keine Regression (siehe Regression)
- Lint 0 Fehler (2 Warnungen in älteren PROJ-1-Dateien), Typecheck Exit 0, Strukturprüfung 191 Module / 0 Fehler

## Akzeptanzkriterien

### Liste
- [x] **AC-1** Leerzustand „Noch keine Mietverträge erfasst“ + „Neuer Mietvertrag…“ – `curl /mietvertraege` (Konto ohne Verträge) zeigt beides; `mietvertraege-liste.tsx:128-136`, Test `mietvertraege-liste.test.tsx:101`
- [x] **AC-2** Spalten Wohnung · Mieter · Mietbeginn · Mietende · Kaltmiete/Monat · Gesamtmiete/Monat · Status im Server-HTML; Sortierung natürlich („WE 02 < WE 03 < WE 10“); Mieter „Müller, Thomas; Müller, Anna“; Richtungswechsel `mietvertraege-liste.tsx:139-144`, Test `:141`
- [x] **AC-3** beendete Verträge fehlen im Server-HTML, aktive/künftige werden gezeigt; „Beendete anzeigen“ + Ausgrauen Test `mietvertraege-liste.test.tsx:155`
- [x] **AC-4** „N Mietverträge“/„1 Mietvertrag“ – `mietvertrag.rules.ts:161-163`, gemeldet `mietvertraege-liste.tsx:100`, Tests `:168,:175`, QA-Test `mietvertrag.grenzwerte.test.ts` (AC-4) · [!] Anzeige in der Statusleiste selbst nur im Browser sichtbar
- [x] **AC-5** Kartenliste `ul.md:hidden` mit Wohnung, Mieter, „1.070,00 €/Monat“, Status im Server-HTML; Tippen öffnet `mietvertraege-liste.tsx:227-245`, Test `:180` · [!] Darstellung unter `md` nicht prüfbar (kein Viewport)
- [x] **AC-6** Doppelklick/Enter/„Bearbeiten“ → `/mietvertraege/<id>` – `mietvertraege-liste.tsx:92-97,197-199`, Test `:195`; `curl /mietvertraege/<id>` → 200 · [!] echte Mausbedienung nicht prüfbar

### Anlegen
- [x] **AC-7** echter Action-Aufruf per HTTP (`Next-Action`) → `{"ok":true,"version":1}`, Zeile in der DB; „Mietvertrag gespeichert.“ + `router.replace` `mietvertrag-detail.tsx:235-239`, Test `mietvertrag-detail.test.tsx:357`
- [x] **AC-8** Action per HTTP ohne Pflichtfelder → `code:"eingabe"` mit Feldfehlern an `wohnungId`, `mieterIds`, `mietbeginn`, `kaltmiete.betrag`; DB `save_lease` ohne Mieter/Kaltmiete → `ungueltig` (Migration Z. 301-307); QA-Test `grenzwerte` (AC-8)

### Detail und Bearbeiten
- [x] **AC-9** Kopfzeile „WE 01 – Müller, Thomas; Müller, Anna (aktiv)“ und Reiter Allgemein · Miete · Kaution im Server-HTML (Status in Klammern laut `design.md:306`)
- [x] **AC-10** alle Felder `register-allgemein.tsx:195-246`; Hin- und Rückweg in der DB Integrationstest `mietvertrag.data.test.ts:140`
- [x] **AC-11** eigene Mieter sortiert, Hinzufügen/✕, gewählte fehlen im Angebot `mieter-auswahl.tsx:38-41,59`, Tests `mieter-auswahl.test.tsx:42,47,58`; Doppelte: Schema + Primärschlüssel `lease_tenants (lease_id, tenant_id)` (Migration Z. 155); Grenze 10 ist Entwurfsentscheidung `design.md:292` · Nebenbefund BUG-4 (Suche)
- [x] **AC-12** Indexfelder nur bei Indexmiete `register-allgemein.tsx:220`; „10.2023“ + „117,6“ → `2023-10-01` / 1176; DB-Regel Z. 89
- [x] **AC-13** Kaltmiete, BK/HK mit Schalter „Pauschale statt Vorauszahlung“, Zuschlagszeilen `register-miete.tsx:195-227`; Grenze 20 laut `design.md:292` · zur fehlenden DB-Grenze siehe BUG-3
- [x] **AC-14** Server-HTML „Miete ab 01.01.2024“ bzw. mit „vermietet ab“ „Miete ab 28.11.2026“; Gesamtmiete und Hinweis auf Mietanpassungen im HTML; QA-Test `grenzwerte` (AC-14)
- [x] **AC-15** Felder `register-kaution.tsx:154-179`; Einbehalt `mietvertrag.rules.ts:132-135`, Tests `register-kaution.test.tsx:82,90`, QA-Test `grenzwerte` (AC-15)
- [x] **AC-16** live am 27.11.: Ende heute → aktiv, Ende gestern → beendet, Beginn morgen → künftig, „vermietet ab“ morgen → künftig, „vermietet bis“ vergangen → beendet; QA-Test `grenzwerte` (AC-16)
- [x] **AC-17** Action mit Version 1 → `{"ok":true,"version":2}`, ein `save_lease` für alle Reiter; „Abbrechen“ `form.reset()` `mietvertrag-detail.tsx:288-291`, Test `:164`
- [x] **AC-18** Verdrahtung `ungespeichert: isDirty` → Rahmen `mietvertrag-detail.tsx:342`, Test `:248`; geschützte Links `vertraege-register.tsx:64,80` · [!] Rückfrage im Browser nicht prüfbar

### Prüfregeln
- [x] **AC-19** beidseitig: 0,01 / 99.999,99 / Kaution 999.999,99 erlaubt; 0, −1, 100.000,00, 1.000.000,00, „1,234“ abgelehnt mit wörtlicher Meldung (jiti-Probe); DB 10.000.000 Cent → 23514; QA-Test `grenzwerte` (AC-19)
- [x] **AC-20** alle Datumsreihenfolgen beidseitig, Gleichheit erlaubt (Schema-Probe + QA-Test `grenzwerte`); DB-Regeln Migration Z. 75-85
- [x] **AC-21** Bezeichnung 50/51, Konto 200/201, Notiz 1000/1001; Trimmen über die Action per HTTP in der DB-Zeile bestätigt; QA-Test `grenzwerte` (AC-21)
- [x] **AC-22** nur Monat / nur Stand / Stand 0, −5, „117,65“ abgelehnt, „0,1“ erlaubt; QA-Test `grenzwerte` (AC-22)
- [x] **AC-23** Fehler jeweils am fehlenden Feld; DB `leases_rueckzahlung_paar` Z. 92; QA-Test `grenzwerte` (AC-23)

### Ein Vertrag je Wohnung und Zeitraum
- [x] **AC-24** 1 Tag Überschneidung → `ueberschneidung` mit Mieter und Beginn, Text wörtlich (`rules.ts:172-174`); Ende am Vortag und Leerstand erlaubt; „vermietet ab/bis“ verschiebt den Zeitraum; auch über die Action per HTTP. Garantie: Ausschlussregel `20261127130000_mietvertraege.sql:96-99`
- [x] **AC-25** Hinweis im HTML bei Verkauf vor Vermietungsende und Beginn vor Übergang; kein Hinweis bei Beginn = Übergang; Speichern trotzdem möglich; QA-Test `grenzwerte` (AC-25)

### Löschen
- [x] **AC-26** Rückfrage wörtlich mit Zusatz bei beendeten (`rules.ts:166-169`, QA-Test `grenzwerte`); „Mietvertrag gelöscht.“ + Liste `mietvertrag-detail.tsx:299-300`; Mitlöschen über Cascade (Migration Z. 125-126, 156-157), Integrationstest `data.test.ts:424` · [!] Dialogbedienung nur über Komponententests

### Erweiterung Wohnungen
- [x] **AC-27** `curl /wohnungen`: Spalten „Mieter“, „Gesamtmiete/Monat“; aktive Wohnung zeigt Mieter + 1.070,00 €, nur künftige → „–“; Karte enthält Mieter
- [x] **AC-28** Reiter „Verträge“ als letzter; Zeilen neueste zuerst im Payload; `…/neu?wohnung=<id>`, Vorbelegung nur für eigene Wohnung (`neu/page.tsx:29`)
- [x] **AC-29** DB: Wohnung mit Vertrag löschen → 23503, bleibt; `hat_vertraege` `wohnung.data.ts:313`; Meldung wörtlich `wohnung-detail.tsx:93`, `wohnungen-liste.tsx:43`

### Erweiterung Mieter
- [x] **AC-30** `curl /mieter`: Spalte „Wohnung“ („WE 03, WE 10“ aus künftigen Verträgen), Mieter ohne Vertrag mit „–“, ehemaliger ausgeblendet, Schalter „Ehemalige anzeigen“; Ausgrauen/Zählen Test `mieter-liste.test.tsx`; QA-Test `grenzwerte` (AC-30)
- [x] **AC-31** Reiter „Kontaktdaten · Verträge“ im Server-HTML, Zeilen mit Wohnung/Zeitraum/Status; Test `mieter-detail.test.tsx:363`
- [x] **AC-32** DB: Mieter mit Vertrag löschen → 23503; nach Entfernen aus dem Vertrag löschbar; Meldung wörtlich `mieter.rules.ts:81`

### Gleichzeitiges Bearbeiten
- [x] **AC-33** RPC und Action per HTTP: zweites Speichern mit Version 1 → `konflikt`, erster Stand bleibt. Garantie: `select … for update` + Versionsvergleich (Migration Z. 321-327), Version +1 (Z. 373); Dialog Test `detail.test.tsx:217` · [!] Dialogbedienung nur im Komponententest

### Rahmen
- [x] **AC-34** `<a aria-current="page" href="/mietvertraege">`, „Darlehen“ weiter `aria-disabled`; `navigation.rules.ts:28`; Bearbeiten/Löschen nur mit Markierung `liste.tsx:92-97`, Test `:208`

### Datenschutz
- [ ] **AC-35** App-Weg geprüft: fremder Vertrag, zufällige UUID und „keine-uuid“ → Not-found-Digest + Titel „WohnWerk – Seite nicht gefunden“, 0 Treffer fremder Daten; direkte select/update/delete auf alle drei Tabellen → 0 Zeilen, Daten unverändert. **BUG-2:** Ein direkter Insert an einen fremden Vertrag verrät über Eindeutigkeitsregeln, welche Bestandteilarten er hat und ob ein Mieter Partei ist
- [ ] **AC-36** App-Weg geprüft: fremde Wohnung/fremder Mieter → `wohnung_fehlt`/`mieter_fehlt` wie bei zufälliger ID; Löschschutz-Meldung bei fremder Wohnung/fremdem Mieter ununterscheidbar von zufälliger ID; Vorbelegung nur eigener Wohnung. **BUG-1:** Die Überschneidungssperre der Datenbank verrät bei direktem Zugriff die Belegungszeiten fremder Wohnungen
- [x] **AC-37** Garantie im Code: `owner_id … on delete cascade` an allen drei Tabellen (Migration Z. 29, 113, 149), Löschschutz-Verweise NO ACTION (Z. 71-72, 159-160), `delete_own_account` ist eine Anweisung (`20261115120000_konto_haertung.sql:174`); zurückgerollte Probe der Build-Phase `design.md:304` · [!] Echtlauf in diesem QA-Lauf nicht wiederholt (QA-Konten dürfen nicht gelöscht werden, kein SQL-Zugang für eine Rücknahme-Probe)
- [x] **AC-38** RPC und Action per HTTP: geleerte Notiz, Kautionskonto, Rückzahlung, Index, BK/HK, Zuschlag, entfernter Mieter → `null` bzw. Zeile weg; IDs verbliebener Posten bleiben; QA-Test `grenzwerte` (AC-38)
- [x] **AC-39** Hinweistexte wörtlich im Detail-HTML; Kontomarke und Notizmarke: 0 Treffer in `/mietvertraege`, `/wohnungen`, `/mieter`, `/wohnungen/<id>`, `/mieter/<id>`; Übersichtsabfrage ohne Kaution/Notiz `mietvertrag.data.ts:61-65`
- [x] **AC-40** `<title>WohnWerk – Mietverträge</title>` bei Liste, Neu und Detail; Adresse nur mit ID; Formular `method="post"` `mietvertrag-detail.tsx:351`
- [x] **AC-41** alle Protokollstellen geben nur Bereich, ID, Fehlercode aus: `mietvertrag.actions.ts:33`, `mietvertraege/page.tsx:20`, `[id]/page.tsx:39`, `neu/page.tsx:23`, geänderte Routen von Wohnungen/Mietern; `fehler-code.ts:6-11`; Tests `actions.test.ts:117,125` · [!] echte Protokollausgabe nicht eingesehen

## Edge Cases
- [x] **EC-1** `save_lease` mit `neu=false` und unbekannter ID → `nicht_gefunden`, keine Zeile angelegt (Migration Z. 321-324); Oberfläche `detail.tsx:270-271`, Test `:240`
- [x] **EC-2** gleiche ID zweimal nacheinander und **zwei echt parallele Anfragen** → genau eine Zeile; Garantie: ID vom Browser + `for update` (Z. 313-317); Knopfsperre `detail.tsx:214,358`
- [x] **EC-3** Eingaben/„ungespeichert“ bleiben, Meldungsfenster `detail.tsx:222-224,277`, Test `:248` · [!] Verbindungshinweis in der Statusleiste bei echtem Netzabbruch nicht prüfbar
- [x] **EC-4** Garantie Ausschlussregel (Z. 96-99) + zweite Suche nach Wettlauf (Z. 409-415); **echter Wettlauf** 8 Runden mit zwei Clients: jeweils genau ein `ok` und ein `ueberschneidung`, nie zwei Zeilen
- [x] **EC-5** zufällige/fremde Wohnung bzw. Mieter → `wohnung_fehlt`/`mieter_fehlt` mit genau dieser ID; Feldmeldungen `schema.ts:50,54`, `detail.tsx:257-266`, Test `:204`
- [x] **EC-6** Garantie NO-ACTION-Verweise + Behandlung `foreign_key_violation` (Z. 416-427); **echter Wettlauf** je 8 Runden Wohnung bzw. Mieter löschen gegen Vertrag speichern: beide Ausgänge kamen vor, nie ein Vertrag ohne Wohnung/Mieter
- [x] **EC-7** Hinweis + Links `detail.tsx:106-128`, Test `:340` · [!] zur Laufzeit nicht geprüft (kein QA-Konto ohne Wohnung/Mieter, ohne Daten anderer Lanes anzufassen)
- [x] **EC-8** Mietende entfernt → `ueberschneidung` gegen den späteren Vertrag; Integrationstest `data.test.ts:207`
- [x] **EC-9** Schema und DB: nach Umstellen auf Standard/Staffel Indexfelder `null`; DB-Regel Z. 89; QA-Test `grenzwerte` (EC-9)
- [x] **EC-10** Pauschale zählt (950,00 € = 800 + 150), geleerter BK-Betrag → keine Zeile (Action-Probe); QA-Test `grenzwerte` (EC-10)
- [x] **EC-11** verkaufte Wohnung mit „(verkauft)“ wählbar `register-allgemein.tsx:30-34`, Tests `:86,92`; Vertrag für verkaufte Wohnung gespeichert
- [x] **EC-12** **live über den Datumswechsel**: am 27.11. künftig/künftig/aktiv, am 28.11. ohne Speichern aktiv/aktiv/beendet (`updated_at` vom 27.11.); QA-Test `grenzwerte` (EC-12)

## Sicherheitsprüfung (Red Team)

Geprüfte Kontrollen aus `docs/kit/guides/security.md`: SEC-01, SEC-02, SEC-03, SEC-05, SEC-06, SEC-08. SEC-04 entfällt (das Feature prüft keine Zugangsdaten).

- [x] **Authentifizierung:** ohne Sitzung `/mietvertraege`, `/neu`, `/<uuid>`, `/neu?wohnung=…`, `/abc` → 307 auf `/anmelden`; Server Actions ohne bzw. mit abgelaufener Sitzung → 307; Action über öffentliche Pfade wird nicht ausgeführt – `src/proxy.ts:56-59`, `seiteSchuetzen` je Seite, `mietvertrag.actions.ts:70,100`
- [x] **Autorisierung (Lesen/Ändern/Löschen):** Konto B gegen A auf `leases`, `lease_rent_items`, `lease_tenants` → `[]` bzw. 0 Zeilen, Daten unverändert; Insert mit `owner_id=A` → 42501; Verweise auf fremde Zeilen → 23503; `save_lease` mit fremder ID/Wohnung/Mieter → `nicht_gefunden`/`wohnung_fehlt`/`mieter_fehlt` wie bei zufälliger ID; Server Actions als B gegen A ohne Wirkung
- [ ] **BUG (SEC-03):** Existenz-/Belegungs-Orakel über Ausschluss- und Eindeutigkeitsregeln ohne Eigentümer – BUG-1, BUG-2
- [x] **Mass Assignment:** `owner_id`, `version`, `id` im Datensatz werden ignoriert (Migration Z. 356-393); über die Action ebenso
- [x] **Funktionen:** `save_lease` und `private.mietvertrag_ueberschneidung` SECURITY INVOKER mit `search_path=''`; EXECUTE nur `authenticated`; anon → 42501; `private` über PostgREST nicht erreichbar
- [x] **Eingabe-Validierung / Injektion (SEC-02, SEC-05):** XSS-Payloads in Notiz, Kautionskonto, Bezeichnung werden wörtlich gespeichert und im HTML escaped ausgegeben; SQL-Payload als Text gespeichert, Tabelle intakt; 15 Grenzfälle in der Action und 13 per RPC abgelehnt; 3-MB-Body vom Framework abgelehnt
- [ ] **BUG (SEC-02):** Mengengrenzen (10 Mieter, 20 Zuschläge) nur in der Action, nicht in der DB – BUG-3
- [x] **CSRF:** Action mit fremdem `Origin` → „Invalid Server Actions request.“, nichts gelöscht
- [x] **Sicherheits-Header (SEC-06):** `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, HSTS in den Antworten beobachtet
- [!] **Rate Limiting:** NOT VERIFIED – nicht implementiert (optional für MVP); 40 Speicheraufrufe in 11 s ohne Drosselung
- [!] **Brute Force / Konto-Enumeration:** NOT VERIFIED – entfällt, das Feature hat keinen Login, keine Registrierung, keinen Reset
- [x] **Zugangsdaten/PII nicht in der URL:** Formular `method="post"` mit `onSubmit` (`mietvertrag-detail.tsx:351`), Navigation nur mit ID, Tab-Titel ohne Daten
- [x] **Keine Geheimnisse im Client-Bundle (SEC-01):** 232 Dateien in `.next/static` / `.next/dev/static`: 0 Treffer für Service-Role-, Brevo-, Sperr-Schlüssel, QA-Passwörter, Secret-Präfixe, JWTs; `git log main..HEAD -p` ohne Schlüssel (nur Platzhalter in `.env.local.example`)
- [x] **Sensible Daten in Antworten:** Liste/Wohnungen/Mieter ohne Kautionskonto, Notiz, Kautionsbetrag; Detail ohne `owner_id`, Zeitstempel, E-Mail, Tokens
- [!] **2FA-Einschränkung zur Laufzeit:** NOT VERIFIED – kein QA-Konto mit 2FA; einschränkende Regel im Code für alle drei Tabellen vorhanden (Migration Z. 196-200)

## Regression

- [x] **PROJ-1:** Login-Schutz aller Bereiche (`/`, `/wohnungen`, `/mieter`, `/mietvertraege`, `/konto` → 307); Kontolöschung erfasst die neuen Tabellen per Cascade (Code) · [!] Laufzeit nicht geprüft (keine Konten löschen)
- [x] **PROJ-2:** „Mietverträge“ aktiv, „Darlehen“ ausgegraut; Not-found-Titel auf 8 Pfaden; E2E `rahmen-navigation` + `rahmen-menue-status` 31/31 grün; Testanpassungen haben nichts gelockert (SEC-08) · [!] `@abmelden` nicht nachgeholt (beendet die gemeinsame Sitzung der Lanes)
- [x] **PROJ-3:** verschobene Helfer und `BetragFeld` verhaltensgleich (Diff gegen Abzweig `40c07df`), keine toten Importe, verschobene Tests 14/14 grün; neue Spalten und Reiter vorhanden; Löschen ohne Vertrag weiter möglich
- [x] **PROJ-4:** nur Importzeilen geändert; E2E kauf/bauherr/wechsel einzeln grün
- [x] **PROJ-5:** Spalte „Wohnung“, „Ehemalige anzeigen“, Reiter „Kontaktdaten · Verträge“; Löschen ohne Vertrag weiter möglich
- [x] **E2E-Fehlschläge eingeordnet:** 4 Chromium-Tests (Wohnung anlegen bleibt auf `/wohnungen/neu`) – die Navigation kommt an, aber unter Last nach mehr als 15 s (POST 6–10 s + GET 4,5–7 s laut Dev-Log); `router.replace` in `wohnung-detail.tsx:199` durch PROJ-6 unverändert; einzeln und mit 4–5 Workern alle grün (6/6, 5/5); dasselbe Muster schon in `features/PROJ-5-mieter/qa-report.md:158`. **Keine Regression**, sondern eine Schwäche der Testinfrastruktur – Vorschlag für `docs/tech-debt.md` (Wartezeit nach dem Speichern im Vollauf; 5 Stellen: `grep -n "toHaveURL(\(MIETER_\)\?ID_IN_ADRESSE)" tests/*.ts`)

## Unit-Tests (von `/qa` geschrieben)

- `src/features/mietvertraege/mietvertrag.grenzwerte.test.ts` – 37 Tests, aus dem Wortlaut der Spec abgeleitet (AC-4, 8, 9, 11, 14–16, 19–27, 30, 38, EC-9, EC-10, EC-12; Grenzen beidseitig). `npx vitest run src/features/mietvertraege/mietvertrag.grenzwerte.test.ts` → 37/37 grün.
- **Rot-Probe gemacht:** Runde 1 alle Erwartungen negiert → 37/37 rot; Runde 2 36 Schutzregeln in Kopien von `mietvertrag.rules.ts`/`mietvertrag.schema.ts` zurückgedreht → 31/37 rot (die 6 übrigen prüfen bewusst nicht mutierte Bausteine). Kopien danach entfernt.

## E2E-Tests
- Status: **für PROJ-6 nicht vorhanden** (vorhandene Suite von PROJ-2 bis PROJ-5 als Regression gelaufen, siehe oben) – `/e2e-tests PROJ-6` für die kritischen Abläufe

## In diesem Lauf nicht geprüft

- [!] Browserübergreifende Darstellung und Bedienung (Doppelklick, Dialoge, Rückfrage bei ungespeicherten Änderungen, Statusleisten-Anzeige: AC-4, AC-6, AC-18, AC-26, AC-33, EC-3) – `/qa` läuft ohne Browser; nur Komponententests und Code
- [!] Handy-Darstellung unter `md` (AC-5, AC-27 Karte) – kein Viewport
- [!] Kontolöschung als Echtlauf (AC-37, PROJ-1) – QA-Konten dürfen nicht gelöscht werden; Garantie im Code und Build-Probe `design.md:304`
- [!] EC-7 zur Laufzeit – kein leeres QA-Konto verfügbar
- [!] 2FA-Einschränkung zur Laufzeit – kein QA-Konto mit 2FA
- [!] Rate Limiting – nicht implementiert (optional für MVP)
- [!] echte Protokollausgabe (AC-41) – nur Code geprüft
- [!] `@abmelden` (PROJ-2) – im Vollauf übersprungen, bewusst nicht einzeln nachgeholt

## Gefundene Bugs

#### BUG-1: Überschneidungssperre verrät Belegungszeiten fremder Wohnungen
- **Schwere:** Medium
- **Status:** Open (vom Nutzer am 2026-11-28 entschieden)
- **Class:** Ausschluss- und Eindeutigkeitsregeln ohne `owner_id`, die vor der Eigentümer-/Verweisprüfung greifen und so zum Existenz- oder Belegungs-Orakel über fremde Zeilen werden
- **Kontrolle / AC:** SEC-03; AC-36 („Überschneidungsprüfung … verrät nichts über fremde“), `design.md:133` („kein Existenz-Orakel“)
- **Sweep:** `grep -nE "exclude using|create unique index|unique \(|primary key \(" supabase/migrations/*.sql | grep -v owner_id` – 5 Treffer: `20261127130000_mietvertraege.sql:96`, `:138`, `:155` (PROJ-6) sowie `…_wohnungen.sql:152`, `:182` (PROJ-3, Hausgeld)
- **Umfang der Behebung (vom Nutzer am 2026-11-28 bestimmt):** alle 5 Sweep-Treffer, **einschließlich der beiden PROJ-3-Regeln** `apartment_fee_advances_valid_from_key unique (apartment_id, valid_from)` und `apartment_fee_settlements_year_key unique (apartment_id, settlement_year)` (`20261122120000_wohnungen.sql:152`, `:182`). Am Migrationstext bestätigt: gleiches Muster – Eindeutigkeit ohne `owner_id` wird sofort geprüft, der Verweis über (Wohnung, Eigentümer) erst am Ende der Anweisung; Konto B könnte so ablesen, ob eine fremde Wohnung zu einem Datum einen Hausgeld-Eintrag bzw. zu einem Jahr eine Abrechnung hat (zur Laufzeit nicht reproduziert). **Achtung für `/build`:** `save_apartment` erkennt diese beiden Regeln am Namen (aktuelle Fassung `20261126120000_abschreibung.sql:211`, ältere Fassungen `20261122120000_wohnungen.sql:380`, `20261123120000_wohnung_wiederholung.sql:154`) – Namen beibehalten oder die Funktion mitziehen, damit die Doppel-Meldungen von PROJ-3 AC-27 erhalten bleiben. Weil damit Tabellen von PROJ-3 berührt werden, prüft die Nachprüfung PROJ-3 in voller Breite mit (Hausgeld-Doppelte, Speichern, Regressionstests von PROJ-3/PROJ-4).
- **Reproduktion:**
  1. Als Konto B per PostgREST `insert into leases` mit `apartment_id` = Wohnung von Konto A und einem Zeitraum, in dem A vermietet hat
  2. Erwartet: dieselbe Antwort wie bei einer unbekannten Wohnung (23503)
  3. Tatsächlich: `23P01 … leases_keine_ueberschneidung`; außerhalb des Vertragszeitraums bzw. bei zufälliger ID 23503 – per Intervallsuche lassen sich Vermietungsbeginn und -ende genau ermitteln. Ebenso über `update leases set apartment_id = <Wohnung A>`.
  4. Ursache: Die Sperre (Z. 96-99) vergleicht nur `apartment_id` und Zeitraum und wird sofort geprüft; der Verweis über (Wohnung, Eigentümer) erst am Ende der Anweisung. Voraussetzung ist die Kenntnis der fremden Wohnungs-UUID – daher Medium.

#### BUG-2: Eindeutigkeitsregeln an Mietbestandteilen und Vertragsparteien verraten Details fremder Verträge
- **Schwere:** Low
- **Status:** Open (vom Nutzer am 2026-11-28 entschieden – gleiche Klasse wie BUG-1, wird mit ihm zusammen behoben)
- **Class:** wie BUG-1
- **Kontrolle / AC:** SEC-03; AC-35 („direkte Datenzugriffe auf fremde … Mietbestandteile … Mieterzuordnungen liefern nichts“)
- **Sweep:** wie BUG-1 (5 Treffer)
- **Reproduktion:**
  1. Als Konto B `insert lease_rent_items` an den fremden Vertrag mit `kind:'kaltmiete'` → 23505, mit `kind:'heizkosten'` → 23503, zufällige Vertrags-ID → 23503 (Index `lease_rent_items_einmal_je_art`, Z. 138)
  2. `insert lease_tenants (fremder Vertrag, Mieter von A)` → 23505, mit zufälligem Mieter → 23503 (Primärschlüssel Z. 155)
  3. Erwartet: in allen Fällen dieselbe Antwort; tatsächlich unterscheidbar. Voraussetzung: fremde UUIDs bekannt.

#### BUG-3: Mengengrenzen gelten nur in der Action, nicht in der Datenbank
- **Schwere:** Low
- **Status:** Deferred (vom Nutzer am 2026-11-28 entschieden)
- **Class:** Mengengrenzen nur im App-Schema, nicht an der zweiten Eintrittsgrenze (PostgREST/RPC)
- **Kontrolle / AC:** SEC-02; Schutzgrenzen aus `design.md:292` (AC-11, AC-13)
- **Sweep:** App: `grep -rnE "\.max\(" src/features/*/*.schema.ts` – 5 Array-Grenzen (`mietvertrag.schema.ts:166,189`; `wohnung.schema.ts:311-313`); DB: `grep -nE "jsonb_array_length|cardinality\(.*\) *> *[0-9]" supabase/migrations/*.sql` – 0 Obergrenzen
- **Reproduktion:**
  1. `rpc('save_lease')` direkt mit 1000 Zuschlägen aufrufen
  2. Erwartet: Ablehnung wie in der Action („Höchstens 20 Zuschläge je Vertrag.“)
  3. Tatsächlich: `{"ergebnis":"ok"}`, 1001 Zeilen gespeichert. Betrifft nur eigene Daten, kann aber den Speicher des Free-Tarifs füllen.

#### BUG-4: Mietersuche findet auch über die Datensatz-ID
- **Schwere:** Low
- **Status:** Deferred (vom Nutzer am 2026-11-28 entschieden)
- **Class:** Suchwert mischt interne Schlüssel in den durchsuchbaren Anzeigetext
- **Kontrolle / AC:** AC-11
- **Sweep:** `grep -rnE 'value=\{`\$\{[^}]+\} \$\{[^}]+\.id\}`\}' src` – 1 Treffer (`mieter-auswahl.tsx:94`)
- **Reproduktion:**
  1. Vertrag öffnen → „Mieter hinzufügen…“ → „4“ eingeben
  2. Erwartet: nur Mieter, deren Name „4“ enthält
  3. Tatsächlich: fast alle Mieter bleiben in der Liste, weil `value` den Namen **und** die UUID enthält und der Filter (`mieter-auswahl.tsx:85`) beides durchsucht. Aus dem Code abgeleitet, im Browser nicht reproduziert.

**Kleine Beobachtungen ohne Bug-Einstufung:** Desktop-Zeilen der Registerkarte „Verträge“ öffnen den Vertrag nur über den Link in der ersten Zelle (`design.md:73` spricht von „Klick auf eine Zeile“); bei gleichem Vermietungsbeginn ordnet die Registerkarte nach ID; Schema (UTF-16) und DB (`char_length`) zählen Textlängen bei Emojis unterschiedlich (strenger, nie verletzend); Detailseiten fremder/unbekannter IDs liefern HTTP 200 mit Not-found-Inhalt (Streaming, vermutlich vorbestehend); `save_lease` mit `neu=true` und fremder Vertrags-ID antwortet `ungueltig` (reines ID-Orakel, laut `design.md:133` hingenommen).

## Zusammenfassung
- **Akzeptanzkriterien:** 39/41 bestanden, 2 mit Bug (AC-35 → BUG-2, AC-36 → BUG-1, jeweils nur bei direktem Datenbankzugriff); Browser-Teilaspekte von AC-4, 5, 6, 18, 26, 33 und der Echtlauf von AC-37 nicht geprüft
- **Edge Cases:** 12/12 bestanden (EC-3 Statusleiste und EC-7 Laufzeit nicht geprüft); Timing-EC 2, 4, 6 und AC-33 mit echten Wettläufen und Garantie im Code belegt
- **Bugs:** 4 (0 Critical, 0 High, 1 Medium, 3 Low) – Open: 2 (BUG-1, BUG-2), Deferred: 2 (BUG-3, BUG-4)
- **Sicherheit:** 33 Prüfungen verifiziert (30 bestanden, 3 Befunde), 7 nicht verifiziert – Rate Limiting, Brute Force/Enumeration (entfällt), 2FA zur Laufzeit, Kontolöschung zur Laufzeit, EC-6-Wettlauf durch die Sicherheits-Lane (von der Abnahme-Lane belegt), echte Protokollausgabe, Action-Zugangsprüfung hinter dem Proxy über HTTP
- **Regression:** keine; E2E-Fehlschläge sind Last-bedingt (vorbestehend)
- **Produktionsreif:** NEIN – keine Critical/High-Bugs, aber der Nutzer hat BUG-1 und BUG-2 vor der Freigabe zur Behebung bestimmt (Status bleibt **In Review**)
- **Empfehlung:** `/build PROJ-6` behebt BUG-1/BUG-2 als Klasse (Ausschluss- und Eindeutigkeitsregeln um `owner_id` ergänzen – einschließlich der zwei Hausgeld-Regeln aus PROJ-3, siehe BUG-1 „Umfang“), danach `/qa PROJ-6` als Nachprüfung in der Breite des Fixes. Risiko-Einordnung: Ausnutzbar nur mit eigenem Konto (Registrierung nur über die Freigabeliste) **und** Kenntnis einer fremden Wohnungs-/Vertrags-ID

> „Produktionsreif: JA“ heißt *keine Critical/High-Bugs* – nicht, dass alles geprüft wurde. Die NOT-VERIFIED-Punkte oben bleiben offen und brauchen einen Menschen oder `/e2e-tests`.
