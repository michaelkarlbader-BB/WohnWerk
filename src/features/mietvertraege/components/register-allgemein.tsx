'use client'

// Tab "Allgemein" of a lease (AC-10, AC-11, AC-12, AC-39, EC-9, EC-11): apartment, tenants,
// term, own rental period, kind of lease with the index values, and the note. Reads and writes
// the react-hook-form context of the detail; validation runs there with the zod schema.
import type { ComponentProps, ReactNode } from 'react'
import { useController, useFormContext, useWatch, type FieldPath } from 'react-hook-form'
import { FeldZeile, fehlerAttribute } from '@/components/formular/feld-zeile'
import { GroupBox } from '@/components/retro/window'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { VERTRAGSARTEN, type Auswahl, type AuswahlWohnung, type Vertragsart } from '../mietvertrag.rules'
import type { MietvertragFormular } from '../mietvertrag.schema'
import { MieterAuswahl } from './mieter-auswahl'

export const HINWEIS_NOTIZ = 'Bitte keine Angaben zu Gesundheit, Religion oder anderen sensiblen Themen.'
export const HINWEIS_VERMIETET = 'Nur ausfüllen, wenn du die Wohnung vermietet gekauft oder verkauft hast.'

type Name = FieldPath<MietvertragFormular>

const feldId = (name: string) => `mietvertrag-${name.replaceAll('.', '-')}`

// German order: Ä next to A, upper/lower case ignored, numbers compared naturally ("WE 2" < "WE 10").
const TEXT = new Intl.Collator('de-DE', { numeric: true, sensitivity: 'base' })

/** Apartments for the selection: sorted by name, sold ones marked but still selectable (EC-11). */
export function wohnungsAngebot(wohnungen: readonly AuswahlWohnung[]) {
  return [...wohnungen]
    .sort((a, b) => TEXT.compare(a.bezeichnung, b.bezeichnung))
    .map((w) => ({ id: w.id, name: w.verkauf !== null ? `${w.bezeichnung} (verkauft)` : w.bezeichnung }))
}

// ---- Fields ---------------------------------------------------------------------------------

type TextFeldProps = {
  name: Name
  label: string
  pflicht?: boolean
  hinweis?: ReactNode
} & Omit<ComponentProps<typeof Input>, 'name' | 'id' | 'value' | 'onChange' | 'onBlur'>

/** Single-line text (also date via `type`). */
function TextFeld({ name, label, pflicht, hinweis, ...rest }: TextFeldProps) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label={label} pflicht={pflicht} fehler={fehler} hinweis={hinweis}>
      <Input
        {...rest}
        id={id}
        name={name}
        required={pflicht}
        aria-required={pflicht || undefined}
        value={String(value ?? '')}
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
        {...fehlerAttribute(id, fehler)}
      />
    </FeldZeile>
  )
}

/** Date without time as `YYYY-MM-DD`; empty = no value. */
function DatumFeld(props: Omit<TextFeldProps, 'type'>) {
  return <TextFeld {...props} type="date" className="md:max-w-44" />
}

function WohnungFeld({ wohnungen }: { wohnungen: readonly AuswahlWohnung[] }) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name: 'wohnungId' })
  const id = feldId('wohnungId')
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Wohnung" pflicht fehler={fehler}>
      <Select
        value={value}
        onValueChange={onChange}
        onOpenChange={(offen) => {
          if (!offen) onBlur()
        }}
      >
        <SelectTrigger id={id} ref={ref} aria-required className="min-h-11 md:min-h-0 md:max-w-sm" {...fehlerAttribute(id, fehler)}>
          <SelectValue placeholder="Wohnung wählen…" />
        </SelectTrigger>
        <SelectContent>
          {wohnungsAngebot(wohnungen).map((w) => (
            <SelectItem key={w.id} value={w.id} className="min-h-11 md:min-h-0">
              {w.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FeldZeile>
  )
}

function MieterFeld({ alle, mieterFehler }: { alle: Auswahl['mieter']; mieterFehler?: Record<string, string> }) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange },
    fieldState,
  } = useController({ control, name: 'mieterIds' })
  const id = feldId('mieterIds')
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Mieter" pflicht fehler={fehler}>
      <MieterAuswahl
        id={id}
        alle={alle}
        gewaehlt={value}
        onChange={onChange}
        zeilenFehler={mieterFehler}
        beschreibung={fehler ? `${id}-fehler` : undefined}
      />
    </FeldZeile>
  )
}

