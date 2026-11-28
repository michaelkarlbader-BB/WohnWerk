# Datenmodell

> Die app-weite Übersicht, **welche Daten das Produkt speichert und wie sie zusammenhängen** – der gemeinsame Bauplan, an dem sich die Tabellen jedes Features orientieren.
>
> - Erstellt von `/init` (erster Gesamtentwurf: Entitäten und Beziehungen), 2026-11-02.
> - Verfeinert von `/architecture`, sobald ein Feature entworfen wird.
> - **Flughöhe:** Entitäten, Beziehungen und Eigentum stehen hier (Produktebene). Spaltentypen, Indizes und konkrete Fremdschlüssel werden pro Feature in dessen `design.md` entschieden – nicht hier.

## Entitäten

| Entität | Was sie darstellt | Gehört / sichtbar für |
|--------|--------------------|---------------------------|
| Profil | Das Konto eines Vermieters (optionaler Anzeigename; Login-Daten verwaltet Supabase Auth) | nur der Nutzer selbst |
| Freigabeliste | E-Mail-Adressen, die sich registrieren dürfen (PROJ-1) | nur der Betreiber, im Supabase-Dashboard – kein Zugriff aus der App |
| Fehlversuch | Fehlgeschlagener Anmeldeversuch je E-Mail für die Sperre (PROJ-1), nach 24 h gelöscht | niemand direkt; nur Prüf-/Zählfunktionen |
| Wachhalter-Puls | Eine einzige feste Zeile je Supabase-Projekt, die der Wachhalter täglich liest, damit Supabase das Projekt als aktiv sieht (PROJ-11); keine Nutzerdaten. Protokoll und Fehlerzähler des Wachhalters liegen nicht in der Datenbank, sondern bei GitHub Actions | niemand direkt; nur die Wachhalter-Funktion |
| Wohnung | Eine vermietete Eigentumswohnung mit Objekt-, WEG-, Kauf-, Verkaufs- und AfA-Eingaben (Kaufpreis, Grundanteil in € oder %, Nebenkosten, Modell, Sonder-AfA ja/nein; ab PROJ-4 zusätzlich Erwerbsart Kauf/Herstellung, Fertigstellungsdatum, Bemessungsgrundlage laut Kostenabrechnung, Bauantrag, Baubeginn, Wechseljahr degressiv → linear) und Eigentumsform; die WEG (Wohnanlage, Verwaltung mit Ansprechpartner) ist eine Angabe an der Wohnung, keine eigene Entität; mit Verkaufsdatum gilt sie als verkauft, bleibt aber erhalten | der Eigentümer-Nutzer |
| Miteigentümer | Eine Person mit Eigentumsanteil an einer Wohnung (Name, %) – nur zur Information | über die Wohnung |
| Hausgeld-Vorauszahlung | Monatliches Hausgeld einer Wohnung ab einem Datum (laut Wirtschaftsplan) | über die Wohnung |
| Jahresabrechnung | Ergebnis der WEG-Abrechnung je Wirtschaftsjahr (Nach-/Rückzahlung, Zahlungsdatum, optional Rücklagenzuführung und umlagefähige Kosten) | über die Wohnung |
| Mieter | Eine Person (Anrede, Vor- und Nachname, Telefon, E-Mail, optionale weitere Anschrift z. B. nach dem Auszug, Notiz) – kein Geburtsdatum, keine Bankverbindung; gleiche Namen erlaubt | der Nutzer |
| Mietvertrag | Ein Vertrag über eine Wohnung mit Laufzeit (Mietbeginn/-ende), eigenem Vermietungszeitraum („von mir vermietet ab/bis“, für vermietet gekaufte oder verkaufte Wohnungen), Vertragsart (Standard/Staffel/Index mit optionalem Index-Ausgangswert), Kaution (Betrag, Art, Eingang, Kautionskonto, Rückzahlung) und Notiz (PROJ-6) | der Nutzer, über die Wohnung |
| Vertragspartei | Verknüpft einen Mieter mit einem Mietvertrag (Reihenfolge wie erfasst) | über den Vertrag |
| Mietbestandteil | Ein Monatsbetrag eines Vertrags (Kaltmiete, BK- oder HK-Vorauszahlung bzw. -Pauschale, Zuschlag) **ab Vermietungsbeginn** – oder ab einer Mietanpassung, die ihn hinzufügt (PROJ-7); spätere Beträge entstehen über Mietanpassungen | über den Vertrag |
| Mietanpassung | Dokumentierte Änderung ab einem Gültig-ab-Datum mit Grund und optionalem Indexstand; enthält je betroffenem Mietbestandteil den **neuen** Betrag oder „entfällt“ und kann Bestandteile hinzufügen (PROJ-7). Der alte Betrag wird nicht gespeichert, sondern berechnet; vorab hinterlegte Staffeln sind geplante Anpassungen; höchstens eine je Vertrag und Datum | über den Vertrag |
| Darlehen | Ein Kredit mit Bank, Betrag, Auszahlung, Zins, Rate und Zinsmethode; die Art des Verteilschlüssels (Fläche, Kaufpreis, fest) gilt je Darlehen | der Nutzer |
| Darlehensereignis | Sondertilgung, Zins- oder Ratenänderung ab einem Datum | über das Darlehen |
| Restschuld-Stichtag | Restschuld laut Bank zu einem Datum (Ankerpunkt) | über das Darlehen |
| Darlehenszuordnung | Verknüpft ein Darlehen mit einer Wohnung und ihrem Anteil | über das Darlehen |

