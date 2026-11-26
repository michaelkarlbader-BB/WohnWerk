# PROJ-4 — Technischer Entwurf: Abschreibungsplan

> Der technische Entwurf (das WIE). Zwei Leser: der Product Owner (gibt frei) und `/build` (setzt danach um). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.

## Überblick in einem Absatz

PROJ-4 füllt die Registerkarte „Abschreibungsplan“ im Wohnungs-Detail (PROJ-3). Es braucht **keine neue Tabelle**: Sechs zusätzliche Angaben kommen als Spalten an die bestehende Wohnung (Erwerbsart, Fertigstellung, Bemessungsgrundlage laut Kostenabrechnung, Bauantrag, Baubeginn, Wechseljahr). Sie werden wie alles andere mit „Speichern“ der Wohnung in derselben Transaktion gespeichert, mit Versionsprüfung und Konflikterkennung aus PROJ-3. Der **Plan selbst wird nie gespeichert**. Eine reine, gründlich getestete Rechenfunktion erzeugt ihn bei jeder Anzeige im Browser aus den aktuellen Formularwerten, auch aus noch ungespeicherten (AC-21). Gerechnet wird in ganzen Cent mit Ganzzahl-Arithmetik. Die Rechenregeln folgen dem Gesetz und dem BMF-Schreiben vom 21.05.2025 zu § 7b. Die Beispiele daraus dienen als Abnahmetests.

## Komponenten-Struktur

```
Wohnungs-Detail (PROJ-3) → Registerkarte „Abschreibungsplan“
+-- Eingaben (bearbeitbar wie die übrigen Registerkarten)                 AC-1, AC-3, AC-4
|   +-- Erwerbsart: ( ) Kauf  ( ) Herstellung als Bauherr                (radio-group)
|   +-- Fertigstellungsdatum                     – nur bei Herstellung
|   +-- Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater  (Betragsfeld)
|   +-- Bauantrag/Bauanzeige gestellt am         – nur bei Sonder-AfA § 7b
|   +-- Baubeginn laut Baubeginnsanzeige         – nur bei degressiv + Herstellung
|   +-- Wechsel zu linear ab Jahr                – nur bei degressiv
|   +-- Nur-Lese-Zeile: AfA-Modell, Sonder-AfA ja/nein, Wohnfläche
|       mit Verweis „ändern unter Kauf & AfA / Allgemein“
+-- Kopf (berechnet)                                                      AC-19, AC-6, AC-15
|   +-- AfA-Beginn (Monat/Jahr, „Übergang“ bzw. „Fertigstellung“)
|   +-- Bemessungsgrundlage + Herkunft („errechnet aus Kauf & AfA“ /
|   |   „laut Kostenabrechnung/Steuerberater“)
|   +-- bei § 7b: § 7b-Bemessungsgrundlage und Höchstwert × Wohnfläche
+-- Hinweise (gelb, je Fall eine Zeile)                                   AC-16, AC-24, AC-25, EC-4
+-- Vorschlag „Wechsel zu linear lohnt ab <Jahr>“ + [Übernehmen]         AC-13
+-- Fehlende Angaben → grauer Hinweis „Für den Abschreibungsplan fehlen: …“ AC-22, EC-3
+-- Plan-Tabelle (ab md)                                                  AC-19, AC-20
|   Jahr · Monate · AfA · Sonder-AfA § 7b · Summe · für Anlage V ·
|   Restwert 31.12. · [mein Anteil (x %) · Anlage V]                       AC-18
|   Zeilen-Kennzeichen: „ab hier linear“, „geplant“, aktuelles Jahr hervorgehoben
|   Zeile „bisher abgeschrieben bis Ende <Vorjahr>“
+-- Plan-Liste (unter md): Jahr · Summe · für Anlage V · Restwert;
    Tippen klappt die Zeile auf und zeigt alle Werte des Jahres          AC-23
```

