# PROJ-3 — Technischer Entwurf: Wohnungen

> Der technische Entwurf (das WIE). Zwei Leser: der Product Owner (gibt frei) und `/build` (setzt danach um). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.

## Überblick in einem Absatz

Wohnungen liegen in vier neuen Tabellen in Supabase: Wohnung, Miteigentümer, Hausgeld-Vorauszahlung, Jahresabrechnung. Jede Tabelle trägt den Eigentümer und ist per Zugriffsregeln auf ihn beschränkt (ADR-001). Die Seite `/wohnungen` zeigt die Liste, `/wohnungen/<id>` das Detail mit sechs Registerkarten, `/wohnungen/neu` dasselbe Formular leer. Eine Wohnung wird **immer als Ganzes** gespeichert (Stammdaten plus Miteigentümer, Vorauszahlungen und Abrechnungen) – über eine Datenbankfunktion in einer einzigen Transaktion. Diese Funktion erkennt Änderungen von einem anderen Gerät über eine Versionsnummer und verhindert doppeltes Anlegen über eine vom Browser vergebene ID. Alle Beträge werden in ganzen Cent gespeichert, damit nichts durch Rundung verloren geht. Berechnet wird hier nur wenig – aktuelles Hausgeld, „verkauft“, „Angaben unvollständig“, Bemessungsgrundlage –, und zwar in reinen, getesteten Regelfunktionen.

## Komponenten-Struktur

```
Bereich „Wohnungen“ (im Programmfenster von PROJ-2)
+-- Liste  (/wohnungen)
|   +-- Leerzustand „Noch keine Wohnungen erfasst“ + [Neue Wohnung…]      AC-1
|   +-- Kopf: Schalter „Verkaufte anzeigen“                              AC-3
|   +-- Tabelle (ab md): Bezeichnung · Anschrift · Wohnfläche ·
|   |   Hausgeld/Monat · Hinweis – Spaltenköpfe sortieren                 AC-2
|   |   Klick = markieren, Doppelklick/Enter = öffnen                    AC-6
|   +-- Kartenliste (unter md): Bezeichnung, Anschrift, Hinweis; Tippen = öffnen   AC-5
|   +-- meldet an den Rahmen: Neu, Bearbeiten/Löschen (nur mit Markierung),
|       Aktualisieren, Anzahl „N Wohnungen“                               AC-4, AC-31
|
+-- Detail  (/wohnungen/<id>  bzw.  /wohnungen/neu)
|   +-- Kopfzeile „<Bezeichnung> – <Straße Nr.>“ + [Speichern] [Abbrechen]   AC-10, AC-16
|   +-- Hinweis „Angaben unvollständig: …“ (fehlende Felder)             AC-18
|   +-- Registerkarten
|   |   +-- Allgemein   – Bezeichnung*, Straße*, PLZ*, Ort*, Lage, Fläche, Zimmer,
|   |   |                 MEA, Nr. Aufteilungsplan, Stellplatz/Keller, Notiz     AC-11
|   |   +-- WEG         – Wohnanlage, Verwaltung (Firma, Ansprechpartner,
|   |   |                 Telefon, E-Mail), Amtsgericht, Grundbuchblatt          AC-12
|   |   +-- Kauf & AfA  – Daten, Beträge, Grundanteil (€ / %), Baujahr, AfA-Modell,
|   |   |                 Sonder-AfA; Anzeige Bemessungsgrundlage; Verkauf      AC-13, AC-14, AC-28
|   |   +-- Eigentum    – Alleineigentum / Miteigentum; mein Anteil;
|   |   |                 Miteigentümer-Tabelle (+ / −), Summenanzeige            AC-24, EC-6
|   |   +-- Hausgeld    – Vorauszahlungen (Historie, „aktuell“/„geplant“, + / ✎ / −)
|   |   |                 Jahresabrechnungen (+ / ✎ / −)                         AC-25–27, EC-4
|   |   +-- Abschreibungsplan – Hinweis „folgt mit dem nächsten Ausbau“    AC-15
|   +-- Dialoge: Löschen-Rückfrage, Konflikt („inzwischen geändert“),
|       Miteigentümer entfernen?, Speichern fehlgeschlagen               AC-29, AC-30, EC-3, EC-6
|   +-- meldet an den Rahmen: Detailtitel, ungespeichert, Löschen, Neu, Aktualisieren
```

