import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext, useRahmenZustand } from '@/components/rahmen/rahmen-kontext'
import { Statusleiste } from '@/components/rahmen/statusleiste'
import { Werkzeugleiste } from '@/components/rahmen/werkzeugleiste'
import type { Auswahl, Mietvertrag } from '../mietvertrag.rules'
import { MELDUNG } from '../mietvertrag.schema'

// jsdom lacks what Radix (select, radio, popover) and cmdk measure with.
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

const h = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  speichern: vi.fn(),
  loeschen: vi.fn(),
  anpSpeichern: vi.fn(),
  anpLoeschen: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/mietvertraege/x',
  useRouter: () => ({ push: h.push, replace: h.replace, refresh: h.refresh }),
}))
vi.mock('../mietvertrag.actions', () => ({ mietvertragSpeichern: h.speichern, mietvertragLoeschen: h.loeschen }))
vi.mock('../mietanpassung.actions', () => ({ mietanpassungSpeichern: h.anpSpeichern, mietanpassungLoeschen: h.anpLoeschen }))

import { MELDUNG_SPEICHERN, MELDUNG_ZUERST_ANLEGEN, MietvertragDetail } from './mietvertrag-detail'

const ID = '11111111-1111-4111-8111-111111111111'
const W = '22222222-2222-4222-8222-222222222222'
const W2 = '55555555-5555-4555-8555-555555555555'
const M1 = '33333333-3333-4333-8333-333333333333'
const M2 = '44444444-4444-4444-8444-444444444444'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const HEUTE = '2026-11-27'

const AUSWAHL: Auswahl = {
  wohnungen: [
    { id: W, bezeichnung: 'WE 03', uebergang: '2020-01-01', verkauf: null },
    { id: W2, bezeichnung: 'WE 10', uebergang: '2025-01-01', verkauf: null },
  ],
  mieter: [
    { id: M1, vorname: 'Thomas', nachname: 'Müller' },
    { id: M2, vorname: 'Anna', nachname: 'Müller' },
  ],
}

function vertrag(teil: Partial<Mietvertrag> = {}): Mietvertrag {
  return {
    id: ID,
    version: 3,
    wohnungId: W,
    mieterIds: [M1, M2],
    mietbeginn: '2024-01-01',
    mietende: null,
    vermietetAb: null,
    vermietetBis: null,
    vertragsart: 'standard',
    indexMonat: null,
    indexStandZehntel: null,
    kautionCent: null,
    kautionsart: null,
    kautionErhaltenAm: null,
    kautionskonto: null,
    kautionZurueckAm: null,
    kautionZurueckCent: null,
    notiz: null,
    bestandteile: [{ id: crypto.randomUUID(), art: 'kaltmiete', bezeichnung: null, monatCent: 80000, pauschale: false, position: 0 }],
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

function baum(v: Mietvertrag | null, auswahl: Auswahl, wohnungVorbelegt?: string) {
  return (
    <RahmenKontext abmelden={async () => {}}>
      <Werkzeugleiste />
      <MietvertragDetail vertrag={v} auswahl={auswahl} stichtag={HEUTE} wohnungVorbelegt={wohnungVorbelegt} />
      <Statusleiste nutzer="test@example.com" />
      <Sonde />
    </RahmenKontext>
  )
}

function aufbauen(v: Mietvertrag | null = vertrag(), auswahl: Auswahl = AUSWAHL, wohnungVorbelegt?: string) {
  return render(baum(v, auswahl, wohnungVorbelegt))
}

const knopf = (name: string) => within(screen.getByRole('toolbar', { name: 'Werkzeugleiste' })).getByRole('button', { name })
const feld = (id: string) => document.getElementById(`mietvertrag-${id}`) as HTMLInputElement
const status = () => document.querySelector('footer [role=status]') as HTMLElement
const dialog = () => screen.getByRole('alertdialog')
const sonde = () => screen.getByTestId('sonde').textContent
const reiter = (name: RegExp) => screen.getByRole('tab', { name, hidden: true })

function tippen(id: string, wert: string) {
  fireEvent.change(feld(id), { target: { value: wert } })
}

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Speichern' })))
}

beforeEach(() => {
  h.push.mockReset()
  h.replace.mockReset()
  h.refresh.mockReset()
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 4 })
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
  h.anpSpeichern.mockReset().mockResolvedValue({ ok: true, version: 1 })
  h.anpLoeschen.mockReset().mockResolvedValue({ ok: true })
})

