# PROJ-7: Mietanpassungen

## Abhängigkeiten
- Benötigt: PROJ-1 (Benutzerkonto & Login) – jede Mietanpassung gehört über ihren Vertrag genau einem Nutzer
- Benötigt: PROJ-2 (App-Rahmen & Navigation) – Registerkarten im Detail, Dialogfenster, Statusleiste, Rückfrage bei ungespeicherten Änderungen
- Benötigt: PROJ-6 (Mietverträge) – Mietbestandteile ab Vermietungsbeginn, Vermietungszeitraum, Vertragsart und Index-Ausgangswert; erweitert das Vertragsdetail um die Registerkarte „Anpassungen“ und ersetzt überall die Miete ab Vermietungsbeginn durch die zum Stichtag geltende Miete
- Wird genutzt von: PROJ-10 (Export & Import), PROJ-15 (Betriebskostenabrechnung – Vorauszahlungen je Zeitraum), spätere Anlage-V-Jahresübersicht (Mieteinnahmen je Wohnung und Jahr)

## User Stories
- Als Kleinvermieter möchte ich eine Mieterhöhung mit Gültig-ab-Datum und Grund erfassen, damit die App ab diesem Tag mit der neuen Miete rechnet und die alte Miete für die Vergangenheit erhalten bleibt.
- Als Kleinvermieter möchte ich bei einer Anpassung mehrere Mietbestandteile zugleich ändern (z. B. Kaltmiete und Betriebskosten-Vorauszahlung zum selben Termin), damit eine Anpassung meinem Schreiben an den Mieter entspricht.
- Als Kleinvermieter mit Staffelmietvertrag möchte ich alle Staffelstufen vorab hinterlegen, damit die Miete an jedem Stichtag von selbst stimmt, ohne dass ich daran denken muss.
- Als Kleinvermieter mit Indexmietvertrag möchte ich den neuen Indexstand eingeben und die neue Kaltmiete vorgerechnet bekommen, damit ich die Erhöhung nicht von Hand ausrechnen muss.
- Als Kleinvermieter möchte ich den vollständigen Mietverlauf eines Vertrags sehen, damit ich auch nach Jahren nachvollziehen kann, wann welche Miete galt.
- Als Kleinvermieter möchte ich in allen Listen die heute geltende Miete sehen, damit mein Überblick über die Mieteinnahmen aktuell ist.
- Als Nutzer möchte ich, dass nur ich meine Mietanpassungen sehe und sie mit dem Vertrag oder meinem Konto vollständig verschwinden.

## Außerhalb des Umfangs
- Staffel-Assistent („alle 12 Monate +X €“), der mehrere Stufen auf einmal erzeugt – jede Stufe wird einzeln erfasst
- Abruf des Verbraucherpreisindex (Destatis o. ä.) – der Nutzer schlägt den Indexstand selbst nach
- Rechtliche Prüfungen: Jahresfrist bei Indexmiete (§ 557b BGB), Kappungsgrenze und Vergleichsmiete (§ 558 BGB), Mietpreisbremse, Modernisierungsumlage (§ 559 BGB), Fristen und Form des Erhöhungsverlangens
- Erstellen von Mieterhöhungsschreiben oder anderen Dokumenten
- Eigener Navigationsbereich oder Übersicht aller (anstehenden) Anpassungen über alle Verträge; Erinnerungen an anstehende Stufen
- Feste Auswahlliste für den Grund (Art der Anpassung) – nur Freitext
- Umstellen von Betriebs- oder Heizkosten zwischen Pauschale und Vorauszahlung durch eine Anpassung (nur beim Hinzufügen einer neuen Position wählbar)
- Anpassungen am oder vor dem Vermietungsbeginn – die Miete ab Beginn steht in der Registerkarte „Miete“ (PROJ-6)
- Änderungsprotokoll, wer wann eine Anpassung bearbeitet hat
- Mieteinnahmen je Jahr für die Anlage V – späteres eigenes Feature (diese Spec liefert die Grundlage: Miete je Tag)
- Mietminderung, Zahlungseingänge, Rückstände – PROJ-12/PROJ-13 bzw. Nicht-Ziel laut PRD
- Betriebskostenabrechnung – PROJ-15; Export und Import – PROJ-10