- **Live-Berechnung (AC-21):** Die Registerkarte liest die nötigen Formularwerte über `useWatch` (Kauf & AfA, Wohnfläche, Eigentum, Verkauf und die eigenen sechs Felder). Daraus macht sie die Eingabe für die Rechenfunktion. Ein Wert, der sich gerade nicht lesen lässt, zum Beispiel ein halb getippter Betrag, gilt als fehlend: Dann erscheint der Fehlt-Hinweis und keine falsche Tabelle.
- **„Übernehmen“ (AC-13)** schreibt das vorgeschlagene Jahr in das Formularfeld „Wechsel zu linear ab Jahr“ und markiert die Wohnung als „ungespeichert“. Gespeichert wird erst mit „Speichern“.
- **Aktuelles Jahr (AC-20):** Die Zeile wird beim ersten Anzeigen der Registerkarte in den sichtbaren Bereich gescrollt, danach nicht erneut, damit der Nutzer beim Tippen nicht springt.
- **Felder ausblenden und leeren (AC-1, AC-4):** Die Oberfläche blendet Felder aus, die nicht gelten. Geleert werden sie erst beim Speichern, und zwar im Schema. So geht beim Hin- und Herschalten vor dem Speichern nichts verloren.
- **Validierungsfehler** auf dieser Registerkarte nutzen den Mechanismus von PROJ-3: Feldfehler unter dem Feld, die Registerkarte bekommt ein rotes „!“, und das Formular springt zur ersten Registerkarte mit Fehler.
- **Gestaltung:** Retro-Tabelle wie in der Hausgeld-Historie, Beträge rechtsbündig in deutscher Schreibweise. Hinweise nutzen den Stil der Meldungen aus `docs/design-system.md` (gelb = Hinweis), keine neue Farbe.

## Code-Struktur

PROJ-4 liegt im bestehenden Feature-Ordner **`src/features/wohnungen/`**. Eingaben, Formular, Speichern und Registerkarte gehören zur Wohnung. Ein eigener Ordner würde einen Importkreis zwischen Detail und Registerkarte erzeugen. Die Rechenfunktion hat eine **eigene Eingabe-Schnittstelle** und kennt die Wohnungs-Typen nicht. So lässt sie sich später (Anlage-V-Übersicht) unverändert wiederverwenden.

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten / genutzte Module |
| --- | --- | --- |
| `src/features/wohnungen/abschreibung.rules.ts` **(neu)** | Reine Rechenfunktion `abschreibungsplan(eingabe, stichtag)` → Ergebnis (siehe „Rechenregeln“): Kopfwerte, Zeilen, Vorschlag Wechseljahr, „bisher abgeschrieben“, Hinweise (Codes) oder „fehlt: …“. Außerdem Konstanten (Sätze, Nutzungsdauern, § 7b-Zeiträume und -Grenzen), Hinweistexte, „Anlage V“-Aufrundung | keine (nur Typ-Importe) |
| `src/features/wohnungen/abschreibung.schema.ts` **(neu)** | Nur die Umwandlung Formularwerte → Eingabe der Rechenfunktion (`planEingabeAusFormular`); ungültige oder halb getippte Werte gelten als fehlend | `wohnung.schema` (Betrags-/Datumslesen, Formulartyp), `wohnung.rules` (Bemessungsgrundlage, Typen), `abschreibung.rules` |
| `src/features/wohnungen/wohnung.schema.ts` *(geändert)* | `WohnungFormular`, `leeresFormular`, `alsFormular` und `wohnungSchema` um die sechs Felder erweitern: Eingaberegeln (Formular **und** Server), Querprüfungen von AC-3, Leeren nicht geltender Felder (AC-4). Importiert **nicht** aus `abschreibung.*` (kein Importkreis) | wie bisher |
| `src/features/wohnungen/wohnung.rules.ts` *(geändert)* | `WohnungEingabe` um die sechs Felder erweitern; Typ `Erwerbsart` | wie bisher |
| `src/features/wohnungen/wohnung.data.ts` *(geändert)* | neue Spalten lesen (`zeileZuWohnung`) und schreiben (`speicherArgumente`) | wie bisher |
| `src/features/wohnungen/components/register-abschreibungsplan.tsx` *(ersetzt)* | Eingaben, Kopf, Hinweise, Vorschlag, Fehlt-Hinweis; ruft die Rechenfunktion mit den beobachteten Formularwerten und dem Stichtag | shadcn `radio-group`, `input`, `button`; `formular-feld`, `betrag-feld`; schema, rules |
| `src/features/wohnungen/components/abschreibungsplan-tabelle.tsx` **(neu)** | Tabelle (ab `md`) bzw. aufklappbare Liste (unter `md`), Hervorhebung, Scrollen, Kennzeichen, Spalte „mein Anteil“ | shadcn `table`; `abschreibung.rules` (Formate, Typen) |
| `src/features/wohnungen/components/wohnung-detail.tsx` *(geändert)* | `stichtag` an die Registerkarte geben | — |
| `supabase/migrations/<zeit>_abschreibung.sql` **(neu)** | sechs Spalten + Prüfregeln an `apartments`; `save_apartment` per „create or replace“ um die Spalten erweitern (Signatur unverändert) | — |

