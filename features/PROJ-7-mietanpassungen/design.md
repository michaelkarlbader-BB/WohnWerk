# PROJ-7 — Technischer Entwurf: Mietanpassungen

> Der technische Entwurf (das WIE). Zwei Leser: der Product Owner (gibt frei) und `/build` (setzt danach um). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.

## Überblick in einem Absatz

Eine Mietanpassung speichert **nur die Änderung**, nicht die ganze neue Miete: Gültig ab, Grund, optional Indexstand und je betroffenem Mietbestandteil den **neuen Betrag** oder „entfällt“. Fügt sie einen Bestandteil hinzu (Zuschlag, erstmals BK/HK), wird dieser als ganz normaler Mietbestandteil des Vertrags gespeichert, mit dem Vermerk „hinzugefügt durch Anpassung X“. Die Miete an einem beliebigen Tag ergibt sich immer frisch aus *Miete bei Vermietungsbeginn + alle Anpassungen bis zu diesem Tag* – „alt“-Beträge, Status geplant/wirksam und die Miete in allen Listen werden **berechnet, nie gespeichert**. Dazu kommen zwei neue Tabellen (Anpassung, Änderungsposition) und zwei Datenbankfunktionen (Speichern, Löschen). Jede Anpassung wird sofort im Dialogfenster gespeichert; alle Schreibvorgänge an der Miete eines Vertrags – Anpassung speichern, Anpassung löschen, Vertrag speichern – **sperren zuerst die Vertragszeile** und prüfen danach den ganzen Mietverlauf. So können Vertrag und Anpassungen auch bei gleichzeitigem Arbeiten auf zwei Geräten nie auseinanderlaufen. PROJ-6 wird an drei Stellen erweitert: `save_lease` gleicht die Bestandteile ab statt sie neu zu schreiben, das Vertragsdetail bekommt die vierte Registerkarte, und die Listen rechnen mit der Miete am Stichtag.

## Komponenten-Struktur

```
Vertragsdetail (/mietvertraege/<id>, PROJ-6) – Registerkarten
+-- Allgemein · Miete · Anpassungen (neu) · Kaution                               AC-1
|   bei /mietvertraege/neu: „Anpassungen“ ausgegraut, Hinweis
|   „Bitte zuerst den Vertrag speichern.“
|
+-- Miete (PROJ-6, erweitert)
|   +-- „Miete ab <Datum>“ wie bisher (nur Bestandteile ab Vermietungsbeginn)
|   +-- „Aktuelle Miete (ab <Datum>)“ – alle dann geltenden Bestandteile
|   |   + Gesamtmiete (nur wenn mind. eine Anpassung wirksam ist)                 AC-27
|   +-- „Nächste Anpassung ab <Datum>: Gesamtmiete <Betrag>“ (falls geplant)      AC-27
|   +-- Feldfehler am Bestandteil „Wird in Mietanpassungen verwendet (ab …)“      AC-26
|
+-- Anpassungen (neu)
    +-- Leer: grauer Hinweis „Noch keine Mietanpassungen erfasst“                 AC-2
    +-- Knopfzeile: [Neue Anpassung…] [Bearbeiten…] [Löschen]
    |   Bearbeiten/Löschen nur mit Markierung; alle drei gesperrt mit Hinweis
    |   „Bitte zuerst den Vertrag speichern.“, solange das Formular
    |   ungespeichert ist                                                         AC-12
    +-- Tabelle (ab md), neueste zuerst: Gültig ab · Grund · Änderungen ·
    |   Gesamtmiete/Monat danach · Status (geplant / wirksam)                      AC-3, AC-4
    |   letzte Zeile: „Miete bei Vermietungsbeginn“ · <Datum> · Gesamtmiete
    |   heute geltende Zeile hervorgehoben, geplante Zeilen kursiv
    |   Klick = markieren, Doppelklick/Enter = bearbeiten                          AC-11
    +-- Kartenliste (unter md): Gültig ab, Status, Gesamtmiete danach,
    |   Änderungen; Tippen = bearbeiten; letzte Karte „Miete bei Vermietungsbeginn“ AC-5
    |
    +-- Dialogfenster „Mietanpassung“ (neu / bearbeiten)                            AC-6–AC-10
    |   +-- Gültig ab* (Datum)
    |   +-- Grund* (Freitext) + fester Hinweis zu sensiblen Angaben                 AC-33
    |   +-- nur bei Indexmiete (oder wenn die Anpassung schon einen hat):
    |   |   neuer Indexstand + Rechnung bzw. Hinweis „Kein Ausgangswert …“        AC-14–16
    |   +-- je Bestandteil, der am Vortag von Gültig ab gilt:
    |   |   Bezeichnung · bisher <Betrag> · neu [____] · bei BK/HK/Zuschlag
    |   |   Schalter „entfällt“ (nicht bei Kaltmiete)                              AC-6, AC-7
    |   +-- „hinzugefügt“-Zeilen: [Zuschlag hinzufügen] (Bezeichnung, Betrag, ✕);
    |   |   [Betriebskosten hinzufügen] / [Heizkosten hinzufügen] nur, wenn es
    |   |   am Vortag keine solche Position gibt (Betrag + „Pauschale statt
    |   |   Vorauszahlung“)                                                         AC-8
    |   +-- laufend: „Gesamtmiete bisher <Betrag> → neu <Betrag>“                   AC-9
    |   +-- [OK] [Abbrechen]
    |
    +-- Meldungsfenster: Löschen-Rückfrage, Konflikt („Neu laden“/„Abbrechen“),
        Speichern fehlgeschlagen, späterer Bestandteil betroffen          AC-23, AC-30, EC-4, EC-6

Vertragsliste, Wohnungsliste, Registerkarten „Verträge“ (PROJ-6) – unverändert
im Aufbau, rechnen aber mit der Miete am Stichtag                                AC-28, AC-29
Löschen-Rückfrage des Vertrags – neuer Text                                      AC-24
```