## Acceptance Criteria

### Registerkarte „Anpassungen“
- [ ] **AC-1** — Angenommen der Nutzer öffnet einen gespeicherten Vertrag, wenn das Detail angezeigt wird, dann hat es die Registerkarten Allgemein · Miete · Anpassungen · Kaution; bei einem noch nicht gespeicherten neuen Vertrag ist „Anpassungen“ ausgegraut mit dem Hinweis „Bitte zuerst den Vertrag speichern.“
- [ ] **AC-2** — Angenommen der Vertrag hat noch keine Anpassung, wenn der Nutzer die Registerkarte „Anpassungen“ öffnet, dann sieht er den grauen Hinweis „Noch keine Mietanpassungen erfasst“, die Zeile „Miete bei Vermietungsbeginn“ und den Button „Neue Anpassung…“.
- [ ] **AC-3** — Angenommen der Vertrag hat Anpassungen, wenn der Nutzer die Registerkarte „Anpassungen“ öffnet, dann sieht er den Mietverlauf als Tabelle, neueste zuerst, mit den Spalten Gültig ab, Grund, Änderungen (z. B. „Kaltmiete 650,00 → 680,00 €; BK-Vorauszahlung 120,00 → 140,00 €; Stellplatz neu 50,00 €; Garten entfällt“), Gesamtmiete/Monat danach und Status; die letzte Zeile ist „Miete bei Vermietungsbeginn“ mit Datum und Gesamtmiete aus der Registerkarte „Miete“.
- [ ] **AC-4** — Angenommen eine Anpassung, wenn Liste oder Detail angezeigt werden, dann ist ihr Status „geplant“, solange ihr Gültig-ab-Datum nach heute liegt, sonst „wirksam“; die zum heutigen Tag geltende Zeile des Mietverlaufs ist hervorgehoben, geplante Zeilen sind kursiv.
- [ ] **AC-5** — Angenommen der Nutzer ist am Handy (unter `md`), wenn er die Registerkarte „Anpassungen“ öffnet, dann sieht er statt der Tabelle eine Kartenliste mit Gültig ab, Status, Gesamtmiete danach und den Änderungen; Tippen öffnet die Anpassung zum Bearbeiten.

