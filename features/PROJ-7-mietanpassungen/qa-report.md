# QA-Testergebnisse – PROJ-7 Mietanpassungen

**Getestet:** 2026-11-29
**App-URL:** http://localhost:3000 (Dev-Server gegen Supabase-Dev-Projekt „WohnWerk Dev“)
**Tester:** QA Engineer (KI) – drei unabhängige `qa-engineer`-Lanes (Akzeptanz, Security, Regression) ohne Build-Kontext, zusammengeführt vom QA-Owner
**Umfang:** `full` (erster `/qa`-Lauf für PROJ-7)

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NOT VERIFIED` in diesem Lauf nicht prüfbar (mit Grund)
>
> Proben: angemeldete Datenbank- und Action-Aufrufe mit beiden QA-Konten (supabase-js, anon key + Nutzer-JWT), SSR-Abrufe mit Sitzungs-Cookie, echte parallele Wettläufe gegen die RPCs. Probe-Skripte im Scratchpad der Sitzung (`lane1/`, `lane2/`, `lane3/`); alle Testdaten (`QA-L1-`, `QA-L2-`, `QA-REG-`) wurden wieder gelöscht und nachgezählt (0 übrig).

## Automatisierte Tests

- [x] Vitest-Vollauf einmal vor den Lanes (`npm test`): 78 Dateien, **1486 grün, 3 rot** – alle drei „Test timed out in 5000ms“ (`mietvertrag-detail.test.tsx:134`, `abschreibungsplan-tabelle.test.tsx:108`, `register-abschreibungsplan.test.tsx:107`), während der Dev-Server parallel kompilierte.
- [x] Einzelwiederholung der drei Dateien (`npx vitest run <3 Dateien>`): **50/50 grün**; der im Vollauf abgebrochene PROJ-7-AC-1-Test braucht allein 611 ms. → Lastflakiness, keine funktionale Regression (siehe BUG-7).
- [x] Neue QA-Unit-Tests: `src/features/mietvertraege/mietanpassung.rules.qa.test.ts` – 12 Tests (Bestandteil-Namen, Kaltmiete/Summe, Indextext, AC-19-Meldung und Grenztage, kaufmännisches Runden genau bei 0,5 Cent, Vortag über Schalttag/Jahreswechsel, AC-28-Stichtag an Grenztagen, EC-10, EC-4, Reihenfolge hinzugefügter Bestandteile) – 12/12 grün.
- [x] Rot-Nachweis `mietanpassung.rules.qa.test.ts`: Kopie mit je einer umgedrehten Erwartung pro Test → 12/12 rot mit der erwarteten Abweichung; Kopie gelöscht, Original wieder 12/12 grün.
- [x] Migrationsstand Dev: `supabase migration list --linked` – alle 12 lokalen Migrationen remote angewendet, inkl. `20261129120000` und `20261129130000`.
- [x] E2E-Einzeldateien der Nachbarn (Chromium, nichts heruntergeladen): `tests/rahmen-navigation.spec.ts` 16 grün, `tests/PROJ-3-wohnungen-verkauf-loeschen.spec.ts` 2 grün, `tests/PROJ-5-mieter-dublette-loeschen.spec.ts` 2 grün.

## Akzeptanzkriterien

### Registerkarte „Anpassungen“
- [x] **AC-1** — SSR `/mietvertraege/<id>` zeigt „Allgemein · Miete · Anpassungen · Kaution“; bei `/mietvertraege/neu` ist der Trigger ausgegraut (`text-muted-foreground`); Hinweistext durch `mietvertrag-detail.test.tsx:429`, `mietvertrag-detail.tsx:439-441`.
- [x] **AC-2** — `register-anpassungen.test.tsx:89`; Leertext `register-anpassungen.tsx:128`, Startzeile `:177`, Button `:112`.
- [x] **AC-3** — `register-anpassungen.test.tsx:97`, `mietanpassung.rules.test.ts:112,136`; Spalten `register-anpassungen.tsx:135-139`, Startzeile zuletzt `mietanpassung.rules.ts:215-221`. Reihenfolge im Änderungstext weicht vom Beispiel ab → BUG-5.
- [x] **AC-4** (Logik) — `mietanpassung.rules.ts:60-62`, Hervorhebung `:199-212`, fett/kursiv `register-anpassungen.tsx:269-271`; Tests `register-anpassungen.test.tsx:108`, `rules.test.ts:59,145`; „heute“ je Anfrage `mietvertraege/[id]/page.tsx:46`.
- [x] **AC-4** (Darstellung fett/kursiv) — nachgetragen durch `/e2e-tests` am 2026-12-02: `tests/PROJ-7-mietanpassungen-index-geplant.spec.ts` (Chromium, Desktop).
- [x] **AC-5** (Komponente) — `register-anpassungen.test.tsx:116`, Kartenliste `register-anpassungen.tsx:191-215`. UX-Befund zur Markierung → BUG-6.
- [!] **AC-5** (Umschalten unter `md`) — NOT VERIFIED: kein Viewport.

### Anlegen und Bearbeiten
- [x] **AC-6** — `anpassung-dialog.test.tsx:105,116`; Stand am Vortag ohne die bearbeitete Anpassung `anpassung-dialog.tsx:131-134`, `rules.ts:103-110`, `rules.test.ts:101`.
- [x] **AC-7** — DB-Probe: Kaltmiete „entfällt“ und Kaltmiete 0 → `ungueltig`, auch per Action ohne mitgeschickte `art` (DB fängt ab, `20261129120000_mietanpassungen.sql:179-180`); BK „entfällt“ → ok; `anpassung-dialog.tsx:488`, Test `:128`.
- [x] **AC-8** — DB-Probe: HK hinzufügen ok; BK entfällt + BK neu in derselben Anpassung ok; BK hinzufügen bei bestehender BK, Kaltmiete hinzufügen, Zuschlag ohne/mit 51 Zeichen Bezeichnung, Pauschale am Zuschlag → jeweils `ungueltig`; `anpassung-dialog.tsx:137,333-342`, Test `:135`.
- [x] **AC-9** — `anpassung-dialog.test.tsx:146`; `anpassung-dialog.tsx:141-148,351-354`.
- [x] **AC-10** — DB: Speichern → `{ergebnis:ok, version:1}`; Statusmeldung `register-anpassungen.test.tsx:142`, `anpassung-dialog.test.tsx:192`.
- [x] **AC-11** — Bearbeiten einer wirksamen Anpassung (2025-01-01) per DB verarbeitet; Doppelklick/Bearbeiten `register-anpassungen.test.tsx:116,127`, Abbrechen `anpassung-dialog.test.tsx:344`.
- [x] **AC-12** — `register-anpassungen.test.tsx:157`; `register-anpassungen.tsx:63-72,112-125`; `ungespeichert={isDirty}` `mietvertrag-detail.tsx:434`.
- [x] **AC-13** — `mietanpassung.rules.test.ts:119`; gespeichert wird nur der neue Betrag (`20261129120000_mietanpassungen.sql:84`).

### Indexmiete
- [x] **AC-14** — `anpassung-dialog.tsx:138,304`; Tests `anpassung-dialog.test.tsx:105,162`.
- [x] **AC-15** — reine Ganzzahl-Rechnung mit kaufmännischem Runden `mietanpassung.rules.ts:281-288`; `rules.test.ts:174` (650,00 × 123,4 ÷ 117,6 = 682,06), `mietanpassung.rules.qa.test.ts` (genau 0,5 Cent → auf); Basis `rules.ts:264-275`; Vorschlag beim Verlassen, überschreibbar `anpassung-dialog.tsx:151-166`, Test `:162`.
- [x] **AC-16** — Text wortgleich `rules.ts:307-308`, `anpassung-dialog.tsx:158-160`, Test `:175`; Indexstand ohne Basis gespeichert (DB: `index_value` 1234).
- [x] **AC-17** — „Index 123,4“ `rules.ts:171`, `rules.test.ts:112`; DB: Vertragsart auf „standard“, Ausgangswert gelöscht → `index_value` und Beträge unverändert.

### Prüfregeln
- [x] **AC-18** — DB: „neu = Vortag“ allein → `keine_aenderung`; Schema/Dialog `anpassung-dialog.test.tsx:239,294`. Serverseitig nur „alle Positionen unverändert“ geprüft → BUG-1.
- [x] **AC-19** — DB (Vertrag 01.01.2024–31.12.2025): 01.01.2024 → `ausserhalb_zeitraum`; 02.01.2024 ok; 31.12.2025 ok; 01.01.2026 → `ausserhalb_zeitraum`; Text wortgleich `rules.ts:301-305`, `mietanpassung.rules.qa.test.ts`.
- [x] **AC-20** — DB: zweites gleiches Datum → `datum_belegt`; `unique (lease_id, owner_id, valid_from)` `20261129120000_mietanpassungen.sql:42`; Verschieben auf belegtes Datum → `datum_belegt`.
- [x] **AC-21** — DB/Action: 10.000.000 Cent, −1, Kaltmiete 0 → `ungueltig`; `1e5` Formatfehler, `100.000,00` „Höchstens 99.999,99 €“, `1,234` „Höchstens 2 Nachkommastellen“; Schema `mietanpassung.schema.ts:91-104,155-163`, Prüfregel `…120000:85`.
- [x] **AC-22** — DB/Action: Grund leer/nur Leerzeichen/201 Zeichen/900.000 Zeichen → `ungueltig`; 200 Zeichen mit Randleerzeichen → ok, getrimmt (`…130000:137`, Prüfregel `…120000:32`); Indexstand 0, `12,34`, −1, 100000 → Fehler; Schema `schema.ts:145-149,177-185`.

### Löschen
- [x] **AC-23** — DB: Löschen → ok, Anpassung weg; Rückfrage wortgleich `rules.ts:322-324`; Tests `register-anpassungen.test.tsx:167,179`.
- [x] **AC-24** — DB/Action: Vertrag mit 3–4 Anpassungen, Positionen und hinzugefügten Bestandteilen gelöscht → 0/0/0/0, kein Fehler (wirkt dank `20261129130000`, Z. 17-18); Rückfragetext `mietvertrag.rules.ts:192`.

### Zusammenspiel mit dem Vertrag
- [x] **AC-25** — DB (Anpassung 01.03.2025): Ende 28.02., Beginn 01.03., „vermietet ab“ 01.04., „vermietet bis“ 01.02. → je `anpassung_ausserhalb` mit Datum; Ende = Anpassungsdatum → ok; Text `rules.ts:327-329`.
- [x] **AC-26** — DB: Zuschlag mit Anpassung entfernt → `bestandteil_in_anpassung` mit ID und Datum; direktes Löschen → 23503; `mietvertrag-detail.tsx:84-90,283-291`, Test `mietvertrag-detail.test.tsx:486`.
- [x] **AC-27** — SSR: „Miete ab 01.01.2024 … 790,00 €“, „Aktuelle Miete (ab 01.06.2025) … 850,00 €“, „Nächste Anpassung ab 01.01.2027: Gesamtmiete 920,00 €“ – nachgerechnet korrekt.

### Geltende Miete in Listen
- [x] **AC-28** — SSR `/mietvertraege`: aktiv „680,00 € 850,00 €“ (wirksame zählen, geplante nicht); künftig „650,00 € 790,00 €“ (Miete am Beginn); `/wohnungen` 680,00 € bzw. 910,00 € mit hinzugefügtem Zuschlag; beendet und Registerkarten „Verträge“ durch `mietvertrag.rules.test.ts:248-290`, `vertraege-register.test.tsx:28`, `mietanpassung.rules.qa.test.ts` (Stichtag-Grenzen).
- [!] **AC-28** (beendeter Vertrag und Registerkarten „Verträge“ über HTTP) — NOT VERIFIED zur Laufzeit: nur clientseitig gerendert; durch Unit-Tests belegt.
- [x] **AC-29** — nichts gespeichert, alles berechnet `rules.ts:60-69,82-100`; Stichtag je Anfrage `page.tsx:46`; `mietvertrag.rules.test.ts:268`.

### Gleichzeitiges Bearbeiten
- [x] **AC-30** — echter Wettlauf: zwei Speichervorgänge mit gleicher Version → `ok` + `konflikt`, erster Stand bleibt; Garantie `select … for update` + Versionsvergleich `20261129130000_…:77-89`; Oberfläche `anpassung-dialog.test.tsx:308`, `register-anpassungen.test.tsx:208`.

### Datenschutz
- [x] **AC-31** — Konto B gegen Konto A: Lesen `[]`, UPDATE/DELETE `[]` (A unverändert), INSERT/Umhängen → RLS 42501 bzw. FK 23503, RPCs `nicht_gefunden`, Löschen fremder ID `ok` ohne Wirkung, Actions `nicht_gefunden`; Seite liefert notFound (Digest `NEXT_HTTP_ERROR_FALLBACK;404`) identisch zu zufälliger UUID, keine Daten im HTML. Policies `20261129120000_mietanpassungen.sql:121-137`. Kleines ID-Existenzsignal → BUG-3.
- [!] **AC-31** (Text „Diese Seite gibt es nicht.“ im HTML) — NOT VERIFIED: im Dev-Stream clientseitig nachgerendert; Text aus `inhalt-meldungen.tsx:42`, Rahmen-E2E `tests/rahmen-navigation.spec.ts` (grün) prüft die Meldung allgemein.
- [x] **AC-32** (Code) — `owner_id … on delete cascade` `20261129120000_mietanpassungen.sql:27,82`; Löschschutz aufgeschoben `20261129130000_…:17-18`; `delete_own_account` → `delete from auth.users` `20261115120000_konto_haertung.sql:173`.
- [!] **AC-32** (Laufzeit) — NOT VERIFIED: würde ein QA-Konto zerstören; ein Wegwerfkonto braucht einen Freigabelisten-Eintrag im Dashboard.
- [x] **AC-33** — wortgleich `rules.ts:312-313`, am Feld `anpassung-dialog.tsx:423`, Test `anpassung-dialog.test.tsx:105`.
- [x] **AC-34** — Sweep `console.`/`logger` in `src/features/mietvertraege` (ohne Tests): 2 Treffer, beide nur `{bereich, id (nur UUID), code}` (`mietanpassung.actions.ts:32-38`, `mietvertrag.actions.ts:35`); Laufzeit: DB-Ablehnung erzeugte `[mietanpassung] Speichern fehlgeschlagen { bereich, id, code: 'ungueltig' }`, `grep` nach Eingabewerten im Dev-Log → 0.
- [x] **AC-35** — Probe: Version 1 (ALTGRUND, Index, 2 Positionen, Zuschlag) → Version 2 (NEUGRUND, 1 Position): genau 1 Zeile, 1 Position, 0 hinzugefügte Bestandteile, Suche nach ALTGRUND/ALTLABEL → 0; keine Verlaufstabelle/Audit-Trigger in den Migrationen; Integrationstest `mietanpassung.data.test.ts:141`.

## Edge Cases

- [x] **EC-1** — echter Wettlauf: 3× dieselbe ID mit `p_neu` gleichzeitig → genau 1 Zeile; Garantie Browser-ID + `for update` (`20261129130000_…:77-82`); Knopf während der Anfrage gesperrt (`anpassung-dialog.tsx:208,357`, Test `:261`).
- [x] **EC-2** — 5 Runden je 2 gleichzeitige Anpassungen am selben Datum → je 1× ok, 1× `datum_belegt`, nie zwei Zeilen; Unique-Constraint `…120000:42`, Abbildung `…130000:206-211`.
- [x] **EC-3** — 5 Runden „Zeitraum verkürzen“ gegen „Anpassung im wegfallenden Zeitraum“ → immer genau eine Seite abgelehnt, nie eine Anpassung außerhalb; Vertragssperre zuerst in `save_lease` (`…120000:591`), `save_rent_adjustment` (`…130000:69-71`), `delete_rent_adjustment` (`…120000:463`).
- [x] **EC-4** — DB: hinzugefügter Bestandteil später geändert → frühere Anpassung ohne ihn bearbeiten, hinter die spätere verschieben oder löschen → `bestandteil_spaeter_geaendert` mit Datum; „entfällt“ vor späterer Änderung und Löschen nach Wieder-Hinzufügen ebenso abgelehnt; Text `rules.ts:338-340`; `mietanpassung.rules.qa.test.ts`.
- [x] **EC-5** — Speichern auf gelöschten/fremden Vertrag → `nicht_gefunden`, 0 Anpassungen; Oberfläche `mietvertrag-detail.tsx:436`, `anpassung-dialog.test.tsx:331`.
- [x] **EC-6** (Dialog) — Ausnahme → Meldungsfenster, Dialog bleibt mit Eingaben offen (`anpassung-dialog.tsx:234-236,273-274`, Test `:319`).
- [!] **EC-6** (Verbindungshinweis Statusleiste) — NOT VERIFIED: hängt am Offline-Ereignis des Browsers.
- [x] **EC-7** — DB: Grundmiete auf 700 → Änderungsposition der Anpassung bleibt; „alt“ folgt (`rules.test.ts:119`).
- [x] **EC-8** — DB: Indexmiete → standard, `index_value` bleibt; Feld nur bei Indexmiete/vorhandenem Stand (`anpassung-dialog.tsx:138`, Tests `:105,185`).
- [x] **EC-9** — DB: beendeter Vertrag, Anpassung im Zeitraum und am Ende ok, Ende + 1 abgelehnt.
- [x] **EC-10** — DB: Zuschlag auf 0 → `new_monthly_cents: 0`; Anzeige „0,00 €“ `rules.test.ts:95,128`; `mietanpassung.rules.qa.test.ts`.

### Zusätzlich geprüfte Fälle
- [x] HK ab Beginn neu im Vertrag, obwohl eine Anpassung HK hinzufügt → `bestandteil_in_anpassung`.
- [x] Zeitraum-Regel in SQL (`coalesce(let_from, start_date)`) und TS (`mietvertrag.rules.ts:105-112`) konsistent.
- [x] XSS-/SQL-Text im Grund wird wörtlich gespeichert und escaped ausgeliefert (siehe Security).

## Security-Audit (Red Team)

Angewandte Kontrollen aus `docs/kit/guides/security.md`: SEC-01, SEC-02, SEC-03, SEC-05, SEC-06, SEC-08. SEC-04 entfällt (keine Zugangsdatenprüfung in PROJ-7), SEC-07 entfällt (kein Modell).

- [x] Authentifizierung — Seite und Actions ohne Sitzung → `307 /anmelden` (`src/proxy.ts:82`); Actions prüfen zusätzlich `hatZugang` (`mietanpassung.actions.ts:41-49`); abgelaufene Inaktivität → 307 und serverseitig abgemeldet; Tabellen/RPCs als anon → `401 42501` (`…120000:118,431,497`); `private.*` nicht über die API erreichbar (`PGRST106`).
- [x] Autorisierung (SEC-03) — vollständige Kreuzproben B→A über Tabellen, RPCs, Actions und Seite (siehe AC-31); Verweise über (ID, Vertrag, Eigentümer) `…120000:39-44,60-61,91-95`; RPCs `security invoker`.
- [x] CSRF — Action mit fremdem `Origin` → „Invalid Server Actions request.“, nichts gespeichert.
- [x] Eingabeprüfung / XSS / SQL (SEC-02) — Payloads gespeichert, im HTML/RSC escaped, `dangerouslySetInnerHTML` 0 Treffer; `DROP TABLE` wirkungslos; keine dynamischen SQL-Aufrufe; Grenzen an Action **und** DB (direkte Inserts → `23514`).
- [x] Sensible Daten in Antworten — RPCs/Actions liefern nur Codes; `owner_id` 0× im Detail-HTML; Übersichten lesen weder Grund noch Indexstand (`mietvertrag.data.ts:71`).
- [x] Credentials/personenbezogene Daten in der URL (SEC-05) — `<form method="post" … onSubmit>` mit `handleSubmit` (`anpassung-dialog.tsx:280-283,300`); keine Eingaben in `searchParams`/`router.push`.
- [x] Security-Header (SEC-06) — `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, Referrer-Policy, HSTS, `Cache-Control: no-store`.
- [x] Keine Secrets im Client (SEC-01, Dev-Ausgabe) — `.next/static` + `.next/dev/static` ohne `service_role`, `sb_secret_`, `BREVO_API_KEY`, `LOGIN_SPERRE_SCHLUESSEL`, `QA_TEST`; Server-Variablen nur in `server-only`-Modulen; `mietanpassung.data.ts:6` `import 'server-only'`.
- [x] Keine Secrets in Git — `git log -p main..HEAD` (96 Commits): nur Platzhalter/Erwähnungen; `tests/.auth/` ignoriert und nicht getrackt.
- [x] Protokolle ohne Eingabewerte — siehe AC-34.
- [x] Keine Altversionen — siehe AC-35.
- [x] 2FA-Policy (Code) — restriktive Policy `zweite_stufe_erfuellt()` auf beiden neuen Tabellen (`…120000:133-137`).
- [!] Rate Limiting — NOT VERIFIED: nicht umgesetzt (optional für MVP); 25 schnelle Action-Aufrufe → 25 × 200.
- [!] Brute Force / Account-Enumeration — NOT VERIFIED: PROJ-7 hat keinen Login-, Registrierungs- oder Reset-Pfad (gehört zu PROJ-1); `tasks.md` hat keine `[user]`-Aufgaben.
- [!] Secrets im Produktions-Bundle — NOT VERIFIED: kein `npm run build` neben dem Dev-Server (zerschießt ihn); nur Dev-Ausgabe und Quellcode geprüft. `/deploy` baut ohnehin.
- [!] 2FA-Policy zur Laufzeit — NOT VERIFIED: kein QA-Konto mit 2FA, das nur mit erster Stufe angemeldet ist.
- [!] Supabase-Postgres-Logs des Anbieters — NOT VERIFIED: nicht einsehbar; direkte Inserts mit ungültigen Werten erzeugen dort üblicherweise `Failing row contains (…)` (nur Anbieter-Log, nicht App-Protokoll).

