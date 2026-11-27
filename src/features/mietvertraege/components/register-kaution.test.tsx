import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { MELDUNG, leeresFormular, type MietvertragFormular } from '../mietvertrag.schema'
import { RegisterKaution } from './register-kaution'

// Radix radio measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

let formular: UseFormReturn<MietvertragFormular>

function Formular({ start }: { start: MietvertragFormular }) {
  const form = useForm<MietvertragFormular>({ defaultValues: start })
  useEffect(() => {
    formular = form
  }, [form])
  return (
    <FormProvider {...form}>
      <RegisterKaution />
    </FormProvider>
  )
}

function aufbauen(start: Partial<MietvertragFormular> = {}) {
  render(<Formular start={{ ...leeresFormular(), ...start }} />)
}

const werte = () => formular.getValues()
const eingeben = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const einbehalt = () => screen.queryByLabelText('Einbehalt')

describe('RegisterKaution', () => {
  it('writes every field into the form (AC-15)', () => {
    aufbauen()
    eingeben(/^Vereinbarter Betrag/, '2.400,00')
    fireEvent.click(screen.getByRole('radio', { name: 'Kautionskonto/Sparbuch' }))
    eingeben(/^Erhalten am/, '2024-01-15')
    eingeben(/^Kautionskonto$/, 'Sparkasse, Kautionssparbuch 123')
    eingeben(/^Zurückgezahlt am/, '2026-03-31')
    eingeben(/^Rückzahlungsbetrag/, '2.000,00')

    const w = werte()
    expect(w.kaution).toBe('2.400,00')
    expect(w.kautionsart).toBe('kautionskonto')
    expect(w.kautionErhaltenAm).toBe('2024-01-15')
    expect(w.kautionskonto).toBe('Sparkasse, Kautionssparbuch 123')
    expect(w.kautionZurueckAm).toBe('2026-03-31')
    expect(w.kautionZurueck).toBe('2.000,00')
    expect(screen.getByLabelText(/^Erhalten am/)).toHaveAttribute('id', 'mietvertrag-kautionErhaltenAm')
    expect(screen.getByLabelText(/^Erhalten am/)).toHaveAttribute('type', 'date')
    expect(screen.getByLabelText(/^Zurückgezahlt am/)).toHaveAttribute('type', 'date')
  })

  it('offers the three kinds and "keine Angabe", which stands for an empty value (AC-15)', () => {
    aufbauen({ kautionsart: 'bar' })
    const namen = screen.getAllByRole('radio').map((r) => r.closest('label')?.textContent)
    expect(namen).toEqual(['Barkaution/Überweisung', 'Kautionskonto/Sparbuch', 'Bürgschaft', 'keine Angabe'])
    expect(screen.getByRole('radio', { name: 'Barkaution/Überweisung' })).toBeChecked()

    fireEvent.click(screen.getByRole('radio', { name: 'Bürgschaft' }))
    expect(werte().kautionsart).toBe('buergschaft')
    fireEvent.click(screen.getByRole('radio', { name: 'keine Angabe' }))
    expect(werte().kautionsart).toBe('')
    expect(screen.getByRole('radio', { name: 'keine Angabe' })).toBeChecked()
  })

  it('shows "keine Angabe" for a new lease', () => {
    aufbauen()
    expect(screen.getByRole('radio', { name: 'keine Angabe' })).toBeChecked()
  })

  it('names under the deposit account that no other bank data belongs there (AC-39)', () => {
    aufbauen()
    expect(screen.getByText('Nur Angaben zum Kautionskonto – keine weiteren Bankdaten des Mieters.')).toBeInTheDocument()
  })

  it('shows the amount kept back when less was repaid (AC-15)', () => {
    aufbauen({ kaution: '2.400,00', kautionZurueck: '2.000,00' })
    expect(einbehalt()).toHaveTextContent('400,00 €')

    eingeben(/^Rückzahlungsbetrag/, '2.100')
    expect(einbehalt()).toHaveTextContent('300,00 €')
  })

  it('shows no amount kept back when repaid in full, more, or not yet (AC-15)', () => {
    aufbauen({ kaution: '2.400,00', kautionZurueck: '2.400,00' })
    expect(einbehalt()).not.toBeInTheDocument()
    eingeben(/^Rückzahlungsbetrag/, '2.500,00')
    expect(einbehalt()).not.toBeInTheDocument()
    eingeben(/^Rückzahlungsbetrag/, '')
    expect(einbehalt()).not.toBeInTheDocument()
  })

  it('shows no amount kept back while an amount cannot be read', () => {
    aufbauen({ kaution: '2.400,00', kautionZurueck: 'abc' })
    expect(einbehalt()).not.toBeInTheDocument()
    eingeben(/^Rückzahlungsbetrag/, '2.000,001')
    expect(einbehalt()).not.toBeInTheDocument()
    eingeben(/^Vereinbarter Betrag/, 'x')
    eingeben(/^Rückzahlungsbetrag/, '2.000,00')
    expect(einbehalt()).not.toBeInTheDocument()
  })

  it('shows a field error under its field and marks the field', () => {
    aufbauen()
    act(() => {
      formular.setError('kautionskonto', { message: MELDUNG.kautionskontoZuLang })
      formular.setError('kautionZurueckAm', { message: MELDUNG.zurueckVorErhalten })
      formular.setError('kaution', { message: MELDUNG.kautionZuGross })
    })
    for (const [label, id, meldung] of [
      [/^Kautionskonto$/, 'mietvertrag-kautionskonto', MELDUNG.kautionskontoZuLang],
      [/^Zurückgezahlt am/, 'mietvertrag-kautionZurueckAm', MELDUNG.zurueckVorErhalten],
      [/^Vereinbarter Betrag/, 'mietvertrag-kaution', MELDUNG.kautionZuGross],
    ] as const) {
      const feld = screen.getByLabelText(label)
      expect(feld).toHaveAttribute('id', id)
      expect(feld).toHaveAttribute('aria-invalid', 'true')
      expect(feld).toHaveAttribute('aria-describedby', `${id}-fehler`)
      expect(document.getElementById(`${id}-fehler`)).toHaveTextContent(meldung)
    }
  })

  it('shows an error of the kind under the options', () => {
    aufbauen()
    act(() => formular.setError('kautionsart', { message: MELDUNG.kautionsart }))
    expect(screen.getByRole('radiogroup', { name: 'Art' })).toHaveAttribute('aria-describedby', 'mietvertrag-kautionsart-fehler')
    expect(document.getElementById('mietvertrag-kautionsart-fehler')).toHaveTextContent(MELDUNG.kautionsart)
  })

  it('lets the detail focus a field with an error', async () => {
    aufbauen({ kautionsart: 'buergschaft' })
    act(() => formular.setFocus('kautionZurueck'))
    await waitFor(() => expect(screen.getByLabelText(/^Rückzahlungsbetrag/)).toHaveFocus())
    act(() => formular.setFocus('kautionsart'))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Bürgschaft' })).toHaveFocus())
  })
})
