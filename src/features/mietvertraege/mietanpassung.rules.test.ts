import { describe, expect, it } from 'vitest'
import {
  aenderungsText,
  aktuelleMiete,
  anpassungAusserhalbText,
  anpassungStatus,
  basisIndex,
  bestandteilInAnpassungText,
  DATUM_BELEGT,
  gueltigAbPruefen,
  indexVorschlag,
  KEIN_AUSGANGSWERT,
  KONFLIKT,
  loeschFrage,
  mieteAmTag,
  mietverlauf,
  naechsteAnpassung,
  naechsteAnpassungText,
  aktuelleMieteText,
  spaeterGeaendertText,
  standAmVortag,
  stichtagFuerListe,
  summeCent,
  vortag,
  type MietTeil,
  type Mietanpassung,
} from './mietanpassung.rules'

const KALT: MietTeil = { id: 'kalt', art: 'kaltmiete', bezeichnung: null, monatCent: 65000, pauschale: false, position: 0, hinzugefuegtDurch: null }
const BK: MietTeil = { id: 'bk', art: 'betriebskosten', bezeichnung: null, monatCent: 12000, pauschale: false, position: 1, hinzugefuegtDurch: null }
const GARTEN: MietTeil = { id: 'garten', art: 'zuschlag', bezeichnung: 'Garten', monatCent: 2000, pauschale: false, position: 2, hinzugefuegtDurch: null }
const STELLPLATZ: MietTeil = { id: 'stell', art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 5000, pauschale: false, position: 0, hinzugefuegtDurch: 'a1' }

function anpassung(teil: Partial<Mietanpassung> & Pick<Mietanpassung, 'id' | 'gueltigAb'>): Mietanpassung {
  return { version: 1, grund: 'Staffel', indexStandZehntel: null, aenderungen: [], ...teil }
}

const A1 = anpassung({
  id: 'a1',
  gueltigAb: '2025-01-01',
  aenderungen: [
    { bestandteilId: 'kalt', neuCent: 68000 },
    { bestandteilId: 'bk', neuCent: 14000 },
    { bestandteilId: 'garten', neuCent: null },
  ],
  indexStandZehntel: 1234,
})
const A2 = anpassung({ id: 'a2', gueltigAb: '2026-01-01', aenderungen: [{ bestandteilId: 'stell', neuCent: 5500 }] })
const TEILE = [KALT, BK, GARTEN, STELLPLATZ]
const ALLE = [A2, A1]

describe('vortag / status / stichtag', () => {
  it('computes the previous calendar day across months and leap years', () => {
    expect(vortag('2025-03-01')).toBe('2025-02-28')
    expect(vortag('2024-03-01')).toBe('2024-02-29')
    expect(vortag('2025-01-01')).toBe('2024-12-31')
  })

  it('is effective from today on and planned from tomorrow (AC-4, AC-29)', () => {
    expect(anpassungStatus('2026-11-29', '2026-11-29')).toBe('wirksam')
    expect(anpassungStatus('2026-11-30', '2026-11-29')).toBe('geplant')
    expect(anpassungStatus('2020-01-01', '2026-11-29')).toBe('wirksam')
  })

  it('picks today for active, the start for future and the last day for ended rentals (AC-28)', () => {
    expect(stichtagFuerListe('2024-01-01', null, '2026-11-29')).toBe('2026-11-29')
    expect(stichtagFuerListe('2027-01-01', null, '2026-11-29')).toBe('2027-01-01')
    expect(stichtagFuerListe('2020-01-01', '2025-06-30', '2026-11-29')).toBe('2025-06-30')
    expect(stichtagFuerListe('2020-01-01', '2026-11-29', '2026-11-29')).toBe('2026-11-29')
  })
})

describe('mieteAmTag', () => {
  it('returns the start rent before the first adjustment', () => {
    expect(mieteAmTag(TEILE, ALLE, '2024-12-31').map((t) => [t.id, t.monatCent])).toEqual([
      ['kalt', 65000],
      ['bk', 12000],
      ['garten', 2000],
    ])
  })

  it('sets amounts, drops and adds items from Gültig ab on (AC-7, AC-8)', () => {
    expect(mieteAmTag(TEILE, ALLE, '2025-01-01').map((t) => [t.id, t.monatCent])).toEqual([
      ['kalt', 68000],
      ['bk', 14000],
      ['stell', 5000],
    ])
    expect(mieteAmTag(TEILE, ALLE, '2026-01-01').map((t) => [t.id, t.monatCent])).toEqual([
      ['kalt', 68000],
      ['bk', 14000],
      ['stell', 5500],
    ])
  })

  it('keeps an item set to 0,00 € (EC-10)', () => {
    const null0 = anpassung({ id: 'n', gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: 'garten', neuCent: 0 }] })
    const teile = mieteAmTag(TEILE, [null0], '2025-06-01')
    expect(teile.find((t) => t.id === 'garten')?.monatCent).toBe(0)
  })

  it('leaves out the edited adjustment and its added items (AC-6)', () => {
    expect(standAmVortag(TEILE, ALLE, '2026-01-01', 'a1').map((t) => t.id)).toEqual(['kalt', 'bk', 'garten'])
    expect(standAmVortag(TEILE, ALLE, '2026-01-01', 'a2').map((t) => [t.id, t.monatCent])).toEqual([
      ['kalt', 68000],
      ['bk', 14000],
      ['stell', 5000],
    ])
  })
})

