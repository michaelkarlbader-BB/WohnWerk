'use client'

import { useController, useFormContext, useWatch } from 'react-hook-form'
import { GroupBox } from '@/components/retro/window'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { AFA_MODELLE, bemessungsgrundlageCent, euroText } from '../wohnung.rules'
import { dezimalLesen, type WohnungFormular } from '../wohnung.schema'
import { DatumFeld, FeldZeile, TextFeld, ZahlFeld, feldId } from './formular-feld'

/** AC-14: building basis from the values as typed; "–" while price or land share is missing or invalid. */
export function bemessungAusFormular(
  werte: Pick<WohnungFormular, 'kaufpreis' | 'nebenkosten' | 'grundanteilArt' | 'grundanteil'>
): number | null {
  const preis = dezimalLesen(werte.kaufpreis, 2)
  const nebenkosten = dezimalLesen(werte.nebenkosten, 2)
  const grund = dezimalLesen(werte.grundanteil, 2)
  if (!preis.ok || !nebenkosten.ok || !grund.ok || grund.wert === null) return null
  if (werte.grundanteilArt === 'prozent' && grund.wert >= 10000) return null
  if (werte.grundanteilArt === 'euro' && preis.wert !== null && grund.wert >= preis.wert) return null
  return bemessungsgrundlageCent({
    kaufpreisCent: preis.wert,
    nebenkostenCent: nebenkosten.wert,
    grundanteilArt: werte.grundanteilArt,
    grundanteilCent: werte.grundanteilArt === 'euro' ? grund.wert : null,
    grundanteilHundertstel: werte.grundanteilArt === 'prozent' ? grund.wert : null,
  })
}

function GrundanteilArt() {
  const { control } = useFormContext<WohnungFormular>()
  const { field } = useController({ control, name: 'grundanteilArt' })
  return (
    <FeldZeile id={feldId('grundanteilArt')} label="Anteil Grund und Boden angeben">
      <RadioGroup
        id={feldId('grundanteilArt')}
        aria-label="Anteil Grund und Boden angeben"
        className="flex flex-wrap gap-4"
        value={field.value}
        onValueChange={field.onChange}
      >
        {(
          [
            ['prozent', 'in %'],
            ['euro', 'in €'],
          ] as const
        ).map(([wert, beschriftung]) => (
          // BUG-5: the whole 44 px row is the target on the phone (PROJ-2 AC-26).
          <Label key={wert} className="flex min-h-11 items-center gap-2 md:min-h-0">
            <RadioGroupItem id={`grundanteil-${wert}`} value={wert} />
            {beschriftung}
          </Label>
        ))}
      </RadioGroup>
    </FeldZeile>
  )
}

function AfaModell() {
  const { control } = useFormContext<WohnungFormular>()
  const { field } = useController({ control, name: 'afaModell' })
  return (
    <FeldZeile id={feldId('afaModell')} label="AfA-Modell">
      <RadioGroup
        id={feldId('afaModell')}
        aria-label="AfA-Modell"
        className="grid gap-1"
        value={field.value}
        onValueChange={field.onChange}
      >
        {[{ wert: '', beschriftung: 'noch nicht festgelegt' }, ...AFA_MODELLE].map(({ wert, beschriftung }) => (
          <Label key={wert || 'leer'} className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
            <RadioGroupItem id={`afa-${wert || 'leer'}`} value={wert} />
            {beschriftung}
          </Label>
        ))}
      </RadioGroup>
    </FeldZeile>
  )
}

function SonderAfa() {
  const { control } = useFormContext<WohnungFormular>()
  const { field } = useController({ control, name: 'sonderAfa' })
  return (
    <div className="md:col-start-2 md:pl-[13.25rem]">
      {/* BUG-5: the whole 44 px row is the target on the phone (PROJ-2 AC-26). */}
      <Label className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
        <Checkbox id={feldId('sonderAfa')} checked={field.value} onCheckedChange={(wert) => field.onChange(wert === true)} />
        Sonder-AfA § 7b EStG
      </Label>
    </div>
  )
}

/** Tab "Kauf & AfA" (AC-13, AC-14, AC-28): purchase, land share, depreciation inputs, sale. */
export function RegisterKaufAfa() {
  const { control } = useFormContext<WohnungFormular>()
  const [kaufpreis, nebenkosten, grundanteilArt, grundanteil] = useWatch({
    control,
    name: ['kaufpreis', 'nebenkosten', 'grundanteilArt', 'grundanteil'],
  })
  const bemessung = bemessungAusFormular({ kaufpreis, nebenkosten, grundanteilArt, grundanteil })

  return (
    <div className="grid gap-3">
      <GroupBox title="Kaufdaten">
        <div className="grid gap-2">
          <DatumFeld name="kaufdatum" label="Kaufdatum" />
          <DatumFeld name="uebergang" label="Übergang von Nutzen und Lasten" />
          <ZahlFeld name="kaufpreis" label="Kaufpreis" einheit="€" />
          <ZahlFeld name="nebenkosten" label="Anschaffungsnebenkosten" einheit="€" hinweis="Summe aus Notar, Grundbuch, Grunderwerbsteuer, Makler" />
        </div>
      </GroupBox>
      <GroupBox title="Grund und Boden">
        <div className="grid gap-2">
          <GrundanteilArt />
          <ZahlFeld
            key={grundanteilArt}
            name="grundanteil"
            label="Anteil Grund und Boden"
            einheit={grundanteilArt === 'euro' ? '€' : '%'}
            fest={grundanteilArt === 'euro'}
          />
          <div className="grid gap-1 md:grid-cols-[13rem_1fr] md:items-center">
            <span className="text-muted-foreground">Bemessungsgrundlage Gebäude</span>
            <output aria-label="Bemessungsgrundlage Gebäude" className="zahl font-bold md:max-w-44">
              {euroText(bemessung)}
            </output>
          </div>
        </div>
      </GroupBox>
      <GroupBox title="AfA">
        <div className="grid gap-2">
          <TextFeld name="baujahr" label="Baujahr/Fertigstellung" inputMode="numeric" maxLength={4} autoComplete="off" className="md:max-w-24" />
          <AfaModell />
          <SonderAfa />
        </div>
      </GroupBox>
      <GroupBox title="Verkauf">
        <div className="grid gap-2">
          <DatumFeld
            name="verkaufsdatum"
            label="Verkaufsdatum"
            hinweis="Ab diesem Datum gilt die Wohnung als verkauft; alle Daten bleiben erhalten."
          />
          <ZahlFeld name="verkaufspreis" label="Verkaufspreis" einheit="€" />
        </div>
      </GroupBox>
    </div>
  )
}
