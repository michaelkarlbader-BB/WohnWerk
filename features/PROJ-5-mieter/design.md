# PROJ-5 — Technischer Entwurf: Mieter

> Der technische Entwurf (das WIE). Zwei Leser: der Product Owner (gibt frei) und `/build` (setzt danach um). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.

## Überblick in einem Absatz

Mieter liegen in **einer** neuen Tabelle in Supabase. Sie trägt den Eigentümer und ist per Zugriffsregeln auf ihn beschränkt (ADR-001). `/mieter` zeigt die Liste, `/mieter/<id>` das Detail als ein Formular ohne Registerkarten, `/mieter/neu` dasselbe Formular leer. Gespeichert wird über eine kleine Datenbankfunktion, nach demselben Muster wie bei den Wohnungen. Sie erkennt Änderungen von einem anderen Gerät über eine Versionsnummer, verhindert doppeltes Anlegen über eine vom Browser vergebene ID und prüft auf gleiche Namen im eigenen Bestand. Gleiche Namen sind erlaubt, nach einer Rückfrage wird trotzdem gespeichert. Der Entwurf übernimmt das Muster von PROJ-3 und die Lehren aus dessen QA. Zwei Bausteine aus PROJ-3 (Rückfrage-Fenster, Feldzeile) und die Fehlercode-Funktion für Protokolle werden dafür an eine gemeinsame Stelle verschoben, statt sie zu kopieren.

## Komponenten-Struktur

```
Bereich „Mieter“ (im Programmfenster von PROJ-2)
+-- Liste  (/mieter)
|   +-- Leerzustand „Noch keine Mieter erfasst“ + [Neuer Mieter…]          AC-1
|   +-- Tabelle (ab md): Name · Telefon · E-Mail – Spaltenköpfe sortieren   AC-2, EC-4, EC-6
|   |   Klick = markieren, Doppelklick/Enter = öffnen                       AC-5
|   +-- Kartenliste (unter md): Name, Telefon (Anruf-Link), E-Mail (Mail-Link);
|   |   Tippen auf die übrige Karte = öffnen                                AC-4, AC-5
|   +-- meldet an den Rahmen: Neu, Bearbeiten/Löschen (nur mit Markierung),
|       Aktualisieren, Anzahl „N Mieter“                                    AC-3, AC-19
|
+-- Detail  (/mieter/<id>  bzw.  /mieter/neu)
|   +-- Kopfzeile „Nachname, Vorname“ + [Speichern] [Abbrechen]             AC-9, AC-11
|   +-- Formular (eine Fläche, zwei Gruppen):
|   |   +-- Person   – Anrede (Frau / Herr / keine Angabe), Vorname, Nachname*   AC-10, AC-13
|   |   +-- Kontakt  – Telefon, E-Mail                                     AC-14
|   |   +-- Weitere Anschrift – Straße mit Hausnummer, PLZ, Ort
|   |   |              (Hinweis: „z. B. neue Anschrift nach dem Auszug“)   AC-15
|   |   +-- Notiz    – mit festem Hinweis zu sensiblen Angaben             AC-16, AC-24
|   +-- Dialoge: Löschen-Rückfrage, Dubletten-Rückfrage, Konflikt
|       („inzwischen geändert“), Speichern fehlgeschlagen         AC-8, AC-17, AC-18, EC-3
|   +-- meldet an den Rahmen: Detailtitel, ungespeichert, Löschen, Neu, Aktualisieren
```

**Anrede:** Optionsgruppe mit drei Werten („Frau“, „Herr“, „keine Angabe“), Standard „keine Angabe“, am Handy ohne Aufklappliste bedienbar. Sie wird nur im Formular gezeigt, nicht in Liste oder Kopfzeile.

**Neuer Mieter:** Beim Öffnen von `/mieter/neu` steht der Fokus im Feld Vorname. Nach dem ersten erfolgreichen Speichern ersetzt die Seite die Adresse durch `/mieter/<id>`, ohne neuen Verlaufseintrag (wie bei den Wohnungen).

## Code-Struktur

