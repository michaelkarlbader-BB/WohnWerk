# PROJ-4: Abschreibungsplan

## Abhängigkeiten
- Benötigt: PROJ-3 (Wohnungen) – liest die Angaben aus „Kauf & AfA“ (Übergang Nutzen/Lasten, Kaufpreis, Grundanteil, Nebenkosten, Baujahr, AfA-Modell, Sonder-AfA § 7b, angezeigte Bemessungsgrundlage), Wohnfläche, Verkaufsdatum und Eigentum (eigener Anteil); füllt die Platzhalter-Registerkarte „Abschreibungsplan“ (ersetzt PROJ-3 AC-15)
- Benötigt: PROJ-2 (App-Rahmen & Navigation) – Seitenmuster, Statusleiste, Rückfrage bei ungespeicherten Änderungen
- Wird genutzt von: PROJ-10 (Export & Import – die neuen Eingaben gehören zur Wohnung); später eine Anlage-V-Jahresübersicht (noch kein Feature, siehe Offene Fragen)

## User Stories
- Als Kleinvermieter möchte ich je Wohnung einen berechneten Abschreibungsplan mit Jahresbeträgen und Restwert sehen, damit ich die AfA nicht mehr in Excel nachrechnen muss.
- Als Kleinvermieter möchte ich je Jahr den aufgerundeten Betrag für die Anlage V ablesen, damit ich ihn direkt in die Steuererklärung übernehmen kann.
- Als Bauherr in einer Bauherrengemeinschaft möchte ich eine Wohnung als „hergestellt“ erfassen und die Gebäude-Bemessungsgrundlage aus der Kostenabrechnung eintragen, damit der Plan mit den Werten meines Steuerberaters übereinstimmt.
- Als Kleinvermieter mit einem Neubau möchte ich degressive AfA und Sonder-AfA § 7b einschließlich Höchstgrenzen berechnet bekommen, damit ich die Förderung korrekt und vollständig nutze.
- Als Kleinvermieter mit degressiver AfA möchte ich sehen, ab wann sich der Wechsel zur linearen AfA lohnt, und den Wechsel festlegen können, damit der Plan meiner Steuererklärung folgt.
- Als Kleinvermieter möchte ich auf unstimmige AfA-Angaben hingewiesen werden, damit ich Fehler vor der Steuererklärung bemerke.
- Als Miteigentümer möchte ich zusätzlich meinen Anteil an der AfA sehen, damit ich weiß, was in meine Erklärung gehört.

## Außerhalb des Umfangs
- Nachträgliche Anschaffungs-/Herstellungskosten (Modernisierung, Ausbau, anschaffungsnahe Herstellungskosten), die die Bemessungsgrundlage später erhöhen – später per `/refine`
- Korrekturen je Jahr („in der Erklärung tatsächlich angesetzt“) bei abweichenden Vorjahren – später per `/refine`; vorerst Notiz der Wohnung
- Baubeginn als eigenes Datum (Gebäude ohne Baugenehmigungspflicht, Selbstbau ohne Bauantrag)
- Prüfung von Effizienzhaus-40-Standard und 10-jähriger Vermietungspflicht bei § 7b sowie Rückgängigmachung der Sonder-AfA bei Verkauf innerhalb der Frist – nur fester Hinweistext
- Andere Sonderabschreibungen (§ 7h, § 7i Denkmal/Sanierungsgebiet), AfA für Außenanlagen, Einbauküche oder bewegliche Wirtschaftsgüter
- Aufteilung des Gesamtaufwands einer Bauherrengemeinschaft (Grund, Gebäude, sofort abziehbare Werbungskosten) – die Gebäude-Bemessungsgrundlage wird übernommen, nicht hergeleitet
- AfA anderer Miteigentümer
- Jahresübersicht über alle Wohnungen bzw. Anlage-V-Übersicht; AfA-Spalte in der Wohnungsliste – späteres eigenes Feature
- Export/Druck des Plans – PROJ-10
- Ausfüllen oder Übermitteln der Anlage V (Nicht-Ziel laut PRD)