**Bedienung von Hausgeld und Miteigentümern:** Einträge werden in einem kleinen Dialog angelegt bzw. bearbeitet und erscheinen sofort in der Tabelle der Registerkarte. Sie gehören zum Formular und werden erst mit **„Speichern“ der Wohnung** gespeichert (AC-16: alle Registerkarten gemeinsam). Das Entfernen eines Eintrags fragt kurz nach (AC-27). Bis zum Speichern gilt die Wohnung als „ungespeichert“.

**Validierungsfehler auf anderer Registerkarte:** Schlägt das Speichern wegen eines Feldes fehl, wechselt das Detail zur ersten Registerkarte mit Fehler. Registerkarten mit Fehlern sind im Reiter markiert (rotes „!“).

## Code-Struktur

Feature-Ordner `src/features/wohnungen/` (fachlicher Name wie `konto`).

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten / genutzte Module |
| --- | --- | --- |
| `src/features/wohnungen/wohnung.schema.ts` | Eingaberegeln aller Felder (Abschnitt „Datenmodell“) für Formular **und** Server; Umwandlung deutscher Eingaben („1.234,56“ → Cent, „62,5“ → Fläche/Prozent); Regeln über mehrere Felder (Datumsreihenfolge, Grundanteil < Kaufpreis, Anteile = 100 %, eindeutige Gültig-ab-Daten und Abrechnungsjahre). Das Aktuelle Jahr kommt als Eingabe | Zod, `wohnung.rules` |
| `src/features/wohnungen/wohnung.rules.ts` | Reine Regeln mit Stichtag als Eingabe: aktuelle Vorauszahlung, „geplant“ je Eintrag, verkauft ja/nein, fehlende Angaben (Liste), Bemessungsgrundlage in Cent, Sortierung der Liste (deutsch, Zahlen natürlich: „WE 2“ vor „WE 10“), Anzeigeformate (Euro, m², Anschrift), Statuszeile „N Wohnungen“ / „1 Wohnung“, heutiges Datum in Europe/Berlin aus einem Zeitpunkt | keine |
| `src/features/wohnungen/wohnung.data.ts` | Serverseitiger Datenzugriff: Liste lesen (nur die Felder der Liste + Vorauszahlungen für „aktuell“), eine Wohnung vollständig lesen, speichern (ruft die Datenbankfunktion), löschen. Liefert Ergebnisse mit festen Codes statt Datenbankfehlern | `src/lib/supabase/server.ts`, `server-only` |
| `src/features/wohnungen/wohnung.actions.ts` | Server Actions `wohnungSpeichern`, `wohnungLoeschen`: Zugang prüfen (wie `seiteSchuetzen`), Eingabe mit dem Schema prüfen, Daten-Modul aufrufen, Ergebnis-Code zurückgeben; protokolliert Fehler nur mit Code und Datensatz-ID | schema, rules, data, `src/features/konto/zugang.ts` |
| `src/features/wohnungen/components/wohnungen-liste.tsx` | Liste mit Leerzustand, Sortierung, Schalter, Markierung, Kartenansicht; meldet an den Rahmen | shadcn `table`, `switch`, `button`; Rahmen-Schnittstelle; rules |
| `src/features/wohnungen/components/wohnung-detail.tsx` | Formular (react-hook-form + Schema), Registerkarten, Kopfzeile, Speichern/Abbrechen, Dialoge; meldet an den Rahmen | shadcn `tabs`, `form`, `input`, `textarea`, `select`, `radio-group`, `switch`, `alert-dialog`, `dialog`; actions, schema, rules |
| `src/features/wohnungen/components/register-*.tsx` | je Registerkarte ein Baustein (allgemein, weg, kauf-afa, eigentum, hausgeld, abschreibungsplan) | wie oben |
| `src/features/wohnungen/components/betrag-feld.tsx` | Eingabefeld für Beträge/Dezimalzahlen in deutscher Schreibweise (Anzeige „1.234,56“, Prüfung über das Schema) | shadcn `input` |
| `src/app/(angemeldet)/wohnungen/page.tsx` | ersetzt die Übergangsseite: Zugang prüfen, Liste auf dem Server laden, Liste zeigen | Feature-Module |
| `src/app/(angemeldet)/wohnungen/[id]/page.tsx` | Zugang prüfen; ID keine gültige UUID oder Wohnung nicht gefunden → Nicht-gefunden-Anzeige des Rahmens; sonst Detail | Feature-Module |
| `src/app/(angemeldet)/wohnungen/neu/page.tsx` | Zugang prüfen; leeres Detail mit neuer, im Browser vergebener ID | Feature-Module |
| `supabase/migrations/<zeit>_wohnungen.sql` | Tabellen, Prüfregeln, Zugriffsregeln, Speicherfunktion (siehe unten) | — |

