'use client'

import type { ReactNode } from 'react'
import { useController, useFormContext, useWatch } from 'react-hook-form'
import { GroupBox, MessageBox } from '@/components/retro/window'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  abschreibungsplan,
  HERKUNFT_TEXT,
  HINWEIS_TEXT,
  monatJahrText,
  type Plan,
} from '../abschreibung.rules'
import { planEingabeAusFormular } from '../abschreibung.schema'
import { AFA_MODELLE, flaecheText, type Erwerbsart } from '../wohnung.rules'
import { geltendeFelder, type WohnungFormular } from '../wohnung.schema'
import { AbschreibungsplanTabelle } from './abschreibungsplan-tabelle'
import { FeldZeile } from '@/components/formular/feld-zeile'
import { DatumFeld, TextFeld, ZahlFeld, feldId } from './formular-feld'
import { datumText, dezimalLesen, euroText } from '@/lib/betrag-datum.rules'

const ERWERBSARTEN: readonly [Erwerbsart, string][] = [
  ['kauf', 'Kauf'],
  ['herstellung', 'Herstellung als Bauherr'],
]

function ErwerbsartFeld() {
  const { control } = useFormContext<WohnungFormular>()
  const { field } = useController({ control, name: 'erwerbsart' })
  return (
    <FeldZeile id={feldId('erwerbsart')} label="Erwerbsart">
      <RadioGroup
        id={feldId('erwerbsart')}
        aria-label="Erwerbsart"
        className="flex flex-wrap gap-4"
        value={field.value}
        onValueChange={field.onChange}
      >
        {ERWERBSARTEN.map(([wert, beschriftung]) => (
          // The whole 44 px row is the target on the phone (PROJ-2 AC-26).
          <Label key={wert} className="flex min-h-11 items-center gap-2 md:min-h-0">
            <RadioGroupItem id={`erwerbsart-${wert}`} value={wert} />
            {beschriftung}
          </Label>
        ))}
      </RadioGroup>
    </FeldZeile>
  )
}

function Angabe({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 md:grid-cols-[13rem_1fr]">
      <dt className="text-muted-foreground">{titel}</dt>
      <dd>{children}</dd>
    </div>
  )
}

const modellText = (wert: WohnungFormular['afaModell']) =>
  AFA_MODELLE.find((m) => m.wert === wert)?.beschriftung ?? 'noch nicht festgelegt'

/** AC-19, AC-6, AC-15: what the plan is based on. */
function PlanKopf({ plan }: { plan: Plan }) {
  const { kopf } = plan
  const herstellung = kopf.erwerbsart === 'herstellung'
  return (
    <dl className="grid gap-1">
      <Angabe titel="Erwerbsart">{herstellung ? 'Herstellung als Bauherr' : 'Kauf'}</Angabe>
      <Angabe titel="AfA-Beginn">
        {monatJahrText(kopf.afaBeginn)} ({herstellung ? 'Fertigstellung' : 'Übergang von Nutzen und Lasten'})
      </Angabe>
      <Angabe titel="Bemessungsgrundlage">
        <span className="zahl font-bold">{euroText(kopf.bmgCent)}</span> {HERKUNFT_TEXT[kopf.bmgHerkunft]}
      </Angabe>
      <Angabe titel="AfA-Modell">{modellText(kopf.afaModell)}</Angabe>
      <Angabe titel="Sonder-AfA § 7b">
        {kopf.sonderAfa ? (
          <>
            ja – § 7b-Bemessungsgrundlage <span className="zahl font-bold">{euroText(kopf.sonderBmgCent)}</span>
            {' · '}Höchstwert × Wohnfläche <span className="zahl">{euroText(kopf.sonderHoechstwertCent)}</span>
          </>
        ) : (
          'nein'
        )}
      </Angabe>
      {kopf.sonderAfa && <Angabe titel="Bauantrag/Bauanzeige">{datumText(kopf.bauantrag)}</Angabe>}
      {kopf.afaModell === 'degressiv_5a' && (
        <Angabe titel="Wechsel zu linear ab">{kopf.wechseljahr ?? '–'}</Angabe>
      )}
    </dl>
  )
}

