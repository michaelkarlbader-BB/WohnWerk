'use client'

import { useState } from 'react'
import { useController, useFieldArray, useFormContext, useFormState, useWatch } from 'react-hook-form'
import { GroupBox } from '@/components/retro/window'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { prozentText } from '../wohnung.rules'
import { miteigentuemerSchema, type MiteigentuemerFormular, type WohnungFormular } from '../wohnung.schema'
import { BetragFeld } from '@/components/formular/betrag-feld'
import { FeldZeile, fehlerAttribute } from '@/components/formular/feld-zeile'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { ZahlFeld, feldId } from './formular-feld'
import { EintragDialog } from './rueckfrage'
import { dezimalLesen } from '@/lib/betrag-datum.rules'

type Bearbeitung = { index: number | null; werte: MiteigentuemerFormular; fehler: Record<string, string> }

function Eigentumsform() {
  const { control } = useFormContext<WohnungFormular>()
  const { field } = useController({ control, name: 'eigentumsform' })
  return (
    <RadioGroup
      aria-label="Eigentumsform"
      className="flex flex-wrap gap-4"
      value={field.value}
      onValueChange={field.onChange}
    >
      {(
        [
          ['allein', 'Alleineigentum'],
          ['mit', 'Miteigentum'],
        ] as const
      ).map(([wert, beschriftung]) => (
        // BUG-5: the whole 44 px row is the target on the phone (PROJ-2 AC-26).
        <Label key={wert} className="flex min-h-11 items-center gap-2 md:min-h-0">
          <RadioGroupItem id={`eigentum-${wert}`} value={wert} />
          {beschriftung}
        </Label>
      ))}
    </RadioGroup>
  )
}

/** Sum of own share and co-owners in hundredths; null while a share cannot be read. */
function summeHundertstel(eigen: string, miteigentuemer: readonly MiteigentuemerFormular[]): number | null {
  let summe = 0
  for (const text of [eigen, ...miteigentuemer.map((m) => m.anteil)]) {
    const gelesen = dezimalLesen(text, 2)
    if (!gelesen.ok || gelesen.wert === null) return null
    summe += gelesen.wert
  }
  return summe
}