Tests liegen neben dem Modul. Datenbank-Tests (Zugriffsregeln, Speicherfunktion) als Integrationstest `wohnung.data.test.ts` gegen das Dev-Projekt mit zwei Testkonten, wie in PROJ-1.

`navigation.rules.ts` ändert sich nicht: „wohnungen“ ist schon als gebaut eingetragen (PROJ-2). Aus dem Verzeichnis kommt auch der Tab-Titel („WohnWerk – Wohnungen“) für alle drei Routen (AC-35).

## Footprint

- **Code und Tests:** `src/features/wohnungen/**`; Routen `src/app/(angemeldet)/wohnungen/page.tsx` (ersetzt), `wohnungen/[id]/page.tsx`, `wohnungen/neu/page.tsx` (neu); Browser-Test `tests/wohnungen.spec.ts` nur falls `/e2e-tests` es später verlangt
- **Migrationen, Tabellen, Zugriffsregeln:** eine Migration `…_wohnungen.sql`: Tabellen `apartments`, `apartment_co_owners`, `apartment_fee_advances`, `apartment_fee_settlements`; je Tabelle vier Eigentümer-Regeln + einschränkende 2FA-Regel (nutzt vorhandene `private.zweite_stufe_erfuellt()`); Funktion `public.save_apartment(…)`; Zeitstempel-Trigger nutzt vorhandene `private.set_updated_at()`
- **Umgebungsvariablen (nur Namen):** keine
- **Pakete:** keine neuen (react-hook-form, zod, Radix/shadcn-Bausteine vorhanden)
- **Anbindungen:** Rahmen-Schnittstelle (PROJ-2); Zugangsprüfung `zugangPruefen` / `seiteSchuetzen` (PROJ-1); Kontolöschung (PROJ-1) erfasst die neuen Tabellen automatisch über das Mitlöschen

## Qualität und Fehlerverhalten

| AC/EC | Bedingung und Grenze | Mechanismus | Geplante Prüfung |
| --- | --- | --- | --- |
| AC-30 | Gleiche Wohnung auf zwei Geräten; das zweite Speichern darf nichts überschreiben | Versionsnummer je Wohnung; die Speicherfunktion ändert nur, wenn die mitgeschickte Version der gespeicherten entspricht, und erhöht sie dann; sonst Code `konflikt` – in derselben Transaktion wie die Einträge | Integrationstest: zwei Speichervorgänge mit gleicher Version → zweiter `konflikt`, Daten = erster Stand |
| EC-1 | Wohnung inzwischen gelöscht | Speicherfunktion findet bei bestehender Wohnung keine Zeile → Code `nicht_gefunden`; legt **nicht** neu an (Anlegen nur, wenn ausdrücklich als neu markiert) | Integrationstest |
| EC-2 | Doppelklick / wiederholte Anfrage beim Anlegen | Die ID der neuen Wohnung vergibt der Browser beim Öffnen von „Neu“; existiert sie schon mit Version 1 und demselben Eigentümer, gilt das als Erfolg (kein zweiter Datensatz); Knopf ist während der Anfrage gesperrt | Integrationstest: zweimal „neu“ mit derselben ID → eine Zeile |
| AC-9 | Bezeichnung eindeutig je Konto, ohne Groß-/Kleinschreibung und Randleerzeichen | Bezeichnung wird getrimmt gespeichert; eindeutiger Index auf Eigentümer + kleingeschriebene Bezeichnung; Verstoß → Code `bezeichnung_vergeben` → Feldfehler | Integrationstest + Unit-Test Schema |
| AC-24 | Anteile = 100 % | Schema prüft im Formular und in der Action; Speicherfunktion prüft die Summe erneut (Datenbank-Fehler mit Code `anteile_ungleich_100`) | Unit-Test Schema; Integrationstest direkter Aufruf |
| AC-27 | ein Eintrag je Gültig-ab bzw. Abrechnungsjahr | eindeutige Indizes je Wohnung; Schema prüft vorher | Unit-Test + Integrationstest |
| AC-32 | Fremde Wohnung über Adresse oder direkte Abfrage | Zugriffsregeln auf allen vier Tabellen; Kind-Tabellen verweisen über Wohnungs-ID **und** Eigentümer auf die Wohnung, damit kein Eintrag an eine fremde Wohnung gehängt werden kann; Speicherfunktion läuft mit den Rechten des Aufrufers | Zwei Testkonten: Lesen, Ändern, Löschen, Einfügen mit fremder Wohnungs-ID, Speicherfunktion mit fremder ID → leer bzw. abgelehnt |
| AC-33 | Konto löschen entfernt alles | Eigentümer-Spalte jeder Tabelle mit Mitlöschen beim Konto (ADR-001) | Integrationstest: Testkonto mit Wohnung löschen → alle vier Tabellen leer für diese ID |
| AC-34 | geleerte Felder sind weg | Leere optionale Felder werden als „kein Wert“ gespeichert (nicht als alter Wert, nicht als leerer Text); entfernte Einträge werden in der Speicherfunktion gelöscht | Integrationstest |
| AC-36 | Protokolle ohne Eingabewerte | Actions protokollieren nur Code, Bereich, Datensatz-ID; Datenbankfehler werden vor dem Protokollieren auf ihren Code reduziert | Code-Review in `/qa`; Unit-Test der Fehlerabbildung |
| — | Beträge auf den Cent genau | ganze Cent als Ganzzahl in Datenbank und Code; Bemessungsgrundlage mit Ganzzahl-Rechnung und kaufmännischer Rundung auf ganze Cent | Unit-Tests mit Grenzfällen |