Tests liegen neben dem Modul: `abschreibung.rules.test.ts` (Rechenregeln, BMF-Beispiele, Grenzfälle), `abschreibung.schema.test.ts`, `register-abschreibungsplan.test.tsx`. Die bestehenden Tests `wohnung.schema.test.ts`, `wohnung.data.test.ts` und `wohnung-detail.test.tsx` werden um die neuen Felder ergänzt. Der Test des Platzhalters (PROJ-3 AC-15) entfällt.

## Footprint

- **Code und Tests:** siehe Tabelle oben; keine neuen Routen
- **Migrationen, Tabellen, Zugriffsregeln:** eine Migration `…_abschreibung.sql`: sechs Spalten an `apartments` mit Prüfregeln; `public.save_apartment` neu erstellt (gleiche Signatur, Aufrufer-Rechte). Keine neue Tabelle, keine neuen Zugriffsregeln: Die bestehenden Eigentümer- und 2FA-Regeln von `apartments` gelten für die neuen Spalten (ADR-001)
- **Umgebungsvariablen (nur Namen):** keine
- **Pakete:** keine neuen
- **Anbindungen:** Registerkarte im Wohnungs-Detail (PROJ-3); Rahmen-Schnittstelle nur indirekt über das Detail (ungespeichert, Statusleiste); `docs/app-shell.md` unverändert (Registerkarte stand dort schon)

## Qualität und Fehlerverhalten

| AC/EC | Bedingung und Grenze | Mechanismus | Geplante Prüfung |
| --- | --- | --- | --- |
| AC-8, AC-9 (Erfolgskriterium 3) | Jahresbeträge ≤ 1 € Abweichung zu BMF-Beispielen bzw. Steuerberater; Plan endet genau bei 0,00 € | Ganzzahl-Rechnung in Cent (BigInt für Produkte), kaufmännische Rundung je Betrag; Restwert stets BMG − Summe; letzte Zeile nimmt den Rest | Unit-Tests mit BMF-Beispiel 7a/7b/7c (Toleranz 1 € je Jahr, weil das BMF auf volle Euro rundet) + Summenprüfung „alle Beträge = BMG“ für jedes Modell |
| AC-12, AC-14 | Restwert-AfA nach Wechsel bzw. nach § 7b | Regeln unten; Betrag einmal festgelegt, dann gleich | Unit-Tests: 7b → 23.390 € ab Jahr 5 (29 Jahre); 7c → 30.725 € in Jahr 5; Wechsel ohne § 7b in Jahr 15 |
| AC-21 | Plan aktualisiert sich ohne Speichern | Berechnung im Browser aus `useWatch`-Werten; ≤ 50 Zeilen, keine Serverrunde | Komponententest: Wert ändern → Tabelle ändert sich |
| AC-2 / PROJ-3 AC-30 | Konflikt beim gleichzeitigen Bearbeiten | unverändert: Versionsnummer in `save_apartment` | bestehender Integrationstest, ergänzt um ein neues Feld |
| AC-27 | Protokolle ohne Beträge | keine neue Protokollstelle; die Rechenfunktion protokolliert nicht; Speichern nutzt die bestehende Action mit Code-only-Protokoll | Code-Review in `/qa` |
| EC-5, EC-7 | Änderungen wirken rückwirkend | nichts gespeichert, jede Anzeige rechnet neu | Unit-Test |
| EC-6 | keine negativen Werte | jeder Betrag wird auf den Restwert begrenzt; Schleife endet bei Restwert 0 und spätestens nach 120 Jahren (Schutz vor Endlosschleife) | Unit-Tests mit BMG 1 Cent, 1,00 €, Höchstbetrag |

**Fehlerarten an den Schnittstellen:**

