import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext, useRahmenZustand } from '@/components/rahmen/rahmen-kontext'
import { Statusleiste } from '@/components/rahmen/statusleiste'
import { Werkzeugleiste } from '@/components/rahmen/werkzeugleiste'
import { HINWEIS_TEXT } from '../abschreibung.rules'
import type { Wohnung } from '../wohnung.rules'
import { wohnungSchema } from '../wohnung.schema'

// Radix radio, checkbox and tabs measure themselves; jsdom has no ResizeObserver.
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
  usePathname: () => '/wohnungen/x',
  useRouter: () => ({ push: h.push, replace: h.replace, refresh: h.refresh }),
}))
vi.mock('../wohnung.actions', () => ({ wohnungSpeichern: h.speichern, wohnungLoeschen: h.loeschen }))

import { WohnungDetail } from './wohnung-detail'
import { WohnungenListe } from './wohnungen-liste'

const ID = '11111111-1111-4111-8111-111111111111'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function wohnung(teil: Partial<Wohnung> = {}): Wohnung {
  return {
    id: ID,
    version: 3,
    bezeichnung: 'WE 03',
    strasse: 'Musterstraße 5',
    plz: '12345',
    ort: 'Musterstadt',
    lage: null,
    wohnflaecheHundertstel: 6250,
    zimmerZehntel: null,
    mea: null,
    aufteilungsplanNr: null,
    stellplatzKeller: null,
    notiz: null,
    wohnanlage: null,
    verwaltungFirma: null,
    ansprechpartner: null,
    telefon: null,
    email: null,
    amtsgericht: null,
    grundbuchblatt: null,
    kaufdatum: null,
    uebergang: '2020-01-01',
    kaufpreisCent: 18950000,
    grundanteilArt: 'prozent',
    grundanteilCent: null,
    grundanteilHundertstel: 2000,
    nebenkostenCent: null,
    baujahr: null,
    afaModell: 'linear_2',
    sonderAfa: false,
    verkaufsdatum: null,
    verkaufspreisCent: null,
    eigentumsform: 'allein',
    eigenerAnteilHundertstel: null,
    miteigentuemer: [],
    vorauszahlungen: [],
    abrechnungen: [],
    erwerbsart: 'kauf',
    fertigstellung: null,
    bmgKostenabrechnungCent: null,
    bauantrag: null,
    baubeginn: null,
    wechseljahr: null,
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

function aufbauen(w: Wohnung | null = wohnung(), vertraege?: ReactNode) {
  return render(
    <RahmenKontext abmelden={async () => {}}>
      <Werkzeugleiste />
      <WohnungDetail wohnung={w} stichtag="2026-11-22" vertraege={vertraege} />
      <Statusleiste nutzer="test@example.com" />
      <Sonde />
    </RahmenKontext>
  )
}

const knopf = (name: string) => within(screen.getByRole('toolbar', { name: 'Werkzeugleiste' })).getByRole('button', { name })
const feld = (name: RegExp | string) => screen.getByLabelText(name) as HTMLInputElement
const tab = (name: RegExp | string) => screen.getByRole('tab', { name })
const status = () => document.querySelector('footer [role=status]') as HTMLElement

async function speichern() {
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Speichern' })))
}

function tabOeffnen(name: RegExp | string) {
  // Radix tabs react to mousedown (left button), not to click.
  fireEvent.mouseDown(tab(name), { button: 0 })
}

beforeEach(() => {
  h.push.mockReset()
  h.replace.mockReset()
  h.refresh.mockReset()
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 4 })
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
})

