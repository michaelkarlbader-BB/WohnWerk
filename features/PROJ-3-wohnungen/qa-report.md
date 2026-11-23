# QA-Bericht – PROJ-3: Wohnungen

**Geprüft:** 2026-11-23 · Branch `feat/PROJ-3-wohnungen` @ `01af24d`
**App-URL:** `http://localhost:3000` (`probe.kind: http`, `npm run dev`, Next.js 16.4.6, Supabase-Dev-Projekt)
**Prüfer:** QA Engineer (KI). Drei unabhängige `qa-engineer`-Lanes (Akzeptanz, Sicherheit, Regression), die den Build nie gesehen haben; Zusammenführung, Unit-Tests und Bericht durch den Owner.
**Umfang:** `full` (erster QA-Lauf)

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)

## Läufe und Werkzeuge

- [x] Testsuite einmal vor den Lanes: `npm test` → **41 Dateien, 808 bestanden, 0 fehlgeschlagen** (`scratchpad/suite-run.txt`).
- [x] Integrationstest gegen das Dev-Projekt lief wirklich: `npx vitest run src/features/wohnungen/wohnung.data.test.ts --reporter=verbose` → **17 bestanden, 0 übersprungen**.
- [x] `npm run lint` → 0 Fehler, 2 Warnungen in PROJ-1-Code (`sitzungswaechter.tsx:60`, `zwei-faktor.tsx:127`). `npm run typecheck` → Exit 0 (Lane 3).
- [x] Produktions-Build: `npm run build` → Exit 0, „Compiled successfully“, Routen `/wohnungen`, `/wohnungen/[id]`, `/wohnungen/neu` dynamisch.
- [x] Migrationen im Dev-Projekt synchron: `supabase migration list --remote` → 4/4 lokal = remote, inkl. `20261122120000_wohnungen.sql`.
- [!] Migrations-Roundtrip (zurücksetzen und neu einspielen) – NOT VERIFIED: kein lokaler Supabase-Stack (Strategie `two-projects`), das Dev-Projekt wird nicht zurückgesetzt.
- [x] Laufzeitproben angemeldet: Die Lanes nutzten die beiden QA-Konten über temporäre Einzeltest-Dateien nach dem Muster von `wohnung.data.test.ts` (`loadEnv`, keine Ausgabe von Zugangsdaten). Seiten wurden per GET geholt, Server Actions per `Next-Action`-POST aufgerufen. Testzeilen `QA-L1-*`/`QA-L2-*` wurden gelöscht (Rest 0), die Probe-Dateien entfernt.

## Acceptance Criteria Status

### Liste
- [x] **AC-1** – Leerzustand „Noch keine Wohnungen erfasst“ + „Neue Wohnung…“: `wohnungen-liste.tsx:120-128`, Test `wohnungen-liste.test.tsx` „shows the empty state…(AC-1)“. [!] Laufzeit-HTML NOT VERIFIED: Beide QA-Konten hatten schon Wohnungen.
- [x] **AC-2** – SSR `/wohnungen`: Spalten Bezeichnung · Anschrift · Wohnfläche · Hausgeld/Monat · Hinweis; Reihenfolge „WE 2“, „WE 4“, „WE 10“ (natürliche Sortierung). Umkehren per Klick: Test „sorts by a clicked column and reverses on the second click (AC-2)“. Klick im Browser [!] NOT VERIFIED.
- [x] **AC-3** – SSR: Eine Wohnung mit Verkaufsdatum 2024-06-30 fehlt, der Schalter ist vorhanden. Einblenden ausgegraut mit „verkauft“: Test „hides sold apartments until "Verkaufte anzeigen" is on (AC-3, EC-7)“.
- [x] **AC-4** – `wohnungen-liste.tsx:92` mit `anzahlText` (`wohnung.rules.ts:234-236`); Test „reports the number of shown apartments to the status bar (AC-4)“. Die Statusleiste wird im Client gefüllt, Anzeige [!] NOT VERIFIED.
- [x] **AC-5** – SSR-Karten mit Bezeichnung, Anschrift, Hinweis; Tippen öffnet: Test „offers cards for the phone…(AC-5)“. Umschalten bei `md` [!] NOT VERIFIED (kein Viewport); siehe BUG-5.
- [x] **AC-6** – `wohnungen-liste.tsx:188-190` (Doppelklick/Enter), `:84-87` (Bearbeiten mit Markierung); Tests „opens the detail on double click and on Enter (AC-6)“, „offers Edit and Delete only with a selected apartment“.

### Anlegen
- [x] **AC-7** – Laufzeit: Action `neu` → `{"ok":true,"version":1}`. Detail öffnen + „Wohnung gespeichert.“: `wohnung-detail.tsx:172-176`, Test „creates a new apartment … opens its detail (AC-7, EC-2)“.
- [x] **AC-8** – Laufzeit: leeres Formular und reine Leerzeichen → `code: eingabe` mit Fehlern für bezeichnung, strasse, plz, ort. Test „shows an error under every missing required field and does not save (AC-8)“.
- [x] **AC-9** – Laufzeit: `"  qa-l1 we 2  "` neben „QA-L1 WE 2“ → `bezeichnung_vergeben`, „Diese Bezeichnung gibt es schon.“; keine Zeile angelegt. Garantie: eindeutiger Index `(owner_id, lower(name))` in `20261122120000_wohnungen.sql:115`.

