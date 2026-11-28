# Datenschutz-Protokoll – was WohnWerk mit personenbezogenen Daten macht

> Die ehrliche Übersicht, welche personenbezogenen Daten WohnWerk verarbeitet, wozu und wie lange.
>
> - Erstellt und aktuell gehalten von `/dsgvo`, ein Eintrag je Verarbeitungszweck.
> - Wächst mit dem Produkt: Ändert ein Feature, was gespeichert wird, ändert sich sein Eintrag.
> - **Flughöhe:** Zwecke, Rechtsgrundlagen, Aufbewahrung, wer die Daten noch sieht. Felddetails stehen in `docs/data-model.md` und den Feature-Designs.
>
> Entspricht weitgehend dem Verarbeitungsverzeichnis (Art. 30 DSGVO) – ist aber ein technisches Dokument, keine rechtliche Erklärung. Ein Anwalt oder Datenschutzberater hat das letzte Wort.

**Anwendbares Recht:** DSGVO (EU/DE) inkl. BDSG, TDDDG, DDG – Regeln in `docs/law/gdpr.md`
**Datenschutz-Stufe:** standard (`docs/PRD.md` → Rahmenbedingungen)
**Verantwortlicher:** Michael Bader (Privatperson), Anschrift: siehe Impressum – ändert sich bei gewerblichem Angebot
**Zuletzt geprüft:** 2026-11-28 (PROJ-8 und PROJ-7 bei der Spezifikation; davor PROJ-6 am 2026-11-27, PROJ-5 am 2026-11-26, PROJ-3 am 2026-11-18, PROJ-1, PROJ-2 am 2026-11-14)

---

## Verarbeitungstätigkeiten