**Fehlerarten an den Schnittstellen:**

| Art | Verhalten |
| --- | --- |
| Erwartete Ablehnung (Validierung, Bezeichnung vergeben, Anteile ≠ 100 %, doppelter Eintrag) | Action gibt `{ ok: false, code, feld? }` zurück; Oberfläche zeigt Feldfehler unter dem Feld (Texte aus der Spec), springt zur betroffenen Registerkarte |
| Konflikt / nicht mehr vorhanden | Codes `konflikt` → Meldungsfenster AC-30; `nicht_gefunden` → Nicht-gefunden-Anzeige (EC-1) |
| Nicht angemeldet / Zugang abgelaufen | Action lehnt ab (fail closed) und die Oberfläche leitet auf die Anmeldung; Seiten nutzen `seiteSchuetzen` |
| Keine Verbindung / Dienst nicht erreichbar | Meldungsfenster „Speichern hat nicht geklappt. Bitte versuche es erneut.“; Eingaben und „ungespeichert“ bleiben (EC-3); kein automatischer Wiederholungsversuch (die Wiederholung durch den Nutzer ist dank Version und ID ungefährlich) |
| Unerwarteter Fehler beim Laden | wirft weiter zur Fehlergrenze des Rahmens („Hier ist etwas schiefgelaufen.“); ein Protokolleintrag ohne Eingabewerte |

## Datenmodell

Alle Beträge: **ganze Cent** (Ganzzahl, ≥ 0, höchstens 99.999.999.999 Cent ≈ 1 Mrd. €). Alle Daten: Kalenderdatum ohne Uhrzeit. Texte werden getrimmt gespeichert; leer = kein Wert. Jede Tabelle hat zusätzlich *Angelegt am* und *Geändert am* (Zeitstempel).

