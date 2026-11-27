import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext, useRahmenZustand } from '@/components/rahmen/rahmen-kontext'
import { Statusleiste } from '@/components/rahmen/statusleiste'
import { Werkzeugleiste } from '@/components/rahmen/werkzeugleiste'
import type { Mieter } from '../mieter.rules'
import { MELDUNG } from '../mieter.schema'

// Radix radio measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const h = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  speichern: vi.fn(),
  loeschen: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/mieter/x',
  useRouter: () => ({ push: h.push, replace: h.replace, refresh: h.refresh }),
}))
vi.mock('../mieter.actions', () => ({ mieterSpeichern: h.speichern, mieterLoeschen: h.loeschen }))

import { HINWEIS_NOTIZ, MieterDetail } from './mieter-detail'

const ID = '11111111-1111-4111-8111-111111111111'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function mieter(teil: Partial<Mieter> = {}): Mieter {
  return {
    id: ID,
    version: 3,
    anrede: 'herr',
    vorname: 'Thomas',
    nachname: 'Müller',
    telefon: '089 123',
    email: 't@example.de',
    strasse: null,
    plz: null,
    ort: null,
    notiz: null,
    ...teil,
  }
}

function Sonde() {
  const { ungespeichert, detailtitel } = useRahmenZustand()
  return (
    <p data-testid="sonde">
      {ungespeichert ? 'ungespeichert' : 'gespeichert'} | {detailtitel}
    </p>
  )
}

function aufbauen(m: Mieter | null = mieter(), vertraege?: ReactNode) {
  return render(
    <RahmenKontext abmelden={async () => {}}>
      <Werkzeugleiste />
      <MieterDetail mieter={m} vertraege={vertraege} />
      <Statusleiste nutzer="test@example.com" />
      <Sonde />
    </RahmenKontext>,
  )
}

const knopf = (name: string) => within(screen.getByRole('toolbar', { name: 'Werkzeugleiste' })).getByRole('button', { name })
// hidden: the fields stay reachable while a message window makes the rest inert for assistive tech.
const feld = (name: RegExp | string) => screen.getByRole('textbox', { name, hidden: true }) as HTMLInputElement
const status = () => document.querySelector('footer [role=status]') as HTMLElement
const dialog = () => screen.getByRole('alertdialog')

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Speichern' })))
}

beforeEach(() => {
  h.push.mockReset()
  h.replace.mockReset()
  h.refresh.mockReset()
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 4 })
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
})

describe('MieterDetail – form', () => {
  it('shows "Nachname, Vorname" as header and title, and every stored field (AC-9, AC-10)', () => {
    aufbauen(mieter({ strasse: 'Hauptstr. 1', plz: 'SW1A 1AA', ort: 'London', notiz: 'Hund' }))
    expect(screen.getByRole('heading', { name: 'Müller, Thomas' })).toBeInTheDocument()
    expect(screen.getByTestId('sonde')).toHaveTextContent('gespeichert | Müller, Thomas')
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Herr' })).toBeChecked()
    expect(feld('Vorname').value).toBe('Thomas')
    expect(feld('Nachname').value).toBe('Müller')
    expect(feld('Telefon').value).toBe('089 123')
    expect(feld('E-Mail').value).toBe('t@example.de')
    expect(feld('Straße und Hausnummer').value).toBe('Hauptstr. 1')
    expect(feld('PLZ').value).toBe('SW1A 1AA')
    expect(feld('Ort').value).toBe('London')
    expect(feld('Notiz').value).toBe('Hund')
  })

  it('shows only the last name in the header without a first name (AC-9)', () => {
    aufbauen(mieter({ vorname: null }))
    expect(screen.getByRole('heading', { name: 'Müller' })).toBeInTheDocument()
  })

  it('offers Frau, Herr and "keine Angabe" with 44 px rows (AC-10, PROJ-2 AC-26)', () => {
    aufbauen(mieter({ anrede: null }))
    const optionen = screen.getAllByRole('radio')
    expect(optionen.map((o) => o.closest('label')?.textContent)).toEqual(['Frau', 'Herr', 'keine Angabe'])
    expect(screen.getByRole('radio', { name: 'keine Angabe' })).toBeChecked()
    for (const option of optionen) expect(option.closest('label')).toHaveClass('min-h-11')
    fireEvent.click(screen.getByText('Frau'))
    expect(screen.getByRole('radio', { name: 'Frau' })).toBeChecked()
  })

  it('shows the hint on sensitive details right at the note (AC-24)', () => {
    aufbauen()
    expect(HINWEIS_NOTIZ).toBe('Bitte keine Angaben zu Gesundheit, Religion oder anderen sensiblen Themen.')
    const notiz = feld('Notiz')
    const zeile = notiz.closest('div')?.parentElement as HTMLElement
    expect(within(zeile).getByText(HINWEIS_NOTIZ)).toBeInTheDocument()
  })

  it('never lets the form fall back to a GET with the inputs in the address (AC-25)', () => {
    aufbauen()
    const formulare = [...document.querySelectorAll('form')]
    expect(formulare).toHaveLength(1)
    expect(formulare[0].getAttribute('method')).toBe('post')
  })
})