| Zweck | Daten | Wessen | Rechtsgrundlage | Aufbewahrung | Beteiligte Dienste |
|---------|------|-------|------------------|-----------|---------------------|
| Benutzerkonten betreiben (PROJ-1) | E-Mail-Adresse, Passwort-Hash, Anzeigename (optional), 2FA-Faktoren, Sitzungen, Zeitpunkt der letzten Aktivität (Cookie) | registrierte Nutzer | Art. 6 Abs. 1 lit. b DSGVO (Nutzungsvertrag) | bis zur Kontolöschung (sofort); unbestätigte Registrierungen nach 7 Tagen; Sitzung endet beim Schließen des Browsers bzw. nach 30 Min. Inaktivität (Sitzungs-Cookies ohne Ablaufdatum plus Aktivitäts-Cookie – unbedingt erforderlich, siehe Gerätespeicher) | Supabase, Vercel |
| Freigabeliste für die Registrierung (PROJ-1) | E-Mail-Adressen eingeladener Personen, optionale Notiz des Betreibers (max. 200 Zeichen) | Eingeladene und Nutzer | Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse: Zugang beschränken) | bis zur Entfernung durch den Betreiber; Pflege im Supabase-Dashboard. **Offen:** bleibt nach einer Kontolöschung bisher stehen (siehe Offene Punkte) | Supabase |
| Schutz vor Missbrauch der Anmeldung (PROJ-1) | Fehlversuche je E-Mail-Adresse (auch unbekannte Adressen; Art und Zeitpunkt, **keine** IP in der eigenen Tabelle); IP-Adresse und Geräte-/Browsersignale beim CAPTCHA; Anmelde-Protokoll und IP-Ratenbegrenzung des Auth-Dienstes | alle, die Anmeldung/Registrierung aufrufen | Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse: Sicherheit, Art. 32) | Fehlversuche nach 24 h gelöscht; Auth-Protokoll: Dauer laut Supabase – **nicht ermittelt** | Supabase, Cloudflare Turnstile |
| E-Mails zum Konto versenden (PROJ-1) | E-Mail-Adresse, Link-Token, Mailinhalt (Bestätigung, Passwort, E-Mail-Wechsel, „bereits registriert“, Sicherheitshinweis) | Nutzer, Eingeladene | Art. 6 Abs. 1 lit. b DSGVO; Sicherheitshinweise zusätzlich Art. 32 | in WohnWerk nur für den Versand; Versandprotokolle beim Mail-Dienst – Dauer **nicht ermittelt** | Supabase (Entwicklung), Brevo (App-Mails; ab Go-live alle Mails) |
| Fehler protokollieren (PROJ-1, PROJ-2) | Fehlermeldung, Zeitpunkt, aufgerufene Adresse (nur Bereich + Datensatz-ID); **ohne** Passwort, Token, vollständige E-Mail-Adresse oder Eingabewerte | Nutzer | Art. 6 Abs. 1 lit. f DSGVO (Betrieb und Fehlerbehebung) | Server-Protokoll laut Vercel – **nicht ermittelt**; Fehler-Tracking-Dienst wird bei `/deploy` entschieden | Vercel |
| Darstellung und Fenstergröße merken (PROJ-2) | Hell/Dunkel/Wie System, Fenster maximiert ja/nein – kein Personenbezug im Wert | Nutzer des Geräts | kein personenbezogenes Datum im Wert; Zugriff auf das Endgerät nach § 25 Abs. 2 Nr. 2 TDDDG (vom Nutzer ausdrücklich gewählt) | bis der Nutzer die Browserdaten löscht bzw. 1 Jahr (Cookie); „Wiederherstellen“ löscht das Cookie | keine (nur im Browser) |
| Wohnungen verwalten (PROJ-3) | Anschrift, Grundbuchangaben, Kauf-/Verkaufs- und Steuerdaten, Hausgeld und Jahresabrechnungen, Freitext-Notiz (des Nutzers); Name der Verwaltung, Ansprechpartner, Telefon, E-Mail (Dritte); Namen und Anteile der Miteigentümer (Dritte) | Nutzer; Ansprechpartner der WEG-Verwaltung; Miteigentümer | Nutzer: Art. 6 Abs. 1 lit. b DSGVO (Nutzungsvertrag); Dritte: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse des Nutzers an der Verwaltung seines Eigentums; geschäftliche Kontaktdaten bzw. Grundbuch-Miteigentum, erwartbar) | bis der Nutzer die Wohnung oder sein Konto löscht (sofort, mit allen abhängigen Einträgen); verkaufte Wohnungen bleiben bis zur Löschung durch den Nutzer (eigene steuerliche Nachweispflicht) | Supabase, Vercel |
| Mieter verwalten (PROJ-5) | Anrede, Vor- und Nachname, Telefon, E-Mail, weitere Anschrift (z. B. nach dem Auszug), Freitext-Notiz – **kein** Geburtsdatum, **keine** Bankverbindung, keine Ausweis- oder Bonitätsdaten | Mieter des Nutzers (aktuelle, künftige, ehemalige) | Art. 6 Abs. 1 lit. b DSGVO aus Sicht des Nutzers als Vermieter (Durchführung und Abwicklung des Mietverhältnisses bzw. dessen Anbahnung); Betrieb von WohnWerk für den Nutzer: Art. 6 Abs. 1 lit. b (Nutzungsvertrag) | bis der Nutzer den Mieter oder sein Konto löscht (sofort); Kontaktdaten lassen sich jederzeit einzeln leeren. Kein automatisches Löschen: Der Nutzer ist als Vermieter Verantwortlicher für seine Mieterdaten und entscheidet selbst über deren Löschung (entschieden 2026-11-26) | Supabase, Vercel |
| Mietverträge verwalten (PROJ-6) | Zuordnung Mieter ↔ Wohnung mit Mietbeginn/-ende und Vermietungszeitraum, Vertragsart (ggf. Indexausgangswert), Miete (Kaltmiete, Vorauszahlungen/Pauschalen, Zuschläge), Kaution (Betrag, Art, Eingang, Rückzahlung, Einbehalt), Freitext **Kautionskonto** (z. B. Bank und Kontonummer – kann ein Sparbuch des Mieters sein), Freitext-Notiz | Mieter des Nutzers (aktuelle, künftige, ehemalige) | Art. 6 Abs. 1 lit. b DSGVO aus Sicht des Nutzers als Vermieter (Durchführung und Abwicklung des Mietverhältnisses, Kautionsanlage nach § 551 BGB); Betrieb von WohnWerk für den Nutzer: Art. 6 Abs. 1 lit. b (Nutzungsvertrag) | bis der Nutzer den Vertrag oder sein Konto löscht (sofort, mit Miete, Kaution und Mieterzuordnung); Wohnung und Mieter mit Vertrag sind gegen Löschen gesperrt; einzelne Angaben lassen sich jederzeit leeren. Kein automatisches Löschen (wie PROJ-5, Entscheidung 2026-11-26) | Supabase, Vercel |
| Mietanpassungen verwalten (PROJ-7) | je Vertrag: Gültig-ab-Datum, Freitext **Grund** (Pflicht, ≤ 200 Zeichen), neue Beträge der Mietbestandteile (auch hinzugefügte/entfallene Zuschläge und Vorauszahlungen), optional neuer Indexstand – ergibt den Mietverlauf des Mieters | Mieter des Nutzers (aktuelle, künftige, ehemalige) | Art. 6 Abs. 1 lit. b DSGVO aus Sicht des Nutzers als Vermieter (Durchführung des Mietverhältnisses, Nachweis der Mieteinnahmen); Betrieb von WohnWerk für den Nutzer: Art. 6 Abs. 1 lit. b (Nutzungsvertrag) | bis der Nutzer die Anpassung, den Vertrag oder sein Konto löscht (sofort); Bearbeiten ersetzt den alten Stand ohne Versionen. Kein automatisches Löschen (wie PROJ-5/PROJ-6) | Supabase, Vercel |
| Darlehen verwalten (PROJ-8) | Bezeichnung, Darlehensgeber (Bank oder **Name einer Privatperson** bei Privatdarlehen), Darlehensnummer, Darlehensbetrag, Auszahlungen, Konditionen (Zins, Rate, Zinsbindung, Bereitstellungszins, Sondertilgungslimit), Sondertilgungen, Konditionsänderungen, Restschuld laut Bank zu Stichtagen, Freitext-Notiz – **keine** Namen von Darlehensnehmern, Mitschuldnern oder Bankberatern als eigene Felder | Nutzer (eigene Finanzdaten); private Darlehensgeber (nur Name) | Nutzer: Art. 6 Abs. 1 lit. b DSGVO (Nutzungsvertrag); private Darlehensgeber: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse des Nutzers, seine Finanzierung zu verwalten; Name des eigenen Vertragspartners, erwartbar) | bis der Nutzer das Darlehen oder sein Konto löscht (sofort, mit Auszahlungen, Ereignissen und Stichtagen); getilgte Darlehen bleiben bis zur Löschung durch den Nutzer (eigene steuerliche Nachweispflicht). Kein automatisches Löschen | Supabase, Vercel |