Feature-Ordner `src/features/mieter/` (fachlicher Name wie `wohnungen`, `konto`).

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten / genutzte Module |
| --- | --- | --- |
| `src/features/mieter/mieter.schema.ts` | Eingaberegeln aller Felder (Abschnitt „Datenmodell“) für Formular **und** Server, jede Meldung auf Deutsch und fachlich passend (Lehre aus PROJ-3 BUG-9/10). Texte trimmen, leer → kein Wert, weitere Anschrift ganz oder gar nicht. Prüft auch die mitgeschickte Version (ganze Zahl 1 bis 2.147.483.647, Lehre aus BUG-13) | Zod, `mieter.rules` |
| `src/features/mieter/mieter.rules.ts` | Reine Regeln: Anzeigename „Nachname, Vorname“ bzw. nur Nachname; Vergleichsschlüssel für gleiche Namen (getrimmt, kleingeschrieben); Sortierung der Liste nach deutscher Schreibweise (Ä bei A, Groß/klein egal), leere Werte bei Telefon/E-Mail ans Ende in beiden Richtungen; Anruf-Ziel aus der Telefonnummer (nur `+` und Ziffern); Statuszeile „N Mieter“; Löschfrage-Text | keine |
| `src/features/mieter/mieter.data.ts` | Serverseitiger Datenzugriff: Liste lesen (nur ID, Vorname, Nachname, Telefon, E-Mail), einen Mieter vollständig lesen (mit Version), speichern (ruft die Datenbankfunktion), löschen. Liefert feste Ergebnis-Codes statt Datenbankfehlern | `src/lib/supabase/server.ts`, `server-only`, `src/lib/fehler-code.ts` |
| `src/features/mieter/mieter.actions.ts` | Server Actions `mieterSpeichern`, `mieterLoeschen`: Zugang prüfen (`zugangPruefen` aus `konto`), Eingabe mit dem Schema prüfen, Daten-Modul aufrufen, Ergebnis-Code zurückgeben. Fehler werden nur mit Code, Bereich und Datensatz-ID protokolliert | schema, rules, data, `src/features/konto/zugang.ts`, `src/lib/fehler-code.ts` |
| `src/features/mieter/components/mieter-liste.tsx` | Liste mit Leerzustand, Sortierung, Markierung, Kartenansicht (Anruf-/Mail-Links nur in der Karte); meldet an den Rahmen | shadcn `table`, `button`; Rahmen-Schnittstelle; rules |
| `src/features/mieter/components/mieter-detail.tsx` | Formular (react-hook-form + Schema, `method="post"`), Kopfzeile, Speichern/Abbrechen, Dialoge (Löschen, Dublette, Konflikt, Fehler); meldet an den Rahmen | shadcn `form`, `input`, `textarea`, `radio-group`, `label`; `src/components/formular/*`; actions, schema, rules |
| `src/app/(angemeldet)/mieter/page.tsx` | **neu** (bisher fing die Auffangroute `/mieter` ab): Zugang prüfen, Liste auf dem Server laden, Liste zeigen | Feature-Module |
| `src/app/(angemeldet)/mieter/[id]/page.tsx` | Zugang prüfen; ID keine gültige UUID oder Mieter nicht gefunden → Nicht-gefunden-Anzeige des Rahmens; sonst Detail. Tab-Titel per `generateMetadata`: „Seite nicht gefunden“ bei fehlender, fremder oder ungültiger ID (Lehre aus BUG-4); Lesen nur einmal je Anfrage (React `cache`) | Feature-Module |
| `src/app/(angemeldet)/mieter/neu/page.tsx` | Zugang prüfen; leeres Detail mit neuer, im Browser vergebener ID | Feature-Module |
| `src/components/rahmen/navigation.rules.ts` | Eintrag „mieter“ auf `gebaut: true` (AC-19). Die Kennzeichnung schaltet laut Verzeichnis jedes Feature selbst frei, das Rahmenverhalten bleibt unverändert | — |
| `src/components/formular/rueckfrage.tsx` | **verschoben** aus `src/features/wohnungen/components/rueckfrage.tsx`: das allgemeine Meldungsfenster/Rückfrage (`Rueckfrage`). `EintragDialog` und `loeschFrage` sind wohnungsbezogen und bleiben in `wohnungen` | shadcn `alert-dialog`, `dialog`, `button` |
| `src/components/formular/feld-zeile.tsx` | **verschoben** aus `src/features/wohnungen/components/formular-feld.tsx`: `FeldZeile` (Beschriftung + Feld + Feldfehler, Zeilenhöhe ≥ 44 px am Handy) und `fehlerAttribute`. Die an das Wohnungsformular gebundenen Felder (`TextFeld`, `ZahlFeld` …) bleiben in `wohnungen`; `feldId` bekommt das Präfix als Eingabe | shadcn `label` |
| `src/lib/fehler-code.ts` | **verschoben** aus `wohnung.data.ts`: `fehlerCode` (Fehler → Datenbank-Code bzw. Fehlername, nie die Meldung) | keine |
| `src/features/wohnungen/**` | nur Importpfade auf die drei verschobenen Bausteine umstellen, **kein Verhaltensunterschied** | — |
| `supabase/migrations/<zeit>_mieter.sql` | Tabelle, Prüfregeln, Zugriffsregeln, Speicherfunktion (siehe unten) | — |

