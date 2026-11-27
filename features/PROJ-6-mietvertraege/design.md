# PROJ-6 — Technischer Entwurf: Mietverträge

> Der technische Entwurf (das WIE). Zwei Leser: der Product Owner (gibt frei) und `/build` (setzt danach um). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.

## Überblick in einem Absatz

Mietverträge liegen in **drei** neuen Tabellen in Supabase: der Vertrag selbst (mit Laufzeit, Vermietungszeitraum, Vertragsart, Kaution und Notiz), die Mietbestandteile (Kaltmiete, Betriebs- und Heizkosten, Zuschläge) und die Zuordnung der Mieter. Jede Tabelle trägt den Eigentümer und ist per Zugriffsregeln auf ihn beschränkt (ADR-001). `/mietvertraege` zeigt die Liste, `/mietvertraege/<id>` das Detail mit drei Registerkarten, `/mietvertraege/neu` dasselbe Formular leer. Gespeichert wird ein Vertrag **immer als Ganzes** über eine Datenbankfunktion in einer Transaktion – nach dem bewährten Muster von Wohnungen und Mietern (Versionsnummer gegen Überschreiben, ID vom Browser gegen Doppelanlage). Neu sind zwei Garantien der Datenbank: Eine **Überschneidungssperre** lässt je Wohnung keine zwei Verträge mit überlappendem Vermietungszeitraum zu, auch nicht bei gleichzeitigem Speichern; und Wohnung und Mieter mit Vertrag sind über **„Löschen verhindern“** gesperrt – so, dass die Kontolöschung trotzdem alles entfernt. Die Erweiterungen an Wohnungen und Mietern (Spalten, Registerkarte „Verträge“, „Ehemalige anzeigen“) setzt die jeweilige Seite (Route) zusammen: Sie lädt die Vertragsdaten und reicht sie an die Liste bzw. das Detail weiter, ohne dass Wohnungen oder Mieter den Vertragscode importieren.

## Komponenten-Struktur

```
Bereich „Mietverträge“ (im Programmfenster von PROJ-2)
+-- Liste  (/mietvertraege)
|   +-- Leerzustand „Noch keine Mietverträge erfasst“ + [Neuer Mietvertrag…]   AC-1
|   +-- Kopf: Schalter „Beendete anzeigen“ (Standard aus)                       AC-3
|   +-- Tabelle (ab md): Wohnung · Mieter · Mietbeginn · Mietende ·
|   |   Kaltmiete/Monat · Gesamtmiete/Monat · Status – Spaltenköpfe sortieren   AC-2
|   |   beendete Zeilen ausgegraut; Klick = markieren, Doppelklick/Enter = öffnen  AC-6
|   +-- Kartenliste (unter md): Wohnung, Mieter, Gesamtmiete/Monat, Status;
|   |   Tippen = öffnen                                                         AC-5
|   +-- meldet an den Rahmen: Neu, Bearbeiten/Löschen (nur mit Markierung),
|       Aktualisieren, Anzahl „N Mietverträge“ / „1 Mietvertrag“                AC-4, AC-34
|
+-- Detail  (/mietvertraege/<id>  bzw.  /mietvertraege/neu[?wohnung=<id>])
|   +-- Kopfzeile „<Wohnung> – <Mieter>“ + Status + [Speichern] [Abbrechen]    AC-9, AC-17
|   |   (beim Anlegen „Neuer Mietvertrag“, ohne Status)
|   +-- Hinweis „Der Vermietungszeitraum liegt teilweise außerhalb der
|   |   Eigentumszeit der Wohnung.“ (nur wenn zutreffend)                       AC-25
|   +-- Registerkarten
|   |   +-- Allgemein – Wohnung* (Auswahl, verkaufte mit „verkauft“),
|   |   |               Mieter* (Mieterauswahl, + / ✕), Mietbeginn*, Mietende,
|   |   |               von mir vermietet ab, von mir vermietet bis,
|   |   |               Vertragsart (Standard / Staffelmiete / Indexmiete),
|   |   |               bei Indexmiete: Ausgangsmonat (MM.JJJJ), Indexstand,
|   |   |               Notiz mit festem Hinweis                     AC-10–12, AC-39, EC-9, EC-11
|   |   +-- Miete     – Überschrift „Miete ab <Datum>“; Kaltmiete*;
|   |   |               BK-Vorauszahlung + Schalter „Pauschale statt Vorauszahlung“;
|   |   |               HK-Vorauszahlung + Schalter; Zuschläge als Zeilen
|   |   |               (Bezeichnung, Betrag, ✕) + [Zuschlag hinzufügen];
|   |   |               Gesamtmiete/Monat (laufend berechnet); Hinweis auf
|   |   |               Mietanpassungen                                      AC-13, AC-14, EC-10
|   |   +-- Kaution   – vereinbarter Betrag, Art (Optionsgruppe), erhalten am,
|   |                   Kautionskonto (Hinweis), zurückgezahlt am,
|   |                   Rückzahlungsbetrag; Anzeige „Einbehalt“            AC-15, AC-39
|   +-- Dialoge: Löschen-Rückfrage, Überschneidung, Konflikt („inzwischen
|   |   geändert“), Speichern fehlgeschlagen                    AC-24, AC-26, AC-33, EC-3
|   +-- meldet an den Rahmen: Detailtitel, ungespeichert, Löschen, Neu, Aktualisieren
|   +-- statt Formular, wenn keine Wohnung oder kein Mieter existiert:
|       „Lege zuerst eine Wohnung und einen Mieter an.“ + Links zu den Bereichen  EC-7
|
+-- Beitrag zu anderen Bereichen (von der jeweiligen Route eingesetzt)
    +-- Wohnungsliste: Spalten „Mieter“, „Gesamtmiete/Monat“; Karte zeigt Mieter   AC-27
    +-- Wohnungsdetail: Registerkarte „Verträge“ (letzte Karte) – Mieter,
    |   Vermietungszeitraum, Kaltmiete, Status; [Neuer Mietvertrag…]             AC-28
    +-- Mieterliste: Spalte „Wohnung“, Schalter „Ehemalige anzeigen“,
    |   ehemalige ausgegraut mit „ehemalig“                                     AC-30
    +-- Mieterdetail: Registerkarten „Kontaktdaten“ (bisheriges Formular) ·
    |   „Verträge“ – Wohnung, Vermietungszeitraum, Status                       AC-31
    +-- Löschen von Wohnung / Mieter mit Vertrag → Meldungsfenster        AC-29, AC-32
```

**Mieterauswahl (AC-11):** Die gewählten Mieter stehen als Zeilen untereinander („Nachname, Vorname“, Knopf ✕ zum Entfernen) in der Reihenfolge, in der sie hinzugefügt wurden; diese Reihenfolge gilt auch für Kopfzeile und Liste („Müller, Thomas; Müller, Anna“). Darunter öffnet „Mieter hinzufügen…“ eine Auswahlliste mit Suchfeld (shadcn `command` in `popover`) mit allen eigenen Mietern, nach Anzeigename sortiert (deutsch, Groß/klein egal); bereits gewählte fehlen darin. Am Handy ist jede Zeile mindestens 44 px hoch.

