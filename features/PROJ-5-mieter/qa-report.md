# QA-Ergebnisse – PROJ-5 Mieter

**Geprüft:** 2026-11-27
**App-URL:** http://localhost:3000 (Dev-Server, Supabase-Dev-Projekt, beide QA-Konten)
**Prüfer:** QA Engineer (KI) – drei unabhängige `qa-engineer`-Läufe (Abnahme, Sicherheit, Regression) ohne Kenntnis des Baus, zusammengeführt von `/qa`
**Umfang:** `full` (erster QA-Lauf), Stand `da6179a` auf `feat/PROJ-5-mieter`

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)

## Re-Verifikation 2026-11-27 (nach `/build PROJ-5`, BUG-1)

**Umfang:** `re-verification — git diff --stat 98667b9..HEAD` (Stand `3b8a2b8`):
- `src/features/mieter/mieter.rules.ts` (einzige geänderte Produktionsdatei, nur `anrufZiel`)
- `src/features/mieter/mieter.rules.test.ts` (Test)
- `docs/tech-debt.md` (nur Text von TD-2)

Ein unabhängiger `qa-engineer`-Lauf mit allen drei Bereichen (Abnahme → Sicherheit → Regression), beschränkt auf den Diff und BUG-1. BUG-2 und BUG-3 (Deferred) berührt der Diff nicht (Suche nach `migrations|mieter-liste|actions|data` im Diff: keine Treffer).

**Testläufe (einmal, vor der Lane):**
- [x] `npm test` → 57 Dateien, 1.111/1.111 bestanden (TD-2 diesmal grün)
- [x] `npm run build` → exit 0, „Compiled successfully“ (App-Code geändert)
- Migrations-Rundlauf: skipped — `supabase/migrations/` unverändert seit 2026-11-27 (`git diff --stat 98667b9..HEAD`)
- E2E-Suite: nicht erneut gelaufen – der Diff berührt keine Seite und keinen Ablauf der bestehenden E2E-Tests

**Ergebnisse:**
- [x] **BUG-1 behoben** für die gemeldete Schreibweise und ihre üblichen Varianten. Laufzeit (QA-Konto, 9 Mieter direkt angelegt, `GET /mieter`, `href` der Handy-Karten ausgelesen, danach aufgeräumt):
  - „+49 (0)89 123456“ → `tel:+4989123456`
  - „+49( 0 )171 2345678“ → `tel:+491712345678`
  - „0049 (0)89 123456“ → `tel:004989123456`
  - „+44 (0)20 7946 0958“ → `tel:+442079460958`
  
  Sweep erneut: ``grep -rn '`tel:' src --include=*.ts --include=*.tsx | grep -v '\.test\.'`` → 1 Treffer, die korrigierte Funktion selbst (`mieter.rules.ts:69`). Eine seltene Restschreibweise derselben Art ist als BUG-4 erfasst.
- [x] **AC-4 Anruf-Ziel:** Was vorher richtig gewählt wurde, wählt weiter gleich.
  - 200.000 Zufallseingaben über das von Schema/DB erlaubte Alphabet: alt = neu für jede Nummer ohne Ländervorwahl und jede internationale ohne „(0)“.
  - Unverändert auch zur Laufzeit: „0171 2345678“, „(0)89 123456“ → `tel:089123456`, „+1 (212) 555-0100“, „+39 06 1234“.
  - Ausnahme: ein „(0)“ an anderer Stelle → BUG-5.
  - `npx vitest run src/features/mieter/mieter.rules.test.ts src/features/mieter/components/mieter-liste.test.tsx` → 31/31.
- [x] **Sicherheit (Diff):** Das Link-Ziel ist für jede Eingabe nur `tel:` + optional `+` + ASCII-Ziffern.
  - `mieter.rules.ts:66-69`.
  - Fuzz mit 200.000 Eingaben, auch Unicode-Ziffern, Vollbreite, Steuerzeichen, `:`/`%`/`?`/`&`: 0 Abweichungen von `/^tel:\+?[0-9]+$/`.
  - Alle 9 gerenderten `href` passen.
- [x] **Regression (Diff):** einziger Aufrufer von `anrufZiel` ist `mieter-liste.tsx:169`. Die übrigen Funktionen in `mieter.rules.ts` sind unverändert (Diff-Hunk nur `@@ -56,11 +56,15 @@`); ihre Tests sind grün. Kein anderes Feature importiert das Modul.
- [x] **Teständerung (SEC-08):** Korrektur einer falschen Erwartung, keine Abschwächung.
  - Die alte Erwartung `tel:+4908912345` hielt genau den BUG-1-Fehler fest. Die „(0)“-Eingabe wird jetzt strenger geprüft (`mieter.rules.test.ts:60`), dazu 3 neue „(0)“-Fälle und 4 Gegenfälle.
  - Rotprobe per Mutanten in Scratch-Kopien:
    - Stand vor dem Fix → rot
    - „(0)“ immer entfernen → rot
    - ohne `\s*` → rot
    - nur `+` statt `+|00` → rot
    - ohne `/g` → bleibt grün (kein Test mit zwei „(0)“; hängt mit BUG-5 zusammen)

**Übernommen aus dem ersten Lauf (2026-11-27), in diesem Lauf nicht erneut geprüft:** alle übrigen AC/EC, die Sicherheitsprüfungen außerhalb des Diffs (Authentifizierung, Autorisierung, Endpunkt-Injection, Rate Limiting, Bundle-Secrets, Antwortdaten, Formulare) und die Regression von PROJ-1 bis PROJ-4. Der Diff berührt nur `anrufZiel`, eine reine Funktion ohne IO. Die Häkchen unten sind die des ersten Laufs.

---

## Erster Lauf 2026-11-27 (`full`)