describe('aenderungsText (AC-3, AC-13, AC-17)', () => {
  it('describes changes, drops, additions and the index level', () => {
    expect(aenderungsText(A1, TEILE, ALLE)).toBe(
      'Kaltmiete 650,00 → 680,00 €; BK-Vorauszahlung 120,00 → 140,00 €; Garten entfällt; Stellplatz neu 50,00 €; Index 123,4'
    )
    expect(aenderungsText(A2, TEILE, ALLE)).toBe('Stellplatz 50,00 → 55,00 €')
  })

  it('takes "alt" from the new state when an earlier adjustment changes; "neu" stays (AC-13, EC-7)', () => {
    const geaendert = { ...A1, aenderungen: [{ bestandteilId: 'kalt', neuCent: 66000 }] }
    const spaeter = anpassung({ id: 'a3', gueltigAb: '2027-01-01', aenderungen: [{ bestandteilId: 'kalt', neuCent: 70000 }] })
    expect(aenderungsText(spaeter, TEILE, [A1, spaeter])).toBe('Kaltmiete 680,00 → 700,00 €')
    expect(aenderungsText(spaeter, TEILE, [geaendert, spaeter])).toBe('Kaltmiete 660,00 → 700,00 €')
    // EC-7: changing the base rent only moves the "alt" of the first adjustment.
    expect(aenderungsText(A1, [{ ...KALT, monatCent: 64000 }, BK, GARTEN, STELLPLATZ], ALLE)).toMatch(/^Kaltmiete 640,00 → 680,00 €/)
  })

  it('names flat rates and keeps 0,00 € as an amount (EC-10)', () => {
    const hk: MietTeil = { id: 'hk', art: 'heizkosten', bezeichnung: null, monatCent: 8000, pauschale: true, position: 3, hinzugefuegtDurch: null }
    const a = anpassung({ id: 'x', gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: 'hk', neuCent: 0 }] })
    expect(aenderungsText(a, [KALT, hk], [a])).toBe('HK-Pauschale 80,00 → 0,00 €')
  })
})

describe('mietverlauf (AC-3, AC-4)', () => {
  it('lists newest first with total after, status and the start row', () => {
    const { zeilen, start } = mietverlauf(TEILE, ALLE, { beginn: '2024-01-01', ende: null }, '2025-06-01')
    expect(zeilen.map((z) => [z.id, z.gesamtNachCent, z.status, z.hervorgehoben])).toEqual([
      ['a2', 68000 + 14000 + 5500, 'geplant', false],
      ['a1', 68000 + 14000 + 5000, 'wirksam', true],
    ])
    expect(start).toEqual({ datum: '2024-01-01', gesamtCent: 79000, hervorgehoben: false })
  })

  it('highlights the start row before the first adjustment, and nothing outside the rental period', () => {
    expect(mietverlauf(TEILE, ALLE, { beginn: '2024-01-01', ende: null }, '2024-06-01').start.hervorgehoben).toBe(true)
    const beendet = mietverlauf(TEILE, ALLE, { beginn: '2024-01-01', ende: '2026-06-30' }, '2026-11-29')
    expect([...beendet.zeilen.map((z) => z.hervorgehoben), beendet.start.hervorgehoben]).toEqual([false, false, false])
    const kuenftig = mietverlauf(TEILE, [], { beginn: '2027-01-01', ende: null }, '2026-11-29')
    expect(kuenftig.start.hervorgehoben).toBe(false)
  })

  it('has only the start row without adjustments (AC-2)', () => {
    const { zeilen, start } = mietverlauf([KALT, BK], [], { beginn: '2024-01-01', ende: null }, '2026-11-29')
    expect(zeilen).toEqual([])
    expect(start).toEqual({ datum: '2024-01-01', gesamtCent: 77000, hervorgehoben: true })
  })
})