**Wohnungsauswahl (EC-11):** Aufklappliste (shadcn `select`) aller eigenen Wohnungen nach Bezeichnung sortiert (deutsch, Zahlen natürlich: „WE 2“ vor „WE 10“); verkaufte stehen mit dem Zusatz „(verkauft)“ darin und bleiben wählbar.

**Zuschläge (AC-13, AC-21):** Inline-Zeilen statt Eintragsdialog – zwei kurze Felder je Zeile. Eine Zeile mit leerer Bezeichnung **und** leerem Betrag wird beim Speichern ignoriert. Betrag ohne Bezeichnung → Fehler an der Bezeichnung (AC-21). Bezeichnung ohne Betrag → Fehler am Betrag „Bitte einen Betrag eingeben.“ (Ergänzung zu AC-21, gleiche Logik).

**Neuer Mietvertrag:** Beim Öffnen von `/mietvertraege/neu` steht der Fokus auf der Wohnungsauswahl, die Registerkarte „Allgemein“ ist offen. `?wohnung=<id>` (aus der Registerkarte „Verträge“ einer Wohnung, AC-28) belegt die Wohnung vor – nur wenn die ID eine eigene Wohnung ist, sonst wird der Parameter stillschweigend ignoriert. Nach dem ersten erfolgreichen Speichern ersetzt die Seite die Adresse durch `/mietvertraege/<id>`, ohne neuen Verlaufseintrag (wie bei Wohnungen und Mietern).

**Validierungsfehler auf anderer Registerkarte:** wie bei den Wohnungen – das Detail wechselt zur ersten Registerkarte mit Fehler, Reiter mit Fehlern tragen ein rotes „!“. „Bearbeiten“ in Werkzeugleiste/Menü springt im Detail auf „Allgemein“ zur Wohnungsauswahl.

**Registerkarte „Verträge“ bei Wohnung und Mieter:** erscheint nur bei gespeicherten Datensätzen (nicht unter `/wohnungen/neu` bzw. `/mieter/neu`). Ein Klick auf eine Zeile öffnet den Vertrag über den geschützten Link des Rahmens (Rückfrage bei ungespeicherten Änderungen). Leer: grauer Hinweis „Noch keine Mietverträge.“ – bei der Wohnung mit Knopf „Neuer Mietvertrag…“.

**Löschschutz in der Oberfläche (AC-29, AC-32):** Die bestehende Löschen-Rückfrage von Wohnung bzw. Mieter bleibt; lehnt der Server ab, erscheint ein Meldungsfenster mit dem Text aus der Spec, und Liste bzw. Detail bleiben unverändert. Die Datenbank entscheidet – es gibt keine zweite Prüfung im Browser, die abweichen könnte.

## Code-Struktur

Feature-Ordner `src/features/mietvertraege/` (fachlicher Name wie `wohnungen`, `mieter`).