Tests liegen neben dem Modul. Die Datenbank-Tests (Zugriffsregeln, Speicherfunktion, Dublettenprüfung über Kontogrenzen) laufen als Integrationstest `mieter.data.test.ts` gegen das Dev-Projekt mit beiden QA-Konten, wie in PROJ-3. Ohne die Variablen wird der Test übersprungen. Die vorhandenen PROJ-3-Tests müssen nach dem Verschieben unverändert grün sein, nur die Importpfade dürfen sich ändern.

## Footprint

- **Code und Tests:** `src/features/mieter/**`; Routen `src/app/(angemeldet)/mieter/page.tsx`, `mieter/[id]/page.tsx`, `mieter/neu/page.tsx` (alle neu); `src/components/formular/rueckfrage.tsx`, `feld-zeile.tsx` und `src/lib/fehler-code.ts` (aus PROJ-3 verschoben, mit ihren Tests); Importpfade in `src/features/wohnungen/**`; `navigation.rules.ts` (ein Eintrag). Rahmen-Tests, die „Mieter“ bisher als ausgegrauten Bereich erwarten, werden auf „Mietverträge“ als Beispiel umgestellt. Das betrifft die Browser-Tests `tests/rahmen-handy.spec.ts`, `rahmen-menue-status.spec.ts` und `rahmen-navigation.spec.ts` sowie die Unit-Tests unter `src/components/rahmen/*.test.*`, soweit sie `mieter` als nicht gebaut verwenden
- **Migrationen, Tabellen, Zugriffsregeln:** eine Migration `…_mieter.sql`: Tabelle `tenants`; vier Eigentümer-Regeln + einschränkende 2FA-Regel (nutzt vorhandenes `private.zweite_stufe_erfuellt()`); Funktion `public.save_tenant(…)`; Zeitstempel-Trigger nutzt vorhandenes `private.set_updated_at()`
- **Umgebungsvariablen (nur Namen):** keine neuen (Integrationstest nutzt die vorhandenen QA-Variablen)
- **Pakete:** keine neuen
- **Anbindungen:** Rahmen-Schnittstelle (PROJ-2); Zugangsprüfung `zugangPruefen` / `seiteSchuetzen` (PROJ-1); Kontolöschung (PROJ-1) erfasst die neue Tabelle automatisch über das Mitlöschen. PROJ-6 wird später mit „Löschen verhindern“ auf `tenants` verweisen

## Qualität und Fehlerverhalten

