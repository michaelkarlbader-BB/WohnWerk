import { zodResolver } from '@hookform/resolvers/zod'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { FormProvider, useForm, useFormState } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { FEHLT, HINWEIS_TEXT } from '../abschreibung.rules'
import { leeresFormular, wohnungSchema, type WohnungFormular } from '../wohnung.schema'
import { RegisterAbschreibungsplan } from './register-abschreibungsplan'

// Radix radio measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const STICHTAG = '2026-11-26'

const START: Partial<WohnungFormular> = {
  bezeichnung: 'WE 03',
  strasse: 'Musterstraße 5',
  plz: '12345',
  ort: 'Musterstadt',
  wohnflaeche: '60',
  uebergang: '2024-01-15',
  kaufpreis: '250.000',
  grundanteilArt: 'prozent',
  grundanteil: '20',
  baujahr: '1990',
  afaModell: 'linear_2',
}

function Ungespeichert() {
  const { isDirty } = useFormState()
  return <p data-testid="ungespeichert">{isDirty ? 'ja' : 'nein'}</p>
}

function Formular({ start, onGespeichert }: { start: WohnungFormular; onGespeichert: (w: unknown) => void }) {
  const form = useForm<WohnungFormular, unknown, ReturnType<ReturnType<typeof wohnungSchema>['parse']>>({
    defaultValues: start,
    resolver: zodResolver(wohnungSchema(2026)),
  })
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(onGespeichert)}>
        <RegisterAbschreibungsplan stichtag={STICHTAG} />
        <Ungespeichert />
        <button type="submit">Speichern</button>
      </form>
    </FormProvider>
  )
}

function aufbauen(start: Partial<WohnungFormular> = {}) {
  const gespeichert = vi.fn()
  render(<Formular start={{ ...leeresFormular(), ...START, ...start }} onGespeichert={gespeichert} />)
  return gespeichert
}

const feld = (name: string) => screen.queryByRole('textbox', { name }) ?? screen.queryByLabelText(name)
const tabelle = () => screen.getByRole('table', { name: 'Abschreibungsplan' })
const zeile = (jahr: number) => within(tabelle()).getByRole('rowheader', { name: new RegExp(`^${jahr}`) }).closest('tr')!
const zellen = (jahr: number) => within(zeile(jahr)).getAllByRole('cell').map((td) => td.textContent)

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Speichern' })))
}