**Abhängigkeitsrichtung:** `mietvertraege` darf **reine** Regeln aus `mieter` (`anzeigeName`) und die Zugangsprüfung aus `konto` importieren. `wohnungen` und `mieter` importieren **nie** etwas aus `mietvertraege`. Ihre Erweiterungen bekommen sie von der Route als fertige Daten (Listen) bzw. als fertigen Inhalt einer Registerkarte (Detail). So entstehen keine Kreise und jedes Feature bleibt für sich testbar.

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten / genutzte Module |
| --- | --- | --- |
| `src/features/mietvertraege/mietvertrag.rules.ts` | Reine Regeln mit Stichtag als Eingabe: Vermietungsbeginn/-ende (AC-16), Status künftig/aktiv/beendet, Gesamtmiete in Cent, Einbehalt, Hinweis „außerhalb der Eigentumszeit“ (AC-25), Mieter-Text „A; B“, Kopfzeile, „Miete ab“-Datum, Statuszeile „N Mietverträge“/„1 Mietvertrag“, Löschfrage (mit Zusatz bei beendeten), Überschneidungstext (AC-24); Listensortierung je Spalte und Filter „Beendete anzeigen“; **Zusammenfassungen für andere Bereiche:** je Wohnung Mieter-Text und Gesamtmiete des aktiven Vertrags (AC-27), je Wohnung bzw. je Mieter die Vertragszeilen neueste zuerst (AC-28, AC-31), je Mieter Wohnungs-Text aus aktiven/künftigen Verträgen und „ehemalig“ (AC-30) | `src/lib/betrag-datum.rules.ts`, `src/features/mieter/mieter.rules.ts` (nur `anzeigeName`) |
| `src/features/mietvertraege/mietvertrag.schema.ts` | Eingaberegeln aller Felder (Abschnitt „Datenmodell“) für Formular **und** Server, jede Meldung auf Deutsch und fachlich passend; deutsche Beträge → Cent, Indexstand „117,6“ → Zehntel, Ausgangsmonat „MM.JJJJ“ → Monatserster; Regeln über mehrere Felder (AC-20, AC-22, AC-23, Zuschlagszeilen, Mieter mindestens 1 / höchstens 10 / keiner doppelt, Zuschläge höchstens 20). Bei Vertragsart ≠ Index werden Ausgangsmonat und Indexstand verworfen (EC-9). Prüft die mitgeschickte Version (ganze Zahl 1 bis 2.147.483.647) und IDs als UUID | Zod, `src/lib/betrag-datum.rules.ts`, `mietvertrag.rules` |
| `src/features/mietvertraege/mietvertrag.data.ts` | Serverseitiger Datenzugriff mit festen Ergebnis-Codes statt Datenbankfehlern: **Vertragsübersicht lesen** (alle eigenen Verträge, nur Listenfelder – nie Kautionskonto oder Notiz; genutzt von der Vertragsliste **und** den Routen von Wohnungen/Mietern), einen Vertrag vollständig lesen (mit Version, Mietern, Bestandteilen), **Auswahldaten lesen** (eigene Wohnungen: ID, Bezeichnung, Übergang Nutzen/Lasten, Verkaufsdatum; eigene Mieter: ID, Vorname, Nachname), speichern (ruft `save_lease`), löschen. Eigene kleine `istUuid`/`DatenFehler` (serverseitige Feature-Module importieren sich nicht gegenseitig) | `src/lib/supabase/server.ts`, `server-only`, `src/lib/fehler-code.ts` |
| `src/features/mietvertraege/mietvertrag.actions.ts` | Server Actions `mietvertragSpeichern`, `mietvertragLoeschen`: Zugang prüfen (`zugangPruefen`), Eingabe mit dem Schema prüfen, Daten-Modul aufrufen, Ergebnis-Code zurückgeben. Protokoll nur Code, Bereich, Datensatz-ID (AC-41) | schema, rules, data, `src/features/konto/zugang.ts`, `src/lib/fehler-code.ts` |
| `src/features/mietvertraege/components/mietvertraege-liste.tsx` | Liste mit Leerzustand, Schalter, Sortierung, Markierung, Kartenansicht; meldet an den Rahmen | shadcn `table`, `switch`, `button`, `badge`; Rahmen-Schnittstelle; rules |
| `src/features/mietvertraege/components/mietvertrag-detail.tsx` | Formular (react-hook-form + Schema, `method="post"`), Kopfzeile, Hinweis AC-25, Registerkarten, Speichern/Abbrechen, Dialoge, Leerhinweis EC-7; meldet an den Rahmen | shadcn `tabs`, `form`, `alert-dialog`, `dialog`; `src/components/formular/*`; actions, schema, rules |
| `src/features/mietvertraege/components/register-allgemein.tsx`, `register-miete.tsx`, `register-kaution.tsx` | je Registerkarte ein Baustein | shadcn `input`, `textarea`, `select`, `radio-group`, `switch`, `label`; `src/components/formular/*` |
| `src/features/mietvertraege/components/mieter-auswahl.tsx` | gewählte Mieter mit ✕, „Mieter hinzufügen…“ mit Suchliste (AC-11) | shadcn `command`, `popover`, `button` |
| `src/features/mietvertraege/components/vertraege-register.tsx` | Inhalt der Registerkarte „Verträge“ für Wohnung (Spalten Mieter, Vermietungszeitraum, Kaltmiete, Status; Knopf „Neuer Mietvertrag…“) bzw. Mieter (Wohnung, Vermietungszeitraum, Status); Zeilen als geschützte Links | shadcn `table`, `button`; Rahmen-Schnittstelle (geschützter Link); rules |
| `src/app/(angemeldet)/mietvertraege/page.tsx` | **neu** (bisher fing die Auffangroute ab): Zugang prüfen, Übersicht lesen, Liste zeigen; Stichtag = heute in Europe/Berlin vom Server | Feature-Module |
| `src/app/(angemeldet)/mietvertraege/[id]/page.tsx` | Zugang prüfen; ID keine gültige UUID oder Vertrag nicht gefunden → Nicht-gefunden-Anzeige; sonst Vertrag + Auswahldaten → Detail. Tab-Titel per `generateMetadata` („Seite nicht gefunden“ bei fehlender/fremder/ungültiger ID); Lesen einmal je Anfrage (React `cache`) | Feature-Module |
| `src/app/(angemeldet)/mietvertraege/neu/page.tsx` | Zugang prüfen; Auswahldaten lesen; ohne Wohnung oder ohne Mieter → Hinweis EC-7; sonst leeres Detail mit neuer, im Browser vergebener ID, ggf. vorbelegter Wohnung | Feature-Module |
| `src/app/(angemeldet)/wohnungen/page.tsx`, `wohnungen/[id]/page.tsx` | **geändert:** lesen zusätzlich die Vertragsübersicht; Liste bekommt je Wohnung Mieter-Text und Gesamtmiete; Detail bekommt den fertigen Inhalt der Registerkarte „Verträge“ | `wohnungen`, `mietvertraege` |
| `src/app/(angemeldet)/mieter/page.tsx`, `mieter/[id]/page.tsx` | **geändert:** wie oben – Liste bekommt je Mieter Wohnungs-Text und „ehemalig“; Detail bekommt die Registerkarte „Verträge“ | `mieter`, `mietvertraege` |
| `src/features/wohnungen/wohnung.rules.ts`, `components/wohnungen-liste.tsx` | Listenzeile um zwei optionale, von außen gelieferte Werte (Mieter-Text, Gesamtmiete in Cent) erweitert; beide Spalten sortierbar (leer = ans Ende in beiden Richtungen); Karte zeigt Mieter (AC-27) | wie bisher |
| `src/features/wohnungen/components/wohnung-detail.tsx` | optionale Eigenschaft „Inhalt Registerkarte Verträge“; Reiter „Verträge“ als letzte Karte, nur wenn geliefert (AC-28) | wie bisher |
| `src/features/wohnungen/wohnung.data.ts`, `wohnung.actions.ts`, `components/wohnungen-liste.tsx`, `wohnung-detail.tsx` | Löschen: Datenbank-Ablehnung „Löschen verhindert“ → Code `hat_vertraege` → Meldungsfenster AC-29 | wie bisher |
| `src/features/mieter/mieter.rules.ts`, `components/mieter-liste.tsx` | Listenzeile um Wohnungs-Text und „ehemalig“ erweitert (von außen geliefert); Spalte „Wohnung“ sortierbar; Schalter „Ehemalige anzeigen“ (Standard aus), ehemalige ausgegraut mit „ehemalig“; Statusleiste zählt die angezeigten (AC-30) | wie bisher |
| `src/features/mieter/components/mieter-detail.tsx` | Registerkarten „Kontaktdaten“ (bisheriges Formular, unverändert) · „Verträge“, nur wenn der Inhalt geliefert wird (AC-31) | + shadcn `tabs` |
| `src/features/mieter/mieter.data.ts`, `mieter.actions.ts`, Komponenten | Löschen: „Löschen verhindert“ → Code `hat_vertraege` → Meldungsfenster AC-32 | wie bisher |
| `src/lib/betrag-datum.rules.ts` | **verschoben** aus `wohnung.schema.ts` / `wohnung.rules.ts`: deutsche Dezimalzahlen lesen/schreiben (`dezimalLesen`, `dezimalText`), `euroText`, `datumText`, `gueltigesDatum`, `heuteBerlin`. Rein, darum mit Endung `.rules.ts` (Strukturprüfung) | keine |
| `src/components/formular/betrag-feld.tsx` | **verschoben** aus `src/features/wohnungen/components/betrag-feld.tsx` (Eingabefeld für Beträge in deutscher Schreibweise) – jetzt zwei Nutzer | shadcn `input`, `src/lib/betrag-datum.rules.ts` |
| `src/features/wohnungen/**` | Importpfade auf die verschobenen Bausteine umstellen, **kein Verhaltensunterschied** | — |
| `src/components/rahmen/navigation.rules.ts` | Eintrag „mietvertraege“ auf `gebaut: true` (AC-34); Rahmenverhalten unverändert | — |
| `supabase/migrations/<zeit>_mietvertraege.sql` | Erweiterung `btree_gist`, drei Tabellen, Prüfregeln, Überschneidungssperre, Zugriffsregeln, Eindeutigkeit (ID, Eigentümer) an `tenants`, Speicherfunktion `save_lease` (siehe unten) | — |

Tests liegen neben dem Modul. Die Datenbank-Tests (Zugriffsregeln, Speicherfunktion, Überschneidung, Löschschutz, Kontogrenzen) laufen als Integrationstest `mietvertrag.data.test.ts` gegen das Dev-Projekt mit beiden QA-Konten, wie in PROJ-3/PROJ-5; ohne die Variablen wird er übersprungen. Die vorhandenen Tests von PROJ-3, PROJ-4 und PROJ-5 müssen nach dem Verschieben und den Erweiterungen grün sein; nur Importpfade und die neuen, optionalen Eigenschaften kommen hinzu.