**Testläufe (einmal, vor den Prüf-Lanes):**
- `npm test` → 56 Dateien, 1.094 bestanden, 1 fehlgeschlagen (`register-abschreibungsplan.test.tsx:107`, Zeitgrenze 5 s; bekannter Wackeltest TD-2 aus PROJ-4, einzeln 9/9 grün – siehe Regression)
- `npx vitest run src/features/mieter/mieter.data.test.ts --reporter=verbose` → 15/15 gegen das Dev-Projekt, keiner übersprungen
- `npm run test:e2e` → 105 bestanden, 4 rot, 1 nicht gelaufen (kalter Dev-Server); die 4 Dateien einzeln wiederholt → 5/5 grün; der nicht gelaufene `@abmelden`-Test einzeln → 1/1 grün

Laufzeitproben: curl mit echter Sitzung beider QA-Konten (per `@supabase/ssr`, Turnstile-Testtoken), direkte PostgREST-/RPC-Aufrufe per supabase-js. Alle Testdaten im Dev-Projekt wurden wieder gelöscht (beide Konten danach 0 Mieter).

### Acceptance Criteria Status

#### Liste
- [x] **AC-1** Leerzustand – Konto ohne Mieter: `GET /mieter` → 200 mit „Noch keine Mieter erfasst“ und „Neuer Mieter…“ · `mieter-liste.tsx:86-95` · Test `mieter-liste.test.tsx` „shows the empty state…“
- [x] **AC-2** Tabelle Name/Telefon/E-Mail, nach Name sortiert – Laufzeit-HTML mit 8 Mietern: Spalten „Name▲ | Telefon | E-Mail“, Reihenfolge Adler, Ärger, bauer, …, Özdemir, Zander · Klick/Umkehr `mieter-liste.tsx:97-102`, Test „sorts by a clicked column and reverses on the second click“ (der Klick selbst nur im Komponententest)
- [x] **AC-3** Statusleiste „N Mieter“ – `mieter.rules.ts:48-50`, übergeben `mieter-liste.tsx:83` · Tests `mieter.rules.test.ts` „counts tenants…“ („1 Mieter“, „12 Mieter“), `mieter-liste.test.tsx` „reports the number…“ (im Server-HTML steht „Bereit“, die Zahl setzt der Browser)
- [!] **AC-4** Kartenliste am Handy – NOT VERIFIED: Darstellung unter `md`, Anruf und Mailprogramm brauchen einen Browser/Viewport. Belegt ist nur das Markup (`<ul aria-label="Mieter">`, `<a href="tel:…">`, `<a href="mailto:…">`, ohne Wert kein Link)
- [ ] **BUG (AC-4):** Anruf-Ziel bei „+49 (0)…“ falsch → BUG-1
- [x] **AC-5** Öffnen per Doppelklick/Tippen/Bearbeiten – `mieter-liste.tsx:141-150`, `:174`; Tests „opens the detail on double click and on Enter“, „opens the detail when the rest of the card is tapped“ (im Browser nicht geklickt)

#### Anlegen
- [x] **AC-6** Anlegen mit Nachname – `/mieter/neu` → 200, Kopf „Neuer Mieter“, `autofocus` am Vornamen; nach dem Speichern „Mieter gespeichert.“ und `router.replace('/mieter/<id>')` (`mieter-detail.tsx:186-196`) · Test „creates a new tenant with an id chosen in the browser…“ · Integrationstest „creates and reads back…“ · Werkzeugleiste/Menü über `aktionen.neu` (`mieter-detail.tsx:271`, `mieter-liste.tsx:73`)
- [x] **AC-7** Nachname fehlt/nur Leerzeichen – Schema `mieter.schema.ts:44-49, 62`, Server erneut `mieter.actions.ts:67-68`, Datenbank `char_length 1..50` (Migration `20261127120000_mieter.sql:16-17`) · Tests „does not save without a last name and focuses the field“, „rejects a missing or blank last name“
- [x] **AC-8** Dubletten-Rückfrage – Probe `save_tenant` ohne Bestätigung: „özdemir/ümit“ und „ÖZDEMIR/ÜMIT“ gegen „Özdemir, Ümit“ → `name_vorhanden` mit Anzeigename; mit `p_dublette_ok=true` → gespeichert · Dialog `mieter-detail.tsx:333-344` · Integrationstests „asks before saving a second tenant with the same name…“, „…renamed to a name in use“

#### Detail und Bearbeiten
- [x] **AC-9** Kopfzeile „Nachname, Vorname“ – Laufzeit: `<h2>Groß-Özdemir, D'Angelo</h2>`, ohne Vorname `<h2>Ohnevorname</h2>`; Formular ohne Registerkarten mit allen gespeicherten Werten (Anrede `aria-checked`, PLZ „SW1A 1AA“, Notiz)
- [x] **AC-10** Alle Felder erfassbar – Laufzeit-HTML enthält Anrede (Frau/Herr/keine Angabe), Vor-/Nachname, Telefon, E-Mail, Straße und Hausnummer, PLZ, Ort, Notiz · `mieter-detail.tsx:306-330` · Integrationstest „creates and reads back a tenant with all fields“
- [x] **AC-11** Speichern/Abbrechen – `mieter-detail.tsx:186-192`, `:234-236` · Tests „saves with id and version and confirms it…“, „discards changes with Abbrechen“
- [!] **AC-12** Rückfrage bei ungespeicherten Änderungen – NOT VERIFIED (Bereichswechsel, Zurück, Abmelden sind Browserverhalten). Verdrahtung belegt: `ungespeichert: !weg && isDirty` (`mieter-detail.tsx:285`), Rahmen schützt `navigieren`/`abmeldenStarten` (`rahmen-kontext.tsx:236-249`, `:325-338`); Rahmen-E2E `rahmen-ungespeichert.spec.ts` grün (an Wohnungen, nicht an Mietern)