describe('WohnungDetail', () => {
  it('shows the header "<Bezeichnung> – <Straße>" and the six tabs (AC-10)', () => {
    aufbauen()
    expect(screen.getByRole('heading', { name: 'WE 03 – Musterstraße 5' })).toBeInTheDocument()
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Allgemein',
      'WEG',
      'Kauf & AfA',
      'Eigentum',
      'Hausgeld',
      'Abschreibungsplan',
    ])
    expect(screen.getByTestId('sonde')).toHaveTextContent('gespeichert | WE 03 – Musterstraße 5')
  })

  it('never lets a form fall back to a GET with the inputs in the address, not even before hydration (BUG-1, AC-35)', () => {
    aufbauen()
    tabOeffnen('Hausgeld')
    fireEvent.click(screen.getByRole('button', { name: 'Vorauszahlung hinzufügen…' }))
    const formulare = [...document.querySelectorAll('form')]
    expect(formulare).toHaveLength(2) // the apartment form and the entry dialog
    for (const formular of formulare) expect(formular.getAttribute('method')).toBe('post')
  })

  it('gives every radio button and checkbox a 44 px row on the phone that switches it (BUG-5, PROJ-2 AC-26)', () => {
    aufbauen()
    const kontrollen: Element[] = []
    const sammeln = () => kontrollen.push(...document.querySelectorAll('[role=radio], [role=checkbox], [role=switch]'))
    tabOeffnen('Kauf & AfA')
    sammeln()
    tabOeffnen('Eigentum')
    sammeln()
    tabOeffnen('Hausgeld')
    fireEvent.click(screen.getByRole('button', { name: 'Jahresabrechnung hinzufügen…' }))
    sammeln()
    expect(kontrollen).toHaveLength(2 + 5 + 1 + 2 + 2) // land share, AfA models, § 7b, ownership, result

    for (const kontrolle of kontrollen) {
      const zeile = kontrolle.closest('label')
      expect(zeile, kontrolle.id).not.toBeNull()
      expect(zeile).toHaveClass('min-h-11') // 44 px below md
    }
    // Tapping the text of the row switches the control.
    fireEvent.click(within(screen.getByRole('dialog')).getByText('Rückzahlung'))
    expect(within(screen.getByRole('dialog')).getByRole('radio', { name: 'Rückzahlung' })).toBeChecked()
  })

  it('saves all tabs together with id and version and confirms it (AC-16)', async () => {
    aufbauen()
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: '2. OG' } })
    tabOeffnen('WEG')
    fireEvent.change(feld('Ansprechpartner'), { target: { value: 'Frau Muster' } })
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert') // AC-17: the frame asks before leaving
    await speichern()
    expect(h.speichern).toHaveBeenCalledTimes(1)
    const auftrag = h.speichern.mock.calls[0][0]
    expect(auftrag).toMatchObject({ neu: false, id: ID, version: 3 })
    expect(auftrag.werte).toMatchObject({ lage: '2. OG', ansprechpartner: 'Frau Muster', kaufpreis: '189.500,00' })
    expect(status()).toHaveTextContent('Wohnung gespeichert.')
    expect(screen.getByTestId('sonde')).toHaveTextContent('gespeichert |')
    expect(screen.getByTestId('sonde')).not.toHaveTextContent('ungespeichert')

    // The next save continues from the new version.
    fireEvent.change(feld('Ansprechpartner'), { target: { value: 'Herr Muster' } })
    await speichern()
    expect(h.speichern.mock.calls[1][0].version).toBe(4)
  })

  it('discards changes with "Abbrechen" (AC-16)', () => {
    aufbauen()
    fireEvent.change(feld(/^Bezeichnung/), { target: { value: 'WE 99' } })
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(feld(/^Bezeichnung/).value).toBe('WE 03')
    expect(screen.getByTestId('sonde')).not.toHaveTextContent('ungespeichert')
  })

  it('creates a new apartment with an id chosen in the browser and opens its detail (AC-7, EC-2)', async () => {
    aufbauen(null)
    expect(screen.getByRole('heading', { name: 'Neue Wohnung' })).toBeInTheDocument()
    expect(tab('Allgemein')).toHaveAttribute('aria-selected', 'true')
    fireEvent.change(feld(/^Bezeichnung/), { target: { value: 'WE 04' } })
    fireEvent.change(feld(/^Straße und Hausnummer/), { target: { value: 'Neuweg 1' } })
    fireEvent.change(feld(/^PLZ/), { target: { value: '54321' } })
    fireEvent.change(feld(/^Ort/), { target: { value: 'Neustadt' } })
    h.speichern.mockResolvedValue({ ok: true, version: 1 })
    await speichern()
    const auftrag = h.speichern.mock.calls[0][0]
    expect(auftrag).toMatchObject({ neu: true, version: 0 })
    expect(auftrag.id).toMatch(UUID)
    expect(h.replace).toHaveBeenCalledWith(`/wohnungen/${auftrag.id}`)
    expect(status()).toHaveTextContent('Wohnung gespeichert.')
    expect(screen.getByRole('heading', { name: 'WE 04 – Neuweg 1' })).toBeInTheDocument()
  })

  it('sends exactly one request on a double click (EC-2)', async () => {
    let fertig: (wert: unknown) => void = () => {}
    h.speichern.mockReturnValue(new Promise((r) => (fertig = r)))
    aufbauen()
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: 'EG' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
      fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    })
    expect(screen.getByRole('button', { name: 'Speichern' })).toBeDisabled()
    await act(async () => fertig({ ok: true, version: 4 }))
    expect(h.speichern).toHaveBeenCalledTimes(1)
  })

  it('does not save without required fields and shows the errors (AC-8)', async () => {
    aufbauen(null)
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    expect(feld(/^Bezeichnung/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Bitte gib eine Bezeichnung ein.')).toBeInTheDocument()
    expect(tab(/Allgemein/)).toHaveTextContent('Allgemein! (enthält Fehler)')
  })

  it('jumps to the first tab with an error and marks it (AC-19)', async () => {
    aufbauen(wohnung({ kaufpreisCent: null }))
    tabOeffnen('Kauf & AfA')
    fireEvent.change(feld('Kaufpreis'), { target: { value: '-1' } })
    tabOeffnen('Allgemein')
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    expect(tab(/Kauf & AfA/)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/Kauf & AfA/)).toHaveTextContent('(enthält Fehler)')
    expect(screen.getByText('Der Betrag darf nicht negativ sein.')).toBeInTheDocument()
  })

  it('shows "name taken" from the server under the name (AC-9)', async () => {
    h.speichern.mockResolvedValue({
      ok: false,
      code: 'bezeichnung_vergeben',
      feldFehler: { bezeichnung: 'Diese Bezeichnung gibt es schon.' },
    })
    aufbauen()
    fireEvent.change(feld(/^Bezeichnung/), { target: { value: 'we 01' } })
    await speichern()
    expect(screen.getByText('Diese Bezeichnung gibt es schon.')).toBeInTheDocument()
    expect(feld(/^Bezeichnung/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('names missing details but still saves (AC-18)', async () => {
    aufbauen(wohnung({ wohnflaecheHundertstel: null, afaModell: null }))
    expect(screen.getByText(/Angaben unvollständig: Wohnfläche, AfA-Modell/)).toBeInTheDocument()
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: 'EG' } })
    await speichern()
    expect(h.speichern).toHaveBeenCalled()
  })

  it('overwrites nothing on a conflict and offers "Neu laden" / "Abbrechen" (AC-30)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'konflikt' })
    aufbauen()
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: '3. OG' } })
    await speichern()
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Diese Wohnung wurde inzwischen an anderer Stelle geändert.')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(feld(/^Lage\/Etage/).value).toBe('3. OG') // inputs stay
    expect(h.refresh).not.toHaveBeenCalled()

    await speichern()
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Neu laden' }))
    expect(h.refresh).toHaveBeenCalled()
  })

  it('takes over the newer state after "Neu laden" (AC-30)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'konflikt' })
    const { rerender } = aufbauen()
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: '3. OG' } })
    await speichern()
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Neu laden' }))
    rerender(
      <RahmenKontext abmelden={async () => {}}>
        <Werkzeugleiste />
        <WohnungDetail wohnung={wohnung({ version: 5, lage: 'DG' })} stichtag="2026-11-22" />
        <Statusleiste nutzer="test@example.com" />
        <Sonde />
      </RahmenKontext>
    )
    expect(feld(/^Lage\/Etage/).value).toBe('DG')
    h.speichern.mockResolvedValue({ ok: true, version: 6 })
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: 'EG' } })
    await speichern()
    expect(h.speichern.mock.calls.at(-1)?.[0].version).toBe(5)
  })

  it('shows "Diese Seite gibt es nicht." when the apartment was deleted meanwhile (EC-1)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'nicht_gefunden' })
    aufbauen()
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: 'EG' } })
    await speichern()
    expect(screen.getByText('Diese Seite gibt es nicht.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zu den Wohnungen' })).toBeInTheDocument()
  })

  it('keeps the inputs and "unsaved" when the connection fails (EC-3)', async () => {
    h.speichern.mockRejectedValue(new TypeError('Failed to fetch'))
    aufbauen()
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: 'EG' } })
    await speichern()
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Speichern hat nicht geklappt. Bitte versuche es erneut.')
    expect(feld(/^Lage\/Etage/).value).toBe('EG')
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert')
  })

  it('asks before removing co-owners when switching to sole ownership (EC-6)', async () => {
    aufbauen(
      wohnung({
        eigentumsform: 'mit',
        eigenerAnteilHundertstel: 5000,
        miteigentuemer: [{ id: '22222222-2222-4222-8222-222222222222', name: 'Anna', anteilHundertstel: 5000 }],
      })
    )
    tabOeffnen('Eigentum')
    fireEvent.click(screen.getByRole('radio', { name: 'Alleineigentum' }))
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }))
    expect(h.speichern).not.toHaveBeenCalled()

    await speichern()
    await act(async () =>
      fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Entfernen und speichern' }))
    )
    expect(h.speichern).toHaveBeenCalledTimes(1)
    expect(h.speichern.mock.calls[0][0].werte).toMatchObject({ eigentumsform: 'allein', miteigentuemer: [] })
  })

  it('deletes after the question, confirms and shows the list (AC-29, AC-31)', async () => {
    aufbauen()
    fireEvent.click(knopf('Löschen'))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Wohnung WE 03 endgültig löschen?')
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(status()).toHaveTextContent('Wohnung gelöscht.')
    expect(h.push).toHaveBeenCalledWith('/wohnungen')
  })

  it('offers no "Löschen" and no "Aktualisieren" for an apartment not saved yet (AC-31)', () => {
    aufbauen(null)
    expect(knopf('Neu')).toBeEnabled()
    expect(knopf('Löschen')).toBeDisabled()
    expect(knopf('Aktualisieren')).toBeDisabled()
  })
})