| AC/EC | Bedingung und Grenze | Mechanismus | Geplante Prüfung |
| --- | --- | --- | --- |
| AC-18 | Gleicher Mieter auf zwei Geräten; das zweite Speichern darf nichts überschreiben | Versionsnummer je Mieter; die Speicherfunktion ändert nur bei passender Version und erhöht sie dann, sonst Code `konflikt` | Integrationstest: zwei Speichervorgänge mit gleicher Version → zweiter `konflikt`, Daten = erster Stand |
| AC-18 auf `/mieter/neu` | Konflikt nach wiederholtem Anlegen (Lehre aus BUG-11) | „Neu laden“ öffnet `/mieter/<id>` mit dem gespeicherten Stand, statt das leere Neu-Formular neu zu laden | Komponententest |
| EC-1 | Mieter inzwischen gelöscht | Speicherfunktion findet bei bestehendem Mieter keine Zeile → `nicht_gefunden`, legt **nicht** neu an. Oberfläche zeigt die Nicht-gefunden-Anzeige des Rahmens | Integrationstest |
| EC-2 | Doppelklick / wiederholte Anfrage beim Anlegen | ID vom Browser. Gibt es die ID schon für denselben Eigentümer: Bei Version 1 werden die Eingaben der Wiederholung als Änderung gespeichert (Version 2), sonst `konflikt`, wie die Regel aus PROJ-3 BUG-2. Knopf während der Anfrage gesperrt | Integrationstest: zweimal „neu“ mit derselben ID → eine Zeile |
| EC-2 + AC-8 | Wiederholung nach bestätigter Dubletten-Rückfrage | Die Wiederholung trifft die schon gespeicherte Zeile mit unverändertem Namen → keine erneute Rückfrage (Regel EC-5) | Integrationstest |
| AC-8, EC-5 | Rückfrage nur bei neuem Mieter oder geändertem Namen | Speicherfunktion vergleicht den Namensschlüssel (getrimmt, kleingeschrieben, Vorname leer = leer) mit den **anderen** Mietern des Aufrufers. Nur wenn neu oder Schlüssel ≠ gespeicherter Schlüssel und keine Bestätigung mitkommt → Code `name_vorhanden` mit dem gefundenen Anzeigenamen; nichts gespeichert | Integrationstest + Unit-Test Schlüssel |
| AC-21 | Keine Auskunft über fremde Mieter | Die Prüfung läuft mit den Rechten des Aufrufers, die Zugriffsregeln blenden fremde Zeilen aus. Gesucht wird außerdem ausdrücklich nur nach dem eigenen Eigentümer | Integrationstest: Konto B legt den Namen eines Mieters von A an → `ok` ohne Rückfrage |
| AC-20 | Fremder Mieter über Adresse oder direkte Abfrage | Zugriffsregeln auf `tenants`; Speicherfunktion mit Aufrufer-Rechten; keine Eindeutigkeitsregel außer der ID (kein Existenz-Orakel wie in PROJ-3 BUG-7) | Zwei Testkonten: Lesen, Ändern, Löschen, Speicherfunktion mit fremder ID → leer bzw. `nicht_gefunden` |
| AC-22 | Konto löschen entfernt alle Mieter | Eigentümer-Spalte mit Mitlöschen beim Konto (ADR-001) | Am Migrationstext belegt (wie PROJ-3); QA-Konten bleiben erhalten |
| AC-23 | Geleerte Felder sind weg | Leere optionale Felder werden als „kein Wert“ gespeichert; die Speicherfunktion schreibt immer alle Felder | Integrationstest |
| AC-25 | Keine Namen in Adresse und Tab-Titel | Adresse nur mit ID; Tab-Titel aus dem Verzeichnis („WohnWerk – Mieter“); Formulare mit `method="post"`, damit Eingaben vor der Hydration nie in der Adresse landen (Lehre aus BUG-1) | Komponententest + Laufzeit-`<title>` in `/qa` |
| AC-26 | Protokolle ohne Eingabewerte | Actions und Seiten protokollieren nur `fehlerCode`, Bereich, Datensatz-ID | Unit-Test der Fehlerabbildung; Code-Review in `/qa` |
| — | Fachregeln auch bei direktem Tabellenzugriff (Lehre aus BUG-8) | **Alle** Feldregeln (Längen, Zeichen, E-Mail-Grundform, Anschrift ganz oder gar nicht, Anrede-Werte, Version ≥ 1) stehen zusätzlich als Prüfregeln in der Tabelle. Umgehbar bleiben nur Versionsprüfung und Dubletten-Rückfrage, und das nur für eigene Daten | Integrationstest: direkter Insert mit ungültigen Werten wird abgelehnt |

**Fehlerarten an den Schnittstellen:**