#### Prüfregeln
- [x] **AC-13** Namen ≤ 50, getrimmt – `mieter.schema.ts:61-62, 96-97`; DB `char_length ≤ 50 and = btrim` (Migration :14-17) · Tests „trims names and accepts 50 characters“, „rejects names longer than 50“
- [x] **AC-14** E-Mail/Telefon – Schema `mieter.schema.ts:63-75`; DB-Checks Migration :18-25 · Tests „rejects a phone number that is too long…“, „accepts a valid e-mail address and rejects an invalid one“; Integrationstest „rejects invalid values written directly to the table“ (Einschränkung zur DB-Regel der E-Mail → BUG-3)
- [x] **AC-15** Weitere Anschrift ganz oder gar nicht, PLZ frei ≤ 10 – `mieter.schema.ts:84-92`, `:53`; DB Migration :40-43; Laufzeit „SW1A 1AA“ gespeichert · Tests „names every missing part…“, „accepts foreign postal codes…“
- [x] **AC-16** Notiz ≤ 1.000 – `mieter.schema.ts:82`; DB Migration :35; Textarea `maxLength=1000` · Test „accepts a note of 1.000 characters and rejects a longer one“

#### Löschen
- [x] **AC-17** Löschen mit Rückfrage – Fragetext `mieter.rules.ts:53-55`; Detail `mieter-detail.tsx:238-256, 345-354`; Liste `mieter-liste.tsx:53-69, 196-205` · Integrationstest „deletes a tenant; deleting again counts as done“. Der Grundsatz „verweigern bei Mietvertrag“ wird laut Spec mit PROJ-6 umgesetzt – hier nicht prüfbar

#### Gleichzeitiges Bearbeiten
- [x] **AC-18** Konflikt statt Überschreiben – Garantie aus `design.md` im Code: `select … for update` (Migration :133-135), `konflikt` bei abweichender Version (:139-141) · Integrationstest „rejects a save based on an old version and keeps the first one“ · Dialog `mieter-detail.tsx:355-367`; „Neu laden“ auf `/mieter/neu` öffnet `/mieter/<id>` (:260-263), Tests „overwrites nothing on a conflict…“, „opens the stored tenant after a conflict on new“

#### Rahmen
- [x] **AC-19** Bereich freigeschaltet – Server-HTML `<a aria-current="page" href="/mieter">Mieter</a>` ohne `aria-disabled` (Mietverträge/Darlehen weiter ausgegraut); `navigation.rules.ts:26` `gebaut: true`; Bearbeiten/Löschen nur mit Markierung `mieter-liste.tsx:74-80`, Test „offers Edit and Delete only with a selected tenant“

#### Datenschutz
- [x] **AC-20** Fremder/unbekannter Mieter – Konto B ruft `/mieter/<ID von A>` auf: `<title>WohnWerk – Seite nicht gefunden</title>`, `NEXT_HTTP_ERROR_FALLBACK;404`, `noindex`, 0 Treffer für Name/Straße/PLZ/Notiz von A; Zufalls-UUID und `/mieter/gibt-es-nicht` gleich. Direkt als B: `select` → 0 Zeilen, `update` → 0, `delete` → 0, `save_tenant(neu=false)` → `nicht_gefunden`; A danach unverändert (Version 1). Server Actions mit B-Sitzung ebenso. Der Text „Diese Seite gibt es nicht.“ wird gestreamt im Browser gesetzt (`inhalt-meldungen.tsx:42`, wie bei Wohnungen). Einschränkung: Existenz einer bekannten fremden ID erkennbar → BUG-2
- [x] **AC-21** Dublettenprüfung nur im eigenen Bestand – B legt A's exakten Namen ohne Bestätigung an → `{"ergebnis":"ok"}`, keine Rückfrage, kein Name in der Antwort; Gegenprobe A → `name_vorhanden` · Migration :149-154 (`owner_id = v_uid`), `security invoker` (:93)
- [x] **AC-22** Kontolöschung löscht Mieter – `owner_id … references auth.users (id) on delete cascade` (Migration :10); Kontolöschung löscht `auth.users` (`20261115120000_konto_haertung.sql:173`) · Integrationstest „tenants cascade with the account“ (Migrationstext). Laufzeit-Löschung eines Kontos nicht ausgeführt (QA-Konten bleiben)
- [x] **AC-23** Geleerte Felder sind weg – Speicherfunktion schreibt immer alle Felder (Migration :176-181), `speicherArgumente` schickt `null` (`mieter.data.ts:82-100`) · Integrationstest „forgets emptied fields“ · neuer Unit-Test `mieter.abbildung.test.ts` „sends cleared fields as null instead of leaving them out“
- [x] **AC-24** Hinweis an der Notiz – Laufzeit-HTML enthält „Bitte keine Angaben zu Gesundheit, Religion oder anderen sensiblen Themen.“ direkt am Feld (`mieter-detail.tsx:105`)
- [x] **AC-25** Adresse und Tab-Titel ohne Namen – `<title>WohnWerk – Mieter</title>` auf `/mieter`, `/mieter/<id>`, `/mieter/neu`; Adresse nur UUID; `<form … method="post">`; kein `document.title` in `src`
- [x] **AC-26** Protokolle ohne Eingabewerte – genau drei `console.error` im Feature, nur Bereich/ID/Code: `mieter.actions.ts:33` (ID nur als UUID, :28-30), `mieter/page.tsx:19`, `[id]/page.tsx:39`; `fehler-code.ts:6-11` gibt nie die Meldung aus; `save_tenant` fängt Prüfregel-Verletzungen ab (Migration :189-191) · Tests „…logs only area, id and code“, „never logs a non-uuid id“ · neuer Unit-Test „turns a database error into a DatenFehler whose message holds no input value“. Laufzeitprotokolle (Dev-Konsole, Vercel) nicht eingesehen

### Edge Cases Status