## Regression

- [x] PROJ-1 — Anmeldeschutz: alle geschützten Pfade 307 → `/anmelden`, öffentliche 200 (`src/proxy.ts:56-59`); Anmeldeformular `method="POST"`, Passwortfeld, Turnstile.
- [x] PROJ-2 — `tests/rahmen-navigation.spec.ts` 15/15 + Setup; Tab-Titel je Bereich im SSR korrekt.
- [x] PROJ-3 — `save_apartment` ok; Verkauf/Löschen-E2E grün; Wohnungsliste zeigt Miete zum Stichtag; Löschschutz 23503 auch mit Anpassungen.
- [x] PROJ-4 — keine Änderung durch PROJ-7; zwei Last-Timeouts einzeln grün.
- [x] PROJ-5 — Dublette/Löschen-E2E grün; Mieterliste mit Wohnung, Ehemalige ausgeblendet; Löschschutz 23503.
- [x] PROJ-6 — AC-2/3/5/7/9/17/24/26/33/38/39/40, EC-1/2/10 per RPC/SSR bestätigt (u. a. Vertrag mit Anpassungen speichern und löschen, Bestandteile ohne ID, Überschneidung, Konflikt). **Abweichung AC-14** → BUG-4.
- [!] PROJ-6 AC-4 (Statusleisten-Zähler), AC-28/31-Inhalt (Registerkarten „Verträge“), AC-37 (Konto löschen) — NOT VERIFIED zur Laufzeit: clientseitig gerendert bzw. würde ein QA-Konto zerstören; Unit-Tests und Code belegen.

