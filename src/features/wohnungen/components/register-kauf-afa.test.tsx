import { zodResolver } from '@hookform/resolvers/zod'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { FormProvider, useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { MELDUNG, leeresFormular, wohnungSchema, type WohnungFormular } from '../wohnung.schema'
import { RegisterKaufAfa } from './register-kauf-afa'

// Radix radio and checkbox measure themselves; jsdom has no ResizeObserver.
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
        <RegisterKaufAfa />
        <button type="submit">Speichern</button>
      </form>
    </FormProvider>
  )
}

const GUELTIG = { bezeichnung: 'WE 03', strasse: 'Musterstraße 5', plz: '12345', ort: 'Musterstadt' }

function aufbauen(start: Partial<WohnungFormular> = {}) {
  const gespeichert = vi.fn()
  render(<Formular start={{ ...leeresFormular(), ...GUELTIG, ...start }} onGespeichert={gespeichert} />)
  return gespeichert
}

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Speichern' })))
}

const feld = (name: string) => screen.getByLabelText(name) as HTMLInputElement
const bemessung = () => screen.getByRole('status', { name: 'Bemessungsgrundlage Gebäude' })
const tippen = (name: string, wert: string) => fireEvent.change(feld(name), { target: { value: wert } })

describe('RegisterKaufAfa', () => {
  it('offers every field of AC-13 and the sale (AC-28)', () => {
    aufbauen()
    for (const name of [
      'Kaufdatum',
      'Übergang von Nutzen und Lasten',
      'Kaufpreis',
      'Anschaffungsnebenkosten',
      'Anteil Grund und Boden',
      'Baujahr/Fertigstellung',
      'Sonder-AfA § 7b EStG',
      'Verkaufsdatum',
      'Verkaufspreis',
    ]) {
      expect(feld(name)).toBeInTheDocument()
    }
    expect(screen.getAllByRole('radio').map((r) => r.closest('label')?.textContent)).toEqual([
      'in %',
      'in €',
      'noch nicht festgelegt',
      'linear 2 %',
      'linear 2,5 %',
      'linear 3 %',
      'degressiv § 7 Abs. 5a EStG',
    ])
  })

  it('shows the building basis, with the land share in % or in € (AC-14)', () => {
    aufbauen()
    expect(bemessung()).toHaveTextContent('–')
    tippen('Kaufpreis', '200.000')
    expect(bemessung()).toHaveTextContent('–') // land share still missing
    tippen('Anschaffungsnebenkosten', '20.000')
    tippen('Anteil Grund und Boden', '20')
    expect(bemessung()).toHaveTextContent('176.000,00 €')

    fireEvent.click(screen.getByRole('radio', { name: 'in €' }))
    tippen('Anteil Grund und Boden', '50.000')
    expect(bemessung()).toHaveTextContent('165.000,00 €')
  })

  it('shows "–" for an invalid land share', () => {
    aufbauen({ kaufpreis: '100.000', grundanteilArt: 'euro', grundanteil: '150.000' })
    expect(bemessung()).toHaveTextContent('–')
  })

  it('saves amounts in cents with model and special depreciation (AC-13)', async () => {
    const gespeichert = aufbauen()
    tippen('Kaufdatum', '2020-03-01')
    tippen('Übergang von Nutzen und Lasten', '2020-04-01')
    tippen('Kaufpreis', '189.500')
    tippen('Anteil Grund und Boden', '20,5')
    tippen('Baujahr/Fertigstellung', '2019')
    fireEvent.click(screen.getByRole('radio', { name: 'degressiv § 7 Abs. 5a EStG' }))
    fireEvent.click(feld('Sonder-AfA § 7b EStG'))
    await speichern()
    expect(gespeichert.mock.calls[0][0]).toMatchObject({
      kaufdatum: '2020-03-01',
      uebergang: '2020-04-01',
      kaufpreisCent: 18950000,
      grundanteilArt: 'prozent',
      grundanteilHundertstel: 2050,
      baujahr: 2019,
      afaModell: 'degressiv_5a',
      sonderAfa: true,
    })
  })

  it('rejects a land share in € not below the price under the field (AC-21, EC-5)', async () => {
    const gespeichert = aufbauen({ kaufpreis: '100.000', grundanteilArt: 'euro', grundanteil: '100.000' })
    await speichern()
    expect(gespeichert).not.toHaveBeenCalled()
    expect(feld('Anteil Grund und Boden')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText(MELDUNG.grundanteilEuro)).toBeInTheDocument()
  })

  it('rejects a handover before the purchase and a negative price (AC-19, AC-22)', async () => {
    const gespeichert = aufbauen({ kaufdatum: '2020-05-01', uebergang: '2020-04-01', kaufpreis: '-1' })
    await speichern()
    expect(gespeichert).not.toHaveBeenCalled()
    expect(screen.getByText(MELDUNG.uebergangVorKauf)).toBeInTheDocument()
    expect(screen.getByText(MELDUNG.negativ)).toBeInTheDocument()
  })

  it('saves a sale date and price; an emptied sale date makes the apartment active again (AC-28)', async () => {
    const gespeichert = aufbauen({ uebergang: '2020-01-01' })
    tippen('Verkaufsdatum', '2026-06-30')
    tippen('Verkaufspreis', '250.000')
    await speichern()
    expect(gespeichert.mock.calls[0][0]).toMatchObject({ verkaufsdatum: '2026-06-30', verkaufspreisCent: 25000000 })

    tippen('Verkaufsdatum', '')
    tippen('Verkaufspreis', '')
    await speichern()
    expect(gespeichert.mock.calls[1][0]).toMatchObject({ verkaufsdatum: null, verkaufspreisCent: null })
  })
})