## Footprint

- **Code und Tests:** `src/features/mietvertraege/**`; Routen `src/app/(angemeldet)/mietvertraege/page.tsx`, `mietvertraege/[id]/page.tsx`, `mietvertraege/neu/page.tsx` (alle neu); geändert: `wohnungen/page.tsx`, `wohnungen/[id]/page.tsx`, `mieter/page.tsx`, `mieter/[id]/page.tsx`; in `src/features/wohnungen/**` und `src/features/mieter/**` die Listen-/Detail-Erweiterungen und die Löschablehnung (siehe Code-Struktur); `src/lib/betrag-datum.rules.ts` und `src/components/formular/betrag-feld.tsx` (aus PROJ-3 verschoben, mit ihren Tests); `navigation.rules.ts` (ein Eintrag). Rahmen-Tests, die „Mietverträge“ bisher als ausgegrauten Bereich bzw. `/mietvertraege` als Übergangsseite erwarten, werden auf „Darlehen“ / `/darlehen` umgestellt: Browser-Tests `tests/rahmen-handy.spec.ts`, `rahmen-menue-status.spec.ts`, `rahmen-navigation.spec.ts` und Unit-Tests unter `src/components/rahmen/*.test.*`, soweit sie `mietvertraege` als nicht gebaut verwenden
- **Migrationen, Tabellen, Zugriffsregeln:** eine Migration `…_mietvertraege.sql`: Erweiterung `btree_gist` (Schema `extensions`); Tabellen `leases`, `lease_rent_items`, `lease_tenants`; je Tabelle vier Eigentümer-Regeln + einschränkende 2FA-Regel (nutzt vorhandenes `private.zweite_stufe_erfuellt()`); Überschneidungssperre auf `leases`; neue Eindeutigkeit `tenants (id, owner_id)` (für den Verweis aus `lease_tenants`); Funktion `public.save_lease(…)`; Zeitstempel-Trigger nutzt vorhandenes `private.set_updated_at()`
- **Umgebungsvariablen (nur Namen):** keine neuen (Integrationstest nutzt die vorhandenen QA-Variablen)
- **Pakete:** keine neuen
- **Anbindungen:** Rahmen-Schnittstelle (PROJ-2); Zugangsprüfung `zugangPruefen` / `seiteSchuetzen` (PROJ-1); Kontolöschung (PROJ-1) erfasst die neuen Tabellen über das Mitlöschen; Listen und Details von PROJ-3 und PROJ-5 (über die Routen); später PROJ-7 (Mietanpassungen verweisen auf `lease_rent_items`), PROJ-10 (Export/Import, „Alle meine Daten löschen“), PROJ-15

## Qualität und Fehlerverhalten

| AC/EC | Bedingung und Grenze | Mechanismus | Geplante Prüfung |
| --- | --- | --- | --- |
| AC-24, EC-4, EC-8 | Je Wohnung nie zwei Verträge mit überlappendem Vermietungszeitraum – auch bei zwei fast gleichzeitigen Speichervorgängen; Ende am Vortag und Leerstand erlaubt | **Überschneidungssperre der Datenbank** auf `leases`: gleiche Wohnung und sich überschneidender Zeitraum [Vermietungsbeginn, Vermietungsende] (beide Tage einschließlich, kein Ende = unbegrenzt) werden abgelehnt. `save_lease` sucht vorher den überschneidenden eigenen Vertrag für die Meldung; greift im Wettlauf erst die Sperre, sucht die Funktion danach erneut und liefert dieselbe Meldung | Integrationstest: überlappend → `ueberschneidung` mit Mieter und Beginn; Ende = Vortag → `ok`; offenes Ende gegen späteren Vertrag → `ueberschneidung`; Mietende entfernen bei Folgevertrag → `ueberschneidung` (EC-8); „von mir vermietet ab/bis“ verschiebt den Zeitraum; direkter Insert eines überlappenden Vertrags wird abgelehnt (Sperre greift auch ohne Funktion) |
| AC-33 | Gleicher Vertrag auf zwei Geräten; zweites Speichern überschreibt nichts | Versionsnummer je Vertrag; `save_lease` sperrt die Zeile, vergleicht, erhöht – sonst `konflikt`; Mieter und Bestandteile in derselben Transaktion | Integrationstest: zwei Speichervorgänge mit gleicher Version → zweiter `konflikt`, Daten = erster Stand |
| AC-33 auf `/mietvertraege/neu` | Konflikt nach wiederholtem Anlegen | „Neu laden“ öffnet `/mietvertraege/<id>` mit gespeichertem Stand (Lehre aus PROJ-3 BUG-11) | Komponententest |
| EC-1 | Vertrag inzwischen gelöscht | bestehender Vertrag nicht gefunden → `nicht_gefunden`, **kein** Neuanlegen; Oberfläche zeigt die Nicht-gefunden-Anzeige | Integrationstest |
| EC-2 | Doppelklick / wiederholte Anfrage beim Anlegen | ID vom Browser; gibt es sie schon: bei Version 1 werden die Eingaben der Wiederholung als Änderung gespeichert (Version 2), sonst `konflikt` (Regel aus PROJ-3 BUG-2); Knopf während der Anfrage gesperrt | Integrationstest: zweimal „neu“ mit derselben ID → ein Vertrag |
| EC-5, AC-36 | Gewählte Wohnung / gewählter Mieter weg oder fremd | `save_lease` prüft mit Aufrufer-Rechten, ob Wohnung und jeder Mieter sichtbar sind → `wohnung_fehlt` bzw. `mieter_fehlt` mit den betroffenen Mieter-IDs; fremd und nicht vorhanden sind ununterscheidbar. Zusätzlich verweisen die Tabellen über (ID, Eigentümer) – ein Vertrag des Kontos B an einer Wohnung von A ist in der Datenbank unmöglich | Integrationstest mit beiden QA-Konten: B speichert mit Wohnung bzw. Mieter von A → gleiche Codes wie bei zufälliger ID; direkter Insert mit fremder Wohnungs-/Mieter-ID wird abgelehnt |
| EC-6, AC-29, AC-32 | Löschen von Wohnung/Mieter mit Vertrag – auch fast zeitgleich mit dem Speichern eines Vertrags | Verweise Vertrag → Wohnung und Vertragspartei → Mieter mit **„Löschen verhindern“ (Prüfung am Ende der Anweisung)**. Die Datenbank sperrt beim Speichern die verwiesene Zeile; einer der beiden Vorgänge gewinnt, der andere wird abgelehnt (`hat_vertraege` bzw. `wohnung_fehlt`/`mieter_fehlt`) | Integrationstest: Wohnung bzw. Mieter mit Vertrag löschen → `hat_vertraege`, alles unverändert; Mieter aus Vertrag entfernen → danach löschbar |
| AC-37 | Kontolöschung entfernt alle Verträge, obwohl Wohnung/Mieter gegen Löschen gesperrt sind | Eigentümer-Spalte jeder neuen Tabelle mit Mitlöschen beim Konto (ADR-001). Weil der Löschschutz erst **am Ende** der Löschanweisung prüft, sind die Verträge dann schon mitgelöscht und die Kontolöschung (`delete_own_account`, eine Anweisung) läuft durch | Am Migrationstext belegt **und** einmal im Dev-Projekt als Probe in einer zurückgerollten Transaktion: QA-Konto mit Wohnung, Mieter und Vertrag löschen → alle Tabellen leer für diese Konto-ID → Rücknahme (QA-Konten bleiben) |
| AC-35 | Fremder Vertrag über Adresse oder direkte Abfrage | Zugriffsregeln auf allen drei Tabellen; `save_lease` mit Aufrufer-Rechten; keine Eindeutigkeit außer IDs (kein Existenz-Orakel) | Zwei Testkonten: Lesen, Ändern, Löschen, Einfügen, Speicherfunktion mit fremder ID → leer bzw. `nicht_gefunden` |
| AC-38, EC-9, EC-10 | Geleerte Felder, entfernte Mieter/Zuschläge, verlassene Indexmiete sind weg | `save_lease` schreibt immer alle Felder (leer = kein Wert); Bestandteile werden als vollständige Liste ersetzt, Mieterzuordnungen abgeglichen (entfernte gelöscht); Index-Felder nur bei Vertragsart Index (Schema verwirft, Datenbank-Prüfregel erzwingt); leerer BK-/HK-Betrag = keine Zeile | Integrationstest |
| AC-19–23 | Feldregeln auch bei direktem Tabellenzugriff | **Alle** Feldregeln zusätzlich als Prüfregeln in den Tabellen (Lehre aus PROJ-3 BUG-8). Nur „mindestens ein Mieter“ und „genau eine Kaltmiete“ prüft allein die Speicherfunktion – umgehbar nur für eigene Daten | Unit-Tests Schema (Grenzwerte); Integrationstest: direkter Insert mit ungültigen Werten wird abgelehnt |
| AC-16, EC-12 | Status ändert sich mit dem Datum ohne Speichern | Status wird nie gespeichert, sondern bei jedem Laden aus Vermietungsbeginn/-ende und dem Stichtag „heute in Europe/Berlin“ (vom Server) berechnet | Unit-Tests: Beginn heute → aktiv; Ende heute → aktiv; Ende gestern → beendet; Beginn morgen → künftig; ohne Ende → aktiv |
| AC-39 | Kautionskonto in keiner Liste | Die Übersichtsabfrage wählt Kautionskonto und Notiz gar nicht erst aus; nur das Einzellesen liefert sie | Unit-Test der Abfragefelder; Komponententest Liste/Registerkarten |
| AC-40 | Keine Namen/Beträge in Adresse und Tab-Titel | Adresse nur mit ID (auch `?wohnung=<id>`); Tab-Titel aus dem Verzeichnis; Formulare mit `method="post"` | Komponententest + Laufzeit-`<title>` in `/qa` |
| AC-41 | Protokolle ohne Eingabewerte | Actions und Seiten protokollieren nur `fehlerCode`, Bereich, Datensatz-ID | Unit-Test der Fehlerabbildung; Code-Review in `/qa` |
| — | Beträge auf den Cent genau | ganze Cent als Ganzzahl in Datenbank und Code; Summen (Gesamtmiete, Einbehalt) nur mit Ganzzahlen | Unit-Tests mit Grenzwerten (99.999,99 € je Position, 20 Zuschläge) |