## E2E-Tests

_Geschrieben von `/e2e-tests` am 2026-12-02, Chromium, gegen den Dev-Server mit dem QA-Konto; jeder Test legt eigene Wohnung, eigenen Mieter und eigenen Vertrag (`E2E-P7-…`) an und löscht sie wieder. Gemeinsame Schritte: `tests/mietanpassungen.hilfen.ts`._

- [x] **Mieterhöhung erfassen, bearbeiten, löschen** (AC-2, AC-3, AC-6, AC-9, AC-10, AC-11, AC-23, AC-27, AC-28) — `tests/PROJ-7-mietanpassungen-erfassen.spec.ts` — grün. Leerer Mietverlauf mit Startzeile → Dialog mit bisherigen Beträgen, Kaltmiete erhöht, Garten entfällt, Stellplatz neu, laufende Gesamtmiete → Mietverlauf, „Aktuelle Miete“ auf „Miete“, neue Miete in der Vertragsliste → Doppelklick bearbeiten → Rückfrage, Abbrechen, Löschen → alte Miete wieder in der Liste.
- [x] **Indexmiete und geplante Stufe** (AC-4, AC-14, AC-15, AC-17, AC-27, AC-28) — `tests/PROJ-7-mietanpassungen-index-geplant.spec.ts` — grün. Vorschlag „650,00 € × 123,4 ÷ 117,6 = 682,06 €“; zweite Stufe rechnet mit dem Indexstand der ersten als Basis (718,54 €) und wird überschrieben; geplante Zeile „geplant“ und kursiv, heutige fett, neueste zuerst; „Nächste Anpassung ab …“; die Liste zählt die geplante Stufe noch nicht.
- [x] **Schutz vor Datenverlust** (AC-19, AC-20, AC-25, AC-26) — `tests/PROJ-7-mietanpassungen-schutz.spec.ts` — grün. Gültig ab am Vermietungsbeginn abgelehnt (Meldung am Feld), zweites gleiches Datum abgelehnt, Mietende vor der Anpassung und Entfernen des verwendeten Zuschlags verweigern das Speichern des Vertrags; nach dem Neuladen ist nichts verändert.
- [x] Rot-Nachweis je Ablauf: in Kopien je eine Erwartung verfälscht (Kaltmiete 681,00 statt 680,00; Rechnung 682,07 statt 682,06; Mietende 2025-02-28 statt 2026-12-31) → jeder Test scheitert genau an diesem Schritt mit erwartetem und erhaltenem Wert (`ROT-1/2/3.spec.ts`, danach gelöscht).
- [x] Gesamtsuite `npm run test:e2e -- --workers=3`: **118/118 grün** (7,3 min, alle Browserprojekte). Mit den Standard-Workern (7) waren 4 Läufe je 2–8 Tests rot – jedes Mal andere, auch PROJ-3/4/5, durch Überlast des Dev-Servers (`ERR_ABORTED`, Neuladen > 10 s) → TD-3 in `docs/tech-debt.md`, keine Regression.
- Durch diese Abläufe jetzt auch im Browser belegt: die Darstellung fett/kursiv aus AC-4 (Chromium, Desktop). Handy-Ansicht (AC-5) und Firefox/Safari bleiben ungeprüft.