- [x] **EC-1** Inzwischen gelöscht – Garantie: kein Treffer → `nicht_gefunden`, kein Insert in diesem Zweig (Migration :136-138) · Probe: anlegen, löschen, `save_tenant(neu=false)` → `nicht_gefunden`, danach 0 Zeilen · `mieter-detail.tsx:216-217, 288`; Aktualisieren → `notFound()` (`[id]/page.tsx:42`) · Test „shows Diese Seite gibt es nicht. when the tenant was deleted meanwhile“
- [x] **EC-2** Doppeltes Anlegen – Garantie: ID vom Browser als Primärschlüssel (`mieter-detail.tsx:131`), Wiederholung bei Version 1 = Änderung, sonst `konflikt` (Migration :123-129); Knopfsperre (`mieter-detail.tsx:172`) · Probe: Dublette ohne Bestätigung → `name_vorhanden`, mit Bestätigung `ok` v1, Wiederholung `ok` v2, nochmals `konflikt` → genau 1 Zeile · Tests „creates exactly one tenant when the same new request repeats“, „sends exactly one request on a double click“
- [x] **EC-3** Verbindungsabbruch – Meldungsfenster, Eingaben und „ungespeichert“ bleiben (`mieter-detail.tsx:179-181, 222-223`) · Test „keeps inputs and unsaved when the connection is lost“ · der Verbindungshinweis der Statusleiste hängt am Offline-Ereignis des Browsers → `[!]` (siehe unten)
- [x] **EC-4** Leere Werte – Laufzeit-Tabelle „Ohnevorname | – | –“; leere Werte in beiden Richtungen am Ende (`mieter.rules.ts:98`) · Tests „keeps empty phone numbers/e-mail addresses at the end in both directions“
- [x] **EC-5** Keine Rückfrage bei unverändertem Namen – Migration :147-148 (nur bei Anlage oder geändertem Schlüssel) · Integrationstest „…but not when the name stays“
- [x] **EC-6** Umlaute, ß, Apostroph – Probe „Groß-Özdemir“ / „D'Angelo“ unverändert gespeichert, zurückgelesen und angezeigt; Sortierung Ä bei A, Ö bei O (`Intl.Collator('de-DE')`, `mieter.rules.ts:74`)

**Weitere Grenzfälle (nicht in der Spec, keine Fehler im Sinne des Vertrags):**
- „GROSS-ÖZDEMIR“ und „Groß-Özdemir“ gelten bei der Dublettenprüfung nicht als gleich (`lower()` faltet ß nicht); nach dem Wortlaut „Groß-/Kleinschreibung egal“ vertretbar.
- Zwei wirklich gleichzeitige Anlagen mit derselben ID (zwei Tabs): die zweite endet über die Schlüsselverletzung als `ungueltig` und zeigt „Speichern hat nicht geklappt“, obwohl der Mieter gespeichert ist. „Genau ein Mieter“ hält; im selben Tab verhindert die Knopfsperre den Fall.
- `crypto.randomUUID()` (`mieter-detail.tsx:131`, ebenso Wohnungen) gibt es nur in sicheren Kontexten; beim Testen des Dev-Servers über `http://<LAN-IP>:3000` am Handy schlägt `/mieter/neu` fehl. Produktion und test.wohnwerk-mb.de laufen über HTTPS.

### Security Audit Results

Angewendet: SEC-01, SEC-02, SEC-03, SEC-05, SEC-06 aus `docs/kit/guides/security.md`. SEC-04 entfällt (das Feature prüft keine Zugangsdaten; Anmeldung = PROJ-1), SEC-07 entfällt (kein Modell).