**Fehlerarten an den Schnittstellen:**

| Art | Verhalten |
| --- | --- |
| Erwartete Ablehnung (Validierung) | Action gibt `{ ok: false, code: 'ungueltig', feldFehler }` zurück; Feldfehler unter dem Feld, Wechsel zur ersten Registerkarte mit Fehler, Fokus aufs Feld |
| Überschneidung (`ueberschneidung`) | Meldungsfenster mit dem Text aus AC-24 (Mieter und Vermietungsbeginn des anderen Vertrags); Registerkarte „Allgemein“; Eingaben bleiben |
| Wohnung / Mieter fehlt (`wohnung_fehlt`, `mieter_fehlt`) | Feldfehler „Diese Wohnung gibt es nicht mehr.“ an der Wohnungsauswahl bzw. „Diesen Mieter gibt es nicht mehr.“ an der betroffenen Mieterzeile (EC-5) |
| Konflikt / nicht mehr vorhanden | `konflikt` → Meldungsfenster AC-33 („Neu laden“ / „Abbrechen“); `nicht_gefunden` → Nicht-gefunden-Anzeige (EC-1) |
| Löschen verhindert (`hat_vertraege`, bei Wohnung/Mieter) | Meldungsfenster mit dem Text aus AC-29 bzw. AC-32; nichts geändert |
| Nicht angemeldet / Zugang abgelaufen | Action lehnt ab (fail closed), Oberfläche leitet auf die Anmeldung; Seiten nutzen `seiteSchuetzen` |
| Keine Verbindung / Dienst nicht erreichbar | Meldungsfenster „Speichern hat nicht geklappt. Bitte versuche es erneut.“; Eingaben und „ungespeichert“ bleiben (EC-3); kein automatischer Wiederholungsversuch – die Wiederholung durch den Nutzer ist dank Version und ID ungefährlich |
| Unerwarteter Fehler beim Laden | wirft weiter zur Fehlergrenze des Rahmens („Hier ist etwas schiefgelaufen.“); ein Protokolleintrag ohne Eingabewerte |

## Datenmodell

Alle Beträge: **ganze Cent** (Ganzzahl). Alle Daten: Kalenderdatum ohne Uhrzeit. Texte werden getrimmt gespeichert; leer = kein Wert. Jede Tabelle hat zusätzlich *Angelegt am* und *Geändert am* (Zeitstempel).

