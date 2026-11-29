import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useEffect } from 'react'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { MELDUNG, ZUSCHLAEGE_MAX, leeresFormular, type MietvertragFormular } from '../mietvertrag.schema'
import { bestandteilInAnpassungText } from '../mietanpassung.rules'
import { RegisterMiete, type MietverlaufDaten } from './register-miete'

// Radix switch measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

let form: UseFormReturn<MietvertragFormular>

function Formular({ start, mietverlauf }: { start: MietvertragFormular; mietverlauf?: MietverlaufDaten }) {
  const methoden = useForm<MietvertragFormular>({ defaultValues: start })
  // The tests read and set values through the form object.
  useEffect(() => {
    form = methoden
  }, [methoden])
  return (
    <FormProvider {...methoden}>
      <RegisterMiete mietverlauf={mietverlauf} />
    </FormProvider>
  )
}

function aufbauen(start: Partial<MietvertragFormular> = {}, mietverlauf?: MietverlaufDaten) {
  render(<Formular start={{ ...leeresFormular(), mietbeginn: '2024-01-01', ...start }} mietverlauf={mietverlauf} />)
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

  it('shows the AC-26 message at an emptied BK amount and at the surcharge list', () => {
    aufbauen()
    act(() => {
      form.setError('betriebskosten.betrag', { message: bestandteilInAnpassungText('2025-01-01') })
      form.setError('zuschlaege.root' as 'zuschlaege', { message: bestandteilInAnpassungText('2026-01-01') })
    })
    expect(feld(/^BK-Vorauszahlung/)).toHaveAccessibleDescription(
      'Wird in Mietanpassungen verwendet (ab 01.01.2025). Bitte diese zuerst ändern oder löschen.'
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Wird in Mietanpassungen verwendet (ab 01.01.2026).')
  })

  it('no longer shows the old hint on rent adjustments', () => {
    aufbauen()
    expect(screen.queryByText(/erfasst du mit den Mietanpassungen/)).not.toBeInTheDocument()
  })
})

describe('RegisterMiete – current and next rent (PROJ-7 AC-27)', () => {
  const KALT = 'k'
  const teile = [
    { id: KALT, art: 'kaltmiete' as const, bezeichnung: null, monatCent: 65000, pauschale: false, position: 0, hinzugefuegtDurch: null },
    { id: 'g', art: 'zuschlag' as const, bezeichnung: 'Garten', monatCent: 2000, pauschale: false, position: 1, hinzugefuegtDurch: null },
    { id: 's', art: 'zuschlag' as const, bezeichnung: 'Stellplatz', monatCent: 5000, pauschale: false, position: 0, hinzugefuegtDurch: 'a1' },
  ]
  const anpassungen = [
    { id: 'a1', gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: KALT, neuCent: 68000 }, { bestandteilId: 'g', neuCent: null }] },
    { id: 'a2', gueltigAb: '2027-01-01', aenderungen: [{ bestandteilId: KALT, neuCent: 70000 }] },
  ]

  it('shows the rent today with all valid items and the next planned adjustment', () => {
    aufbauen({}, { teile, anpassungen, heute: '2026-11-29' })
    const box = screen.getByRole('group', { name: 'Aktuelle Miete (ab 01.01.2025)' })
    expect(within(box).getByText('Kaltmiete').nextSibling).toHaveTextContent('680,00 €')
    expect(within(box).getByText('Stellplatz')).toBeInTheDocument()
    expect(within(box).queryByText('Garten')).not.toBeInTheDocument()
    expect(within(box).getByText('Gesamtmiete/Monat').nextSibling).toHaveTextContent('730,00 €')
    expect(screen.getByText('Nächste Anpassung ab 01.01.2027: Gesamtmiete 750,00 €')).toBeInTheDocument()
    // Items an adjustment added stay out of the form.
    expect(screen.queryByDisplayValue('Stellplatz')).not.toBeInTheDocument()
  })

  it('shows only the next adjustment while none is effective, and nothing without adjustments', () => {
    aufbauen({}, { teile, anpassungen, heute: '2024-06-01' })
    expect(screen.queryByText(/^Aktuelle Miete/)).not.toBeInTheDocument()
    expect(screen.getByText('Nächste Anpassung ab 01.01.2025: Gesamtmiete 730,00 €')).toBeInTheDocument()
  })

  it('shows nothing extra without adjustments or for a new lease', () => {
    aufbauen({}, { teile: teile.slice(0, 2), anpassungen: [], heute: '2026-11-29' })
    expect(screen.queryByText(/^Aktuelle Miete|^Nächste Anpassung/)).not.toBeInTheDocument()
  })
})