- [x] Authentifizierung: ohne Sitzung `GET /mieter`, `/mieter/neu`, `/mieter/<uuid>`, `/mieter/gibt-es-nicht` → 307 `/anmelden?weiter=…` (`seiteSchuetzen` in `mieter/page.tsx:13`, `[id]/page.tsx:31`, `neu/page.tsx:11`); abgelaufenes Aktivitäts-Cookie → 307; Server Actions `mieterSpeichern`/`mieterLoeschen` ohne Sitzung → 307, im Code fail closed (`mieter.actions.ts:63, 94`)
- [x] Autorisierung: Konto B auf Daten von A – Lesen/Ändern/Löschen per PostgREST jeweils 0 Zeilen, `save_tenant(neu=false)` → `nicht_gefunden`, Server Actions mit B-Sitzung wirkungslos; `owner_id` fälschen beim Insert/Update → 42501; `owner_id`/`version`/`id` in `p_daten` werden ignoriert (Migration :165-171); anonym Tabelle und RPC → 42501 (Migration :57, :196-197)
- [x] Eingabeprüfung: 24 von 26 direkten Inserts mit ungültigen Werten von DB-Prüfregeln abgelehnt (23514/23502); die 2 angenommenen betreffen die E-Mail → BUG-3 · SQL-Nutzlast `x'); drop table x;--` wörtlich gespeichert (parametrisiert) · fehlerhafte RPC-Argumente → `ungueltig`/22P02/`konflikt` · Server Action ignoriert untergeschobenes `owner_id`
- [x] XSS: `<script>`, `<img onerror>`, `<iframe src=javascript:>`, `<svg onload>` in Name/Straße/Notiz → im HTML von `/mieter` und `/mieter/<id>` nur escaped; `dangerouslySetInnerHTML` außerhalb von Tests: 0 Treffer · `tel:` über `anrufZiel` nur `+` und Ziffern
- [x] CSRF: Server Action mit gültiger Sitzung, aber `Origin: https://evil.example` → 500 „Invalid Server Actions request.“, Zeile unverändert
- [x] Keine sensiblen Felder in Antworten: Liste liest nur `id, first_name, last_name, phone, email` (`mieter.data.ts:40`); Notiz/Straße nicht im HTML der Liste; Detail liest kein `owner_id`
- [x] Zugangsdaten/PII nie in der Adresse: Formulare in Detail und Neu mit `method="post"` (`mieter-detail.tsx:293`), Liste ohne Formular; Adresse nur UUID
- [x] Keine Geheimnisse im Client-Bundle: `.next/static` und `.next/dev/static` – 0 Treffer für `service_role`, `sb_secret_`, `QA_TEST`, `BREVO_API_KEY`, `LOGIN_SPERRE_SCHLUESSEL`, `TURNSTILE_SECRET`, `xkeysib`; `mieter.data.ts` importiert `server-only`
- [x] Keine Geheimnisse in der Git-Historie: alle Branches 0 hinzugefügte Zeilen mit JWT/`sb_secret_`/`xkeysib`/gefülltem Service-Key; nur `.env.local.example` getrackt
- [x] Sicherheits-Header (lokal): `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `strict-origin-when-cross-origin`, HSTS
- [ ] **BUG:** Existenz einer bekannten fremden Mieter-ID erkennbar → BUG-2 (Low)
- [ ] **BUG:** `mailto:`-Link ungekodiert, DB-Regel der E-Mail lässt URL-Parameter zu → BUG-3 (Low)
- [!] Rate Limiting – NOT VERIFIED: nicht umgesetzt (optional fürs MVP); 30 parallele `GET /mieter` und 30 PostgREST-Selects → 30× 200; keine Obergrenze für Mieter je Konto
- [!] Brute Force / Kontenaufzählung – NOT VERIFIED: entfällt, das Feature prüft keine Zugangsdaten (PROJ-1)
- [!] Restriktive 2FA-Regel zur Laufzeit – NOT VERIFIED: kein QA-Konto hat 2FA; belegt nur Migration :68-71 und der Textprüf-Test „has the owner policies and the 2FA rule“
- [!] AC-22 zur Laufzeit – NOT VERIFIED: dafür müsste ein QA-Konto gelöscht werden; belegt am Migrationstext
- [!] AC-26 zur Laufzeit – NOT VERIFIED: Dev-Konsole/Vercel-Protokolle nicht eingesehen; belegt per Code-Review und Unit-Tests
- [!] SEC-06 auf Vercel und Absenden vor der Hydration – NOT VERIFIED: kein Deployment, kein Browser

### Regression

- [x] Verschobene Bausteine ohne Verhaltensänderung – `Rueckfrage` (`src/components/formular/rueckfrage.tsx:16-67`), `FeldZeile`/`fehlerAttribute` (`feld-zeile.tsx:7-38`), `fehlerCode` (`src/lib/fehler-code.ts:6-11`) 1:1 aus PROJ-3 übernommen (`git diff e56b301..HEAD`); je genau eine Definition; 0 Importe alter Pfade; Test von `fehlerCode` deckt einen Fall mehr ab
- [x] Keine Querimporte zwischen `wohnungen` und `mieter` – grep 0 Treffer; `npm run check:structure` → 176 Module, 0 Fehler
- [x] `npx tsc --noEmit` → Exit 0; `npm run lint` → 0 Fehler, 2 ältere Warnungen in PROJ-1-Dateien
- [x] Angepasste Tests (SEC-08) – Rahmen-Unit-Tests und 3 Rahmen-E2E-Specs ersetzen „Mieter“ als ausgegrautes Beispiel durch „Mietverträge“ und prüfen zusätzlich, dass „Mieter“ aktiv ist; nichts gelockert oder entfernt
- [x] PROJ-1 – ohne Sitzung alle geschützten Routen → 307 `/anmelden?weiter=…`; öffentliche Seiten → 200; Anmeldeseite mit `method="POST"` und Turnstile; Migration rein additiv
- [x] PROJ-2 – alle `rahmen-*.spec.ts` im E2E-Vollauf grün (chromium, firefox, webkit, Mobile Safari), inkl. `/mieter/gibt-es-nicht` und `/mietvertraege`; `@abmelden` (AC-15/EC-3) einzeln nachgeholt → 1/1 grün
- [x] PROJ-3 – Unit-/Integrationstests der Wohnungen im Suite-Lauf grün; E2E anlegen/nicht-gefunden im Vollauf grün; bearbeiten/konflikt/verkauf-loeschen im Vollauf rot, einzeln mit warmem Server grün (`e2e-rerun.log` 5/5, eigene Probe konflikt 2/2)
- [x] PROJ-4 – E2E kauf/bauherr grün, wechsel im Vollauf rot, einzeln grün; Unit-Test AC-13 im Vollauf Zeitüberschreitung (9,4 s), einzeln 9/9 grün (1,6 s). PROJ-5 hat an `register-abschreibungsplan.tsx` nur die Importzeile geändert, die Testdatei nicht

**Einordnung der roten Läufe (keine PROJ-5-Regression):** Die Unit-Zeitüberschreitung ist der bekannte Wackeltest TD-2 (`docs/tech-debt.md`). Die 4 E2E-Fehlschläge liefen gegen einen frisch gestarteten Dev-Server: erstes `GET /wohnungen/<id>` 21,1 s, davon 17,5 s Kompilieren – über der 15-s-Grenze von `toHaveURL` in `tests/wohnungen.hilfen.ts:34`. Die Schritte mit den verschobenen Bausteinen (Rückfrage „Wohnung löschen“, Konfliktdialog „Neu laden“) liefen auch im roten Lauf durch; gescheitert ist jeweils die nachfolgende Navigation. Mit warmem Server alle grün.

### Unit-Tests (von `/qa` geschrieben)

- `src/features/mieter/mieter.abbildung.test.ts` – 14 Tests für die Abbildung App ↔ Tabelle in `mieter.data.ts` (`speicherAntwort`, `speicherArgumente`, `zeileZuMieter`, `istUuid`, kein DB-Zugriff bei ungültiger ID, `DatenFehler` ohne Eingabewerte). Bisher nur im Integrationstest berührt, der ohne QA-Variablen übersprungen wird. `npx vitest run src/features/mieter/mieter.abbildung.test.ts` → 14/14 grün.
- Rotprobe: alle Erwartungen in einer temporären Kopie umgekehrt → 14/14 rot; Kopie gelöscht, Originaldatei erneut 14/14 grün.
- Regeln (`mieter.rules.test.ts`) und Schema (`mieter.schema.test.ts`) waren bereits vollständig abgedeckt – dort nichts ergänzt.

### E2E Tests
_Geschrieben von `/e2e-tests PROJ-5` am 2026-11-27, Chromium, gegen das Dev-Projekt (QA-Konto, Testmieter „E2E-P5-…“ werden je Test angelegt und wieder gelöscht)._

- [x] **Anlegen und bearbeiten** (AC-6, AC-7, AC-9, AC-10, AC-11, AC-23, AC-25; dazu AC-2, EC-4) — `tests/PROJ-5-mieter-anlegen-bearbeiten.spec.ts` — bestanden
  - ohne Nachname Fehler
  - mit Nachname gespeichert, Detail unter `/mieter/<id>`
  - Kopf „Nachname, Vorname“, Tab-Titel „WohnWerk – Mieter“, kein Name in der Adresse
  - alle Felder gespeichert, E-Mail geleert; nach Neuladen genau dieser Stand
  - „Abbrechen“ verwirft
  - Liste mit „–“ in der leeren Spalte
- [x] **Gleicher Name und Löschen** (AC-2, AC-8, AC-17) — `tests/PROJ-5-mieter-dublette-loeschen.spec.ts` — bestanden (einzeln; im Vollauf einmal rot, siehe unten)
  - Rückfrage bei gleichem Namen (andere Schreibweise, Leerzeichen am Rand); „Abbrechen“ behält die Eingaben, „Speichern“ legt den zweiten Mieter an
  - Löschen aus der Liste erst nach Rückfrage, dann weg; seine Adresse zeigt „Diese Seite gibt es nicht.“
- [x] **Mieterliste am Handy** (AC-4, AC-5) — `tests/PROJ-5-mieter-handy.spec.ts` — bestanden
  - Bei 360 px Karten statt Tabelle
  - „+49 (0)89 123456“ → `tel:+4989123456` (BUG-1-Fall), `mailto:` für die E-Mail
  - Tippen auf die Karte öffnet das Detail
  - Damit ist der im ersten Lauf nicht prüfbare Teil von AC-4/AC-5 in Chromium belegt
- [x] **Unbekannter oder fremder Mieter** (AC-20) — `tests/PROJ-5-mieter-nicht-gefunden.spec.ts` — bestanden: Zufalls-UUID und kaputte Adresse → „Diese Seite gibt es nicht.“, Titel „WohnWerk – Seite nicht gefunden“, kein Feld, kein „Speichern“

**Rotprobe:** je Ablauf eine Erwartung in einer temporären Kopie verfälscht → alle 4 rot, jeweils genau an der verfälschten Zeile:
- E-Mail nach Neuladen nicht leer
- Text der Dubletten-Rückfrage
- `tel:+49089…`
- falscher Titel

Kopien gelöscht.

**Läufe:**
- Die 4 Abläufe zusammen (`--project=anmelden --project=chromium`): erst 3/4, dann ein Testfehler behoben. Playwrights `hasText` ignoriert Groß-/Kleinschreibung; die beiden namensgleichen Zeilen werden jetzt per RegExp unterschieden. Danach einzeln 2/2.
- Vollauf `npm run test:e2e`: 111 bestanden, 2 rot, 1 nicht gelaufen.
  - PROJ-3 Konflikt: Gesamt-Zeitlimit 60 s.
  - Gleicher Name und Löschen: „Mieter gelöscht.“ kam nicht innerhalb von 15 s. Laut Server-Log lief das Löschen durch (`POST /mieter` 5,7 s), die Statusleiste zeigte die ganze Zeit „Bereit“.
  - Beide Dateien einzeln danach grün (3/3); der übersprungene `@abmelden`-Test einzeln grün (1/1).
  - Einordnung: Last im parallelen Vollauf auf dem frisch gestarteten Dev-Server, gleiche Art wie die Kaltstart-Fehlschläge im ersten QA-Lauf. Sichtbar wurde dabei BUG-6.
- Vorher war der Dev-Server von Port 3000 abgestürzt („Jest worker encountered 2 child process exceptions“, nach parallelen Produktions-Builds). Er wurde mit Zustimmung des Nutzers beendet und neu gestartet; der erste Lauf dagegen (4/4 rot) ist verworfen.

### Not Verified In This Run

- [!] AC-4 Kartenliste am Handy, Anruf und Mailprogramm – kein Browser/Viewport; nur Markup belegt. **Nachtrag `/e2e-tests`:** Karten, Link-Ziele und Tippen aufs Detail sind inzwischen in Chromium bei 360 px belegt. Dass ein echtes Handy wählt bzw. das Mailprogramm öffnet, bleibt offen
- [!] AC-12 Rückfrage bei ungespeicherten Änderungen im Mieterdetail – Browserverhalten; nur Verdrahtung belegt
- [!] Klickwege in AC-2, AC-5, AC-6, AC-11, AC-17, AC-18 (Spaltenkopf, Doppelklick, Datei → Neu…, Dialogknöpfe) – nur Komponententests und Code, nicht im Browser geklickt
- [!] AC-3 Anzahl in der Statusleiste und AC-20 Text „Diese Seite gibt es nicht.“ – setzt erst der Browser; Komponententest bzw. 404-Fallback und Titel belegt
- [!] EC-3 Verbindungshinweis in der Statusleiste – braucht das Offline-Ereignis des Browsers
- [!] AC-22 und AC-26 zur Laufzeit – siehe Sicherheit
- [!] Restriktive 2FA-Regel zur Laufzeit – kein QA-Konto mit 2FA
- [!] Rate Limiting – nicht umgesetzt (optional fürs MVP)
- [!] Browservergleich (Chrome/Firefox/Safari) und Darstellung bei 375/768/1440 px – kein Browser in `/qa`; `/e2e-tests` deckt das ab
- [!] Konsole/Netzwerk-Tab – braucht DevTools
- [!] SEC-06 auf Vercel – kein Deployment

### Bugs Found

#### BUG-1: Anruf-Link wählt bei „+49 (0)…“ eine falsche Nummer
- **Severity:** Medium
- **Status:** Fixed (2026-11-27, re-verified) – `334e00c`; seltene Restschreibweise derselben Art → BUG-4
- **Class:** Telefonnummer wird zum Wählziel normalisiert, ohne die in DE übliche Schreibweise „(0)“ nach der Ländervorwahl zu entfernen – erlaubte Eingabeformate werden bei der Normalisierung nicht behandelt
- **Control / AC:** AC-4
- **Sweep:** ``grep -rn '`tel:' src --include=*.ts --include=*.tsx | grep -v '\.test\.'`` — 1 Treffer (`src/features/mieter/mieter.rules.ts:65`); zusätzlich hält `mieter.rules.test.ts:55` das falsche Ergebnis `tel:+4908912345` als erwartet fest
- **Steps to Reproduce:**
  1. Mieter mit Telefon „+49 (0) 89 123456“ speichern (Klammern sind laut Schema erlaubt, `mieter.schema.ts:52`)
  2. Liste am Handy öffnen, auf die Nummer tippen
  3. Erwartet: Anruf an +49 89 123456
  4. Tatsächlich: Link `tel:+49089123456` (`mieter.rules.ts:61-66`) – international ungültige Nummer