### Anlegen und Bearbeiten
- [ ] **AC-6** — Angenommen der Nutzer wählt „Neue Anpassung…“, wenn das Dialogfenster erscheint, dann enthält es Gültig ab (Pflicht), Grund (Pflicht, Freitext) und je Mietbestandteil, der am Tag vor Gültig ab gilt, den bisherigen Betrag und ein Feld „neu“ (leer = unverändert); ändert der Nutzer Gültig ab, werden die bisherigen Beträge zu diesem Datum neu angezeigt.
- [ ] **AC-7** — Angenommen das Dialogfenster einer Anpassung, wenn der Nutzer einen Bestandteil außer der Kaltmiete auf „entfällt“ setzt, dann gilt dieser Bestandteil ab Gültig ab nicht mehr; die Kaltmiete kann nicht entfallen.
- [ ] **AC-8** — Angenommen das Dialogfenster einer Anpassung, wenn der Nutzer „Zuschlag hinzufügen“ (Bezeichnung und Betrag) oder – falls zu diesem Datum keine besteht – „Betriebskosten hinzufügen“ bzw. „Heizkosten hinzufügen“ (Betrag und Schalter „Pauschale statt Vorauszahlung“) wählt, dann gilt dieser Bestandteil ab Gültig ab zusätzlich; je Datum gibt es höchstens eine Betriebs- und eine Heizkosten-Position.
- [ ] **AC-9** — Angenommen das Dialogfenster einer Anpassung, wenn der Nutzer Beträge ändert, dann zeigt es laufend „Gesamtmiete bisher <Betrag> → neu <Betrag>“.
- [ ] **AC-10** — Angenommen der Nutzer hat Gültig ab, Grund und mindestens eine Änderung angegeben, wenn er „OK“ wählt, dann ist die Anpassung sofort gespeichert (unabhängig von „Speichern“ des Vertrags), das Dialogfenster schließt, der Mietverlauf zeigt sie und die Statusleiste meldet „Mietanpassung gespeichert.“
- [ ] **AC-11** — Angenommen eine bestehende Anpassung, wenn der Nutzer sie doppelklickt (am Handy tippt) oder markiert und „Bearbeiten…“ wählt, dann öffnet sich dasselbe Dialogfenster mit ihren Werten; „OK“ speichert die Änderung, „Abbrechen“ verwirft sie – auch wirksame Anpassungen der Vergangenheit sind änderbar.
- [ ] **AC-12** — Angenommen im Vertragsformular gibt es ungespeicherte Änderungen, wenn der Nutzer die Registerkarte „Anpassungen“ öffnet, dann sind „Neue Anpassung…“, „Bearbeiten…“ und „Löschen“ gesperrt mit dem Hinweis „Bitte zuerst den Vertrag speichern.“
- [ ] **AC-13** — Angenommen ein früheres Datum einer Anpassung ändert die bisherigen Beträge späterer Anpassungen, wenn der Mietverlauf angezeigt wird, dann zeigen die späteren Anpassungen ihre „alt“-Beträge aus dem neuen Stand; ihre „neu“-Beträge bleiben unverändert.

### Indexmiete
- [ ] **AC-14** — Angenommen der Vertrag hat die Vertragsart „Indexmiete“, wenn der Nutzer eine Anpassung erfasst, dann hat das Dialogfenster zusätzlich das optionale Feld „neuer Indexstand“ (z. B. „123,4“).
- [ ] **AC-15** — Angenommen der Nutzer gibt bei einer Indexmiete einen neuen Indexstand ein und es gibt einen Basis-Indexstand – den Indexstand der letzten früheren Anpassung mit Indexstand, sonst den Ausgangswert aus dem Vertrag –, wenn das Feld verlassen wird, dann schlägt das Dialogfenster als neue Kaltmiete „bisherige Kaltmiete × neuer Stand ÷ Basis-Stand“, kaufmännisch auf den Cent gerundet, vor und zeigt die Rechnung (z. B. „650,00 € × 123,4 ÷ 117,6 = 682,06 €“); der Nutzer kann den Betrag überschreiben.
- [ ] **AC-16** — Angenommen es gibt keinen Basis-Indexstand (kein Ausgangswert im Vertrag, keine frühere Anpassung mit Indexstand), wenn der Nutzer einen neuen Indexstand eingibt, dann wird nichts vorgeschlagen und das Dialogfenster zeigt „Kein Ausgangswert erfasst – bitte im Vertrag (Registerkarte Allgemein) eintragen oder die Kaltmiete selbst angeben.“; der Indexstand wird trotzdem gespeichert und ist Basis für die nächste Anpassung.
- [ ] **AC-17** — Angenommen eine Anpassung mit Indexstand ist gespeichert, wenn der Mietverlauf angezeigt wird, dann steht ihr Indexstand in der Spalte Änderungen (z. B. „Index 123,4“); spätere Änderungen am Ausgangswert oder an früheren Indexständen rechnen gespeicherte Beträge nicht um.

