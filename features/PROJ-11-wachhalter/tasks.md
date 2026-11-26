# PROJ-11 Aufgaben – Wachhalter

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan – die Brücke zwischen Vertrag (WAS) und Umsetzung (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe sind disjunkt zu allen anderen `[P]`-Aufgaben derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe verweist auf die AC-IDs aus `spec.md` – die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung, die nur du im Dashboard eines Anbieters machen kannst: `where:` statt `files:`, nie `[P]`, von dir abgehakt – `/build` übergibt sie, `/deploy` liefert nicht aus, solange sie offen ist.
> `[user go-live]` = dasselbe, braucht aber das Prod-Projekt bzw. den Ablauf auf `main`: niemand kann sie vor `/deploy` machen, sie blockiert weder `/qa` noch Approved.
> Owner: `/tasks` erstellt diese Datei; `/build` hakt die Kästchen ab – außer `[user]`-Aufgaben, die hakst du ab.
> Kein Statusfeld hier – der Status des Features steht AUSSCHLIESSLICH in `features/INDEX.md`.

Pfade ohne Präfix liegen unter `src/features/wachhalter/`.

**Voraussetzungen:**
- PROJ-1 ist gebaut (Dev-Projekt, ADR-001: alle Nutzertabellen für `anon` gesperrt).
- Eigener Zweig `feat/PROJ-11-wachhalter`.
- Die vier Module nutzen nur Node-Bordmittel (Node 24, direkt aus TypeScript): keine Pakete, kein `@/`-Alias, kein `server-only`; relative Importe mit Endung `.ts`; keine `enum`, keine `namespace`, keine Parameter-Properties (`design.md` → Code Structure).

**Prüfbarkeit:** GitHub startet den Ablauf erst, wenn die Datei auf `main` liegt. Den Ende-zu-Ende-Lauf in GitHub (AC-1, AC-5, AC-13, AC-14) prüft `/qa` nach dem Merge beim `/deploy`; AC-2 und AC-4 erst nach 14 Tagen echtem Betrieb. Bis dahin NOT VERIFIED (`design.md` → Open Questions). Ein lokaler Probelauf gegen Dev ist Sache von `/qa`.

## Ebene 1 — Datenbank, Konfiguration, Eingabeprüfung

- [ ] T1 [P]  Migration: Tabelle `private.wachhalter_puls` (ID kleine Ganzzahl, immer 1, Prüfregel; Angelegt am) mit genau einer Zeile aus der Migration; RLS an ohne Regel, keine Rechte für `anon`/`authenticated`; Funktion `public.wachhalter_ping()` ohne Argumente, mit den Rechten des Eigentümers, leerem Suchpfad, liest nur diese Zeile, gibt die Serverzeit zurück, keine Seiteneffekte; Ausführungsrecht nur `anon` (`public`/`authenticated` entzogen); ins Dev-Projekt einspielen und per REST-Aufruf mit öffentlichem Schlüssel prüfen (Funktion antwortet, Tabelle direkt nicht lesbar)  · files: supabase/migrations/<zeit>_wachhalter.sql  · → AC-2, AC-4, AC-7, AC-17, AC-18
- [ ] T2 [P]  `tsconfig.json` um `allowImportingTsExtensions` ergänzen; `.env.local.example` um einen auskommentierten Block mit Platzhaltern für `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `WACHHALTER_BREVO_API_KEY`, `WACHHALTER_MAIL_FROM`, `WACHHALTER_EMPFAENGER`, `WACHHALTER_AKTIV` (für einen lokalen Testlauf)  · files: tsconfig.json, .env.local.example  · → AC-1, AC-19
- [ ] T3 [P]  Schema (rein, keine Bibliothek, kein IO): Zustandsdatei prüfen (Version 1, Fehlschläge in Folge ≥ 0, Letzter Erfolg ISO 8601 oder leer, Letzte Warnung JJJJ-MM-TT oder leer, Gewarnt ja/nein) – ungültig/fehlend/unbekannte Version → Anfangszustand mit Kennzeichen „neu begonnen“; Konfiguration aus Umgebungsvariablen prüfen (Projekt `dev`/`prod`, Modus `lauf`/`test-mail`, Auslösung planmäßig/von Hand, `WACHHALTER_AKTIV` als Komma-Liste, URL, öffentlicher Schlüssel, Brevo-Schlüssel, Absender, Empfänger, Lauf-Link) – fehlende Pflichtangabe → typisierter Konfigurationsfehler ohne Werte in der Meldung; aktives Projekt ohne URL/Schlüssel ist **kein** Konfigurationsfehler (→ „Zugang fehlt“) + Test  · files: src/features/wachhalter/wachhalter.schema.ts, src/features/wachhalter/wachhalter.schema.test.ts  · → AC-3, AC-5, AC-13, AC-14, AC-19, EC-6

## Ebene 2 — Regeln & Anbindungen

- [ ] T4 [P]  Reine Regeln: `entscheiden`(Zustand, Ergebnis, heute in Europe/Berlin, jetzt) → neuer Zustand + Mail-Art mit allen fünf Übergängen aus `design.md` → Behaviors & Access (Gewarnt/Letzte Warnung nur bei zugestellter Mail; nicht zugestellte Entwarnung beim nächsten Erfolg erneut; höchstens eine Warnung je Projekt und Berliner Kalendertag); `mailInhalt` (Betreff `[WohnWerk Prod|Dev] …` für Warnung/Entwarnung/Test mit `TEST`; Warntext mit Projekt, Fehlschlägen in Folge, letztem Erfolg in Berliner Zeit oder „unbekannt“, Grund, Handlungshinweis je Grund, Link zum Supabase-Projekt und zum GitHub-Lauf; Entwarnung mit Erfolgszeitpunkt und Dauer der Störung); `protokollZeile` (Zeitpunkt, Projekt, Auslösung, Ergebnis inkl. „nicht aktiv“, Grund, Fehlschläge, Mail-Ergebnis, Hinweis – nie Schlüssel oder Adressen); `projektRef` aus der Supabase-URL + Tabellen-Tests aller Übergänge (inkl. Tageswechsel in Berlin)  · files: src/features/wachhalter/wachhalter.rules.ts, src/features/wachhalter/wachhalter.rules.test.ts  · → AC-5, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-14, AC-15, AC-16, EC-1, EC-2, EC-4, EC-6, EC-7
- [ ] T5 [P]  Anbindungen über `fetch`: `pingen`(URL, öffentlicher Schlüssel) ruft `wachhalter_ping` über die REST-Schnittstelle, Abbruch nach 30 s; Gründe aus der festen Liste (HTTP 540 oder „paused“ im Antworttext → `Projekt pausiert`, 401/403 → `Zugang abgelehnt`, Netzfehler/Zeitüberschreitung → `keine Antwort`, sonst `unerwartete Antwort (HTTP <Status>)`); `mailSenden` über die Brevo-Transaktions-API (nur Text) → zugestellt / nicht zugestellt mit HTTP-Status bzw. „keine Antwort“, kein Wiederholungsversuch; Ergebnisse und Meldungen enthalten nie Schlüssel oder Empfängeradresse + Test mit nachgebautem `fetch` ohne Netz, inkl. hängender Abfrage per Zeitsteuerung  · files: src/features/wachhalter/wachhalter.integration.ts, src/features/wachhalter/wachhalter.integration.test.ts  · → AC-3, AC-15, AC-18, EC-2, EC-5, EC-6, EC-8

## Ebene 3 — Einstiegspunkt, Ablauf & Einstellungen

- [ ] T6 [P]  Einstiegspunkt: Konfiguration und Zustandsdatei lesen; Projekt nicht in `WACHHALTER_AKTIV` → „nicht aktiv“ protokollieren, keine Abfrage, keine Mail, keine Zustandsänderung; aktiv ohne URL/Schlüssel → Fehlschlag „Zugang fehlt“; Modus Lauf: pingen → entscheiden → ggf. mailSenden → Zustand schreiben (auch wenn der Versand scheiterte); Modus Test-Mail: keine Abfrage, keine Zustandsänderung, Warn-Mail mit `TEST` und Grund „Beispiel“; Protokoll-Zeile an `GITHUB_STEP_SUMMARY` anhängen, bei Fehlschlag Warn-Markierung; Exit-Code ≠ 0 nur bei Programm- oder Konfigurationsfehler, Meldung ohne Schlüssel und Adressen + Test mit nachgebauten Diensten und temporärer Zustandsdatei  · files: src/features/wachhalter/wachhalter.main.ts, src/features/wachhalter/wachhalter.main.test.ts  · → AC-3, AC-5, AC-13, AC-14, AC-15, EC-2, EC-3
- [ ] T7 [P]  Ablauf: Zeitplan `17 5 * * *` und `workflow_dispatch` mit Eingabe Modus `Lauf` (Standard) / `Test-Mail`, kein Push-/PR-Auslöser; Job „wachhalten“ als Matrix `dev`/`prod`, `fail-fast: false`, `timeout-minutes: 5`, `environment` = Projekt, `permissions: contents: read`, Checkout mit `persist-credentials: false`, Parallelitätsgruppe `wachhalter-<projekt>` ohne Abbruch; Zustand per `actions/cache` restore (Präfix `wachhalter-zustand-<projekt>-`) / save (`…-<Lauf-ID>-<Versuch>`); Node 24 startet `src/features/wachhalter/wachhalter.main.ts` ohne `npm ci`; Job „aufräumen“ nach beiden mit `if: always()`, als einziger `actions: write`, ohne Checkout und Secrets, löscht per `gh` Läufe dieses Ablaufs älter als 30 Tage; alle Aktionen auf Commit-SHAs gepinnt und gegen die offiziellen Tags geprüft  · files: .github/workflows/wachhalter.yml  · → AC-1, AC-3, AC-6, AC-7, AC-13, AC-17, AC-19, EC-1, EC-4, EC-5
- [ ] T8 [user]  Repository privat stellen, danach Vercel-Anbindung prüfen  · where: GitHub → WohnWerk → Settings → General → Danger Zone → Change visibility = Private; Vercel → Projekt → Settings → Git: Repository weiter verbunden, Deploy von `test` funktioniert  · → AC-1, AC-7, AC-17
- [ ] T9 [user]  GitHub-Umgebungen anlegen  · where: GitHub → Settings → Environments → New environment: genau `dev` und `prod`, **keine** Schutzregeln (keine Pflicht-Prüfer, keine Wartezeit)  · → AC-19
- [ ] T10 [user]  Dev-Zugang eintragen  · where: GitHub → Settings → Environments → `dev` → Environment secrets: `SUPABASE_URL` = URL des Dev-Projekts, `SUPABASE_PUBLISHABLE_KEY` = öffentlicher Schlüssel des Dev-Projekts (Supabase → Project Settings → API Keys)  · → AC-1, AC-18
- [ ] T11 [user]  Eigener Brevo-Schlüssel für den Wachhalter  · where: Brevo → SMTP & API → API Keys → „Generate a new API key“, Name `wohnwerk-wachhalter`; Wert in GitHub → Settings → Secrets and variables → Actions → Repository secrets als `WACHHALTER_BREVO_API_KEY` (nicht der Schlüssel der App)  · → AC-9
- [ ] T12 [user]  Absender und Empfänger  · where: GitHub → Settings → Secrets and variables → Actions → Repository secrets: `WACHHALTER_MAIL_FROM` = bei Brevo verifizierter Absender (wie `MAIL_FROM_ADDRESS` der App), `WACHHALTER_EMPFAENGER` = deine Betreiber-Adresse  · → AC-9, AC-12
- [ ] T13 [user]  Brevo-IP-Sperre prüfen  · where: Brevo → Security → Authorised IPs: ausgeschaltet (oder GitHub-Adressbereiche erlaubt)  · → AC-9
- [ ] T14 [user]  Aktive Projekte festlegen  · where: GitHub → Settings → Secrets and variables → Actions → Variables: `WACHHALTER_AKTIV` = `dev`  · → AC-1
- [ ] T15 [user]  Log-Aufbewahrung  · where: GitHub → Settings → Actions → General → Artifact and log retention = 30 Tage  · → AC-6
- [ ] T16 [user]  Benachrichtigung bei rotem Ablauf  · where: GitHub → (dein Profil) Settings → Notifications → System → Actions: E-Mail, „Only notify for failed workflows“  · → EC-3

## Ebene 4 — Go-live

- [ ] T17 [user go-live]  Prod-Zugang eintragen (erst nach `supabase db push` beim `/deploy`)  · where: GitHub → Settings → Environments → `prod` → Environment secrets: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` mit den Werten des Prod-Projekts  · → AC-1, AC-19
- [ ] T18 [user go-live]  Prod freischalten  · where: GitHub → Settings → Secrets and variables → Actions → Variables: `WACHHALTER_AKTIV` = `dev,prod`  · → AC-1
- [ ] T19 [user go-live]  Erster Lauf nach dem Merge auf `main`; danach Pflichtschritt „Wachhalter ist live“ abhaken  · where: GitHub → Actions → Wachhalter → Run workflow: einmal „Lauf“, einmal „Test-Mail“  · → AC-13, AC-14

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene startet erst, wenn die vorige integriert und gegen ihre AC-IDs geprüft ist.
- **`[P]` verlangt disjunkte Dateien.** Ebene 1: T1, T2, T3 · Ebene 2: T4, T5 · Ebene 3: T6, T7 – keine zwei teilen eine Datei. T7 kennt von `wachhalter.main.ts` nur Pfad und Variablennamen, nicht den Inhalt.
- **`[user]`-Aufgaben werden nie gebaut.** `/build` übergibt T8–T16 beim Erreichen von Ebene 3; die Kästchen bleiben offen, bis du sie abhakst. T17–T19 macht `/deploy` und hakt sie erst ab, wenn der Lauf in GitHub grün war und die Test-Mail angekommen ist.
- **Abdeckung:** AC-1 bis AC-19 und EC-1 bis EC-8 haben je mindestens eine Aufgabe. AC-4 entsteht ohne eigenen Code, weil das Projekt nicht pausiert (T1, T7).
- Während `/build` läuft jede `[P]`-Aufgabe der aktiven Ebene in einem eigenen Subagenten; der Hauptagent integriert, prüft und hakt hier ab.
