import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useEffect } from 'react'
import { FormProvider, useForm, useWatch, type FieldPath } from 'react-hook-form'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Auswahl } from '../mietvertrag.rules'
import { MELDUNG, leeresFormular, type MietvertragFormular } from '../mietvertrag.schema'
import { RegisterAllgemein } from './register-allgemein'

// Radix Select, the popover and the search list (cmdk) use browser APIs that jsdom does not have.
beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.setPointerCapture = () => {}
  Element.prototype.releasePointerCapture = () => {}
  Element.prototype.scrollIntoView = () => {}
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

const W1 = '11111111-1111-4111-8111-111111111111'
const W2 = '22222222-2222-4222-8222-222222222222'
const W10 = '10101010-1010-4010-8010-101010101010'
const WA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const M1 = '33333333-3333-4333-8333-333333333333'
const M2 = '44444444-4444-4444-8444-444444444444'

const AUSWAHL: Auswahl = {
  wohnungen: [
    { id: W10, bezeichnung: 'WE 10', uebergang: null, verkauf: null },
    { id: W2, bezeichnung: 'WE 2', uebergang: null, verkauf: '2025-06-30' },
    { id: WA, bezeichnung: 'Altbau Mitte', uebergang: null, verkauf: null },
    { id: W1, bezeichnung: 'we 1', uebergang: null, verkauf: null },
  ],
  mieter: [
    { id: M1, vorname: 'Thomas', nachname: 'Müller' },
    { id: M2, vorname: 'Anna', nachname: 'Bauer' },
  ],
}

type Name = FieldPath<MietvertragFormular>

function Werte() {
  const werte = useWatch<MietvertragFormular>()
  return <output data-testid="werte">{JSON.stringify(werte)}</output>
}

function Formular({
  start,
  fehler,
  mieterFehler,
}: {
  start: Partial<MietvertragFormular>
  fehler?: Partial<Record<Name, string>>
  mieterFehler?: Record<string, string>
}) {
  const form = useForm<MietvertragFormular>({ defaultValues: { ...leeresFormular(), ...start } })
  const { setError } = form
  useEffect(() => {
    for (const [name, message] of Object.entries(fehler ?? {})) setError(name as Name, { type: 'custom', message })
  }, [fehler, setError])
  return (
    <FormProvider {...form}>
      <RegisterAllgemein auswahl={AUSWAHL} mieterFehler={mieterFehler} />
      <Werte />
    </FormProvider>
  )
}

function aufbauen(start: Partial<MietvertragFormular> = {}, fehler?: Partial<Record<Name, string>>, mieterFehler?: Record<string, string>) {
  render(<Formular start={start} fehler={fehler} mieterFehler={mieterFehler} />)
}

const werte = (): MietvertragFormular => JSON.parse(screen.getByTestId('werte').textContent ?? '{}')
// The row label "Mieter" names the add button, so it is found by its text.
const hinzufuegen = () => screen.getByText('Mieter hinzufügen…').closest('button')!
const wohnungFeld = () => screen.getByRole('combobox', { name: /Wohnung/ })

function wohnungenOeffnen() {
  fireEvent.keyDown(wohnungFeld(), { key: 'Enter' })
  return screen.getAllByRole('option').map((o) => o.textContent)
}

