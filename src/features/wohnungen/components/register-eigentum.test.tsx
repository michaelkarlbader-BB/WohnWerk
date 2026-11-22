import { zodResolver } from '@hookform/resolvers/zod'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { FormProvider, useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { MELDUNG, leeresFormular, wohnungSchema, type WohnungFormular } from '../wohnung.schema'
import { RegisterEigentum } from './register-eigentum'

// Radix radio measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

function Formular({ start, onGespeichert }: { start: WohnungFormular; onGespeichert: (w: unknown) => void }) {
  const form = useForm<WohnungFormular, unknown, ReturnType<ReturnType<typeof wohnungSchema>['parse']>>({
    defaultValues: start,
    resolver: zodResolver(wohnungSchema(2026)),
  })
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(onGespeichert)}>
        <RegisterEigentum />
        <button type="submit">Wohnung speichern</button>
      </form>
    </FormProvider>
  )
}

const GUELTIG = { bezeichnung: 'WE 03', strasse: 'Musterstraße 5', plz: '12345', ort: 'Musterstadt' }
const ANNA = { id: '11111111-1111-4111-8111-111111111111', name: 'Anna', anteil: '25' }

function aufbauen(start: Partial<WohnungFormular> = {}) {
  const gespeichert = vi.fn()
  render(<Formular start={{ ...leeresFormular(), ...GUELTIG, ...start }} onGespeichert={gespeichert} />)
  return gespeichert
}

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Wohnung speichern' })))
}

const tabelle = () => screen.getByRole('table', { name: 'Miteigentümer' })

function hinzufuegen(name: string, anteil: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Miteigentümer hinzufügen…' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: name } })
  fireEvent.change(within(dialog).getByLabelText(/^Anteil in %/), { target: { value: anteil } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
}

describe('RegisterEigentum', () => {
  it('has no co-owners with sole ownership (AC-24)', () => {
    aufbauen()
    expect(screen.getByRole('radio', { name: 'Alleineigentum' })).toBeChecked()
    expect(screen.queryByRole('table', { name: 'Miteigentümer' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^Mein Anteil/)).not.toBeInTheDocument()
  })

  it('records own share and any number of co-owners and saves at exactly 100 % (AC-24)', async () => {
    const gespeichert = aufbauen()
    fireEvent.click(screen.getByRole('radio', { name: 'Miteigentum' }))
    fireEvent.change(screen.getByLabelText(/^Mein Anteil/), { target: { value: '50' } })
    hinzufuegen('Anna', '25')
    hinzufuegen('Ben', '25')
    expect(within(tabelle()).getAllByRole('row').slice(1).map((z) => z.textContent)).toEqual(['Anna25 %✎−', 'Ben25 %✎−'])
    expect(screen.getByText('Summe: 100 %')).toBeInTheDocument()

    await speichern()
    const w = gespeichert.mock.calls[0][0]
    expect(w.eigenerAnteilHundertstel).toBe(5000)
    expect(w.miteigentuemer.map((m: { name: string; anteilHundertstel: number }) => [m.name, m.anteilHundertstel])).toEqual([
      ['Anna', 2500],
      ['Ben', 2500],
    ])
  })

  it('does not save other sums and names the current sum (AC-24)', async () => {
    const gespeichert = aufbauen({ eigentumsform: 'mit', eigenerAnteil: '50', miteigentuemer: [ANNA] })
    expect(screen.getByText('Summe: 75 %')).toBeInTheDocument()
    await speichern()
    expect(gespeichert).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(MELDUNG.anteileSumme('75'))
  })

  it('checks the entry in the dialog before taking it over', () => {
    aufbauen({ eigentumsform: 'mit', eigenerAnteil: '50' })
    hinzufuegen(' ', '0')
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(MELDUNG.nameFehlt)).toBeInTheDocument()
    expect(within(dialog).getByText(MELDUNG.anteil)).toBeInTheDocument()
    // The open dialog hides the rest of the page from assistive technology, hence `hidden`.
    const liste = screen.getByRole('table', { name: 'Miteigentümer', hidden: true })
    expect(within(liste).getAllByRole('row', { hidden: true }).slice(1).map((z) => z.textContent)).toEqual([
      'Noch keine Miteigentümer erfasst',
    ])
  })

  it('edits a co-owner', () => {
    aufbauen({ eigentumsform: 'mit', eigenerAnteil: '50', miteigentuemer: [ANNA] })
    fireEvent.click(screen.getByRole('button', { name: 'Miteigentümer Anna bearbeiten' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Anna')
    fireEvent.change(within(dialog).getByLabelText(/^Anteil in %/), { target: { value: '50' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
    expect(screen.getByText('Summe: 100 %')).toBeInTheDocument()
  })

  it('removes a co-owner only after the question; removed ones are not saved (AC-34)', async () => {
    const gespeichert = aufbauen({ eigentumsform: 'mit', eigenerAnteil: '75', miteigentuemer: [ANNA] })
    fireEvent.click(screen.getByRole('button', { name: 'Miteigentümer Anna entfernen' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(within(tabelle()).getByText('Anna')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Miteigentümer Anna entfernen' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Entfernen' }))
    expect(within(tabelle()).queryByText('Anna')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Alleineigentum' }))
    await speichern()
    expect(gespeichert.mock.calls[0][0].miteigentuemer).toEqual([])
  })
})