**Dialogfenster im Detail:**
- Öffnen mit „Neue Anpassung…“: Gültig ab leer; solange es leer oder ungültig ist, zeigt die Bestandteilliste den Stand **heute** (bzw. bei künftigen Verträgen am Vermietungsbeginn), damit das Fenster nicht leer ist. Sobald ein gültiges Datum eingegeben ist, zeigt es den Stand am **Vortag** dieses Datums – berechnet ohne die gerade bearbeitete Anpassung (AC-6).
- Eingaben hängen an der **ID des Bestandteils**. Ändert der Nutzer Gültig ab so, dass ein Bestandteil am neuen Vortag nicht mehr besteht, verschwindet seine Zeile samt Eingabe; „bisher“ der übrigen wird neu angezeigt.
- Ein „neu“-Feld gleich dem bisherigen Betrag gilt nicht als Änderung und wird nicht mitgeschickt (AC-18). „entfällt“ sperrt das „neu“-Feld der Zeile.
- Index-Rechenhilfe (AC-15): beim Verlassen des Indexfelds, wenn ein Basis-Indexstand existiert, wird „neu“ der Kaltmiete mit dem Vorschlag belegt (überschreibbar) und darunter die Rechnung angezeigt („650,00 € × 123,4 ÷ 117,6 = 682,06 €“). Ein späteres Ändern von Gültig ab überschreibt einen schon eingetragenen Kaltmieten-Betrag **nicht**.
- Am Handy (unter `md`) füllt das Dialogfenster den Bildschirm, jede Zeile ≥ 44 px.
- „OK“ und „Löschen“ sind während der Anfrage gesperrt (EC-1).

**Nach dem Speichern oder Löschen** lädt die Seite die Serverdaten neu (Vertrag samt Anpassungen); das Vertragsformular ist dabei unverändert, weil es nicht ungespeichert sein kann (AC-12). Die Statusleiste meldet „Mietanpassung gespeichert.“ bzw. „Mietanpassung gelöscht.“ über die Rahmen-Schnittstelle.

**Hervorgehobene Zeile (AC-4):** die Zeile, deren Miete heute gilt – die neueste wirksame Anpassung, sonst „Miete bei Vermietungsbeginn“. Nur wenn heute im Vermietungszeitraum liegt; bei künftigen und beendeten Verträgen ist keine Zeile hervorgehoben.

## Code-Struktur

Alles bleibt im Feature-Ordner `src/features/mietvertraege/` – als eigene Module mit dem Präfix `mietanpassung.`. **Kein** eigener Feature-Ordner: Die Vertragslisten brauchen die Miete am Stichtag (aus den Anpassungs-Regeln), und die Anpassungen brauchen Laufzeit und Bestandteile des Vertrags – zwei Ordner würden sich gegenseitig importieren (Kreis, von der Strukturprüfung verboten).

**Abhängigkeitsrichtung innerhalb des Ordners:** `mietanpassung.rules` darf `mietvertrag.rules` nur **typbezogen** importieren (Bestandteil, Laufzeit); `mietvertrag.rules` importiert `mietanpassung.rules` zur Laufzeit (Miete am Stichtag). Die Laufzeitfunktionen, die beide brauchen (`vermietungsbeginn`, `vermietungsende`), bleiben in `mietvertrag.rules`; `mietanpassung.rules` bekommt Vermietungsbeginn/-ende als fertige Eingabe. So gibt es keinen Laufzeit-Kreis.

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten / genutzte Module |
| --- | --- | --- |
| `src/features/mietvertraege/mietanpassung.rules.ts` (neu) | Reine Regeln, Stichtag als Eingabe: **Miete an einem Tag** (Bestandteile ab Beginn + Anpassungen mit Gültig ab ≤ Tag, in Datumsfolge: hinzufügen, Betrag setzen, entfallen lassen) → geltende Bestandteile mit Betrag; **Stand am Vortag** ohne eine bestimmte Anpassung (für das Dialogfenster); **Mietverlauf** → Zeilen neueste zuerst mit Änderungstext, Gesamtmiete danach, Status, Hervorhebung, plus Startzeile; **Änderungstext** („Kaltmiete 650,00 → 680,00 €; Stellplatz neu 50,00 €; Garten entfällt; Index 123,4“); **Status** geplant/wirksam; **Basis-Indexstand** und **Index-Vorschlag** in ganzen Zahlen mit kaufmännischer Rundung auf den Cent + Rechnungstext; **Stichtag für Listen** (aktiv → heute, künftig → Vermietungsbeginn, beendet → Vermietungsende); „Aktuelle Miete (ab …)“ und „Nächste Anpassung ab …“ (AC-27); Prüfung Gültig ab im Vermietungszeitraum mit Meldungstext (AC-19); Meldungstexte (AC-16, AC-20, AC-23, AC-25, AC-26, AC-30, EC-4) | `src/lib/betrag-datum.rules.ts`; typbezogen `mietvertrag.rules` |
| `src/features/mietvertraege/mietanpassung.schema.ts` (neu) | Eingaberegeln des Dialogfensters für Formular **und** Server: Gültig ab (gültiges Datum), Grund (getrimmt 1–200), Indexstand (> 0, ≤ 9.999,9, höchstens 1 Nachkommastelle → Zehntel), Änderungen (Bestandteil-ID als UUID, neuer Betrag nach PROJ-6 AC-19 oder „entfällt“; höchstens 30, keine ID doppelt), hinzugefügte Bestandteile (ID als UUID; Art Zuschlag/Betriebskosten/Heizkosten; Zuschlag mit Bezeichnung 1–50; Betrag ≥ 0, ≤ 99.999,99 €; Pauschale nur BK/HK; höchstens 20; je Art BK/HK höchstens einer), mindestens eine Änderung oder ein hinzugefügter Bestandteil (AC-18), Version und IDs | Zod, `src/lib/betrag-datum.rules.ts` |
| `src/features/mietvertraege/mietanpassung.data.ts` (neu) | Serverseitig (`server-only`), feste Ergebnis-Codes: **speichern** (ruft `save_rent_adjustment`), **löschen** (ruft `delete_rent_adjustment`). Lesen läuft **nicht** hier, sondern eingebettet in die bestehenden Abfragen von `mietvertrag.data.ts` | `src/lib/supabase/server.ts`, `server-only`, `src/lib/fehler-code.ts`; `mietvertrag.data.ts` (nur `istUuid`) |
| `src/features/mietvertraege/mietanpassung.actions.ts` (neu) | Server Actions `mietanpassungSpeichern`, `mietanpassungLoeschen`: Zugang prüfen (`zugangPruefen`), Eingabe mit dem Schema prüfen, Daten-Modul aufrufen, Ergebnis-Code zurückgeben. Protokoll nur Code, Bereich `mietanpassung`, Datensatz-ID (AC-34) | schema, data, `src/features/konto/zugang.ts`, `src/lib/fehler-code.ts` |
| `src/features/mietvertraege/components/register-anpassungen.tsx` (neu) | Inhalt der Registerkarte: Leerzustand, Knopfzeile, Tabelle/Kartenliste, Markierung, Sperre bei ungespeichertem Formular, Löschen-Rückfrage, Meldungsfenster; öffnet das Dialogfenster | shadcn `table`, `button`; `src/components/formular/rueckfrage`; rules, actions, Rahmen-Schnittstelle (Bestätigung, Laden) |
| `src/features/mietvertraege/components/anpassung-dialog.tsx` (neu) | Dialogfenster (react-hook-form + Schema, `method="post"`): Felder, Bestandteilzeilen mit „bisher/neu/entfällt“, hinzufügen, Index-Rechenhilfe, laufende Gesamtmiete, Konflikt-Meldung | shadcn `dialog`, `input`, `textarea`, `switch`, `label`, `button`; `src/components/formular/*` (feld-zeile, betrag-feld, rueckfrage); rules, schema, actions |
| `src/features/mietvertraege/mietvertrag.rules.ts` (geändert) | `VertragUebersicht` und `Mietvertrag` tragen zusätzlich die Anpassungen; Bestandteile tragen „hinzugefügt durch“. Listenzeile, aktive Verträge je Wohnung, Vertragszeilen je Wohnung/Mieter rechnen Kaltmiete/Gesamtmiete mit der **Miete am Stichtag** (AC-28); Löschfrage mit neuem Text (AC-24) | + `mietanpassung.rules` |
| `src/features/mietvertraege/mietvertrag.data.ts` (geändert) | Übersicht liest zusätzlich je Bestandteil ID und „hinzugefügt durch“ sowie je Anpassung ID, Gültig ab und Änderungen (Bestandteil-ID, neuer Betrag) – **nie den Grund** (Datensparsamkeit, Listen brauchen ihn nicht). Einzellesen liest alle Bestandteile und alle Anpassungen vollständig (mit Version, Grund, Indexstand). Speichern sendet nur Bestandteile ab Beginn; neue Ergebnis-Codes `anpassung_ausserhalb`, `bestandteil_in_anpassung` | wie bisher |
| `src/features/mietvertraege/mietvertrag.actions.ts` (geändert) | reicht die neuen Codes durch | wie bisher |
| `src/features/mietvertraege/components/mietvertrag-detail.tsx` (geändert) | vierte Registerkarte zwischen Miete und Kaution, bei neuem Vertrag ausgegraut mit Hinweis; gibt „ungespeichert“ an die Registerkarte weiter; Meldung AC-25 (Registerkarte Allgemein), Feldfehler AC-26 (Registerkarte Miete) | + register-anpassungen |
| `src/features/mietvertraege/components/register-miete.tsx` (geändert) | Bestandteile ab Beginn wie bisher (nur ohne „hinzugefügt durch“); darunter „Aktuelle Miete“ und „Nächste Anpassung“ (AC-27); der bisherige Hinweis auf Mietanpassungen entfällt | + rules |
| `src/features/mietvertraege/components/mietvertraege-liste.tsx`, `vertraege-register.tsx` | **keine** Änderung nötig – sie bekommen die Werte fertig aus den Regeln | — |
| `src/app/(angemeldet)/mietvertraege/[id]/page.tsx`, Routen von Wohnungen und Mietern | **keine** Änderung – lesen wie bisher Vertrag bzw. Übersicht, die jetzt die Anpassungen enthalten | — |
| `supabase/migrations/<zeit>_mietanpassungen.sql` (neu) | Tabellen, Prüfregeln, Zugriffsregeln, Änderung an `lease_rent_items`, Funktionen `save_rent_adjustment`, `delete_rent_adjustment`, `private.mietverlauf_pruefen`, neue Fassung von `save_lease` (siehe unten) | — |

