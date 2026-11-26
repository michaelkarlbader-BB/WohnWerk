# QA-Bericht – PROJ-3: Wohnungen

**Geprüft:** 2026-11-26 · Branch `feat/PROJ-3-wohnungen` @ `591e5b6`
**App-URL:** `http://localhost:3000` (`probe.kind: http`, `npm run dev`, Next.js 16.4.6, Supabase-Dev-Projekt)
**Prüfer:** QA Engineer (KI). Drei unabhängige `qa-engineer`-Lanes (Akzeptanz, Sicherheit, Regression), die den Build nie gesehen haben. Zusammenführung und Bericht durch den Owner.
**Umfang:** **Nachprüfung in voller Breite.** Der vorige Bericht stammt aus Commit `8a4a261` (2026-11-23). Diff seither: `git diff --stat 8a4a261..HEAD` → 20 Dateien. Produktionsdateien:
- `supabase/migrations/20261123120000_wohnung_wiederholung.sql` (neu, `create or replace` von `save_apartment`)
- `src/app/(angemeldet)/wohnungen/[id]/page.tsx` (`generateMetadata`)
- `src/components/rahmen/inhalt-meldungen.tsx` (App-Rahmen von PROJ-2)
- `src/features/wohnungen/components/`: `wohnung-detail.tsx`, `wohnungen-liste.tsx`, `rueckfrage.tsx`, `register-eigentum.tsx`, `register-hausgeld.tsx`, `register-kauf-afa.tsx`

Der Diff berührt eine Migration und gemeinsamen Rahmen-Code. Deshalb liefen alle drei Lanes über das ganze Feature. Jedes AC und jeder EC wurde in diesem Lauf neu geprüft; nichts wurde unbesehen übernommen.

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)

## Läufe und Werkzeuge

- [x] **Testsuite** einmal vor den Lanes: `npm test` → **42 Dateien, 837 bestanden, 0 fehlgeschlagen, 0 übersprungen** (`scratchpad/suite-run.txt`).
- [x] **Integrationstest gegen das Dev-Projekt** lief wirklich: `npx vitest run src/features/wohnungen/wohnung.data.test.ts --reporter=verbose` → **19 bestanden, 0 übersprungen**, inklusive der zwei neuen Tests zu BUG-2 (Lane 1).
- [x] **Statische Prüfungen** (Lane 3):
  - `npm run lint` → 0 Fehler, 2 bekannte Warnungen in PROJ-1-Code (`sitzungswaechter.tsx:60`, `zwei-faktor.tsx:127`), beide außerhalb des Diffs.
  - `npm run typecheck` → Exit 0.
  - `npm run check:structure` → 161 Module, 0 Fehler.
- [x] **Produktions-Build:** `npm run build` → Exit 0, 16 Routen (`scratchpad/l3-build.txt`).
- [x] **Migrationen im Dev-Projekt synchron:** `supabase migration list --linked` → 5/5 lokal = remote, inklusive `20261123120000_wohnung_wiederholung`. Ein Abgleich der Funktionsrümpfe (`diff -w`) zeigt: Geändert ist nur der Zweig für `p_neu`. Der Zweig für bestehende Wohnungen (AC-30, EC-1), die Fehlerabbildung und die Anteilsprüfung sind unverändert.
- [!] **Migrations-Roundtrip** (zurücksetzen und neu einspielen) – NOT VERIFIED: kein lokaler Supabase-Stack (Strategie `two-projects`), das Dev-Projekt wird nicht zurückgesetzt.
- [x] **Laufzeitproben angemeldet.**
  - Die Lanes nutzten beide QA-Konten über temporäre Einzeltest-Dateien nach dem Muster von `wohnung.data.test.ts`, ohne Ausgabe von Zugangsdaten.
  - Seiten wurden per GET geholt, Server Actions per `Next-Action`-POST aufgerufen, dazu direkte RPC- und Tabellenzugriffe.
  - Aufgeräumt: Probe-Dateien gelöscht (`git status --short` leer), Testzeilen `QA-L1-*`, `QA-L2-*` und `QA-L3-*` gelöscht (Rest 0).

## Früher offene Bugs – Nachprüfung

| Bug | Ergebnis | Beleg |
|---|---|---|
| BUG-1 (High) | **behoben** | Sweep → 0 Formulare ohne `method`/`action` (vorher 2). SSR `<form … method="post">` auf `/neu` und `/<id>`. Nativer Formular-POST ohne `Next-Action` → 200, keine Weiterleitung, keine Werte im Body, nichts gespeichert, 0 Treffer im Server-Log (Lane 1 + 2) |
| BUG-2 (Medium) | **behoben** | Laufzeit: `neu` → v1, Wiederholung mit Korrektur → v2, Notiz übernommen, genau 1 Zeile. Wiederholung nach fremder Änderung → `konflikt`. Sweep `grep -n "v_version = 1"` → 1 Treffer in der alten Migration `:279`. Das ist toter Code, weil `20261123120000` die Funktion ersetzt. Folgebefund: BUG-11 |
| BUG-3 (Medium) | **behoben** | Sweep → 1 Treffer `rahmen-menue-status.spec.ts:174`, das ist die gewollte Prüfung auf `/konto`. `/wohnungen` erwartet jetzt die Anzahl (`:172`) |
| BUG-4 (Medium) | **behoben** | Laufzeit-`<title>`: fehlende UUID, `/wohnungen/gibt-es-nicht` und fremde Wohnung (Konto B) → „WohnWerk – Seite nicht gefunden“; eigene Wohnung → „WohnWerk – Wohnungen“ |
| BUG-5 (Medium) | **behoben im Code** | Sweep → 6 Treffer, alle in `<Label className="flex min-h-11 … md:min-h-0">`. Im SSR-HTML belegt. Komponententests (Umschalten über die Zeile) grün. 44 px am Viewport [!] NOT VERIFIED |
| BUG-6 (Medium) | **behoben im Code** | `inhalt-meldungen.tsx:19-25` (`onHier` → „Erneut versuchen“ auf `/wohnungen`). Tests für beide Pfade in `inhalt-meldungen.test.tsx` grün. Fehlergrenze zur Laufzeit [!] NOT VERIFIED. Folgebefund: BUG-12 |