| Art | Verhalten |
| --- | --- |
| Erwartete Ablehnung (Validierung) | Action gibt `{ ok: false, code: 'ungueltig', feldFehler }` zurück; Oberfläche zeigt Feldfehler unter dem Feld und setzt den Fokus auf das erste fehlerhafte Feld |
| Gleicher Name (`name_vorhanden`) | Dubletten-Rückfrage mit dem gefundenen Namen; „Speichern“ schickt dieselben Eingaben mit Bestätigung erneut; „Abbrechen“ lässt die Eingaben stehen |
| Konflikt / nicht mehr vorhanden | `konflikt` → Meldungsfenster AC-18; `nicht_gefunden` → Nicht-gefunden-Anzeige mit „Zu den Wohnungen“ (EC-1, Rahmen-Standard) |
| Nicht angemeldet / Zugang abgelaufen | Action lehnt ab (fail closed), Oberfläche leitet auf die Anmeldung; Seiten nutzen `seiteSchuetzen` |
| Keine Verbindung / Dienst nicht erreichbar | Meldungsfenster „Speichern hat nicht geklappt. Bitte versuche es erneut.“; Eingaben und „ungespeichert“ bleiben (EC-3); kein automatischer Wiederholungsversuch, die Wiederholung durch den Nutzer ist dank Version und ID ungefährlich |
| Unerwarteter Fehler beim Laden | wirft weiter zur Fehlergrenze des Rahmens („Hier ist etwas schiefgelaufen.“); ein Protokolleintrag ohne Eingabewerte |

## Datenmodell

Texte werden getrimmt gespeichert; leer = kein Wert. *Angelegt am* und *Geändert am* als Zeitstempel.

**Mieter** (`tenants`)
- ID – UUID, vom Browser beim Öffnen von „Neu“ vergeben
- Eigentümer – Konto-ID, Pflicht; Mitlöschen beim Konto
- Version – Ganzzahl ≥ 1, beginnt bei 1, +1 bei jedem Speichern
- Anrede – eines von: Frau, Herr; kein Wert = „keine Angabe“
- Vorname – Text ≤ 50, optional
- Nachname – Text 1–50, **Pflicht**
- Telefon – Text ≤ 30, optional, nur Ziffern, Leerzeichen und `+ / - ( )`, mindestens eine Ziffer
- E-Mail – gültige Adresse ≤ 254, optional (gleiche Regel wie die Verwaltungs-E-Mail in PROJ-3)
- Weitere Anschrift – Straße mit Hausnummer (Text 1–100) · PLZ (Text 1–10, nur Buchstaben, Ziffern, Leerzeichen, Bindestrich; **nicht** auf 5 Ziffern beschränkt) · Ort (Text 1–60); entweder alle drei oder keines
- Notiz – Text ≤ 1.000, optional
- Keine Eindeutigkeitsregel auf dem Namen; gleiche Namen sind erlaubt (Rückfrage nur in der Oberfläche über die Speicherfunktion)
- Datenbank-Prüfregeln (zweite Linie hinter dem Schema): alle Feldregeln oben

**Zugriff (ADR-001):** Lesen, Anlegen, Ändern, Löschen nur für Zeilen mit dem eigenen Konto als Eigentümer; bei eingerichteter 2FA nur mit zweiter Stufe.

**Aufbewahrung:** bis der Nutzer den Mieter oder sein Konto löscht (sofort und endgültig). Kein automatisches Löschen, Produktentscheidung vom 2026-11-26. Einzelne Angaben verschwinden beim Leeren sofort (AC-23).

**Berechnet, nicht gespeichert (in `mieter.rules.ts`):** Anzeigename, Namensschlüssel für die Dubletten-Rückfrage, Anruf-Ziel, Sortierreihenfolge, Anzahl-Text.

## Abläufe und Zugriff

```
Liste laden (Server, beim Seitenaufruf und bei „Aktualisieren“)
- nur angemeldet mit voller Stufe (seiteSchuetzen)
- liest eigene Mieter: ID, Vorname, Nachname, Telefon, E-Mail
- Sortieren und Markieren im Browser (≤ ca. 50 Einträge)

Mieter öffnen (Server)
- ID keine gültige UUID oder kein eigener Mieter → „Diese Seite gibt es nicht.“ (AC-20)
- liest alle Felder und die Version

Speichern (Server Action → Datenbankfunktion save_tenant, eine Transaktion)
- Zugang prüfen; Eingabe mit dem Schema prüfen
- Funktion bekommt: „neu“ ja/nein, ID, erwartete Version, alle Felder,
  „gleicher Name bestätigt“ ja/nein
- neu und ID unbekannt: Dubletten-Prüfung → anlegen mit Version 1
- neu und ID schon vorhanden (Wiederholung): bei Version 1 als Änderung behandeln,
  sonst konflikt (EC-2)
- bestehend: nicht vorhanden → nicht_gefunden; Version passt nicht → konflikt;
  sonst Dubletten-Prüfung (nur bei geändertem Namen) → alle Felder schreiben, Version +1
- Dubletten-Prüfung: ohne Bestätigung und anderer eigener Mieter mit gleichem
  Namensschlüssel → name_vorhanden + Anzeigename, nichts gespeichert
- Ergebnis: ok + neue Version | konflikt | nicht_gefunden | name_vorhanden | ungueltig
- läuft mit den Rechten des Aufrufers → Zugriffsregeln gelten auch hier;
  ausführbar nur für angemeldete Nutzer

Löschen (Server Action)
- Zugang prüfen; löscht den eigenen Mieter
- nicht (mehr) vorhanden → gilt als erledigt, Liste wird angezeigt
- PROJ-6 verweist später mit „Löschen verhindern“ auf den Mieter; die Action bildet
  diese Ablehnung dann auf eine Meldung ab (Grundsatz AC-17)

Abgelehnt immer, wenn: nicht angemeldet, 2FA eingerichtet aber zweite Stufe fehlt,
fremder oder nicht existierender Mieter.
```