Tests liegen neben dem Modul. Die Datenbank-Tests (Zugriffsregeln, Speichern/Löschen, Mietverlauf-Prüfung, Wettläufe, Zusammenspiel mit `save_lease`, Kontolöschung) laufen als Integrationstest `mietanpassung.data.test.ts` gegen das Dev-Projekt mit beiden QA-Konten; ohne die Variablen wird er übersprungen. `mietvertrag.data.test.ts` bekommt die Fälle für den Abgleich der Bestandteile und die zwei neuen Codes.

## Footprint

- **Code und Tests:** neu `src/features/mietvertraege/mietanpassung.{rules,schema,data,actions}.ts` mit Tests, `components/register-anpassungen.tsx`, `components/anpassung-dialog.tsx` mit Tests; geändert `mietvertrag.{rules,data,actions}.ts`, `components/mietvertrag-detail.tsx`, `components/register-miete.tsx` und deren Tests (Listenwerte, Löschfrage, Registerkarten, neue Codes)
- **Migrationen, Tabellen, Zugriffsregeln:** eine Migration `…_mietanpassungen.sql`: Tabellen `rent_adjustments`, `rent_adjustment_changes` mit je vier Eigentümer-Regeln + einschränkender 2FA-Regel (ADR-001, vorhandenes `private.zweite_stufe_erfuellt()`, `private.set_updated_at()`); an `lease_rent_items` neue Spalte „hinzugefügt durch“, neue Eindeutigkeit (ID, Vertrag, Eigentümer), geänderte Eindeutigkeit je Art; Funktionen `public.save_rent_adjustment`, `public.delete_rent_adjustment`, `private.mietverlauf_pruefen`; neue Fassung von `public.save_lease`
- **Umgebungsvariablen (nur Namen):** keine neuen
- **Pakete:** keine neuen
- **Anbindungen:** Vertragsdetail, Vertragsliste und Listen/Registerkarten von Wohnungen und Mietern (PROJ-6, über die gemeinsamen Regeln); Rahmen-Schnittstelle (PROJ-2: Bestätigung, Laden); Zugangsprüfung (PROJ-1); Kontolöschung (PROJ-1) über Mitlöschen; später PROJ-10 (Export/Import), PROJ-15 und die Anlage-V-Übersicht (Miete je Tag)

## Qualität und Fehlerverhalten