**Berechnet, nicht gespeichert:** aktuelles Hausgeld, „verkauft“, Bemessungsgrundlage (PROJ-3), Abschreibungsplan, Tilgungsplan, aktuelle Restschuld, aktuelle Miete bzw. Miete an jedem Tag, alter Betrag und Status (geplant/wirksam) einer Mietanpassung (PROJ-7), Vertragsstatus (künftig/aktiv/beendet), Vermietungszeitraum, Gesamtmiete, Kautionseinbehalt, „ehemaliger Mieter“ (PROJ-6), aufgeteilte Zins-/Tilgungsbeträge je Wohnung – immer frisch aus den erfassten Daten.

**Später (PROJ-12 bis PROJ-18):** Bankkonto, Kontobuchung (Zuordnung verweist auf eine Wohnung), Betriebskostenabrechnung, Abo, Dokument (Dateianhang an einem Datenobjekt; die Datei liegt im Supabase Storage, nicht in der Datenbank).

## Beziehungen

- Ein Profil besitzt viele Wohnungen, Mieter und Darlehen – alles hängt am Profil; jeder Nutzer sieht nur seine eigenen Daten. Wird das Konto gelöscht, wird alles Abhängige mitgelöscht; bei eingerichteter 2FA sind Daten nur mit zweiter Stufe sichtbar (ADR-001 in `docs/decisions.md`).
- Freigabeliste und Fehlversuche stehen für sich und verweisen auf kein Profil (sie betreffen auch Adressen ohne Konto). Löscht ein Nutzer sein Konto, wird der Freigabelisten-Eintrag seiner E-Mail-Adresse mitgelöscht (PROJ-1 AC-29). Der Wachhalter-Puls steht ebenfalls für sich, ohne Bezug zu Profil oder Nutzerdaten.
- Eine Wohnung hat viele Hausgeld-Vorauszahlungen (je Gültig-ab-Datum eine), höchstens eine Jahresabrechnung je Jahr, keinen oder mehrere Miteigentümer (Anteile zusammen mit dem eigenen Anteil 100 %) und über die Zeit viele Mietverträge (höchstens einer gleichzeitig aktiv).
- Ein Mietvertrag gehört zu genau einer Wohnung und hat einen oder mehrere Mieter (über Vertragspartei); ein Mieter kann über die Zeit mehrere Verträge haben. Je Wohnung überschneiden sich die Vermietungszeiträume zweier Verträge an keinem Tag – daraus folgt „höchstens ein aktiver Vertrag“ (PROJ-6).
- Wohnungen und Mieter, an denen ein Mietvertrag hängt, können nicht gelöscht werden (Löschschutz, PROJ-6); die Kontolöschung entfernt trotzdem alles, weil die Verträge dabei mitgelöscht werden. „Alle meine Daten löschen“ (PROJ-10) muss Verträge vor oder zusammen mit Wohnungen und Mietern löschen.
- Ein Mietvertrag hat viele Mietbestandteile (an jedem Tag höchstens eine Kaltmiete, eine BK- und eine HK-Position, beliebig viele Zuschläge) und Mietanpassungen; eine Anpassung setzt ab ihrem Datum neue Beträge bestehender Bestandteile, lässt Bestandteile (außer der Kaltmiete) entfallen oder fügt neue hinzu. Ein Bestandteil, den eine Anpassung ändert, kann nicht gelöscht werden, solange die Anpassung besteht; Vertrags- und Kontolöschung entfernen trotzdem alles (PROJ-7).
- Ein Darlehen hat viele Ereignisse und Restschuld-Stichtage.
- Darlehen und Wohnungen sind **n:m** über die Darlehenszuordnung verbunden; die Anteile eines Darlehens ergeben zusammen 100 %.

## Diagramm

```
Profil
 ├─ Wohnung ──┬─ Hausgeld-Eintrag
 │            ├─ Miteigentümer
 │            └─ Mietvertrag ──┬─ Vertragspartei ── Mieter
 │                             ├─ Mietbestandteil
 │                             └─ Mietanpassung ── (ändert / fügt hinzu) Mietbestandteil
 ├─ Mieter
 └─ Darlehen ─┬─ Darlehensereignis
              ├─ Restschuld-Stichtag
              └─ Darlehenszuordnung ── Wohnung
```

---

_Lebendes Dokument. Wenn `/architecture` ein Feature entwirft, das eine Entität einführt oder ändert, aktualisiert es zuerst diese Übersicht._