**Mietvertrag** (`leases`)
- ID – UUID, vom Browser beim Öffnen von „Neu“ vergeben
- Eigentümer – Konto-ID, Pflicht; Mitlöschen beim Konto
- Version – Ganzzahl ≥ 1, beginnt bei 1, +1 bei jedem Speichern
- Wohnung – Pflicht; Verweis über (Wohnung, Eigentümer) auf `apartments`; **Löschen verhindern** (Prüfung am Ende der Anweisung)
- Mietbeginn – Datum, **Pflicht**
- Mietende – Datum, optional (leer = unbefristet), nicht vor Mietbeginn
- Von mir vermietet ab – Datum, optional; nicht vor Mietbeginn, nicht nach Mietende
- Von mir vermietet bis – Datum, optional; nicht nach Mietende, nicht vor „von mir vermietet ab“ bzw. Mietbeginn
- Vertragsart – eines von: Standard, Staffelmiete, Indexmiete; Pflicht, Standard „Standard“
- Index-Ausgangsmonat – Datum, immer der Monatserste; nur bei Indexmiete; nur zusammen mit dem Indexstand
- Index-Ausgangsstand – Ganzzahl in Zehnteln (117,6 → 1176), > 0 und ≤ 99.999 (9.999,9); nur bei Indexmiete; nur zusammen mit dem Ausgangsmonat
- Kaution vereinbart – Cent, ≥ 0 und ≤ 99.999.999 (999.999,99 €), optional
- Kautionsart – eines von: Barkaution/Überweisung, Kautionskonto/Sparbuch, Bürgschaft; optional
- Kaution erhalten am – Datum, optional
- Kautionskonto – Text ≤ 200, optional
- Kaution zurückgezahlt am – Datum, optional, nicht vor „erhalten am“; nur zusammen mit dem Rückzahlungsbetrag
- Kaution Rückzahlungsbetrag – Cent, ≥ 0 und ≤ 99.999.999; nur zusammen mit dem Datum (darf über dem vereinbarten Betrag liegen, z. B. mit Zinsen)
- Notiz – Text ≤ 1.000, optional
- Datenbank-Prüfregeln: alle Feldregeln oben, Datumsreihenfolgen, Index- und Rückzahlungs-Paare, Index-Felder nur bei Indexmiete
- **Überschneidungssperre:** je Wohnung dürfen sich die Vermietungszeiträume [Vermietungsbeginn, Vermietungsende] zweier Verträge an keinem Tag überschneiden (Vermietungsbeginn = „von mir vermietet ab“, sonst Mietbeginn; Vermietungsende = „von mir vermietet bis“, sonst Mietende, sonst unbegrenzt)

**Mietbestandteil** (`lease_rent_items`) – die Miete **ab Vermietungsbeginn**; spätere Werte bringt PROJ-7
- ID – UUID · Vertrag – Pflicht, Verweis über (Vertrag, Eigentümer), Mitlöschen mit dem Vertrag · Eigentümer – Konto-ID (wie beim Vertrag)
- Art – eines von: Kaltmiete, Betriebskosten, Heizkosten, Zuschlag; Pflicht
- Bezeichnung – Text 1–50; **Pflicht bei Zuschlag**, sonst leer
- Monatsbetrag – Cent, Pflicht; Kaltmiete > 0, sonst ≥ 0; ≤ 9.999.999 (99.999,99 €)
- Pauschale – ja/nein, Standard nein; „ja“ nur bei Betriebskosten und Heizkosten
- Reihenfolge – Ganzzahl ≥ 0 (Reihenfolge der Zuschläge wie eingegeben)
- Eindeutig: je Vertrag höchstens eine Kaltmiete, eine Betriebskosten- und eine Heizkostenzeile; Zuschläge beliebig (Schema: höchstens 20). Genau eine Kaltmiete erzwingt die Speicherfunktion

**Vertragspartei** (`lease_tenants`)
- Vertrag – Pflicht, Verweis über (Vertrag, Eigentümer), Mitlöschen mit dem Vertrag
- Mieter – Pflicht, Verweis über (Mieter, Eigentümer) auf `tenants`; **Löschen verhindern** (Prüfung am Ende der Anweisung)
- Eigentümer – Konto-ID (wie beim Vertrag)
- Reihenfolge – Ganzzahl ≥ 0 (wie hinzugefügt)
- Eindeutig: jeder Mieter höchstens einmal je Vertrag (AC-11). Mindestens ein Mieter je Vertrag erzwingt die Speicherfunktion (Schema: höchstens 10)

**Zugriff (alle drei Tabellen, ADR-001):** Lesen, Anlegen, Ändern, Löschen nur für Zeilen mit dem eigenen Konto als Eigentümer; bei eingerichteter 2FA nur mit zweiter Stufe. Alle Verweise laufen über das Paar (ID, Eigentümer) – ein Vertrag an fremder Wohnung, ein fremder Mieter im eigenen Vertrag oder ein Bestandteil an fremdem Vertrag ist damit in der Datenbank unmöglich (ADR-001 „beide Seiten auf denselben Eigentümer prüfen“).

**Aufbewahrung:** bis der Nutzer den Vertrag oder sein Konto löscht (sofort und endgültig, mit Bestandteilen und Mieterzuordnung). Kein automatisches Löschen (wie PROJ-5, `docs/privacy.md`). Einzelne Angaben verschwinden beim Leeren sofort (AC-38). Wohnung und Mieter mit Vertrag sind gegen Löschen gesperrt.

**Berechnet, nicht gespeichert (in `mietvertrag.rules.ts`, Stichtag = heute in Europe/Berlin):**
- *Vermietungsbeginn* = „von mir vermietet ab“, sonst Mietbeginn · *Vermietungsende* = „von mir vermietet bis“, sonst Mietende, sonst offen.
- *Status* = künftig, wenn Vermietungsbeginn > Stichtag; beendet, wenn Vermietungsende < Stichtag; sonst aktiv (AC-16).
- *Gesamtmiete/Monat* = Kaltmiete + Betriebskosten + Heizkosten (Vorauszahlung oder Pauschale) + alle Zuschläge (AC-14, EC-10).
- *Einbehalt* = vereinbart − Rückzahlung, nur wenn beide erfasst und Rückzahlung < vereinbart (AC-15).
- *Außerhalb der Eigentumszeit* = (Übergang Nutzen/Lasten erfasst und Vermietungsbeginn < Übergang) oder (Verkaufsdatum erfasst und Vermietungsende fehlt oder > Verkaufsdatum) (AC-25).
- *Aktiver Vertrag einer Wohnung* = der Vertrag mit Status „aktiv“ (wegen der Überschneidungssperre höchstens einer) (AC-27).
- *Ehemaliger Mieter* = mindestens ein Vertrag, aber keiner aktiv oder künftig (AC-30).
- Listensortierung: Standard nach Wohnung (deutsch, Zahlen natürlich), bei gleicher Wohnung Vermietungsbeginn neueste zuerst; Spalten Mieter/Wohnung als Text (deutsch), Daten und Beträge numerisch, leeres Mietende („unbefristet“) ans Ende in beiden Richtungen, Status in der Folge aktiv → künftig → beendet.

## Abläufe und Zugriff