| AC/EC | Bedingung und Grenze | Mechanismus | Geplante Prüfung |
| --- | --- | --- | --- |
| AC-20, EC-2 | Nie zwei Anpassungen desselben Vertrags am selben Datum – auch bei fast gleichzeitigem Speichern auf zwei Geräten | **Eindeutigkeit (Vertrag, Gültig ab)** in der Datenbank; die Funktion prüft vorher für die Meldung, im Wettlauf greift die Eindeutigkeit → `datum_belegt` | Integrationstest: zweite Anpassung mit gleichem Datum → `datum_belegt`; direkter Insert mit gleichem Datum wird abgelehnt |
| EC-1 | Doppelklick / wiederholte Anfrage → genau eine Anpassung | ID vom Browser; gibt es sie schon: bei Version 1 werden die Eingaben als Änderung gespeichert (Version 2), sonst `konflikt` (Muster PROJ-3/5/6); Knopf während der Anfrage gesperrt | Integrationstest: zweimal „neu“ mit derselben ID → eine Anpassung |
| AC-30 | Gleiche Anpassung auf zwei Geräten; zweites Speichern überschreibt nichts | Versionsnummer je Anpassung; Funktion sperrt die Zeile, vergleicht, erhöht – sonst `konflikt`; inzwischen gelöschte Anpassung → ebenfalls `konflikt` | Integrationstest: zwei Speichervorgänge mit gleicher Version → zweiter `konflikt`, Daten = erster Stand |
| EC-3, AC-19, AC-25 | Nie eine Anpassung außerhalb des Vermietungszeitraums, auch wenn Vertrag und Anpassung gleichzeitig gespeichert werden | **Alle Schreibvorgänge an der Miete eines Vertrags sperren zuerst die Vertragszeile** (`save_lease`, `save_rent_adjustment`, `delete_rent_adjustment`) und prüfen danach gegen den aktuellen Stand: die Anpassung gegen den Zeitraum (`ausserhalb_zeitraum`), der Vertrag gegen alle Anpassungen (`anpassung_ausserhalb`). Der zweite Vorgang wartet und sieht den Stand des ersten | Integrationstest: Zeitraum verkürzen mit Anpassung im wegfallenden Teil → `anpassung_ausserhalb` + Datum; Anpassung am/vor Beginn bzw. nach Ende → `ausserhalb_zeitraum`; am Vermietungsende → `ok` |
| EC-4, AC-7, AC-8 | Kein Bestandteil wird geändert, der zu diesem Datum nicht besteht; Kaltmiete entfällt nie; je Tag höchstens eine BK- und eine HK-Position | **Mietverlauf-Prüfung** `private.mietverlauf_pruefen` geht nach jedem Schreibvorgang alle Anpassungen des Vertrags in Datumsfolge durch (siehe „Abläufe“). Zusätzlich verweist jede Änderungsposition mit **„Löschen verhindern“** auf ihren Bestandteil – ein von einer späteren Anpassung geänderter Bestandteil kann nicht verschwinden, auch nicht im Wettlauf | Integrationstest: A fügt Stellplatz hinzu, B ändert ihn; A löschen bzw. A nach B verschieben → `bestandteil_spaeter_geaendert` mit B's Datum, alles unverändert; Kaltmiete „entfällt“ → `ungueltig`; BK hinzufügen, wenn BK am Vortag besteht → `ungueltig` |
| AC-26 | Ein von Anpassungen verwendeter Bestandteil ab Beginn kann im Vertrag nicht entfernt werden | `save_lease` **gleicht die Bestandteile ab** (ändern, neu anlegen, entfernte löschen) statt sie zu ersetzen; vor dem Löschen sucht es Verweise → `bestandteil_in_anpassung` mit Bestandteil-ID und frühestem Datum; „Löschen verhindern“ an der Änderungsposition fängt jeden übersehenen Fall | Integrationstest: Zuschlag mit Anpassung entfernen → `bestandteil_in_anpassung`; ohne Anpassung → `ok`; Betrag ab Beginn ändern → `ok`, Anpassungen unverändert (EC-7) |
| AC-18 | Keine leere Anpassung | Schema: mindestens eine Änderung oder ein hinzugefügter Bestandteil; Funktion: mindestens eine Position, die gegenüber dem Vortag wirklich etwas ändert → sonst `keine_aenderung` | Unit-Test Schema; Integrationstest „neu = bisher“ → `keine_aenderung` |
| AC-13, AC-17, EC-7 | Gespeicherte Beträge ändern sich nie von selbst | Gespeichert wird nur der **neue** Betrag; der „alt“-Betrag wird bei jeder Anzeige aus dem Stand am Vortag berechnet. Der Index-Vorschlag wird nur im Dialogfenster gerechnet, gespeichert wird das Ergebnis | Unit-Tests Mietverlauf: frühere Anpassung ändern → „alt“ der späteren neu, „neu“ gleich |
| AC-4, AC-29 | Status und geltende Miete wechseln allein durch das Datum | nichts davon wird gespeichert; Stichtag „heute in Europe/Berlin“ kommt wie in PROJ-6 vom Server | Unit-Tests: Gültig ab heute → wirksam; morgen → geplant |
| AC-28 | Listen zeigen die Miete am Stichtag | Regeln berechnen Kaltmiete/Gesamtmiete jeder Listen- und Registerkartenzeile mit „Miete am Tag“ und dem Stichtag je Status | Unit-Tests je Status (aktiv, künftig, beendet) mit wirksamer und geplanter Anpassung; beendeter Vertrag mit Anpassung am letzten Tag |
| AC-15, Techn. Anforderung | Index-Vorschlag exakt auf den Cent, kein Gleitkomma | Rechnung mit ganzen Zahlen (Cent × Zehntel), nur das Endergebnis kaufmännisch gerundet (halber Cent aufwärts) | Unit-Tests: Beispiel 650,00 × 123,4 ÷ 117,6 = 682,06; Grenzwerte 99.999,99 € und 9.999,9 |
| AC-31 | Fremde Anpassungen weder lesbar noch änderbar | Zugriffsregeln auf beiden neuen Tabellen; Funktionen mit Aufrufer-Rechten; alle Verweise über (ID, Vertrag, Eigentümer) – eine Anpassung an einem fremden Vertrag oder eine Änderung an einem fremden Bestandteil ist in der Datenbank unmöglich | Zwei Testkonten: Lesen, Einfügen, Ändern, Löschen, beide Funktionen mit fremden IDs → leer bzw. `nicht_gefunden` |
| AC-24, AC-32 | Vertrags- und Kontolöschung entfernen alle Anpassungen | Mitlöschen über Vertrag und über die Eigentümer-Spalte. „Löschen verhindern“ an der Änderungsposition prüft erst am Ende der Anweisung – dann sind Änderungen schon mitgelöscht (wie PROJ-6) | Integrationstest Vertragslöschung; **zurückgerollte Probe** im Dev-Projekt: QA-Konto mit Vertrag, Anpassung mit hinzugefügtem und geändertem Bestandteil löschen → alle Tabellen leer für diese Konto-ID |
| AC-35 | Keine alten Stände | Ändern überschreibt die Anpassung; ihre Änderungspositionen werden ersetzt; keine Verlaufstabelle | Integrationstest: nach Ändern existiert nur der neue Stand |
| AC-34 | Protokolle ohne Eingabewerte | Actions protokollieren nur Code, Bereich, Datensatz-ID | Unit-Test der Fehlerabbildung; Code-Review in `/qa` |
| AC-21, AC-22 | Feldregeln auch bei direktem Tabellenzugriff | alle Feldregeln zusätzlich als Prüfregeln in den Tabellen (Lehre aus PROJ-3 BUG-8) | Unit-Tests Schema (Grenzwerte); Integrationstest direkter Insert mit ungültigen Werten |