### Detail und Bearbeiten
- [x] **AC-10** – SSR-Detail: `<h2>` „QA-L1 WE 10 – Teststraße 1“, Registerkarten Allgemein · WEG · Kauf & AfA · Eigentum · Hausgeld · Abschreibungsplan.
- [x] **AC-11** – `register-allgemein.tsx`, Test „offers every field of AC-11“. Laufzeit: „62,5“ m² → 62,5, „2,5“ Zimmer → 2,5.
- [x] **AC-12** – `register-weg.tsx`, Test „offers every field of AC-12“.
- [x] **AC-13** – `register-kauf-afa.tsx`, Test „offers every field of AC-13 and the sale (AC-28)“. AfA-Modelle `wohnung.rules.ts:90-95`.
- [x] **AC-14** – `wohnung.rules.ts:177-189` (BigInt, kaufmännisch gerundet). Tests „rounds half up to whole cents“, „stays exact at the upper limit“, dazu neu in `wohnung.grenzwerte.test.ts` (Grundanteil in €, 0 %).
- [x] **AC-15** – `register-abschreibungsplan.tsx:7`, Test „says that the plan follows with the next release (AC-15)“.
- [x] **AC-16** – Laufzeit: Ein Aufruf speichert Stammdaten, 3 Vorauszahlungen und 1 Abrechnung zusammen, in einer Transaktion (`save_apartment`, Migration `:236-393`). Abbrechen: Test „discards changes with "Abbrechen" (AC-16)“.
- [x] **AC-17** – Detail meldet `ungespeichert` (`wohnung-detail.tsx:273`); Rückfrage durch den Rahmen: `ungespeichert-waechter.test.tsx`. Im Browser [!] NOT VERIFIED.
- [x] **AC-18** – SSR: Liste zeigt „Angaben unvollständig“, Detail „Angaben unvollständig: Wohnfläche, Kaufpreis, Anteil Grund und Boden, Übergang von Nutzen und Lasten, AfA-Modell.“; Speichern trotzdem ok.

### Prüfregeln
- [x] **AC-19** – Laufzeit: „1.234.567,89“ → 123456789 Cent, „1234,5“ → 123450; negative Werte bei Kaufpreis, Verkaufspreis und Abrechnung → Feldfehler; „1,234“ → „Höchstens 2 Nachkommastellen.“; „1234.56“ → Formatfehler. Neue Grenzwert-Tests in `wohnung.grenzwerte.test.ts`.
- [x] **AC-20** – Laufzeit: „0“, „1.000,01“ und „-5“ werden abgelehnt, „12,345“ → Nachkommastellen-Fehler. Neue Tests: 0,01 und 1.000,00 angenommen. Falscher Meldungstext bei negativen Werten: BUG-9.
- [x] **AC-21** – Laufzeit: Grundanteil = Kaufpreis abgelehnt, 100 % und -1 % abgelehnt. Neue Tests: 199.999,99 € bei 200.000 € und 99,99 % angenommen. DB-Prüfregel Migration `:65,103-105`.
- [x] **AC-22** – Laufzeit: Übergang vor Kauf, Verkauf vor Übergang bzw. Kauf, Baujahr 1799 und 2030 abgelehnt. „Aktuelles Jahr“ kommt vom Server (`wohnung.actions.ts:79`). Neue Tests: gleicher Tag erlaubt, 29.02.
- [x] **AC-23** – Laufzeit: 51 Zeichen → „Die Bezeichnung darf höchstens 50 Zeichen haben.“; „x@y“ → „Bitte gib eine gültige E-Mail-Adresse ein.“

### Eigentum
- [x] **AC-24** – Laufzeit: 50 % + 49,99 % → „Die Anteile ergeben zusammen 99,99 % statt 100 %.“ DB-Garantie Migration `:351-356`; Data-Test „rejects shares that do not add up to 100 % when called directly (AC-24)“. Umgehung über direkte Tabellenschreibzugriffe (nur eigene Daten): BUG-8.

### Hausgeld
- [x] **AC-25** – Laufzeit: 250 € (2024), 300 € (2025), 350 € (2027) → Liste zeigt „300,00 €“. Historie absteigend: `register-hausgeld.tsx:108`, Test (AC-25, EC-4).
- [x] **AC-26** – Laufzeit: Abrechnung mit 0 € ohne Zahlungsdatum gespeichert; negativer Betrag und Jahr + 2 abgelehnt. Neue Tests: 1990 und Jahr + 1 angenommen.
- [x] **AC-27** – Laufzeit: doppeltes „gültig ab“ bzw. Jahr → „…bitte den bestehenden Eintrag bearbeiten.“ Garantie: eindeutige Schlüssel Migration `:152,182`, abgebildet auf `eintrag_doppelt`. Bearbeiten/Löschen: Tests „edits an existing advance (AC-27)“, „removes an entry only after the question (AC-27)“.