| Art | Verhalten |
| --- | --- |
| Erwartete Ablehnung beim Speichern (AC-3) | wie PROJ-3: Action gibt `{ ok: false, code: 'eingabe', … }` zurück, Feldfehler unter dem Feld, Sprung zur Registerkarte „Abschreibungsplan“; Datenbank-Prüfregeln als zweite Linie → Code `ungueltig` |
| Unvollständige oder unlesbare Eingaben für den Plan | kein Fehler, sondern Ergebnis „fehlt: <Felder>“ → grauer Hinweis (AC-22) bzw. „Verkauf vor AfA-Beginn“ (EC-3) |
| Fachliche Unstimmigkeit | kein Fehler, sondern Hinweis-Code im Ergebnis → gelber Hinweis (AC-24, AC-16, EC-4) |
| Unerwarteter Fehler in der Rechenfunktion | wirft weiter zur Fehlergrenze des Rahmens („Hier ist etwas schiefgelaufen.“). Die Funktion ist für jede gültige Eingabe total; Ziel ist, dass das nie passiert (Tests) |
| Keine Verbindung beim Speichern | unverändert PROJ-3 (EC-3 dort) |

## Datenmodell

**Neue Spalten an Wohnung (`apartments`)**, alle optional außer der Erwerbsart:

| Angabe | Spalte | Typ und Regeln |
| --- | --- | --- |
| Erwerbsart | `acquisition_type` | eines von: `kauf`, `herstellung`; Pflicht, Standard `kauf` |
| Fertigstellungsdatum | `completion_date` | Datum; nur bei `herstellung` (sonst leer); Jahr 1800 bis aktuelles Jahr + 3 (Schema), Datenbank 1800–2200 |
| Bemessungsgrundlage laut Kostenabrechnung/Steuerberater | `building_basis_cents` | ganze Cent, > 0 und ≤ 99.999.999.999 |
| Bauantrag/Bauanzeige gestellt am | `building_application_date` | Datum; nur bei Sonder-AfA § 7b; nicht nach dem AfA-Beginn (Fertigstellung bzw. Übergang) |
| Baubeginn laut Baubeginnsanzeige | `construction_start_date` | Datum; nur bei AfA-Modell degressiv **und** `herstellung`; nicht vor dem Bauantrag, nicht nach der Fertigstellung |
| Wechsel zu linear ab Jahr | `linear_switch_year` | Ganzzahl; nur bei AfA-Modell degressiv; > Jahr des AfA-Beginns; bei § 7b ≥ Jahr des AfA-Beginns + 4; Datenbank 1800–2200 |

- **Datenbank-Prüfregeln (zweite Linie):** Erwerbsart aus der Liste; die bedingten Felder nur unter ihrer Bedingung (Fertigstellung ↔ Herstellung, Bauantrag ↔ § 7b, Baubeginn ↔ degressiv und Herstellung, Wechseljahr ↔ degressiv); Betrag > 0; Datum-Reihenfolgen Bauantrag ≤ Baubeginn ≤ Fertigstellung, soweit gesetzt. Die Regeln, die vom aktuellen Jahr oder vom AfA-Beginn abhängen, prüft nur das Schema, weil Prüfregeln in der Datenbank unveränderlich sein müssen.
- **Bestehende Wohnungen:** bekommen `kauf` und sonst leere Werte. Dadurch ist keine Datenübernahme nötig.
- **Zugriff:** wie die Wohnung (ADR-001). Löschen mit Wohnung bzw. Konto (PROJ-3 AC-29, AC-33).
- **Aufbewahrung:** wie die Wohnung, also bis der Nutzer die Wohnung oder sein Konto löscht.
- **Personenbezug:** keine neuen Kategorien; Beträge und Daten zur eigenen Wohnung des Nutzers.

**Berechnet, nicht gespeichert:** der gesamte Plan mit Kopf, Zeilen, Vorschlag und Hinweisen.

### Rechenregeln (in `abschreibung.rules.ts`)

**Eingabe der Rechenfunktion:** AfA-Modell · Sonder-AfA ja/nein · Erwerbsart · Übergang · Fertigstellungsdatum · Baujahr · Bemessungsgrundlage errechnet (PROJ-3-Funktion `bemessungsgrundlageCent`) · Bemessungsgrundlage laut Kostenabrechnung · Wohnfläche in Hundertstel m² · Bauantrag · Baubeginn · Kaufdatum · Verkaufsdatum · Wechseljahr · Eigentumsform und eigener Anteil in Hundertstel % · Stichtag (heute, Europe/Berlin, vom Server wie in PROJ-3).

