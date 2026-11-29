import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext } from '@/components/rahmen/rahmen-kontext'
import { Statusleiste } from '@/components/rahmen/statusleiste'
import type { Mietvertrag } from '../mietvertrag.rules'

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})

const h = vi.hoisted(() => ({ speichern: vi.fn(), loeschen: vi.fn() }))

vi.mock('next/navigation', () => ({
  usePathname: () => '/mietvertraege/x',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('../mietanpassung.actions', () => ({ mietanpassungSpeichern: h.speichern, mietanpassungLoeschen: h.loeschen }))

import { RegisterAnpassungen } from './register-anpassungen'

const VERTRAG = '11111111-1111-4111-8111-111111111111'
const KALT = '33333333-3333-4333-8333-333333333333'
const A1 = '77777777-7777-4777-8777-777777777777'
const A2 = '88888888-8888-4888-8888-888888888888'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const HEUTE = '2026-11-29'

function vertrag(teil: Partial<Mietvertrag> = {}): Mietvertrag {
  return {
    id: VERTRAG,
    version: 3,
    wohnungId: 'w',
    mieterIds: ['m'],
    mietbeginn: '2024-01-01',
    mietende: null,
    vermietetAb: null,
    vermietetBis: null,
    vertragsart: 'staffel',
    indexMonat: null,
    indexStandZehntel: null,
    kautionCent: null,
    kautionsart: null,
    kautionErhaltenAm: null,
    kautionskonto: null,
    kautionZurueckAm: null,
    kautionZurueckCent: null,
    notiz: null,
    bestandteile: [{ id: KALT, art: 'kaltmiete', bezeichnung: null, monatCent: 65000, pauschale: false, position: 0 }],
    hinzugefuegt: [],
    anpassungen: [
      { id: A1, version: 1, gueltigAb: '2025-01-01', grund: 'Staffelstufe 2', indexStandZehntel: null, aenderungen: [{ bestandteilId: KALT, neuCent: 68000 }] },
      { id: A2, version: 1, gueltigAb: '2027-01-01', grund: 'Staffelstufe 3', indexStandZehntel: null, aenderungen: [{ bestandteilId: KALT, neuCent: 70000 }] },
    ],
    ...teil,
  }
}

const cb = { onNeuLaden: vi.fn(), onNichtGefunden: vi.fn(), onNichtAngemeldet: vi.fn() }

function aufbauen(v: Mietvertrag = vertrag(), ungespeichert = false) {
  return render(
    <RahmenKontext abmelden={async () => {}}>
      <RegisterAnpassungen vertrag={v} heute={HEUTE} ungespeichert={ungespeichert} {...cb} />
      <Statusleiste nutzer="test@example.com" />
    </RahmenKontext>
  )
}

const tabelle = () => screen.getByRole('table', { name: 'Mietverlauf' })
const zeilen = () => within(tabelle()).getAllByRole('row').slice(1)
const knopf = (name: string) => screen.getByRole('button', { name })
const status = () => document.querySelector('footer [role=status]') as HTMLElement
const karten = () => within(screen.getByRole('list', { name: 'Mietverlauf' })).getAllByRole('listitem')

beforeEach(() => {
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 1 })
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
  Object.values(cb).forEach((f) => f.mockReset())
})

describe('RegisterAnpassungen – history', () => {
  it('shows the empty hint, the start row and "Neue Anpassung…" without adjustments (AC-2)', () => {
    aufbauen(vertrag({ anpassungen: [] }))
    expect(screen.getByText('Noch keine Mietanpassungen erfasst')).toBeInTheDocument()
    expect(zeilen()).toHaveLength(1)
    expect(zeilen()[0]).toHaveTextContent('01.01.2024 (gilt heute)Miete bei Vermietungsbeginn650,00 €')
    expect(knopf('Neue Anpassung…')).toBeEnabled()
  })

  it('lists newest first with the columns and the start row last (AC-3)', () => {
    aufbauen()
    const kopf = within(tabelle()).getAllByRole('columnheader').map((c) => c.textContent)
    expect(kopf).toEqual(['Gültig ab', 'Grund', 'Änderungen', 'Gesamtmiete/Monat danach', 'Status'])
    expect(zeilen().map((z) => within(z).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['01.01.2027', 'Staffelstufe 3', 'Kaltmiete 680,00 → 700,00 €', '700,00 €', 'geplant'],
      ['01.01.2025 (gilt heute)', 'Staffelstufe 2', 'Kaltmiete 650,00 → 680,00 €', '680,00 €', 'wirksam'],
      ['01.01.2024', 'Miete bei Vermietungsbeginn', '650,00 €', ''],
    ])
  })

  it('highlights today\'s row and sets planned rows in italics (AC-4)', () => {
    aufbauen()
    expect(zeilen()[0]).toHaveClass('italic')
    expect(zeilen()[0]).not.toHaveClass('font-bold')
    expect(zeilen()[1]).toHaveClass('font-bold')
    expect(zeilen()[2]).not.toHaveClass('font-bold')
  })

  it('shows cards on the phone; tapping opens the adjustment (AC-5, AC-11)', () => {
    aufbauen()
    expect(karten()).toHaveLength(3)
    expect(karten()[0]).toHaveTextContent('ab 01.01.2027 · geplant700,00 €/MonatKaltmiete 680,00 → 700,00 €')
    expect(karten()[2]).toHaveTextContent('Miete bei Vermietungsbeginn · 01.01.2024650,00 €/Monat')
    fireEvent.click(within(karten()[1]).getByRole('button'))
    expect(screen.getByRole('dialog')).toHaveTextContent('Mietanpassung bearbeiten')
  })
})

describe('RegisterAnpassungen – actions', () => {
  it('needs a marked row for "Bearbeiten…" and "Löschen"; double click and Enter open it (AC-11)', () => {
    aufbauen()
    expect(knopf('Bearbeiten…')).toBeDisabled()
    expect(knopf('Löschen')).toBeDisabled()
    fireEvent.click(zeilen()[1])
    expect(zeilen()[1]).toHaveAttribute('aria-selected', 'true')
    expect(knopf('Bearbeiten…')).toBeEnabled()
    fireEvent.doubleClick(zeilen()[1])
    expect((document.getElementById('anpassung-grund') as HTMLTextAreaElement).value).toBe('Staffelstufe 2')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.keyDown(zeilen()[0], { key: 'Enter' })
    expect((document.getElementById('anpassung-grund') as HTMLTextAreaElement).value).toBe('Staffelstufe 3')
  })

  it('opens a new adjustment with an ID from the browser, then confirms and reloads (AC-10)', async () => {
    aufbauen()
    fireEvent.click(knopf('Neue Anpassung…'))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(document.getElementById('anpassung-gueltigAb')!, { target: { value: '2026-06-01' } })
    fireEvent.change(document.getElementById('anpassung-grund')!, { target: { value: 'Erhöhung' } })
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Kaltmiete neu' }), { target: { value: '690' } })
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'OK' })))
    expect(h.speichern.mock.calls[0][0]).toMatchObject({ neu: true, vertragId: VERTRAG, version: 0 })
    expect(h.speichern.mock.calls[0][0].id).toMatch(UUID)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(status()).toHaveTextContent('Mietanpassung gespeichert.')
    expect(cb.onNeuLaden).toHaveBeenCalled()
  })

  it('locks all three buttons while the lease form is unsaved (AC-12)', () => {
    aufbauen(vertrag(), true)
    expect(knopf('Neue Anpassung…')).toBeDisabled()
    expect(knopf('Bearbeiten…')).toBeDisabled()
    expect(knopf('Löschen')).toBeDisabled()
    expect(screen.getByText('Bitte zuerst den Vertrag speichern.')).toBeInTheDocument()
    fireEvent.doubleClick(zeilen()[1])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('asks before deleting and deletes on confirmation (AC-23)', async () => {
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    const frage = screen.getByRole('alertdialog')
    expect(frage).toHaveTextContent('Mietanpassung ab 01.01.2025 endgültig löschen? Ab diesem Datum gilt dann wieder die vorherige Miete.')
    await act(async () => fireEvent.click(within(frage).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith(A1)
    expect(status()).toHaveTextContent('Mietanpassung gelöscht.')
    expect(cb.onNeuLaden).toHaveBeenCalled()
  })

  it('changes nothing on "Abbrechen" (AC-23)', () => {
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('names the later adjustment when deleting is refused (EC-4)', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: '2027-01-01' })
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Spätere Anpassungen ändern diesen Bestandteil (ab 01.01.2027). Bitte diese zuerst ändern oder löschen.'
    )
    expect(cb.onNeuLaden).not.toHaveBeenCalled()
  })

  it('says so when deleting fails (EC-6)', async () => {
    h.loeschen.mockRejectedValue(new Error('offline'))
    aufbauen()
    fireEvent.click(zeilen()[1])
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Löschen hat nicht geklappt. Bitte versuche es erneut.')
  })

  it('reopens the stored state after "Neu laden" on a conflict (AC-30)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'konflikt' })
    const { rerender } = aufbauen()
    fireEvent.doubleClick(zeilen()[1])
    fireEvent.change(document.getElementById('anpassung-grund')!, { target: { value: 'Meine Eingabe' } })
    await act(async () => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'OK' })))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Neu laden' }))
    expect(cb.onNeuLaden).toHaveBeenCalled()
    // The server sends the newer version: the dialog shows it.
    const neuer = vertrag()
    neuer.anpassungen![0] = { ...neuer.anpassungen![0], version: 2, grund: 'Von woanders' }
    rerender(
      <RahmenKontext abmelden={async () => {}}>
        <RegisterAnpassungen vertrag={neuer} heute={HEUTE} ungespeichert={false} {...cb} />
      </RahmenKontext>
    )
    expect((document.getElementById('anpassung-grund') as HTMLTextAreaElement).value).toBe('Von woanders')
    // Deleted elsewhere → the dialog closes.
    rerender(
      <RahmenKontext abmelden={async () => {}}>
        <RegisterAnpassungen vertrag={vertrag({ anpassungen: [neuer.anpassungen![1]] })} heute={HEUTE} ungespeichert={false} {...cb} />
      </RahmenKontext>
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
