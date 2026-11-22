import { zodResolver } from '@hookform/resolvers/zod'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { FormProvider, useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { MELDUNG, leeresFormular, wohnungSchema, type WohnungFormular } from '../wohnung.schema'
import { RegisterHausgeld } from './register-hausgeld'

// Radix radio measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const STICHTAG = '2026-11-22'

function Formular({ start, onGespeichert }: { start: WohnungFormular; onGespeichert: (w: unknown) => void }) {
  const form = useForm<WohnungFormular, unknown, ReturnType<ReturnType<typeof wohnungSchema>['parse']>>({
    defaultValues: start,
    resolver: zodResolver(wohnungSchema(2026)),
  })
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(onGespeichert)}>
        <RegisterHausgeld stichtag={STICHTAG} aktuellesJahr={2026} />
        <button type="submit">Wohnung speichern</button>
      </form>
    </FormProvider>
  )
}

const GUELTIG = { bezeichnung: 'WE 03', strasse: 'Musterstraße 5', plz: '12345', ort: 'Musterstadt' }
const id = (n: number) => `${n}${n}${n}${n}${n}${n}${n}${n}-1111-4111-8111-111111111111`
const V2025 = { id: id(1), gueltigAb: '2025-01-01', monatsbetrag: '280,00' }
const V2026 = { id: id(2), gueltigAb: '2026-01-01', monatsbetrag: '310,00' }
const V2027 = { id: id(3), gueltigAb: '2027-01-01', monatsbetrag: '330,00' }
const A2025 = {
  id: id(4),
  jahr: '2025',
  ergebnis: 'nachzahlung' as const,
  betrag: '123,45',
  zahlungsdatum: '2026-05-02',
  ruecklage: '400,00',
  umlagefaehig: '',
}

function aufbauen(start: Partial<WohnungFormular> = {}) {
  const gespeichert = vi.fn()
  render(<Formular start={{ ...leeresFormular(), ...GUELTIG, ...start }} onGespeichert={gespeichert} />)
  return gespeichert
}

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Wohnung speichern' })))
}

const zeilen = (name: string, hidden = false) =>
  within(screen.getByRole('table', { name, hidden }))
    .getAllByRole('row', { hidden })
    .slice(1)
    .map((z) => Array.from(z.querySelectorAll('td')).slice(0, -1).map((c) => c.textContent).join(' | '))

function dialogFeld(label: RegExp, wert: string) {
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(label), { target: { value: wert } })
}
const ok = () => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'OK' }))