1. **Fehlende Angaben (AC-22):** Es fehlen AfA-Modell, AfA-Beginn (Übergang bei Kauf, Fertigstellung bei Herstellung) oder Bemessungsgrundlage (bei Kauf: Wert laut Kostenabrechnung, sonst errechnet; bei Herstellung nur der Wert laut Kostenabrechnung). Ergebnis ist dann „fehlt“ mit den Feldnamen. Liegt das Verkaufsdatum vor dem AfA-Beginn, lautet das Ergebnis „Verkauf vor AfA-Beginn“ (EC-3).
2. **Zeitraum (AC-5, AC-7, AC-17):** Das erste Jahr ist das Jahr des AfA-Beginns, mit Monaten = 13 − Beginnmonat. Bei Verkauf ist das letzte Jahr das Verkaufsjahr, mit Monaten = Verkaufsmonat (im selben Jahr wie der Beginn: Verkaufsmonat − Beginnmonat + 1). Sonst läuft der Plan, bis der Restwert 0 ist. Die Planjahre werden ab 1 gezählt.
3. **Typisierte Nutzungsdauer (ND):** linear 3 % → 33 Jahre · 2,5 % → 40 · 2 % → 50. Bei degressiv richtet sie sich nach dem Fertigstellungsjahr (Fertigstellungsdatum, sonst Baujahr): ab 2023 → 33, 1925–2022 → 50, vor 1925 → 40; fehlt beides → 33.
4. **Betrag mit Monaten:** Jahresbetrag × Monate ÷ 12, auf ganze Cent kaufmännisch gerundet. Jeder Betrag ist auf den verbleibenden Restwert begrenzt.
5. **Linear ohne § 7b (AC-10):** BMG × Satz je Jahr.
6. **Degressiv ohne § 7b (AC-11):** 5 % × Restwert zum Ende des Vorjahres; im ersten Jahr × Monate ÷ 12.
7. **Wechsel (AC-12):** Ab dem Wechseljahr W gilt ein fester Jahresbetrag A = Restwert Ende W−1 ÷ (ND − Anzahl Planjahre vor W), kaufmännisch auf Cent. Ist der Nenner ≤ 1, wird der ganze Restwert abgeschrieben. Im Verkaufsjahr gilt A × Monate ÷ 12. Das letzte Jahr nimmt den Rest. Liegt W nach dem Planende oder nach dem Verkaufsjahr, gilt EC-4: durchgehend degressiv, mit Hinweis.
8. **Sonder-AfA § 7b (AC-14 bis AC-16):**
   - Zeitraum nach Bauantrag: 1.9.2018–31.12.2021 → Höchstwert 2.000 €/m², Baukostengrenze 3.000 €/m², Sonder-AfA nur in Kalenderjahren ≤ 2026. 1.1.2023–30.9.2029 → 4.000 bzw. 5.200 €/m². Anderes Datum, z. B. 2022 (EC-8): keine Sonder-AfA, Hinweis.
   - Keine Sonder-AfA mit Hinweis bei fehlendem Bauantrag oder fehlender Wohnfläche oder wenn BMG ÷ Wohnfläche > Baukostengrenze. Die Prüfung erfolgt in Cent und Hundertstel m² ohne Division: BMG × 100 > Grenze-Cent × Wohnfläche-Hundertstel.
   - § 7b-BMG = min(BMG, Höchstwert-Cent × Wohnfläche-Hundertstel ÷ 100).
   - Planjahre 1–4 (bis zum Verkaufsjahr): Sonder-AfA = 5 % der § 7b-BMG, volle Höhe ohne Monate, begrenzt auf den Restwert.
   - Reguläre AfA in den Planjahren 1–4: linear = Satz × volle BMG (× Monate ÷ 12). Degressiv = 5 % × „degressiver Buchwert“ = BMG − Summe der bisherigen **regulären** AfA, also ohne Sonder-AfA (BMF-Beispiel 7c).
   - Ab Planjahr 5: linear = fester Betrag Restwert Ende Jahr 4 ÷ (ND − 4), wie in Regel 7. Degressiv = 5 % × Restwert (BMG − alle bisherigen Abschreibungen). Mit Wechseljahr (≥ Jahr 5) gilt Regel 7 auf diesem Restwert.