### Prüfregeln
- [ ] **AC-18** — Angenommen der Nutzer speichert eine Anpassung, wenn Gültig ab oder Grund fehlen oder keine Änderung gegenüber dem bisherigen Stand enthalten ist (ein „neu“-Betrag gleich dem bisherigen zählt nicht als Änderung), dann wird nicht gespeichert und das Feld bzw. das Dialogfenster zeigt einen Fehler.
- [ ] **AC-19** — Angenommen der Nutzer gibt Gültig ab ein, wenn es am oder vor dem Vermietungsbeginn oder nach dem Vermietungsende des Vertrags liegt (PROJ-6 AC-16), dann wird nicht gespeichert und das Feld zeigt „Gültig ab muss nach dem Vermietungsbeginn (<Datum>) und spätestens am Vermietungsende (<Datum>) liegen.“
- [ ] **AC-20** — Angenommen für den Vertrag gibt es schon eine Anpassung mit demselben Gültig-ab-Datum, wenn der Nutzer eine weitere mit diesem Datum speichert, dann wird nicht gespeichert und das Feld zeigt „Für dieses Datum gibt es schon eine Anpassung – bitte diese bearbeiten.“
- [ ] **AC-21** — Angenommen der Nutzer gibt Beträge ein, wenn er speichert, dann gelten dieselben Regeln wie im Vertrag (PROJ-6 AC-19): deutsche Schreibweise, höchstens 2 Nachkommastellen, Kaltmiete größer als 0, übrige Beträge nicht negativ, höchstens 99.999,99 € – sonst wird nicht gespeichert und das Feld zeigt einen Fehler.
- [ ] **AC-22** — Angenommen der Nutzer gibt Texte oder einen Indexstand ein, wenn der Grund länger als 200 Zeichen ist, eine neue Zuschlags-Bezeichnung fehlt oder länger als 50 Zeichen ist, oder der Indexstand nicht größer als 0 ist bzw. mehr als eine Nachkommastelle hat, dann wird nicht gespeichert und das Feld zeigt einen Fehler; Leerzeichen am Rand werden beim Speichern entfernt.

### Löschen
- [ ] **AC-23** — Angenommen der Nutzer wählt bei einer Anpassung „Löschen“, wenn er die Rückfrage („Mietanpassung ab <Datum> endgültig löschen? Ab diesem Datum gilt dann wieder die vorherige Miete.“) bestätigt, dann ist die Anpassung gelöscht, der Mietverlauf aktualisiert und die Statusleiste meldet „Mietanpassung gelöscht.“; bei „Abbrechen“ bleibt alles unverändert.
- [ ] **AC-24** — Angenommen der Nutzer löscht einen Vertrag (PROJ-6 AC-26), wenn die Rückfrage erscheint, dann lautet sie „… Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten.“ und nach Bestätigung sind alle Anpassungen des Vertrags gelöscht.

### Zusammenspiel mit dem Vertrag
- [ ] **AC-25** — Angenommen der Nutzer ändert im Vertrag den Vermietungszeitraum (Mietbeginn, Mietende, „von mir vermietet ab/bis“), wenn danach mindestens eine Anpassung am oder vor dem neuen Vermietungsbeginn oder nach dem neuen Vermietungsende läge, dann wird der Vertrag nicht gespeichert und es erscheint „Es gibt Mietanpassungen außerhalb des Vermietungszeitraums (ab <Datum>). Bitte diese zuerst ändern oder löschen.“
- [ ] **AC-26** — Angenommen ein Mietbestandteil aus der Registerkarte „Miete“ wird von einer Anpassung geändert oder auf „entfällt“ gesetzt, wenn der Nutzer ihn im Vertrag entfernt (Zuschlag löschen, BK-/HK-Betrag leeren) und speichert, dann wird der Vertrag nicht gespeichert und am Bestandteil steht „Wird in Mietanpassungen verwendet (ab <Datum>). Bitte diese zuerst ändern oder löschen.“
- [ ] **AC-27** — Angenommen die Registerkarte „Miete“ wird angezeigt, wenn mindestens eine Anpassung wirksam ist, dann zeigt sie unter der Miete ab Vermietungsbeginn zusätzlich „Aktuelle Miete (ab <Datum der letzten wirksamen Anpassung>)“ mit allen dann geltenden Bestandteilen und der Gesamtmiete, und – falls vorhanden – „Nächste Anpassung ab <Datum>: Gesamtmiete <Betrag>“.

