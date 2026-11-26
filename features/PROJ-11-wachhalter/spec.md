# PROJ-11: Wachhalter

## Abhängigkeiten
- Benötigt: PROJ-1 (Benutzerkonto & Login) – die beiden Supabase-Projekte (Dev, Prod) und die Aufräum-Jobs in der Datenbank (unbestätigte Registrierungen, Fehlversuche nach 24 h), die nur laufen, solange das Projekt nicht pausiert ist
- Benötigt für die Zustellung der Mails: verifizierte Absender-Domain `wohnwerk-mb.de` bei Brevo (`docs/pflichtschritte.md` → Stufe 3)
- Wird vorausgesetzt von: Go-live auf wohnwerk-mb.de (`docs/pflichtschritte.md` → Stufe 3, PFLICHT)

## User Stories
- Als Vermieter möchte ich, dass WohnWerk auch nach Wochen ohne Nutzung sofort erreichbar ist, damit ich nach einer Pause von bis zu drei Monaten ohne Umweg an meine Daten komme.
- Als Betreiber möchte ich, dass das Prod- und das Dev-Projekt automatisch aktiv gehalten werden, damit keines im kostenlosen Tarif pausiert und ich mich nicht darum kümmern muss.
- Als Betreiber möchte ich per E-Mail gewarnt werden, wenn das Wachhalten mehrfach hintereinander scheitert, damit ich eingreifen kann, bevor ein Projekt pausiert.
- Als Betreiber möchte ich eine Entwarnung bekommen, sobald es wieder läuft, damit ich weiß, dass meine Wiederherstellung gewirkt hat.
- Als Betreiber möchte ich die Läufe der letzten 30 Tage nachsehen und den Wachhalter samt Test-Mail von Hand auslösen, damit ich prüfen kann, dass Wachhalten und Benachrichtigung wirklich funktionieren.
- Als Nutzer möchte ich, dass die Aufräum-Jobs (z. B. Löschen alter Fehlversuche) auch dann zuverlässig laufen, wenn niemand die App benutzt.

## Außerhalb des Umfangs
- Automatisches Wiederherstellen („Restore“) eines bereits pausierten Projekts – der Betreiber stellt es im Supabase-Dashboard selbst wieder her (siehe Product Decisions)
- Unabhängige Zweitüberwachung, die einen ausgefallenen Auslöser erkennt – bewusst akzeptiertes Restrisiko (EC-3)
- Eine Seite oder Anzeige des Wachhalters in WohnWerk; eine Betreiber-Rolle in der App
- Benachrichtigungen an normale Nutzer
- Überwachung der Erreichbarkeit der Web-App selbst (Vercel, Domain) – nur die beiden Datenbank-Projekte werden wach gehalten
- Benachrichtigung per SMS, Push oder Chat – nur E-Mail
- Datensicherung und Export – PROJ-10
- Verhalten der App, wenn ein Nutzer sie öffnet, während die Datenbank pausiert ist – bestehende Fehleranzeige der App (PROJ-2)
- Wechsel auf Supabase Pro (kein Pausieren) – erst mit dem Angebot an Dritte (`docs/pflichtschritte.md` → Stufe 4); dann wird der Wachhalter für Prod überflüssig

## Acceptance Criteria

### Wachhalten
- [ ] **AC-1** — Angenommen der Wachhalter ist eingerichtet, wenn ein Kalendertag vergeht, dann läuft er an diesem Tag mindestens einmal planmäßig für jedes der beiden Projekte (Prod und Dev) und schreibt je Projekt einen Eintrag ins Protokoll.
- [ ] **AC-2** — Angenommen niemand benutzt WohnWerk (weder Prod noch die Testumgebung) 14 Tage am Stück, wenn der Betreiber danach im Supabase-Dashboard nachsieht, dann ist keines der beiden Projekte pausiert und das Protokoll zeigt für jedes Projekt an jedem dieser Tage einen erfolgreichen Lauf.
- [ ] **AC-3** — Angenommen der Lauf für ein Projekt schlägt fehl, wenn der Wachhalter läuft, dann wird das andere Projekt trotzdem normal wach gehalten und protokolliert; Fehlschläge und Benachrichtigungen werden je Projekt getrennt gezählt.
- [ ] **AC-4** — Angenommen 14 Tage lang meldet sich niemand an, wenn der Betreiber danach in der Datenbank nachsieht, dann gibt es keine Fehlversuche, die älter als 24 Stunden sind – die Aufräum-Jobs aus PROJ-1 sind weitergelaufen.