#### BUG-2: Fremde Konten können erkennen, ob eine bekannte Mieter-ID existiert
- **Severity:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-11-27)
- **Class:** Vom Browser vergebene Primärschlüssel auf mandantenbezogenen Tabellen verraten über die Schlüsselkollision, ob eine fremde Zeile existiert (gleiche Familie wie PROJ-3 BUG-7, dort Deferred)
- **Control / AC:** SEC-03 · AC-20; widerspricht `design.md:83` („kein Existenz-Orakel“), die Migration räumt es in `mieter.sql:164` selbst ein
- **Sweep:** `grep -nE "^\s*p_id uuid" supabase/migrations/*.sql` — 4 Treffer in 2 Funktionen (`save_apartment`: `wohnungen.sql:238`, `wohnung_wiederholung.sql:8`, `abschreibung.sql:55`; `save_tenant`: `mieter.sql:86`) · zusätzlich jede Tabelle mit direktem Insert-Recht und frei wählbarer `id` (per Suche nicht ausdrückbar)
- **Steps to Reproduce:**
  1. Konto A legt einen Mieter mit der UUID X an
  2. Konto B ruft `save_tenant(p_neu=true, p_id=X, …gültige Daten…)` auf (oder die Server Action `mieterSpeichern({neu:true,id:X,…})`, oder `POST /rest/v1/tenants {id:X,…}`)
  3. Erwartet: dieselbe Antwort wie bei einer unbekannten ID
  4. Tatsächlich: RPC/Action → `ungueltig` (frische ID → `ok`); direkter Insert → 409/23505 `tenants_pkey` (frische ID → 201). Gelesen oder geändert wird nichts; ausnutzbar nur mit bereits bekannter zufälliger UUID