```
Vertragsübersicht lesen (Server; Vertragsliste, Wohnungs- und Mieterliste,
Registerkarten „Verträge“ – beim Seitenaufruf und bei „Aktualisieren“)
- nur angemeldet mit voller Stufe (seiteSchuetzen)
- liest eigene Verträge: ID, Wohnung (ID, Bezeichnung), Mietbeginn, Mietende,
  von mir vermietet ab/bis, Mieter (ID, Vorname, Nachname, Reihenfolge),
  Bestandteile (Art, Betrag) – nie Kautionsangaben oder Notiz
- Status, Summen, Sortieren, Filtern, Markieren: in den Regeln bzw. im Browser
  (≤ ca. 100 Verträge)

Vertrag öffnen (Server)
- ID keine gültige UUID oder kein eigener Vertrag → „Diese Seite gibt es nicht.“ (AC-35)
- liest alle Felder, Version, Mieter (Reihenfolge), Bestandteile
- liest Auswahldaten: eigene Wohnungen (ID, Bezeichnung, Übergang, Verkaufsdatum),
  eigene Mieter (ID, Vorname, Nachname)

Neuer Vertrag (Server)
- liest Auswahldaten; keine Wohnung oder kein Mieter → Hinweis EC-7
- ?wohnung=<id>: nur übernehmen, wenn die ID in den eigenen Wohnungen vorkommt

Speichern (Server Action → Datenbankfunktion save_lease, eine Transaktion)
- Zugang prüfen; Eingabe mit dem Schema prüfen
- Funktion bekommt: „neu“ ja/nein, ID, erwartete Version, alle Vertragsfelder,
  Mieter-IDs in Reihenfolge, vollständige Liste der Bestandteile
- neu und ID unbekannt → anlegen mit Version 1
- neu und ID schon vorhanden (Wiederholung) → bei Version 1 als Änderung, sonst konflikt (EC-2)
- bestehend: Zeile sperren; nicht vorhanden → nicht_gefunden; Version passt nicht → konflikt
- Wohnung nicht sichtbar → wohnung_fehlt; Mieter nicht sichtbar → mieter_fehlt + IDs
- mindestens ein Mieter und genau eine Kaltmiete, sonst ungueltig
- überschneidender eigener Vertrag derselben Wohnung (außer diesem) →
  ueberschneidung + Mieter-Anzeigenamen + Vermietungsbeginn des anderen
- schreibt alle Felder (Version +1), ersetzt die Bestandteile, gleicht die
  Mieterzuordnungen ab (entfernte löschen, neue anlegen, Reihenfolge setzen)
- greift im Wettlauf die Überschneidungssperre → erneut suchen → ueberschneidung;
  greift ein Verweis (Wohnung/Mieter gerade gelöscht) → wohnung_fehlt / mieter_fehlt
- Ergebnis: ok + neue Version | konflikt | nicht_gefunden | wohnung_fehlt |
  mieter_fehlt | ueberschneidung | ungueltig
- läuft mit den Rechten des Aufrufers → Zugriffsregeln gelten auch hier;
  ausführbar nur für angemeldete Nutzer

Vertrag löschen (Server Action)
- Zugang prüfen; löscht den eigenen Vertrag; Bestandteile und Mieterzuordnung
  werden mitgelöscht, Mieter und Wohnung bleiben (AC-26)
- nicht (mehr) vorhanden → gilt als erledigt, Liste wird angezeigt

Wohnung / Mieter löschen (bestehende Actions, erweitert)
- Datenbank lehnt mit „Löschen verhindert“ ab → hat_vertraege → Meldung AC-29 / AC-32
- gilt nur für eigene Verträge: Verweise laufen über denselben Eigentümer (AC-36)

Abgelehnt immer, wenn: nicht angemeldet, 2FA eingerichtet aber zweite Stufe fehlt,
fremder oder nicht existierender Vertrag.
```

## Abhängigkeiten (Pakete)

- keine neuen (shadcn `command`, `popover`, `tabs`, `select`, `switch`, `radio-group`, `badge` sind vorhanden; `btree_gist` ist eine mitgelieferte Postgres-Erweiterung, kein Paket)

## Einstellungen, die du selbst machst

- keine. Die Migration (einschließlich Erweiterung `btree_gist`) läuft beim `/build` ins Dev-Projekt und bei `/deploy` ins Prod-Projekt.