### Gerätespeicher (Cookies / localStorage, § 25 TDDDG)

Für die Datenschutzerklärung: WohnWerk setzt **keine** Analyse-, Werbe- oder Tracking-Cookies und lädt keine solchen Dienste. Deshalb ist kein Cookie-Banner vorgesehen.

| Name | Art | Zweck | Dauer | Gesetzt von | Einwilligung |
|------|-----|-------|-------|-------------|--------------|
| Supabase-Sitzungs-Cookies (`sb-…`) | Cookie | Anmeldung halten | bis zum Schließen des Browsers | PROJ-1 | nein – unbedingt erforderlich |
| Aktivitäts-Cookie (letzte Aktivität) | Cookie | Abmeldung nach 30 Min. Inaktivität | Sitzung | PROJ-1 | nein – unbedingt erforderlich (Sicherheit) |
| Cloudflare Turnstile | Skript/Browsersignale | CAPTCHA auf Anmelden, Registrieren, Passwort vergessen | laut Cloudflare – **nicht ermittelt** | PROJ-1 | Anwaltsfrage offen (siehe unten) |
| `wohnwerk-darstellung` | localStorage | Hell/Dunkel/Wie System | bis Browserdaten gelöscht | PROJ-2 | nein – vom Nutzer gewählte Einstellung |
| `wohnwerk-fenster` | Cookie | Fenster maximiert | 1 Jahr | PROJ-2 | nein – vom Nutzer gewählte Einstellung |

## Besondere Kategorien (Art. 9 DSGVO)