### Verkauf und Löschen
- [x] **AC-28** – Laufzeit: Verkaufsdatum 2024-06-30 blendet die Wohnung aus, die Daten bleiben erhalten. Wieder aktiv: Test „…an emptied sale date makes the apartment active again (AC-28)“. Hinweis: Ein gesetzter Verkaufspreis muss mitgeleert werden („Ein Verkaufspreis braucht ein Verkaufsdatum.“), entspricht `design.md`.
- [x] **AC-29** – Laufzeit: Löschen mit 2 Vorauszahlungen → ok, danach 0 Kind-Zeilen. Rückfragetext wörtlich wie in der Spec (`rueckfrage.tsx:116`); Tests „deletes after the question…“, „changes nothing when the question is cancelled (AC-29)“.

### Gleichzeitiges Bearbeiten
- [x] **AC-30** – Laufzeit: zweites Speichern mit Version 1 → `konflikt`, die DB behält den ersten Stand (Version 2). Garantie: `for update` + Versionsvergleich, Migration `:310-316`. Dialog: `wohnung-detail.tsx:346-358`, Tests zu AC-30.

### Rahmen
- [x] **AC-31** – SSR: „Wohnungen“ aktiv (`aria-current="page"`), Mieter, Mietverträge und Darlehen ausgegraut; Aktionen `wohnungen-liste.tsx:80-93`, `wohnung-detail.tsx:256-271`; Test (AC-31).

### Datenschutz
- [x] **AC-32** – Laufzeit als Konto B gegen die Wohnung von A: kein fremdes Datum in HTML oder Flight-Daten; Action ändern → `nicht_gefunden`, neu → `ungueltig`, löschen → A unverändert. Direkte DB-Zugriffe (Lesen, Ändern, Löschen, Einfügen, Umhängen, Upsert) auf alle 4 Tabellen → 0 Zeilen bzw. 42501/23503. Text „Diese Seite gibt es nicht.“ wird nach `notFound()` im Client gezeichnet: nur Code und Route-Test, Anzeige [!] NOT VERIFIED. Existenz-Orakel: BUG-7.
- [x] **AC-33** – Garantie: `owner_id … references auth.users on delete cascade` in allen 4 Tabellen (Migration `:14,123,143,164`); `delete_own_account` löscht `auth.users` (`20261115120000_konto_haertung.sql:173`). [!] Laufzeit NOT VERIFIED: kein QA-Konto gelöscht.
- [x] **AC-34** – Laufzeit: Notiz, Ansprechpartner und Telefon geleert → `null` in der DB; entfernte Vorauszahlung und Abrechnung sind weg.
- [ ] **AC-35** – BUG (BUG-1). Nach der Hydration in Ordnung: `<title>` „WohnWerk – Wohnungen“ auf allen drei Routen, Adresse nur mit UUID. **Vor der Hydration** schickt das Formular per GET ab, dann stehen Anschrift, Notiz und Kontaktdaten in der Adresszeile.
- [x] **AC-36** – Protokolliert werden nur `{bereich, id, code}` (`wohnung.actions.ts:27-33`, `wohnungen/page.tsx:19`, `[id]/page.tsx:25`). Laufzeit: 5 Einträge im Dev-Log, 0 Treffer für 11 Eingabe-Marker.

## Edge Cases Status

- [x] **EC-1** – Laufzeit: gelöscht, dann gespeichert mit `neu:false` → `nicht_gefunden`, 0 Zeilen angelegt (Migration `:310-313`). Anzeige: `wohnung-detail.tsx:201-202,276`, Test zu EC-1.
- [x] **EC-2** – Laufzeit: gleiche ID zweimal mit `neu` → beide ok, genau 1 Zeile (Migration `:275-283`, ID vom Browser `wohnung-detail.tsx:102`, Knopf gesperrt `:153,284`). Randfall mit geänderten Eingaben: BUG-2.
- [x] **EC-3** – `wohnung-detail.tsx:160-161,207-208`, Test „keeps the inputs and "unsaved" when the connection fails (EC-3)“. Verbindungsabbruch zur Laufzeit [!] NOT VERIFIED.
- [x] **EC-4** – Laufzeit: Aktuell bleibt 300,00 €, der Eintrag 2027 ist „geplant“ (`register-hausgeld.tsx:169`).
- [x] **EC-5** – `wohnung.schema.ts:339-345`, Test (EC-5), DB-Prüfregel `:103-105`.
- [x] **EC-6** – Rückfrage `wohnung-detail.tsx:217-220,359-372`, Löschen erst nach Bestätigung (Migration `:346`); Test (EC-6).
- [x] **EC-7** – Laufzeit: Verkaufsdatum im nächsten Jahr → aktiv, ohne „verkauft“.
- [x] **EC-8** – Laufzeit: ohne Vorauszahlung „–“; nur zukünftige: Test (EC-8).
- [x] **EC-9** – Laufzeit: zweite Wohnung mit gleicher Anschrift angelegt.