## Technische Entscheidungen

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| Drei Tabellen: `leases` (inkl. Kaution), `lease_rent_items`, `lease_tenants` | Kaution gehört 1:1 zum Vertrag (Datenmodell); Mietbestandteile als eigene Zeilen, damit PROJ-7 Anpassungen auf **einen** Bestandteil beziehen kann und PROJ-15 BK/HK getrennt findet; Mieter n:m | Kaltmiete/BK/HK als Spalten am Vertrag, nur Zuschläge als Zeilen; Kaution als eigene Tabelle | Etwas mehr Abgleich in der Speicherfunktion | 2026-11-27 |
| **Mietbestandteil ohne eigenes „Gültig ab“** – er gilt ab Vermietungsbeginn; spätere Werte kommen in PROJ-7 als Anpassungen mit Gültig-ab hinzu | Ändert der Nutzer den Mietbeginn oder „von mir vermietet ab“, stimmt die Miete automatisch weiter; kein zweites Datum, das auseinanderlaufen kann | Gültig-ab je Bestandteil schon jetzt speichern | PROJ-7 muss die aktuelle Miete aus Ausgangswert + Anpassungen bilden; `docs/data-model.md` entsprechend präzisiert | 2026-11-27 |
| **Überschneidungssperre in der Datenbank** (Ausschlussregel über Wohnung + Zeitraum, Erweiterung `btree_gist`) – Garantie für AC-24 und EC-4 | Nur die Datenbank kann zwei gleichzeitige Speichervorgänge sicher gegeneinander entscheiden; sie greift auch bei direktem Tabellenzugriff | Prüfung nur in der Speicherfunktion (Lücke im Wettlauf); Wohnungszeile sperren | Eine Erweiterung mehr; die Meldung braucht nach einem Wettlauf eine zweite Suche | 2026-11-27 |
| **„Löschen verhindern“ mit Prüfung am Ende der Anweisung** für Vertrag → Wohnung und Vertragspartei → Mieter – Garantie für AC-29, AC-32, EC-6 | Die Kontolöschung löscht alles in **einer** Anweisung über Mitlöschen; eine sofort prüfende Sperre könnte je nach Reihenfolge die Kontolöschung blockieren (PROJ-1 AC-19, AC-37). Mit Prüfung am Ende sind die Verträge dann schon weg | Sofort prüfende Sperre; Prüfung nur in der Action | Muss einmal real belegt werden (zurückgerollte Probe im Dev-Projekt, siehe Qualität); PROJ-10 „Alle meine Daten löschen“ muss Verträge vor oder mit Wohnungen/Mietern löschen | 2026-11-27 |
| Alle Verweise über (ID, Eigentümer); neue Eindeutigkeit `tenants (id, owner_id)` | Setzt ADR-001 in der Datenbank durch, wie bei den Kind-Tabellen der Wohnungen; Löschschutz-Meldungen können so nur eigene Verträge betreffen (AC-36) | Prüfung per Unterabfrage in der Zugriffsregel | Berührt die Tabelle von PROJ-5 (nur eine zusätzliche Eindeutigkeit, kein Verhaltensunterschied) | 2026-11-27 |
| Speichern über **eine Datenbankfunktion** `save_lease` (Aufrufer-Rechte), wie `save_apartment` / `save_tenant` | AC-17 (alle Registerkarten gemeinsam), Versionsprüfung, Existenzprüfung von Wohnung/Mieter und Überschneidung gelingen zusammen oder gar nicht; bekanntes Muster | Mehrere Abfragen aus der Server Action | Fachlogik teils in SQL | 2026-11-27 |
| **Versionsnummer** und **ID vom Browser** (Wiederholung bei Version 1 = Änderung) – Garantie für AC-33, EC-1, EC-2 | Bewährt in PROJ-3/PROJ-5 | Zeitstempel; nur Knopf sperren | Vergessenes Neuladen führt zur Konfliktmeldung (gewollt) | 2026-11-27 |
| Mieterzuordnungen werden **abgeglichen**, Bestandteile **ersetzt** | Zuordnungen verweisen auf gesperrte Mieter – unveränderte Zeilen bleiben stehen und lösen keine unnötigen Verweisprüfungen aus; Bestandteile haben keinen Verweis von außen (bis PROJ-7, das die IDs übernimmt: IDs bleiben beim Ersetzen erhalten) | Alles löschen und neu schreiben | Zwei verschiedene Verfahren in einer Funktion | 2026-11-27 |
| Status, Vermietungszeitraum, Gesamtmiete, Einbehalt, „ehemalig“ **berechnet**, nie gespeichert | EC-12: Status ändert sich allein durch das Datum; keine veralteten Werte | Status-Spalte mit nächtlichem Job | Berechnung bei jedem Laden (≤ 100 Verträge, vernachlässigbar) | 2026-11-27 |
| **Eine** Übersichtsabfrage für alle Listen und Registerkarten; Filtern je Wohnung/Mieter in den Regeln | Gleiche Daten an vier Stellen, gleiche Statuslogik; ≤ ca. 100 Verträge | Je Ansicht eigene Abfrage | Wohnungs- und Mieterliste laden etwas mehr als nötig | 2026-11-27 |
| Erweiterungen von Wohnungen/Mietern **von der Route zusammengesetzt** (Daten bzw. fertiger Registerkarten-Inhalt als Eigenschaft); `wohnungen`/`mieter` importieren nie `mietvertraege` | Keine Import-Kreise (`mietvertraege` nutzt `mieter.rules`), jedes Feature bleibt für sich testbar; neues gemeinsames Seitenmuster in `docs/app-shell.md` | Wohnungs-/Mieterkomponenten importieren die Vertragsbausteine | Routen von PROJ-3/PROJ-5 werden etwas größer | 2026-11-27 |
| `BetragFeld` nach `src/components/formular/`, deutsche Zahl-/Datums-Helfer nach `src/lib/betrag-datum.rules.ts` | Jetzt zwei Nutzer; Features importieren nicht gegenseitig ihre Oberfläche; gemeinsamer Code darf kein Feature importieren, darum wandern die Helfer mit (Endung `.rules.ts`, damit reine Module sie nutzen dürfen) | Kopie in `mietvertraege`; Import aus `wohnungen` | Berührt PROJ-3/PROJ-4-Code (nur Importpfade); dessen Tests belegen das | 2026-11-27 |
| Indexstand als Ganzzahl in Zehnteln, Ausgangsmonat als Monatserster | Kein Gleitkomma (wie Anteile in Hundertsteln bei PROJ-3); ein Datumsfeld ist für PROJ-7 einfacher als Monat + Jahr getrennt | Dezimaltyp; zwei Zahlenfelder | Umrechnung im Schema (getestet) | 2026-11-27 |
| Ausgangsmonat als Textfeld „MM.JJJJ“ | Monatsauswahl des Browsers ist auf dem Desktop-Safari nicht verfügbar; gleiche Bedienung überall | `input type=month`; zwei Aufklapplisten | Eingabe wird vom Schema geprüft | 2026-11-27 |
| Schutzgrenzen höchstens 10 Mieter und 20 Zuschläge je Vertrag | Begrenzte Eingaben an der Vertrauensgrenze (SEC-02); praxisfern genug, um nie zu stören | Unbegrenzt („beliebig viele“ wörtlich) | Weicht minimal vom Wortlaut von AC-11/AC-13 ab | 2026-11-27 |
| Tabellennamen englisch (`leases`, `lease_rent_items`, `lease_tenants`) | Wie `apartments`, `tenants` | Deutsche Namen | — | 2026-11-27 |

**Tragend** sind das **Datenmodell** (Bestandteile als Zeilen ohne eigenes Gültig-ab, Vertragspartei, Kaution am Vertrag) und der **Löschschutz mit Prüfung am Ende der Anweisung**: PROJ-7, PROJ-10 und PROJ-15 bauen darauf, spätere Änderungen brauchen eine Migration mit Datenübernahme. Unsicher ist nur die Reihenfolge-Frage bei der Kontolöschung – sie wird mit einer zurückgerollten Probe im Dev-Projekt vor dem Merge belegt; schlägt sie fehl, ist die Abhilfe klein (Verträge in `delete_own_account` vorab löschen). ADR-001 wird befolgt, nicht geändert.

## Offene Fragen

- keine

## Umsetzungsnotizen (`/build`, 2026-11-27)

- **Migration** `20261127130000_mietvertraege.sql` ist im Dev-Projekt eingespielt. Die Meldung zur Überschneidung baut die Hilfsfunktion `private.mietvertrag_ueberschneidung` (Aufrufer-Rechte). `save_lease` ruft sie vor dem Schreiben auf und nach einem Wettlauf an der Sperre (SQLSTATE 23P01) noch einmal.
- **Probe der Kontolöschung** (zurückgerollte Transaktion im Dev-Projekt, 2026-11-27): Ein Löschversuch auf Wohnung bzw. Mieter mit Vertrag wird abgelehnt (`foreign_key_violation`). `DELETE` auf `auth.users` hinterlässt danach in `leases`, `lease_rent_items`, `lease_tenants`, `apartments` und `tenants` je 0 Zeilen dieses Kontos. Die Prüfung am Ende der Anweisung blockiert die Kontolöschung also nicht; die Abhilfe in `delete_own_account` ist nicht nötig.
- **Löschschutz:** `wohnungLoeschen` und `mieterLoeschen` (Datenmodule) liefern jetzt `'geloescht' | 'hat_vertraege'` statt `void`. Die Ablehnung ist erwartet und wird nicht protokolliert.
- **Formular:** Alle drei Registerkarten bleiben eingehängt (`forceMount`, inaktive ausgeblendet), damit der Fokus jedes fehlerhafte Feld erreicht. Die Kopfzeile zeigt den Status in Klammern („WE 03 – Müller, Thomas (aktiv)“).
- **Ausgangsmonat:** Angenommen wird „M.JJJJ“ oder „MM.JJJJ“ mit den Jahren 1900–2200.
- **Kleine Ergänzungen ohne AC** (nur Hinweistexte): Mieterauswahl „Neue Mieter legst du im Bereich „Mieter“ an.“ (aus AC-11); Vertragsliste „Keine laufenden Mietverträge – beendete zeigt „Beendete anzeigen“.“, wenn nur beendete existieren; Mieterliste sinngemäß dasselbe für Ehemalige; Registerkarte Miete „Keine Zuschläge“. In der Mieterliste steht „ehemalig“ in der Spalte „Wohnung“.
- **Parallelbau:** Worktree-Isolation funktioniert in dieser Umgebung nicht. Die `[P]`-Aufgaben liefen deshalb als Subagenten im selben Arbeitsbaum auf getrennten Dateien.