## Acceptance Criteria

### Eingaben auf der Registerkarte „Abschreibungsplan“
- [ ] **AC-1** — Angenommen eine Wohnung ist geöffnet, wenn der Nutzer die Registerkarte „Abschreibungsplan“ bearbeitet, dann kann er die Erwerbsart („Kauf“ – Standard – oder „Herstellung als Bauherr“) und eine „Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater“ erfassen; bei „Herstellung als Bauherr“ zusätzlich das Fertigstellungsdatum; bei Sonder-AfA § 7b zusätzlich „Bauantrag/Bauanzeige gestellt am“; bei AfA-Modell degressiv und „Herstellung als Bauherr“ zusätzlich „Baubeginn laut Baubeginnsanzeige“; bei AfA-Modell degressiv zusätzlich „Wechsel zu linear ab Jahr“. Bauantrag und Baubeginn sind optional und dienen nur den § 7b-Grenzen bzw. den Hinweisen – die AfA beginnt immer erst mit AC-5. Felder, die für die gewählte Kombination nicht gelten, sind ausgeblendet.
- [ ] **AC-2** — Angenommen die Eingaben der Registerkarte werden gespeichert, wenn der Nutzer „Speichern“ wählt, dann werden sie zusammen mit der übrigen Wohnung gespeichert, mit derselben Erfolgsmeldung, Rückfrage bei ungespeicherten Änderungen und Konflikterkennung wie in PROJ-3 (AC-7, AC-30).
- [ ] **AC-3** — Angenommen der Nutzer gibt Werte ein, wenn die Bemessungsgrundlage laut Kostenabrechnung negativ oder 0 ist, das Fertigstellungsdatum außerhalb 1800 bis aktuelles Jahr + 3 liegt, der Bauantrag nach der Fertigstellung (bzw. bei Kauf nach dem Übergang) liegt, der Baubeginn vor dem Bauantrag oder nach der Fertigstellung liegt, das Wechseljahr nicht nach dem ersten Planjahr liegt oder – bei Sonder-AfA § 7b – vor dem fünften Planjahr (erst nach den vier § 7b-Jahren), dann wird nicht gespeichert und das Feld zeigt einen Fehler.
- [ ] **AC-4** — Angenommen der Nutzer stellt die Erwerbsart von „Herstellung als Bauherr“ auf „Kauf“ um oder das AfA-Modell von degressiv auf linear, wenn er speichert, dann werden die nicht mehr geltenden Felder geleert (Fertigstellungsdatum ohne Herstellung; Wechseljahr ohne degressiv; Baubeginn ohne degressiv + Herstellung; Bauantrag ohne § 7b).

### Grundlagen der Berechnung
- [ ] **AC-5** — Angenommen Erwerbsart „Kauf“, wenn der Plan berechnet wird, dann beginnt die AfA im Monat des Übergangs von Nutzen und Lasten; bei „Herstellung als Bauherr“ im Monat der Fertigstellung.
- [ ] **AC-6** — Angenommen eine Bemessungsgrundlage laut Kostenabrechnung/Steuerberater ist erfasst, wenn der Plan berechnet wird, dann rechnet er mit ihr und der Kopf zeigt „laut Kostenabrechnung/Steuerberater“; ist keine erfasst und die Erwerbsart „Kauf“, rechnet er mit der Bemessungsgrundlage aus „Kauf & AfA“ (PROJ-3 AC-14) und zeigt „errechnet aus Kauf & AfA“. Bei „Herstellung als Bauherr“ ist die Bemessungsgrundlage laut Kostenabrechnung Pflicht für den Plan.
- [ ] **AC-7** — Angenommen ein Jahr ist nur teilweise im Plan (erstes Jahr, Verkaufsjahr, letztes Jahr bis Restwert 0), wenn der Jahresbetrag berechnet wird, dann zählt monatsgenau: Beginn- und Verkaufsmonat zählen voll, der Betrag ist Jahresbetrag × Monate / 12; die Spalte „Monate“ zeigt die Anzahl.
- [ ] **AC-8** — Angenommen ein Jahresbetrag wird berechnet, wenn er angezeigt wird, dann ist er kaufmännisch auf ganze Cent gerundet; der Restwert ist stets Bemessungsgrundlage minus Summe aller bisherigen Beträge (AfA und Sonder-AfA), sodass keine Rundungsdifferenz entsteht und der Plan genau bei 0,00 € endet.
- [ ] **AC-9** — Angenommen ein Jahresbetrag (Summe aus AfA und Sonder-AfA) wird angezeigt, wenn die Spalte „für Anlage V“ gefüllt wird, dann steht dort der auf volle Euro aufgerundete Betrag (z. B. 4.120,01 € → 4.121 €).