describe('RegisterAllgemein – Wohnung (AC-10, EC-11)', () => {
  it('offers the apartments in natural German order, sold ones marked "(verkauft)"', () => {
    aufbauen()
    expect(wohnungFeld()).toHaveAttribute('id', 'mietvertrag-wohnungId')
    expect(wohnungenOeffnen()).toEqual(['Altbau Mitte', 'we 1', 'WE 2 (verkauft)', 'WE 10'])
  })

  it('choosing an apartment - also a sold one - sets wohnungId', () => {
    aufbauen()
    wohnungenOeffnen()
    fireEvent.keyDown(screen.getByRole('option', { name: 'WE 2 (verkauft)' }), { key: 'Enter' })
    expect(werte().wohnungId).toBe(W2)
    expect(wohnungFeld()).toHaveTextContent('WE 2 (verkauft)')
  })

  it('shows a preset apartment and its field error', async () => {
    aufbauen({ wohnungId: W10 }, { wohnungId: MELDUNG.wohnungWeg })
    expect(wohnungFeld()).toHaveTextContent('WE 10')
    expect(await screen.findByText(MELDUNG.wohnungWeg)).toHaveAttribute('id', 'mietvertrag-wohnungId-fehler')
    expect(wohnungFeld()).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('RegisterAllgemein – Mieter (AC-11, EC-5)', () => {
  it('tenants added via the selection end up in mieterIds in the order chosen', () => {
    aufbauen()
    const knopf = hinzufuegen()
    expect(knopf).toHaveAttribute('id', 'mietvertrag-mieterIds')
    fireEvent.click(knopf)
    fireEvent.click(screen.getByRole('option', { name: 'Müller, Thomas' }))
    fireEvent.click(hinzufuegen())
    fireEvent.click(screen.getByRole('option', { name: 'Bauer, Anna' }))
    expect(werte().mieterIds).toEqual([M1, M2])
  })

  it('shows the field error under the tenant field', async () => {
    aufbauen({}, { mieterIds: MELDUNG.mieterFehlt })
    expect(await screen.findByText(MELDUNG.mieterFehlt)).toHaveAttribute('id', 'mietvertrag-mieterIds-fehler')
    expect(hinzufuegen()).toHaveAttribute('aria-describedby', 'mietvertrag-mieterIds-fehler')
  })

  it('shows the server error of a tenant under its row', () => {
    aufbauen({ mieterIds: [M1, M2] }, undefined, { [M2]: MELDUNG.mieterWeg })
    const zeilen = within(screen.getByRole('list', { name: 'Gewählte Mieter' })).getAllByRole('listitem')
    expect(zeilen[0]).not.toHaveTextContent(MELDUNG.mieterWeg)
    expect(zeilen[1]).toHaveTextContent(`Bauer, Anna✕${MELDUNG.mieterWeg}`)
  })
})

describe('RegisterAllgemein – Laufzeit (AC-10)', () => {
  it('all date fields write their values', () => {
    aufbauen()
    const felder: [Name, RegExp, string][] = [
      ['mietbeginn', /^Mietbeginn/, '2024-01-01'],
      ['mietende', /^Mietende/, '2026-12-31'],
      ['vermietetAb', /^Von mir vermietet ab/, '2024-03-01'],
      ['vermietetBis', /^Von mir vermietet bis/, '2026-06-30'],
    ]
    for (const [name, label, wert] of felder) {
      const feld = screen.getByLabelText(label) as HTMLInputElement
      expect(feld).toHaveAttribute('type', 'date')
      expect(feld).toHaveAttribute('id', `mietvertrag-${name}`)
      fireEvent.change(feld, { target: { value: wert } })
    }
    expect(werte()).toMatchObject({ mietbeginn: '2024-01-01', mietende: '2026-12-31', vermietetAb: '2024-03-01', vermietetBis: '2026-06-30' })
  })

  it('marks Mietbeginn as required and explains the own rental period', () => {
    aufbauen()
    expect(screen.getByLabelText(/^Mietbeginn/)).toBeRequired()
    expect(screen.getByText('Nur ausfüllen, wenn du die Wohnung vermietet gekauft oder verkauft hast.')).toBeInTheDocument()
  })

  it('shows a date error under its field', async () => {
    aufbauen({}, { mietende: MELDUNG.mietendeVorBeginn })
    expect(await screen.findByText(MELDUNG.mietendeVorBeginn)).toHaveAttribute('id', 'mietvertrag-mietende-fehler')
    expect(screen.getByLabelText(/^Mietende/)).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('RegisterAllgemein – Vertragsart (AC-12, EC-9)', () => {
  it('offers Standard, Staffelmiete and Indexmiete, Standard preselected', () => {
    aufbauen()
    const gruppe = screen.getByRole('radiogroup', { name: 'Vertragsart' })
    expect(within(gruppe).getAllByRole('radio').map((r) => r.closest('label')?.textContent)).toEqual(['Standard', 'Staffelmiete', 'Indexmiete'])
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeChecked()
  })

  it('shows the index fields only for "Indexmiete" and keeps their values when hidden', () => {
    aufbauen()
    expect(screen.queryByLabelText('Ausgangsmonat')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Indexstand')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Staffelmiete' }))
    expect(werte().vertragsart).toBe('staffel')
    expect(screen.queryByLabelText('Ausgangsmonat')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Indexmiete' }))
    expect(werte().vertragsart).toBe('index')
    const monat = screen.getByLabelText('Ausgangsmonat')
    const stand = screen.getByLabelText('Indexstand')
    expect(monat).toHaveAttribute('placeholder', 'MM.JJJJ')
    expect(monat).toHaveAttribute('inputmode', 'numeric')
    expect(stand).toHaveAttribute('placeholder', 'z. B. 117,6')
    expect(stand).toHaveAttribute('inputmode', 'decimal')
    fireEvent.change(monat, { target: { value: '10.2023' } })
    fireEvent.change(stand, { target: { value: '117,6' } })
    expect(werte()).toMatchObject({ indexMonat: '10.2023', indexStand: '117,6' })

    fireEvent.click(screen.getByRole('radio', { name: 'Standard' }))
    expect(screen.queryByLabelText('Ausgangsmonat')).not.toBeInTheDocument()
    expect(werte()).toMatchObject({ vertragsart: 'standard', indexMonat: '10.2023', indexStand: '117,6' })
  })

  it('shows an index error under its field', async () => {
    aufbauen({ vertragsart: 'index' }, { indexStand: MELDUNG.indexStand })
    expect(await screen.findByText(MELDUNG.indexStand)).toHaveAttribute('id', 'mietvertrag-indexStand-fehler')
  })
})

describe('RegisterAllgemein – Notiz (AC-39)', () => {
  it('writes the note and shows the fixed hint under it', () => {
    aufbauen()
    const notiz = screen.getByLabelText('Notiz')
    fireEvent.change(notiz, { target: { value: 'Schlüssel 2x übergeben' } })
    expect(werte().notiz).toBe('Schlüssel 2x übergeben')
    expect(screen.getByText('Bitte keine Angaben zu Gesundheit, Religion oder anderen sensiblen Themen.')).toBeInTheDocument()
  })

  it('shows the note error under the field', async () => {
    aufbauen({}, { notiz: MELDUNG.notizZuLang })
    expect(await screen.findByText(MELDUNG.notizZuLang)).toHaveAttribute('id', 'mietvertrag-notiz-fehler')
  })
})

describe('RegisterAllgemein – focus on error', () => {
  it('passes the field refs so setFocus reaches apartment and dates', async () => {
    function MitFokus() {
      const form = useForm<MietvertragFormular>({ defaultValues: leeresFormular() })
      return (
        <FormProvider {...form}>
          <RegisterAllgemein auswahl={AUSWAHL} />
          <button type="button" onClick={() => form.setFocus('wohnungId')}>
            Fokus Wohnung
          </button>
          <button type="button" onClick={() => form.setFocus('mietbeginn')}>
            Fokus Beginn
          </button>
        </FormProvider>
      )
    }
    render(<MitFokus />)
    fireEvent.click(screen.getByRole('button', { name: 'Fokus Wohnung' }))
    await waitFor(() => expect(wohnungFeld()).toHaveFocus())
    fireEvent.click(screen.getByRole('button', { name: 'Fokus Beginn' }))
    await waitFor(() => expect(screen.getByLabelText(/^Mietbeginn/)).toHaveFocus())
  })
})