**Weitere geprüfte Randfälle (kein Bug):** deutsche Zahlen („1.5“, „,5“, „1,234.56“ werden abgelehnt, nie still falsch gelesen); „heute“ in Europe/Berlin vom Server; XSS-/SQL-Texte werden wörtlich gespeichert und maskiert ausgegeben.

## Security Audit Results

Kontrollen: SEC-01, -02, -03, -05, -06, -08. SEC-04 entfällt (PROJ-3 prüft keine Anmeldedaten), SEC-07 entfällt (kein Modell).

- [x] **Authentifizierung** – ohne Sitzung: `/wohnungen`, `/neu`, `/<uuid>`, `/abc`, `?_rsc=1` → 307 `/anmelden?weiter=…`. Proxy-Umgehung `/wohnungen/x.png` → 307. Server Actions über den Pfad außerhalb des Proxys → `nicht_angemeldet` (`wohnung.actions.ts:36-44`). Abgelaufener Aktivitäts-Cookie (31 min) → abgelehnt. Anon-Schlüssel direkt → 42501.
- [x] **Autorisierung** – Konto B gegen A auf allen 4 Tabellen: Lesen 0 Zeilen; Ändern und Löschen 0 betroffen; Einfügen an A1 → 23503 (FK über Wohnung + Eigentümer); gefälschte `owner_id` → 42501. `save_apartment` mit fremder ID und Versionen 0, 1, 2, -1, MAX → `nicht_gefunden`/`ungueltig`. Die Funktion ist `security invoker`, `search_path=''`, `revoke … from public, anon` (Migration `:247-248,395-396`).
- [!] **2FA-Stufe (einschränkende Regel) zur Laufzeit** – NOT VERIFIED: Dafür müsste ein TOTP-Faktor auf einem gemeinsam genutzten QA-Konto eingerichtet werden. Regel auf allen 4 Tabellen belegt (Migration `:217-221`); `private.zweite_stufe_erfuellt` ist `security definer` mit leerem `search_path`.
- [x] **Eingabeprüfung / Injection** – XSS-Payloads in Name, Ort und Notiz kommen im HTML nur maskiert vor (`&lt;img…`, Flight `<`); 0 Treffer für `dangerouslySetInnerHTML|innerHTML|eval(`. SQL-Text wird wörtlich gespeichert, die Tabelle bleibt intakt; ID-Injektion → `ungueltig`. Übergroße Eingaben über die Action → `eingabe`; 3-MB-Body → abgelehnt. DB-Prüfregeln greifen (Notiz 2001 Zeichen, Telefon `<script>`).
- [x] **CSRF** – Action mit `Origin: https://evil.example` → „Invalid Server Actions request.“
- [!] **Rate Limiting** – NOT VERIFIED – not implemented (optional for MVP): 30 Action-Aufrufe in 15,5 s, alle ok.
- [!] **Brute Force / Kontenaufzählung** – NOT VERIFIED: entfällt für PROJ-3, keine Prüfung von Anmeldedaten (gehört zu PROJ-1).
- [ ] **Zugangsdaten/PII nie in der URL** – BUG-1: Das SSR-Formular `wohnung-detail.tsx:280` hat weder `method` noch `action`.
- [x] **Keine Secrets im Client-Bundle** – 152 Dateien in `.next/static` und `.next/dev/static`: 0 Treffer für die Werte der 6 Server-Variablen (im Speicher verglichen), deren Namen, `sb_secret_`, `service_role` oder JWT. Git-Historie `main..HEAD`: nur Platzhalter in `.env.local.example`.
- [x] **Sensible Daten in Antworten** – Action-Antworten nur `{ok, code, version, feldFehler}`; Detail ohne `owner_id`/UID. Die Liste schickt nicht angezeigte, aber eigene Felder (Kaufpreis, Übergang, Vorauszahlungen) für „unvollständig“/„aktuell“ mit – nur eigene Daten, kein Befund.
- [x] **Protokolle** – siehe AC-36.
- [x] **Security-Header lokal** – `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, HSTS, Permissions-Policy. Auf Vercel [!] NOT VERIFIED (kein Deployment).
- [ ] **Existenz-Orakel über Eindeutigkeitsregeln** – BUG-7.
- [ ] **Fachregeln über direkte Tabellenschreibzugriffe umgehbar (nur eigene Daten)** – BUG-8.

## Regression (PROJ-1, PROJ-2 – beide Approved, kein Feature Deployed)

PROJ-3 hat außerhalb des Feature-Ordners geändert: `navigation.rules.ts` (nur Kommentar), die drei Wohnungs-Routen, `zugang.test.tsx`, drei E2E-Specs, Next 16.4.3 → 16.4.6 und die Migration (`git diff 77d6752..HEAD --stat`). Unverändert: `src/features/konto/**`, `src/components/rahmen/**`, `src/proxy.ts`, `src/lib/supabase/**`, abgemeldete Seiten.

- [x] Öffentliche Seiten `/anmelden`, `/registrieren`, `/passwort-vergessen`, `/link-ungueltig`, `/datenschutz`, `/impressum` → 200; Formulare `method="POST"`, CAPTCHA eingebunden, Links zu Datenschutz und Impressum.
- [x] Alle angemeldeten Routen ohne Sitzung → 307 mit `weiter`; `x-middleware-subrequest`- und Prefetch-Umgehung → 307; jede Seite ruft `seiteSchuetzen` (Sweep `grep -rL seiteSchuetzen … page.tsx` → 0).
- [x] Rücksprung `weiter=/wohnungen/<uuid>` bleibt erhalten; Open Redirect `//evil.example` → `/wohnungen`.
- [x] Kontolöschung löscht die neuen Tabellen mit (Cascade, siehe AC-33).
- [x] Tab-Titel ohne Datensatzdaten; Fehlergrenze und Nicht-gefunden im Code intakt.
- [x] Geänderte E2E-Specs (SEC-08): E-1 bis E-3 begründet angepasst, keine Prüfung abgeschwächt. Zwei Stellen wurden nicht nachgezogen: BUG-3, BUG-4.
- [ ] BUG-5 (Touch-Ziele am Handy, PROJ-2 AC-26), BUG-6 (PROJ-2 BUG-6 jetzt erreichbar).
- [!] Angemeldete Abläufe von PROJ-1 (Anmelden, Abmelden, Konto löschen über die Oberfläche) zur Laufzeit – NOT VERIFIED; der Code ist unverändert seit `77d6752`, die Tests sind in der grünen Suite.

## Unit-Tests (von /qa geschrieben)

- `src/features/wohnungen/wohnung.grenzwerte.test.ts` – **20 Tests, grün** (`npx vitest run src/features/wohnungen/wohnung.grenzwerte.test.ts`). Abgedeckt: Grenzwerte auf beiden Seiten (Fläche, Zimmer, Grundanteil in € und %, Baujahr, Abrechnungsjahr, Betragsobergrenze), Zahlenformate (Tausenderpunkte, „,5“, „-0“, Überlauf), gleiche Tage, 29.02., Anteilssumme mit Nachkommastellen bzw. ungültigem Eintrag, Bemessungsgrundlage mit Grundanteil in € und mit 0 %. Erwartete Meldungen stehen als feste Texte im Test, nicht aus dem geprüften Modul importiert.
- **Gegenprobe (rot):** Kopie mit allen Erwartungen umgedreht (`).to` → `).not.to`) → **20 von 20 fehlgeschlagen**; Kopie gelöscht, Original erneut → 20 bestanden.
- Die übrige Logik (Regeln, Schema, Actions, Datenzugriff, Komponenten) war schon durch die Build-Tests abgedeckt.

## E2E Tests

- Status: **nicht ausgeführt.** Die vorhandene Playwright-Suite braucht die Anmeldung im normalen Chrome (CAPTCHA). Nach Code und Specs sagt die Regression-Lane zwei rote Tests voraus (BUG-3, BUG-4) und einen, der mit Testdaten rot wird (BUG-5). Für die kritischen Abläufe `/e2e-tests` ausführen.

## Not Verified In This Run

- [!] Cross-Browser (Chrome/Firefox/Safari), Darstellung bei 375/768/1440 px, Fokus, Kontrast – kein Browser, kein Viewport.
- [!] Reine Client-Interaktionen (Klick-Sortierung, Schalter, Dialoge, Rückfrage bei ungespeicherten Änderungen) – nur Komponententests und Quelltext.
- [!] Anzeige „Diese Seite gibt es nicht.“ (AC-32, EC-1) – wird nach `notFound()` im Client gezeichnet. Nebenbei: Die Seite antwortet mit HTTP 200 statt 404 (Streaming über `(angemeldet)/loading.tsx`, Rahmen von PROJ-2; `noindex` ist gesetzt).
- [!] AC-1 zur Laufzeit (Testkonten nicht leer); AC-33 zur Laufzeit (kein Konto gelöscht); EC-3 Verbindungsabbruch.
- [!] 2FA-Regel zur Laufzeit; Rate Limiting (nicht umgesetzt, optional für das MVP); Header und Protokolle auf Vercel (kein Deployment).
- [!] Migrations-Roundtrip – kein lokaler Supabase-Stack.
- [!] Playwright-E2E-Suite – braucht eine interaktive Anmeldung.

## Bugs Found

### BUG-1 — Wohnungsformular schickt vor der Hydration per GET ab: Anschrift, Notiz und Kontaktdaten in der Adresszeile
- **Severity:** High
- **Status:** Open
- **Class:** Formulare, die nur über einen Client-`onSubmit` abschicken, ohne `method="post"` bzw. Server-`action` als Rückfall
- **Control / AC:** SEC-05 · AC-35
- **Sweep:** `grep -rn -A3 "<form" src --include=*.tsx | grep -v "\.test\."`, gefiltert auf Formulare ohne `action=`/`method=` → 2 Treffer: `wohnung-detail.tsx:280`, `rueckfrage.tsx:93` (Dialog, wird nicht serverseitig gerendert, gleiche Klasse)
- **Steps to Reproduce:**
  1. Angemeldet `/wohnungen/neu` oder `/wohnungen/<id>` öffnen.
  2. Vor der Hydration (langsames Handy, oder ein JS-Chunk lädt nicht) Enter bzw. „Speichern“ drücken.
  3. Erwartet: Keine Eingabewerte in der URL (AC-35: Adresse nur mit der Datensatz-ID).
  4. Ist: Das SSR-HTML enthält `<form noValidate="" class="…">` ohne `method`/`action` (geprüft in `scratchpad/lane2/b2-detail.html`), dazu Felder mit `name="bezeichnung|strasse|plz|ort|notiz|…"` und einen Submit-Knopf. Der Browser ruft `GET /wohnungen/neu?bezeichnung=…&strasse=…&notiz=…` auf. Die Werte landen in Verlauf, Server-/Vercel-Logs und Referrer. Der Klick selbst ist im Browser [!] NOT VERIFIED, das Markup ist belegt.

### BUG-2 — Wiederholte Neuanlage mit geänderten Eingaben meldet „gespeichert“, verwirft die Änderung aber still
- **Severity:** Medium
- **Status:** Open (vom Nutzer entschieden 2026-11-23)
- **Class:** Idempotente Wiederholung wird als Erfolg quittiert, ohne die Nutzdaten mit dem gespeicherten Stand abzugleichen
- **Control / AC:** EC-2, EC-3 (Randfall)
- **Sweep:** `grep -n "v_version = 1" supabase/migrations/*.sql` → 1 Treffer (`20261122120000_wohnungen.sql:279`)
- **Steps to Reproduce:**
  1. `wohnungSpeichern({neu:true, id:X, version:0, werte:{…notiz:''}})` → `{"ok":true,"version":1}`.
  2. Gleicher Aufruf mit `notiz:'nach Abbruch geändert'` → wieder `{"ok":true,"version":1}`.
  3. Erwartet: Die Korrektur wird übernommen oder als Konflikt gemeldet.
  4. Ist: Die DB hat `note: null`, Version 1, und die Statusleiste meldet „Wohnung gespeichert.“ Realer Ablauf: Die Antwort auf das erste Speichern geht verloren (EC-3), der Nutzer korrigiert ein Feld und speichert erneut. Das entspricht wörtlich `design.md` (EC-2), ist also ein Entwurfs-Randfall.

### BUG-3 — E2E-Test zu PROJ-2 AC-21 erwartet auf `/wohnungen` ein leeres Anzahlfeld
- **Severity:** Medium
- **Status:** Open (vom Nutzer entschieden 2026-11-23)
- **Class:** E2E-Annahmen über den früheren Platzhalter von `/wohnungen` nicht nachgezogen
- **Control / AC:** SEC-08 · PROJ-2 AC-21, PROJ-3 AC-4
- **Sweep:** `grep -rn "nth(1)).toHaveText('')" tests/` → 1 Treffer (`tests/rahmen-menue-status.spec.ts:171`); zum Durchsehen `grep -n "goto('/wohnungen')" tests/*.spec.ts` → 32 Treffer
- **Steps to Reproduce:**
  1. E2E-Test „the status bar shows status text, count and the signed-in user (AC-21)“.
  2. Erwartet (Test): leeres Feld auf `/wohnungen`.
  3. Ist: Die Liste meldet immer `anzahlText` (`wohnungen-liste.tsx:92`), also mindestens „0 Wohnungen“. Das Produkt ist korrekt, der Test wird rot (vorhergesagt, nicht ausgeführt). Die Prüfung des leeren Feldes gehört auf `/konto`, wie in `rahmen-menue-status.spec.ts:68-69`.

### BUG-4 — Unbekannte Adressen unter `/wohnungen/*` heißen nicht mehr „WohnWerk – Seite nicht gefunden“
- **Severity:** Medium
- **Status:** Open (vom Nutzer entschieden 2026-11-23)
- **Class:** Adressen unter einem gebauten Bereich gehen nicht mehr an die Auffangroute; deren Titel und Erwartungen wurden nicht mitgenommen
- **Control / AC:** PROJ-2 AC-10/AC-36, `features/PROJ-2-app-rahmen-navigation/design.md:253`
- **Sweep:** `grep -rn "'/wohnungen/[a-z]" tests/` → 1 Treffer (`rahmen-navigation.spec.ts:84`); `grep -rln "notFound()" "src/app/(angemeldet)" --include=page.tsx` → 3 Treffer (`[...pfad]`, `rahmen-test`, `wohnungen/[id]`)
- **Steps to Reproduce:**
  1. Angemeldet `/wohnungen/gibt-es-nicht` (oder eine fremde/fehlende ID) öffnen.
  2. Erwartet (PROJ-2-Design, E2E `rahmen-navigation.spec.ts:94`): Tab-Titel „WohnWerk – Seite nicht gefunden“.
  3. Ist: `wohnungen/[id]/page.tsx:10` setzt `tabTitel('wohnungen')`, `not-found.tsx` hat keine Metadaten → Titel „WohnWerk – Wohnungen“ bzw. „WohnWerk“. Kein personenbezogenes Datum (AC-35 ok). Laufzeit [!] NOT VERIFIED, belegt aus Code und Next-Quelle.

### BUG-5 — Schalter und Optionsfelder sind am Handy nur 24 px hoch (PROJ-2 AC-26)
- **Severity:** Medium
- **Status:** Open (vom Nutzer entschieden 2026-11-23)
- **Class:** Radix-Bausteine (Switch, Radio, Checkbox) ohne 44-px-Zielfläche am Handy
- **Control / AC:** PROJ-2 AC-26 · PROJ-3 AC-3, AC-5
- **Sweep:** `grep -rnE "<(Switch|RadioGroupItem|Checkbox)\b" src --include=*.tsx | grep -v "\.test\.\|src/components/ui/"` → 6 Treffer: `wohnungen-liste.tsx:141`, `register-eigentum.tsx:35`, `register-hausgeld.tsx:327`, `register-kauf-afa.tsx:50,73,87`
- **Steps to Reproduce:**
  1. 360-px-Viewport, `/wohnungen` mit mindestens einer Wohnung.
  2. Erwartet: Jedes Bedienelement ist mindestens 44 px hoch.
  3. Ist: `<Switch>` rendert mit `h-6` (24 px, `src/components/ui/switch.tsx:14`). Die 44-px-Regel in `globals.css:420-437` erfasst nur Buttons ohne Klasse und die shadcn-Button-Klassen. Der E2E-Test `rahmen-handy.spec.ts:80-90` wird mit Testdaten rot. Ausweg: Die Beschriftung ist anklickbar. Laufzeit [!] NOT VERIFIED (kein Viewport).

### BUG-6 — „Zu den Wohnungen“ ist wirkungslos, wenn die Liste nicht laden kann (PROJ-2 BUG-6 jetzt erreichbar)
- **Severity:** Medium (vorher in PROJ-2 Low/Deferred)
- **Status:** Open (vom Nutzer entschieden 2026-11-23)
- **Class:** Fester Rahmen-Link auf den aktuellen Pfad wird durch die EC-1-Sperre wirkungslos
- **Control / AC:** PROJ-2 AC-32
- **Sweep:** `grep -rn "<RahmenLink" src --include=*.tsx | grep -v "\.test\."` → 5 Treffer, betroffen nur `inhalt-meldungen.tsx:12`; Seiten, die an die Fehlergrenze werfen: `grep -rn "throw new Error" "src/app/(angemeldet)" --include=page.tsx` → 2 Treffer
- **Steps to Reproduce:**
  1. Laden der Liste scheitern lassen (z. B. Datenbank nicht erreichbar) → „Hier ist etwas schiefgelaufen.“
  2. „Zu den Wohnungen“ wählen.
  3. Erwartet: Navigation zu `/wohnungen`.
  4. Ist: Nichts passiert (`rahmen-kontext.tsx:238`). Bis PROJ-2 war `/wohnungen` ein Platzhalter, der nie abstürzte; seit PROJ-3 wirft die Seite bei Ladefehlern bewusst (`wohnungen/page.tsx:20`). Ausweg: „Erneut versuchen“. Laufzeit [!] NOT VERIFIED.

### BUG-7 — Andere Konten können am Fehlercode erkennen, ob eine fremde Wohnung bestimmte Einträge hat
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Eindeutigkeitsregeln auf mandantenbezogenen Tabellen ohne die Eigentümer-Spalte
- **Control / AC:** SEC-03 · AC-32
- **Sweep:** `grep -nE "unique \((apartment_id|id)," supabase/migrations/*.sql | grep -v owner_id` → 2 Treffer (Migration `:152,182`); PK-Kollision bei vom Browser vergebenen UUIDs: none
- **Steps to Reproduce:**
  1. Als Konto B per PostgREST an die Wohnung A1 von A eine Vorauszahlung mit einem bei A vorhandenen `valid_from` einfügen.
  2. Erwartet: dieselbe Ablehnung wie bei jedem anderen Datum.
  3. Ist: 23505 (vorhanden) gegenüber 23503 (nicht vorhanden); ebenso beim Abrechnungsjahr. Es wird nichts geändert oder gelesen. Der Angreifer muss die zufällige UUID von A1 kennen.

### BUG-8 — Fachregeln lassen sich über direkte Tabellenschreibzugriffe umgehen (nur eigene Daten)
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Fachliche Regeln nur in der Speicherfunktion bzw. Server Action durchgesetzt, während direkte Tabellen-Schreibrechte gewährt sind
- **Control / AC:** SEC-02 · AC-24, AC-26, AC-30
- **Sweep:** `grep -c "grant select, insert, update, delete" supabase/migrations/20261122120000_wohnungen.sql` → 1 Treffer (Schleife über alle 4 Tabellen, `:203`)
- **Steps to Reproduce:**
  1. Als Konto B mit eigenem JWT `POST /rest/v1/apartment_co_owners` auf die eigene Wohnung mit Alleineigentum.
  2. Erwartet: abgelehnt (Tabellenkommentar `:112`: „Speichern nur als Ganzes über `save_apartment`“).
  3. Ist: 201. Ebenso: Update ohne Versionserhöhung (umgeht AC-30), Baujahr/Abrechnungsjahr 2199, Lage nur aus Leerzeichen, `save_apartment` per RPC mit 5000 Miteigentümern. Betroffen sind nur die eigenen Daten, und es braucht einen von Hand gebauten API-Aufruf.

### BUG-9 — Negative Wohnfläche, Zimmerzahl oder negativer Anteil meldet „Der Betrag darf nicht negativ sein.“
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Allgemeine Zahl-Fehlermeldung mit Geld-Wortlaut auch für Felder, die kein Geld sind
- **Control / AC:** AC-20
- **Sweep:** `grep -n "dezimal(" src/features/wohnungen/wohnung.schema.ts | grep -v "function dezimal"` → 3 Treffer (anteil `:239`, wohnflaeche `:281`, zimmer `:282`)
- **Steps to Reproduce:**
  1. Wohnfläche „-5“ eingeben und speichern.
  2. Erwartet: „Die Wohnfläche muss größer als 0 und höchstens 1.000 m² sein.“
  3. Ist: „Der Betrag darf nicht negativ sein.“ (`wohnung.schema.ts:150-163`). Gespeichert wird korrekt nicht.

### BUG-10 — Englische Standardmeldung bei mehr als 50 Miteigentümern
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Zod-Prüfungen ohne eigene deutsche Meldung
- **Control / AC:** AC-24
- **Sweep:** `grep -nE "\.max\([0-9]+\)" src/features/wohnungen/wohnung.schema.ts` → 3 Treffer (`:316-318`)
- **Steps to Reproduce:**
  1. Action mit 51 Miteigentümern aufrufen (Laufzeit Lane 2).
  2. Erwartet: deutsche Meldung.
  3. Ist: `feldFehler.miteigentuemer = "Too big: expected array to have <=50 items"`. Über die Oberfläche praktisch nicht erreichbar.

## Weitere Beobachtungen (außerhalb des Umfangs, kein Bug dieses Features)

- Die Datenschutzerklärung (`src/app/datenschutz/page.tsx:103-110`) nennt die mit PROJ-3 hinzugekommenen Daten Dritter (Ansprechpartner der Verwaltung, Miteigentümer) nicht ausdrücklich → Fall für `/dsgvo`.
- `features/INDEX.md` → Deployments enthält noch die Vorlagenzeile `v1.0.0 · 2026-01-31 · https://app.example.com`, obwohl nichts live ist → kann `/audit` und `/security-check` irreführen.
- `crypto.randomUUID()` braucht einen sicheren Kontext: Beim Handy-Test über `http://192.168.x.x:3000` stürzt „Neu“ ab; über HTTPS (Vercel) kein Problem.
- Die Action nimmt `version` bis `MAX_SAFE_INTEGER` an, die Spalte ist `integer`; ein riesiger Wert endet vermutlich als Dienstfehler statt `ungueltig` (nicht ausgeführt).

## Summary

- **Acceptance Criteria:** 35/36 bestanden, 1 fehlgeschlagen (AC-35 durch BUG-1); Teilaspekte ohne Browser als NOT VERIFIED markiert. Edge Cases: 9/9 bestanden (EC-2 mit Randfall BUG-2).
- **Bugs Found:** 10 gesamt (0 Critical, 1 High, 5 Medium, 4 Low) — Open: 6 (BUG-1 bis BUG-6), Deferred: 4 (BUG-7 bis BUG-10) – vom Nutzer entschieden 2026-11-23
- **Security:** 31 Prüfungen durchgeführt (28 ok, 3 Befunde: BUG-1, BUG-7, BUG-8), 4 NOT VERIFIED — 2FA-Regel zur Laufzeit, Rate Limiting (nicht umgesetzt), Brute Force (entfällt), Header/Logs auf Vercel
- **Production Ready:** **NO**
- **Recommendation:** Zuerst BUG-1 (High) beheben, dazu die offenen Medium-Bugs; danach `/qa PROJ-3` als Nachprüfung.

> „Production Ready: YES“ hieße nur: keine Critical-/High-Bugs. Es hieße nicht, dass alles geprüft wurde. Die NOT-VERIFIED-Punkte oben bleiben offen und brauchen einen Menschen oder `/e2e-tests`.