/** Tab "Eigentum" (AC-24): sole or co-ownership, own share and co-owners (information only). */
export function RegisterEigentum() {
  const { control } = useFormContext<WohnungFormular>()
  const { fields, append, update, remove } = useFieldArray({ control, name: 'miteigentuemer', keyName: 'schluessel' })
  const [form, eigen, liste] = useWatch({ control, name: ['eigentumsform', 'eigenerAnteil', 'miteigentuemer'] })
  const { errors } = useFormState({ control, name: 'miteigentuemer' })
  const [bearbeitung, setBearbeitung] = useState<Bearbeitung | null>(null)
  const [entfernen, setEntfernen] = useState<number | null>(null)

  const listenFehler = errors.miteigentuemer?.message ?? errors.miteigentuemer?.root?.message
  const summe = summeHundertstel(eigen, liste)

  function uebernehmen() {
    if (!bearbeitung) return
    const geprueft = miteigentuemerSchema.safeParse(bearbeitung.werte)
    if (!geprueft.success) {
      const fehler: Record<string, string> = {}
      for (const issue of geprueft.error.issues) fehler[String(issue.path[0])] ??= issue.message
      setBearbeitung({ ...bearbeitung, fehler })
      return
    }
    const eintrag = { ...bearbeitung.werte, name: bearbeitung.werte.name.trim() }
    if (bearbeitung.index === null) append(eintrag)
    else update(bearbeitung.index, eintrag)
    setBearbeitung(null)
  }

  const setzen = (teil: Partial<MiteigentuemerFormular>) =>
    bearbeitung && setBearbeitung({ ...bearbeitung, werte: { ...bearbeitung.werte, ...teil } })

  return (
    <div className="grid gap-3">
      <GroupBox title="Eigentumsform">
        <Eigentumsform />
      </GroupBox>

      {form === 'mit' && (
        <GroupBox title="Anteile">
          <div className="grid gap-3">
            <ZahlFeld name="eigenerAnteil" label="Mein Anteil" einheit="%" fest={false} pflicht />

            <div className="edge-sunken overflow-x-auto bg-field p-0.5">
              <table className="w-full border-collapse" aria-label="Miteigentümer">
                <thead>
                  <tr className="[&>th]:edge-raised [&>th]:bg-background [&>th]:px-2 [&>th]:font-bold">
                    <th scope="col" className="text-left">
                      Name
                    </th>
                    <th scope="col" className="text-right">
                      Anteil
                    </th>
                    <th scope="col">
                      <span className="sr-only">Aktionen</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {fields.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-2 py-1 text-muted-foreground">
                        Noch keine Miteigentümer erfasst
                      </td>
                    </tr>
                  )}
                  {fields.map((eintrag, index) => (
                    <tr key={eintrag.schluessel} className="even:bg-muted/40 [&>td]:border [&>td]:border-border [&>td]:px-2 [&>td]:py-0.5">
                      <td>{eintrag.name}</td>
                      <td className="zahl">{eintrag.anteil} %</td>
                      <td className="w-px whitespace-nowrap">
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Miteigentümer ${eintrag.name} bearbeiten`}
                            onClick={() =>
                              setBearbeitung({
                                index,
                                werte: { id: eintrag.id, name: eintrag.name, anteil: eintrag.anteil },
                                fehler: {},
                              })
                            }
                          >
                            ✎
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Miteigentümer ${eintrag.name} entfernen`}
                            onClick={() => setEntfernen(index)}
                          >
                            −
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBearbeitung({ index: null, werte: { id: crypto.randomUUID(), name: '', anteil: '' }, fehler: {} })}
              >
                Miteigentümer hinzufügen…
              </Button>
              <p className="zahl font-bold" aria-live="polite">
                Summe: {summe === null ? '–' : prozentText(summe)}
              </p>
            </div>
            {listenFehler && (
              <p id={feldId('miteigentuemer') + '-fehler'} role="alert" className="text-destructive">
                {listenFehler}
              </p>
            )}
          </div>
        </GroupBox>
      )}

      <EintragDialog
        offen={bearbeitung !== null}
        titel={bearbeitung?.index === null ? 'Miteigentümer hinzufügen' : 'Miteigentümer bearbeiten'}
        onUebernehmen={uebernehmen}
        onAbbrechen={() => setBearbeitung(null)}
      >
        {bearbeitung && (
          <>
            <FeldZeile id="miteigentuemer-name" label="Name" pflicht fehler={bearbeitung.fehler.name}>
              <Input
                id="miteigentuemer-name"
                maxLength={100}
                autoComplete="off"
                value={bearbeitung.werte.name}
                onChange={(e) => setzen({ name: e.target.value })}
                {...fehlerAttribute('miteigentuemer-name', bearbeitung.fehler.name)}
              />
            </FeldZeile>
            <FeldZeile id="miteigentuemer-anteil" label="Anteil in %" pflicht fehler={bearbeitung.fehler.anteil}>
              <BetragFeld
                id="miteigentuemer-anteil"
                className="md:max-w-28"
                fest={false}
                value={bearbeitung.werte.anteil}
                onChange={(anteil) => setzen({ anteil })}
                {...fehlerAttribute('miteigentuemer-anteil', bearbeitung.fehler.anteil)}
              />
            </FeldZeile>
          </>
        )}
      </EintragDialog>

      <Rueckfrage
        offen={entfernen !== null}
        titel="Miteigentümer entfernen"
        bestaetigen="Entfernen"
        destruktiv
        onBestaetigen={() => {
          if (entfernen !== null) remove(entfernen)
          setEntfernen(null)
        }}
        onAbbrechen={() => setEntfernen(null)}
      >
        <p>
          Miteigentümer {entfernen !== null ? fields[entfernen]?.name : ''} entfernen? Gespeichert wird die Änderung mit
          der Wohnung.
        </p>
      </Rueckfrage>
    </div>
  )
}