## Acceptance Criteria Status

### Liste
- [x] **AC-1** – Code und Test: `wohnungen-liste.tsx:123`, Test „shows the empty state…(AC-1)“ in der Suite. [!] Laufzeit-HTML NOT VERIFIED: Beide QA-Konten haben Wohnungen.
- [x] **AC-2** – SSR `/wohnungen`:
  - Spalten Bezeichnung · Anschrift · Wohnfläche · Hausgeld/Monat · Hinweis.
  - Natürliche Sortierung: „QA-L1 WE 2“, „WE 3“, „WE 10“.
  - Umkehren per Klick: nur Test „sorts by a clicked column and reverses…“. Klick im Browser [!] NOT VERIFIED.
- [x] **AC-3** – SSR: Die verkaufte Wohnung (2024-06-30) fehlt in Tabelle und Karten, der Schalter „Verkaufte anzeigen“ ist da. Ausgegraut einblenden: Test „(AC-3, EC-7)“.
- [x] **AC-4** – Test „reports the number of shown apartments to the status bar (AC-4)“. Die Anzeige füllt der Client: [!] NOT VERIFIED.
- [x] **AC-5** – SSR-Kartenliste `aria-label="Wohnungen"` mit Bezeichnung, Anschrift, Hinweis. Test „(AC-5)“. Umschalten bei `md` [!] NOT VERIFIED (kein Viewport).
- [x] **AC-6** – Tests „opens the detail on double click and on Enter (AC-6)“ und „offers Edit and Delete only with a selected apartment“. Echte Klicks [!] NOT VERIFIED.

### Anlegen
- [x] **AC-7** – Laufzeit: Action `neu` → `{"ok":true,"version":1}`. Detail öffnen und Statusmeldung: `wohnung-detail.tsx:167-176`, Test „(AC-7, EC-2)“.
- [x] **AC-8** – Laufzeit: leeres Formular und reine Leerzeichen → `eingabe` mit Feldfehlern für bezeichnung, strasse, plz und ort.
- [x] **AC-9** – Laufzeit: `"  qa-l1 we 10  "` neben „QA-L1 WE 10“ → `bezeichnung_vergeben`, „Diese Bezeichnung gibt es schon.“, Anzahl +0. Garantie: eindeutiger Index `(owner_id, lower(name))`, `20261122120000_wohnungen.sql:115`.

### Detail und Bearbeiten
- [x] **AC-10** – SSR `<h2>` „QA-L1 WE 10 – Teststraße 1“. Registerkarten Allgemein · WEG · Kauf & AfA · Eigentum · Hausgeld · Abschreibungsplan.
- [x] **AC-11** – Laufzeit: „62,5“ → 62.5 m², „2,5“ → 2.5 Zimmer. Test „offers every field of AC-11“.
- [x] **AC-12** – Test „offers every field of AC-12“.
- [x] **AC-13** – Tests „offers every field of AC-13 and the sale (AC-28)“ und „saves amounts in cents with model and special depreciation (AC-13)“.
- [x] **AC-14** – Tests „shows the building basis, with the land share in % or in € (AC-14)“, „shows "–" for an invalid land share“ und die Grenzwert-Tests in `wohnung.grenzwerte.test.ts` (in der Suite).
- [x] **AC-15** – `register-abschreibungsplan.tsx:7`, Test (AC-15).
- [x] **AC-16** – Laufzeit: Ein Aufruf speichert Stammdaten, 1 Miteigentümer, 3 Vorauszahlungen und 1 Abrechnung, in der DB 1/3/1. „Abbrechen“: Test (AC-16).
- [x] **AC-17** – `wohnung-detail.tsx:273` meldet `ungespeichert`. Die Rückfrage stellt der Rahmen, belegt durch dessen Tests. Im Browser [!] NOT VERIFIED.
- [x] **AC-18** – SSR:
  - Liste: „Angaben unvollständig“.
  - Detail: „Angaben unvollständig: Kaufpreis, Anteil Grund und Boden, Übergang von Nutzen und Lasten, AfA-Modell. Speichern ist trotzdem möglich.“
  - Speichern trotzdem `ok`.

### Prüfregeln (alle zur Laufzeit über die Action)
- [x] **AC-19** – Negativer Kaufpreis, negative Nebenkosten, negativer Verkaufspreis und negativer Vorauszahlungsbetrag → Fehler. „1.234,567“ → Nachkommastellen-Fehler, „1234.56“ → Formatfehler, „1.234.567,89“ → 123456789 Cent.
- [x] **AC-20** – „0“ und „1.000,01“ → Bereichsfehler, „12,345“ → Nachkommastellen-Fehler, „1.000,00“ → ok. „-5“ wird abgelehnt, aber mit Geld-Wortlaut (BUG-9, Deferred).
- [x] **AC-21** – Grundanteil 200.000 € bei 200.000 € Kaufpreis → Fehler; 100 % und -1 % → Fehler.
- [x] **AC-22** – Übergang vor Kauf → Fehler; Verkauf vor Übergang → Fehler; Baujahr 1799 und 2030 → Fehler; 2029 → ok.
- [x] **AC-23** – 51 Zeichen → „Die Bezeichnung darf höchstens 50 Zeichen haben.“; „x@y“ → E-Mail-Fehler.

### Eigentum
- [x] **AC-24** – Laufzeit: 50 % + 49,99 % → „Die Anteile ergeben zusammen 99,99 % statt 100 %.“; 50 + 50 → ok. DB-Garantie: Summenprüfung im neuen `save_apartment` (`anteile_ungleich_100`), Integrationstest (AC-24) grün.

### Hausgeld
- [x] **AC-25** – Laufzeit: 250 € (2024), 300 € (2025), 350 € (2027) → in der Liste steht „300,00 €“. Historie: Test (AC-25, EC-4).
- [x] **AC-26** – Laufzeit: Abrechnung 0 € ohne Zahlungsdatum gespeichert; Betrag -1 → Fehler; Jahr 2028 → „…zwischen 1990 und 2027“.
- [x] **AC-27** – Laufzeit: gleiches „gültig ab“ bzw. gleiches Jahr → „…bitte den bestehenden Eintrag bearbeiten.“ Garantie: Schlüssel in `20261122120000_wohnungen.sql:152,182`, abgebildet auf `eintrag_doppelt`. Bearbeiten und Löschen: Tests (AC-27).

