'use client'

// Tenant selection of a lease (AC-11, EC-5): the chosen tenants as rows in the order they were
// added ("Nachname, Vorname", ✕ removes), below "Mieter hinzufügen…" opens a searchable list of
// all own tenants sorted by name; tenants already chosen are missing there. New tenants are
// created in the area "Mieter", never here.
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { anzeigeName } from '@/features/mieter/mieter.rules'
import { cn } from '@/lib/utils'
import type { VertragsMieter } from '../mietvertrag.rules'

type MieterAuswahlProps = {
  /** ID of the "add" button, so the label of the form row and a focus on error find it. */
  id: string
  /** All own tenants. */
  alle: readonly VertragsMieter[]
  /** Chosen tenant IDs in the order they were added. */
  gewaehlt: readonly string[]
  onChange: (ids: string[]) => void
  /** Error per chosen tenant, e.g. "Diesen Mieter gibt es nicht mehr." (EC-5). */
  zeilenFehler?: Readonly<Record<string, string>>
  /** ID of the error text of the whole field, for aria-describedby. */
  beschreibung?: string
}

// German order: Ä next to A, upper/lower case ignored, numbers compared naturally.
const TEXT = new Intl.Collator('de-DE', { numeric: true, sensitivity: 'base' })

export function MieterAuswahl({ id, alle, gewaehlt, onChange, zeilenFehler = {}, beschreibung }: MieterAuswahlProps) {
  const [offen, setOffen] = useState(false)
  const name = (mieterId: string) => {
    const m = alle.find((x) => x.id === mieterId)
    return m ? anzeigeName(m) : '–'
  }
  const angebot = alle
    .filter((m) => !gewaehlt.includes(m.id))
    .map((m) => ({ id: m.id, name: anzeigeName(m) }))
    .sort((a, b) => TEXT.compare(a.name, b.name))

  return (
    <div className="grid gap-1">
      {gewaehlt.length > 0 && (
        <ul className="grid gap-1" aria-label="Gewählte Mieter">
          {gewaehlt.map((mieterId) => {
            const fehler = zeilenFehler[mieterId]
            return (
              <li key={mieterId}>
                <div className="flex min-h-11 items-center gap-2 md:min-h-0">
                  <span className={cn('flex-1', fehler && 'text-destructive')}>{name(mieterId)}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 min-w-11 md:min-h-0 md:min-w-0"
                    aria-label={`${name(mieterId)} entfernen`}
                    onClick={() => onChange(gewaehlt.filter((x) => x !== mieterId))}
                  >
                    ✕
                  </Button>
                </div>
                {fehler && <p className="text-destructive">{fehler}</p>}
              </li>
            )
          })}
        </ul>
      )}
      <Popover open={offen} onOpenChange={setOffen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className="min-h-11 w-full justify-start md:min-h-0 md:w-auto"
            aria-describedby={beschreibung}
            disabled={angebot.length === 0}
          >
            Mieter hinzufügen…
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <Command
            filter={(wert, suche) => (wert.toLocaleLowerCase('de-DE').includes(suche.toLocaleLowerCase('de-DE')) ? 1 : 0)}
          >
            <CommandInput placeholder="Mieter suchen…" aria-label="Mieter suchen" />
            <CommandList>
              <CommandEmpty>Kein Mieter gefunden.</CommandEmpty>
              <CommandGroup>
                {angebot.map((m) => (
                  <CommandItem
                    key={m.id}
                    value={`${m.name} ${m.id}`}
                    className="min-h-11 md:min-h-0"
                    onSelect={() => {
                      onChange([...gewaehlt, m.id])
                      setOffen(false)
                    }}
                  >
                    {m.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p className="text-muted-foreground">Neue Mieter legst du im Bereich „Mieter“ an.</p>
    </div>
  )
}
