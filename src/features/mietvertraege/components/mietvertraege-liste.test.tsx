import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext } from '@/components/rahmen/rahmen-kontext'
import { Statusleiste } from '@/components/rahmen/statusleiste'
import { Werkzeugleiste } from '@/components/rahmen/werkzeugleiste'
import type { VertragUebersicht } from '../mietvertrag.rules'

const h = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  loeschen: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/mietvertraege',
  useRouter: () => ({ push: h.push, refresh: h.refresh }),
}))
vi.mock('../mietvertrag.actions', () => ({ mietvertragLoeschen: h.loeschen }))

import { MietvertraegeListe } from './mietvertraege-liste'

const STICHTAG = '2026-11-22'

function vertrag(
  teil: Partial<Omit<VertragUebersicht, 'wohnung'>> & { id: string; wohnung: string }
): VertragUebersicht {
  const { wohnung, ...rest } = teil
  return {
    mietbeginn: '2024-01-01',
    mietende: null,
    vermietetAb: null,
    vermietetBis: null,
    mieter: [{ id: 'm1', vorname: 'Thomas', nachname: 'Müller' }],
    bestandteile: [
      { art: 'kaltmiete', monatCent: 80000 },
      { art: 'betriebskosten', monatCent: 15000 },
    ],
    ...rest,
    wohnung: { id: `w-${wohnung}`, bezeichnung: wohnung },
  }
}

const BESTAND: VertragUebersicht[] = [
  // active, two tenants
  vertrag({
    id: 'a',
    wohnung: 'WE 10',
    mieter: [
      { id: 'm1', vorname: 'Thomas', nachname: 'Müller' },
      { id: 'm2', vorname: 'Anna', nachname: 'Müller' },
    ],
    bestandteile: [
      { art: 'kaltmiete', monatCent: 100000 },
      { art: 'betriebskosten', monatCent: 23456 },
    ],
  }),
  // future, no cold rent
  vertrag({
    id: 'b',
    wohnung: 'WE 2',
    mietbeginn: '2027-02-01',
    mietende: '2029-01-31',
    mieter: [{ id: 'm3', vorname: 'Jan', nachname: 'Ahrens' }],
    bestandteile: [{ art: 'zuschlag', monatCent: 5000 }],
  }),
  // ended, same apartment as "a" but older
  vertrag({
    id: 'c',
    wohnung: 'WE 10',
    mietbeginn: '2020-01-01',
    mietende: '2023-12-31',
    mieter: [{ id: 'm4', vorname: 'Eva', nachname: 'Berg' }],
    bestandteile: [{ art: 'kaltmiete', monatCent: 70000 }],
  }),
]

function aufbauen(vertraege: VertragUebersicht[] = BESTAND) {
  return render(
    <RahmenKontext abmelden={async () => {}}>
      <Werkzeugleiste />
      <MietvertraegeListe vertraege={vertraege} stichtag={STICHTAG} />
      <Statusleiste nutzer="test@example.com" />
    </RahmenKontext>
  )
}

const tabelle = () => screen.getByRole('table', { name: 'Mietverträge' })
const zeilen = () => within(tabelle()).getAllByRole('row').slice(1)
const zellen = (i: number) => within(zeilen()[i]).getAllByRole('cell').map((c) => c.textContent)
const mieter = () => zeilen().map((z) => within(z).getAllByRole('cell')[1].textContent)
const knopf = (name: string) => within(screen.getByRole('toolbar', { name: 'Werkzeugleiste' })).getByRole('button', { name })
const beendeteEin = () => fireEvent.click(screen.getByRole('switch', { name: 'Beendete anzeigen' }))

beforeEach(() => {
  h.push.mockReset()
  h.refresh.mockReset()
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
})