describe('MieterDetail – saving', () => {
  it('saves with id and version and confirms it; the next save continues from the new version (AC-11)', async () => {
    aufbauen()
    fireEvent.change(feld('Telefon'), { target: { value: '089 999' } })
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert') // AC-12: the frame asks before leaving
    await speichern()
    const auftrag = h.speichern.mock.calls[0][0]
    expect(auftrag).toMatchObject({ neu: false, id: ID, version: 3, dubletteOk: false })
    expect(auftrag.werte).toMatchObject({ telefon: '089 999', nachname: 'Müller', anrede: 'herr' })
    expect(status()).toHaveTextContent('Mieter gespeichert.')
    expect(screen.getByTestId('sonde')).not.toHaveTextContent('ungespeichert')

    fireEvent.change(feld('Telefon'), { target: { value: '089 1' } })
    await speichern()
    expect(h.speichern.mock.calls[1][0].version).toBe(4)
  })

  it('discards changes with "Abbrechen" (AC-11)', () => {
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(feld('Vorname').value).toBe('Thomas')
    expect(screen.getByTestId('sonde')).not.toHaveTextContent('ungespeichert')
  })

  it('creates a new tenant with an id chosen in the browser, focus in the first name, and opens its detail (AC-6, EC-2)', async () => {
    aufbauen(null)
    expect(screen.getByRole('heading', { name: 'Neuer Mieter' })).toBeInTheDocument()
    expect(document.activeElement).toBe(feld('Vorname'))
    expect(knopf('Löschen')).toBeDisabled()
    expect(knopf('Aktualisieren')).toBeDisabled()
    fireEvent.change(feld('Nachname'), { target: { value: '  Neumann ' } })
    h.speichern.mockResolvedValue({ ok: true, version: 1 })
    await speichern()
    const auftrag = h.speichern.mock.calls[0][0]
    expect(auftrag).toMatchObject({ neu: true, version: 0, dubletteOk: false })
    expect(auftrag.id).toMatch(UUID)
    expect(h.replace).toHaveBeenCalledWith(`/mieter/${auftrag.id}`)
    expect(status()).toHaveTextContent('Mieter gespeichert.')
    expect(screen.getByRole('heading', { name: 'Neumann' })).toBeInTheDocument()
    expect(feld('Nachname').value).toBe('Neumann') // shown as stored, trimmed
  })

  it('does not save without a last name and focuses the field with the error (AC-7)', async () => {
    aufbauen(null)
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    expect(screen.getByText(MELDUNG.nachnameFehlt)).toBeInTheDocument()
    expect(feld('Nachname')).toHaveAttribute('aria-invalid', 'true')
    expect(document.activeElement).toBe(feld('Nachname'))
  })

  it('shows the errors of an incomplete address under each missing field (AC-15)', async () => {
    aufbauen()
    fireEvent.change(feld('Straße und Hausnummer'), { target: { value: 'Hauptstr. 1' } })
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    expect(screen.getByText(MELDUNG.plzFehlt)).toBeInTheDocument()
    expect(screen.getByText(MELDUNG.ortFehlt)).toBeInTheDocument()
  })

  it('shows field errors from the server under the field and focuses the first one', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'eingabe', feldFehler: { email: MELDUNG.email } })
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    await speichern()
    expect(screen.getByText(MELDUNG.email)).toBeInTheDocument()
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(document.activeElement).toBe(feld('E-Mail'))
  })

  it('sends exactly one request on a double click (EC-2)', async () => {
    let fertig: (wert: unknown) => void = () => {}
    h.speichern.mockReturnValue(new Promise((r) => (fertig = r)))
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    })
    await act(async () => fertig({ ok: true, version: 4 }))
    expect(h.speichern).toHaveBeenCalledTimes(1)
  })

  it('keeps inputs and "unsaved" when the connection is lost (EC-3)', async () => {
    h.speichern.mockRejectedValue(new Error('offline'))
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    await speichern()
    expect(dialog()).toHaveTextContent('Speichern hat nicht geklappt. Bitte versuche es erneut.')
    expect(feld('Vorname').value).toBe('Tom')
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert')
  })
})