- keine in PROJ-1, PROJ-2, PROJ-3, PROJ-5, PROJ-6, PROJ-7 und PROJ-8 (Notizfelder sind für Wohnungs- bzw. Vertragsangaben gedacht; keine Gesundheits- o. ä. Angaben vorgesehen).
- **Risiko Mieter-Notiz (PROJ-5):** Ein Freitextfeld zu einer Person lädt zu Angaben wie „Rollstuhlfahrer“, „krank“ oder „Mietrückstand wegen Jobverlust“ ein – das wären Gesundheitsdaten (Art. 9) bzw. unnötige Angaben. Gegenmaßnahme: Hinweis direkt am Feld (PROJ-5 AC), keine Pflicht und keine Auswertung des Felds.
- **Risiko Vertrags-Notiz und Kautionseinbehalt (PROJ-6):** gleiche Gefahr wie bei der Mieter-Notiz (z. B. Gründe für einen Einbehalt, Lebensumstände). Gegenmaßnahme: derselbe Hinweis am Notizfeld (PROJ-6 AC); der Einbehalt wird nur als Betrag erfasst, ohne Begründungsfeld.
- **Risiko Grund einer Mietanpassung (PROJ-7):** Pflicht-Freitext je Anpassung; lädt zu Angaben wie „Erhöhung ausgesetzt wegen Krankheit“ ein. Gegenmaßnahme: Hinweis mit Beispiel „Staffelstufe 3“ direkt am Feld (PROJ-7 AC-33), Feld nur in der Registerkarte „Anpassungen“ des Vertrags, keine Auswertung.

## Auftragsverarbeiter

| Dienst | Was er verarbeitet | Region | AVV abgeschlossen | Außerhalb angemessener Länder? |
|---------|-------------------|--------|------------------|----------------|
| Supabase | alle Anwendungsdaten, Auth | Prod: eu-central-1 (Frankfurt); Dev/Test: eu-west-2 (London, nur Testdaten – UK-Angemessenheitsbeschluss) | ☑ – DPA ist Teil der Nutzungsbedingungen (Abschn. 7(b), Version 1 vom 01.08.2026); PDF: `docs/legal/supabase-dpa-v1_abgerufen-2026-11-14.pdf` | Vertragspartner Supabase Pte. Ltd. (Singapur); Übermittlung über EU-Standardvertragsklauseln (Modul 2) und UK-Zusatz im DPA |
| Vercel | Anfragen, Server-Logs (IP, Adressen, Fehlermeldungen) | Funktionsregion **fra1 (Frankfurt)**, festgelegt in `vercel.json`; statische Inhalte über das weltweite Vercel-Netz | ☒ **nicht abgedeckt im Hobby-Tarif** – DPA (Stand 17.03.2026) gilt laut §1 nur für Pro und Enterprise; **Ausnahme vom Nutzer akzeptiert 2026-11-15** | Vercel Inc. (USA); im DPA EU-Standardvertragsklauseln (Modul 2); Hobby nur für „personal or non-commercial use“ und Inhalte dürfen für KI-Training genutzt werden (Terms §3, §4) |
| Cloudflare Turnstile (CAPTCHA) | IP, Browser-/Gerätesignale | global – **nicht ermittelt** | ☑ – DPA (v6.4, 03.04.2026) ist Teil der Self-Serve-Bedingungen (§6.1); PDF: `docs/legal/cloudflare-dpa-v6.4_abgerufen-2026-11-15.pdf` | Cloudflare, Inc. (USA); EU-US Data Privacy Framework, ersatzweise EU-Standardvertragsklauseln. **Achtung:** Für die Verbesserung von Turnstile ist Cloudflare eigener Verantwortlicher (Turnstile Privacy Addendum §4) – in der Datenschutzerklärung nennen |
| Brevo (E-Mail-Versand) | E-Mail-Adresse, Mailinhalt, Versandprotokolle (Aufbewahrung **nicht ermittelt**) | EU (Sitz Frankreich) – Rechenzentrum **nicht ermittelt** | ☑ – AVV ist Anhang 3 der Nutzungsbedingungen (Fassung 01.10.2025), gilt ohne eigenen Abschluss; PDF: `docs/legal/brevo-nutzungsbedingungen-mit-dpa_2025-10-01_abgerufen-2026-11-15.pdf` | nein (EU-Unternehmen) |
| Supabase-Testversand (nur Entwicklung) | E-Mail-Adresse, Mailinhalt | wie Supabase | über Supabase-AVV | wie Supabase |

## Betroffenenrechte

| Recht | DSGVO | Wie WohnWerk es erfüllt |
|-------|------|------------------------------|
| Auskunft / Kopie | Art. 15 | Kontoeinstellungen zeigen alle gespeicherten Kontodaten (PROJ-1); Gesamtexport über PROJ-10; sonst per E-Mail an den Verantwortlichen, manuell |
| Berichtigung | Art. 16 | Anzeigename, E-Mail, Passwort selbst änderbar (PROJ-1) |
| Löschung | Art. 17 | „Konto löschen“ – sofort und endgültig (PROJ-1); Reste: Fehlversuche bis 24 h, Versand-/Auth-Protokolle der Dienstleister nach deren Fristen (**nicht ermittelt**); Freigabelisten-Eintrag siehe Offene Punkte. Gerätespeicher löscht der Nutzer über seinen Browser |
| Datenübertragbarkeit | Art. 20 | JSON-/CSV-Export (PROJ-10) |
| Widerspruch | Art. 21 | gegen Sicherheitsmaßnahmen (lit. f) per E-Mail; zwingende Gründe für Missbrauchsschutz werden geprüft |

