import { zodResolver } from '@hookform/resolvers/zod'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { MELDUNG, leeresFormular, wohnungSchema, type WohnungFormular } from '../wohnung.schema'
import { RegisterAbschreibungsplan } from './register-abschreibungsplan'
import { RegisterAllgemein } from './register-allgemein'
import { RegisterWeg } from './register-weg'

function Formular({ start, onGespeichert, children }: { start: WohnungFormular; onGespeichert: (w: unknown) => void; children: ReactNode }) {
  const form = useForm<WohnungFormular, unknown, ReturnType<ReturnType<typeof wohnungSchema>['parse']>>({
    defaultValues: start,
    resolver: zodResolver(wohnungSchema(2026)),
  })
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(onGespeichert)}>
        {children}
        <button type="submit">Speichern</button>
      </form>
    </FormProvider>
  )
}

function aufbauen(inhalt: ReactNode, start: Partial<WohnungFormular> = {}) {
  const gespeichert = vi.fn()
  render(
    <Formular start={{ ...leeresFormular(), ...start }} onGespeichert={gespeichert}>
      {inhalt}
    </Formular>
  )
  return gespeichert
}

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Speichern' })))
}

const feld = (name: string | RegExp) => screen.getByLabelText(name) as HTMLInputElement

const GUELTIG = { bezeichnung: 'WE 03', strasse: 'Musterstraße 5', plz: '12345', ort: 'Musterstadt' }

describe('RegisterAllgemein', () => {
  it('offers every field of AC-11', () => {
    aufbauen(<RegisterAllgemein />)
    for (const name of [
      /^Bezeichnung/,
      /^Straße und Hausnummer/,
      /^PLZ/,
      /^Ort/,
      'Lage/Etage',
      'Wohnfläche',
      'Zimmer',
      'Miteigentumsanteil',
      'Nr. im Aufteilungsplan',
      'Stellplatz/Keller',
      'Notiz',
    ]) {
      expect(feld(name)).toBeInTheDocument()
    }
    expect(feld(/^Bezeichnung/)).toBeRequired()
  })

  it('shows an error under every missing required field and does not save (AC-8)', async () => {
    const gespeichert = aufbauen(<RegisterAllgemein />)
    await speichern()
    expect(gespeichert).not.toHaveBeenCalled()
    for (const [name, meldung] of [
      [/^Bezeichnung/, MELDUNG.bezeichnungFehlt],
      [/^Straße und Hausnummer/, MELDUNG.strasseFehlt],
      [/^PLZ/, MELDUNG.plzFehlt],
      [/^Ort/, MELDUNG.ortFehlt],
    ] as const) {
      const eingabe = feld(name)
      expect(eingabe).toHaveAttribute('aria-invalid', 'true')
      expect(document.getElementById(eingabe.getAttribute('aria-describedby')!)).toHaveTextContent(meldung)
    }
  })

  it('takes German decimals for area and rooms and saves them (AC-11)', async () => {
    const gespeichert = aufbauen(<RegisterAllgemein />, GUELTIG)
    fireEvent.change(feld('Wohnfläche'), { target: { value: '62,5' } })
    fireEvent.change(feld('Zimmer'), { target: { value: '2,5' } })
    fireEvent.change(feld('Miteigentumsanteil'), { target: { value: '125,4/1000' } })
    await speichern()
    expect(gespeichert.mock.calls[0][0]).toMatchObject({
      wohnflaecheHundertstel: 6250,
      zimmerZehntel: 25,
      mea: '125,4/1000',
    })
  })

  it('rejects an area above 1.000 m² under the field (AC-20)', async () => {
    const gespeichert = aufbauen(<RegisterAllgemein />, { ...GUELTIG, wohnflaeche: '1.200' })
    await speichern()
    expect(gespeichert).not.toHaveBeenCalled()
    expect(screen.getByText(MELDUNG.wohnflaeche)).toBeInTheDocument()
  })

  it('forgets an emptied note (AC-34)', async () => {
    const gespeichert = aufbauen(<RegisterAllgemein />, { ...GUELTIG, notiz: 'alt' })
    fireEvent.change(feld('Notiz'), { target: { value: '' } })
    await speichern()
    expect(gespeichert.mock.calls[0][0].notiz).toBeNull()
  })
})

describe('RegisterWeg', () => {
  it('offers every field of AC-12', () => {
    aufbauen(<RegisterWeg />)
    for (const name of ['Name der Wohnanlage', 'Firmenname', 'Ansprechpartner', 'Telefon', 'E-Mail', 'Amtsgericht', 'Blatt']) {
      expect(feld(name)).toBeInTheDocument()
    }
  })

  it('shows the e-mail error under the field (AC-23)', async () => {
    const gespeichert = aufbauen(<RegisterWeg />, { ...GUELTIG, email: 'keine-adresse' })
    await speichern()
    expect(gespeichert).not.toHaveBeenCalled()
    expect(feld('E-Mail')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText(MELDUNG.email)).toBeInTheDocument()
  })

  it('forgets emptied contact details (AC-34)', async () => {
    const gespeichert = aufbauen(<RegisterWeg />, { ...GUELTIG, ansprechpartner: 'Frau Muster', telefon: '0711 1' })
    fireEvent.change(feld('Ansprechpartner'), { target: { value: '' } })
    fireEvent.change(feld('Telefon'), { target: { value: ' ' } })
    await speichern()
    expect(gespeichert.mock.calls[0][0]).toMatchObject({ ansprechpartner: null, telefon: null })
  })
})

describe('RegisterAbschreibungsplan', () => {
  it('says that the plan follows with the next release (AC-15)', () => {
    render(<RegisterAbschreibungsplan />)
    expect(screen.getByText('Der Abschreibungsplan folgt mit dem nächsten Ausbau.')).toBeInTheDocument()
  })
})