9. **Vorschlag Wechseljahr (AC-13):** nur bei degressiv ohne gesetztes Wechseljahr. Es ist das erste Planjahr k ≥ 2 (bei § 7b ≥ 5), in dem Restwert ÷ (ND − (k−1)) > 5 % × Restwert ist, also ND − (k−1) < 20, und das noch im Plan liegt. Bei ND 33 ist das Planjahr 15.
10. **Zeilenwerte:** Summe = AfA + Sonder-AfA · „für Anlage V“ = Summe in Cent auf volle Euro aufgerundet (AC-9) · Restwert 31.12. = BMG − Summe aller Beträge bis einschließlich dieses Jahres. Bei Miteigentum: mein Anteil = Summe × Anteil-Hundertstel ÷ 10.000 kaufmännisch auf Cent, Anlage V davon aufgerundet (AC-18). „Geplant“ = Jahr > Stichtagsjahr. „Bisher abgeschrieben“ = Summe der Jahre < Stichtagsjahr (EC-1: 0,00 €).
11. **Hinweise (AC-24, AC-25, EC-4, AC-16)** als feste Codes mit festen Texten. Fertigstellungsjahr = Jahr des Fertigstellungsdatums, sonst Baujahr. Ohne Fertigstellungsjahr entfallen die Hinweise, die es brauchen.
    - `satz_3_vor_2023` – linear 3 % bei Fertigstellung vor 2023
    - `satz_2_vor_1925` – linear 2 % bei Fertigstellung vor 1925
    - `satz_2_5_ab_1925` – linear 2,5 % bei Fertigstellung ab 1925
    - `degressiv_kauf` – degressiv bei Kauf: Übergang nicht im Fertigstellungsjahr oder Kaufdatum außerhalb 1.10.2023–30.9.2029
    - `degressiv_herstellung` – degressiv bei Herstellung: Baubeginn fehlt oder liegt außerhalb 1.10.2023–30.9.2029
    - `sonder_kauf_nicht_neu` – § 7b bei Kauf: Übergang nicht im Fertigstellungsjahr
    - `baujahr_abweichend` – Baujahr und Jahr des Fertigstellungsdatums weichen ab
    - `sonder_*` – je ein Code für die AC-16-Gründe (Bauantrag fehlt, Wohnfläche fehlt, Bauantrag außerhalb der Zeiträume, Baukostenobergrenze überschritten)
    - `wechsel_ausserhalb` – EC-4
    - `sonder_pruefung_fest` – fester Text AC-25, immer bei § 7b
    
    Die Texte stehen als Konstanten in `abschreibung.rules.ts` und werden in `/build` aus der Spec übernommen.

## Abläufe und Zugriff

```
Registerkarte anzeigen (Browser, ohne Serverrunde)
- Formularwerte (useWatch) → planEingabeAusFormular → abschreibungsplan(…, stichtag)
- Ergebnis „fehlt“ / „Verkauf vor Beginn“ / Plan mit Hinweisen anzeigen

Speichern (unverändert der PROJ-3-Ablauf: Server Action → save_apartment, eine Transaktion)
- Zugang prüfen; wohnungSchema (inkl. neue Felder und Querprüfungen, Stichtag vom Server)
- nicht geltende Felder werden im Schema geleert (AC-4)
- save_apartment schreibt die sechs Spalten mit; Version, Konflikt, Wiederholung wie PROJ-3
- Ergebnis-Codes unverändert (ok | konflikt | nicht_gefunden | … | ungueltig)

Wohnung laden (Server, unverändert) – liest die sechs Spalten mit

Abgelehnt immer, wenn: nicht angemeldet, 2FA eingerichtet aber zweite Stufe fehlt,
fremde oder nicht existierende Wohnung (bestehende Zugriffsregeln von apartments).
```

## Abhängigkeiten (Pakete)

- keine neuen

## Einstellungen, die du selbst machst

- keine – die Migration läuft beim `/build` ins Dev-Projekt und bei `/deploy` ins Prod-Projekt.