> Frist: **ein Kalendermonat** (Art. 12 Abs. 3 DSGVO), verlängerbar um zwei Monate bei komplexen Fällen, wenn die Person im ersten Monat informiert wird.

## Offene Punkte

- [x] AVV mit Supabase: kein eigener Abschluss nötig, der DPA gilt über die Nutzungsbedingungen – aktuelle Fassung (https://supabase.com/legal/dpa) als PDF ablegen → erledigt 2026-11-14 (`docs/legal/supabase-dpa-v1_abgerufen-2026-11-14.pdf`)
- [x] **Hosting entscheiden:** Vercel Hobby hat keinen AVV (DPA nur für Pro/Enterprise) und ist nur für nicht-kommerzielle Nutzung erlaubt – Vercel Pro, anderer Anbieter oder Klärung mit Vercel; danach Funktionsregion Frankfurt festlegen → entschieden 2026-11-15: Vercel Hobby **ohne AVV**, vom Nutzer bewusst akzeptierte Ausnahme für den Eigenbetrieb; Wechsel auf Vercel Pro vor dem Angebot an Dritte (`docs/pflichtschritte.md` Stufe 4)
- [x] AVV mit Cloudflare: gilt über die Self-Serve-Bedingungen – aktuelle DPA-Fassung (https://www.cloudflare.com/cloudflare-customer-dpa/) als PDF ablegen → erledigt 2026-11-15 (`docs/legal/cloudflare-dpa-v6.4_abgerufen-2026-11-15.pdf`)
- [x] AVV mit Brevo abschließen; Versand-Domain `wohnwerk-mb.de` bei Brevo verifizieren (SPF, DKIM, DMARC) vor dem ersten `/deploy` – entschieden in PROJ-1 design.md → erledigt 2026-11-15: AVV gilt über die Nutzungsbedingungen (`docs/legal/brevo-nutzungsbedingungen-mit-dpa_2025-10-01_abgerufen-2026-11-15.pdf`); Domain `wohnwerk-mb.de` bei Brevo authentifiziert, Absender einheitlich `noreply@wohnwerk-mb.de` (App-Mails und Supabase-SMTP im Dev-Projekt), Versand und Bestätigungslink laut Nutzer erfolgreich getestet
- [ ] Aufbewahrungsdauer des Supabase-Auth-Protokolls (IP-Adressen) ermitteln und eintragen
- [ ] Aufbewahrung der Brevo-Versandprotokolle und der Vercel-Server-Logs ermitteln und eintragen
- [ ] Freigabelisten-Eintrag bei Kontolöschung mitlöschen – **entschieden 2026-11-14**, Umsetzung per `/refine PROJ-1`
- [ ] Notizfeld der Freigabeliste streichen – **entschieden 2026-11-14**, Umsetzung per `/refine PROJ-1`
- [ ] Browser-Tab-Titel ohne Detailnamen – **entschieden 2026-11-14**, Umsetzung per `/refine PROJ-2` (die Kriterien zu Gerätespeicher und Protokollen hat der Product Owner nicht übernommen)
- [x] Datenschutzerklärung muss die Tabelle „Gerätespeicher“ und Cloudflare/Brevo/Vercel/Supabase nennen → Entwurf 2026-11-15 in `src/app/datenschutz/page.tsx`, rechtliche Prüfung durch den Nutzer offen
- [ ] Datenschutzerklärung und Impressum erstellen (Generator oder Anwalt) – vor dem ersten `/deploy`
- [ ] Vor dem Angebot an Dritte: Rollenklärung für Mieterdaten (siehe Fragen unten)
- [ ] **Informationspflicht gegenüber den Mietern (Art. 13/14 DSGVO) – Aufgabe des Nutzers als Vermieter, nicht der App:** Mieter erfahren, dass ihre Daten zur Verwaltung des Mietverhältnisses gespeichert werden (üblich: Datenschutzhinweis zum Mietvertrag). Prüfen, ob die eigenen Mietverträge einen solchen Hinweis haben (seit 2026-11-26, PROJ-5; gilt mit PROJ-6 auch für Vertrags- und Kautionsdaten)
- [x] Aufbewahrung ehemaliger Mieter → entschieden 2026-11-26: Der Vermieter ist für seine Mieterdaten verantwortlich; sie bleiben, bis er sie oder sein Konto löscht. WohnWerk löscht nicht automatisch und erinnert nicht
- [x] **Vercel ohne AVV und Mieterdaten:** Mit PROJ-5 laufen Kontaktdaten der Mieter durch Vercel (Seitenaufbau, Server-Logs) → Ausnahme vom 2026-11-15 vom Nutzer am 2026-11-26 auch dafür bestätigt; Wechsel auf Vercel Pro weiterhin vor dem Angebot an Dritte
- [x] **Vercel ohne AVV und Vertragsdaten (PROJ-6):** Mit PROJ-6 laufen zusätzlich Miethöhen, Kautionsdaten und das Freitextfeld Kautionskonto (Bank, Kontonummer) durch Vercel → Ausnahme vom 2026-11-15 vom Nutzer am 2026-11-27 auch dafür bestätigt; Wechsel auf Vercel Pro weiterhin vor dem Angebot an Dritte
- [x] **Vercel ohne AVV und Mietanpassungen (PROJ-7):** keine neue Datenkategorie – Miethöhen sind von der Bestätigung vom 2026-11-27 erfasst; der Freitext „Grund“ entspricht der Vertragsnotiz → keine erneute Entscheidung nötig (2026-11-28)
- [ ] Export (PROJ-10) muss die Mietanpassungen enthalten (Art. 15, Art. 20) – beim Spezifizieren von PROJ-10 berücksichtigen
- [x] **Vercel ohne AVV und Darlehensdaten (PROJ-8):** keine neue Kategorie gegenüber den Kauf- und Steuerdaten der Wohnungen (PROJ-3) – eigene Finanzdaten des Nutzers, von der Ausnahme vom 2026-11-15 erfasst; Darlehensnummer bleibt optional. Neu ist nur der Name privater Darlehensgeber – entspricht den Miteigentümer-Namen aus PROJ-3, ebenfalls von der Ausnahme erfasst (2026-11-28)
- [ ] Export (PROJ-10) muss Darlehen mit Auszahlungen, Ereignissen und Stichtagen enthalten (Art. 15, Art. 20) – beim Spezifizieren von PROJ-10 berücksichtigen

## Für einen Anwalt / Datenschutzberater

- **Rollen bei Mieterdaten, sobald andere Vermieter WohnWerk nutzen** (Produktentscheidung 2026-11-26: der Vermieter ist Verantwortlicher für seine Mieterdaten; zu bestätigen bleibt die Folge für den Betreiber): Jeder Vermieter erfasst Daten seiner Mieter (Kontaktdaten PROJ-5, Vertrags-, Miet- und Kautionsdaten einschließlich Kautionskonto PROJ-6), der Ansprechpartner seiner WEG-Verwaltungen und seiner Miteigentümer (PROJ-3). Ist der Betreiber von WohnWerk dann Auftragsverarbeiter der Vermieter (mit AVV zwischen WohnWerk und jedem Nutzer, z. B. in den AGB) – und welche Pflichten folgen daraus für den Betreiber als Privatperson bzw. später als Unternehmen?
- **CAPTCHA ohne Einwilligung:** Cloudflare Turnstile wird auf Anmelde- und Registrierungsformularen geladen und verarbeitet IP- und Browsersignale. Reicht hier „unbedingt erforderlich“ nach § 25 Abs. 2 Nr. 2 TDDDG plus Information in der Datenschutzerklärung, oder ist eine Einwilligung nötig? Kurz mitbestätigen lassen: Das 1-Jahres-Cookie für „Fenster maximiert“ und der localStorage-Eintrag für die Darstellung werden nur nach ausdrücklicher Wahl des Nutzers gesetzt – ebenfalls ohne Einwilligung zulässig?
- **Impressumspflicht als Privatperson:** Ist für eine nur privat genutzte, aber öffentlich erreichbare Web-App mit Anmeldeseite ein Impressum nach DDG nötig – und ab wann (Einladung erster Testnutzer, gewerbliches Angebot)?