### Protokoll
- [ ] **AC-5** — Angenommen der Wachhalter läuft, wenn der Lauf beendet ist, dann enthält das Protokoll einen Eintrag mit Zeitpunkt, Projekt (Prod/Dev), Auslösung (planmäßig, von Hand, Test-Mail), Ergebnis (erfolgreich/Fehlschlag) und bei einem Fehlschlag einem kurzen Grund (z. B. „Projekt pausiert“, „keine Antwort“, „Zugang abgelehnt“) sowie ob eine Mail verschickt wurde.
- [ ] **AC-6** — Angenommen das Protokoll enthält Einträge, wenn sie älter als 30 Tage sind, dann werden sie entfernt; die Einträge der letzten 30 Tage sind immer vollständig vorhanden.
- [ ] **AC-7** — Angenommen jemand möchte das Protokoll einsehen, wenn er es aufruft, dann gelingt das nur dem Betreiber über das Dashboard des ausführenden Dienstes bzw. von Supabase; in WohnWerk gibt es keine Seite dafür, und das Protokoll enthält keine personenbezogenen Daten.

### Benachrichtigung
- [ ] **AC-8** — Angenommen der letzte Lauf für ein Projekt war erfolgreich, wenn der nächste Lauf fehlschlägt, dann wird keine Mail verschickt (ein einzelner Aussetzer gilt als normal).
- [ ] **AC-9** — Angenommen ein Lauf für ein Projekt ist fehlgeschlagen, wenn auch der nächste Lauf für dieses Projekt fehlschlägt, dann bekommt der Betreiber eine Warn-Mail mit: Projekt (Prod/Dev), Anzahl der Fehlschläge in Folge, Zeitpunkt des letzten erfolgreichen Laufs, Grund des letzten Fehlschlags und einem Handlungshinweis (bei „Projekt pausiert“: im Supabase-Dashboard „Restore project“ wählen, mit Link zum Projekt).
- [ ] **AC-10** — Angenommen für ein Projekt wurde bereits eine Warn-Mail verschickt, wenn die Läufe weiter fehlschlagen, dann bekommt der Betreiber jeden Tag erneut eine Warn-Mail, solange die Störung besteht – höchstens eine Warn-Mail je Projekt und Tag.
- [ ] **AC-11** — Angenommen für ein Projekt wurde eine Warn-Mail verschickt, wenn der nächste Lauf erfolgreich ist, dann bekommt der Betreiber genau eine Entwarnungs-Mail („Wachhalter für Prod läuft wieder“) und der Fehlerzähler beginnt von vorn.
- [ ] **AC-12** — Angenommen eine Mail des Wachhalters wird verschickt, wenn der Betreiber sie erhält, dann nennt der Betreff das Projekt (z. B. „[WohnWerk Prod] …“ bzw. „[WohnWerk Dev] …“), sodass Prod und Dev ohne Öffnen der Mail unterscheidbar sind; Absender ist die Domain `wohnwerk-mb.de`.

### Handbetrieb
- [ ] **AC-13** — Angenommen der Betreiber ist im Dashboard des ausführenden Dienstes, wenn er den Wachhalter von Hand auslöst, dann läuft er sofort für beide Projekte, die Läufe werden als „von Hand“ protokolliert und zählen für Fehlerzähler, Warn- und Entwarnungs-Mail genauso wie planmäßige Läufe.
- [ ] **AC-14** — Angenommen der Betreiber stößt eine Test-Mail an, wenn sie verschickt wird, dann sieht sie aus wie eine echte Warn-Mail, trägt aber „TEST“ im Betreff; sie wird protokolliert und verändert weder den Fehlerzähler noch löst sie eine Entwarnung aus.