describe('aktuelle / nächste Miete (AC-27)', () => {
  it('shows the current rent only once an adjustment is effective, and the next planned one', () => {
    expect(aktuelleMiete(TEILE, ALLE, '2024-06-01')).toBeNull()
    const aktuell = aktuelleMiete(TEILE, ALLE, '2025-06-01')
    expect(aktuell?.ab).toBe('2025-01-01')
    expect(aktuell?.gesamtCent).toBe(87000)
    expect(naechsteAnpassung(TEILE, ALLE, '2025-06-01')).toEqual({ ab: '2026-01-01', gesamtCent: 87500 })
    expect(naechsteAnpassung(TEILE, ALLE, '2026-01-01')).toBeNull()
    expect(aktuelleMieteText('2025-01-01')).toBe('Aktuelle Miete (ab 01.01.2025)')
    expect(naechsteAnpassungText('2026-01-01', 87500)).toBe('Nächste Anpassung ab 01.01.2026: Gesamtmiete 875,00 €')
  })
})

describe('index rent (AC-15, AC-16)', () => {
  it('computes the example exactly: 650,00 × 123,4 ÷ 117,6 = 682,06', () => {
    expect(indexVorschlag(65000, 1234, 1176)).toEqual({ cent: 68206, text: '650,00 € × 123,4 ÷ 117,6 = 682,06 €' })
  })

  it('rounds half a cent up and stays exact at the limits', () => {
    // 100 × 3 ÷ 2 = 150 exactly; 1 × 1 ÷ 2 = 0,5 → 1
    expect(indexVorschlag(1, 1, 2).cent).toBe(1)
    expect(indexVorschlag(1, 1, 3).cent).toBe(0)
    expect(indexVorschlag(9_999_999, 99_999, 99_999).cent).toBe(9_999_999)
    expect(indexVorschlag(9_999_999, 99_999, 1).cent).toBe(9_999_999 * 99_999)
  })

  it('takes the newest earlier index level, else the contract base value, else none', () => {
    const mitIndex = [
      { id: 'i1', gueltigAb: '2025-01-01', indexStandZehntel: 1200 },
      { id: 'i2', gueltigAb: '2026-01-01', indexStandZehntel: 1250 },
      { id: 'i3', gueltigAb: '2026-06-01', indexStandZehntel: null },
    ]
    expect(basisIndex(mitIndex, '2026-07-01', null, 1176)).toBe(1250)
    expect(basisIndex(mitIndex, '2026-01-01', null, 1176)).toBe(1200)
    expect(basisIndex(mitIndex, '2026-07-01', 'i2', 1176)).toBe(1200)
    expect(basisIndex(mitIndex, '2024-06-01', null, 1176)).toBe(1176)
    expect(basisIndex([], '2024-06-01', null, null)).toBeNull()
    expect(basisIndex(mitIndex, null, null, null)).toBe(1250)
  })
})

describe('checks and messages', () => {
  it('requires Gültig ab after the start and at the latest on the end of the rental (AC-19, EC-9)', () => {
    expect(gueltigAbPruefen('2024-01-01', '2024-01-01', null)).toBe('Gültig ab muss nach dem Vermietungsbeginn (01.01.2024) liegen.')
    expect(gueltigAbPruefen('2024-01-02', '2024-01-01', null)).toBeNull()
    expect(gueltigAbPruefen('2025-06-30', '2024-01-01', '2025-06-30')).toBeNull()
    expect(gueltigAbPruefen('2025-07-01', '2024-01-01', '2025-06-30')).toBe(
      'Gültig ab muss nach dem Vermietungsbeginn (01.01.2024) und spätestens am Vermietungsende (30.06.2025) liegen.'
    )
  })

  it('words the messages as the spec does', () => {
    expect(KEIN_AUSGANGSWERT).toBe(
      'Kein Ausgangswert erfasst – bitte im Vertrag (Registerkarte Allgemein) eintragen oder die Kaltmiete selbst angeben.'
    )
    expect(DATUM_BELEGT).toBe('Für dieses Datum gibt es schon eine Anpassung – bitte diese bearbeiten.')
    expect(loeschFrage('2025-03-01')).toBe(
      'Mietanpassung ab 01.03.2025 endgültig löschen? Ab diesem Datum gilt dann wieder die vorherige Miete.'
    )
    expect(anpassungAusserhalbText('2025-03-01')).toBe(
      'Es gibt Mietanpassungen außerhalb des Vermietungszeitraums (ab 01.03.2025). Bitte diese zuerst ändern oder löschen.'
    )
    expect(bestandteilInAnpassungText('2025-03-01')).toBe(
      'Wird in Mietanpassungen verwendet (ab 01.03.2025). Bitte diese zuerst ändern oder löschen.'
    )
    expect(KONFLIKT).toBe('Diese Mietanpassung wurde inzwischen an anderer Stelle geändert.')
    expect(spaeterGeaendertText('2026-01-01')).toBe(
      'Spätere Anpassungen ändern diesen Bestandteil (ab 01.01.2026). Bitte diese zuerst ändern oder löschen.'
    )
    expect(summeCent([{ monatCent: 1 }, { monatCent: 2 }])).toBe(3)
  })
})