**Wohnung** (`apartments`)
- ID – UUID, vom Browser beim Öffnen von „Neu“ vergeben
- Eigentümer – Konto-ID, Pflicht; Mitlöschen beim Konto
- Version – Ganzzahl, beginnt bei 1, +1 bei jedem Speichern
- *Allgemein:* Bezeichnung – Text 1–50, Pflicht, eindeutig je Eigentümer (ohne Groß-/Kleinschreibung) · Straße mit Hausnummer – Text 1–100, Pflicht · PLZ – genau 5 Ziffern, Pflicht · Ort – Text 1–60, Pflicht · Lage/Etage – Text ≤ 50 · Wohnfläche – Dezimalzahl mit 2 Nachkommastellen, > 0 und ≤ 1.000 · Zimmer – Dezimalzahl mit 1 Nachkommastelle, > 0 und ≤ 20 (z. B. 2,5) · Miteigentumsanteil – Text ≤ 30 · Nr. im Aufteilungsplan – Text ≤ 20 · Stellplatz/Keller – Text ≤ 200 · Notiz – Text ≤ 2.000
- *WEG:* Wohnanlage – Text ≤ 100 · Verwaltung Firma – Text ≤ 100 · Ansprechpartner – Text ≤ 100 · Telefon – Text ≤ 30, nur Ziffern, Leerzeichen und `+ - / ( )` · E-Mail – gültige Adresse ≤ 254 · Amtsgericht – Text ≤ 60 · Grundbuchblatt – Text ≤ 30
- *Kauf & AfA:* Kaufdatum – Datum · Übergang Nutzen/Lasten – Datum, nicht vor Kaufdatum · Kaufpreis – Cent · Grundanteil-Art – eines von: Euro, Prozent (nur gesetzt, wenn ein Grundanteil erfasst ist) · Grundanteil Euro – Cent, < Kaufpreis (nur bei Art Euro) · Grundanteil Prozent – Dezimalzahl mit 2 Nachkommastellen, ≥ 0 und < 100 (nur bei Art Prozent) · Anschaffungsnebenkosten – Cent · Baujahr/Fertigstellung – Jahr 1800 bis aktuelles Jahr + 3 · AfA-Modell – eines von: linear 2 %, linear 2,5 %, linear 3 %, degressiv § 7 Abs. 5a · Sonder-AfA § 7b – ja/nein, Standard nein
- *Verkauf:* Verkaufsdatum – Datum, nicht vor Übergang Nutzen/Lasten (bzw. Kaufdatum, wenn Übergang fehlt) · Verkaufspreis – Cent, nur mit Verkaufsdatum
- *Eigentum:* Eigentumsform – eines von: Alleineigentum, Miteigentum; Standard Alleineigentum · Mein Anteil – Prozent mit 2 Nachkommastellen, > 0 und < 100, Pflicht bei Miteigentum, leer bei Alleineigentum
- Datenbank-Prüfregeln (zweite Linie hinter dem Schema): Beträge ≥ 0; Fläche-, Zimmer-, Jahr- und Prozentbereiche; Datumsreihenfolgen; Grundanteil-Felder passend zur Art; Verkaufspreis nur mit Verkaufsdatum; Mein Anteil passend zur Eigentumsform

**Miteigentümer** (`apartment_co_owners`)
- ID – UUID · Wohnung – Pflicht, Mitlöschen mit der Wohnung · Eigentümer – Konto-ID (muss dem der Wohnung entsprechen)
- Name – Text 1–100, Pflicht · Anteil – Prozent mit 2 Nachkommastellen, > 0 und < 100, Pflicht
- Nur bei Eigentumsform Miteigentum; Mein Anteil + Summe der Anteile = genau 100,00

**Hausgeld-Vorauszahlung** (`apartment_fee_advances`)
- ID – UUID · Wohnung · Eigentümer (wie oben)
- Gültig ab – Datum, Pflicht, eindeutig je Wohnung · Monatsbetrag – Cent, Pflicht, ≥ 0

**Jahresabrechnung** (`apartment_fee_settlements`)
- ID – UUID · Wohnung · Eigentümer (wie oben)
- Abrechnungsjahr – Jahr 1990 bis aktuelles Jahr + 1, Pflicht, eindeutig je Wohnung
- Ergebnis – eines von: Nachzahlung, Rückzahlung; Pflicht
- Betrag – Cent, Pflicht, ≥ 0 (0 erlaubt: ausgeglichene Abrechnung)
- Datum der Zahlung – Datum, optional (noch nicht gezahlt)
- Zuführung Erhaltungsrücklage – Cent, optional · Umlagefähige Kosten – Cent, optional

**Zugriff (alle vier Tabellen, ADR-001):** Lesen, Anlegen, Ändern, Löschen nur für Zeilen mit dem eigenen Konto als Eigentümer; bei eingerichteter 2FA nur mit zweiter Stufe. Die Kind-Tabellen verweisen über das Paar (Wohnung, Eigentümer) auf die Wohnung – ein Eintrag mit eigenem Eigentümer, aber fremder Wohnung ist damit unmöglich.

**Aufbewahrung:** bis der Nutzer die Wohnung oder sein Konto löscht (sofort, mit allen Einträgen); verkaufte Wohnungen bleiben bis zur Löschung durch den Nutzer.