describe('MieterDetail – same name (AC-8)', () => {
  it('asks and saves again with the confirmation after "Speichern"', async () => {
    h.speichern.mockResolvedValueOnce({ ok: false, code: 'name_vorhanden', name: 'Müller, Thomas' })
    aufbauen(null)
    fireEvent.change(feld('Vorname'), { target: { value: 'Thomas' } })
    fireEvent.change(feld('Nachname'), { target: { value: 'Müller' } })
    await speichern()
    expect(dialog()).toHaveTextContent('Es gibt bereits einen Mieter „Müller, Thomas“. Trotzdem speichern?')
    expect(h.replace).not.toHaveBeenCalled()
    h.speichern.mockResolvedValueOnce({ ok: true, version: 1 })
    await act(async () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Speichern' })))
    expect(h.speichern).toHaveBeenCalledTimes(2)
    expect(h.speichern.mock.calls[1][0]).toMatchObject({ neu: true, dubletteOk: true })
    expect(h.speichern.mock.calls[1][0].id).toBe(h.speichern.mock.calls[0][0].id)
    expect(status()).toHaveTextContent('Mieter gespeichert.')
  })

  it('saves nothing and keeps the inputs after "Abbrechen"', async () => {
    h.speichern.mockResolvedValueOnce({ ok: false, code: 'name_vorhanden', name: 'Müller, Thomas' })
    aufbauen(null)
    fireEvent.change(feld('Nachname'), { target: { value: 'Müller' } })
    await speichern()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Abbrechen' }))
    expect(h.speichern).toHaveBeenCalledTimes(1)
    expect(feld('Nachname').value).toBe('Müller')
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert')
  })
})

describe('MieterDetail – conflict, gone, reload (AC-18, EC-1)', () => {
  it('overwrites nothing on a conflict; "Neu laden" shows the stored state, "Abbrechen" keeps the inputs (AC-18)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'konflikt' })
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    await speichern()
    expect(dialog()).toHaveTextContent('Dieser Mieter wurde inzwischen an anderer Stelle geändert.')
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Abbrechen' }))
    expect(feld('Vorname').value).toBe('Tom')

    await speichern()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Neu laden' }))
    expect(h.refresh).toHaveBeenCalled()
  })

  it('opens the stored tenant after a conflict on "new" (lesson from PROJ-3 BUG-11)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'konflikt' })
    aufbauen(null)
    fireEvent.change(feld('Nachname'), { target: { value: 'Neu' } })
    await speichern()
    const neueId = h.speichern.mock.calls[0][0].id
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Neu laden' }))
    expect(h.replace).toHaveBeenCalledWith(`/mieter/${neueId}`)
    expect(h.refresh).not.toHaveBeenCalled()
    expect(screen.getByTestId('sonde')).not.toHaveTextContent('ungespeichert')
  })

  it('replaces the form when a newer stored state arrives from the server', () => {
    const { rerender } = aufbauen()
    rerender(
      <RahmenKontext abmelden={async () => {}}>
        <MieterDetail mieter={mieter({ version: 5, vorname: 'Tomas' })} />
      </RahmenKontext>,
    )
    expect(feld('Vorname').value).toBe('Tomas')
  })

  it('shows "Diese Seite gibt es nicht." when the tenant was deleted meanwhile (EC-1)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'nicht_gefunden' })
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    await speichern()
    expect(screen.getByText('Diese Seite gibt es nicht.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zu den Wohnungen' })).toBeInTheDocument()
  })

  it('asks before "Aktualisieren" discards unsaved changes', () => {
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    fireEvent.click(knopf('Aktualisieren'))
    expect(dialog()).toHaveTextContent('Deine Eingaben auf dieser Seite gehen sonst verloren.')
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Verwerfen' }))
    expect(h.refresh).toHaveBeenCalled()
  })

  it('sends a signed-out user to the sign-in page', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'nicht_angemeldet' })
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    await speichern()
    expect(h.push).toHaveBeenCalledWith(`/anmelden?weiter=${encodeURIComponent(`/mieter/${ID}`)}`)
  })
})