describe('MietvertragDetail – stored lease', () => {
  it('shows "<Wohnung> – <Mieter>" with the status and the tabs Allgemein · Miete · Anpassungen · Kaution (AC-9, PROJ-7 AC-1)', () => {
    aufbauen()
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('WE 03 – Müller, Thomas; Müller, Anna(aktiv)')
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Allgemein', 'Miete', 'Anpassungen', 'Kaution'])
    expect(sonde()).toBe('gespeichert | WE 03 – Müller, Thomas; Müller, Anna')
  })

  it('shows the status from the date alone (AC-16, EC-12)', () => {
    aufbauen(vertrag({ mietende: '2026-11-26' }))
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('(beendet)')
  })

  it('never lets the form fall back to a GET with the inputs in the address (AC-40)', () => {
    aufbauen()
    const form = document.querySelector('form') as HTMLFormElement
    expect(form.getAttribute('method')).toBe('post')
  })

  it('saves all tabs together with id and version and confirms it (AC-17)', async () => {
    aufbauen()
    tippen('notiz', 'Schlüssel 2x')
    tippen('kautionskonto', 'Sparkasse 4711')
    expect(sonde()).toContain('ungespeichert')
    await speichern()
    expect(h.speichern).toHaveBeenCalledTimes(1)
    const auftrag = h.speichern.mock.calls[0][0]
    expect(auftrag).toMatchObject({ neu: false, id: ID, version: 3 })
    expect(auftrag.werte).toMatchObject({ notiz: 'Schlüssel 2x', kautionskonto: 'Sparkasse 4711', mieterIds: [M1, M2] })
    expect(status().textContent).toBe('Mietvertrag gespeichert.')
    expect(sonde()).toContain('gespeichert')
    tippen('notiz', 'noch mal')
    await speichern()
    expect(h.speichern.mock.calls[1][0].version).toBe(4)
  })

  it('discards changes with "Abbrechen" (AC-17)', () => {
    aufbauen()
    tippen('notiz', 'weg damit')
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(feld('notiz').value).toBe('')
    expect(sonde()).toContain('gespeichert')
  })

  it('saves nothing with an invalid field, marks its tab with "!" and focuses it (AC-8)', async () => {
    aufbauen()
    tippen('kaltmiete-betrag', '')
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    expect(reiter(/Miete/).getAttribute('aria-selected')).toBe('true')
    expect(reiter(/Miete/).textContent).toContain('!')
    expect(screen.getByText(MELDUNG.kaltmieteFehlt)).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(feld('kaltmiete-betrag')))
  })

  it('shows field errors from the server under the field', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'eingabe', feldFehler: { kautionskonto: MELDUNG.kautionskontoZuLang } })
    aufbauen()
    tippen('notiz', 'x')
    await speichern()
    expect(reiter(/Kaution/).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText(MELDUNG.kautionskontoZuLang)).toBeTruthy()
  })

  it('shows the overlap message and stays on "Allgemein" with the inputs (AC-24)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'ueberschneidung', mieter: 'Kaiser', beginn: '2023-05-01' })
    aufbauen()
    fireEvent.click(reiter(/Kaution/))
    tippen('kautionskonto', 'bleibt')
    await speichern()
    expect(within(dialog()).getByText('Überschneidet sich mit dem Vertrag Kaiser ab 01.05.2023. Bitte dort zuerst das Mietende eintragen.')).toBeTruthy()
    expect(reiter(/Allgemein/).getAttribute('aria-selected')).toBe('true')
    expect(feld('kautionskonto').value).toBe('bleibt')
    expect(sonde()).toContain('ungespeichert')
  })

  it('marks an apartment or a tenant that is gone (EC-5)', async () => {
    h.speichern.mockResolvedValueOnce({ ok: false, code: 'wohnung_fehlt' })
    h.speichern.mockResolvedValueOnce({ ok: false, code: 'mieter_fehlt', mieterIds: [M2] })
    aufbauen()
    tippen('notiz', 'x')
    await speichern()
    expect(screen.getByText(MELDUNG.wohnungWeg)).toBeTruthy()
    await speichern()
    const zeilen = within(screen.getByRole('list', { name: 'Gewählte Mieter' })).getAllByRole('listitem')
    expect(within(zeilen[1]).getByText(MELDUNG.mieterWeg)).toBeTruthy()
    expect(within(zeilen[0]).queryByText(MELDUNG.mieterWeg)).toBeNull()
  })

  it('overwrites nothing on a conflict; "Neu laden" loads the stored state (AC-33)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'konflikt' })
    aufbauen()
    tippen('notiz', 'meins')
    await speichern()
    expect(within(dialog()).getByText('Dieser Mietvertrag wurde inzwischen an anderer Stelle geändert.')).toBeTruthy()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Abbrechen' }))
    expect(feld('notiz').value).toBe('meins')
    await speichern()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Neu laden' }))
    expect(h.refresh).toHaveBeenCalled()
  })

  it('replaces the form when a newer stored state arrives from the server', () => {
    const { rerender } = aufbauen()
    tippen('kautionskonto', 'nur im Formular') // the same mounted form, not a new one
    rerender(baum(vertrag({ version: 4, notiz: 'vom Server' }), AUSWAHL))
    expect(feld('notiz').value).toBe('vom Server')
    expect(feld('kautionskonto').value).toBe('')
    rerender(baum(vertrag({ version: 4, notiz: 'gleiche Version' }), AUSWAHL))
    expect(feld('notiz').value).toBe('vom Server')
  })

  it('shows "Diese Seite gibt es nicht." when the lease was deleted meanwhile (EC-1)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'nicht_gefunden' })
    aufbauen()
    tippen('notiz', 'x')
    await speichern()
    expect(screen.getByText('Diese Seite gibt es nicht.')).toBeTruthy()
  })

  it('keeps inputs and "unsaved" when the connection is lost (EC-3)', async () => {
    h.speichern.mockRejectedValue(new Error('offline'))
    aufbauen()
    tippen('notiz', 'bleibt')
    await speichern()
    expect(within(dialog()).getByText(MELDUNG_SPEICHERN)).toBeTruthy()
    expect(feld('notiz').value).toBe('bleibt')
    expect(sonde()).toContain('ungespeichert')
  })

  it('sends exactly one request on a double click (EC-2)', async () => {
    let fertig: (wert: unknown) => void = () => {}
    h.speichern.mockReturnValue(new Promise((r) => (fertig = r)))
    aufbauen()
    tippen('notiz', 'x')
    await speichern()
    await speichern()
    expect(h.speichern).toHaveBeenCalledTimes(1)
    await act(async () => fertig({ ok: true, version: 4 }))
  })

  it('sends a signed-out user to the sign-in page', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'nicht_angemeldet' })
    aufbauen()
    tippen('notiz', 'x')
    await speichern()
    expect(h.push).toHaveBeenCalledWith(`/anmelden?weiter=${encodeURIComponent(`/mietvertraege/${ID}`)}`)
  })

  it('shows the hint when the rental lies outside the ownership period - saving stays possible (AC-25)', async () => {
    aufbauen(vertrag({ mietbeginn: '2019-06-01' }))
    expect(screen.getByText('Der Vermietungszeitraum liegt teilweise außerhalb der Eigentumszeit der Wohnung.')).toBeTruthy()
    tippen('mietbeginn', '2020-01-01')
    expect(screen.queryByText('Der Vermietungszeitraum liegt teilweise außerhalb der Eigentumszeit der Wohnung.')).toBeNull()
  })

  it('"Bearbeiten" jumps to the apartment on "Allgemein" (AC-34)', async () => {
    aufbauen()
    fireEvent.click(reiter(/Kaution/))
    fireEvent.click(knopf('Bearbeiten'))
    expect(reiter(/Allgemein/).getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(feld('wohnungId')))
  })

  it('asks before "Aktualisieren" discards unsaved changes', () => {
    aufbauen()
    tippen('notiz', 'x')
    fireEvent.click(knopf('Aktualisieren'))
    expect(within(dialog()).getByText('Deine Eingaben auf dieser Seite gehen sonst verloren.')).toBeTruthy()
    expect(h.refresh).not.toHaveBeenCalled()
  })
})

