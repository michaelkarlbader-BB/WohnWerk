import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext } from '@/components/rahmen/rahmen-kontext'
import { Statusleiste } from '@/components/rahmen/statusleiste'
import { Werkzeugleiste } from '@/components/rahmen/werkzeugleiste'
import type { ListenVertrag, ListenWohnung } from '../wohnung.rules'

const h = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  loeschen: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/wohnungen',
  useRouter: () => ({ push: h.push, refresh: h.refresh }),
}))
vi.mock('../wohnung.actions', () => ({ wohnungLoeschen: h.loeschen }))

import { WohnungenListe } from './wohnungen-liste'

const STICHTAG = '2026-11-22'

function wohnung(teil: Partial<ListenWohnung> & { id: string; bezeichnung: string }): ListenWohnung {
  return {
    strasse: 'Musterstraße 5',
    plz: '12345',
    ort: 'Musterstadt',
    wohnflaecheHundertstel: 6250,
    verkaufsdatum: null,
    kaufpreisCent: 100,
    grundanteilArt: 'prozent',
    uebergang: '2020-01-01',
    afaModell: 'linear_2',
    vorauszahlungen: [],
    ...teil,
  }
}

const BESTAND = [
  wohnung({ id: 'a', bezeichnung: 'WE 10', strasse: 'Bahnhofstraße 3', wohnflaecheHundertstel: 4000, vorauszahlungen: [{ gueltigAb: '2026-01-01', monatCent: 31000 }] }),
  wohnung({
    id: 'b',
    bezeichnung: 'WE 2',
    strasse: 'Allee 1',
    wohnflaecheHundertstel: null,
    vorauszahlungen: [{ gueltigAb: '2027-01-01', monatCent: 99900 }],
  }),
  wohnung({ id: 'c', bezeichnung: 'WE 1', verkaufsdatum: '2025-06-30' }),
  wohnung({ id: 'd', bezeichnung: 'WE 3', verkaufsdatum: '2027-03-31' }),
]

function aufbauen(wohnungen: ListenWohnung[] = BESTAND, vertraege?: Record<string, ListenVertrag>) {
  return render(
    <RahmenKontext abmelden={async () => {}}>
      <Werkzeugleiste />
      <WohnungenListe wohnungen={wohnungen} stichtag={STICHTAG} vertraege={vertraege} />
      <Statusleiste nutzer="test@example.com" />
    </RahmenKontext>
  )
}

const tabelle = () => screen.getByRole('table', { name: 'Wohnungen' })
const zeilen = () => within(tabelle()).getAllByRole('row').slice(1)
const namen = () => zeilen().map((z) => within(z).getAllByRole('cell')[0].textContent)
const knopf = (name: string) => within(screen.getByRole('toolbar', { name: 'Werkzeugleiste' })).getByRole('button', { name })

beforeEach(() => {
  h.push.mockReset()
  h.refresh.mockReset()
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
})