**Berechnet, nicht gespeichert (in `wohnung.rules.ts`, Stichtag = heute in Europe/Berlin):**
- *Aktuelles Hausgeld* = Vorauszahlung mit dem spätesten Gültig-ab ≤ Stichtag; sonst „–“ (EC-8). Einträge mit Gültig-ab > Stichtag sind „geplant“ (EC-4).
- *Verkauft* = Verkaufsdatum ≤ Stichtag (EC-7).
- *Angaben unvollständig* = es fehlt mindestens eines von: Wohnfläche, Kaufpreis, Grundanteil, Übergang Nutzen/Lasten, AfA-Modell (AC-18).
- *Bemessungsgrundlage Gebäude* = (Kaufpreis + Nebenkosten) × (1 − Grundquote); Grundquote = Prozent/100 bzw. Grundanteil Euro / Kaufpreis; auf ganze Cent kaufmännisch gerundet; fehlt Kaufpreis oder Grundanteil → „–“ (Nebenkosten leer = 0) (AC-14).

## Abläufe und Zugriff

```
Liste laden (Server, beim Seitenaufruf und bei „Aktualisieren“)
- nur angemeldet mit voller Stufe (seiteSchuetzen)
- liest eigene Wohnungen: ID, Bezeichnung, Anschrift, Fläche, Verkaufsdatum,
  Felder für „unvollständig“, dazu alle Vorauszahlungen (für „aktuell“)
- Sortieren, „Verkaufte anzeigen“, Markieren: im Browser (≤ 20 Einträge)

Wohnung öffnen (Server)
- ID keine gültige UUID oder keine eigene Wohnung → „Diese Seite gibt es nicht.“ (AC-32)
- liest Wohnung mit Miteigentümern, Vorauszahlungen, Abrechnungen und Version

Speichern (Server Action → Datenbankfunktion save_apartment, eine Transaktion)
- Zugang prüfen; Eingabe mit dem Schema prüfen (Stichtag/aktuelles Jahr vom Server)
- Funktion bekommt: „neu“ ja/nein, ID, erwartete Version, alle Felder,
  vollständige Listen der Miteigentümer, Vorauszahlungen, Abrechnungen
- neu: legt an mit Version 1; ID existiert schon für denselben Eigentümer → Erfolg ohne Änderung (EC-2)
- bestehend: ändert nur bei passender Version (sonst konflikt), nicht vorhanden → nicht_gefunden
- Einträge: was in der Liste fehlt, wird gelöscht; neue angelegt; vorhandene geändert
- prüft Anteile = 100 % bei Miteigentum; bei Alleineigentum werden Miteigentümer gelöscht
  (die Oberfläche hat vorher gefragt, EC-6)
- Ergebnis: ok + neue Version | konflikt | nicht_gefunden | bezeichnung_vergeben |
  eintrag_doppelt | anteile_ungleich_100 | ungueltig
- läuft mit den Rechten des Aufrufers → Zugriffsregeln gelten auch hier

Löschen (Server Action)
- Zugang prüfen; löscht die eigene Wohnung; Einträge werden mitgelöscht
- nicht (mehr) vorhanden → gilt als erledigt, Liste wird angezeigt
- spätere Features (PROJ-6, PROJ-9) verweisen mit „Löschen verhindern“ auf die Wohnung;
  die Action bildet diese Ablehnung dann auf eine Meldung ab (AC-29 Grundsatz)

Abgelehnt immer, wenn: nicht angemeldet, 2FA eingerichtet aber zweite Stufe fehlt,
fremde oder nicht existierende Wohnung.
```

## Abhängigkeiten (Pakete)

- keine neuen

## Einstellungen, die du selbst machst

- keine – die Migration läuft beim `/build` ins Dev-Projekt und bei `/deploy` ins Prod-Projekt.