describe('MietvertragDetail – delete (AC-26)', () => {
  const FRAGE =
    'Mietvertrag WE 03 – Müller, Thomas; Müller, Anna endgültig löschen? Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten.'

  it('asks with the stored header, deletes and goes to the list', async () => {
    aufbauen()
    fireEvent.click(knopf('Löschen'))
    expect(within(dialog()).getByText(FRAGE)).toBeTruthy()
    await act(async () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(h.push).toHaveBeenCalledWith('/mietvertraege')
    expect(status().textContent).toBe('Mietvertrag gelöscht.')
  })

  it('advises to keep an ended lease', () => {
    aufbauen(vertrag({ mietende: '2025-12-31' }))
    fireEvent.click(knopf('Löschen'))
    expect(within(dialog()).getByText(`${FRAGE} Beendete Verträge besser behalten – sie belegen die Mieteinnahmen.`)).toBeTruthy()
  })

  it('changes nothing when the question is cancelled, and reports a failed delete', async () => {
    aufbauen()
    fireEvent.click(knopf('Löschen'))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Abbrechen' }))
    expect(h.loeschen).not.toHaveBeenCalled()
    h.loeschen.mockResolvedValue({ ok: false, code: 'dienst_nicht_erreichbar' })
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(dialog()).getByRole('button', { name: 'Löschen' })))
    expect(within(dialog()).getByText('Löschen hat nicht geklappt. Bitte versuche es erneut.')).toBeTruthy()
    expect(h.push).not.toHaveBeenCalled()
  })
})