describe('WohnungDetail with lease contracts (PROJ-6)', () => {
  const inhalt = <p>Inhalt der Verträge</p>

  it('shows the tab "Verträge" as the last tab with the content handed in (AC-28)', () => {
    aufbauen(wohnung(), inhalt)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Allgemein',
      'WEG',
      'Kauf & AfA',
      'Eigentum',
      'Hausgeld',
      'Abschreibungsplan',
      'Verträge',
    ])
    expect(screen.queryByText('Inhalt der Verträge')).not.toBeInTheDocument()
    tabOeffnen('Verträge')
    expect(tab('Verträge')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Inhalt der Verträge')
    // The panel holds no fields of the apartment: it is not part of the form.
    expect(screen.getByRole('form', { name: 'WE 03 – Musterstraße 5' })).not.toContainElement(screen.getByText('Inhalt der Verträge'))
  })

  it('keeps unsaved inputs when switching to "Verträge" and back (AC-28)', () => {
    aufbauen(wohnung(), inhalt)
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: '4. OG' } })
    tabOeffnen('Verträge')
    tabOeffnen('Allgemein')
    expect(feld(/^Lage\/Etage/).value).toBe('4. OG')
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert')
  })

  it('has no tab "Verträge" without content, e.g. for a new apartment (AC-28)', () => {
    aufbauen(null)
    expect(screen.getAllByRole('tab')).toHaveLength(6)
    expect(screen.queryByRole('tab', { name: 'Verträge' })).not.toBeInTheDocument()
  })

  it('refuses to delete an apartment with contracts and leaves the detail unchanged (AC-29)', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'hat_vertraege' })
    aufbauen(wohnung(), inhalt)
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: '4. OG' } })
    fireEvent.click(knopf('Löschen'))
    await act(async () => fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Löschen' })))
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    const meldung = screen.getByRole('alertdialog')
    expect(within(meldung).getByText(
      'Die Wohnung hat Mietverträge und kann nicht gelöscht werden. Verkaufte Wohnungen bitte als verkauft markieren.'
    )).toBeInTheDocument()
    fireEvent.click(within(meldung).getByRole('button', { name: 'OK' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(h.push).not.toHaveBeenCalled()
    expect(status()).not.toHaveTextContent('Wohnung gelöscht.')
    expect(screen.getByRole('heading', { name: 'WE 03 – Musterstraße 5' })).toBeInTheDocument()
    expect(feld(/^Lage\/Etage/).value).toBe('4. OG')
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert | WE 03 – Musterstraße 5')
  })
})