### Pausiertes Projekt
- [ ] **AC-15** — Angenommen ein Projekt ist bereits pausiert, wenn der Wachhalter läuft, dann zählt der Lauf als Fehlschlag mit dem Grund „Projekt pausiert“ (soweit erkennbar), es gelten AC-9 bis AC-10, und der Wachhalter versucht nicht, das Projekt selbst wiederherzustellen.
- [ ] **AC-16** — Angenommen der Betreiber hat ein pausiertes Projekt im Supabase-Dashboard wiederhergestellt, wenn der nächste Lauf stattfindet, dann ist er ohne weitere Änderung am Wachhalter erfolgreich und es folgt die Entwarnung nach AC-11.

### Sicherheit
- [ ] **AC-17** — Angenommen jemand ohne Berechtigung versucht, den Wachhalter oder die Test-Mail auszulösen, wenn er das tut, dann wird es abgelehnt, es findet kein Lauf statt, es wird keine Mail verschickt, und die Antwort verrät nichts über die Projekte, ihren Zustand oder das Protokoll.
- [ ] **AC-18** — Angenommen der Wachhalter läuft, wenn er auf ein Projekt zugreift, dann liest und verändert er keine Nutzerdaten (Profile, Wohnungen, Mieter usw.), und der Zugang, den er dafür besitzt, erlaubt auch kein Lesen oder Ändern von Nutzerdaten.
- [ ] **AC-19** — Angenommen der Wachhalter läuft für Dev, wenn er auf die Datenbank zugreift, dann nur mit dem Zugang des Dev-Projekts – nie mit dem des Prod-Projekts – und umgekehrt.

## Edge Cases
- **EC-1** — Planmäßiger und von Hand ausgelöster Lauf finden gleichzeitig statt (oder der Auslöser startet denselben Lauf zweimal): Beide Läufe sind unschädlich und werden protokolliert; je Projekt und Tag geht trotzdem höchstens eine Warn-Mail und je Störung höchstens eine Entwarnung hinaus.
- **EC-2** — Der Mailversand selbst schlägt fehl (z. B. Brevo nicht erreichbar): Das Protokoll vermerkt „Mail nicht zugestellt“; der Wachhalter läuft weiter, und am nächsten Tag wird nach AC-10 erneut versucht zu warnen.
- **EC-3** — Der Auslöser startet gar nicht mehr (Zeitplan deaktiviert, Konto beim ausführenden Dienst gesperrt): Dann wird keine Mail verschickt. Das ist ein bewusst akzeptiertes Restrisiko; abgefedert durch die Benachrichtigung von Supabase beim Pausieren, das 30-Tage-Protokoll und die Wiederherstellung per Klick (siehe Product Decisions).
- **EC-4** — Ein planmäßiger Lauf startet um einige Stunden verspätet: Unschädlich, solange je Kalendertag ein Lauf stattfindet; die Verspätung allein ist kein Fehlschlag.
- **EC-5** — Ein Projekt antwortet nicht oder nur sehr langsam: Der Lauf für dieses Projekt wartet höchstens 30 Sekunden und zählt dann als Fehlschlag mit dem Grund „keine Antwort“; der Lauf für das andere Projekt wird davon nicht aufgehalten (AC-3).
- **EC-6** — Ein Zugang des Wachhalters ist ungültig geworden (Schlüssel erneuert, Projekt neu angelegt): Die Läufe für dieses Projekt schlagen mit „Zugang abgelehnt“ fehl und führen zur Warn-Mail; nachdem der Betreiber den Zugang erneuert hat, folgt die Entwarnung.
- **EC-7** — Auf einen einzelnen Fehlschlag folgt ein Erfolg: Keine Mail; der Zähler beginnt von vorn, ein späterer einzelner Fehlschlag löst wieder keine Mail aus.
- **EC-8** — Ein Projekt pausiert trotz erfolgreicher Läufe (z. B. weil Supabase die Regeln für „Aktivität“ ändert): Der nächste Lauf schlägt mit „Projekt pausiert“ fehl und es gelten AC-15/AC-16; der Anlass für einen neuen Blick auf die Free-Tarif-Entscheidung im PRD ist damit gegeben.