## Abhängigkeiten (Pakete)

- keine neuen

## Einstellungen, die du selbst machst

- keine. Die Migration läuft beim `/build` ins Dev-Projekt und bei `/deploy` ins Prod-Projekt.

## Technische Entscheidungen

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| Speichern über eine Datenbankfunktion `save_tenant` (Aufrufer-Rechte), wie `save_apartment` | Versionsprüfung, Wiederholungsregel (EC-2) und Dubletten-Prüfung gelingen zusammen in einer Transaktion; gleiches Muster wie PROJ-3, also bekannt und getestet | Bedingtes Ändern/Einfügen direkt aus der Server Action | Etwas Logik in SQL | 2026-11-26 |
| **Versionsnummer** gegen stilles Überschreiben (Garantie für AC-18, EC-1) | Bewährt in PROJ-3, auch bei Handy + Rechner zuverlässig | Zeitstempel vergleichen; letzter gewinnt | Vergessenes Neuladen führt zur Konfliktmeldung (gewollt) | 2026-11-26 |
| ID des neuen Mieters **vom Browser**, Wiederholung bei Version 1 = Änderung (Garantie für EC-2) | Eine wiederholte Anfrage trifft dieselbe ID → genau ein Mieter; spätere Korrekturen gehen nicht verloren (Regel aus PROJ-3 BUG-2) | Nur Knopf sperren | ID ist vor dem Speichern bekannt (reiner Zufallswert) | 2026-11-26 |
| Dubletten-Prüfung **in der Speicherfunktion** mit Bestätigungs-Kennzeichen, keine Eindeutigkeitsregel | Gleiche Namen sind erlaubt (Produktentscheidung); die Prüfung braucht den gespeicherten Namen für EC-5 und läuft mit Aufrufer-Rechten → nur eigene Mieter (AC-21) | Eigene Vorab-Abfrage aus dem Browser; eindeutiger Index | Zwei Runden beim Speichern eines Namensgleichen (Rückfrage, dann erneut senden) | 2026-11-26 |
| Alle Feldregeln zusätzlich als Prüfregeln in der Tabelle | Schließt die Fehlerklasse von PROJ-3 BUG-8 für Feldwerte; direkte Schreibzugriffe bleiben auf eigene Daten beschränkt | Regeln nur im Schema | Regeln stehen zweimal (Schema + Datenbank), beide getestet | 2026-11-26 |
| Weitere Anschrift als drei Spalten in `tenants`, keine eigene Tabelle | Genau eine weitere Anschrift laut Spec; einfacher Export (PROJ-10) | Tabelle „Anschriften“ je Mieter | Für mehrere Anschriften wäre später eine Migration nötig | 2026-11-26 |
| Anrede als feste Werteliste (Frau, Herr) mit „kein Wert“ = keine Angabe | Eindeutig für spätere Anschreiben (PROJ-15); kein Freitext | Freitext-Anrede | Weitere Anreden brauchen eine Migration | 2026-11-26 |
| `Rueckfrage`, `FeldZeile`/`fehlerAttribute` nach `src/components/formular/`, `fehlerCode` nach `src/lib/fehler-code.ts` | Jetzt zwei Nutzer; Features sollen nicht gegenseitig ihre Oberfläche importieren, und Kopien würden auseinanderlaufen. Gemeinsamer Code darf laut Strukturprüfung kein Feature importieren, die Bausteine tun das nicht | Aus `features/wohnungen` importieren; Kopie in `features/mieter` | Berührt Code von PROJ-3 (nur Importpfade, ohne Verhaltensänderung); dessen Tests belegen das | 2026-11-26 |
| Sortieren und Markieren im Browser mit deutscher Sortierung | ≤ ca. 50 Mieter; Ä bei A, Groß/klein egal (EC-6) | Sortieren in der Abfrage | Bei sehr vielen Mietern neu bewerten | 2026-11-26 |
| Anruf-/Mail-Links nur in der Handy-Karte, in der Tabelle reiner Text | Spec AC-4; in der Tabelle würde ein Link das Markieren per Klick stören | Links auch in der Tabelle | Am Rechner wird nicht per Klick gewählt | 2026-11-26 |
| Tabellenname englisch `tenants` | Wie `apartments`, `profiles` | Deutscher Name | — | 2026-11-26 |