**Fehlerarten an den Schnittstellen:**

| Art | Verhalten |
| --- | --- |
| Erwartete Ablehnung (Validierung) | Action gibt `ungueltig` + Feldfehler zurück; Fehler unter dem Feld im Dialogfenster, Fokus aufs erste Feld |
| `ausserhalb_zeitraum` (AC-19) | Feldfehler an Gültig ab mit Vermietungsbeginn/-ende **aus der Antwort der Datenbank** (nicht aus dem evtl. veralteten Formular) |
| `datum_belegt` (AC-20, EC-2) | Feldfehler an Gültig ab „Für dieses Datum gibt es schon eine Anpassung – bitte diese bearbeiten.“ |
| `keine_aenderung` (AC-18) | Fehler im Dialogfenster über den Bestandteilen |
| `bestandteil_spaeter_geaendert` (EC-4) | Meldungsfenster „Spätere Anpassungen ändern diesen Bestandteil (ab <Datum>). Bitte diese zuerst ändern oder löschen.“; Dialogfenster bleibt mit Eingaben offen bzw. beim Löschen bleibt alles unverändert |
| `konflikt` (AC-30) | Meldungsfenster mit „Neu laden“ (Serverdaten neu laden; Dialogfenster zeigt den gespeicherten Stand dieser Anpassung bzw. schließt, wenn es sie nicht mehr gibt) und „Abbrechen“ (Eingaben bleiben) |
| `nicht_gefunden` (EC-5, AC-31) | Vertrag weg oder fremd → Nicht-gefunden-Anzeige „Diese Seite gibt es nicht.“ |
| Vertrag speichern: `anpassung_ausserhalb` (AC-25), `bestandteil_in_anpassung` (AC-26) | Meldungsfenster mit dem Text aus AC-25 (Registerkarte Allgemein) bzw. Feldfehler am Bestandteil mit dem Text aus AC-26 (Registerkarte Miete); Eingaben und „ungespeichert“ bleiben |
| Nicht angemeldet / Zugang abgelaufen | Action lehnt ab (fail closed), Oberfläche leitet zur Anmeldung |
| Keine Verbindung (EC-6) | Meldungsfenster „Speichern hat nicht geklappt. Bitte versuche es erneut.“ (beim Löschen „Löschen hat nicht geklappt. …“); Dialogfenster mit Eingaben bleibt offen; Statusleiste zeigt den Verbindungshinweis des Rahmens; kein automatischer Wiederholungsversuch – die Wiederholung durch den Nutzer ist dank ID und Version ungefährlich |
| Unerwarteter Fehler | Fehlergrenze des Rahmens; ein Protokolleintrag ohne Eingabewerte |

## Datenmodell

Alle Beträge: **ganze Cent** (Ganzzahl). Indexstand: **ganze Zehntel** (123,4 → 1234). Daten: Kalenderdatum ohne Uhrzeit. Texte getrimmt. Jede Tabelle hat *Angelegt am* und *Geändert am*.

**Mietanpassung** (`rent_adjustments`, neu)
- ID – UUID, vom Browser beim Öffnen von „Neue Anpassung…“ vergeben
- Eigentümer – Konto-ID, Pflicht; Mitlöschen beim Konto
- Vertrag – Pflicht; Verweis über (Vertrag, Eigentümer) auf `leases`; Mitlöschen mit dem Vertrag
- Version – Ganzzahl ≥ 1, +1 bei jedem Speichern
- Gültig ab – Datum, Pflicht; liegt nach dem Vermietungsbeginn und spätestens am Vermietungsende (geprüft in den Funktionen unter Vertragssperre, weil es eine Regel über zwei Tabellen ist)
- Grund – Text 1–200, Pflicht, getrimmt
- Indexstand – Ganzzahl in Zehnteln, 1 bis 99.999 (0,1 bis 9.999,9), optional; bleibt auch erhalten, wenn der Vertrag keine Indexmiete mehr ist (EC-8)
- Eindeutig: (Vertrag, Gültig ab) – AC-20, EC-2; (ID, Vertrag, Eigentümer) – Ziel der Verweise unten

**Änderungsposition** (`rent_adjustment_changes`, neu) – „Bestandteil X ab dieser Anpassung: neuer Betrag bzw. entfällt“
- Anpassung – Pflicht; Verweis über (Anpassung, Vertrag, Eigentümer); Mitlöschen mit der Anpassung
- Bestandteil – Pflicht; Verweis über (Bestandteil, Vertrag, Eigentümer) auf `lease_rent_items`; **Löschen verhindern** (Prüfung am Ende der Anweisung) – derselbe Vertrag ist damit erzwungen
- Vertrag, Eigentümer – wie die Anpassung (für die Verweise)
- Neuer Monatsbetrag – Cent, 0 bis 9.999.999, **leer = entfällt**
- Eindeutig: jeder Bestandteil höchstens einmal je Anpassung
- Kaltmiete > 0 und „Kaltmiete entfällt nie“ prüft die Mietverlauf-Prüfung (braucht die Art des Bestandteils)

**Mietbestandteil** (`lease_rent_items`, PROJ-6, erweitert)
- neu: **Hinzugefügt durch** – Verweis auf eine Mietanpassung über (Anpassung, Vertrag, Eigentümer), optional; **leer = gilt ab Vermietungsbeginn** (Registerkarte „Miete“), sonst ab dem Gültig-ab dieser Anpassung; Mitlöschen mit der Anpassung
- Betrag eines hinzugefügten Bestandteils = sein Betrag ab dieser Anpassung; Pauschale-Schalter wie bisher (nur BK/HK)
- Kaltmiete kann nicht hinzugefügt werden (Prüfregel: Kaltmiete nur mit leerem „hinzugefügt durch“)
- **Eindeutigkeit geändert:** höchstens eine Kaltmiete, eine BK- und eine HK-Zeile **ab Beginn** je Vertrag; je Anpassung höchstens eine hinzugefügte BK- und HK-Zeile; „höchstens eine BK/HK an jedem Tag“ prüft die Mietverlauf-Prüfung
- neue Eindeutigkeit (ID, Vertrag, Eigentümer) als Ziel der Verweise