## Technical Requirements (optional)
- Quality scenarios: AC-2 und AC-4 (14 Tage ohne Nutzung, Nachweis über Supabase-Dashboard und Protokoll), EC-5 (Wartezeit höchstens 30 Sekunden je Projekt). AC-2 und AC-4 lassen sich erst nach 14 Tagen echtem Betrieb belegen; bis dahin meldet `/qa` sie als NOT VERIFIED mit dieser Voraussetzung.
- Betriebsannahmen: Supabase Free pausiert ein Projekt nach rund 7 Tagen ohne Aktivität (PRD → Anbieter-Grenzen); zwei Projekte (Dev eu-west-2, Prod eu-central-1); Budget 0 € – der Wachhalter muss in kostenlosen Tarifen laufen.
- Der Wachhalter muss von außerhalb der Datenbank kommen: Jobs in der Datenbank selbst laufen nur, solange das Projekt nicht pausiert ist.

## Open Questions
- [x] Warnt Supabase den Kontoinhaber schon **vor** dem Pausieren eines Free-Projekts (und wie viele Tage vorher), oder erst danach? → Ja: Warn-Mail etwa eine Woche vorher, Bestätigung nach dem Pausieren (Supabase-Doku „Project Pausing“, geprüft 2026-11-26 in `/architecture`).
- [x] Wie lange lässt sich ein pausiertes Free-Projekt aktuell per Klick wiederherstellen (bisher 90 Tage)? → Bis zu 1 Jahr nach dem Pausieren (gleiche Quelle, 2026-11-26).

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Prod **und** Dev werden wach gehalten | Auch das Dev-Projekt pausiert nach rund einer Woche; bei Pausen von bis zu drei Monaten wäre es sonst bei jedem Weiterbauen weg, und nach langer Pause ist die Wiederherstellung nicht mehr selbstverständlich | 2026-11-26 |
| Täglicher Lauf | Supabase pausiert nach rund 7 Tagen; täglich lässt genug Puffer für Aussetzer und Reaktion | 2026-11-26 |
| Warn-Mail erst nach **zwei** Fehlschlägen in Folge | Ein einzelner Aussetzer ist normal; nach zwei Fehlschlägen bleiben noch rund 5 Tage zum Eingreifen | 2026-11-26 |
| Tägliche Warn-Mail, solange die Störung besteht, plus eine Entwarnung | Eine einzelne Mail geht leicht unter, die Erreichbarkeit steht in wenigen Tagen auf dem Spiel; die Entwarnung bestätigt, dass die Wiederherstellung gewirkt hat | 2026-11-26 |
| Kein automatisches Wiederherstellen pausierter Projekte | Bräuchte einen dauerhaft hinterlegten Schlüssel mit Vollzugriff auf das ganze Supabase-Konto – zu großes Risiko für einen seltenen Fall; Wiederherstellen per Klick genügt | 2026-11-26 |
| Protokoll der letzten 30 Tage, nur im Dashboard, keine Seite in der App | Nachweis für Abnahme und Beruhigung; die App hat keine Betreiber-Rolle, normale Nutzer geht es nichts an | 2026-11-26 |
| Handauslösung und Test-Mail | Die Warn-Mail muss im Ernstfall ankommen – das lässt sich nur prüfen, wenn man sie vorher gezielt auslösen kann | 2026-11-26 |
| Ausfall des Auslösers selbst als Restrisiko akzeptiert, keine Zweitüberwachung | Eine zweite, unabhängige Überwachung wäre eine weitere zu wartende Stelle; Supabase-Benachrichtigung, Protokoll und Wiederherstellung per Klick federn das Risiko ab | 2026-11-26 |
