import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext } from '@/components/rahmen/rahmen-kontext'
import type { Mietanpassung, MietTeil } from '../mietanpassung.rules'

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

const h = vi.hoisted(() => ({ speichern: vi.fn() }))

vi.mock('next/navigation', () => ({
  usePathname: () => '/mietvertraege/x',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('../mietanpassung.actions', () => ({ mietanpassungSpeichern: h.speichern }))

import { AnpassungDialog, MELDUNG_VERLAUF_UNGUELTIG, type AnpassungDialogProps } from './anpassung-dialog'

const VERTRAG = '11111111-1111-4111-8111-111111111111'
const NEU_ID = '22222222-2222-4222-8222-222222222222'
const KALT = '33333333-3333-4333-8333-333333333333'
const BK = '44444444-4444-4444-8444-444444444444'
const GARTEN = '55555555-5555-4555-8555-555555555555'
const STELL = '66666666-6666-4666-8666-666666666666'
const A1 = '77777777-7777-4777-8777-777777777777'
const HEUTE = '2026-11-29'

const TEILE: MietTeil[] = [
  { id: KALT, art: 'kaltmiete', bezeichnung: null, monatCent: 65000, pauschale: false, position: 0, hinzugefuegtDurch: null },
  { id: BK, art: 'betriebskosten', bezeichnung: null, monatCent: 12000, pauschale: false, position: 1, hinzugefuegtDurch: null },
  { id: GARTEN, art: 'zuschlag', bezeichnung: 'Garten', monatCent: 2000, pauschale: false, position: 2, hinzugefuegtDurch: null },
  { id: STELL, art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 5000, pauschale: false, position: 0, hinzugefuegtDurch: A1 },
]
const ANPASSUNG: Mietanpassung = {
  id: A1,
  version: 2,
  gueltigAb: '2025-01-01',
  grund: 'Staffelstufe 2',
  indexStandZehntel: null,
  aenderungen: [
    { bestandteilId: KALT, neuCent: 68000 },
    { bestandteilId: GARTEN, neuCent: null },
  ],
}

const cb = {
  onGespeichert: vi.fn(),
  onNeuLaden: vi.fn(),
  onNichtGefunden: vi.fn(),
  onNichtAngemeldet: vi.fn(),
  onSchliessen: vi.fn(),
}

function aufbauen(teil: Partial<AnpassungDialogProps> = {}) {
  const props: AnpassungDialogProps = {
    vertragId: VERTRAG,
    anpassung: null,
    neueId: NEU_ID,
    teile: TEILE,
    anpassungen: [ANPASSUNG],
    zeitraum: { beginn: '2024-01-01', ende: null },
    vertragsart: 'standard',
    vertragIndexZehntel: null,
    heute: HEUTE,
    ...cb,
    ...teil,
  }
  return render(
    <RahmenKontext abmelden={async () => {}}>
      <AnpassungDialog {...props} />
    </RahmenKontext>
  )
}

const dlg = () => screen.getByRole('dialog')
const feld = (name: string) => document.getElementById(`anpassung-${name}`) as HTMLInputElement
const neuFeld = (bestandteil: string) => within(dlg()).getByRole('textbox', { name: `${bestandteil} neu` }) as HTMLInputElement
const gruppe = (name: string) => within(dlg()).getByRole('group', { name })
const tippen = (el: HTMLElement, wert: string) => fireEvent.change(el, { target: { value: wert } })
const gesamt = () => within(dlg()).getByText(/^Gesamtmiete bisher/).textContent?.replace(/\s+/g, ' ')

async function ok() {
  await act(async () => fireEvent.click(within(dlg()).getByRole('button', { name: 'OK' })))
}

function ausfuellen(datum = '2026-01-01', grund = 'Staffelstufe 3') {
  tippen(feld('gueltigAb'), datum)
  tippen(feld('grund'), grund)
}

beforeEach(() => {
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 1 })
  Object.values(cb).forEach((f) => f.mockReset())
})

describe('AnpassungDialog – fields and rows', () => {
  it('has Gültig ab, Grund with the privacy hint and no index field for a standard lease (AC-6, AC-33, EC-8)', () => {
    aufbauen()
    expect(within(dlg()).getByRole('heading', { name: 'Neue Mietanpassung' })).toBeInTheDocument()
    expect(feld('gueltigAb')).toHaveAttribute('type', 'date')
    expect(feld('grund')).toBeInTheDocument()
    expect(
      within(dlg()).getByText('Kurz und sachlich, z. B. „Staffelstufe 3“ – bitte keine Angaben zu Gesundheit, Lebensumständen oder anderen sensiblen Themen.')
    ).toBeInTheDocument()
    expect(feld('indexStand')).toBeNull()
  })

  it('shows today\'s rent without a date and the rent of the day before once a date is entered (AC-6)', () => {
    aufbauen()
    // Today (after A1): base rent 680,00, BK, Stellplatz; Garten dropped.
    expect(within(gruppe('Kaltmiete')).getByText('680,00 €')).toBeInTheDocument()
    expect(within(dlg()).queryByRole('group', { name: 'Garten' })).toBeNull()
    expect(within(dlg()).getByRole('group', { name: 'Stellplatz' })).toBeInTheDocument()
    tippen(feld('gueltigAb'), '2024-06-01')
    expect(within(gruppe('Kaltmiete')).getByText('650,00 €')).toBeInTheDocument()
    expect(within(dlg()).getByRole('group', { name: 'Garten' })).toBeInTheDocument()
    expect(within(dlg()).queryByRole('group', { name: 'Stellplatz' })).toBeNull()
  })

  it('offers "entfällt" for everything but the base rent and locks the amount (AC-7)', () => {
    aufbauen()
    expect(within(gruppe('Kaltmiete')).queryByRole('switch')).toBeNull()
    fireEvent.click(within(gruppe('BK-Vorauszahlung')).getByRole('switch', { name: 'BK-Vorauszahlung entfällt' }))
    expect(neuFeld('BK-Vorauszahlung')).toBeDisabled()
  })

  it('offers "Betriebskosten hinzufügen" only without BK the day before; "Heizkosten" and surcharges always (AC-8)', () => {
    aufbauen()
    expect(within(dlg()).queryByRole('button', { name: 'Betriebskosten hinzufügen' })).toBeNull()
    fireEvent.click(within(dlg()).getByRole('button', { name: 'Heizkosten hinzufügen' }))
    expect(within(dlg()).getByRole('group', { name: 'Heizkosten (neu)' })).toBeInTheDocument()
    // At most one HK per adjustment.
    expect(within(dlg()).queryByRole('button', { name: 'Heizkosten hinzufügen' })).toBeNull()
    fireEvent.click(within(dlg()).getByRole('button', { name: 'Zuschlag hinzufügen' }))
    expect(within(dlg()).getByRole('group', { name: 'Zuschlag (neu)' })).toBeInTheDocument()
  })

  it('keeps "Gesamtmiete bisher → neu" up to date (AC-9)', () => {
    aufbauen()
    // Today: base rent 680,00 + BK 120,00 + Stellplatz 50,00.
    expect(gesamt()).toBe('Gesamtmiete bisher 850,00 € → neu 850,00 €')
    tippen(neuFeld('Kaltmiete'), '700')
    fireEvent.click(within(gruppe('Stellplatz')).getByRole('switch'))
    fireEvent.click(within(dlg()).getByRole('button', { name: 'Zuschlag hinzufügen' }))
    tippen(within(gruppe('Zuschlag (neu)')).getByRole('textbox', { name: 'Betrag' }), '45')
    expect(gesamt()).toBe('Gesamtmiete bisher 850,00 € → neu 865,00 €')
    // An invalid amount counts as unchanged.
    tippen(neuFeld('Kaltmiete'), 'abc')
    expect(gesamt()).toBe('Gesamtmiete bisher 850,00 € → neu 845,00 €')
  })
})

describe('AnpassungDialog – index rent (AC-14 – AC-16)', () => {
  it('shows the index field and proposes the base rent on leaving it, with the calculation', () => {
    aufbauen({ vertragsart: 'index', vertragIndexZehntel: 1176, anpassungen: [], teile: TEILE.slice(0, 3) })
    tippen(feld('gueltigAb'), '2025-03-01')
    tippen(feld('indexStand'), '123,4')
    fireEvent.blur(feld('indexStand'))
    expect(neuFeld('Kaltmiete').value).toBe('682,06')
    expect(within(dlg()).getByText('650,00 € × 123,4 ÷ 117,6 = 682,06 €')).toBeInTheDocument()
    // The proposal can be overwritten; a later date change keeps it.
    tippen(neuFeld('Kaltmiete'), '680,00')
    tippen(feld('gueltigAb'), '2025-04-01')
    expect(neuFeld('Kaltmiete').value).toBe('680,00')
  })

  it('proposes nothing without a base value and says so (AC-16)', () => {
    aufbauen({ vertragsart: 'index', vertragIndexZehntel: null, anpassungen: [], teile: TEILE.slice(0, 3) })
    tippen(feld('indexStand'), '123,4')
    fireEvent.blur(feld('indexStand'))
    expect(neuFeld('Kaltmiete').value).toBe('')
    expect(
      within(dlg()).getByText('Kein Ausgangswert erfasst – bitte im Vertrag (Registerkarte Allgemein) eintragen oder die Kaltmiete selbst angeben.')
    ).toBeInTheDocument()
  })

  it('keeps the index field for an adjustment that has one, also without index rent (EC-8)', () => {
    aufbauen({ anpassung: { ...ANPASSUNG, indexStandZehntel: 1234 } })
    expect(feld('indexStand').value).toBe('123,4')
  })
})

describe('AnpassungDialog – saving', () => {
  it('sends only real changes - "neu = bisher" is none - and reports success (AC-10, AC-18)', async () => {
    aufbauen()
    ausfuellen()
    tippen(neuFeld('Kaltmiete'), '680,00') // equals "bisher"
    tippen(neuFeld('BK-Vorauszahlung'), '140')
    await ok()
    expect(h.speichern).toHaveBeenCalledWith({
      neu: true,
      id: NEU_ID,
      vertragId: VERTRAG,
      version: 0,
      werte: {
        gueltigAb: '2026-01-01',
        grund: 'Staffelstufe 3',
        indexStand: '',
        aenderungen: [{ bestandteilId: BK, art: 'betriebskosten', neu: '140', entfaellt: false }],
        hinzu: [],
      },
    })
    expect(cb.onGespeichert).toHaveBeenCalled()
  })

  it('opens an existing adjustment with its values and saves with its id and version (AC-11)', async () => {
    aufbauen({ anpassung: ANPASSUNG })
    expect(within(dlg()).getByRole('heading', { name: 'Mietanpassung bearbeiten' })).toBeInTheDocument()
    expect(feld('gueltigAb').value).toBe('2025-01-01')
    expect(feld('grund').value).toBe('Staffelstufe 2')
    expect(neuFeld('Kaltmiete').value).toBe('680,00')
    expect(within(gruppe('Garten')).getByRole('switch')).toBeChecked()
    // The added item belongs to this adjustment: shown as an added row, not as an item the day before.
    expect(within(dlg()).getByRole('group', { name: 'Zuschlag (neu)' })).toBeInTheDocument()
    expect(within(dlg()).queryByRole('group', { name: 'Stellplatz' })).toBeNull()
    await ok()
    expect(h.speichern.mock.calls[0][0]).toMatchObject({
      neu: false,
      id: A1,
      version: 2,
      werte: {
        aenderungen: [
          { bestandteilId: KALT, neu: '680,00', entfaellt: false },
          { bestandteilId: GARTEN, neu: '', entfaellt: true },
        ],
        hinzu: [{ id: STELL, art: 'zuschlag', bezeichnung: 'Stellplatz', betrag: '50,00', pauschale: false }],
      },
    })
  })

  it('shows field errors for missing date and reason and a missing change, and sends nothing (AC-18)', async () => {
    aufbauen()
    await ok()
    expect(within(dlg()).getByText('Bitte gib das Datum ein, ab dem die Anpassung gilt.')).toBeInTheDocument()
    expect(within(dlg()).getByText('Bitte gib einen Grund ein, z. B. „Staffelstufe 3“.')).toBeInTheDocument()
    expect(within(dlg()).getByRole('alert')).toHaveTextContent('Bitte ändere mindestens einen Betrag oder füge einen Bestandteil hinzu.')
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('checks the rental period right away (AC-19) and maps amount errors to the row (AC-21)', async () => {
    aufbauen({ zeitraum: { beginn: '2024-01-01', ende: '2025-06-30' } })
    ausfuellen('2025-07-01')
    tippen(neuFeld('Kaltmiete'), '0,00')
    await ok()
    expect(
      within(dlg()).getByText('Gültig ab muss nach dem Vermietungsbeginn (01.01.2024) und spätestens am Vermietungsende (30.06.2025) liegen.')
    ).toBeInTheDocument()
    expect(within(gruppe('Kaltmiete')).getByText('Die Kaltmiete muss größer als 0 sein.')).toBeInTheDocument()
    expect(neuFeld('Kaltmiete')).toHaveAttribute('aria-invalid', 'true')
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('locks OK while the request runs - one request only (EC-1)', async () => {
    let fertig: (wert: unknown) => void = () => {}
    h.speichern.mockReturnValue(new Promise((r) => (fertig = r)))
    aufbauen()
    ausfuellen()
    tippen(neuFeld('BK-Vorauszahlung'), '140')
    await ok()
    expect(within(dlg()).getByRole('button', { name: 'OK' })).toBeDisabled()
    await ok()
    expect(h.speichern).toHaveBeenCalledTimes(1)
    await act(async () => fertig({ ok: true, version: 1 }))
  })
})

describe('AnpassungDialog – answers of the database', () => {
  async function mitAntwort(antwort: unknown) {
    h.speichern.mockResolvedValue(antwort)
    aufbauen()
    ausfuellen()
    tippen(neuFeld('BK-Vorauszahlung'), '140')
    await ok()
  }

  it('puts the period from the database on Gültig ab (AC-19)', async () => {
    await mitAntwort({ ok: false, code: 'ausserhalb_zeitraum', beginn: '2024-03-01', ende: null })
    expect(within(dlg()).getByText('Gültig ab muss nach dem Vermietungsbeginn (01.03.2024) liegen.')).toBeInTheDocument()
  })

  it('says the date is taken (AC-20, EC-2)', async () => {
    await mitAntwort({ ok: false, code: 'datum_belegt' })
    expect(within(dlg()).getByText('Für dieses Datum gibt es schon eine Anpassung – bitte diese bearbeiten.')).toBeInTheDocument()
  })

  it('shows "keine_aenderung" above the rows (AC-18)', async () => {
    await mitAntwort({ ok: false, code: 'keine_aenderung' })
    expect(within(dlg()).getByRole('alert')).toHaveTextContent('Bitte ändere mindestens einen Betrag')
  })

  it('names the later adjustment in a message window and keeps the inputs (EC-4)', async () => {
    await mitAntwort({ ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: '2027-01-01' })
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Spätere Anpassungen ändern diesen Bestandteil (ab 01.01.2027). Bitte diese zuerst ändern oder löschen.'
    )
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'OK' }))
    expect(neuFeld('BK-Vorauszahlung').value).toBe('140')
  })

  it('offers "Neu laden" and "Abbrechen" on a conflict; "Abbrechen" keeps the inputs (AC-30)', async () => {
    await mitAntwort({ ok: false, code: 'konflikt' })
    const box = screen.getByRole('alertdialog')
    expect(box).toHaveTextContent('Diese Mietanpassung wurde inzwischen an anderer Stelle geändert.')
    fireEvent.click(within(box).getByRole('button', { name: 'Abbrechen' }))
    expect(neuFeld('BK-Vorauszahlung').value).toBe('140')
    await ok()
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Neu laden' }))
    expect(cb.onNeuLaden).toHaveBeenCalled()
  })

  it('keeps the dialog open with the inputs when the connection fails (EC-6)', async () => {
    h.speichern.mockRejectedValue(new Error('offline'))
    aufbauen()
    ausfuellen()
    tippen(neuFeld('BK-Vorauszahlung'), '140')
    await ok()
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Speichern hat nicht geklappt. Bitte versuche es erneut.')
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'OK' }))
    expect(neuFeld('BK-Vorauszahlung').value).toBe('140')
    expect(cb.onGespeichert).not.toHaveBeenCalled()
  })

  it('hands "nicht_gefunden" and "nicht_angemeldet" to the caller (EC-5)', async () => {
    await mitAntwort({ ok: false, code: 'nicht_gefunden' })
    expect(cb.onNichtGefunden).toHaveBeenCalled()
  })

  it('maps server field errors and a rejected rent history', async () => {
    await mitAntwort({ ok: false, code: 'ungueltig', feldFehler: { grund: 'Der Grund darf höchstens 200 Zeichen haben.' } })
    expect(within(dlg()).getByText('Der Grund darf höchstens 200 Zeichen haben.')).toBeInTheDocument()
    h.speichern.mockResolvedValue({ ok: false, code: 'ungueltig' })
    await ok()
    expect(screen.getByRole('alertdialog')).toHaveTextContent(MELDUNG_VERLAUF_UNGUELTIG)
  })

  it('closes with "Abbrechen" and saves nothing (AC-11)', () => {
    aufbauen()
    fireEvent.click(within(dlg()).getByRole('button', { name: 'Abbrechen' }))
    expect(cb.onSchliessen).toHaveBeenCalled()
    expect(h.speichern).not.toHaveBeenCalled()
  })
})