describe('MietvertragDetail – new lease', () => {
  async function mieterHinzufuegen(name: string) {
    fireEvent.click(screen.getByText('Mieter hinzufügen…'))
    fireEvent.click(await screen.findByRole('option', { name }))
  }

  it('asks to create an apartment and a tenant first (EC-7)', () => {
    aufbauen(null, { wohnungen: AUSWAHL.wohnungen, mieter: [] })
    expect(screen.getByText(MELDUNG_ZUERST_ANLEGEN)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Zu den Wohnungen' }).getAttribute('href')).toBe('/wohnungen')
    expect(screen.getByRole('link', { name: 'Zu den Mietern' }).getAttribute('href')).toBe('/mieter')
    expect(document.querySelector('form')).toBeNull()
  })

  it('starts on "Allgemein" with the focus on the apartment and the given apartment preselected (AC-7, AC-28)', async () => {
    aufbauen(null, AUSWAHL, W2)
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Neuer Mietvertrag')
    expect(reiter(/Allgemein/).getAttribute('aria-selected')).toBe('true')
    expect(feld('wohnungId').textContent).toContain('WE 10')
    await waitFor(() => expect(document.activeElement).toBe(feld('wohnungId')))
    expect((knopf('Löschen') as HTMLButtonElement).disabled).toBe(true)
  })

  it('saves with an id chosen in the browser and opens the new detail without a history entry (AC-7, EC-2)', async () => {
    aufbauen(null, AUSWAHL, W)
    await mieterHinzufuegen('Müller, Anna')
    tippen('mietbeginn', '2026-12-01')
    tippen('kaltmiete-betrag', '750,00')
    await speichern()
    const auftrag = h.speichern.mock.calls[0][0]
    expect(auftrag.neu).toBe(true)
    expect(auftrag.id).toMatch(UUID)
    expect(auftrag.version).toBe(0)
    expect(auftrag.werte).toMatchObject({ wohnungId: W, mieterIds: [M2], mietbeginn: '2026-12-01' })
    expect(h.replace).toHaveBeenCalledWith(`/mietvertraege/${auftrag.id}`)
    expect(status().textContent).toBe('Mietvertrag gespeichert.')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('WE 03 – Müller, Anna(künftig)')
  })

  it('opens the stored lease after a conflict on "new" (lesson from PROJ-3 BUG-11)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'konflikt' })
    aufbauen(null, AUSWAHL, W)
    await mieterHinzufuegen('Müller, Thomas')
    tippen('mietbeginn', '2026-12-01')
    tippen('kaltmiete-betrag', '750')
    await speichern()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Neu laden' }))
    const id = h.speichern.mock.calls[0][0].id
    expect(h.replace).toHaveBeenCalledWith(`/mietvertraege/${id}`)
    expect(h.refresh).not.toHaveBeenCalled()
  })

  it('names every missing required field and saves nothing (AC-8)', async () => {
    aufbauen(null)
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    for (const meldung of [MELDUNG.wohnungFehlt, MELDUNG.mieterFehlt, MELDUNG.mietbeginnFehlt]) {
      expect(screen.getByText(meldung)).toBeTruthy()
    }
    expect(reiter(/Allgemein/).textContent).toContain('!')
    expect(reiter(/Miete/).textContent).toContain('!')
  })
})