### Geltende Miete in Listen (Erweiterung PROJ-6)
- [ ] **AC-28** — Angenommen ein Vertrag hat Anpassungen, wenn Vertragsliste (PROJ-6 AC-2, AC-5), Wohnungsliste (PROJ-6 AC-27) oder die Registerkarten „Verträge“ von Wohnung und Mieter (PROJ-6 AC-28, AC-31) Kaltmiete oder Gesamtmiete zeigen, dann ist es die Miete am Stichtag: bei aktiven Verträgen heute, bei künftigen der Vermietungsbeginn, bei beendeten der letzte Tag des Vermietungszeitraums.
- [ ] **AC-29** — Angenommen eine geplante Anpassung wird nur durch das Datum wirksam, wenn der Nutzer Liste oder Detail neu lädt, dann zeigen sie die neue Miete und den Status „wirksam“, ohne dass jemand etwas speichern musste.

### Gleichzeitiges Bearbeiten
- [ ] **AC-30** — Angenommen die Anpassung wurde nach dem Öffnen des Dialogfensters an anderer Stelle geändert, wenn der Nutzer „OK“ wählt, dann wird nichts überschrieben und ein Meldungsfenster zeigt „Diese Mietanpassung wurde inzwischen an anderer Stelle geändert.“ mit „Neu laden“ (Eingaben verwerfen, aktuellen Stand anzeigen) und „Abbrechen“ (Eingaben bleiben im Dialogfenster).

### Datenschutz (aus der Datenschutzprüfung)
- [ ] **AC-31** — Angenommen ein Nutzer greift auf Anpassungen eines Vertrags eines anderen Nutzers zu (über die Seite oder direkte Datenzugriffe), wenn die Anfrage verarbeitet wird, dann liefert sie nichts und ändert nichts; eine Anpassung kann nur an einem eigenen Vertrag gespeichert werden, sonst erhält der Nutzer „Diese Seite gibt es nicht.“ (Art. 5 Abs. 1 lit. f, Art. 32 DSGVO).
- [ ] **AC-32** — Angenommen ein Nutzer löscht sein Konto (PROJ-1), wenn die Löschung abgeschlossen ist, dann sind alle seine Mietanpassungen sofort und endgültig gelöscht (Art. 17 DSGVO).
- [ ] **AC-33** — Angenommen das Dialogfenster einer Anpassung, wenn das Feld „Grund“ angezeigt wird, dann steht daran der Hinweis „Kurz und sachlich, z. B. „Staffelstufe 3“ – bitte keine Angaben zu Gesundheit, Lebensumständen oder anderen sensiblen Themen.“ (Art. 5 Abs. 1 lit. c, Art. 9, Art. 25 DSGVO).
- [ ] **AC-34** — Angenommen beim Speichern, Laden oder Löschen einer Anpassung tritt ein Fehler auf, wenn er protokolliert wird, dann enthält das Protokoll nur Bereich, Datensatz-ID und Fehlerart, keine Eingabewerte (Grund, Beträge, Daten, Indexstand) (Art. 5 Abs. 1 lit. c DSGVO).
- [ ] **AC-35** — Angenommen der Nutzer ändert eine Anpassung (z. B. den Grund oder einen Betrag) oder löscht sie, wenn die Änderung gespeichert ist, dann ist der alte Stand nicht mehr gespeichert – es gibt keine früheren Versionen einer Anpassung (Art. 16, Art. 17, Art. 5 Abs. 1 lit. c DSGVO).