### Modelle
- [ ] **AC-10** — Angenommen AfA-Modell linear 2 %, 2,5 % bzw. 3 %, wenn der Plan berechnet wird, dann beträgt die AfA je volles Jahr den Prozentsatz der Bemessungsgrundlage, bis der Restwert 0 ist; im letzten Jahr höchstens der verbleibende Restwert.
- [ ] **AC-11** — Angenommen AfA-Modell degressiv § 7 Abs. 5a ohne Wechseljahr und ohne Sonder-AfA, wenn der Plan berechnet wird, dann beträgt die AfA je Jahr 5 % des Restwerts zum Ende des Vorjahres (im ersten Jahr 5 % der Bemessungsgrundlage × Monate / 12); mit Sonder-AfA gilt AC-14.
- [ ] **AC-12** — Angenommen AfA-Modell degressiv mit Wechseljahr, wenn der Plan berechnet wird, dann ist er bis zum Vorjahr degressiv und ab dem Wechseljahr linear mit gleichen Jahresbeträgen = Restwert zum Ende des Vorjahres ÷ Restnutzungsdauer (§ 7 Abs. 5a Satz 8 EStG); Restnutzungsdauer = typisierte Nutzungsdauer (33 Jahre bei Fertigstellung ab 2023, 50 Jahre bei 1925–2022, 40 Jahre vor 1925) minus Anzahl der bisherigen Planjahre (das erste, anteilige Jahr zählt als volles Jahr); das letzte Jahr nimmt den verbleibenden Restwert. Die Zeile des Wechseljahrs ist als „ab hier linear“ gekennzeichnet. Ein Zurück zur degressiven AfA gibt es nicht.
- [ ] **AC-13** — Angenommen AfA-Modell degressiv ohne Wechseljahr, wenn der Plan angezeigt wird, dann ist das erste Jahr markiert, in dem die lineare AfA nach AC-12 höher wäre als die degressive (bei Sonder-AfA frühestens das fünfte Planjahr), mit dem Hinweis „Wechsel zu linear lohnt ab <Jahr>“ und der Schaltfläche „Übernehmen“, die das Wechseljahr ins Formular einträgt (gespeichert wird erst mit „Speichern“); ohne Klick ändert sich nichts.
- [ ] **AC-14** — Angenommen Sonder-AfA § 7b ist gewählt und berechenbar (AC-15), wenn der Plan berechnet wird, dann gibt es im Jahr des AfA-Beginns und in den drei Folgejahren je 5 % der § 7b-Bemessungsgrundlage in voller Höhe (ohne Zwölftelung) zusätzlich zur regulären AfA. Die Sonder-AfA mindert den Restwert, aber in den vier Jahren nicht die reguläre AfA: linear bleibt Prozentsatz × volle Bemessungsgrundlage, degressiv rechnet 5 % vom Restwert ohne Abzug der Sonder-AfA. Ab dem fünften Planjahr gilt § 7a Abs. 9 EStG: linear = Restwert ÷ (typisierte Nutzungsdauer − 4) in gleichen Jahresbeträgen (z. B. 33 − 4 = 29 Jahre), degressiv = 5 % vom Restwert nach Abzug aller bisherigen Abschreibungen (BMF-Schreiben vom 21.05.2025, Beispiel 7). Wird die Wohnung vorher verkauft, endet die Sonder-AfA mit dem Verkaufsjahr.
- [ ] **AC-15** — Angenommen Sonder-AfA § 7b ist gewählt, wenn der Plan berechnet wird, dann gilt je nach Datum des Bauantrags: 1.9.2018–31.12.2021 → Baukostenobergrenze 3.000 €/m², Höchst-Bemessungsgrundlage 2.000 €/m²; 1.1.2023–30.9.2029 → 5.200 €/m² bzw. 4.000 €/m². Die § 7b-Bemessungsgrundlage ist der kleinere Wert aus Gebäude-Bemessungsgrundlage und Höchstwert × Wohnfläche; der Kopf zeigt beide Werte. Bei Bauantrag 1.9.2018–31.12.2021 gibt es Sonder-AfA höchstens bis einschließlich 2026 (§ 52 Abs. 15a EStG); der vierjährige Begünstigungszeitraum für AC-14 verkürzt sich dadurch nicht.
- [ ] **AC-16** — Angenommen Sonder-AfA § 7b ist gewählt, wenn Bauantrag oder Wohnfläche fehlen, der Bauantrag außerhalb beider Zeiträume liegt oder Gebäude-Bemessungsgrundlage ÷ Wohnfläche die Baukostenobergrenze übersteigt, dann wird keine Sonder-AfA berechnet (Spalte zeigt „–“) und ein Hinweis nennt den Grund (z. B. „Baukostenobergrenze überschritten – § 7b nicht möglich“); die reguläre AfA wird trotzdem berechnet.