## Nicht in diesem Lauf geprüft

- [!] Cross-Browser (Chrome / Firefox / Safari) — `/qa` läuft ohne Browser; nur `/e2e-tests`.
- [!] Responsive Darstellung 375 / 768 / 1440 px, Kartenliste unter `md` (AC-5), Vollbild-Dialog — kein Viewport (fett/kursiv aus AC-4 inzwischen per E2E in Chromium belegt).
- [!] Browser-Konsole / Netzwerk — kein DevTools.
- [!] AC-28 beendeter Vertrag und Registerkarten „Verträge“ über HTTP — clientseitig gerendert.
- [!] AC-31 Meldungstext im HTML — clientseitig nachgerendert.
- [!] AC-32 / PROJ-6 AC-37 Kontolöschung zur Laufzeit — würde ein QA-Konto zerstören.
- [!] EC-6 Verbindungshinweis in der Statusleiste — braucht Offline-Ereignis des Browsers.
- [!] Rate Limiting — nicht umgesetzt (optional für MVP).
- [!] Brute Force / Enumeration — kein Credential-Pfad in PROJ-7.
- [!] Secrets im Produktions-Bundle — kein Produktions-Build in diesem Lauf.
- [!] 2FA-Policy zur Laufzeit — kein passendes QA-Konto.
- [!] Supabase-Anbieter-Logs — nicht einsehbar.