## Edge Cases
- **EC-1** — Angenommen der Nutzer klickt mehrfach schnell auf „OK“ oder die Anfrage wird wiederholt, wenn die Speicherung verarbeitet wird, dann entsteht genau eine Anpassung.
- **EC-2** — Angenommen der Nutzer legt auf zwei Geräten gleichzeitig für denselben Vertrag je eine Anpassung mit demselben Gültig-ab an, wenn beide fast zeitgleich speichern, dann wird genau eine gespeichert und die andere erhält die Meldung aus AC-20; es entstehen nie zwei Anpassungen zum selben Datum.
- **EC-3** — Angenommen auf einem Gerät wird der Vermietungszeitraum verkürzt, während auf einem anderen eine Anpassung in dem wegfallenden Zeitraum gespeichert wird, wenn beides verarbeitet ist, dann ist entweder der Vertrag geändert und die Anpassung abgelehnt (AC-19) oder die Anpassung gespeichert und der Vertrag abgelehnt (AC-25) – nie eine Anpassung außerhalb des Vermietungszeitraums.
- **EC-4** — Angenommen eine spätere Anpassung ändert einen Bestandteil, den eine frühere Anpassung hinzugefügt hat (oder setzt einen Bestandteil wieder auf einen Betrag, nachdem er entfallen ist), wenn der Nutzer die frühere Anpassung so ändert oder löscht, dass der Bestandteil zum späteren Datum nicht mehr besteht, dann wird nicht gespeichert bzw. nicht gelöscht und es erscheint „Spätere Anpassungen ändern diesen Bestandteil (ab <Datum>). Bitte diese zuerst ändern oder löschen.“; ein entfallener Bestandteil kann nur über „hinzufügen“ wieder aufgenommen werden.
- **EC-5** — Angenommen der Vertrag wurde auf einem anderen Gerät gelöscht, wenn der Nutzer im offenen Dialogfenster „OK“ wählt, dann sieht er „Diese Seite gibt es nicht.“; es entsteht keine Anpassung.
- **EC-6** — Angenommen die Verbindung bricht beim Speichern einer Anpassung ab, wenn die Anfrage fehlschlägt, dann bleibt das Dialogfenster mit den Eingaben offen und ein Meldungsfenster bittet, es erneut zu versuchen; die Statusleiste zeigt den Verbindungshinweis.
- **EC-7** — Angenommen der Nutzer ändert im Vertrag die Grundmiete (Registerkarte „Miete“), wenn Anpassungen bestehen, dann bleiben deren „neu“-Beträge unverändert und nur die „alt“-Beträge der ersten betroffenen Anpassung zeigen den neuen Wert; Anpassungen werden nie automatisch umgerechnet.
- **EC-8** — Angenommen der Nutzer stellt die Vertragsart von „Indexmiete“ auf eine andere um (PROJ-6 EC-9), wenn Anpassungen mit Indexstand bestehen, dann bleiben diese Anpassungen samt Indexstand als Dokumentation erhalten; das Feld „neuer Indexstand“ erscheint bei neuen Anpassungen nicht mehr.
- **EC-9** — Angenommen ein Vertrag ist beendet, wenn der Nutzer eine Anpassung innerhalb seines Vermietungszeitraums nachträgt oder korrigiert, dann ist das erlaubt; nur Daten außerhalb des Zeitraums werden abgelehnt (AC-19).
- **EC-10** — Angenommen eine Anpassung setzt einen Bestandteil auf 0,00 €, wenn sie gespeichert ist, dann besteht der Bestandteil mit 0,00 € weiter (anders als „entfällt“) und erscheint im Mietverlauf mit Betrag.

## Technische Anforderungen (optional)
- Datenmenge laut PRD: ≤ 20 Wohnungen je Nutzer, je Vertrag grob ≤ 30 Anpassungen; keine besondere Leistungsanforderung über die Rahmen-Ladeanzeige hinaus.
- Beträge exakt auf Cent, Indexstand exakt auf eine Nachkommastelle (kein Gleitkomma); die Index-Rechnung rundet erst das Endergebnis kaufmännisch – Grundlage für die Mieteinnahmen in der Anlage V (Erfolgskriterium 4).
- Die geltende Miete eines Vertrags muss für jeden einzelnen Tag bestimmbar sein (Grundlage für die spätere Jahresübersicht und PROJ-15).
- Kein neuer Dienstleister: Daten liegen bei Supabase (Frankfurt) und laufen über Vercel (siehe `docs/privacy.md`).