describe('RegisterHausgeld – advances', () => {
  it('shows the history newest first with current and planned entries (AC-25, EC-4)', () => {
    aufbauen({ vorauszahlungen: [V2025, V2027, V2026] })
    expect(zeilen('Hausgeld-Vorauszahlungen')).toEqual([
      '01.01.2027 | 330,00 € | geplant',
      '01.01.2026 | 310,00 € | aktuell',
      '01.01.2025 | 280,00 € | ',
    ])
    expect(screen.getByText('310,00 € / Monat')).toBeInTheDocument()
  })

  it('shows "–" as current fee when every advance lies in the future (EC-8)', () => {
    aufbauen({ vorauszahlungen: [V2027] })
    expect(screen.getByText(/Aktuelles Hausgeld:/)).toHaveTextContent('Aktuelles Hausgeld: –')
  })

  it('adds an advance through the dialog and saves it with the apartment (AC-25)', async () => {
    const gespeichert = aufbauen()
    fireEvent.click(screen.getByRole('button', { name: 'Vorauszahlung hinzufügen…' }))
    dialogFeld(/^Gültig ab/, '2026-01-01')
    dialogFeld(/^Monatsbetrag/, '310')
    ok()
    expect(zeilen('Hausgeld-Vorauszahlungen')).toEqual(['01.01.2026 | 310,00 € | aktuell'])
    await speichern()
    expect(gespeichert.mock.calls[0][0].vorauszahlungen).toEqual([
      expect.objectContaining({ gueltigAb: '2026-01-01', monatCent: 31000 }),
    ])
  })

  it('rejects a second advance with the same date and points to the existing one (AC-27)', () => {
    aufbauen({ vorauszahlungen: [V2026] })
    fireEvent.click(screen.getByRole('button', { name: 'Vorauszahlung hinzufügen…' }))
    dialogFeld(/^Gültig ab/, '2026-01-01')
    dialogFeld(/^Monatsbetrag/, '400')
    ok()
    expect(within(screen.getByRole('dialog')).getByText(MELDUNG.vorauszahlungDoppelt)).toBeInTheDocument()
    expect(zeilen('Hausgeld-Vorauszahlungen', true)).toHaveLength(1)
  })

  it('rejects a negative monthly amount in the dialog (AC-19)', () => {
    aufbauen()
    fireEvent.click(screen.getByRole('button', { name: 'Vorauszahlung hinzufügen…' }))
    dialogFeld(/^Gültig ab/, '2026-01-01')
    dialogFeld(/^Monatsbetrag/, '-5')
    ok()
    expect(within(screen.getByRole('dialog')).getByText(MELDUNG.negativ)).toBeInTheDocument()
  })

  it('edits an existing advance (AC-27)', () => {
    aufbauen({ vorauszahlungen: [V2026] })
    fireEvent.click(screen.getByRole('button', { name: 'Vorauszahlung ab 01.01.2026 bearbeiten' }))
    dialogFeld(/^Monatsbetrag/, '320')
    ok()
    expect(zeilen('Hausgeld-Vorauszahlungen')).toEqual(['01.01.2026 | 320,00 € | aktuell'])
  })

  it('removes an entry only after the question (AC-27)', () => {
    aufbauen({ vorauszahlungen: [V2025, V2026] })
    fireEvent.click(screen.getByRole('button', { name: 'Vorauszahlung ab 01.01.2025 entfernen' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Vorauszahlung ab 01.01.2025 entfernen?')
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(zeilen('Hausgeld-Vorauszahlungen')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Vorauszahlung ab 01.01.2025 entfernen' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Entfernen' }))
    expect(zeilen('Hausgeld-Vorauszahlungen')).toEqual(['01.01.2026 | 310,00 € | aktuell'])
  })
})

describe('RegisterHausgeld – settlements', () => {
  it('lists settlements with all values (AC-26)', () => {
    aufbauen({ abrechnungen: [A2025] })
    expect(zeilen('Jahresabrechnungen')).toEqual(['2025 | Nachzahlung | 123,45 € | 02.05.2026 | 400,00 € | –'])
  })

  it('adds a balanced settlement of 0 € as refund (AC-26)', async () => {
    const gespeichert = aufbauen()
    fireEvent.click(screen.getByRole('button', { name: 'Jahresabrechnung hinzufügen…' }))
    dialogFeld(/^Abrechnungsjahr/, '2025')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('radio', { name: 'Rückzahlung' }))
    dialogFeld(/^Betrag in €/, '0')
    dialogFeld(/^Zuführung Erhaltungsrücklage/, '1.200')
    ok()
    await speichern()
    expect(gespeichert.mock.calls[0][0].abrechnungen).toEqual([
      expect.objectContaining({
        jahr: 2025,
        ergebnis: 'rueckzahlung',
        betragCent: 0,
        ruecklageCent: 120000,
        umlagefaehigCent: null,
        zahlungsdatum: null,
      }),
    ])
  })

  it('rejects a second settlement for the same year (AC-27) and a year in the far future', () => {
    aufbauen({ abrechnungen: [A2025] })
    fireEvent.click(screen.getByRole('button', { name: 'Jahresabrechnung hinzufügen…' }))
    dialogFeld(/^Abrechnungsjahr/, '2025')
    dialogFeld(/^Betrag in €/, '10')
    ok()
    expect(within(screen.getByRole('dialog')).getByText(MELDUNG.abrechnungDoppelt)).toBeInTheDocument()
    dialogFeld(/^Abrechnungsjahr/, '2030')
    ok()
    expect(within(screen.getByRole('dialog')).getByText(MELDUNG.jahr(2027))).toBeInTheDocument()
  })

  it('shows a duplicate the server reported below the table', async () => {
    const gespeichert = aufbauen({ vorauszahlungen: [V2026, { ...V2026, id: id(5) }] })
    await speichern()
    expect(gespeichert).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(MELDUNG.vorauszahlungDoppelt)
  })
})