## Gefundene Bugs

#### BUG-1: Server speichert unveränderte Positionen („neu = bisher“), sobald eine andere Position echt ändert
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden, 2026-12-02)
- **Class:** Spec-Regel (AC-18 „neu = bisher zählt nicht als Änderung“) nur im Client durchgesetzt; der Server prüft nur „alle Positionen unverändert“.
- **Control / AC:** SEC-02 · AC-18
- **Sweep:** `grep -c "is distinct from coalesce" supabase/migrations/20261129130000_mietanpassung_loeschschutz_aufgeschoben.sql` — 1 Treffer (einzige No-op-Prüfung, auf Ebene „not exists“ statt je Position)
- **Steps to Reproduce:**
  1. `save_rent_adjustment` direkt aufrufen mit Kaltmiete 660,00 € (echt geändert) und BK 120,00 € (= bisher).
  2. Danach im Vertrag die BK entfernen.
  3. Erwartet: BK-Position wird verworfen; BK ist entfernbar.
  4. Tatsächlich: Position gespeichert; Vertrag meldet `bestandteil_in_anpassung`, Mietverlauf zeigt „BK-Vorauszahlung 120,00 → 120,00 €“. Über die Oberfläche nicht erreichbar (Dialog filtert, `anpassung-dialog.tsx:177`).