**Zugriff (beide neuen Tabellen, ADR-001):** Lesen, Anlegen, Ändern, Löschen nur für Zeilen mit dem eigenen Konto als Eigentümer; bei eingerichteter 2FA nur mit zweiter Stufe. Geschrieben wird von der App nur über die Funktionen; direkter Tabellenzugriff bleibt für den Eigentümer erlaubt (wie in PROJ-6) und ist durch Prüfregeln und Verweise abgesichert – nur die Regeln über mehrere Zeilen (Zeitraum, Mietverlauf) erzwingen allein die Funktionen, umgehbar nur für eigene Daten.

**Aufbewahrung:** bis der Nutzer die Anpassung, den Vertrag oder sein Konto löscht – sofort und endgültig, ohne frühere Versionen (AC-35, `docs/privacy.md`). Kein automatisches Löschen.

**Berechnet, nicht gespeichert (`mietanpassung.rules.ts`):**
- *Miete am Tag T* = Bestandteile ohne „hinzugefügt durch“ mit ihrem Betrag; dann je Anpassung mit Gültig ab ≤ T, aufsteigend: ihre hinzugefügten Bestandteile kommen dazu, jede Änderungsposition setzt den Betrag bzw. lässt den Bestandteil entfallen. Liegt T vor dem Vermietungsbeginn, gilt die Miete bei Vermietungsbeginn.
- *Bisher-Betrag einer Position* = Betrag des Bestandteils in der Miete am Vortag von Gültig ab, ohne die Anpassung selbst.
- *Gesamtmiete danach* = Summe der Miete am Gültig-ab-Tag.
- *Status* = geplant, wenn Gültig ab > heute; sonst wirksam.
- *Basis-Indexstand* = Indexstand der neuesten Anpassung mit Indexstand und Gültig ab vor diesem Gültig ab (ohne sie selbst), sonst Index-Ausgangsstand des Vertrags, sonst keiner.
- *Index-Vorschlag* = bisherige Kaltmiete × neuer Stand ÷ Basis-Stand, ganzzahlig, kaufmännisch auf den Cent.
- *Stichtag für Listen* = aktiv → heute; künftig → Vermietungsbeginn; beendet → Vermietungsende.
- *Aktuelle Miete* = Miete am heutigen Tag, mit dem Datum der neuesten wirksamen Anpassung; *nächste Anpassung* = früheste geplante.

## Abläufe und Zugriff

```
Lesen (Server, keine neuen Abfragen – Erweiterung von PROJ-6)
- Vertrag öffnen: zusätzlich alle Bestandteile mit „hinzugefügt durch“ und alle
  Anpassungen (ID, Version, Gültig ab, Grund, Indexstand, Änderungspositionen)
- Vertragsübersicht (Listen, Registerkarten „Verträge“): zusätzlich je Bestandteil
  ID und „hinzugefügt durch“, je Anpassung ID, Gültig ab und Änderungspositionen –
  nie Grund oder Indexstand
- Miete am Stichtag, Status, Texte: in den Regeln

Anpassung speichern (Server Action → save_rent_adjustment, eine Transaktion)
- Zugang prüfen; Eingabe mit dem Schema prüfen
- Funktion bekommt: „neu“ ja/nein, ID, Vertrag-ID, erwartete Version, Gültig ab,
  Grund, Indexstand, Änderungspositionen (Bestandteil-ID, neuer Betrag oder entfällt),
  hinzugefügte Bestandteile (ID, Art, Bezeichnung, Betrag, Pauschale, Reihenfolge)
 1. Vertragszeile sperren; nicht sichtbar → nicht_gefunden (EC-5, AC-31)
 2. neu und ID unbekannt → anlegen (Version 1); neu und ID vorhanden → bei Version 1
    als Änderung, sonst konflikt (EC-1); bestehend: Zeile sperren, fehlt oder Version
    passt nicht → konflikt (AC-30); eine Anpassung wechselt nie den Vertrag
 3. Gültig ab nicht im Vermietungszeitraum → ausserhalb_zeitraum + Beginn/Ende (AC-19)
 4. anderes Gültig ab desselben Vertrags gleich → datum_belegt (AC-20)
 5. schreiben: Anpassung (Version +1); hinzugefügte Bestandteile abgleichen
    (IDs bleiben, entfernte löschen); Änderungspositionen ersetzen
 6. Mietverlauf-Prüfung (unten); Fehler in dieser Anpassung → ungueltig, Fehler in
    einer späteren → bestandteil_spaeter_geaendert + deren Datum (EC-4)
 7. keine Position ändert etwas gegenüber dem Vortag → keine_aenderung (AC-18)
- Wettlauf: Eindeutigkeit (Vertrag, Gültig ab) → datum_belegt; „Löschen verhindern“
  / fehlender Bestandteil → bestandteil_spaeter_geaendert bzw. konflikt
- Ergebnis: ok + Version | nicht_gefunden | konflikt | ausserhalb_zeitraum |
  datum_belegt | keine_aenderung | bestandteil_spaeter_geaendert | ungueltig
- jede Ablehnung macht alles rückgängig

Anpassung löschen (Server Action → delete_rent_adjustment)
- Vertragszeile sperren; Anpassung löschen (Änderungspositionen und hinzugefügte
  Bestandteile werden mitgelöscht); Mietverlauf-Prüfung
- verweist eine spätere Anpassung auf einen mitgelöschten Bestandteil oder wird der
  Verlauf ungültig (z. B. zwei BK an einem Tag) → bestandteil_spaeter_geaendert + Datum,
  nichts gelöscht (EC-4)
- nicht (mehr) vorhanden → gilt als erledigt (geloescht)

Mietverlauf-Prüfung (private.mietverlauf_pruefen, Aufrufer-Rechte)
- geht alle Anpassungen des Vertrags nach Gültig ab durch und führt die Menge der
  geltenden Bestandteile mit; meldet die erste Anpassung, bei der gilt:
  · eine Änderungsposition betrifft einen Bestandteil, der am Vortag nicht gilt
    (noch nicht hinzugefügt, schon entfallen, oder von ihr selbst hinzugefügt)
  · die Kaltmiete entfällt oder wird auf 0 gesetzt
  · an diesem Tag gelten zwei BK- oder zwei HK-Positionen
- Ergebnis: keine Beanstandung | Anpassungs-ID + Gültig ab

Vertrag speichern (save_lease, neue Fassung – nur Änderungen gegenüber PROJ-6)
- Vertragszeile sperren wie bisher (Reihenfolge der Sperren überall: zuerst Vertrag)
- Bestandteile ab Beginn abgleichen statt ersetzen: mitgeschickte IDs ändern bzw.
  anlegen, fehlende löschen; Bestandteile mit „hinzugefügt durch“ bleiben unberührt
  und dürfen nicht über save_lease geändert werden (sonst ungueltig)
- vor dem Schreiben: eine Anpassung am/vor dem neuen Vermietungsbeginn oder nach
  dem neuen Vermietungsende → anpassung_ausserhalb + früheste solche Gültig ab (AC-25)
- ein zu löschender Bestandteil hat Änderungspositionen →
  bestandteil_in_anpassung + Bestandteil-ID + frühestes Gültig ab (AC-26)
- nach dem Schreiben: Mietverlauf-Prüfung (z. B. BK ab Beginn neu erfasst, obwohl
  eine Anpassung BK hinzufügt) → bestandteil_in_anpassung + Datum
- Anpassungen werden nie umgerechnet (EC-7); Version des Vertrags steigt nur beim
  Speichern des Vertrags, nicht beim Speichern einer Anpassung

Vertrag löschen (unverändert) – Anpassungen, Positionen und hinzugefügte
Bestandteile werden mitgelöscht; neuer Rückfragetext (AC-24)

Abgelehnt immer, wenn: nicht angemeldet, 2FA eingerichtet aber zweite Stufe fehlt,
fremder oder nicht existierender Vertrag bzw. Anpassung.
```

