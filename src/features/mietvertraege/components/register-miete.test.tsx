import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useEffect } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { MELDUNG, ZUSCHLAEGE_MAX, leeresFormular, type MietvertragFormular } from '../mietvertrag.schema'
import { RegisterMiete } from './register-miete'

// Radix switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

let form: UseFormReturn<MietvertragFormular>

function Formular({ start }: { start: MietvertragFormular }) {
  const methoden = useForm<MietvertragFormular>({ defaultValues: start })
  // The tests read and set values through the form object.
  useEffect(() => {
    form = methoden
  }, [methoden])
  return (
    <FormProvider {...methoden}>
      <RegisterMiete />
    </FormProvider>
  )
}

function aufbauen(start: Partial<MietvertragFormular> = {}) {
  render(<Formular start={{ ...leeresFormular(), mietbeginn: '2024-01-01', ...start }} />)
}

const tippen = (feld: HTMLElement, wert: string) => fireEvent.change(feld, { target: { value: wert } })
const feld = (label: RegExp) => screen.getByLabelText(label)
const hinzufuegen = () => screen.getByRole('button', { name: 'Zuschlag hinzufügen' })
const zeile = (n: number) => screen.getByRole('group', { name: `Zuschlag ${n}` })
const gesamt = () => screen.getByText(/^Gesamtmiete\/Monat:/).textContent
const zuschlag = (n: number) => ({ id: crypto.randomUUID(), bezeichnung: `Zuschlag ${n}`, betrag: '10,00' })

describe('RegisterMiete – heading (AC-13)', () => {
  it('shows "Miete ab" with the lease start', () => {
    aufbauen()
    expect(screen.getByText('Miete ab 01.01.2024')).toBeInTheDocument()
  })

  it('prefers "von mir vermietet ab" over the lease start', () => {
    aufbauen({ vermietetAb: '2024-03-01' })
    expect(screen.getByText('Miete ab 01.03.2024')).toBeInTheDocument()
    expect(screen.queryByText('Miete ab 01.01.2024')).not.toBeInTheDocument()
  })

  it('stays generic while the lease start is empty or no valid date', () => {
    aufbauen({ mietbeginn: '' })
    expect(screen.getByText('Miete ab Vermietungsbeginn')).toBeInTheDocument()
    act(() => form.setValue('mietbeginn', '2024-02-30'))
    expect(screen.getByText('Miete ab Vermietungsbeginn')).toBeInTheDocument()
    act(() => form.setValue('mietbeginn', '2024-02-29'))
    expect(screen.getByText('Miete ab 29.02.2024')).toBeInTheDocument()
  })
})

describe('RegisterMiete – rent items (AC-13, EC-10)', () => {
  it('writes the amounts into the right fields, with the shared field ids', () => {
    aufbauen()
    expect(feld(/^Kaltmiete/)).toHaveAttribute('id', 'mietvertrag-kaltmiete-betrag')
    expect(feld(/^BK-Vorauszahlung/)).toHaveAttribute('id', 'mietvertrag-betriebskosten-betrag')
    expect(feld(/^HK-Vorauszahlung/)).toHaveAttribute('id', 'mietvertrag-heizkosten-betrag')
    tippen(feld(/^Kaltmiete/), '800')
    fireEvent.blur(feld(/^Kaltmiete/))
    tippen(feld(/^BK-Vorauszahlung/), '150,5')
    tippen(feld(/^HK-Vorauszahlung/), '90')
    expect(form.getValues('kaltmiete.betrag')).toBe('800,00')
    expect(form.getValues('betriebskosten.betrag')).toBe('150,5')
    expect(form.getValues('heizkosten.betrag')).toBe('90')
    expect(screen.getAllByText('€ / Monat')).toHaveLength(3)
  })

  it('sets "pauschale" with the switch of each item only', () => {
    aufbauen()
    const bk = screen.getByRole('switch', { name: 'Betriebskosten: Pauschale statt Vorauszahlung' })
    const hk = screen.getByRole('switch', { name: 'Heizkosten: Pauschale statt Vorauszahlung' })
    expect(bk).toHaveAttribute('id', 'mietvertrag-betriebskosten-pauschale')
    expect(hk).toHaveAttribute('id', 'mietvertrag-heizkosten-pauschale')
    fireEvent.click(bk)
    expect(form.getValues('betriebskosten.pauschale')).toBe(true)
    expect(form.getValues('heizkosten.pauschale')).toBe(false)
    fireEvent.click(hk)
    fireEvent.click(bk)
    expect(form.getValues('betriebskosten.pauschale')).toBe(false)
    expect(form.getValues('heizkosten.pauschale')).toBe(true)
  })

  it('updates the total live, counts flat rates and ignores invalid text', () => {
    aufbauen()
    expect(gesamt()).toBe('Gesamtmiete/Monat: 0,00 €')
    tippen(feld(/^Kaltmiete/), '800')
    expect(gesamt()).toBe('Gesamtmiete/Monat: 800,00 €')
    tippen(feld(/^BK-Vorauszahlung/), '150')
    fireEvent.click(screen.getByRole('switch', { name: 'Betriebskosten: Pauschale statt Vorauszahlung' }))
    expect(gesamt()).toBe('Gesamtmiete/Monat: 950,00 €')
    tippen(feld(/^HK-Vorauszahlung/), 'abc')
    expect(gesamt()).toBe('Gesamtmiete/Monat: 950,00 €')
    fireEvent.click(hinzufuegen())
    tippen(within(zeile(1)).getByLabelText(/Betrag/), '50,5')
    expect(gesamt()).toBe('Gesamtmiete/Monat: 1.000,50 €')
    tippen(feld(/^HK-Vorauszahlung/), '-5')
    expect(gesamt()).toBe('Gesamtmiete/Monat: 1.000,50 €')
    expect(gesamt()).not.toMatch(/NaN/)
  })
})