Tragend ist die **Tabelle `tenants`**, auf die PROJ-6 (Vertragspartei), PROJ-10 und PROJ-15 aufbauen. Spätere Änderungen brauchen eine Migration. ADR-001 wird befolgt, nicht geändert.

## Offene Fragen

- keine

## Umsetzungsnotizen (`/build`, 2026-11-27)

Abweichungen und Entscheidungen beim Bau – der Entwurf oben gilt unverändert.

- **`feldId` bleibt bei den Wohnungen.** Nach `src/components/formular/feld-zeile.tsx` sind nur `FeldZeile` und `fehlerAttribute` gewandert; `feldId` (Präfix `wohnung-`) braucht nur PROJ-3, das Mieterdetail hat ein eigenes (`mieter-`). Einfacher als ein Präfix-Parameter, gleiche Wirkung.
- **Ein weiterer Nutzer der Feldzeile:** PROJ-4 hatte inzwischen `register-abschreibungsplan.tsx` angelegt; dessen Import wurde in T3 mit umgestellt.
- **`zugang.test.tsx` in T4 angepasst:** Der Test ersetzte `fehlerCode` über das alte Modul; jetzt bringt der Fehler den Code selbst mit (`cause.code`), geprüft wird die echte Funktion.
- **`DatenFehler` und `istUuid`** stehen im Mieter-Datenmodul als eigene kleine Kopie, nicht gemeinsam: Serverseitige Feature-Module importieren sich nicht gegenseitig.
- **Sortierung Telefon** Zeichen für Zeichen („0171…“ vor „089…“), nicht als Zahl; Name und E-Mail wie geplant deutsch mit natürlichen Zahlen.
- **Fokus beim Neuanlegen** über `autoFocus` am Vornamen statt `setFocus` im Effekt (zuverlässiger beim ersten Rendern).
- **„Neu laden“ nach Konflikt auf `/mieter/neu`** setzt das Formular zurück und ersetzt die Adresse durch `/mieter/<id>` (Lehre aus PROJ-3 BUG-11); auf einem bestehenden Mieter wie bei den Wohnungen `router.refresh()`.
- **Löschen bei hängendem Mietvertrag** (Grundsatz AC-17) ist noch nicht gebaut: Es gibt noch keine Verträge. PROJ-6 legt den Verweis mit „Löschen verhindern“ an und bildet die Ablehnung in `mieterLoeschen` auf eine Meldung ab.
- **Browser-Tests:** In `tests/rahmen-navigation.spec.ts` galt `/mieter` als unbekannte Adresse; an ihre Stelle treten `/mieter/gibt-es-nicht` und `/mietvertraege`. Die drei Rahmen-Specs liefen beim Build (51 + 15 Tests, alle grün nach der Umstellung); auf `/mieter` zeigte der Browser dabei die echte, leere Mieterliste.
- **Rotproben** je Testdatei durch Verfälschen des Quellmoduls. Die Datenbankregeln selbst (Zugriffsregeln, Versionsprüfung in `save_tenant`) wurden dafür nicht im Dev-Projekt verfälscht; sie sind über beobachtbares Verhalten mit zwei QA-Konten belegt.
- **Abschlussprüfung:** Lint (0 Fehler, 2 ältere Warnungen in PROJ-1), Typen, Struktur, Build grün; Tests 1.094/1.095 – der eine ist TD-2 (PROJ-4, Zeitgrenze unter Last), einzeln grün.