### Verkauf, Miteigentum
- [ ] **AC-17** — Angenommen die Wohnung hat ein Verkaufsdatum, wenn der Plan berechnet wird, dann endet er im Verkaufsjahr mit AfA bis einschließlich Verkaufsmonat; der Restwert zum Verkauf steht in der letzten Zeile.
- [ ] **AC-18** — Angenommen die Wohnung steht auf Miteigentum (PROJ-3 AC-24), wenn der Plan angezeigt wird, dann rechnet er für die ganze Wohnung und zeigt zusätzlich die Spalte „mein Anteil (x %)“ mit Summe × eigenem Anteil auf Cent gerundet und daneben aufgerundet für die Anlage V; bei Alleineigentum fehlt die Spalte.

### Anzeige
- [ ] **AC-19** — Angenommen alle für den Plan nötigen Angaben liegen vor, wenn der Nutzer die Registerkarte öffnet, dann sieht er oben Erwerbsart, AfA-Beginn, Bemessungsgrundlage mit Herkunft, AfA-Modell, Sonder-AfA, Bauantrag und Wechseljahr und darunter eine Tabelle mit einer Zeile je Jahr: Jahr · Monate · AfA · Sonder-AfA § 7b · Summe · für Anlage V · Restwert 31.12. (ggf. mein Anteil), vom ersten Jahr bis zum Restwert 0 bzw. Verkaufsjahr, mit einer Zeile „bisher abgeschrieben bis Ende <Vorjahr>“.
- [ ] **AC-20** — Angenommen der Plan wird angezeigt, wenn er geladen ist, dann ist die Zeile des aktuellen Jahres hervorgehoben und in den sichtbaren Bereich gescrollt; Jahre nach dem aktuellen Jahr sind als „geplant“ erkennbar.
- [ ] **AC-21** — Angenommen der Nutzer ändert Eingaben auf „Kauf & AfA“, „Allgemein“ (Wohnfläche), „Eigentum“ oder „Abschreibungsplan“, wenn er zur Registerkarte „Abschreibungsplan“ wechselt, dann zeigt der Plan sofort das Ergebnis mit den aktuellen, auch noch ungespeicherten Eingaben.
- [ ] **AC-22** — Angenommen es fehlt eine für den Plan nötige Angabe (AfA-Modell; AfA-Beginn – Übergang bzw. Fertigstellung; Bemessungsgrundlage – bei Kauf Kaufpreis und Grundanteil oder Wert laut Kostenabrechnung, bei Herstellung Wert laut Kostenabrechnung), wenn der Nutzer die Registerkarte öffnet, dann sieht er statt der Tabelle den grauen Hinweis „Für den Abschreibungsplan fehlen: <Felder>“; die Eingaben bleiben bearbeitbar.
- [ ] **AC-23** — Angenommen der Nutzer ist am Handy (unter `md`), wenn er den Plan öffnet, dann zeigt die Tabelle nur Jahr · Summe · für Anlage V · Restwert; Tippen auf eine Zeile zeigt alle Werte des Jahres.