describe('RegisterMiete – surcharges (AC-13)', () => {
  it('adds rows with a new ID and empty values, writes and removes the right row', () => {
    aufbauen()
    fireEvent.click(hinzufuegen())
    fireEvent.click(hinzufuegen())
    expect(screen.getAllByRole('group', { name: /^Zuschlag \d$/ })).toHaveLength(2)
    const erste = within(zeile(1)).getByLabelText(/Bezeichnung/)
    expect(erste).toHaveAttribute('id', 'mietvertrag-zuschlaege-0-bezeichnung')
    expect(erste).toHaveAttribute('placeholder', 'z. B. Stellplatz')
    expect(within(zeile(2)).getByLabelText(/Betrag/)).toHaveAttribute('id', 'mietvertrag-zuschlaege-1-betrag')
    const [a, b] = form.getValues('zuschlaege')
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(a.id).not.toBe(b.id)
    expect(a).toMatchObject({ bezeichnung: '', betrag: '' })

    tippen(erste, 'Stellplatz')
    tippen(within(zeile(1)).getByLabelText(/Betrag/), '40')
    tippen(within(zeile(2)).getByLabelText(/Bezeichnung/), 'Küche')
    tippen(within(zeile(2)).getByLabelText(/Betrag/), '25')
    fireEvent.click(screen.getByRole('button', { name: 'Zuschlag 1 entfernen' }))

    expect(screen.getAllByRole('group', { name: /^Zuschlag \d$/ })).toHaveLength(1)
    expect(form.getValues('zuschlaege')).toEqual([{ id: b.id, bezeichnung: 'Küche', betrag: '25' }])
    expect(within(zeile(1)).getByLabelText(/Bezeichnung/)).toHaveValue('Küche')
    expect(screen.queryByRole('button', { name: 'Zuschlag 2 entfernen' })).not.toBeInTheDocument()
  })

  it(`disables "Zuschlag hinzufügen" at ${ZUSCHLAEGE_MAX} rows`, () => {
    aufbauen({ zuschlaege: Array.from({ length: ZUSCHLAEGE_MAX - 1 }, (_, i) => zuschlag(i + 1)) })
    expect(hinzufuegen()).toBeEnabled()
    fireEvent.click(hinzufuegen())
    expect(form.getValues('zuschlaege')).toHaveLength(ZUSCHLAEGE_MAX)
    expect(hinzufuegen()).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: `Zuschlag ${ZUSCHLAEGE_MAX} entfernen` }))
    expect(hinzufuegen()).toBeEnabled()
  })
})

describe('RegisterMiete – errors and hint', () => {
  it('shows field errors under the right row and field', () => {
    aufbauen({ zuschlaege: [zuschlag(1), zuschlag(2)] })
    act(() => {
      form.setError('kaltmiete.betrag', { message: MELDUNG.kaltmieteFehlt })
      form.setError('zuschlaege.1.betrag', { message: MELDUNG.betragFehlt })
      form.setError('zuschlaege.0.bezeichnung', { message: MELDUNG.zuschlagBezeichnungFehlt })
    })
    expect(feld(/^Kaltmiete/)).toHaveAccessibleDescription(MELDUNG.kaltmieteFehlt)

    const zweiterBetrag = within(zeile(2)).getByLabelText(/Betrag/)
    expect(zweiterBetrag).toHaveAttribute('aria-invalid', 'true')
    expect(zweiterBetrag).toHaveAccessibleDescription(MELDUNG.betragFehlt)
    expect(within(zeile(2)).getByText(MELDUNG.betragFehlt)).toBeInTheDocument()
    expect(within(zeile(1)).queryByText(MELDUNG.betragFehlt)).not.toBeInTheDocument()
    expect(within(zeile(1)).getByLabelText(/Bezeichnung/)).toHaveAccessibleDescription(MELDUNG.zuschlagBezeichnungFehlt)
    expect(within(zeile(1)).getByLabelText(/Betrag/)).not.toHaveAttribute('aria-invalid')
  })

  it('shows the error of the whole surcharge list', () => {
    aufbauen()
    act(() => form.setError('zuschlaege', { message: MELDUNG.zuschlaegeZuViele }))
    expect(screen.getByRole('alert')).toHaveTextContent(MELDUNG.zuschlaegeZuViele)
  })

  it('shows the list error also when set as root', () => {
    aufbauen()
    // With item errors as well, the resolver files the list error under `root`.
    act(() => form.setError('zuschlaege.root' as 'zuschlaege', { message: MELDUNG.zuschlaegeZuViele }))
    expect(screen.getByRole('alert')).toHaveTextContent(MELDUNG.zuschlaegeZuViele)
  })

  it('points to the rent adjustments for later changes (AC-14)', () => {
    aufbauen()
    expect(
      screen.getByText('Spätere Änderungen der Miete (Staffel, Index, Erhöhungen) erfasst du mit den Mietanpassungen.')
    ).toBeInTheDocument()
  })
})