#### BUG-3: E-Mail wird ungekodiert in den `mailto:`-Link gesetzt; DB-Regel lässt URL-Parameter zu
- **Severity:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-11-27)
- **Class:** Gespeicherte Nutzerwerte werden ungekodiert in URL-Schema-Links gesetzt, und die Prüfregel der Datenbank ist schwächer als das Schema
- **Control / AC:** SEC-02 / SEC-05 · AC-4, AC-14
- **Sweep:** ``grep -rnE 'href=\{`(mailto|tel):\$\{' src --include=*.tsx`` — 1 Treffer (`mieter-liste.tsx:186`) · `grep -nE "email ~ " supabase/migrations/*.sql` — 2 Treffer (`wohnungen.sql:50` `manager_email`, derzeit nicht als Link gerendert; `mieter.sql:24`)
- **Steps to Reproduce:**
  1. Mit dem eigenen JWT direkt `POST /rest/v1/tenants {last_name:…, email:"chef@example.de?bcc=x&subject=Mahnung&body=Bitte%20zahlen"}` → 201 (Regel `^[^@\s]+@[^@\s]+\.[^@\s]+$` lässt `?`, `&`, `=`, `:` zu; auch `javascript:alert(1)@x.de` wird angenommen)
  2. `GET /mieter` rendert `href="mailto:chef@example.de?bcc=x&amp;subject=Mahnung…"`
  3. Erwartet: Wert abgelehnt (wie im Zod-Schema `mieter.schema.ts:72`) oder als reine Adresse kodiert
  4. Tatsächlich: Mailprogramm öffnet sich mit vorbefülltem Betreff/Text. Betrifft nur eigene Daten (eigenes JWT oder später eine manipulierte JSON-Sicherung beim Import, PROJ-10); `javascript:` bleibt hinter `mailto:` wirkungslos