#### BUG-2: Fehlerabbildung für den Löschschutz greift seit der aufgeschobenen Prüfung nicht mehr
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden, 2026-12-02)
- **Class:** Ausnahme-Handler im plpgsql-Block setzen auf eine `DEFERRABLE INITIALLY DEFERRED`-Constraint, die erst beim COMMIT – außerhalb des Blocks – prüft.
- **Control / AC:** AC-26, EC-4
- **Sweep:** `grep -n "v_constraint = 'rent_adjustment_changes_item_fkey'" supabase/migrations/*.sql` — 3 Treffer, davon 2 gültige Definitionen (`save_lease` `20261129120000_mietanpassungen.sql:753`, `save_rent_adjustment` `20261129130000_…:215`; `…120000:420` überschrieben)
- **Steps to Reproduce:**
  1. Anpassung A fügt Zuschlag X hinzu.
  2. A per RPC bearbeiten mit `hinzu: []` und `aenderungen: [{X, 60,00}, {Kaltmiete, 700,00}]`.
  3. Erwartet: Ergebnis-Code (`bestandteil_spaeter_geaendert`/`ungueltig`) mit verständlicher Meldung.
  4. Tatsächlich: roher PostgREST-Fehler `23503 … rent_adjustment_changes_item_fkey`; die App zeigt „Speichern hat nicht geklappt“. Daten bleiben intakt. Vorab-Prüfung `…130000:106-111` berücksichtigt nicht die im selben Aufruf gelöschten Bestandteile. Nur mit selbst gebauter Anfrage erreichbar.