describe('MietvertragDetail – rent adjustments (PROJ-7)', () => {
  const KALT = '66666666-6666-4666-8666-666666666666'
  const BK = '77777777-7777-4777-8777-777777777777'
  const GARTEN = '88888888-8888-4888-8888-888888888888'
  const A1 = '99999999-9999-4999-8999-999999999999'

  function mitAnpassung(teil: Partial<Mietvertrag> = {}) {
    return vertrag({
      bestandteile: [
        { id: KALT, art: 'kaltmiete', bezeichnung: null, monatCent: 65000, pauschale: false, position: 0 },
        { id: BK, art: 'betriebskosten', bezeichnung: null, monatCent: 12000, pauschale: false, position: 1 },
        { id: GARTEN, art: 'zuschlag', bezeichnung: 'Garten', monatCent: 2000, pauschale: false, position: 2 },
      ],
      hinzugefuegt: [],
      anpassungen: [
        { id: A1, version: 1, gueltigAb: '2025-01-01', grund: 'Staffelstufe 2', indexStandZehntel: null, aenderungen: [{ bestandteilId: KALT, neuCent: 68000 }] },
      ],
      ...teil,
    })
  }

  it('greys out "Anpassungen" for a new lease and asks to save first (AC-1)', () => {
    aufbauen(null, AUSWAHL, W)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Allgemein', 'Miete', 'Anpassungen', 'Kaution'])
    expect(reiter(/Anpassungen/)).toHaveClass('text-muted-foreground')
    fireEvent.mouseDown(reiter(/Anpassungen/))
    expect(screen.getByRole('tabpanel', { name: 'Anpassungen' })).toHaveTextContent('Bitte zuerst den Vertrag speichern.')
    expect(screen.queryByRole('button', { name: 'Neue Anpassung…' })).toBeNull()
  })

  it('shows the history in the tab and locks it while the form is unsaved (AC-1, AC-12)', () => {
    aufbauen(mitAnpassung())
    expect(reiter(/Anpassungen/)).not.toHaveClass('text-muted-foreground')
    fireEvent.mouseDown(reiter(/Anpassungen/))
    expect(screen.getByRole('table', { name: 'Mietverlauf' })).toHaveTextContent('Staffelstufe 2')
    expect(screen.getByRole('button', { name: 'Neue Anpassung…' })).toBeEnabled()
    tippen('notiz', 'ungespeichert')
    expect(screen.getByRole('button', { name: 'Neue Anpassung…' })).toBeDisabled()
    expect(screen.getByText('Bitte zuerst den Vertrag speichern.')).toBeInTheDocument()
  })

  it('shows the current rent on the tab "Miete" (AC-27)', () => {
    aufbauen(mitAnpassung())
    expect(screen.getByRole('group', { name: 'Aktuelle Miete (ab 01.01.2025)', hidden: true })).toBeInTheDocument()
  })

  it('saves an adjustment without submitting the lease form', async () => {
    h.anpSpeichern.mockResolvedValue({ ok: true, version: 1 })
    aufbauen(mitAnpassung())
    fireEvent.mouseDown(reiter(/Anpassungen/))
    fireEvent.click(screen.getByRole('button', { name: 'Neue Anpassung…' }))
    const fenster = screen.getByRole('dialog')
    fireEvent.change(document.getElementById('anpassung-gueltigAb')!, { target: { value: '2026-06-01' } })
    fireEvent.change(document.getElementById('anpassung-grund')!, { target: { value: 'Erhöhung' } })
    fireEvent.change(within(fenster).getByRole('textbox', { name: 'Kaltmiete neu' }), { target: { value: '700' } })
    await act(async () => fireEvent.click(within(fenster).getByRole('button', { name: 'OK' })))
    expect(h.anpSpeichern).toHaveBeenCalledTimes(1)
    expect(h.speichern).not.toHaveBeenCalled()
    expect(status().textContent).toBe('Mietanpassung gespeichert.')
    expect(h.refresh).toHaveBeenCalled()
  })

  it('reloads the server state after saving the lease, so the adjustments see it', async () => {
    aufbauen(mitAnpassung())
    tippen('notiz', 'x')
    await speichern()
    expect(h.refresh).toHaveBeenCalled()
  })

  it('refuses a rental period that leaves adjustments outside, inputs stay (AC-25)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'anpassung_ausserhalb', gueltigAb: '2025-01-01' })
    aufbauen(mitAnpassung())
    fireEvent.mouseDown(reiter(/Kaution/))
    tippen('mietende', '2024-12-31')
    await speichern()
    expect(within(dialog()).getByText(
      'Es gibt Mietanpassungen außerhalb des Vermietungszeitraums (ab 01.01.2025). Bitte diese zuerst ändern oder löschen.'
    )).toBeTruthy()
    expect(reiter(/Allgemein/).getAttribute('aria-selected')).toBe('true')
    expect(feld('mietende').value).toBe('2024-12-31')
    expect(sonde()).toContain('ungespeichert')
  })

  it('puts the AC-26 message at the rent item, or at the surcharge list for a removed surcharge (AC-26)', async () => {
    const TEXT = 'Wird in Mietanpassungen verwendet (ab 01.01.2025). Bitte diese zuerst ändern oder löschen.'
    h.speichern.mockResolvedValueOnce({ ok: false, code: 'bestandteil_in_anpassung', bestandteilId: BK, gueltigAb: '2025-01-01' })
    aufbauen(mitAnpassung())
    tippen('betriebskosten-betrag', '')
    await speichern()
    expect(reiter(/Miete/).getAttribute('aria-selected')).toBe('true')
    expect(feld('betriebskosten-betrag')).toHaveAccessibleDescription(TEXT)
    expect(sonde()).toContain('ungespeichert')

    h.speichern.mockResolvedValueOnce({ ok: false, code: 'bestandteil_in_anpassung', bestandteilId: GARTEN, gueltigAb: '2025-01-01' })
    fireEvent.click(screen.getByRole('button', { name: 'Zuschlag 1 entfernen' }))
    await speichern()
    expect(screen.getByRole('alert')).toHaveTextContent(TEXT)
  })
})