describe('MieterDetail – deleting (AC-17)', () => {
  it('deletes after the question with the stored name and goes to the list', async () => {
    aufbauen()
    fireEvent.change(feld('Vorname'), { target: { value: 'Nicht gespeichert' } })
    fireEvent.click(knopf('Löschen'))
    expect(dialog()).toHaveTextContent('Mieter Müller, Thomas endgültig löschen?')
    await act(async () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(status()).toHaveTextContent('Mieter gelöscht.')
    expect(h.push).toHaveBeenCalledWith('/mieter')
  })

  it('changes nothing when the question is cancelled', () => {
    aufbauen()
    fireEvent.click(knopf('Löschen'))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Abbrechen' }))
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('shows a message when deleting fails', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'dienst_nicht_erreichbar' })
    aufbauen()
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Löschen' })))
    expect(dialog()).toHaveTextContent('Löschen hat nicht geklappt. Bitte versuche es erneut.')
  })
})

describe('MieterDetail – lease contracts (PROJ-6)', () => {
  const inhalt = <p>Inhalt der Verträge</p>
  const tab = (name: string) => screen.getByRole('tab', { name })
  // Radix tabs react to mousedown (left button), not to click.
  const tabOeffnen = (name: string) => fireEvent.mouseDown(tab(name), { button: 0 })

  it('shows the tabs "Kontaktdaten" · "Verträge" with the form first and the content handed in (AC-31)', () => {
    aufbauen(mieter(), inhalt)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Kontaktdaten', 'Verträge'])
    expect(tab('Kontaktdaten')).toHaveAttribute('aria-selected', 'true')
    expect(feld('Vorname').value).toBe('Thomas')
    expect(screen.queryByText('Inhalt der Verträge')).not.toBeInTheDocument()
    tabOeffnen('Verträge')
    expect(tab('Verträge')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Inhalt der Verträge')).toBeInTheDocument()
    // The panel is not part of the tenant form; still exactly one form (AC-25).
    const formulare = [...document.querySelectorAll('form')]
    expect(formulare).toHaveLength(1)
    expect(formulare[0]).not.toContainElement(screen.getByText('Inhalt der Verträge'))
  })

  it('has no tabs without content, e.g. for a new tenant (AC-31)', () => {
    aufbauen(null)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(feld('Nachname')).toBeInTheDocument()
  })

  it('keeps unsaved inputs mounted while "Verträge" is open (AC-18)', () => {
    aufbauen(mieter(), inhalt)
    const vorname = feld('Vorname')
    fireEvent.change(vorname, { target: { value: 'Tom' } })
    tabOeffnen('Verträge')
    expect(vorname).toBeInTheDocument() // the form stays mounted, only hidden
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert')
    tabOeffnen('Kontaktdaten')
    expect(feld('Vorname')).toBe(vorname)
    expect(feld('Vorname').value).toBe('Tom')
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert')
  })

  it('goes back to "Kontaktdaten" for a field error when saving from "Verträge"', async () => {
    aufbauen(mieter(), inhalt)
    fireEvent.change(feld('Nachname'), { target: { value: '' } })
    tabOeffnen('Verträge')
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    expect(tab('Kontaktdaten')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText(MELDUNG.nachnameFehlt)).toBeInTheDocument()
  })

  it('refuses to delete a tenant with a contract and leaves the detail unchanged (AC-32)', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'hat_vertraege' })
    aufbauen(mieter(), inhalt)
    fireEvent.change(feld('Vorname'), { target: { value: 'Tom' } })
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(within(dialog()).getByText('Der Mieter ist einem Mietvertrag zugeordnet und kann nicht gelöscht werden.')).toBeInTheDocument()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'OK' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(h.push).not.toHaveBeenCalled()
    expect(status()).not.toHaveTextContent('Mieter gelöscht.')
    expect(screen.getByRole('heading', { name: 'Müller, Thomas' })).toBeInTheDocument()
    expect(feld('Vorname').value).toBe('Tom')
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert | Müller, Thomas')
  })
})