#### BUG-3: Vom Client vergebene IDs liefern ein Existenzsignal für fremde Zeilen bzw. verschlucken einen hinzugefügten Bestandteil
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden, 2026-12-02)
- **Class:** Client-vergebene IDs in tabellenweit eindeutigen Schlüsseln (PK `id`, `on conflict (id)`) verraten bzw. verschlucken unsichtbare fremde Zeilen – widerspricht der Zusicherung „kein Existenz-Orakel“ im Migrationskopf (`20261129120000_mietanpassungen.sql:10-11`).
- **Control / AC:** SEC-03 · AC-31, EC-1
- **Sweep:** `grep -c "Eine unsichtbare fremde Zeile mit dieser ID endet als Schlüsselverletzung" supabase/migrations/*.sql` — 9 Treffer in 8 Dateien (PROJ-3 bis PROJ-7); `grep -n "on conflict (id) do update" supabase/migrations/*.sql` — 3 Treffer
- **Steps to Reproduce:**
  1. Als Konto B `save_rent_adjustment` mit `p_neu=true` und `p_id` = Anpassungs-ID von Konto A auf eigenem Vertrag → `ungueltig` (frische UUID → `ok`).
  2. `p_hinzu[].id` = Bestandteil-ID von A, sonst echte Änderung → `ok`, aber der Bestandteil wird still verworfen.
  3. Erwartet: gleiche Antwort wie bei unbekannter ID; kein still verworfener Bestandteil.
  4. Tatsächlich: unterscheidbare Antworten. Praktisch nur ausnutzbar, wenn man eine fremde UUID v4 kennt; keine Antwort gibt fremde IDs preis.

#### BUG-4: Hinweis „spätere Änderungen erfasst du mit den Mietanpassungen“ in der Registerkarte „Miete“ entfernt, obwohl PROJ-6 AC-14 ihn verlangt
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden, 2026-12-02)
- **Class:** Ein `design.md` streicht ein in der Spec des Nachbar-Features verlangtes Element ohne `/refine` dieser Spec (Spec-Drift).
- **Control / AC:** PROJ-6 AC-14 (Regression)
- **Sweep:** `grep -c "erfasst du mit den Mietanpassungen" src/features/mietvertraege/components/register-miete.tsx` — 0 Treffer; Grundlage nur `features/PROJ-7-mietanpassungen/design.md:92`; `register-miete.test.tsx:198` prüft das Fehlen.
- **Steps to Reproduce:**
  1. Angemeldet `/mietvertraege/<id>` öffnen, Registerkarte „Miete“.
  2. Erwartet (PROJ-6 AC-14): Hinweis auf Mietanpassungen.
  3. Tatsächlich: kein Hinweis (SSR-HTML: 0 Treffer). Lösung: Hinweis wiederherstellen **oder** PROJ-6 AC-14 per `/refine PROJ-6` anpassen (inhaltlich ist er mit der neuen Registerkarte „Anpassungen“ wohl überflüssig).