### Verkauf und Löschen
- [x] **AC-28** – Laufzeit: Verkaufsdatum 2024-06-30 → nicht in der Liste; Datum und Preis geleert → wieder in der Liste.
- [x] **AC-29** – Laufzeit: Löschen → ok, danach 0 Zeilen und 0/0/0 Kind-Zeilen; ein zweites Löschen → ok. Rückfragetext wörtlich wie in der Spec (`rueckfrage.tsx:118`). Tests für Bestätigen und Abbrechen grün.

### Gleichzeitiges Bearbeiten
- [x] **AC-30** (bestehende Wohnung) – Laufzeit: Speichern mit veralteter Version → `konflikt`, die DB behält den neueren Stand. Garantie: `for update` + Versionsvergleich, `20261123120000_wohnung_wiederholung.sql:58-63`. Dialog `wohnung-detail.tsx:347-359`, Tests (AC-30).
- [ ] **AC-30** (Randfall auf `/wohnungen/neu`) – BUG-11 (Medium, Deferred): Nach einem Konflikt beim wiederholten Neuanlegen zeigt „Neu laden“ keinen gespeicherten Stand.

### Rahmen
- [x] **AC-31** – SSR: „Wohnungen“ mit `aria-current="page"`; Mieter, Mietverträge und Darlehen mit `aria-disabled="true"`. Werkzeugleiste: Tests „offers Edit and Delete only with a selected apartment“ und „offers no "Löschen" and no "Aktualisieren" for an apartment not saved yet“.

### Datenschutz
- [x] **AC-32** – Laufzeit als Konto B gegen die Wohnung von A:
  - SSR ohne fremde Daten.
  - Action ändern → `nicht_gefunden`; Action `neu` mit derselben ID (neuer Pfad der Migration) → `ungueltig`.
  - Löschen → A unverändert; direktes `select` → 0 Zeilen.
  - „Diese Seite gibt es nicht.“ wird im Client gezeichnet: [!] NOT VERIFIED.
- [x] **AC-33** – Garantie: `on delete cascade` auf `owner_id` in allen 4 Tabellen (`20261122120000_wohnungen.sql:14,123,143,164`). [!] Laufzeit NOT VERIFIED: kein QA-Konto gelöscht.
- [x] **AC-34** – Laufzeit: Notiz, Ansprechpartner und Telefon geleert → `null`. Entfernte Miteigentümer, Abrechnung und Vorauszahlungen sind weg (Kinder 0/1/0).
- [x] **AC-35** – Titel „WohnWerk – Wohnungen“ auf `/wohnungen`, `/<id>` und `/neu`; die Adresse enthält nur die UUID. Vor der Hydration jetzt POST (BUG-1 behoben). Fremde, fehlende und ungültige IDs heißen „Seite nicht gefunden“, ohne Datensatzdaten.
- [x] **AC-36** – Protokolliert werden nur `{bereich, id, code}` (`wohnung.actions.ts:31-33`, `[id]/page.tsx:38`). Dev-Log: 0 Treffer für 15 Eingabe-Marker (Lane 1 + 2).

## Edge Cases Status

- [x] **EC-1** – Laufzeit: gelöscht, dann `neu:false` → `nicht_gefunden`, 0 Zeilen (`…wiederholung.sql:58-61`). Anzeige: Test (EC-1).
- [x] **EC-2** – Laufzeit: gleiche ID zweimal `neu` → v1, v2, genau 1 Zeile. Garantie: ID vom Browser (`wohnung-detail.tsx:102`), Knopfsperre (`:153`), `for update` (`…wiederholung.sql:50`), Primärschlüssel. Test „sends exactly one request on a double click (EC-2)“.
- [x] **EC-3** – Test „keeps the inputs and "unsaved" when the connection fails (EC-3)“. Eine Wiederholung nach verlorener Antwort übernimmt jetzt die Korrektur (BUG-2). Echter Verbindungsabbruch [!] NOT VERIFIED.
- [x] **EC-4** – Laufzeit: Ein Eintrag 2027 lässt das aktuelle Hausgeld bei 300,00 €; „geplant“: Test.
- [x] **EC-5** – Laufzeit: Grundanteil 50.000 € bei 100.000 € → ok; danach Kaufpreis 40.000 € → „Der Anteil Grund und Boden muss kleiner als der Kaufpreis sein.“
- [x] **EC-6** – Rückfrage `wohnung-detail.tsx:217-220,360-373`, Test (EC-6). Laufzeit: Umstellung auf `allein` → 0 Miteigentümer.
- [x] **EC-7** – Laufzeit: Verkaufsdatum 2027-06-30 → aktiv, ohne „verkauft“.
- [x] **EC-8** – Laufzeit: „–“ ohne Vorauszahlung; nur zukünftige Einträge: Test (EC-8).
- [x] **EC-9** – Laufzeit: zwei Wohnungen mit derselben Anschrift gespeichert.

**Weitere Randfälle (aus dem Code, nicht provoziert, kein neuer Bug):**
- Zwei *gleichzeitige* erste Neuanlagen mit derselben ID: Die zweite scheitert am Primärschlüssel und meldet `ungueltig` („Speichern hat nicht geklappt“). Es entsteht genau eine Wohnung, EC-2 ist also erfüllt. So verhielt sich schon die alte Funktion.
- Wiederholung von `neu` nach einer Löschung auf einem anderen Gerät: Die Wohnung wird neu angelegt (`v_anlegen := not found`). Auch das war vorher so. EC-1 betrifft das Speichern einer bestehenden Wohnung, nicht diesen Fall.

## Security Audit Results

Kontrollen: SEC-01, -02, -03, -05, -06, -08. SEC-04 entfällt (PROJ-3 prüft keine Anmeldedaten), SEC-07 entfällt (kein Modell).