### Plausibilitätshinweise (keine Sperre)
- [ ] **AC-24** — Angenommen Modell und Daten passen nicht zusammen, wenn der Plan angezeigt wird, dann wird er trotzdem berechnet und oben steht je Fall ein gelber Hinweis: linear 3 % bei Fertigstellung (Baujahr bzw. Fertigstellungsdatum) vor 2023 · linear 2 % bei Fertigstellung vor 1925 · linear 2,5 % bei Fertigstellung ab 1925 · degressiv bei Kauf, wenn der Übergang nicht im Jahr der Fertigstellung liegt oder der Kauf (Kaufdatum) außerhalb 1.10.2023–30.9.2029 · degressiv bei Herstellung, wenn der Baubeginn laut Baubeginnsanzeige fehlt oder außerhalb 1.10.2023–30.9.2029 liegt · § 7b bei Kauf, wenn der Übergang nicht im Jahr der Fertigstellung liegt · Baujahr (PROJ-3) und Jahr des Fertigstellungsdatums weichen voneinander ab.
- [ ] **AC-25** — Angenommen Sonder-AfA § 7b ist gewählt, wenn der Plan angezeigt wird, dann steht ein fester Hinweis, dass WohnWerk Effizienzhaus-40-Standard (bei Bauantrag ab 2023) und die 10-jährige entgeltliche Vermietung nicht prüft und die Sonder-AfA bei Verstoß rückgängig gemacht wird.
- [ ] **AC-26** — Angenommen es gibt Plausibilitätshinweise, wenn die Wohnungsliste angezeigt wird, dann erscheinen sie dort nicht; der Hinweis „Angaben unvollständig“ der Liste bleibt wie in PROJ-3 AC-18.

### Datenschutz (übernommen aus der Prüfung zu PROJ-3)
- [ ] **AC-27** — Angenommen beim Berechnen, Speichern oder Laden des Plans tritt ein Fehler auf, wenn er protokolliert wird, dann enthält das Protokoll nur Bereich, Datensatz-ID und Fehlerart, keine Beträge oder Daten; die neuen Eingaben unterliegen denselben Zugriffs- und Löschregeln wie die übrige Wohnung (PROJ-3 AC-32, AC-33).