describe('WohnungDetail with the depreciation plan (PROJ-4)', () => {
  it('marks the tab "Abschreibungsplan" with "!" and jumps there on a field error (AC-3)', async () => {
    aufbauen(wohnung({ afaModell: 'degressiv_5a' }))
    tabOeffnen('Abschreibungsplan')
    fireEvent.change(feld('Wechsel zu linear ab Jahr'), { target: { value: '2020' } }) // AfA starts 2020
    tabOeffnen('Allgemein')
    await speichern()
    expect(h.speichern).not.toHaveBeenCalled()
    expect(tab(/^Abschreibungsplan/)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/^Abschreibungsplan/)).toHaveTextContent('(enthält Fehler)')
    expect(screen.getByText('Der Wechsel ist frühestens ab 2021 möglich (nach dem ersten Planjahr).')).toBeInTheDocument()
  })

  it('saves the new inputs together with the apartment (AC-2)', async () => {
    aufbauen()
    tabOeffnen('Abschreibungsplan')
    fireEvent.click(screen.getByRole('radio', { name: 'Herstellung als Bauherr' }))
    fireEvent.change(feld('Fertigstellungsdatum'), { target: { value: '2021-05-01' } })
    fireEvent.change(feld('Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater'), { target: { value: '180.000' } })
    expect(screen.getByTestId('sonde')).toHaveTextContent('ungespeichert')
    await speichern()
    expect(h.speichern).toHaveBeenCalledTimes(1)
    expect(h.speichern.mock.calls[0][0].werte).toMatchObject({
      erwerbsart: 'herstellung',
      fertigstellung: '2021-05-01',
      bmgKostenabrechnung: '180.000',
    })
    expect(status()).toHaveTextContent('Wohnung gespeichert.')
    expect(screen.getByTestId('sonde')).not.toHaveTextContent('ungespeichert')
  })

  it('empties the switch year on save when the model goes back to linear (AC-4)', async () => {
    aufbauen(wohnung({ afaModell: 'degressiv_5a', wechseljahr: 2035 }))
    tabOeffnen('Kauf & AfA')
    fireEvent.click(screen.getByRole('radio', { name: 'linear 2 %' }))
    await speichern()
    const { werte } = h.speichern.mock.calls[0][0]
    // the form keeps the value while switching; the server-side schema stores "no value"
    expect(werte.wechseljahr).toBe('2035')
    expect(wohnungSchema(2026).parse(werte)).toMatchObject({ afaModell: 'linear_2', wechseljahr: null })
  })

  it('writes no amounts or dates into the log when saving fails (AC-27)', async () => {
    const protokoll = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'log')]
    for (const spion of protokoll) spion.mockImplementation(() => {})
    h.speichern.mockRejectedValue(new Error('offline'))
    aufbauen(wohnung({ bmgKostenabrechnungCent: 12_345_678, erwerbsart: 'herstellung', fertigstellung: '2021-05-01' }))
    fireEvent.change(feld(/^Lage\/Etage/), { target: { value: '1. OG' } })
    await speichern()
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Speichern hat nicht geklappt.')
    const alles = JSON.stringify(protokoll.flatMap((spion) => spion.mock.calls))
    for (const wert of ['123.456,78', '12345678', '2021-05-01', '189.500']) expect(alles).not.toContain(wert)
    for (const spion of protokoll) spion.mockRestore()
  })

  it('keeps plausibility notes out of the apartment list (AC-26)', () => {
    render(
      <RahmenKontext abmelden={async () => {}}>
        <WohnungenListe
          stichtag="2026-11-22"
          wohnungen={[
            {
              id: ID,
              bezeichnung: 'WE 03',
              strasse: 'Musterstraße 5',
              plz: '12345',
              ort: 'Musterstadt',
              wohnflaecheHundertstel: 6250,
              verkaufsdatum: null,
              kaufpreisCent: 18950000,
              grundanteilArt: 'prozent',
              uebergang: '2020-01-01',
              afaModell: 'linear_3', // would get "linear 3 % before 2023" on the plan tab
              vorauszahlungen: [],
            },
          ]}
        />
      </RahmenKontext>
    )
    const tabelle = screen.getByRole('table', { name: 'Wohnungen' })
    for (const text of Object.values(HINWEIS_TEXT)) expect(tabelle).not.toHaveTextContent(text)
    expect(within(tabelle).getAllByRole('row')[1]).not.toHaveTextContent('Angaben unvollständig')
  })
})