#### BUG-5: Reihenfolge im Änderungstext weicht vom Spec-Beispiel ab
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden, 2026-12-02)
- **Class:** Formatierung weicht vom Beispiel in Spec und Design ab.
- **Control / AC:** AC-3
- **Sweep:** `grep -n 'neu \${euroText' src/features/mietvertraege/mietanpassung.rules.ts` — 1 Treffer (`:169`)
- **Steps to Reproduce:**
  1. Anpassung, die Kaltmiete ändert, Garten entfallen lässt und Stellplatz hinzufügt.
  2. Erwartet (Beispiel AC-3): „…; Stellplatz neu 50,00 €; Garten entfällt“.
  3. Tatsächlich: „…; Garten entfällt; Stellplatz neu 50,00 €“ (`rules.test.ts:113` zementiert das). Spec sagt „z. B.“ – rein kosmetisch.

#### BUG-6: Handy-Kartenliste – unsichtbare Markierung, „Löschen“ wirkt auf die zuletzt geöffnete Karte
- **Severity:** Low
- **Status:** Deferred (vom Nutzer entschieden, 2026-12-02)
- **Class:** Auswahlzustand ohne sichtbaren Markierungsstil in der Kartenansicht.
- **Control / AC:** AC-5, AC-23
- **Sweep:** none (Code-Lesung `register-anpassungen.tsx:192-207`; nicht im Browser geprüft)
- **Steps to Reproduce:**
  1. Am Handy eine Karte antippen (Dialog öffnet), Dialog schließen.
  2. „Löschen“ wählen.
  3. Erwartet: erkennbar, welche Anpassung markiert ist.
  4. Tatsächlich: Karte bleibt unsichtbar markiert; die Rückfrage nennt immerhin das Datum.

#### BUG-7: UI-Tests kippen unter Last am Standard-Timeout von 5 s
- **Severity:** Low (Owner-Einstufung: Einzelwiederholung 50/50 grün, kein funktionaler Fehler; formal ist jeder rote Suite-Lauf zunächst High)
- **Status:** Deferred (vom Nutzer entschieden, 2026-12-02)
- **Class:** jsdom-UI-Tests mit 1–3 s Eigenlaufzeit am Standard-Timeout 5 s, kippen bei Parallellast.
- **Control / AC:** SEC-08 (kein Abschwächen von Prüfungen – Lösung über realistische Timeouts/leichtere Tests, nicht über `skip`)
- **Sweep:** `grep -n testTimeout vitest.config.mts` — 0 Treffer; Tests ≥ 1000 ms in den 3 Dateien laut verbose-Lauf — 8
- **Steps to Reproduce:**
  1. `npm test` starten, während der Dev-Server kompiliert.
  2. Erwartet: grün.
  3. Tatsächlich: 3 Timeouts (2 davon in PROJ-4-Dateien), einzeln grün.

#### Nebenbefund (kein eigener Bug): englische Zod-Meldungen bei manipulierten Anfragen
`"Invalid UUID"` / `"Invalid option: expected one of …"` erreichen den Client nur bei selbst gebauten Anfragen; die Oberfläche erzeugt sie nicht. Wird bei BUG-1 (gleiche Datei-Gruppe) mit erledigt, falls gewünscht.

## Zusammenfassung
- **Akzeptanzkriterien:** 35/35 bestanden (Logik/Daten), davon AC-32 nur per Code belegt; Darstellungsteile von AC-4, AC-5, AC-28, AC-31 NOT VERIFIED (kein Browser) · **Edge Cases:** 10/10 bestanden, EC-6 Statusleiste NOT VERIFIED
- **Bugs:** 7 gesamt (0 critical, 0 high, 0 medium, 7 low) — Open: 0, Deferred: 7 (vom Nutzer entschieden, 2026-12-02)
- **Security:** 12/17 Prüfungen verifiziert, 5 NOT VERIFIED — Rate Limiting (nicht umgesetzt), Brute Force/Enumeration (kein Credential-Pfad), Produktions-Bundle (kein Build), 2FA zur Laufzeit, Anbieter-Logs
- **Production Ready:** YES
- **Empfehlung:** Deploy möglich; die Low-Bugs gesammelt später mit `/build PROJ-7 deferred`.

> „Production Ready: YES“ heißt *keine Critical/High-Bugs* – nicht, dass alles geprüft wurde. Die NOT-VERIFIED-Punkte oben brauchen einen Menschen oder `/e2e-tests`.