## Abhängigkeiten (Pakete)

- keine neuen (shadcn `dialog`, `table`, `switch`, `input`, `textarea` sind vorhanden)

## Einstellungen, die du selbst machst

- keine. Die Migration läuft beim `/build` ins Dev-Projekt und bei `/deploy` ins Prod-Projekt.

## Technische Entscheidungen

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| **Anpassung speichert nur Änderungen** (neuer Betrag / entfällt je Bestandteil); „alt“ wird berechnet | AC-13 und EC-7 verlangen, dass „alt“ dem aktuellen Vorstand folgt und „neu“ fest bleibt – genau das liefert ein Änderungs-Modell. Eine Momentaufnahme aller Bestandteile je Anpassung würde unveränderte Bestandteile festschreiben und frühere Korrekturen still überschreiben | Vollständige Miete je Anpassung speichern; alt **und** neu speichern | Die Miete an einem Tag muss immer berechnet werden (≤ 30 Anpassungen, vernachlässigbar) | 2026-11-28 |
| **Hinzugefügte Bestandteile sind normale Mietbestandteile** mit „hinzugefügt durch“ | Ein Bestandteil hat so genau eine ID, egal ob ab Beginn oder später hinzugefügt; spätere Anpassungen verweisen einheitlich darauf; PROJ-15 findet alle BK/HK an einer Stelle | Hinzugefügte Bestandteile nur in den Änderungspositionen; Verweise wahlweise auf Bestandteil oder Position | Registerkarte „Miete“ und `save_lease` müssen die hinzugefügten ausblenden bzw. in Ruhe lassen; Eindeutigkeit je Art wird auf „ab Beginn“ beschränkt | 2026-11-28 |
| **`save_lease` gleicht Bestandteile ab** statt sie zu ersetzen | Löschen und neu Schreiben würde an verwiesenen Bestandteilen scheitern bzw. die Verweise der Anpassungen zerstören; das in PROJ-6 vorbereitete Erhalten der IDs reicht dafür nicht | Verweis als „aufschiebbar bis Transaktionsende“; Verweis ohne Datenbankschutz | Ändert eine Funktion von PROJ-6 (noch nicht live); deren Integrationstests belegen das gleiche Verhalten | 2026-11-28 |
| **Eine Sperre je Vertrag**: jeder Schreibvorgang an der Miete sperrt zuerst die Vertragszeile – Garantie für EC-3, AC-19, AC-25, EC-4 | Regeln über mehrere Tabellen (Zeitraum ↔ Anpassung, Mietverlauf) sind nur sicher, wenn zwei Vorgänge am selben Vertrag nacheinander laufen; immer gleiche Sperr-Reihenfolge verhindert Verklemmungen | Prüfung ohne Sperre (Lücke im Wettlauf); Prüfregeln über Auslöser | Zwei gleichzeitige Speichervorgänge desselben Vertrags warten kurz aufeinander (Einzelnutzer, unerheblich) | 2026-11-28 |
| **Eindeutigkeit (Vertrag, Gültig ab)** – Garantie für AC-20, EC-2 | Nur die Datenbank entscheidet zwei gleichzeitige Anlagen sicher | Nur Prüfung in der Funktion | — | 2026-11-28 |
| **„Löschen verhindern“ an der Änderungsposition** (Prüfung am Ende der Anweisung) – Garantie für EC-4, AC-26 | Ein Bestandteil, den eine Anpassung ändert, kann nie verschwinden; Vertrags- und Kontolöschung laufen trotzdem durch, weil die Positionen bis zum Ende der Anweisung mitgelöscht sind (gleiches Muster wie PROJ-6, dort belegt) | Mitlöschen der Positionen (würde Anpassungen still verfälschen) | Muss erneut als zurückgerollte Probe belegt werden | 2026-11-28 |
| **Mietverlauf-Prüfung einmal in der Datenbank** (`private.mietverlauf_pruefen`), aufgerufen von allen drei Schreibfunktionen | Nur unter der Vertragssperre ist die Prüfung im Wettlauf sicher; eine Stelle statt drei | Prüfung in TypeScript vor dem Speichern | Fachlogik in SQL; die Regeln rechnen „Miete am Tag“ für die Anzeige zusätzlich in TypeScript – beide werden mit denselben Szenarien getestet | 2026-11-28 |
| Version und ID vom Browser je Anpassung – Garantie für AC-30, EC-1 | Bewährtes Muster aus PROJ-3/5/6 | Zeitstempel; nur Knopf sperren | — | 2026-11-28 |
| Speichern einer Anpassung erhöht **nicht** die Version des Vertrags | Sonst bekäme ein parallel offenes Vertragsformular grundlos eine Konfliktmeldung; die Sperre der Vertragszeile sichert die Regeln ab | Vertragsversion mit erhöhen | — | 2026-11-28 |
| Inzwischen gelöschte Anpassung beim Bearbeiten → `konflikt` (AC-30-Meldung); „Neu laden“ schließt das Dialogfenster | Die Spec nennt den Fall nicht; „an anderer Stelle geändert“ trifft auch Löschen; kein neuer Meldungstext | Eigene Meldung „gibt es nicht mehr“ | — | 2026-11-28 |
| Löschen einer Anpassung, das zwei BK/HK an einem Tag ergäbe (z. B. A lässt BK entfallen, B fügt BK neu hinzu, A wird gelöscht) → EC-4-Meldung mit B's Datum | Die Spec deckt den Fall nicht ausdrücklich; die EC-4-Meldung beschreibt ihn zutreffend genug | Eigener Meldungstext | Text etwas allgemein | 2026-11-28 |
| Übersicht liest **nie** den Grund | Listen brauchen ihn nicht (Datensparsamkeit, Risiko „Grund“ in `docs/privacy.md`) | Gleiche Felder wie im Detail | — | 2026-11-28 |
| Module im Ordner `mietvertraege` mit Präfix `mietanpassung.`, kein eigener Feature-Ordner | Listen brauchen die Anpassungs-Regeln, Anpassungen brauchen die Vertragsregeln – zwei Ordner ergäben einen Import-Kreis | Eigener Ordner `mietanpassungen`, Werte über die Route reichen | Größerer Feature-Ordner | 2026-11-28 |
| Index-Vorschlag ganzzahlig (Cent × Zehntel), Rundung erst am Ende | Technische Anforderung „kein Gleitkomma“; Anlage V | Dezimalrechnung | — | 2026-11-28 |
| Schutzgrenzen je Anpassung: höchstens 30 Änderungspositionen, 20 hinzugefügte Bestandteile | Begrenzte Eingaben an der Vertrauensgrenze (SEC-02); praxisfern | unbegrenzt | — | 2026-11-28 |
| Indexfeld erscheint bei Indexmiete **oder** wenn die bearbeitete Anpassung schon einen Indexstand hat | EC-8: neue Anpassungen ohne Feld, aber ein vorhandener Stand muss korrigier- und leerbar bleiben | Feld nur bei Indexmiete | — | 2026-11-28 |
| Tabellennamen englisch (`rent_adjustments`, `rent_adjustment_changes`) | Wie `leases`, `lease_rent_items` | Deutsche Namen | — | 2026-11-28 |