## Offene Fragen
- keine

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Eine Anpassung hat ein Gültig-ab, einen Grund und ändert einen oder mehrere Mietbestandteile zugleich | Entspricht dem Schreiben an den Mieter („ab 01.03. beträgt Ihre Miete …“); eine Zeile je Termin im Mietverlauf | 2026-11-28 |
| Grund nur als Pflicht-Freitext (≤ 200 Zeichen), keine feste Auswahl | Wunsch des Nutzers; Auswertung nach Art der Anpassung wird nicht gebraucht | 2026-11-28 |
| Staffelstufen werden einzeln als geplante Anpassungen erfasst, kein Assistent; geplant/wirksam folgt allein aus dem Datum | Wenige Stufen je Vertrag, einmal vom Vertrag abgetippt; kein manueller Status, der vergessen werden kann | 2026-11-28 |
| Indexmiete: Rechenhilfe aus neuem Indexstand ÷ Basis-Stand (letzte Anpassung mit Index, sonst Ausgangswert), Ergebnis überschreibbar; kein Index-Abruf, keine Fristprüfung | Spart die Handrechnung; Abruf und Rechtsprüfung wären Umfang ohne MVP-Nutzen | 2026-11-28 |
| Eine Anpassung kann Beträge ändern, Bestandteile hinzufügen (Zuschlag, erstmals BK/HK) und Bestandteile außer der Kaltmiete entfallen lassen; der Pauschale-Schalter bestehender Positionen bleibt | Deckt neue Stellplätze und wegfallende Zuschläge ab, ohne den Vertrag ab Beginn zu verfälschen | 2026-11-28 |
| Registerkarte „Anpassungen“ im Vertrag, kein eigener Navigationsbereich | Anpassungen gehören zu genau einem Vertrag; App-Rahmen bleibt unverändert | 2026-11-28 |
| Anpassungen werden sofort im Dialogfenster gespeichert; bei ungespeicherten Vertragsänderungen gesperrt | Grundmiete und Anpassungen passen so immer zusammen; das Vertragsformular bleibt schlank | 2026-11-28 |
| Gültig ab liegt nach dem Vermietungsbeginn und spätestens am Vermietungsende; beliebiger Tag; höchstens eine Anpassung je Datum und Vertrag | Am Beginn gilt die Grundmiete; Änderungen zum selben Termin gehören in eine Anpassung; seltene Termine mitten im Monat bleiben möglich | 2026-11-28 |
| Ändert der Nutzer den Vermietungszeitraum so, dass Anpassungen herausfallen, wird der Vertrag nicht gespeichert | Keine Daten verschwinden unbemerkt (10 Jahre Nachvollziehbarkeit) | 2026-11-28 |
| Auch wirksame Anpassungen der Vergangenheit dürfen geändert und gelöscht werden (mit Rückfrage), ohne Änderungsprotokoll | Fehleingaben müssen korrigierbar sein; gleiche Haltung wie beim Löschen von Verträgen | 2026-11-28 |
| Listen zeigen die Miete am Stichtag (aktiv: heute, künftig: Beginn, beendet: letzter Tag) | Der Überblick soll die tatsächlich geltende Miete zeigen, nicht die Anfangsmiete | 2026-11-28 |
| Gespeicherte Beträge werden nie automatisch umgerechnet (weder bei geänderter Grundmiete noch bei geändertem Indexstand) | Eine Anpassung dokumentiert, was mit dem Mieter vereinbart wurde | 2026-11-28 |