## Edge Cases
- **EC-1** — Angenommen das Fertigstellungsdatum oder der Übergang liegt in der Zukunft (Wohnung wird erst nächstes Jahr fertig), wenn der Plan angezeigt wird, dann wird er vollständig berechnet, alle Jahre sind „geplant“ und die Zeile „bisher abgeschrieben“ zeigt 0,00 €.
- **EC-2** — Angenommen das Verkaufsdatum liegt im selben Jahr wie der AfA-Beginn, wenn der Plan berechnet wird, dann hat er genau eine Zeile mit den Monaten von Beginn- bis einschließlich Verkaufsmonat (bei § 7b volle 5 % in diesem Jahr).
- **EC-3** — Angenommen das Verkaufsdatum liegt vor dem AfA-Beginn (z. B. Fertigstellung nach Verkauf), wenn der Plan angezeigt wird, dann wird keine Tabelle berechnet und der Hinweis lautet „Verkauf vor AfA-Beginn – kein Abschreibungsplan“.
- **EC-4** — Angenommen der Nutzer hat ein Wechseljahr eingetragen, das nach dem Verkaufsjahr oder nach dem Planende liegt, wenn der Plan angezeigt wird, dann bleibt er durchgehend degressiv und ein Hinweis sagt, dass das Wechseljahr nicht mehr im Plan liegt.
- **EC-5** — Angenommen Wohnfläche oder Bemessungsgrundlage werden später geändert, wenn der Plan erneut angezeigt wird, dann ist er vollständig neu berechnet – auch für vergangene Jahre (keine gespeicherten Planwerte).
- **EC-6** — Angenommen die Bemessungsgrundlage ist sehr klein (z. B. 1,00 €), wenn der Plan berechnet wird, dann entstehen keine negativen Beträge oder Restwerte und der Plan endet, sobald der Restwert 0,00 € erreicht.
- **EC-7** — Angenommen der Nutzer ändert das AfA-Modell einer Wohnung, für die schon Jahre vergangen sind, wenn der Plan angezeigt wird, dann rechnet er rückwirkend mit dem neuen Modell (keine Historie der Modelle) – ein Wechsel ist eine bewusste Korrektur der Angaben.
- **EC-8** — Angenommen ein Bauantrag liegt im Jahr 2022 (zwischen den § 7b-Zeiträumen), wenn § 7b gewählt ist, dann greift AC-16 mit dem Hinweis „Bauantrag außerhalb der § 7b-Zeiträume“.

## Technische Anforderungen (optional)
- Beträge exakt auf den Cent (Ganzzahl-Rechnung wie in PROJ-3), Grundlage für Erfolgskriterium 3; Abgleich gegen echte Werte: höchstens 1 € Abweichung je Jahr gegenüber Kostenabrechnung/Steuerberater (AC-8, AC-9).
- Der Plan wird immer frisch aus den erfassten Daten berechnet, nicht gespeichert (Datenmodell: „Berechnet, nicht gespeichert“).
- Datenmenge: ≤ 20 Wohnungen, je Plan höchstens ~50 Zeilen; keine besondere Leistungsanforderung.

