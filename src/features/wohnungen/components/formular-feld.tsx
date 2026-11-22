'use client'

// Labelled fields of the apartment form: label left (desktop) or on top (phone), the field,
// and its error in red underneath (design system → Formulare). Every field reads its value
// and error from the react-hook-form context of the detail.
import type { ComponentProps, ReactNode } from 'react'
import { useController, useFormContext, type FieldPath } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { WohnungFormular } from '../wohnung.schema'
import { BetragFeld } from './betrag-feld'

type Name = FieldPath<WohnungFormular>

export const feldId = (name: string) => `wohnung-${name.replaceAll('.', '-')}`

type FeldZeileProps = {
  id: string
  label: string
  pflicht?: boolean
  fehler?: string
  hinweis?: ReactNode
  children: ReactNode
}

/** Label, field and error message; the field gets `id`, `aria-invalid` and `aria-describedby` from the caller. */
export function FeldZeile({ id, label, pflicht, fehler, hinweis, children }: FeldZeileProps) {
  return (
    <div className="grid gap-1 md:grid-cols-[13rem_1fr] md:items-center">
      <Label htmlFor={id}>
        {label}
        {pflicht && <span aria-hidden="true"> *</span>}
      </Label>
      <div className="min-w-0">{children}</div>
      {hinweis && <p className="text-muted-foreground md:col-start-2">{hinweis}</p>}
      {fehler && (
        <p id={`${id}-fehler`} className="text-destructive md:col-start-2">
          {fehler}
        </p>
      )}
    </div>
  )
}

/** aria attributes for a field with an optional error. */
export function fehlerAttribute(id: string, fehler: string | undefined) {
  return fehler ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-fehler` } : {}
}

type TextFeldProps = {
  name: Name
  label: string
  pflicht?: boolean
  hinweis?: ReactNode
} & Omit<ComponentProps<typeof Input>, 'name' | 'id' | 'value' | 'onChange' | 'onBlur'>

/** Single-line text (also date, phone, e-mail via `type`). */
export function TextFeld({ name, label, pflicht, hinweis, ...rest }: TextFeldProps) {
  const { control } = useFormContext<WohnungFormular>()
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

/** Date without time; empty = no value. */
export function DatumFeld(props: Omit<TextFeldProps, 'type'>) {
  return <TextFeld {...props} type="date" className="md:max-w-44" />
}

type ZahlFeldProps = {
  name: Name
  label: string
  stellen?: number
  fest?: boolean
  einheit?: string
  pflicht?: boolean
  hinweis?: ReactNode
}

/** Amount or decimal number in German notation, with an optional unit after the field. */
export function ZahlFeld({ name, label, stellen = 2, fest = true, einheit, pflicht, hinweis }: ZahlFeldProps) {
  const { control } = useFormContext<WohnungFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label={label} pflicht={pflicht} fehler={fehler} hinweis={hinweis}>
      <div className="flex items-center gap-2">
        <BetragFeld
          id={id}
          name={name}
          className="md:max-w-44"
          stellen={stellen}
          fest={fest}
          value={String(value ?? '')}
          onChange={onChange}
          onBlur={onBlur}
          ref={ref}
          {...fehlerAttribute(id, fehler)}
        />
        {einheit && <span aria-hidden="true">{einheit}</span>}
      </div>
    </FeldZeile>
  )
}

/** Multi-line text (note). */
export function TextbereichFeld({ name, label, maxLength }: { name: Name; label: string; maxLength?: number }) {
  const { control } = useFormContext<WohnungFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label={label} fehler={fehler}>
      <Textarea
        id={id}
        name={name}
        rows={4}
        maxLength={maxLength}
        value={String(value ?? '')}
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
        {...fehlerAttribute(id, fehler)}
      />
    </FeldZeile>
  )
}