describe('RegisterAbschreibungsplan', () => {
  it('AC-1: shows only the inputs that apply to the combination', () => {
    aufbauen()
    expect(screen.getByRole('radio', { name: 'Kauf' })).toBeChecked()
    expect(feld('Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater')).toBeInTheDocument()
    for (const name of ['Fertigstellungsdatum', 'Bauantrag/Bauanzeige gestellt am', 'Baubeginn laut Baubeginnsanzeige', 'Wechsel zu linear ab Jahr']) {
      expect(feld(name)).toBeNull()
    }
    // the read-only line shows what is set on the other tabs
    expect(screen.getByText(/AfA-Modell: linear 2 % · Sonder-AfA § 7b: nein · Wohnfläche: 60 m²/)).toBeInTheDocument()
  })

  it('AC-1: completion with "Herstellung", application with § 7b, construction start and switch year with degressive', () => {
    aufbauen({ afaModell: 'degressiv_5a', sonderAfa: true })
    expect(feld('Bauantrag/Bauanzeige gestellt am')).toBeInTheDocument()
    expect(feld('Wechsel zu linear ab Jahr')).toBeInTheDocument()
    expect(feld('Baubeginn laut Baubeginnsanzeige')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Herstellung als Bauherr' }))
    expect(feld('Fertigstellungsdatum')).toBeInTheDocument()
    expect(feld('Baubeginn laut Baubeginnsanzeige')).toBeInTheDocument()
  })

  it('AC-19, AC-6: shows the header and one row per year', () => {
    aufbauen()
    expect(screen.getByText('Bemessungsgrundlage').nextElementSibling).toHaveTextContent('200.000,00 € errechnet aus Kauf & AfA')
    expect(screen.getByText('AfA-Beginn').nextElementSibling).toHaveTextContent('01/2024 (Übergang von Nutzen und Lasten)')
    expect(zellen(2024)).toEqual(['12', '4.000,00 €', '–', '4.000,00 €', '4.000 €', '196.000,00 €'])
  })

  it('AC-21: recalculates on every change without saving', () => {
    aufbauen()
    fireEvent.change(feld('Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater')!, { target: { value: '150.000' } })
    expect(screen.getByText('Bemessungsgrundlage').nextElementSibling).toHaveTextContent(
      '150.000,00 € laut Kostenabrechnung/Steuerberater'
    )
    expect(zellen(2024)[1]).toBe('3.000,00 €')
    expect(screen.getByTestId('ungespeichert')).toHaveTextContent('ja')
  })

  it('AC-13: suggests the switch year; "Übernehmen" fills the field and marks the apartment unsaved', () => {
    aufbauen({ afaModell: 'degressiv_5a', baujahr: '2024' })
    expect(screen.getByText('Wechsel zu linear lohnt ab 2038')).toBeInTheDocument()
    expect(zeile(2038)).not.toHaveTextContent('ab hier linear')
    expect(screen.getByTestId('ungespeichert')).toHaveTextContent('nein')

    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }))
    expect(feld('Wechsel zu linear ab Jahr')).toHaveValue('2038')
    expect(zeile(2038)).toHaveTextContent('ab hier linear')
    expect(screen.queryByRole('button', { name: 'Übernehmen' })).toBeNull()
    expect(screen.getByTestId('ungespeichert')).toHaveTextContent('ja')
  })

  it('AC-22: names the missing details instead of the table; the inputs stay editable', () => {
    aufbauen({ erwerbsart: 'herstellung' })
    expect(screen.getByText(`Für den Abschreibungsplan fehlen: ${FEHLT.fertigstellung}, ${FEHLT.bmgHerstellung}`)).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    fireEvent.change(feld('Fertigstellungsdatum')!, { target: { value: '2025-03-01' } })
    fireEvent.change(feld('Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater')!, { target: { value: '300.000' } })
    expect(zellen(2025)[0]).toBe('10')
  })

  it('EC-3: a sale before the AfA start gives no plan', () => {
    aufbauen({ verkaufsdatum: '2023-12-31', uebergang: '2024-01-15', kaufdatum: '' })
    expect(screen.getByText('Verkauf vor AfA-Beginn – kein Abschreibungsplan')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('AC-24, AC-25, AC-16: shows the plausibility notes and still calculates', () => {
    aufbauen({ afaModell: 'linear_3', sonderAfa: true })
    const hinweise = within(screen.getByRole('list', { name: 'Hinweise zum Abschreibungsplan' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent)
    expect(hinweise).toEqual([
      HINWEIS_TEXT.satz_3_vor_2023,
      HINWEIS_TEXT.sonder_kauf_nicht_neu,
      HINWEIS_TEXT.sonder_bauantrag_fehlt,
      HINWEIS_TEXT.sonder_pruefung_fest,
    ])
    expect(zellen(2024)[2]).toBe('–') // no Sonder-AfA without application date
    expect(zellen(2024)[1]).toBe('6.000,00 €')
  })

  it('AC-4: keeps a hidden value while switching, empties it on save', async () => {
    const gespeichert = aufbauen({ afaModell: 'degressiv_5a', wechseljahr: '2040' })
    fireEvent.click(screen.getByRole('radio', { name: 'Herstellung als Bauherr' }))
    fireEvent.change(feld('Fertigstellungsdatum')!, { target: { value: '2023-06-01' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Kauf' }))
    expect(feld('Fertigstellungsdatum')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Herstellung als Bauherr' }))
    expect(feld('Fertigstellungsdatum')).toHaveValue('2023-06-01') // nothing lost while switching
    fireEvent.click(screen.getByRole('radio', { name: 'Kauf' }))
    await speichern()
    expect(gespeichert.mock.calls[0][0]).toMatchObject({ erwerbsart: 'kauf', fertigstellung: null, wechseljahr: 2040 })
  })
})