function VertragsartFeld() {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, ref },
    fieldState,
  } = useController({ control, name: 'vertragsart' })
  const id = feldId('vertragsart')
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Vertragsart" fehler={fehler}>
      <RadioGroup
        id={id}
        ref={ref}
        aria-label="Vertragsart"
        className="flex flex-wrap gap-x-4 gap-y-1"
        value={value}
        onValueChange={(wert) => onChange(wert as Vertragsart)}
        {...fehlerAttribute(id, fehler)}
      >
        {VERTRAGSARTEN.map(({ wert, beschriftung }) => (
          // The whole 44 px row is the target on the phone (PROJ-2 AC-26).
          <Label key={wert} className="flex min-h-11 items-center gap-2 md:min-h-0">
            <RadioGroupItem id={`${id}-${wert}`} value={wert} />
            {beschriftung}
          </Label>
        ))}
      </RadioGroup>
    </FeldZeile>
  )
}

function NotizFeld() {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name: 'notiz' })
  const id = feldId('notiz')
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Notiz" fehler={fehler} hinweis={HINWEIS_NOTIZ}>
      <Textarea
        id={id}
        name="notiz"
        rows={4}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
        {...fehlerAttribute(id, fehler)}
      />
    </FeldZeile>
  )
}

// ---- Tab ------------------------------------------------------------------------------------

type RegisterAllgemeinProps = {
  auswahl: Auswahl
  /** Error per chosen tenant ID from the server, e.g. "Diesen Mieter gibt es nicht mehr." (EC-5). */
  mieterFehler?: Record<string, string>
}

/** Tab "Allgemein": apartment, tenants, term, kind of lease and note. */
export function RegisterAllgemein({ auswahl, mieterFehler }: RegisterAllgemeinProps) {
  const { control } = useFormContext<MietvertragFormular>()
  const vertragsart = useWatch({ control, name: 'vertragsart' })

  return (
    <div className="grid gap-3">
      <GroupBox title="Vertrag">
        <div className="grid gap-2">
          <WohnungFeld wohnungen={auswahl.wohnungen} />
          <MieterFeld alle={auswahl.mieter} mieterFehler={mieterFehler} />
        </div>
      </GroupBox>
      <GroupBox title="Laufzeit">
        <div className="grid gap-2">
          <DatumFeld name="mietbeginn" label="Mietbeginn" pflicht />
          <DatumFeld name="mietende" label="Mietende" />
          <DatumFeld name="vermietetAb" label="Von mir vermietet ab" />
          <DatumFeld name="vermietetBis" label="Von mir vermietet bis" />
          <p className="text-muted-foreground md:pl-[13.25rem]">{HINWEIS_VERMIETET}</p>
        </div>
      </GroupBox>
      <GroupBox title="Vertragsart">
        <div className="grid gap-2">
          <VertragsartFeld />
          {/* EC-9: hidden for other kinds; the schema drops the values on save. */}
          {vertragsart === 'index' && (
            <>
              <TextFeld
                name="indexMonat"
                label="Ausgangsmonat"
                placeholder="MM.JJJJ"
                inputMode="numeric"
                autoComplete="off"
                className="md:max-w-32"
              />
              <TextFeld
                name="indexStand"
                label="Indexstand"
                placeholder="z. B. 117,6"
                inputMode="decimal"
                autoComplete="off"
                className="md:max-w-32"
              />
            </>
          )}
        </div>
      </GroupBox>
      <GroupBox title="Notiz">
        <NotizFeld />
      </GroupBox>
    </div>
  )
}