## Technische Entscheidungen

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| Neue Eingaben als **Spalten an `apartments`**, keine eigene Tabelle | 1:1 zur Wohnung; Speichern, Version, Zugriffsregeln und Löschen von PROJ-3 gelten ohne Zusatzaufwand | Tabelle „AfA-Angaben“ je Wohnung | Wohnungs-Tabelle wird breiter; Änderungen an `save_apartment` nötig | 2026-11-26 |
| `save_apartment` per „create or replace“ in neuer Migration erweitern, Signatur gleich | Die Funktion nimmt die Stammdaten schon als Objekt entgegen; nur die Spaltenlisten bei Anlegen/Ändern wachsen; bestehende Migrationen bleiben unberührt | Eigene Speicherfunktion für die AfA-Angaben | Funktion muss mit PROJ-3-Stand übereinstimmen (die Migration baut auf `…_wohnung_wiederholung.sql` auf) | 2026-11-26 |
| Plan wird **nie gespeichert**, sondern bei jeder Anzeige im Browser berechnet | Datenmodell „Berechnet, nicht gespeichert“; Änderungen wirken sofort und rückwirkend (EC-5, EC-7); Live-Anzeige ohne Speichern (AC-21); ≤ 50 Zeilen sind trivial schnell | Plan auf dem Server berechnen und speichern | Rechenregeln laufen im Browser – sie sind rein und getestet, Ergebnis ist reine Anzeige | 2026-11-26 |
| Rechenfunktion mit **eigener Eingabe-Schnittstelle**, unabhängig von `WohnungEingabe` | Später (Anlage-V-Übersicht, Export) wiederverwendbar; testbar ohne Formular | Direkt auf Formular-/Wohnungstypen rechnen | Eine Umwandlungsfunktion (`planEingabeAusFormular`) mehr | 2026-11-26 |
| Ganzzahl-Rechnung in Cent mit BigInt für Produkte, kaufmännische Rundung je Betrag, Restwert = BMG − Summe | Erfolgskriterium 3; keine Rundungsdrift; Plan endet exakt bei 0 | Dezimal-Bibliothek | Rundungsdifferenzen zum Steuerberater ≤ 1 € je Jahr möglich, wenn er anders rundet | 2026-11-26 |
| Rechenregeln nach § 7 Abs. 5a Satz 8 und § 7a Abs. 9 EStG gemäß **BMF-Schreiben vom 21.05.2025** (Rn. 63–66, Beispiel 7); dessen Beispiele sind Abnahmetests | Amtliche Auslegung mit Zahlenbeispielen, auch für degressiv + § 7b | Eigene Auslegung (z. B. 3 % vom Restwert) | Bei geänderter Verwaltungsauffassung müssen Konstanten/Regeln nachgezogen werden | 2026-11-26 |
| Restwert-AfA als **einmal festgelegter gleicher Jahresbetrag**, letzte Zeile nimmt den Rest | „gleiche Jahresbeträge“ (§ 7 Abs. 5a Satz 7); BMF rechnet ab Jahr 5 einen festen Betrag | Jedes Jahr Restwert ÷ Restjahre neu | Letzter Betrag kann um wenige Cent abweichen | 2026-11-26 |
| Anteiliges erstes Jahr zählt bei „abgelaufene Jahre“ als volles Jahr | Der § 7b-Begünstigungszeitraum besteht aus vier Kalenderjahren (BMF: 33 − 4 = 29); einheitlich auch für den Wechsel | Monatsgenaue Restnutzungsdauer | Offene Frage in der Spec: mit dem Steuerberater abgleichen | 2026-11-26 |
| Code im Feature-Ordner `src/features/wohnungen/` statt eigenem Ordner | Registerkarte, Formular und Speichern gehören zur Wohnung; ein eigener Ordner erzeugte einen Importkreis Detail ↔ Registerkarte | `src/features/abschreibung/` | Der Ordner wächst; Abgrenzung über Dateinamen `abschreibung.*` | 2026-11-26 |
| Feldregeln der neuen Felder in `wohnung.schema`, `abschreibung.schema` nur für die Umwandlung (korrigiert bei `/tasks`) | Vermeidet einen Importkreis zwischen den beiden Schema-Modulen | Regeln in `abschreibung.schema` | `wohnung.schema` wächst weiter | 2026-11-26 |
| Felder werden beim Speichern im Schema geleert, nicht beim Umschalten | Hin- und Herschalten vor dem Speichern verliert keine Eingaben; Datenbank-Prüfregeln erzwingen das Ergebnis | Sofort leeren in der Oberfläche | — | 2026-11-26 |

Tragend ist die **Auslegung der Rechenregeln**. Sie bestimmt die Zahlen in der Steuererklärung. Unsicherheit besteht nur bei der Zählweise eines anteiligen ersten Jahres (Offene Frage in der Spec). Eine Änderung später kostet wenig, weil der Plan nie gespeichert wird: Es reicht, die Regel anzupassen und die Tests nachzuziehen. Keine Datenmigration. Das Datenmodell ist eine kleine, rückwärtskompatible Erweiterung. ADR-001 wird befolgt, nicht geändert.