- [x] **Neuer Wiederholungsweg in `save_apartment`** (SEC-03):
  - Konto B ruft per RPC `p_neu=true` mit der ID von A's Wohnung auf, Versionen 0, 1, 2, −1 und 2147483647, auch nachdem A auf v2 gespeichert hat → immer `ungueltig`, nie `konflikt`. Die Antwort verrät also nichts über die Version.
  - Über die Server Action dasselbe: `ungueltig`; `neu:false` → `nicht_gefunden`.
  - A's Stand bleibt jedes Mal unverändert.
  - Funktionseigenschaften: `security invoker`, `search_path = ''` (`…wiederholung.sql:17-18`), `revoke … from public, anon` (`:169-170`). Ohne Anmeldung → 42501.
- [x] **Fremde Kind-IDs und eingeschleuste Felder:** Eigene Wohnung mit A's Miteigentümer-, Vorauszahlungs- oder Abrechnungs-ID → `ungueltig`. Mitgeschickte `owner_id`, `id`, `version` und `apartment_id` werden ignoriert.
- [x] **Autorisierung, 4 Tabellen:**
  - Lesen, Ändern und Löschen als B auf A's Zeilen → 0 Zeilen bzw. 0 betroffen.
  - Einfügen an A's Wohnung → 23503; fremde `owner_id` → 42501; Upsert → 42501; Umhängen → 23503.
  - B's HTML (Liste und Detail) enthält 0 Marker von A.
- [!] **2FA-Stufe zur Laufzeit** – NOT VERIFIED: Dafür müsste ein TOTP-Faktor auf einem gemeinsam genutzten QA-Konto eingerichtet werden. Die Regel ist vom Diff nicht berührt (`20261122120000_wohnungen.sql:217-221`).
- [x] **Authentifizierung** – ohne Sitzung: GET und nativer POST auf `/wohnungen`, `/neu`, `/<id>`, `/abc`, `?_rsc=1` → 307 `/anmelden?weiter=…`, ohne Eingabewerte in der Weiterleitung.
  - Umgehungsversuche: `x-middleware-subrequest`, `/WOHNUNGEN/…`, `/%77ohnungen/…`, `/x.png` → 307.
  - Action über öffentliche Pfade ohne Sitzung bzw. mit abgelaufener Aktivität → nichts ausgeführt; die Prüfung in der Action greift (`wohnung.actions.ts:36-44`).
