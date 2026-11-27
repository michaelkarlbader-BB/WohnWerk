import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext } from '@/components/rahmen/rahmen-kontext'
import { Statusleiste } from '@/components/rahmen/statusleiste'
import { Werkzeugleiste } from '@/components/rahmen/werkzeugleiste'
import type { ListenMieter } from '../mieter.rules'

const h = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  loeschen: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/mieter',
  useRouter: () => ({ push: h.push, refresh: h.refresh }),
}))
vi.mock('../mieter.actions', () => ({ mieterLoeschen: h.loeschen }))

import { MieterListe } from './mieter-liste'

function mieter(id: string, nachname: string, vorname: string | null, telefon: string | null, email: string | null): ListenMieter {
  return { id, nachname, vorname, telefon, email }
}

const BESTAND = [
  mieter('a', 'Zander', 'Anna', '0171 2345678', 'anna@example.de'),
  mieter('b', 'Äbt', 'Bernd', null, 'bernd@example.de'),
  mieter('c', 'Müller', null, '089 123', null),
]

function aufbauen(liste: ListenMieter[] = BESTAND) {
  return render(
    <RahmenKontext abmelden={async () => {}}>
      <Werkzeugleiste />
      <MieterListe mieter={liste} />
      <Statusleiste nutzer="test@example.com" />
    </RahmenKontext>,
  )
}

const tabelle = () => screen.getByRole('table', { name: 'Mieter' })
const zeilen = () => within(tabelle()).getAllByRole('row').slice(1)
const namen = () => zeilen().map((z) => within(z).getAllByRole('cell')[0].textContent)
const knopf = (name: string) => within(screen.getByRole('toolbar', { name: 'Werkzeugleiste' })).getByRole('button', { name })
const karten = () => within(screen.getByRole('list', { name: 'Mieter' })).getAllByRole('listitem')

beforeEach(() => {
  h.push.mockReset()
  h.refresh.mockReset()
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
})

