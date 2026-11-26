# PROJ-11 — Technischer Entwurf: Wachhalter

> Technischer Entwurf (das WIE). Zwei Leser: der Produktinhaber (gibt frei) und `/build` (setzt danach um). Kein Code, aber so genau, dass niemand raten muss.
> Owner: `/architecture`. Der Vertrag (WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.

## Überblick in einem Absatz

Ein **GitHub-Actions-Ablauf** im (künftig privaten) Repository `WohnWerk` startet einmal am Tag. Er fragt in jedem der beiden Supabase-Projekte (Dev, Prod) eine kleine, harmlose Datenbankfunktion ab. Diese Abfrage zählt für Supabase als echte Aktivität und verhindert das Pausieren. Ein kleines Node-Skript aus dem Repository wertet das Ergebnis aus und merkt sich je Projekt, wie viele Läufe in Folge fehlgeschlagen sind. Nach den Regeln aus der Spec verschickt es über Brevo Warn-, Entwarnungs- oder Test-Mails an den Betreiber. Jeder Lauf hinterlässt in GitHub eine Zusammenfassung, das ist das Protokoll. Ein Abschluss-Schritt löscht Läufe, die älter als 30 Tage sind. Eine Oberfläche in WohnWerk gibt es nicht.

```
GitHub Actions: Ablauf „Wachhalter" (täglich 05:17 UTC · von Hand: „Lauf" oder „Test-Mail")
+-- Job „wachhalten" für Dev     (Umgebung „dev":  nur Dev-Zugang)  ─┐ laufen parallel,
+-- Job „wachhalten" für Prod    (Umgebung „prod": nur Prod-Zugang) ─┘ unabhängig voneinander
|     je Job:
|     1. Zustand des Projekts aus dem Actions-Cache holen (Fehler in Folge, letzter Erfolg, letzte Warnung)
|     2. Supabase-Funktion „Wachhalter-Ping" abfragen (max. 30 s)  ──►  Supabase-Projekt
|     3. Regeln anwenden → keine Mail / Warnung / Entwarnung
|     4. Mail über Brevo-API senden  ──►  Postfach des Betreibers
|     5. Protokoll-Eintrag (Zusammenfassung des Laufs) schreiben, neuen Zustand speichern
+-- Job „aufräumen" (nach beiden): Läufe dieses Ablaufs löschen, die älter als 30 Tage sind
```

**Anbieter-Fakten, auf denen der Entwurf beruht** (geprüft 2026-11-26):
- Supabase Free pausiert nach 7 Tagen mit zu wenig „user database activity“. Laut Doku reichen ein paar Abfragen pro Tag. Supabase warnt den Kontoinhaber etwa eine Woche vorher per Mail und bestätigt die Pause. Ein pausiertes Projekt lässt sich bis zu 1 Jahr wiederherstellen ([Supabase: Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing.md)).
- Vercel Cron startet nur auf dem Prod-Deployment, und die Laufprotokolle bleiben im Hobby-Tarif nur 1 Stunde ([Vercel Limits](https://vercel.com/docs/limits/overview)). Deshalb wurde Vercel Cron verworfen.
- In **öffentlichen** Repositories schaltet GitHub geplante Abläufe nach 60 Tagen ohne Aktivität ab, und die Laufprotokolle sind öffentlich ([GitHub Docs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)). Deshalb wird das Repository privat (Entscheidung des Nutzers vom 2026-11-26).

## Component Structure

Keine Oberfläche in WohnWerk (`docs/app-shell.md` vermerkt das bereits). Die sichtbaren Teile liegen bei GitHub und im Postfach:

```
GitHub → Repository WohnWerk → Actions → „Wachhalter"
+-- Liste der Läufe (Datum, Auslösung, grün/rot; Läufe mit Fehlschlag tragen eine gelbe Warnung)
+-- Lauf öffnen → Zusammenfassung = Protokoll-Einträge für Dev und Prod (Tabelle, siehe Data Model)
+-- Schaltfläche „Run workflow" → Auswahl Modus: „Lauf" (Standard) | „Test-Mail"

Postfach des Betreibers
+-- Warn-Mail        „[WohnWerk Prod] Wachhalter: 2 Fehlschläge in Folge – bitte prüfen"
+-- Entwarnungs-Mail „[WohnWerk Prod] Wachhalter läuft wieder"
+-- Test-Mail        „[WohnWerk Prod] TEST – Wachhalter: 2 Fehlschläge in Folge – bitte prüfen"
```

## Code Structure

Der Wachhalter läuft **nicht** in der Next.js-App, sondern als eigenständiges Node-Skript in GitHub Actions. Sein Code liegt trotzdem nach der Projektkonvention unter `src/features/wachhalter/`, damit Tests, Lint, Typprüfung und Strukturprüfung (`npm run check`) ihn erfassen. Die App importiert ihn nirgends.

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten |
| --- | --- | --- |
| `src/features/wachhalter/wachhalter.schema.ts` | Prüft die Eingaben von außen: **Zustandsdatei** aus dem Cache (Felder und Grenzen siehe Data Model) und **Konfiguration** aus den Umgebungsvariablen (Projekt `dev`/`prod`, Modus `lauf`/`test-mail`, Auslösung, Adressen, URL). Ungültiger oder fehlender Zustand ergibt den Anfangszustand (kein Fehler). Fehlende Pflicht-Konfiguration ergibt einen typisierten Konfigurationsfehler. | Rein: keine Bibliothek, kein IO |
| `src/features/wachhalter/wachhalter.rules.ts` | Reine Regeln: **entscheiden**(Zustand, Ergebnis, heutiges Datum in Berlin, jetzt) → neuer Zustand + Mail-Art (keine / Warnung / Entwarnung); **mailInhalt**(Art, Projekt, Zustand, Grund, Links, Test ja/nein) → Betreff + Text; **protokollZeile**(…) → Zeile für die Zusammenfassung; **projektRef**(Supabase-URL) → Projektkennung für den Dashboard-Link. | Rein: nur `wachhalter.schema.ts`, nur Typ-Importe |
| `src/features/wachhalter/wachhalter.integration.ts` | Äußere Dienste über `fetch`: **pingen**(URL, öffentlicher Schlüssel, Wartezeit 30 s) → Erfolg oder Fehlschlag mit Grund aus der festen Liste; **mailSenden**(Brevo-Schlüssel, Absender, Empfänger, Betreff, Text) → zugestellt oder nicht zugestellt (mit HTTP-Status). Gibt nie Schlüssel oder Empfängeradresse in Ergebnissen oder Meldungen zurück. | Node-eigenes `fetch`/`AbortSignal`, Typen aus `wachhalter.schema.ts` |
| `src/features/wachhalter/wachhalter.main.ts` | Einstiegspunkt, den der Ablauf mit `node` startet: liest Konfiguration und Zustandsdatei, ruft pingen → entscheiden → ggf. mailSenden auf, schreibt neuen Zustand, hängt die Protokoll-Zeile an die Lauf-Zusammenfassung an und setzt bei Fehlschlag eine Warn-Markierung. Beendet sich mit Erfolg, auch wenn das Projekt nicht erreichbar war (das Ergebnis steht im Protokoll); mit Fehler **nur** bei einem Programmfehler oder fehlender Konfiguration. | die drei Module oben, Node-eigene Dateizugriffe |
| `.github/workflows/wachhalter.yml` | Zeitplan, Handauslösung, Jobs, Umgebungen, Cache, Aufräumen (siehe Behaviors & Access) | Aktionen `actions/checkout`, `actions/setup-node`, `actions/cache` (auf feste Commit-SHAs gepinnt) |
| `supabase/migrations/<zeitstempel>_wachhalter.sql` | Tabelle „Wachhalter-Puls“ und Funktion „Wachhalter-Ping“ (siehe Data Model) | — |

Tests liegen daneben: `wachhalter.schema.test.ts`, `wachhalter.rules.test.ts`, `wachhalter.integration.test.ts` (mit nachgebautem `fetch`, ohne Netz), `wachhalter.main.test.ts` (Zusammenspiel mit nachgebauten Diensten und temporärer Zustandsdatei).

**Laufzeit-Hinweise für `/build`:**
- Das Skript läuft mit **Node 24** direkt aus TypeScript (Node entfernt die Typen selbst). Es gibt **kein `npm ci`** im Ablauf. Die vier Module nutzen nur Node-Bordmittel: keine Pakete, kein `@/`-Alias, kein `server-only`.
- Relative Importe innerhalb des Ordners schreiben die Endung `.ts` aus. Dafür bekommt `tsconfig.json` die Option `allowImportingTsExtensions` (zulässig, weil `noEmit` gesetzt ist).
- Nur Syntax verwenden, die Node einfach entfernen kann: keine `enum`, keine `namespace`, keine Parameter-Properties.

## Footprint

- **Code und Tests:** `src/features/wachhalter/` (4 Module + 4 Tests), `.github/workflows/wachhalter.yml`, `tsconfig.json` (Option `allowImportingTsExtensions`)
- **Migrationen, Tabellen und Zugriffsregeln:** eine Migration `…_wachhalter.sql`, Tabelle `private.wachhalter_puls`, Funktion `public.wachhalter_ping()`, Ausführungsrecht nur für `anon`. Gilt für beide Projekte: Dev sofort, Prod mit `supabase db push` beim `/deploy`.
- **Umgebungsvariablen (nur Namen):** keine in Vercel und keine in `.env.local`. In GitHub:
  - Umgebungs-Secrets je Umgebung `dev`/`prod`: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
  - Repository-Secrets: `WACHHALTER_BREVO_API_KEY`, `WACHHALTER_MAIL_FROM`, `WACHHALTER_EMPFAENGER`
  - Repository-Variable: `WACHHALTER_AKTIV`
  - Für einen lokalen Testlauf werden dieselben Namen in `.env.local.example` als auskommentierter Block mit Platzhaltern dokumentiert.
- **Pakete:** keine
- **Anbindungen:** GitHub Actions (Zeitplan, Handauslösung, Cache, Lauf-Zusammenfassung, REST-API zum Löschen alter Läufe), Supabase-REST-Schnittstelle beider Projekte, Brevo-Mail-API. Keine Route und kein Eintrag im App-Rahmen.

## Quality and Failure Behavior

| AC/EC | Bedingung und messbare Grenze | Mechanismus | Geplanter Nachweis |
| --- | --- | --- | --- |
| AC-1 | Mindestens ein planmäßiger Lauf je Kalendertag und Projekt | Zeitplan täglich 05:17 UTC (06:17 MEZ / 07:17 MESZ, bewusst nicht zur vollen Stunde, wenn GitHub am stärksten verzögert); zwei Jobs per Matrix | Liste der Läufe in GitHub über mehrere Tage (nach Merge auf `main`) |
| AC-2 | 14 Tage ohne Nutzung, kein Projekt pausiert | Echte Abfrage über die Supabase-REST-Schnittstelle, die eine Tabelle liest („user database activity“) | Supabase-Dashboard (Status beider Projekte) + 14 grüne Einträge je Projekt im Protokoll. Erst nach 14 Tagen echtem Betrieb, bis dahin NOT VERIFIED |
| AC-4 | Nach 14 Tagen ohne Anmeldung keine Fehlversuche älter als 24 h | Folgt aus AC-2: Das Projekt pausiert nicht, also laufen die pg_cron-Jobs aus PROJ-1 weiter | Abfrage im Dev-Projekt nach 14 Tagen; Lauf-Historie von pg_cron (`cron.job_run_details`) |
| AC-3, EC-5 | Ein Projekt hängt oder fällt aus, das andere läuft normal; Wartezeit höchstens 30 s je Abfrage | Getrennte Matrix-Jobs ohne gegenseitigen Abbruch („fail-fast“ aus); Abbruch der Abfrage nach 30 s; Job-Obergrenze 5 Minuten | Unit-Test mit nachgebautem, hängendem `fetch` (Zeitsteuerung im Test); Probelauf mit falscher Dev-URL |
| AC-8 bis AC-11, EC-7 | Mail-Regeln | Reine Funktion **entscheiden** mit gespeichertem Zustand je Projekt | Tabellen-Tests aller Übergänge (siehe Behaviors & Access) |

**Fehlerarten an den Schnittstellen:**

| Art | Behandlung |
| --- | --- |
| Projekt nicht erreichbar oder lehnt ab (erwartet) | Wird **kein** Programmfehler. Die Abfrage liefert „Fehlschlag“ mit einem Grund aus der festen Liste: `Projekt pausiert` (HTTP 540 oder Antworttext enthält „paused“), `Zugang abgelehnt` (HTTP 401/403), `Zugang fehlt` (Projekt ist laut `WACHHALTER_AKTIV` aktiv, aber URL oder Schlüssel fehlen), `keine Antwort` (Netzfehler oder 30 s ohne Antwort), `unerwartete Antwort (HTTP <Status>)` (alles andere). Der Job bleibt grün, mit gelber Warn-Markierung und einem Protokoll-Eintrag. |
| Mailversand scheitert (extern, EC-2) | Protokoll: „Mail nicht zugestellt (HTTP <Status>)“ bzw. „(keine Antwort)“. Der Zustand merkt sich die Warnung dann **nicht** als verschickt, deshalb versucht es der nächste Lauf erneut. Kein Wiederholungsversuch innerhalb desselben Laufs. |
| Zustand im Cache fehlt oder ist ungültig | Anfangszustand verwenden (0 Fehlschläge, keine Warnung offen). Im Protokoll steht „Zustand neu begonnen“. Folge: Eine Warnung kann sich um einen Lauf verschieben. |
| Konfiguration fehlt (Brevo-Schlüssel, Absender, Empfänger) | Job endet **rot**. GitHub benachrichtigt den Betreiber dann selbst über fehlgeschlagene Abläufe (Einstellung unten). |
| Programmfehler (unerwartet) | Job endet rot, mit einer Meldung ohne Schlüssel und Adressen. Gleicher Weg wie oben. Das ist zugleich die einzige Alarmierung, wenn das Skript selbst kaputt ist. |
| Unbefugter Aufruf der Ping-Funktion | Erlaubt, aber folgenlos: Die Funktion liefert nur die Serverzeit, schreibt nichts, löst keinen Lauf, keine Mail und keinen Protokoll-Eintrag aus (siehe Technische Entscheidungen). |

Protokoll und Meldungen enthalten **nie** Schlüssel, Empfängeradresse oder Inhalte von Datenbanktabellen. GitHub maskiert Secrets in Logs zusätzlich.

## Data Model

**In jedem Supabase-Projekt (Dev und Prod), per Migration:**

```
Wachhalter-Puls (Tabelle im nicht veröffentlichten Schema „private")
- ID — kleine Ganzzahl, immer 1, Primärschlüssel; die Tabelle kann genau eine Zeile haben
- Angelegt am — Zeitstempel, wird beim Anlegen gesetzt
Inhalt: genau eine Zeile, angelegt durch die Migration. Keine Nutzerdaten, kein Bezug zu Profilen.
Zugriff: weder „anon" noch „authenticated" haben Rechte auf die Tabelle; Row Level Security ist
         eingeschaltet, ohne Regel (doppelt verschlossen). Nur die Funktion unten liest sie.
Aufbewahrung: dauerhaft (eine feste Zeile).

Funktion „Wachhalter-Ping" (öffentlich aufrufbar über die REST-Schnittstelle, ohne Argumente)
- Liest die eine Zeile des Wachhalter-Pulses und gibt die aktuelle Serverzeit zurück.
- Schreibt nichts, liest keine anderen Tabellen, keine Seiteneffekte.
- Läuft mit den Rechten ihres Eigentümers (damit sie die verschlossene Tabelle lesen darf),
  mit leerem Suchpfad (wie alle Funktionen in diesem Projekt).
- Ausführen darf nur „anon"; „public" und „authenticated" werden die Rechte entzogen.
```

**Zustand je Projekt (Datei im GitHub-Actions-Cache, nicht in der Datenbank):**

```
Zustand
- Version — Ganzzahl, aktuell 1 (unbekannte Version → Anfangszustand)
- Fehlschläge in Folge — Ganzzahl ≥ 0
- Letzter Erfolg — Zeitpunkt (ISO 8601) oder leer
- Letzte Warnung am — Kalenderdatum in Europe/Berlin (JJJJ-MM-TT) oder leer
- Gewarnt — ja/nein: Während der laufenden Störung wurde eine Warn-Mail zugestellt
Anfangszustand: 0 / leer / leer / nein
Ablage: Cache-Schlüssel „wachhalter-zustand-<projekt>-<Lauf-ID>-<Versuch>", gelesen wird der
        jeweils jüngste Eintrag mit dem Präfix „wachhalter-zustand-<projekt>-". GitHub räumt
        Cache-Einträge nach 7 Tagen ohne Zugriff selbst ab; bei täglichem Lauf bleibt der jüngste erhalten.
Keine personenbezogenen Daten.
```

**Protokoll (Zusammenfassung jedes Laufs in GitHub Actions):** eine Tabellenzeile je Projekt und Lauf mit
- Zeitpunkt (Europe/Berlin)
- Projekt (`Prod`/`Dev`)
- Auslösung (`planmäßig` / `von Hand` / `Test-Mail`)
- Ergebnis (`erfolgreich` / `Fehlschlag` / `nicht aktiv`)
- Grund (feste Liste oben, sonst leer)
- Fehlschläge in Folge
- Mail (`keine` / `Warnung zugestellt` / `Entwarnung zugestellt` / `Test-Mail zugestellt` / `Mail nicht zugestellt (…)`)
- Hinweis (z. B. „Zustand neu begonnen“)

Aufbewahrung: 30 Tage (Behaviors & Access → Aufräumen). Sichtbar nur für Mitglieder des privaten Repositorys, also nur für den Betreiber.

`docs/data-model.md` ist um die Entität „Wachhalter-Puls“ ergänzt.

## Behaviors & Access

**Auslöser und Rechte**
- **Planmäßig:** täglich 05:17 UTC, nur auf dem Standard-Zweig `main`. Der Ablauf wird also erst mit dem Merge nach `main` aktiv.
- **Von Hand:** in GitHub über „Run workflow“, Eingabe **Modus** = `Lauf` (Standard) oder `Test-Mail`. Starten kann nur, wer Schreibrechte im privaten Repository hat, also nur der Betreiber (AC-17). Andere können den Ablauf weder sehen noch starten.
- **Push und Pull Request** lösen den Ablauf **nicht** aus.

**Job „wachhalten“** (je Projekt `dev` und `prod`, parallel, `fail-fast` aus, Obergrenze 5 Minuten)
- Läuft in der GitHub-Umgebung gleichen Namens. Dadurch sieht der Dev-Job nur die Dev-Secrets und der Prod-Job nur die Prod-Secrets (AC-19).
- Rechte des GitHub-Tokens: nur Lesen der Inhalte. Checkout ohne gespeicherte Zugangsdaten.
- **Parallelität:** Gruppe „wachhalter-<projekt>“, ohne Abbruch laufender Läufe. Zwei Läufe für dasselbe Projekt laufen nacheinander, nie gleichzeitig. Der zweite liest also den Zustand, den der erste gespeichert hat (EC-1). GitHub hält je Gruppe höchstens einen wartenden Lauf. Ein dritter, gleichzeitig ausgelöster Lauf ersetzt den wartenden, der dann als „abgebrochen“ in der Liste steht. Das ist unschädlich.
- **Aktive Projekte:** Steht das Projekt nicht in der Repository-Variable `WACHHALTER_AKTIV` (Komma-Liste, z. B. `dev` oder `dev,prod`), protokolliert der Job „nicht aktiv“. Dann gibt es keine Abfrage, keine Mail und keine Zustandsänderung. Bis zum Go-live steht dort nur `dev`, weil die Ping-Funktion in Prod erst mit `/deploy` existiert. Sonst käme ab Tag 2 täglich eine Warn-Mail für Prod.

**Modus „Lauf“** (planmäßig oder von Hand, beide zählen gleich: AC-13)
1. Zustand laden.
2. Ping-Funktion abfragen: ein Aufruf über die REST-Schnittstelle mit dem öffentlichen Schlüssel des Projekts, Abbruch nach 30 s.
3. **entscheiden:**

| Vorher | Ergebnis | Nachher | Mail |
| --- | --- | --- | --- |
| beliebig, Gewarnt = nein | Erfolg | Fehlschläge 0, Letzter Erfolg = jetzt | keine (AC-8, EC-7) |
| Gewarnt = ja | Erfolg | Fehlschläge 0, Letzter Erfolg = jetzt; Gewarnt = nein **nur wenn die Entwarnung zugestellt wurde** | Entwarnung (AC-11, AC-16) |
| Fehlschläge 0 | Fehlschlag | Fehlschläge 1 | keine (AC-8) |
| Fehlschläge ≥ 1, Letzte Warnung ≠ heute | Fehlschlag | Fehlschläge +1; bei Zustellung: Letzte Warnung = heute, Gewarnt = ja | Warnung (AC-9, AC-10, AC-15) |
| Fehlschläge ≥ 1, Letzte Warnung = heute | Fehlschlag | Fehlschläge +1 | keine (höchstens eine Warnung je Projekt und Tag: AC-10, EC-1) |

4. Mail senden, Protokoll-Zeile schreiben, Zustand speichern. Gespeichert wird auch, wenn der Mailversand scheiterte, damit der Fehlerzähler stimmt.

Eine nicht zugestellte Entwarnung wird beim nächsten erfolgreichen Lauf erneut versucht.

**Modus „Test-Mail“** (AC-14)
- Zustand nur lesen.
- **Keine** Abfrage, **keine** Zustandsänderung.
- Eine Warn-Mail mit Beispielwerten aus dem aktuellen Zustand (Grund „Beispiel“) und `TEST` im Betreff, für jedes aktive Projekt.
- Protokoll-Zeile mit Auslösung „Test-Mail“.

**Mails** (über die Brevo-Transaktions-API, nur Text, Deutsch)
- **Absender:** `WACHHALTER_MAIL_FROM`; ab Go-live eine Adresse der Domain `wohnwerk-mb.de` (AC-12).
- **Empfänger:** `WACHHALTER_EMPFAENGER`.
- **Betreff** beginnt immer mit `[WohnWerk Prod]` bzw. `[WohnWerk Dev]`:
  - Warnung: `… Wachhalter: <n> Fehlschläge in Folge – bitte prüfen`
  - Entwarnung: `… Wachhalter läuft wieder`
  - Test: `… TEST – Wachhalter: <n> Fehlschläge in Folge – bitte prüfen`
- **Text der Warnung** (AC-9):
  - Projekt
  - Fehlschläge in Folge
  - letzter erfolgreicher Lauf (Berliner Zeit, oder „unbekannt“)
  - Grund des letzten Fehlschlags
  - Handlungshinweis je Grund:
    - `Projekt pausiert` → „Im Supabase-Dashboard ‚Restore project‘ wählen“
    - `Zugang abgelehnt` / `Zugang fehlt` → „Schlüssel in GitHub → Settings → Environments → <projekt> prüfen“
    - `keine Antwort` / `unerwartete Antwort` → „Status unter status.supabase.com prüfen; bei Fortbestand Supabase-Dashboard öffnen“
  - Link zum Supabase-Projekt (`https://supabase.com/dashboard/project/<projektkennung>`, Kennung aus der URL)
  - Link zum GitHub-Lauf
- **Text der Entwarnung:** Projekt, Zeitpunkt des Erfolgs, Dauer der Störung (seit dem ersten Fehlschlag, soweit bekannt).

**Job „aufräumen“** (nach beiden „wachhalten“-Jobs, auch wenn einer davon rot war)
- Einziger Job mit dem Recht, Läufe zu verwalten (`actions: write`). Kein Checkout und keine Secrets.
- Löscht alle Läufe dieses Ablaufs, die vor mehr als 30 Tagen begonnen haben, samt Zusammenfassung und Logs (AC-6).
- Schlägt das Löschen fehl, endet der Job rot (GitHub-Benachrichtigung). Der nächste Tag holt es nach.
- Zusätzlich steht die Log-Aufbewahrung des Repositorys auf 30 Tage (Einstellung unten). Das ist die zweite Absicherung.

**Zugriff in Supabase** (AC-18)
- Der Wachhalter nutzt nur den **öffentlichen** Schlüssel, also dieselben Rechte wie ein nicht angemeldeter Besucher.
- Dieser Zugang erreicht keine Nutzerdaten: Alle Tabellen mit Nutzerdaten sind für `anon` gesperrt (ADR-001).
- Weder ein Secret-Key noch ein Service-Role-Key und kein Zugriffstoken für das Supabase-Konto liegen in GitHub.

## Dependencies

- Keine npm-Pakete.
- In GitHub Actions: `actions/checkout`, `actions/setup-node` (Node 24), `actions/cache` (Unteraktionen `restore`/`save`). Alle auf die Commit-SHA der aktuellen Version gepinnt, `/build` prüft die SHAs gegen die offiziellen Tags.
- Löschen alter Läufe mit der vorinstallierten GitHub-CLI (`gh`) und dem Token des Laufs.

## Settings the user makes

| Einstellung | Wo | Wann | Wert | Warum | → AC |
| --- | --- | --- | --- | --- | --- |
| Repository privat stellen | GitHub → WohnWerk → Settings → General → Danger Zone → Change visibility | now | Private | Protokoll nur für den Betreiber; keine 60-Tage-Abschaltung geplanter Abläufe; Handauslösung nur mit Schreibrecht | AC-7, AC-1, AC-17 |
| Vercel-Anbindung nach dem Umstellen prüfen | Vercel → Projekt → Settings → Git | now | Repository weiterhin verbunden, Deploy von `test` funktioniert | Private Repos sind mit Vercel Hobby (persönliches Konto) möglich; einmal kontrollieren | — |
| Umgebungen `dev` und `prod` anlegen | GitHub → Settings → Environments → New environment | now | Namen genau `dev` und `prod`; **keine** Schutzregeln (keine Pflicht-Prüfer, keine Wartezeit, keine Zweig-Beschränkung außer optional `main`) | Getrennte Zugänge je Projekt; Schutzregeln würden den planmäßigen Lauf anhalten | AC-19 |
| Dev-Zugang eintragen | GitHub → Settings → Environments → `dev` → Environment secrets | now | `SUPABASE_URL` = URL des Dev-Projekts, `SUPABASE_PUBLISHABLE_KEY` = öffentlicher Schlüssel des Dev-Projekts (Supabase → Project Settings → API Keys) | Abfrage des Dev-Projekts | AC-1, AC-18 |
| Prod-Zugang eintragen | GitHub → Settings → Environments → `prod` → Environment secrets | go-live | dieselben Namen mit den Werten des Prod-Projekts | Erst sinnvoll, wenn die Migration in Prod läuft (`/deploy`) | AC-1, AC-19 |
| Eigener Brevo-Schlüssel für den Wachhalter | Brevo → SMTP & API → API Keys → „Generate a new API key“, Name `wohnwerk-wachhalter`; Wert in GitHub → Settings → Secrets and variables → Actions → Repository secrets als `WACHHALTER_BREVO_API_KEY` | now | neuer Schlüssel (nicht der der App) | Bei Bedarf einzeln widerrufbar; App und Wachhalter bleiben getrennt | AC-9 |
| Absender und Empfänger | GitHub → Repository secrets | now | `WACHHALTER_MAIL_FROM` = bei Brevo verifizierter Absender (wie `MAIL_FROM_ADDRESS` der App), `WACHHALTER_EMPFAENGER` = deine Betreiber-Adresse | Mailversand; Adresse gehört nicht ins Repository | AC-9, AC-12 |
| Brevo-IP-Sperre prüfen | Brevo → Security → Authorised IPs | now | ausgeschaltet (oder GitHub-Adressbereiche erlaubt) | GitHub-Runner haben wechselnde IP-Adressen; sonst wird jede Mail abgelehnt | AC-9 |
| Aktive Projekte festlegen | GitHub → Settings → Secrets and variables → Actions → Variables → `WACHHALTER_AKTIV` | now: `dev` · go-live: `dev,prod` | Komma-Liste | Prod erst wach halten, wenn dort die Ping-Funktion existiert | AC-1 |
| Log-Aufbewahrung | GitHub → Settings → Actions → General → Artifact and log retention | now | 30 Tage | Zweite Absicherung zu AC-6 | AC-6 |
| Benachrichtigung bei rotem Ablauf | GitHub → (dein Profil) Settings → Notifications → System → Actions | now | E-Mail, „Only notify for failed workflows“ | Meldet Programmfehler und fehlende Konfiguration, die der Wachhalter selbst nicht melden kann | EC-3 |
| Erster Lauf nach dem Merge | GitHub → Actions → Wachhalter → Run workflow | go-live | einmal „Lauf“, einmal „Test-Mail“ | Nachweis, dass Ablauf und Mail wirklich funktionieren; danach den Pflichtschritt „Wachhalter ist live“ abhaken | AC-13, AC-14 |

## Technical Decisions

| Entscheidung | Begründung | Erwogene Alternative | Nachteil / Abwägung | Datum |
| --- | --- | --- | --- | --- |
| **GitHub Actions als Auslöser** (tragend) | Kostenlos; Zeitplan, Handauslösung, Laufprotokoll und getrennte Secrets je Umgebung eingebaut; erreicht Dev und Prod gleichermaßen; unabhängig von Vercel und Supabase | Vercel Cron (nur Prod-Deployment, Protokoll 1 h); externer Cron-Dienst wie cron-job.org (eigene Mails und Regeln aus der Spec nicht abbildbar, zusätzlicher Anbieter); pg_cron (zählt nicht als Aktivität, läuft im pausierten Projekt nicht) | Abhängig von GitHub: Zeitpläne können sich um Minuten bis Stunden verzögern (EC-4, unschädlich). Umstieg auf einen anderen Auslöser: nur der Ablauf ändert sich, Skript und Datenbank bleiben | 2026-11-26 |
| **Repository wird privat** (tragend, Entscheidung des Nutzers) | Nur so bleibt das Protokoll beim Betreiber (AC-7), und GitHub schaltet den Zeitplan nicht nach 60 Tagen ohne Commit ab. Genau das wäre bei Pausen bis 3 Monate passiert | Öffentlich lassen (verletzt AC-7, Zeitplan verstummt); eigenes privates Repo nur für den Wachhalter (Code außerhalb des Projekts und außerhalb von `npm run check`) | Private Repos haben 2.000 Gratis-Minuten pro Monat. Bedarf: ca. 3 Jobs × 1 Minute × 30 Tage ≈ 90 Minuten. Rückgängig jederzeit, dann aber mit den beiden Problemen | 2026-11-26 |
| Ping über eine **eigene Funktion, die eine feste Tabelle liest**, aufgerufen über die REST-Schnittstelle | Supabase zählt „user database activity“. Eine Abfrage über die öffentliche Schnittstelle, die tatsächlich eine Tabelle liest, ist eindeutig echte Aktivität. Die Funktion hat keine Seiteneffekte | Health-Endpunkt von Auth (zählt nicht sicher als Datenbankaktivität); eine bestehende Funktion der App (fachliche Nebenwirkungen) | Eine Migration mehr; zählt Supabase sie wider Erwarten nicht, greift EC-8 (Warnung), und die Abfrage wird verschärft | 2026-11-26 |
| **Öffentlicher Schlüssel** statt Secret-Key | AC-18: Der Zugang darf keine Nutzerdaten erreichen. Der öffentliche Schlüssel hat nur `anon`-Rechte, und alle Nutzertabellen sind für `anon` gesperrt (ADR-001). Ein Secret-Key würde Row Level Security umgehen | Secret-/Service-Role-Key; eigene Datenbankrolle mit Direktverbindung (unklar, ob als Aktivität gezählt; Passwort-Verwaltung) | Die Ping-Funktion ist damit für jeden mit dem (ohnehin öffentlichen) Schlüssel aufrufbar. Das ist unschädlich, weil sie nichts schreibt, nichts preisgibt außer der Serverzeit und keinen Lauf und keine Mail auslöst. Missbrauch würde nur das Projekt wach halten | 2026-11-26 |
| **Kein automatisches Wiederherstellen**, kein Supabase-Kontotoken in GitHub | Product Decision aus der Spec; ein Kontotoken hätte Vollzugriff auf beide Projekte | Wiederherstellen über die Management-API | Der Betreiber muss selbst klicken; dafür hat er laut Supabase bis zu 1 Jahr Zeit | 2026-11-26 |
| Zustand im **Actions-Cache** statt in der Datenbank | Der Fehlerzähler muss auch funktionieren, wenn die Datenbank pausiert oder unerreichbar ist, also genau im Fehlerfall | Zustand in der Supabase-Datenbank (im Fehlerfall unerreichbar); Herleiten aus früheren Läufen über die GitHub-API (komplex, Test-Mails und Handläufe müssten herausgefiltert werden); Datei per Commit (tägliche Commits) | Cache-Einträge verfallen nach 7 Tagen ohne Zugriff. Lief der Ablauf so lange nicht, beginnt der Zustand neu (protokolliert). Eine Warnung kann sich dadurch um einen Lauf verschieben | 2026-11-26 |
| **Parallelitätsgruppe je Projekt** ohne Abbruch | Garantie für EC-1: Läufe desselben Projekts überschneiden sich nie, jeder sieht den Zustand des vorigen; die Regel „Letzte Warnung = heute“ verhindert eine zweite Warnung am selben Tag | Gleichzeitige Läufe zulassen (doppelte Warn-Mails möglich) | Ein dritter, gleichzeitig ausgelöster Lauf ersetzt den wartenden (als „abgebrochen“ sichtbar) | 2026-11-26 |
| **Protokoll = Lauf-Zusammenfassung in GitHub**, Aufräumen per eigenem Job + 30-Tage-Aufbewahrung | Das Protokoll muss gerade dann geschrieben werden können, wenn das Projekt nicht erreichbar ist (Grund „Projekt pausiert“), also außerhalb der Datenbank. Die GitHub-Lauf-Liste allein würde ältere Einträge (ohne Details) weiter zeigen, deshalb werden alte Läufe gelöscht | Protokoll-Tabelle in der Datenbank (im Fehlerfall nicht beschreibbar); nur die Aufbewahrungs-Einstellung (löscht Logs, nicht die Läufe) | Der Aufräum-Job braucht das Recht, Läufe zu löschen. Er hat dafür als einziger `actions: write`, ohne Checkout und ohne Secrets | 2026-11-26 |
| Job bleibt **grün bei nicht erreichbarem Projekt**, rot nur bei Programm- oder Konfigurationsfehler | AC-8: Ein einzelner Aussetzer darf keine Mail auslösen. Ein roter Job würde GitHub sofort eine eigene Mail schicken lassen. Rot bleibt so ein eindeutiges Signal für „der Wachhalter selbst ist kaputt“ (teilweiser Schutz zu EC-3) | Job rot bei jedem Fehlschlag | Fehlschläge sind in der Lauf-Liste nur an der gelben Warn-Markierung erkennbar, nicht an Rot | 2026-11-26 |
| **Projekt-Freischaltung über `WACHHALTER_AKTIV`** | Prod hat die Ping-Funktion erst nach `/deploy`. Ohne Freischaltung käme bis zum Go-live täglich eine Warn-Mail für Prod. Ein aktives Projekt mit fehlenden Secrets gilt dagegen als Fehlschlag („Zugang fehlt“) und wird gemeldet | Fehlende Secrets stillschweigend als „nicht eingerichtet“ behandeln (versehentlich gelöschte Secrets blieben unbemerkt) | Beim Go-live einen Wert mehr umstellen (Settings-Tabelle) | 2026-11-26 |
| **Skript ohne Pakete, direkt mit Node 24 aus TypeScript** | Kein `npm ci` im täglichen Lauf: schneller (wenige Sekunden statt Minuten) und keine Abhängigkeit von der npm-Registry an einem Tag, an dem nur gepingt werden soll. Der Code liegt trotzdem im Projekt und läuft durch `npm run check` | Ausführen mit `tsx` oder nach Kompilierung (zusätzliches Paket bzw. Build-Schritt); reines JavaScript (keine Typprüfung) | `tsconfig.json` bekommt `allowImportingTsExtensions`; die Module dürfen nur Syntax nutzen, die Node selbst entfernen kann | 2026-11-26 |
| **Brevo-API mit eigenem Schlüssel** | Brevo ist schon Mail-Dienst der App (EU-Anbieter, AVV abgelegt); 300 Mails pro Tag frei, der Wachhalter braucht höchstens zwei pro Tag. Ein eigener Schlüssel lässt sich einzeln widerrufen | Mail über GitHub-Benachrichtigungen allein (Regeln der Spec nicht abbildbar); SMTP (mehr Konfiguration) | Bis zur Domain-Verifizierung (Pflichtschritte Stufe 3) kommt die Mail vom einzeln verifizierten Absender, danach von `wohnwerk-mb.de` | 2026-11-26 |
| Zeitplan **05:17 UTC**, ein Lauf pro Tag | Product Decision „täglich“; nicht zur vollen Stunde, weil GitHub dann am stärksten verzögert; früh am Morgen, damit eine Warnung im Laufe des Tages gelesen wird | Zwei Läufe pro Tag (robuster gegen ausgefallene Zeitplan-Läufe, aber Warnung schon nach ca. 12 h Störung) | Fällt ein planmäßiger Lauf bei GitHub aus, fehlt ein Tag. Bei 7 Tagen Puffer ist das unschädlich | 2026-11-26 |
| Datenschutz: keine personenbezogenen Daten von Nutzern | Der Wachhalter liest keine Nutzertabellen; Protokoll und Zustand enthalten keine Personen. Nur die eigene Betreiber-Adresse liegt als Secret in GitHub und geht an Brevo (AVV vorhanden). GitHub verarbeitet keine Nutzerdaten der App; `docs/privacy.md` bleibt unverändert | — | — | 2026-11-26 |

## Open Questions

- [ ] **Prüfbarkeit vor dem Merge:** GitHub startet geplante und von Hand ausgelöste Abläufe nur, wenn die Ablauf-Datei auf `main` liegt. `/qa` prüft deshalb Regeln, Adapter und Einstiegspunkt mit Tests sowie einen lokalen Lauf gegen Dev (Werte setzt der Betreiber in seinem Terminal). Den Ende-zu-Ende-Lauf in GitHub (AC-1, AC-5, AC-13, AC-14) und die 14-Tage-Nachweise (AC-2, AC-4) prüft `/qa` erst nach dem Merge auf `main` beim `/deploy`; bis dahin stehen sie auf NOT VERIFIED. Der Pflichtschritt „Wachhalter ist live“ (Stufe 3) wird beim Go-live nach dem ersten grünen Handlauf abgehakt, nicht vor dem Merge.
- [ ] **Antwort eines pausierten Projekts:** Die Supabase-Doku nennt keinen Status-Code. Der Entwurf erkennt „pausiert“ an HTTP 540 oder am Wort „paused“ in der Antwort. Erkennt er es nicht, meldet er „unerwartete Antwort (HTTP …)“: Die Warnung kommt trotzdem, nur mit allgemeinerem Grund. Bei der ersten echten Pause anpassen.
