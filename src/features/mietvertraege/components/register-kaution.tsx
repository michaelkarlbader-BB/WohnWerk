'use client'

import type { ComponentProps, ReactNode } from 'react'
import { useController, useFormContext, useWatch } from 'react-hook-form'
import { GroupBox } from '@/components/retro/window'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { BetragFeld } from '@/components/formular/betrag-feld'
import { FeldZeile, fehlerAttribute } from '@/components/formular/feld-zeile'
import { dezimalLesen, euroText } from '@/lib/betrag-datum.rules'
import { einbehaltCent, KAUTIONSARTEN } from '../mietvertrag.rules'
import type { MietvertragFormular } from '../mietvertrag.schema'

type TextName = 'kautionErhaltenAm' | 'kautionskonto' | 'kautionZurueckAm'
type BetragName = 'kaution' | 'kautionZurueck'

const feldId = (name: string) => `mietvertrag-${name}`

/** "keine Angabe" in the radio group; the form keeps `''`. */
const KEINE = 'keine'

/** Single-line text or date of the deposit. */
function TextZeile({
  name,
  label,
  hinweis,
  ...rest
}: { name: TextName; label: string; hinweis?: ReactNode } & Omit<
  ComponentProps<typeof Input>,
  'name' | 'id' | 'value' | 'onChange' | 'onBlur'
>) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label={label} fehler={fehler} hinweis={hinweis}>
      <Input
        {...rest}
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
        {...fehlerAttribute(id, fehler)}
      />
    </FeldZeile>
  )
}

/** Amount in euros, German notation. */
function BetragZeile({ name, label }: { name: BetragName; label: string }) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label={label} fehler={fehler}>
      <div className="flex items-center gap-2">
        <BetragFeld
          id={id}
          name={name}
          className="md:max-w-44"
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          ref={ref}
          {...fehlerAttribute(id, fehler)}
        />
        <span aria-hidden="true">€</span>
      </div>
    </FeldZeile>
  )
}

/** Kind of deposit: the three kinds plus "keine Angabe" (= `''`). */
function Kautionsart() {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, ref },
    fieldState,
  } = useController({ control, name: 'kautionsart' })
  const id = feldId('kautionsart')
  const fehler = fieldState.error?.message
  const optionen = [...KAUTIONSARTEN, { wert: KEINE, beschriftung: 'keine Angabe' }]
  return (
    <div className="grid gap-1 md:grid-cols-[13rem_1fr] md:items-center">
      <span id={`${id}-label`} className="text-sm leading-none font-medium">
        Art
      </span>
      <RadioGroup
        id={id}
        aria-labelledby={`${id}-label`}
        className="flex flex-wrap gap-x-4 gap-y-0 md:gap-y-1"
        value={value === '' ? KEINE : value}
        onValueChange={(wert) => onChange(wert === KEINE ? '' : wert)}
        // setFocus('kautionsart') focuses the chosen (or first) option.
        ref={(element) =>
          ref(
            element && {
              focus: () =>
                (element.querySelector<HTMLElement>('[data-state="checked"]') ?? element.querySelector<HTMLElement>('[role="radio"]'))?.focus(),
            },
          )
        }
        {...fehlerAttribute(id, fehler)}
      >
        {optionen.map(({ wert, beschriftung }) => (
          // The whole 44 px row is the target on the phone (PROJ-2 AC-26).
          <Label key={wert} className="flex min-h-11 items-center gap-2 md:min-h-0">
            <RadioGroupItem id={`${id}-${wert}`} value={wert} />
            {beschriftung}
          </Label>
        ))}
      </RadioGroup>
      {fehler && (
        <p id={`${id}-fehler`} className="text-destructive md:col-start-2">
          {fehler}
        </p>
      )}
    </div>
  )
}

/** Amount kept back, live from the entered texts; only when the repayment is lower (AC-15). */
function Einbehalt() {
  const { control } = useFormContext<MietvertragFormular>()
  const [kaution, zurueck] = useWatch({ control, name: ['kaution', 'kautionZurueck'] })
  const cent = (text: string) => {
    const gelesen = dezimalLesen(text, 2)
    return gelesen.ok ? gelesen.wert : null
  }
  const einbehalt = einbehaltCent({ kautionCent: cent(kaution), kautionZurueckCent: cent(zurueck) })
  if (einbehalt === null) return null
  return (
    <div className="grid gap-1 md:grid-cols-[13rem_1fr] md:items-center">
      <span className="text-sm leading-none font-medium">Einbehalt</span>
      <p className="zahl font-bold" aria-label="Einbehalt">
        {euroText(einbehalt)}
      </p>
    </div>
  )
}

/** Tab "Kaution" (AC-15, AC-39): agreed amount, kind, receipt, deposit account and repayment. */
export function RegisterKaution() {
  return (
    <div className="grid gap-3">
      <GroupBox title="Kaution">
        <div className="grid gap-2">
          <BetragZeile name="kaution" label="Vereinbarter Betrag" />
          <Kautionsart />
          <TextZeile name="kautionErhaltenAm" label="Erhalten am" type="date" className="md:max-w-44" />
          <TextZeile
            name="kautionskonto"
            label="Kautionskonto"
            maxLength={200}
            autoComplete="off"
            hinweis="Nur Angaben zum Kautionskonto – keine weiteren Bankdaten des Mieters."
          />
        </div>
      </GroupBox>
      <GroupBox title="Rückzahlung">
        <div className="grid gap-2">
          <TextZeile name="kautionZurueckAm" label="Zurückgezahlt am" type="date" className="md:max-w-44" />
          <BetragZeile name="kautionZurueck" label="Rückzahlungsbetrag" />
          <Einbehalt />
        </div>
      </GroupBox>
    </div>
  )
}