type RegisterAbschreibungsplanProps = {
  /** Today in Europe/Berlin, from the server. */
  stichtag: string
}

/**
 * Tab "Abschreibungsplan" (PROJ-4): own inputs, then the plan calculated live from the current -
 * also unsaved - form values (AC-21). Nothing of the plan is stored.
 */
export function RegisterAbschreibungsplan({ stichtag }: RegisterAbschreibungsplanProps) {
  const { control, setValue } = useFormContext<WohnungFormular>()
  const werte = useWatch({ control }) as WohnungFormular
  const g = geltendeFelder(werte)
  const ergebnis = abschreibungsplan(planEingabeAusFormular(werte), stichtag)
  const flaeche = dezimalLesen(werte.wohnflaeche, 2)

  function vorschlagUebernehmen(jahr: number) {
    // AC-13: only the form changes; it is stored with "Speichern".
    setValue('wechseljahr', String(jahr), { shouldDirty: true, shouldValidate: false })
  }

  return (
    <div className="grid gap-3">
      <GroupBox title="Eingaben für den Abschreibungsplan">
        <div className="grid gap-2">
          <ErwerbsartFeld />
          {g.fertigstellung && <DatumFeld name="fertigstellung" label="Fertigstellungsdatum" />}
          <ZahlFeld
            name="bmgKostenabrechnung"
            label="Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater"
            einheit="€"
            hinweis={g.fertigstellung ? 'Pflicht für den Plan bei Herstellung' : 'Ersetzt den aus Kauf & AfA errechneten Wert'}
          />
          {g.bauantrag && (
            <DatumFeld
              name="bauantrag"
              label="Bauantrag/Bauanzeige gestellt am"
              hinweis="Nur für die Grenzen der Sonder-AfA § 7b – die AfA beginnt trotzdem erst mit Übergang bzw. Fertigstellung."
            />
          )}
          {g.baubeginn && (
            <DatumFeld
              name="baubeginn"
              label="Baubeginn laut Baubeginnsanzeige"
              hinweis="Nur für den Hinweis zur degressiven AfA."
            />
          )}
          {g.wechseljahr && (
            <TextFeld
              name="wechseljahr"
              label="Wechsel zu linear ab Jahr"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              className="md:max-w-24"
            />
          )}
          <p className="text-muted-foreground md:pl-[13.25rem]">
            AfA-Modell: {modellText(werte.afaModell)} · Sonder-AfA § 7b: {werte.sonderAfa ? 'ja' : 'nein'} · Wohnfläche:{' '}
            {flaecheText(flaeche.ok ? flaeche.wert : null)} – ändern unter „Kauf & AfA“ bzw. „Allgemein“
          </p>
        </div>
      </GroupBox>

      <GroupBox title="Abschreibungsplan">
        {ergebnis.art === 'fehlt' ? (
          <p className="text-muted-foreground">Für den Abschreibungsplan fehlen: {ergebnis.felder.join(', ')}</p>
        ) : ergebnis.art === 'verkauf_vor_beginn' ? (
          <p className="text-muted-foreground">Verkauf vor AfA-Beginn – kein Abschreibungsplan</p>
        ) : (
          <div className="grid gap-3">
            <PlanKopf plan={ergebnis} />
            {ergebnis.hinweise.length > 0 && (
              <MessageBox kind="warning">
                <ul aria-label="Hinweise zum Abschreibungsplan" className="grid gap-1">
                  {ergebnis.hinweise.map((code) => (
                    <li key={code}>{HINWEIS_TEXT[code]}</li>
                  ))}
                </ul>
              </MessageBox>
            )}
            {ergebnis.vorschlagWechseljahr !== null && (
              <div className="flex flex-wrap items-center gap-2">
                <span>Wechsel zu linear lohnt ab {ergebnis.vorschlagWechseljahr}</span>
                <Button type="button" variant="outline" onClick={() => vorschlagUebernehmen(ergebnis.vorschlagWechseljahr!)}>
                  Übernehmen
                </Button>
              </div>
            )}
            <AbschreibungsplanTabelle plan={ergebnis} />
          </div>
        )}
      </GroupBox>
    </div>
  )
}