**Reihenfolge beim Bau:** PROJ-4 baut auf dem Code von PROJ-3 auf, der noch auf `feat/PROJ-3-wohnungen` liegt (In Review). Der Branch `feat/PROJ-4-abschreibungsplan` entsteht deshalb nach dem Merge von PROJ-3 von `main`, oder vorher von `feat/PROJ-3-wohnungen` aus.

## Offene Fragen

- keine technischen; fachlich siehe Spec (Zählweise anteiliges erstes Jahr)

## Umsetzungsnotizen (`/build`, 2026-11-26)

Abweichungen und Ergänzungen gegenüber dem Entwurf, damit `/qa` sie kennt:

- **Zweite Migration `20261126130000_abschreibung_pruefregeln.sql`:** Die Prüfregeln „Baubeginn nur bei degressiv + Herstellung“ und „Wechseljahr nur bei degressiv“ ließen Werte durch, wenn kein AfA-Modell gesetzt war (Vergleich mit NULL ergibt NULL, eine Prüfregel mit NULL gilt als erfüllt). Korrigiert mit `is not distinct from`. Beide Migrationen sind im Dev-Projekt eingespielt.
- **Regel 4 ergänzt:** Rundet der Betrag eines vollen Jahres (12 Monate, kein Verkaufsjahr) auf 0 Cent, wird der Restwert in diesem Jahr ganz abgeschrieben. Sonst endet ein Plan mit sehr kleiner Bemessungsgrundlage nie (EC-6).
- **Regel 7 präzisiert:** Bei festen gleichen Jahresbeträgen (nach Wechsel bzw. linear nach § 7b) nimmt das letzte Jahr der Restnutzungsdauer (Planjahr = Nutzungsdauer) den ganzen Rest. So entsteht kein zusätzliches Jahr mit wenigen Cent Rundungsrest.
- **Zusätzlicher Hinweis-Code `sonder_nach_2026`:** Bauantrag 1.9.2018–31.12.2021 und AfA-Beginn nach 2026 → keine Sonder-AfA (§ 52 Abs. 15a EStG), mit Hinweis wie die übrigen AC-16-Gründe.
- **Degressiv ohne Wechseljahr** läuft laut Entwurf bis zur Grenze von 120 Planjahren. Die Tabelle hat dann 120 Zeilen, der Vorschlag „Wechsel zu linear lohnt ab …“ steht darüber und ist in der Tabelle markiert.
- **Ausgeblendete Felder werden nicht geprüft:** Sie werden beim Speichern ohnehin geleert (AC-4). Ein Wert in einem ausgeblendeten Feld blockiert das Speichern also nie.
- **Bauantrag und Baubeginn** haben dieselbe Jahresgrenze wie das Fertigstellungsdatum (1800 bis aktuelles Jahr + 3), damit die Datenbank-Grenze 1800–2200 nie als „ungueltig“ ankommt.
- **`bemessungAusFormular`** ist unverändert von `register-kauf-afa.tsx` nach `wohnung.schema.ts` umgezogen (Architekturregel `pure-rules`: `.schema`-Module dürfen keine Komponenten importieren). `gueltigesDatum` wird dort exportiert.
- **Plan-Tabelle** nutzt das Retro-Tabellenmuster der Hausgeld-Historie (einfache Tabelle mit erhabenen Spaltenköpfen) statt der shadcn-`table`-Hülle. Gleiches Aussehen, keine Überschreibungen nötig.
- **Abnahmezahlen** (BMF-Schreiben 21.05.2025, Beispiel 7; EStH 2025 Anhang 1 IV): Teil 1 HK 807.500 €, 323 m², § 7b-BMG 646.000 €, linear 2 %, ab Jahr 5 613.700 ÷ 46. Teil 2 Fertigstellung 2026, linear 3 %, Sonder-AfA nur 2026, ab Jahr 5 678.300 ÷ 29. Teil 3 1.000.000 €, 250 m², Fertigstellung 1.1.2025, degressiv: 42.869 € in Jahr 4, 30.725 € in Jahr 5. Das BMF rundet auf volle Euro, die Tests erlauben 1 € je Jahr.