describe('MieterListe', () => {
  it('shows the empty state with "Neuer Mieter…" (AC-1)', () => {
    aufbauen([])
    expect(screen.getByText('Noch keine Mieter erfasst')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Neuer Mieter…' }))
    expect(h.push).toHaveBeenCalledWith('/mieter/neu')
  })

  it('shows name, phone and e-mail sorted by name, "–" for empty values (AC-2, EC-4, EC-6)', () => {
    aufbauen()
    expect(within(tabelle()).getAllByRole('columnheader').map((k) => k.textContent?.replace(/[▲▼]/, ''))).toEqual([
      'Name',
      'Telefon',
      'E-Mail',
    ])
    expect(namen()).toEqual(['Äbt, Bernd', 'Müller', 'Zander, Anna'])
    expect(within(zeilen()[0]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Äbt, Bernd', '–', 'bernd@example.de'])
    expect(within(zeilen()[1]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Müller', '089 123', '–'])
  })

  it('sorts by a clicked column and reverses on the second click; empty values stay last (AC-2, EC-4)', () => {
    aufbauen()
    fireEvent.click(screen.getByRole('button', { name: 'Telefon' }))
    expect(namen()).toEqual(['Zander, Anna', 'Müller', 'Äbt, Bernd'])
    expect(screen.getByRole('columnheader', { name: /Telefon/ })).toHaveAttribute('aria-sort', 'ascending')
    fireEvent.click(screen.getByRole('button', { name: /Telefon/ }))
    expect(namen()).toEqual(['Müller', 'Zander, Anna', 'Äbt, Bernd'])
    expect(screen.getByRole('columnheader', { name: /Telefon/ })).toHaveAttribute('aria-sort', 'descending')
    fireEvent.click(screen.getByRole('button', { name: /Name/ }))
    fireEvent.click(screen.getByRole('button', { name: /Name/ }))
    expect(namen()).toEqual(['Zander, Anna', 'Müller', 'Äbt, Bernd'])
  })

  it('reports the number of tenants to the status bar (AC-3)', () => {
    aufbauen()
    expect(screen.getByTestId('status-anzahl')).toHaveTextContent('3 Mieter')
  })

  it('offers phone cards with call and mail links that are 44 px targets (AC-4)', () => {
    aufbauen()
    const [bernd, mueller, anna] = karten()
    expect(within(anna).getByRole('link', { name: /0171 2345678/ })).toHaveAttribute('href', 'tel:01712345678')
    expect(within(anna).getByRole('link', { name: /anna@example\.de/ })).toHaveAttribute('href', 'mailto:anna@example.de')
    expect(within(bernd).queryByRole('link', { name: /Anrufen/ })).not.toBeInTheDocument()
    expect(within(mueller).queryByRole('link', { name: /E-Mail/ })).not.toBeInTheDocument()
    for (const ziel of [...within(anna).getAllByRole('link'), within(anna).getByRole('button')]) {
      expect(ziel).toHaveClass('min-h-11')
    }
  })

  it('opens the detail when the rest of the card is tapped (AC-4, AC-5)', () => {
    aufbauen()
    fireEvent.click(within(karten()[2]).getByRole('button', { name: 'Zander, Anna' }))
    expect(h.push).toHaveBeenCalledWith('/mieter/a')
  })

  it('opens the detail on double click and on Enter (AC-5)', () => {
    aufbauen()
    fireEvent.doubleClick(zeilen()[2])
    expect(h.push).toHaveBeenCalledWith('/mieter/a')
    fireEvent.keyDown(zeilen()[0], { key: 'Enter' })
    expect(h.push).toHaveBeenCalledWith('/mieter/b')
  })

  it('offers Edit and Delete only with a selected tenant (AC-5, AC-19)', () => {
    aufbauen()
    expect(knopf('Neu')).toBeEnabled()
    expect(knopf('Aktualisieren')).toBeEnabled()
    expect(knopf('Bearbeiten')).toBeDisabled()
    expect(knopf('Löschen')).toBeDisabled()

    fireEvent.click(zeilen()[1])
    expect(zeilen()[1]).toHaveAttribute('aria-selected', 'true')
    expect(knopf('Bearbeiten')).toBeEnabled()
    fireEvent.click(knopf('Bearbeiten'))
    expect(h.push).toHaveBeenCalledWith('/mieter/c')

    fireEvent.click(knopf('Neu'))
    expect(h.push).toHaveBeenCalledWith('/mieter/neu')
  })

  it('reloads the list with "Aktualisieren"', () => {
    aufbauen()
    fireEvent.click(knopf('Aktualisieren'))
    expect(h.refresh).toHaveBeenCalled()
  })

  it('deletes the selected tenant after the question (AC-17)', async () => {
    aufbauen()
    fireEvent.click(zeilen()[2])
    fireEvent.click(knopf('Löschen'))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Mieter Zander, Anna endgültig löschen?')
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith('a')
    expect(screen.getByRole('status')).toHaveTextContent('Mieter gelöscht.')
    expect(h.refresh).toHaveBeenCalled()
  })

  it('changes nothing when the question is cancelled (AC-17)', () => {
    aufbauen()
    fireEvent.click(zeilen()[2])
    fireEvent.click(knopf('Löschen'))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(h.loeschen).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('shows a message when deleting fails or the connection is lost', async () => {
    h.loeschen.mockResolvedValueOnce({ ok: false, code: 'dienst_nicht_erreichbar' }).mockRejectedValueOnce(new Error('offline'))
    aufbauen()
    for (let i = 0; i < 2; i++) {
      fireEvent.click(zeilen()[2])
      fireEvent.click(knopf('Löschen'))
      await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
      const meldung = screen.getByRole('alertdialog')
      expect(meldung).toHaveTextContent('Löschen hat nicht geklappt. Bitte versuche es erneut.')
      fireEvent.click(within(meldung).getByRole('button', { name: 'OK' }))
    }
  })

  it('sends a signed-out user to the sign-in page', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'nicht_angemeldet' })
    aufbauen()
    fireEvent.click(zeilen()[2])
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
    expect(h.push).toHaveBeenCalledWith('/anmelden?weiter=%2Fmieter')
  })
})