describe('MietvertraegeListe', () => {
  it('shows the empty state with "Neuer Mietvertrag…" (AC-1)', () => {
    aufbauen([])
    expect(screen.getByText('Noch keine Mietverträge erfasst')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Neuer Mietvertrag…' }))
    expect(h.push).toHaveBeenCalledWith('/mietvertraege/neu')
  })

  it('shows the columns and values sorted by apartment (AC-2, AC-16)', () => {
    aufbauen()
    expect(within(tabelle()).getAllByRole('columnheader').map((k) => k.textContent?.replace(/[▲▼]/, ''))).toEqual([
      'Wohnung',
      'Mieter',
      'Mietbeginn',
      'Mietende',
      'Kaltmiete/Monat',
      'Gesamtmiete/Monat',
      'Status',
    ])
    expect(screen.getByRole('columnheader', { name: /Wohnung/ })).toHaveAttribute('aria-sort', 'ascending')
    expect(zellen(0)).toEqual(['WE 2', 'Ahrens, Jan', '01.02.2027', '31.01.2029', '–', '50,00 €', 'künftig'])
    expect(zellen(1)).toEqual([
      'WE 10',
      'Müller, Thomas; Müller, Anna',
      '01.01.2024',
      'unbefristet',
      '1.000,00 €',
      '1.234,56 €',
      'aktiv',
    ])
    expect(within(zeilen()[1]).getAllByRole('cell')[4]).toHaveClass('zahl')
    expect(within(zeilen()[1]).getAllByRole('cell')[5]).toHaveClass('zahl')
  })

  it('puts the newest rental of an apartment first by default (AC-2)', () => {
    aufbauen()
    beendeteEin()
    expect(mieter()).toEqual(['Ahrens, Jan', 'Müller, Thomas; Müller, Anna', 'Berg, Eva'])
  })

  it('sorts by a clicked column and reverses on the second click (AC-2)', () => {
    aufbauen()
    beendeteEin()
    fireEvent.click(screen.getByRole('button', { name: 'Mietbeginn' }))
    expect(mieter()).toEqual(['Berg, Eva', 'Müller, Thomas; Müller, Anna', 'Ahrens, Jan'])
    expect(screen.getByRole('columnheader', { name: /Mietbeginn/ })).toHaveAttribute('aria-sort', 'ascending')
    fireEvent.click(screen.getByRole('button', { name: /Mietbeginn/ }))
    expect(mieter()).toEqual(['Ahrens, Jan', 'Müller, Thomas; Müller, Anna', 'Berg, Eva'])
    expect(screen.getByRole('columnheader', { name: /Mietbeginn/ })).toHaveAttribute('aria-sort', 'descending')
    fireEvent.click(screen.getByRole('button', { name: 'Kaltmiete/Monat' }))
    expect(mieter()).toEqual(['Berg, Eva', 'Müller, Thomas; Müller, Anna', 'Ahrens, Jan'])
    expect(screen.getByRole('columnheader', { name: /Mietbeginn/ })).toHaveAttribute('aria-sort', 'none')
  })

  it('hides ended leases until "Beendete anzeigen" is on, then shows them greyed (AC-3)', () => {
    aufbauen()
    const schalter = screen.getByRole('switch', { name: 'Beendete anzeigen' })
    expect(schalter).not.toBeChecked()
    expect(schalter.closest('label')).toHaveClass('min-h-11')
    expect(mieter()).not.toContain('Berg, Eva')
    beendeteEin()
    const beendet = zeilen().find((z) => z.textContent?.includes('Berg, Eva'))!
    expect(beendet).toHaveClass('text-muted-foreground')
    expect(within(beendet).getAllByRole('cell')[6].textContent).toBe('beendet')
    expect(zeilen()[1]).not.toHaveClass('text-muted-foreground')
  })

  it('reports the number of shown leases to the status bar (AC-4)', () => {
    aufbauen()
    expect(screen.getByTestId('status-anzahl')).toHaveTextContent('2 Mietverträge')
    beendeteEin()
    expect(screen.getByTestId('status-anzahl')).toHaveTextContent('3 Mietverträge')
  })

  it('says "1 Mietvertrag" for a single lease (AC-4)', () => {
    aufbauen([BESTAND[0]])
    expect(screen.getByTestId('status-anzahl')).toHaveTextContent('1 Mietvertrag')
  })

  it('offers cards for the phone that open the detail on tap (AC-5)', () => {
    aufbauen()
    beendeteEin()
    const karten = within(screen.getByRole('list', { name: 'Mietverträge' })).getAllByRole('button')
    expect(karten.map((k) => k.textContent)).toEqual([
      'WE 2Ahrens, Jan50,00 €/Monatkünftig',
      'WE 10Müller, Thomas; Müller, Anna1.234,56 €/Monataktiv',
      'WE 10Berg, Eva700,00 €/Monatbeendet',
    ])
    expect(karten[0]).toHaveClass('min-h-11')
    expect(karten[2]).toHaveClass('text-muted-foreground')
    fireEvent.click(karten[1])
    expect(h.push).toHaveBeenCalledWith('/mietvertraege/a')
  })

  it('selects on click and opens the detail on double click and on Enter (AC-6)', () => {
    aufbauen()
    fireEvent.click(zeilen()[1])
    expect(zeilen()[1]).toHaveAttribute('aria-selected', 'true')
    expect(zeilen()[0]).toHaveAttribute('aria-selected', 'false')
    expect(h.push).not.toHaveBeenCalled()
    fireEvent.doubleClick(zeilen()[1])
    expect(h.push).toHaveBeenCalledWith('/mietvertraege/a')
    fireEvent.keyDown(zeilen()[0], { key: 'Enter' })
    expect(h.push).toHaveBeenCalledWith('/mietvertraege/b')
    expect(zeilen()[0]).toHaveAttribute('tabIndex', '0')
  })

  it('offers Edit and Delete only with a selected lease (AC-6, AC-34)', () => {
    aufbauen()
    expect(knopf('Neu')).toBeEnabled()
    expect(knopf('Aktualisieren')).toBeEnabled()
    expect(knopf('Bearbeiten')).toBeDisabled()
    expect(knopf('Löschen')).toBeDisabled()

    fireEvent.click(zeilen()[0])
    expect(knopf('Bearbeiten')).toBeEnabled()
    expect(knopf('Löschen')).toBeEnabled()
    fireEvent.click(knopf('Bearbeiten'))
    expect(h.push).toHaveBeenCalledWith('/mietvertraege/b')

    fireEvent.click(knopf('Neu'))
    expect(h.push).toHaveBeenCalledWith('/mietvertraege/neu')
  })

  it('reloads the list with "Aktualisieren" (AC-34)', () => {
    aufbauen()
    fireEvent.click(knopf('Aktualisieren'))
    expect(h.refresh).toHaveBeenCalled()
  })

  it('deletes the selected lease after the question (AC-26)', async () => {
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    const dialog = screen.getByRole('alertdialog', { name: 'Mietvertrag löschen' })
    expect(dialog).toHaveTextContent(
      'Mietvertrag WE 10 – Müller, Thomas; Müller, Anna endgültig löschen? Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten.'
    )
    expect(dialog).not.toHaveTextContent('Beendete Verträge besser behalten')
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith('a')
    expect(screen.getByRole('status')).toHaveTextContent('Mietvertrag gelöscht.')
    expect(h.refresh).toHaveBeenCalled()
  })

  it('advises keeping an ended lease in the question (AC-26)', () => {
    aufbauen()
    beendeteEin()
    fireEvent.click(zeilen()[2])
    fireEvent.click(knopf('Löschen'))
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Mietvertrag WE 10 – Berg, Eva endgültig löschen? Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten. Beendete Verträge besser behalten – sie belegen die Mieteinnahmen.'
    )
  })

  it('changes nothing when the question is cancelled (AC-26)', () => {
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(h.loeschen).not.toHaveBeenCalled()
    expect(h.refresh).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(zeilen()).toHaveLength(2)
  })

  it('sends a signed-out user to the login (AC-26)', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'nicht_angemeldet' })
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
    expect(h.push).toHaveBeenCalledWith('/anmelden?weiter=%2Fmietvertraege')
  })

  it('shows a message when deleting fails (AC-26)', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'dienst_nicht_erreichbar' })
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
    const meldung = screen.getByRole('alertdialog')
    expect(meldung).toHaveTextContent('Löschen hat nicht geklappt. Bitte versuche es erneut.')
    expect(h.refresh).not.toHaveBeenCalled()
    expect(screen.queryByText('Mietvertrag gelöscht.')).not.toBeInTheDocument()
  })
})