#### BUG-4: Anruf-Link bei „(+49) (0)89 …“ weiterhin falsch (Rest von BUG-1)
- **Severity:** Low
- **Status:** Deferred (neuer nicht blockierender Befund der Re-Verifikation, 2026-11-27)
- **Class:** Telefonnummer wird zum Wählziel normalisiert, ohne die „(0)“-Schreibweise in allen erlaubten Formen zu behandeln. Die Erkennung „international“ (`mieter.rules.ts:65`, `/^\s*(\+|00)/`) greift nicht, wenn die Vorwahl selbst in Klammern steht.
- **Control / AC:** AC-4
- **Sweep:** `grep -rnF '(\+|00)' src --include=*.ts --include=*.tsx | grep -v '\.test\.'` — 1 Treffer (`src/features/mieter/mieter.rules.ts:65`)
- **Steps to Reproduce:**
  1. Mieter mit Telefon „(+49) (0)89 123456“ speichern (laut Schema `mieter.schema.ts:52` und DB erlaubt)
  2. `GET /mieter`, Handy-Karte
  3. Erwartet: `tel:+4989123456`
  4. Tatsächlich: `tel:+49089123456` (Laufzeitprobe); „(0049) (0)89 123456“ entsprechend `tel:0049089123456`

#### BUG-5: „(0)“ wird an jeder Stelle einer internationalen Nummer entfernt, nicht nur nach der Ländervorwahl
- **Severity:** Low
- **Status:** Deferred (neuer nicht blockierender Befund der Re-Verifikation, durch den BUG-1-Fix entstanden, 2026-11-27)
- **Class:** Normalisierungsschritt wirkt global statt an der dokumentierten Stelle. Der Kommentar `mieter.rules.ts:59-61` sagt „after a country code“, `:66` ersetzt mit `/g` überall.
- **Control / AC:** AC-4
- **Sweep:** `grep -rnF 's*0\s*' src --include=*.ts --include=*.tsx | grep -v '\.test\.'` — 1 Treffer (`src/features/mieter/mieter.rules.ts:66`)
- **Steps to Reproduce:**
  1. Telefon „+49 89 1234 (0)“ speichern (z. B. Zentrale „-0“ in Klammern)
  2. `GET /mieter`, Handy-Karte
  3. Erwartet: `tel:+498912340` (so vor dem Fix)
  4. Tatsächlich: `tel:+49891234` – eine Ziffer fehlt (Laufzeitprobe); ebenso „+49 89 (0)1234“ → `tel:+49891234` (vorher `+498901234`)

#### BUG-6: Löschen aus der Liste meldet kein Laden – mehrere Sekunden „Bereit“ ohne Fortschrittsbalken
- **Severity:** Low
- **Status:** Deferred (Vorschlag, gefunden bei `/e2e-tests`, 2026-11-27)
- **Class:** Server-Aufrufe aus einer Liste melden das Laden nicht an den Rahmen (`docs/app-shell.md:61`: „das Feature meldet Laden über die Rahmen-Schnittstelle“). Das Detail tut es (`mieter-detail.tsx:240`, `ladenBeginnen`), die Liste nicht.
- **Control / AC:** AC-17 (Löschen), Seitenmuster des App-Rahmens (PROJ-2)
- **Sweep:** `for f in $(grep -l "Loeschen(" src/features/*/components/*-liste.tsx); do echo "$f $(grep -c ladenBeginnen $f)"; done` — 2 Treffer mit 0: `src/features/mieter/components/mieter-liste.tsx:56` und `src/features/wohnungen/components/wohnungen-liste.tsx:69` (gleiche Lücke in PROJ-3)
- **Steps to Reproduce:**
  1. `/mieter`, einen Mieter markieren, „Löschen“ → „Löschen“ bestätigen
  2. Statusleiste beobachten, solange der Server antwortet (im Dev 0,5–6 s, unter Last länger)
  3. Erwartet: Fortschrittsbalken und „Bitte warten…“, danach „Mieter gelöscht.“
  4. Tatsächlich: „Bereit“ ohne Fortschrittsbalken bis zur Antwort; der Nutzer sieht keine Rückmeldung (ein zweites Löschen wäre harmlos, es gilt als erledigt)

### Summary
- **Acceptance Criteria:** 24/26 bestanden, 2 NOT VERIFIED (AC-4, AC-12 – Browser); Edge Cases 6/6 bestanden (EC-3 Statusleisten-Hinweis nicht prüfbar). Re-Verifikation: Anruf-Ziel von AC-4 für die üblichen Schreibweisen bestätigt.
- **Bugs Found:** 6 (0 critical, 0 high, 1 medium, 5 low)
  - Fixed: 1 (BUG-1)
  - Open: 0
  - Deferred: 5 (BUG-2, BUG-3 vom Nutzer bestätigt; BUG-4, BUG-5 aus der Re-Verifikation; BUG-6 aus `/e2e-tests`, Vorschlag)
- **E2E:** 4 kritische Abläufe in Chromium, alle grün (AC-2, AC-4–AC-11, AC-17, AC-20, AC-23, AC-25)
- **Security:** 10 Prüfbereiche belegt (28 Einzelprüfungen der Sicherheits-Lane, erster Lauf) plus Link-Ziel-Prüfung des Diffs; 6 NOT VERIFIED:
  - Rate Limiting
  - Brute Force (entfällt)
  - 2FA-Regel zur Laufzeit
  - AC-22 und AC-26 zur Laufzeit
  - Header auf Vercel
- **Regression:** keine durch PROJ-5 verursacht. Suite in der Re-Verifikation 1.111/1.111.
- **Production Ready:** YES – kein Critical/High-Bug, kein Open-Bug. Die NOT-VERIFIED-Punkte, vor allem die Handy-Darstellung (AC-4) und die Rückfrage bei ungespeicherten Änderungen (AC-12), bleiben offen.
- **Recommendation:** Approved. Die fünf Deferred-Fehler später gesammelt mit `/build PROJ-5 deferred`.

> „Production Ready: YES“ heißt *keine Critical/High-Bugs* – nicht, dass alles geprüft wurde. Die NOT-VERIFIED-Punkte oben sind weiter offen und brauchen einen Menschen oder `/e2e-tests`.
