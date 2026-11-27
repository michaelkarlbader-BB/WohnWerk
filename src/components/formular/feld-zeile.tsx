// Label, field and error message of a form row (design system → Formulare): label left
// (desktop) or on top (phone), the error in red underneath. Shared by the area features
// (PROJ-3, PROJ-5): moved from src/features/wohnungen/components/formular-feld.tsx with PROJ-5.
import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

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