**Tragend** ist das **Änderungs-Modell mit gemeinsamer Bestandteil-Identität** (hinzugefügte Bestandteile in `lease_rent_items`, Positionen verweisen mit Löschschutz darauf): PROJ-10 (Export/Import), PROJ-15 und die Anlage-V-Übersicht bauen auf „Miete am Tag“; ein späterer Wechsel bräuchte eine Migration mit Datenübernahme. Unsicher ist wie in PROJ-6 nur die Reihenfolge bei der Kontolöschung – sie wird vor dem Merge mit einer zurückgerollten Probe im Dev-Projekt belegt; schlägt sie fehl, ist die Abhilfe klein (Anpassungen in `delete_own_account` vorab löschen). ADR-001 wird befolgt, nicht geändert.

## Offene Fragen

- keine

## Umsetzungsnotizen (`/build`)

- **Abweichung Löschschutz der Änderungsposition (vom Nutzer freigegeben, 2026-11-29):** Statt „Prüfung am Ende der Anweisung“ prüft der Verweis `rent_adjustment_changes_item_fkey` **am Ende der Transaktion** (aufschiebbar). Grund: Beim Löschen eines Vertrags arbeitet PostgreSQL die Mitlösch-Regeln in der Reihenfolge ihrer Anlage ab – zuerst die Bestandteile (PROJ-6), dann die Anpassungen; der Löschschutz prüfte dazwischen und blockierte die Vertragslöschung (AC-24), gefunden im Integrationstest. Die Garantie bleibt gleich; `save_rent_adjustment` prüft seitdem selbst vorab, dass jede Position einen Bestandteil dieses Vertrags betrifft (→ `konflikt`). Migration `20261129130000_mietanpassung_loeschschutz_aufgeschoben.sql`.
- **Probe der Kontolöschung** (zurückgerollte Transaktion im Dev-Projekt, 2026-11-29, nach beiden Migrationen): Wegwerf-Konto mit Wohnung, Mieter, Vertrag, Anpassung A (Kaltmiete geändert, „Garten“ entfällt, „Stellplatz“ hinzugefügt) und B (ändert den Stellplatz). Vorher 1 Vertrag, 3 Bestandteile, 2 Anpassungen, 3 Positionen; nach `DELETE` auf `auth.users` in `leases`, `lease_rent_items`, `lease_tenants`, `rent_adjustments`, `rent_adjustment_changes`, `apartments`, `tenants` je 0 Zeilen. In derselben Probe: A löschen → `bestandteil_spaeter_geaendert` (B's Datum), gleiches Datum → `datum_belegt`, Garten im Vertrag entfernen → `bestandteil_in_anpassung`, Zeitraum verkürzen → `anpassung_ausserhalb`.
- **Annahmen beim Bau (nicht in der Spec festgelegt):** (1) AC-19 bei unbefristetem Vermietungszeitraum: Meldung nennt nur den Beginn („Gültig ab muss nach dem Vermietungsbeginn (…) liegen.“). (2) AC-18 Fehlertext im Dialogfenster: „Bitte ändere mindestens einen Betrag oder füge einen Bestandteil hinzu.“ (3) Lehnt die Datenbank die Kombination ohne Feldfehler ab (z. B. zweite BK an einem Tag trotz Dialog-Sperre): Meldungsfenster „Die Eingaben passen nicht zum Mietverlauf. Bitte prüfe die Beträge und Bestandteile.“ (4) Hervorhebung der heute geltenden Zeile (AC-4): fett plus Screenreader-Hinweis „(gilt heute)“. (5) Registerkarte „Anpassungen“ bei neuem Vertrag: grau beschriftet, beim Öffnen steht dort „Bitte zuerst den Vertrag speichern.“ (6) Nach dem Speichern eines bestehenden Vertrags lädt das Detail die Serverdaten neu, damit Anpassungen mit den gespeicherten Bestandteilen und dem Zeitraum rechnen. (7) `anpassungen`/`hinzugefuegt` an Vertrag und Übersicht sind im Typ optional (fehlend = keine) – vermeidet Änderungen an Tests anderer Features; der Datenzugriff füllt sie immer.
- **Außerhalb der Task-Dateien angepasst:** `mietvertraege-liste.test.tsx` und `mietvertrag.grenzwerte.test.ts` (neuer Löschfragetext AC-24); `mietanpassung.rules.ts` in Ebene 2 (schlankere Bestandteile für Listen).