## Offene Fragen
- [x] Genaue Formel nach dem Wechsel von degressiv zu linear – geklärt bei `/architecture` (2026-11-26): Restwert ÷ Restnutzungsdauer, siehe AC-12.
- [x] Genaue Formel der regulären AfA nach Ende des § 7b-Begünstigungszeitraums – geklärt bei `/architecture` (2026-11-26) nach BMF-Schreiben vom 21.05.2025, Beispiel 7, siehe AC-14.
- [ ] Zählweise der abgelaufenen Jahre bei anteiligem erstem Jahr (erstes Jahr zählt als volles Jahr, wie die vier Kalenderjahre des § 7b-Zeitraums) beim ersten echten Wechsel bzw. nach dem § 7b-Zeitraum mit dem Steuerberater abgleichen.
- [ ] Hinweis „Angaben unvollständig“ (PROJ-3 AC-18) verlangt den Übergang von Nutzen und Lasten auch bei hergestellten Wohnungen – ggf. später `/refine PROJ-3`, damit bei Herstellung das Fertigstellungsdatum zählt.
- [ ] Anlage-V-Jahresübersicht über alle Wohnungen (Mieteinnahmen, Schuldzinsen, AfA je Wohnung und Jahr; Erfolgskriterium 4) als eigenes Feature anlegen, sobald PROJ-6 bis PROJ-9 stehen.

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| AfA beginnt monatsgenau im Monat des Übergangs (Kauf) bzw. der Fertigstellung (Herstellung); Anfangs-, Verkaufs- und Endjahr zeitanteilig | Gesetzliche Regel; vom Nutzer bestätigt | 2026-11-23 |
| § 7b im Beginnjahr und drei Folgejahren je volle 5 %, ohne Zwölftelung | Gesetzliche Regel | 2026-11-23 |
| Rechnung auf den Cent genau; zusätzliche Spalte „für Anlage V“ auf volle Euro aufgerundet | Exaktheit für den Abgleich mit dem Steuerberater; Aufrunden bei Werbungskosten üblich | 2026-11-23 |
| Wechsel degressiv → linear als optionales Feld; günstigstes Wechseljahr nur als Vorschlag mit „Übernehmen“ | Der Wechsel ist eine Entscheidung der Steuererklärung, nicht der Software | 2026-11-23 |
| Plausibilitätsprüfungen nur als Hinweise, nie als Sperre | WohnWerk kennt nicht alle Voraussetzungen (z. B. Effizienzhaus, Vertragsdaten) | 2026-11-23 |
| Erwerbsart „Herstellung als Bauherr“ mit Fertigstellungsdatum und Bemessungsgrundlage laut Kostenabrechnung | 5 von 6 eigenen Wohnungen stammen aus einer Bauherrengemeinschaft; nur mit dem Wert aus der Kostenabrechnung stimmt der Plan (Erfolgskriterium 3) | 2026-11-23 |
| Bemessungsgrundlage laut Kostenabrechnung/Steuerberater auch bei Kauf optional als Ersatz für den errechneten Wert | Abweichungen in der Herleitung des Steuerberaters ohne Umweg abbilden | 2026-11-23 |
| Nur ein Datum „Bauantrag gestellt am“, kein eigenes Baubeginn-Feld | Bei genehmigungspflichtigen Gebäuden gilt der Bauantrag als Baubeginn; Selbstbau ohne Bauantrag kommt bei ETW praktisch nicht vor | 2026-11-23 |
| § 7b-Höchstgrenze automatisch anwenden; bei überschrittener Baukostenobergrenze oder fehlenden Angaben keine Sonder-AfA | Ein falscher Wert in der Anlage V ist schlimmer als keiner | 2026-11-23 |
| Neue Eingaben auf der Registerkarte „Abschreibungsplan“, nicht auf „Kauf & AfA“ | PROJ-3 bleibt unberührt; alle nur steuerlich genutzten Eingaben an einer Stelle | 2026-11-23 |
| Plan immer für 100 % der Wohnung; bei Miteigentum zusätzliche Spalte „mein Anteil“ | Stimmt mit Kostenabrechnung/Feststellungsbescheid überein und zeigt trotzdem den eigenen Anteil | 2026-11-23 |
| Nachträgliche Herstellungskosten und Korrekturen je Jahr nicht im MVP | Eigener Bestand trifft den Plan bereits über die Bemessungsgrundlage laut Kostenabrechnung | 2026-11-23 |
| Plan nur je Wohnung; Jahresübersicht über alle Wohnungen als späteres eigenes Feature | Mieten und Zinsen fehlen noch; eine reine AfA-Übersicht wäre halb | 2026-11-23 |
| Rechenregeln nach Wechsel und nach § 7b: Restwert ÷ Restnutzungsdauer (33/50/40 Jahre minus abgelaufene Jahre); degressiv + § 7b in Jahren 1–4 ohne Abzug der Sonder-AfA (Korrektur bei `/architecture`) | BMF-Schreiben vom 21.05.2025, Rn. 63–66 und Beispiel 7; § 7 Abs. 5a Satz 8 EStG | 2026-11-26 |
| Zusätzliches optionales Feld „Baubeginn laut Baubeginnsanzeige“ (nur degressiv + Herstellung) | § 7 Abs. 5a Satz 2 EStG: Für die degressive AfA zählt der Baubeginn, nicht der Bauantrag; ohne das Feld käme ein falscher Hinweis. Die AfA beginnt trotzdem erst mit der Fertigstellung | 2026-11-26 |
| Sonder-AfA bei Bauantrag 2018–2021 höchstens bis 2026 (ergänzt bei `/architecture`) | § 52 Abs. 15a EStG, BMF-Schreiben vom 21.05.2025 Rn. 16 und Beispiel 7b | 2026-11-26 |
| Wechseljahr bei Sonder-AfA frühestens im fünften Planjahr | Hält die reguläre AfA in den vier § 7b-Jahren gesetzeskonform und den Plan eindeutig | 2026-11-26 |