- [x] **Formulare und URL (BUG-1)** – siehe Tabelle oben. Der Klick vor der Hydration im Browser selbst ist [!] NOT VERIFIED; Markup und Serververhalten sind belegt.
- [x] **Tab-Titel / Existenz-Orakel** – Fremde und fehlende ID liefern bis auf eine zufällige Next-Kennung gleiches HTML; die Längen schwanken unabhängig vom Fall (`scratchpad/l2/diff.txt`).
- [x] **Injection** – XSS-Payloads in Name, Ort und Notiz stehen nur maskiert im HTML (`&lt;…`, Flight `<`). SQL-Text wird wörtlich gespeichert, die Tabelle bleibt intakt. `__proto__` → `eingabe`. ID-Injektion → `ungueltig`.
- [x] **CSRF** – `Origin: https://evil.example` bzw. `null` → „Invalid Server Actions request.“
- [!] **Rate Limiting** – NOT VERIFIED – not implemented (optional for MVP): 30 Aufrufe in 13,4 s, keine Drosselung.
- [!] **Brute Force / Kontenaufzählung** – NOT VERIFIED: entfällt für PROJ-3, keine Prüfung von Anmeldedaten (gehört zu PROJ-1, vom Diff unberührt).
- [x] **Keine Secrets im Client** – 173 Texte durchsucht (`.next/static`, `.next/dev/static`, ausgelieferte Seiten und Chunks): 0 Treffer für die Werte der 7 Server-Variablen (im Speicher verglichen), deren Namen, JWTs, `sb_secret_`, `service_role`. `git log -p 8a4a261..HEAD`: 0 Treffer.
- [x] **Sensible Daten in Antworten** – kein `owner_id`, keine UID; Action-Antworten nur `{ok, code, version, feldFehler}`.
- [x] **Protokolle** – siehe AC-36. Nur im Dev-Modus protokolliert Next 16 die obersten Action-Argumente (z. B. eine vom Aufrufer gewählte `id`), nicht die `werte`. Produktion: [!] NOT VERIFIED.
- [x] **Security-Header lokal** – `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, HSTS, Permissions-Policy. Auf Vercel [!] NOT VERIFIED (kein Deployment).
- [ ] **Existenz-Orakel über Eindeutigkeitsregeln** – BUG-7 (Deferred), unverändert.
- [ ] **Fachregeln über direkte Tabellenschreibzugriffe umgehbar (nur eigene Daten)** – BUG-8 (Deferred), unverändert.
- [ ] **Versionsnummer außerhalb des Spaltenbereichs** – BUG-13 (Low, Deferred).

## Regression (PROJ-1, PROJ-2 – beide Approved, kein Feature Deployed)

- [x] **Rahmen nach der Änderung an `inhalt-meldungen.tsx`:**
  - `NichtGefunden` nutzt den Link ohne `onHier`, unverändert.
  - Von jedem anderen Pfad als `/wohnungen` navigiert der Link wie bisher (Test „navigates as usual from any other area“).
  - EC-1-Sperre (`rahmen-kontext.tsx:238`) und `RahmenLink` sind nicht im Diff.
  - Laufzeit-Titel: `/gibt-es-nicht`, `/mieter`, `/export-import` → „WohnWerk – Seite nicht gefunden“.
- [x] **Öffentliche Seiten:** `/anmelden`, `/registrieren`, `/passwort-vergessen` → 200, Formulare `method="POST"`, `cf-turnstile` vorhanden. `/datenschutz`, `/impressum`, `/link-ungueltig` → 200 mit korrektem Titel.
- [x] **Ohne Sitzung:** alle angemeldeten Routen (`/wohnungen…`, `/konto`, `/rahmen-test`, `/mieter`, `/gibt-es-nicht`) → 307 mit kodiertem `weiter`. Umgehung per `x-middleware-subrequest` und Prefetch → 307.
- [x] **Angemeldet:** `/wohnungen`, `/wohnungen/neu`, `/konto` → 200 mit korrektem Titel; `/` und `/anmelden` → 307 auf `/wohnungen`.
- [x] **SEC-08 – geänderte Tests:** Keine Prüfung wurde abgeschwächt (`git diff 8a4a261..HEAD -- tests/ '*.test.ts' '*.test.tsx'`).
  - `rahmen-handy.spec.ts:37-42` misst bei `role=checkbox|switch|radio` die umschließende Label-Zeile. Das ist die echte Tippfläche, dieselbe Regel wie schon für native Checkboxen. Ohne Label wird weiter das Element selbst gemessen.
  - `rahmen-menue-status.spec.ts:169-174` ist verschärft: neue Anzahl-Prüfung auf `/wohnungen`.
  - `wohnung.data.test.ts:160` erwartet v2 statt v1. Das entspricht der dokumentierten Entscheidung zu EC-2 (`design.md`, Bugfixes 2026-11-23); „genau 1 Zeile“ bleibt.
  - Keine `.skip` oder `.only`.
- [!] **Angemeldete Oberflächen-Abläufe von PROJ-1** (Anmelden, Abmelden, Konto löschen) zur Laufzeit – NOT VERIFIED. `src/features/konto/**` ist nicht im Diff, die Tests liegen in der grünen Suite.

## Unit-Tests (von /qa)

- **Keine neuen Tests in diesem Lauf.** Der Fix enthält keine neue isolierte Logik ohne Abdeckung:
  - `generateMetadata` hat Tests für alle vier Zweige: eigene, fehlende/fremde und ungültige Wohnung sowie Ladefehler (`[id]/page.test.tsx`).
  - `ZuDenWohnungen` hat Tests für beide Pfade (`inhalt-meldungen.test.tsx`).
  - Der neue `save_apartment`-Zweig hat zwei Integrationstests (`wohnung.data.test.ts`).
  - Laut Build-Commit `591e5b6` scheiterten diese Tests rot gegen den alten Code.
- `wohnung.grenzwerte.test.ts` aus dem ersten QA-Lauf (Gegenprobe 2026-11-23: 20 von 20 rot) ist unverändert und in der grünen Suite.

## E2E Tests

Geschrieben und ausgeführt mit `/e2e-tests` am 2026-11-26, Playwright 1.58, gegen `http://localhost:3000` (Dev-Projekt).

**Anmeldung:** `tests/anmelden.setup.ts` meldet das QA-Konto jetzt selbst über das echte Formular an. Das geschieht nur, wenn die App den Turnstile-*Test*schlüssel `1x000…AA` nutzt, also im Dev-Projekt; Production behält echte Schlüssel. Zugangsdaten werden zur Laufzeit aus `.env.local` gelesen und nie ausgegeben. Der Chrome-Umweg (`E2E_CDP`) bleibt als Rückfall. Vom Nutzer entschieden am 2026-11-26.

| Ablauf | AC-IDs | Datei | Ergebnis |
|---|---|---|---|
| 1 · Wohnung anlegen: Pflichtfeld-Fehler, speichern, Detail öffnet sich, steht in der Liste; keine Datensatzdaten in Adresse und Tab | AC-2, AC-7, AC-8, AC-10, AC-35 | `tests/PROJ-3-wohnungen-anlegen.spec.ts` | [x] bestanden |
| 2 · Bearbeiten über Allgemein, Eigentum (Miteigentum 50/50) und Hausgeld (3 Vorauszahlungen, eine geplant), einmal speichern, neu laden, alles da; Liste zeigt das aktuelle Hausgeld | AC-11, AC-16, AC-24, AC-25 | `tests/PROJ-3-wohnungen-bearbeiten.spec.ts` | [x] bestanden |
| 3 · Verkaufen und Löschen: verkauft ausgeblendet, „Verkaufte anzeigen“ zeigt „verkauft“, Rückfrage mit Abbrechen und Löschen, danach „Diese Seite gibt es nicht.“ | AC-3, AC-28, AC-29 | `tests/PROJ-3-wohnungen-verkauf-loeschen.spec.ts` | [x] bestanden |
| 4 · Gleichzeitig in zwei Tabs bearbeiten: Konfliktmeldung, „Neu laden“ zeigt den Stand von Tab 1, die DB behält ihn | AC-30 | `tests/PROJ-3-wohnungen-konflikt.spec.ts` | [x] bestanden |
| 5 · Unbekannte bzw. ungültige Wohnungsadresse: „Diese Seite gibt es nicht.“, Titel „Seite nicht gefunden“, kein Formular | AC-32, AC-35 | `tests/PROJ-3-wohnungen-nicht-gefunden.spec.ts` | [x] bestanden |

- [x] **Gegenprobe (rot):** In jeder der 5 Dateien wurde eine Erwartung verfälscht (Kopfzeile, Hausgeld 310 €, verkaufte Wohnung sichtbar, Notiz aus Tab 2, falscher Titel). Ergebnis: **5 von 5 scheitern genau an diesem Schritt**, mit dem echten Wert als „Received“, nicht an einer Zeitüberschreitung. Danach wurden die Originale wiederhergestellt.
- [x] **Gesamte Suite:** `npm run test:e2e -- --reporter=line` → **106 bestanden, 0 fehlgeschlagen, Exit 0, 2,3 min** (`scratchpad/e2e-run.txt`). Enthalten sind die bestehenden Rahmen-Tests von PROJ-2 in Chrome, Firefox, WebKit und „Mobile Safari“ (iPhone 13) sowie der Abmelde-Test zuletzt. Damit sind die Vorhersagen der Regressions-Lane bestätigt: BUG-3, BUG-4 und BUG-5 sind auch im Browser grün. Dazu gehört die 44-px-Prüfung `rahmen-handy.spec.ts` auf `/wohnungen`.
- [x] **Aufgeräumt:** Jeder Test legt eine eigene Wohnung `E2E-P3-…` an und löscht sie wieder (`afterEach`). Danach ergab `GET /wohnungen` → 0 Vorkommen von `E2E-P3-`.
- [x] **Damit im Browser belegt** (vorher NOT VERIFIED): Anzeige „Diese Seite gibt es nicht.“ (AC-32, EC-1), Statusmeldungen „Wohnung gespeichert.“/„Wohnung gelöscht.“, Schalter „Verkaufte anzeigen“, Lösch-Rückfrage und Konfliktdialog. Alles nur in Chromium (Desktop), die PROJ-3-Abläufe laufen nicht in Firefox und WebKit.

## Not Verified In This Run

- [!] **Kein Browser, kein Viewport:**
  - Cross-Browser (Chrome/Firefox/Safari), Darstellung bei 375/768/1440 px, 44-px-Zielflächen (BUG-5), Fokus, Kontrast.
  - Reine Client-Interaktionen: Klick-Sortierung, Schalter, Dialoge, Rückfrage bei ungespeicherten Änderungen, Füllung von Status- und Werkzeugleiste.
  - Der Klick vor der Hydration selbst (BUG-1; Markup und Serververhalten sind belegt).
- [!] **Anzeige „Diese Seite gibt es nicht.“** (AC-32, EC-1) wird im Client gezeichnet. Die Seite antwortet weiter mit HTTP 200 statt 404; das ist unverändert und `noindex` ist gesetzt.
- [!] **Laufzeitfälle, die von hier nicht herzustellen sind:**
  - AC-1 (Testkonten nicht leer).
  - AC-33 (kein Konto gelöscht).
  - EC-3 (echter Verbindungsabbruch).
  - Fehlergrenze mit Datenbank-Ladefehler: BUG-6, BUG-12, Ladefehler-Zweig von `generateMetadata`.
- [!] **Sicherheit:**
  - 2FA-Regel zur Laufzeit.
  - Rate Limiting: nicht umgesetzt, optional für das MVP.
  - Header, Logs und Fehlerseiten in Produktion bzw. auf Vercel: kein Deployment.
- [!] **Migrations-Roundtrip** – kein lokaler Supabase-Stack.
- ~~Playwright-E2E-Suite~~ → nachgeholt mit `/e2e-tests` am 2026-11-26, siehe „E2E Tests“. Die Anzeige „Diese Seite gibt es nicht.“ ist seitdem in Chromium belegt.
- [!] **PROJ-3-Abläufe in Firefox und Safari** – die neuen E2E-Tests laufen nur in Chromium (Desktop). Nur die Rahmen-Tests von PROJ-2 laufen in allen Browsern.

## Bugs Found

### BUG-1 — Wohnungsformular schickt vor der Hydration per GET ab: Anschrift, Notiz und Kontaktdaten in der Adresszeile
- **Severity:** High
- **Status:** Fixed (`591e5b6`, nachgeprüft 2026-11-26)
- **Class:** Formulare, die nur über einen Client-`onSubmit` abschicken, ohne `method="post"` bzw. Server-`action` als Rückfall
- **Control / AC:** SEC-05 · AC-35
- **Sweep:** `grep -rn -A3 "<form" src --include=*.tsx | grep -v "\.test\."`, gefiltert auf Formulare ohne `action=`/`method=` → **0 Treffer** (vorher 2: `wohnung-detail.tsx`, `rueckfrage.tsx`)

### BUG-2 — Wiederholte Neuanlage mit geänderten Eingaben meldet „gespeichert“, verwirft die Änderung aber still
- **Severity:** Medium
- **Status:** Fixed (`591e5b6`, nachgeprüft 2026-11-26)
- **Class:** Idempotente Wiederholung wird als Erfolg quittiert, ohne die Nutzdaten mit dem gespeicherten Stand abzugleichen
- **Control / AC:** EC-2, EC-3
- **Sweep:** `grep -n "v_version = 1" supabase/migrations/*.sql` → 1 Treffer in `20261122120000_wohnungen.sql:279`. Das ist toter Code: `20261123120000_wohnung_wiederholung.sql` ersetzt die Funktion (im Dev-Projekt eingespielt, zur Laufzeit belegt).

### BUG-3 — E2E-Test zu PROJ-2 AC-21 erwartet auf `/wohnungen` ein leeres Anzahlfeld
- **Severity:** Medium
- **Status:** Fixed (`591e5b6`, nachgeprüft 2026-11-26)
- **Class:** E2E-Annahmen über den früheren Platzhalter von `/wohnungen` nicht nachgezogen
- **Control / AC:** SEC-08 · PROJ-2 AC-21, PROJ-3 AC-4
- **Sweep:** `grep -rn "nth(1)).toHaveText('')" tests/` → 1 Treffer `rahmen-menue-status.spec.ts:174`, die gewollte Prüfung auf `/konto`

### BUG-4 — Unbekannte Adressen unter `/wohnungen/*` heißen nicht mehr „WohnWerk – Seite nicht gefunden“
- **Severity:** Medium
- **Status:** Fixed (`591e5b6`, nachgeprüft 2026-11-26)
- **Class:** Adressen unter einem gebauten Bereich gehen nicht mehr an die Auffangroute; deren Titel wurde nicht mitgenommen
- **Control / AC:** PROJ-2 AC-10/AC-36
- **Sweep:** `grep -rln "notFound()" "src/app/(angemeldet)" --include=page.tsx` → 2 Treffer (`[...pfad]`, `wohnungen/[id]`), beide mit „Seite nicht gefunden“ zur Laufzeit belegt

### BUG-5 — Schalter und Optionsfelder sind am Handy nur 24 px hoch (PROJ-2 AC-26)
- **Severity:** Medium
- **Status:** Fixed (`591e5b6`, nachgeprüft 2026-11-26 im Code; Viewport [!] NOT VERIFIED)
- **Class:** Radix-Bausteine (Switch, Radio, Checkbox) ohne 44-px-Zielfläche am Handy
- **Control / AC:** PROJ-2 AC-26 · PROJ-3 AC-3, AC-5
- **Sweep:** `grep -rnE "<(Switch|RadioGroupItem|Checkbox)\b" src --include=*.tsx | grep -v "\.test\.\|src/components/ui/"` → 6 Treffer, alle in einem `<Label className="flex min-h-11 …">`, 0 außerhalb

### BUG-6 — „Zu den Wohnungen“ ist wirkungslos, wenn die Liste nicht laden kann
- **Severity:** Medium
- **Status:** Fixed (`591e5b6`, nachgeprüft 2026-11-26 im Code; Laufzeit [!] NOT VERIFIED)
- **Class:** Fester Rahmen-Link auf den aktuellen Pfad wird durch die EC-1-Sperre wirkungslos
- **Control / AC:** PROJ-2 AC-32
- **Sweep:** `grep -rn "<RahmenLink" src --include=*.tsx | grep -v "\.test\."` → 5 Treffer. Nur `inhalt-meldungen.tsx:19` zeigt fest auf `/wohnungen` und hat jetzt `onHier`.

### BUG-7 — Andere Konten können am Fehlercode erkennen, ob eine fremde Wohnung bestimmte Einträge hat
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Eindeutigkeitsregeln auf mandantenbezogenen Tabellen ohne die Eigentümer-Spalte
- **Control / AC:** SEC-03 · AC-32
- **Sweep:** `grep -nE "unique \((apartment_id|id)," supabase/migrations/*.sql | grep -v owner_id` → 2 Treffer (`20261122120000_wohnungen.sql:152,182`, unverändert). PK-Kollision bei vom Browser vergebenen UUIDs (Tabelle 23505, RPC `ungueltig` gegenüber `ok`): none.
- **Steps to Reproduce:**
  1. Als Konto B per PostgREST an die Wohnung A1 von A eine Vorauszahlung mit einem bei A vorhandenen `valid_from` einfügen.
  2. Erwartet: dieselbe Ablehnung wie bei jedem anderen Datum.
  3. Ist: 23505 (vorhanden) gegenüber 23503 (nicht vorhanden); ebenso beim Abrechnungsjahr. Nachgeprüft 2026-11-26 zur Laufzeit. Es wird nichts geändert oder gelesen, der Angreifer muss die zufällige UUID kennen.

### BUG-8 — Fachregeln lassen sich über direkte Tabellenschreibzugriffe umgehen (nur eigene Daten)
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Fachliche Regeln nur in der Speicherfunktion bzw. Server Action durchgesetzt, während direkte Tabellen-Schreibrechte gewährt sind
- **Control / AC:** SEC-02 · AC-24, AC-26, AC-30
- **Sweep:** `grep -c "grant select, insert, update, delete" supabase/migrations/20261122120000_wohnungen.sql` → 1 Treffer (Schleife über alle 4 Tabellen). Die neue Migration ändert keine Tabellenrechte. Das neue `save_apartment` begrenzt die Arrays weiterhin nicht.
- **Steps to Reproduce:**
  1. Als Konto B mit eigenem JWT `POST /rest/v1/apartment_co_owners` auf die eigene Wohnung mit Alleineigentum.
  2. Erwartet: abgelehnt („Speichern nur als Ganzes über `save_apartment`“).
  3. Ist: 201 (Lauf 2026-11-23; in diesem Lauf nicht wiederholt, der Diff berührt die Tabellenrechte nicht).

### BUG-9 — Negative Wohnfläche, Zimmerzahl oder negativer Anteil meldet „Der Betrag darf nicht negativ sein.“
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Allgemeine Zahl-Fehlermeldung mit Geld-Wortlaut auch für Felder, die kein Geld sind
- **Control / AC:** AC-20
- **Sweep:** `grep -n "dezimal(" src/features/wohnungen/wohnung.schema.ts | grep -v "function dezimal"` → 3 Treffer (`:239`, `:281`, `:282`). Zur Laufzeit am 2026-11-26 weiter vorhanden.
- **Steps to Reproduce:** Wohnfläche „-5“ speichern. Erwartet: „Die Wohnfläche muss größer als 0 und höchstens 1.000 m² sein.“ Ist: „Der Betrag darf nicht negativ sein.“

### BUG-10 — Englische Standardmeldung bei mehr als 50 Miteigentümern
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-23)
- **Class:** Zod-Prüfungen ohne eigene deutsche Meldung
- **Control / AC:** AC-24
- **Sweep:** `grep -nE "\.max\([0-9]+\)" src/features/wohnungen/wohnung.schema.ts` → 3 Treffer (`:316-318`), unverändert
- **Steps to Reproduce:** Action mit 51 Miteigentümern → `feldFehler.miteigentuemer = "Too big: expected array to have <=50 items"`. Über die Oberfläche praktisch nicht erreichbar.

### BUG-11 — Konflikt beim wiederholten Neuanlegen lässt sich auf „Neue Wohnung“ nicht auflösen
- **Severity:** Medium
- **Status:** Deferred (vom Nutzer entschieden 2026-11-26; neu in der Nachprüfung, Folge des BUG-2-Fixes)
- **Class:** Konflikt-Antwort auf einen Auftrag im Neu-Modus, die der Client nicht auflösen kann: Er bleibt mit `neu:true`/`version:0` auf einer Route, die keinen gespeicherten Stand laden kann.
- **Control / AC:** AC-30 („Neu laden: Eingaben verwerfen, aktuellen Stand anzeigen“), EC-2, EC-3
- **Sweep:** `grep -n "is distinct from 1" supabase/migrations/*.sql` → 1 Treffer (`20261123120000_wohnung_wiederholung.sql:52`); `grep -rn "wohnung={null}" src/app` → 1 Treffer (`src/app/(angemeldet)/wohnungen/neu/page.tsx:13`)
- **Steps to Reproduce:**
  1. `wohnungSpeichern({neu:true, id:X, version:0, …})` → `{ok, version:1}`; die Antwort geht verloren.
  2. Inzwischen wird die Wohnung anderswo geändert (oder eine zweite Antwort geht verloren, v2).
  3. Erneut speichern auf `/wohnungen/neu` → `konflikt`, obwohl der Nutzer selbst angelegt hat.
  4. „Neu laden“ ruft `router.refresh()`; die Seite liefert wieder `wohnung={null}`. Der Effekt `wohnung-detail.tsx:127-128` kehrt sofort zurück, `vomServerLaden` (`:250-254`) setzt das Formular auf die eigenen Eingaben, und `neu` bleibt true (`:173-175` nur bei `ok`).
  5. Erwartet: Der Nutzer kommt zum gespeicherten Stand (z. B. `/wohnungen/X`). Ist: Jedes weitere Speichern meldet wieder einen Konflikt. Ausweg: Wohnung über die Liste öffnen. Es gehen keine gespeicherten Daten verloren.
  - Laufzeit des Server-Teils belegt (`scratchpad/l1/results.json` → `EC2.*`, `BUG2c.repeat`). Client-Teil per temporärem Komponententest belegt (Lane 1, danach gelöscht).

### BUG-12 — Strg-/Cmd-Klick auf „Zu den Wohnungen“ in der Fehlermeldung öffnet keinen neuen Tab
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-26; neu in der Nachprüfung, Folge des BUG-6-Fixes)
- **Class:** Eigener `onClick` an `RahmenLink`, der `preventDefault()` aufruft, ohne die Ausnahmen für Zusatztasten bzw. neuen Tab zu beachten, die `RahmenLink` selbst macht (`rahmen-kontext.tsx:462-465`)
- **Control / AC:** PROJ-2 AC-32
- **Sweep:** `grep -rn -A3 "<RahmenLink" src --include=*.tsx | grep -v "\.test\." | grep onClick` → 3 Treffer. Betroffen ist nur `inhalt-meldungen.tsx:21`; `ueber-dialog.tsx:41,48` rufen kein `preventDefault` auf.
- **Steps to Reproduce:**
  1. Laden der Liste scheitern lassen → auf `/wohnungen` erscheint „Hier ist etwas schiefgelaufen.“
  2. Strg-Klick auf „Zu den Wohnungen“.
  3. Erwartet: neuer Tab mit `/wohnungen`, wie bei jedem anderen Rahmen-Link. Ist laut Code: „Erneut versuchen“ im aktuellen Tab.
  - Laufzeit [!] NOT VERIFIED (kein Browser).

### BUG-13 — Versionsnummer über dem `integer`-Bereich endet als „Dienst nicht erreichbar“
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden 2026-11-26; im ersten Lauf vermutet, jetzt belegt)
- **Class:** Ganzzahl-Grenzen an der Eingangsprüfung passen nicht zum Spaltentyp (`Number.isSafeInteger` statt int4-Bereich)
- **Control / AC:** SEC-02 · AC-30
- **Sweep:** `grep -rn "isSafeInteger" src --include=*.ts | grep -v "\.test\."` → 4 Treffer. Betroffen ist nur `src/features/wohnungen/wohnung.actions.ts:56`; `konto.data.ts:96`, `konto.rules.ts:99` und `wohnung.schema.ts:126` sind keine int4-Spalten.
- **Steps to Reproduce:**
  1. Angemeldet `wohnungSpeichern({neu:false, id:<eigene>, version:2147483648, werte:{…gültig}})`.
  2. Erwartet: `{"ok":false,"code":"ungueltig"}`.
  3. Ist: `{"ok":false,"code":"dienst_nicht_erreichbar"}`, Log `code:'22003'`. Es gelangen keine personenbezogenen Daten nach außen, und es wird nichts verändert.

## Weitere Beobachtungen (kein Bug dieses Features)

- `wohnungen/[id]/page.tsx`: `generateMetadata` liest die Wohnung, bevor die Seite `seiteSchuetzen()` aufruft.
  - Ohne Sitzung leitet schon der Proxy um (307).
  - Ohne zweite Stufe liefert RLS nichts; der Titel ist dann immer „Seite nicht gefunden“.
  - Kein Leck nachweisbar (Lane 2: kein Orakel). Es weicht aber vom Grundsatz „erst prüfen, dann lesen“ ab → beim nächsten `/build PROJ-3 deferred` mit bedenken.
- Die eigene Detailseite hat kein `noindex`. Sie liegt hinter der Anmeldung, das hat also keine Wirkung.
- Aus dem ersten Lauf, weiter offen und außerhalb von PROJ-3:
  - Die Datenschutzerklärung nennt die Daten Dritter (Ansprechpartner der Verwaltung, Miteigentümer) nicht ausdrücklich → `/dsgvo`.
  - `features/INDEX.md` → Deployments enthält noch die Vorlagenzeile `v1.0.0 · … app.example.com`.
  - `crypto.randomUUID()` braucht einen sicheren Kontext (Handy-Test über `http://192.168.x.x` stürzt bei „Neu“ ab; über HTTPS kein Problem).

## Summary

- **Acceptance Criteria:** 36/36 im Hauptablauf bestanden. AC-30 hat einen Randfall auf `/wohnungen/neu` (BUG-11, Medium, Deferred). Teilaspekte ohne Browser sind als NOT VERIFIED markiert.
- **Edge Cases:** 9/9 bestanden.
- **Nachprüfung:** BUG-1 bis BUG-6 behoben und belegt (BUG-5 und BUG-6 im Code und in Tests; Viewport bzw. Fehlergrenze zur Laufzeit NOT VERIFIED).
- **Bugs:** 13 gesamt (0 Critical, 1 High, 6 Medium, 6 Low).
  - Fixed: 6 (BUG-1 bis BUG-6).
  - Deferred: 7 (BUG-7 bis BUG-13).
  - **Open: 0.**
- **Security:** 27 Prüfungen durchgeführt. Befunde: BUG-7, BUG-8 (unverändert) und BUG-13 (neu, Low). 7 NOT VERIFIED:
  - 2FA-Regel zur Laufzeit
  - Rate Limiting (nicht umgesetzt)
  - Brute Force (entfällt)
  - Klick vor der Hydration
  - Header auf Vercel
  - Logs und Fehlerseiten in Produktion
  - Ladefehler-Zweig des Titels
- **Production Ready:** **YES** – keine Critical-/High-Bugs, keine offenen Bugs, die Laufzeit-ACs wurden gegen die laufende App geprüft.
- **Recommendation:** Freigabe. Die 7 zurückgestellten Bugs später gesammelt mit `/build PROJ-3 deferred` beheben.

> „Production Ready: YES“ heißt nur: keine Critical-/High-Bugs. Es heißt nicht, dass alles geprüft wurde. Offen sind vor allem die Darstellung am Handy (44 px, Breakpoints), andere Browser und die Playwright-Suite. Die NOT-VERIFIED-Punkte oben brauchen einen Menschen oder `/e2e-tests`.