describe('WohnungenListe', () => {
  it('shows the empty state with "Neue Wohnung…" (AC-1)', () => {
    aufbauen([])
    expect(screen.getByText('Noch keine Wohnungen erfasst')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Neue Wohnung…' }))
    expect(h.push).toHaveBeenCalledWith('/wohnungen/neu')
  })

  it('shows the columns sorted by name with natural numbers (AC-2)', () => {
    aufbauen()
    expect(within(tabelle()).getAllByRole('columnheader').map((k) => k.textContent?.replace(/[▲▼]/, ''))).toEqual([
      'Bezeichnung',
      'Anschrift',
      'Wohnfläche',
      'Hausgeld/Monat',
      'Mieter',
      'Gesamtmiete/Monat',
      'Hinweis',
    ])
    expect(namen()).toEqual(['WE 2', 'WE 3', 'WE 10'])
    expect(within(zeilen()[2]).getAllByRole('cell').map((c) => c.textContent)).toEqual([
      'WE 10',
      'Bahnhofstraße 3, 12345 Musterstadt',
      '40 m²',
      '310,00 €',
      '–',
      '–',
      '',
    ])
  })

  it('sorts by a clicked column and reverses on the second click (AC-2)', () => {
    aufbauen()
    fireEvent.click(screen.getByRole('button', { name: 'Anschrift' }))
    expect(namen()).toEqual(['WE 2', 'WE 10', 'WE 3'])
    expect(screen.getByRole('columnheader', { name: /Anschrift/ })).toHaveAttribute('aria-sort', 'ascending')
    fireEvent.click(screen.getByRole('button', { name: /Bezeichnung/ }))
    fireEvent.click(screen.getByRole('button', { name: /Bezeichnung/ }))
    expect(namen()).toEqual(['WE 10', 'WE 3', 'WE 2'])
    expect(screen.getByRole('columnheader', { name: /Bezeichnung/ })).toHaveAttribute('aria-sort', 'descending')
  })

  it('shows "–" without a current fee and marks incomplete details (AC-18, EC-4, EC-8)', () => {
    aufbauen()
    const zelle = within(zeilen()[0]).getAllByRole('cell')
    expect(zelle[3].textContent).toBe('–')
    expect(zelle[6].textContent).toBe('Angaben unvollständig')
  })

  it('gives "Verkaufte anzeigen" a 44 px row on the phone that switches it (BUG-5, PROJ-2 AC-26)', () => {
    aufbauen()
    const schalter = screen.getByRole('switch', { name: 'Verkaufte anzeigen' })
    const zeile = schalter.closest('label')
    expect(zeile).not.toBeNull()
    expect(zeile).toHaveClass('min-h-11') // 44 px below md
    fireEvent.click(screen.getByText('Verkaufte anzeigen'))
    expect(schalter).toBeChecked()
  })

  it('hides sold apartments until "Verkaufte anzeigen" is on (AC-3, EC-7)', () => {
    aufbauen()
    expect(namen()).not.toContain('WE 1')
    expect(namen()).toContain('WE 3') // sale date still in the future
    fireEvent.click(screen.getByRole('switch', { name: 'Verkaufte anzeigen' }))
    const verkauft = zeilen().find((z) => z.textContent?.startsWith('WE 1M'))!
    expect(verkauft).toHaveClass('text-muted-foreground')
    expect(within(verkauft).getAllByRole('cell')[6].textContent).toBe('verkauft')
  })

  it('reports the number of shown apartments to the status bar (AC-4)', () => {
    aufbauen()
    expect(screen.getByTestId('status-anzahl')).toHaveTextContent('3 Wohnungen')
    fireEvent.click(screen.getByRole('switch', { name: 'Verkaufte anzeigen' }))
    expect(screen.getByTestId('status-anzahl')).toHaveTextContent('4 Wohnungen')
  })

  it('offers cards for the phone that open the detail on tap (AC-5)', () => {
    aufbauen()
    const karten = within(screen.getByRole('list', { name: 'Wohnungen' })).getAllByRole('button')
    expect(karten.map((k) => k.textContent)).toEqual([
      'WE 2Allee 1, 12345 MusterstadtAngaben unvollständig',
      'WE 3Musterstraße 5, 12345 Musterstadt',
      'WE 10Bahnhofstraße 3, 12345 Musterstadt',
    ])
    fireEvent.click(karten[2])
    expect(h.push).toHaveBeenCalledWith('/wohnungen/a')
  })

  it('opens the detail on double click and on Enter (AC-6)', () => {
    aufbauen()
    fireEvent.doubleClick(zeilen()[2])
    expect(h.push).toHaveBeenCalledWith('/wohnungen/a')
    fireEvent.keyDown(zeilen()[0], { key: 'Enter' })
    expect(h.push).toHaveBeenCalledWith('/wohnungen/b')
  })

  it('offers Edit and Delete only with a selected apartment (AC-6, AC-31)', () => {
    aufbauen()
    expect(knopf('Neu')).toBeEnabled()
    expect(knopf('Aktualisieren')).toBeEnabled()
    expect(knopf('Bearbeiten')).toBeDisabled()
    expect(knopf('Löschen')).toBeDisabled()

    fireEvent.click(zeilen()[1])
    expect(zeilen()[1]).toHaveAttribute('aria-selected', 'true')
    expect(knopf('Bearbeiten')).toBeEnabled()
    fireEvent.click(knopf('Bearbeiten'))
    expect(h.push).toHaveBeenCalledWith('/wohnungen/d')

    fireEvent.click(knopf('Neu'))
    expect(h.push).toHaveBeenCalledWith('/wohnungen/neu')
  })

  it('reloads the list with "Aktualisieren"', () => {
    aufbauen()
    fireEvent.click(knopf('Aktualisieren'))
    expect(h.refresh).toHaveBeenCalled()
  })

  it('deletes the selected apartment after the question (AC-29)', async () => {
    aufbauen()
    fireEvent.click(zeilen()[2])
    fireEvent.click(knopf('Löschen'))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent(
      'Wohnung WE 10 endgültig löschen? Hausgeld, Jahresabrechnungen und Miteigentümer werden mitgelöscht. Verkaufte Wohnungen besser als verkauft markieren.'
    )
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith('a')
    expect(screen.getByRole('status')).toHaveTextContent('Wohnung gelöscht.')
    expect(h.refresh).toHaveBeenCalled()
  })

  it('changes nothing when the question is cancelled (AC-29)', () => {
    aufbauen()
    fireEvent.click(zeilen()[2])
    fireEvent.click(knopf('Löschen'))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(h.loeschen).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('shows a message when deleting fails', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'dienst_nicht_erreichbar' })
    aufbauen()
    fireEvent.click(zeilen()[2])
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Löschen hat nicht geklappt. Bitte versuche es erneut.')
  })

  describe('with leases (PROJ-6)', () => {
    const VERTRAEGE: Record<string, ListenVertrag> = {
      a: { mieter: 'Müller, Thomas; Müller, Anna', gesamtmieteCent: 123456 },
      d: { mieter: 'Ahrens, Jan', gesamtmieteCent: 85000 },
    }

    it('shows tenants and total rent of the active lease, "–" without (AC-27)', () => {
      aufbauen(BESTAND, VERTRAEGE)
      const zellen = (i: number) => within(zeilen()[i]).getAllByRole('cell').map((c) => c.textContent)
      expect(namen()).toEqual(['WE 2', 'WE 3', 'WE 10'])
      expect(zellen(2).slice(4, 6)).toEqual(['Müller, Thomas; Müller, Anna', '1.234,56 €'])
      expect(zellen(1).slice(4, 6)).toEqual(['Ahrens, Jan', '850,00 €'])
      expect(zellen(0).slice(4, 6)).toEqual(['–', '–'])
    })

    it('sorts by tenants and by total rent with empty values at the end (AC-27)', () => {
      aufbauen(BESTAND, VERTRAEGE)
      fireEvent.click(screen.getByRole('button', { name: 'Mieter' }))
      expect(namen()).toEqual(['WE 3', 'WE 10', 'WE 2'])
      fireEvent.click(screen.getByRole('button', { name: /Mieter/ }))
      expect(namen()).toEqual(['WE 10', 'WE 3', 'WE 2'])
      fireEvent.click(screen.getByRole('button', { name: 'Gesamtmiete/Monat' }))
      expect(namen()).toEqual(['WE 3', 'WE 10', 'WE 2'])
      fireEvent.click(screen.getByRole('button', { name: /Gesamtmiete\/Monat/ }))
      expect(namen()).toEqual(['WE 10', 'WE 3', 'WE 2'])
    })

    it('shows the tenants on the phone card when there are any (AC-27)', () => {
      aufbauen(BESTAND, VERTRAEGE)
      const karten = within(screen.getByRole('list', { name: 'Wohnungen' })).getAllByRole('button')
      expect(karten.map((k) => k.textContent)).toEqual([
        'WE 2Allee 1, 12345 MusterstadtAngaben unvollständig',
        'WE 3Musterstraße 5, 12345 MusterstadtAhrens, Jan',
        'WE 10Bahnhofstraße 3, 12345 MusterstadtMüller, Thomas; Müller, Anna',
      ])
    })

    it('refuses to delete an apartment with leases and changes nothing (AC-29)', async () => {
      h.loeschen.mockResolvedValue({ ok: false, code: 'hat_vertraege' })
      aufbauen(BESTAND, VERTRAEGE)
      fireEvent.click(zeilen()[2])
      fireEvent.click(knopf('Löschen'))
      await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
      expect(h.loeschen).toHaveBeenCalledWith('a')
      const meldung = screen.getByRole('alertdialog')
      expect(meldung).toHaveTextContent(
        'Die Wohnung hat Mietverträge und kann nicht gelöscht werden. Verkaufte Wohnungen bitte als verkauft markieren.'
      )
      expect(meldung).not.toHaveTextContent('Löschen hat nicht geklappt')
      expect(h.refresh).not.toHaveBeenCalled()
      expect(screen.queryByText('Wohnung gelöscht.')).not.toBeInTheDocument()
      fireEvent.click(within(meldung).getByRole('button', { name: 'OK' }))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(namen()).toEqual(['WE 2', 'WE 3', 'WE 10'])
      expect(zeilen()[2]).toHaveAttribute('aria-selected', 'true')
    })
  })
})