## Technische Entscheidungen

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| Beträge als ganze Cent (Ganzzahl), Rechnen ohne Gleitkomma | Erfolgskriterien < 1 € bzw. „stimmt mit Steuerberater überein“; Gleitkomma erzeugt Rundungsfehler | Dezimal-Datentyp der Datenbank + Dezimal-Bibliothek im Code | Umrechnung bei Ein- und Ausgabe nötig (im Schema bzw. in den Regeln, getestet) | 2026-11-22 |
| Speichern der ganzen Wohnung über **eine Datenbankfunktion** in einer Transaktion | AC-16 verlangt gemeinsames Speichern; Versionprüfung (AC-30), Mitändern der Einträge und Summenprüfung müssen zusammen gelingen oder zusammen scheitern | Mehrere einzelne Abfragen aus der Server Action | Fachlogik teils in SQL; die Funktion läuft mit Aufrufer-Rechten, damit die Zugriffsregeln greifen | 2026-11-22 |
| **Versionsnummer** gegen stilles Überschreiben (Garantie für AC-30, EC-1) | Einfach, zuverlässig, auch bei Handy + Rechner | Zeitstempel vergleichen; letzter gewinnt | Ein vergessenes Neuladen führt zur Konfliktmeldung statt zum Speichern (gewollt) | 2026-11-22 |
| ID der neuen Wohnung **vom Browser** vergeben (Garantie für EC-2) | Eine wiederholte Anfrage trifft dieselbe ID → kein zweiter Datensatz | Nur Knopf sperren | ID wird schon vor dem Speichern bekannt (keine Bedeutung, nur Zufallswert) | 2026-11-22 |
| Kind-Tabellen verweisen über (Wohnung, Eigentümer) auf die Wohnung | Setzt ADR-001 „beide Seiten auf denselben Eigentümer prüfen“ in der Datenbank selbst durch | Prüfung nur in der Zugriffsregel per Unterabfrage | Eigentümer wird in jeder Kind-Zeile wiederholt | 2026-11-22 |
| Bezeichnung: eindeutiger Index auf Eigentümer + Kleinschreibung (Garantie für AC-9) | Die Datenbank entscheidet, auch bei zwei gleichzeitigen Anlagen | Nur im Formular prüfen | — | 2026-11-22 |
| Grundanteil als Art (Euro/Prozent) + je ein Wertfeld | Speichert genau, was der Nutzer eingegeben hat; PROJ-4 rechnet daraus | Immer in Euro umrechnen | Zwei Felder, Prüfregel stellt sicher, dass nur das passende gefüllt ist | 2026-11-22 |
| Hausgeld als zwei Tabellen (Vorauszahlung, Jahresabrechnung) statt einem „Hausgeld-Eintrag“ | Folgt der Produktentscheidung der Spec; unterschiedliche Felder und Eindeutigkeiten | Eine Tabelle mit Typ | `docs/data-model.md` angepasst | 2026-11-22 |
| Sortieren, Filtern „verkauft“, Markieren im Browser | ≤ 20 Wohnungen; keine Serverrunde beim Umsortieren | Sortieren in der Abfrage | Bei sehr vielen Wohnungen später neu bewerten | 2026-11-22 |
| Stichtag „heute“ in Europe/Berlin, vom Server übergeben | Kurz nach Mitternacht sonst falscher Tag (Server läuft in UTC); Regeln bleiben rein und testbar | Datum des Browsers | — | 2026-11-22 |
| Neue Wohnung unter `/wohnungen/neu` mit demselben Detail-Formular | Ein Formular für Anlegen und Bearbeiten; Seitenmuster „Detail“ aus app-shell | Anlegen im Dialog über der Liste | Pflichtfelder liegen auf Registerkarte „Allgemein“, die beim Anlegen geöffnet ist | 2026-11-22 |
| Tabellennamen englisch (`apartments`, …) | Wie die vorhandenen Tabellen (`profiles`, `login_attempts`); Code bleibt englisch/fachlich deutsch wie in `konto` | Deutsche Tabellennamen | — | 2026-11-22 |

Tragend ist hier vor allem das **Datenmodell** (Cent-Beträge, Grundanteil-Form, Hausgeld-Aufteilung): PROJ-4, PROJ-9, PROJ-10 und PROJ-15 bauen darauf. Spätere Änderungen brauchen eine Migration mit Datenübernahme. ADR-001 wird befolgt, nicht geändert.

## Offene Fragen

- keine

## Umsetzungsnotizen (`/build`, 2026-11-22)

Abweichungen und Entscheidungen beim Bau – der Entwurf oben gilt unverändert.

