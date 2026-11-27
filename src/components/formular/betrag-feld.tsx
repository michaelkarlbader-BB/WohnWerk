'use client'
// Shared by the area features (PROJ-3, PROJ-6): moved from src/features/wohnungen/components/ with PROJ-6.

import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { dezimalLesen, dezimalText } from '@/lib/betrag-datum.rules'

type BetragFeldProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type' | 'inputMode'> & {
  value: string
  onChange: (wert: string) => void
  /** Decimal places: 2 for money, area and percent; 1 for rooms. */
  stellen?: number
  /** True: always show all places on leaving the field ("1.234,50"); false: only the needed ones ("62,5"). */
  fest?: boolean
}

/**
 * Input for amounts and decimal numbers in German notation (AC-19, AC-20). Typing stays free;
 * on leaving the field a readable value is shown in the German format. Whether a value is valid
 * decides the schema - this field never rejects input on its own.
 */
export function BetragFeld({ value, onChange, onBlur, stellen = 2, fest = true, className, ...rest }: BetragFeldProps) {
  return (
    <Input
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={value}
      className={cn('text-right tabular-nums', className)}
      onChange={(ereignis) => onChange(ereignis.target.value)}
      onBlur={(ereignis) => {
        const gelesen = dezimalLesen(value, stellen)
        if (gelesen.ok) {
          const anzeige = dezimalText(gelesen.wert, stellen, fest)
          if (anzeige !== value) onChange(anzeige)
        }
        onBlur?.(ereignis)
      }}
    />
  )
}