- **Zwei zusätzliche gemeinsame Bausteine** in `src/features/wohnungen/components/`: `rueckfrage.tsx` (Meldungsfenster/Rückfrage im Retro-Stil und der kleine Eintragsdialog für Miteigentümer und Hausgeld) und `formular-feld.tsx` (Beschriftung + Feld + Feldfehler). Beide haben mehrere Nutzer (Liste, Detail, vier Registerkarten); sie stehen nicht in den `files:` von `tasks.md`.
- **`fehlerCode`** (Fehler → Datenbank-Code bzw. Fehlername, nie die Meldung) liegt im Datenmodul, weil Actions **und** Seiten ihn für Protokolle ohne Eingabewerte brauchen (AC-36).
- **AfA-Modell** als Optionsgruppe (shadcn `radio-group`) statt Auswahlliste, mit der Option „noch nicht festgelegt“ – vier Werte, am Handy ohne Aufklappliste bedienbar.
- **Grundanteil-Art** steht bei einer neuen Wohnung auf „in %“; gespeichert wird die Art nur zusammen mit einem Wert.
- **Einträge in `save_apartment`:** Die Funktion löscht die Einträge der Wohnung und schreibt die mitgeschickte vollständige Liste neu (IDs bleiben erhalten). Ergebnis wie entworfen: Fehlendes ist weg, Neues angelegt, Vorhandenes geändert – in derselben Transaktion.
- **Obergrenzen der Jahre in der Datenbank** fest 2200 (Prüfregeln müssen unveränderlich sein); „aktuelles Jahr + 3“ (Baujahr) bzw. „+ 1“ (Abrechnungsjahr) prüft das Schema mit dem Server-Datum.
- **Detail-Aktionen:** „Bearbeiten“ springt zu „Allgemein“ auf die Bezeichnung; „Aktualisieren“ fragt bei ungespeicherten Änderungen erst nach („Verwerfen“ / „Abbrechen“).
- **Integrationstest** `wohnung.data.test.ts` läuft gegen das Dev-Projekt mit beiden QA-Konten (Variablen in `.env.local`, Platzhalter in `.env.local.example`), ohne diese Variablen wird er übersprungen. AC-33 (Kontolöschung) ist dort **am Migrationstext** belegt (Mitlöschen je Tabelle), nicht durch Löschen eines Kontos – die QA-Konten bleiben erhalten.
- **Browser-Tests:** neben `rahmen-navigation` und `rahmen-handy` auch `tests/rahmen-menue-status.spec.ts` angepasst („Bereich ohne Aktionen“ prüft jetzt `/konto`, weil `/wohnungen` Aktionen anbietet). Die E2E-Läufe brauchen die Anmeldung im normalen Chrome und liefen beim Build nicht.

## Umsetzungsnotizen (`/build`, Bugfixes aus QA, 2026-11-23)

- **EC-2 geändert (BUG-2, Entscheidung des Nutzers 2026-11-23):** Eine wiederholte Neuanlage mit derselben ID gilt nicht mehr als „Erfolg ohne Änderung“. Ist die Wohnung seit dem Anlegen unverändert (Version 1), werden die Eingaben der Wiederholung als Änderung gespeichert (Version 2). Ist sie inzwischen geändert, gibt es einen Konflikt (AC-30). Es bleibt genau eine Wohnung. Grund: Geht die erste Antwort verloren (EC-3) und korrigiert der Nutzer vor dem erneuten Speichern ein Feld, wurde die Korrektur bisher still verworfen. Umgesetzt als neue Migration `20261123120000_wohnung_wiederholung.sql` (`create or replace` von `save_apartment`); die erste Migration bleibt unverändert, weil sie schon im Dev-Projekt liegt.
- **Formulare schicken per POST ab (BUG-1):** Das Wohnungsformular und der Eintragsdialog haben `method="post"`. Vor der Hydration landen die Eingaben damit im Body, nie in der Adresse (AC-35).
- **Tab-Titel bei fehlender Wohnung (BUG-4):** `wohnungen/[id]` setzt den Titel per `generateMetadata`: „Seite nicht gefunden“ für eine fehlende, fremde oder ungültige ID, wie die Auffangroute von PROJ-2. Titel und Seite lesen die Wohnung über React `cache` nur einmal je Anfrage.
- **44-px-Zielflächen (BUG-5):** Schalter, Optionsfelder und Checkbox stehen mit ihrer Beschriftung in einem gemeinsamen `<label>` über die Zeile (`min-h-11` unter `md`); Antippen der Zeile schaltet um. Der E2E-Helfer in `tests/rahmen-handy.spec.ts` misst für `role=checkbox|switch|radio` jetzt diese Zeile, wie zuvor schon für native Checkboxen.
- **„Zu den Wohnungen“ in der Fehlermeldung (BUG-6, Rahmen von PROJ-2):** Steht der Nutzer schon auf `/wohnungen`, lädt der Link die Liste über „Erneut versuchen“ neu. Bisher blieb er wegen der EC-1-Sperre wirkungslos.
