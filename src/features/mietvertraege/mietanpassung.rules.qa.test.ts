// QA (PROJ-7): rule edges not covered by mietanpassung.rules.test.ts - item names, base rent,
// index text, the AC-19 message, rounding exactly at half a cent, date edges and EC-4/EC-10.
import { describe, expect, it } from 'vitest'
import {
  ausserhalbZeitraumText,
  gueltigAbPruefen,
  indexText,
  indexVorschlag,
  kaltCent,
  mieteAmTag,
  stichtagFuerListe,
  summeCent,
  teilName,
  vortag,
  type AnpassungKern,
  type MietTeil,
} from './mietanpassung.rules'

const teil = (t: Partial<MietTeil> & Pick<MietTeil, 'id' | 'art'>): MietTeil => ({
  bezeichnung: null,
  monatCent: 0,
  pauschale: false,
  position: 0,
  hinzugefuegtDurch: null,
  ...t,
})

describe('teilName', () => {
  it('names every item kind, with flat-rate variants and the surcharge name', () => {
    expect(teilName(teil({ id: 'k', art: 'kaltmiete' }))).toBe('Kaltmiete')
    expect(teilName(teil({ id: 'b', art: 'betriebskosten' }))).toBe('BK-Vorauszahlung')
    expect(teilName(teil({ id: 'b', art: 'betriebskosten', pauschale: true }))).toBe('BK-Pauschale')
    expect(teilName(teil({ id: 'h', art: 'heizkosten' }))).toBe('HK-Vorauszahlung')
    expect(teilName(teil({ id: 'h', art: 'heizkosten', pauschale: true }))).toBe('HK-Pauschale')
    expect(teilName(teil({ id: 'z', art: 'zuschlag', bezeichnung: 'Stellplatz' }))).toBe('Stellplatz')
    expect(teilName(teil({ id: 'z', art: 'zuschlag' }))).toBe('Zuschlag')
  })
})

describe('kaltCent / summeCent', () => {
  it('returns the base rent or null when there is none; sums all items', () => {
    const teile = [teil({ id: 'b', art: 'betriebskosten', monatCent: 12000 }), teil({ id: 'k', art: 'kaltmiete', monatCent: 65000 })]
    expect(kaltCent(teile)).toBe(65000)
    expect(kaltCent([teil({ id: 'b', art: 'betriebskosten', monatCent: 1 })])).toBeNull()
    expect(summeCent(teile)).toBe(77000)
    expect(summeCent([])).toBe(0)
  })
})

describe('indexText', () => {
  it('shows tenths with one German decimal', () => {
    expect(indexText(1234)).toBe('123,4')
    expect(indexText(1000)).toBe('100,0')
    expect(indexText(5)).toBe('0,5')
  })
})

describe('AC-19 message and boundaries', () => {
  it('uses the exact spec text with both dates', () => {
    expect(ausserhalbZeitraumText('2024-01-01', '2026-12-31')).toBe(
      'Gültig ab muss nach dem Vermietungsbeginn (01.01.2024) und spätestens am Vermietungsende (31.12.2026) liegen.'
    )
  })
  it('rejects the start day itself, accepts the day after and the end day, rejects the day after the end', () => {
    expect(gueltigAbPruefen('2024-01-01', '2024-01-01', '2026-12-31')).not.toBeNull()
    expect(gueltigAbPruefen('2024-01-02', '2024-01-01', '2026-12-31')).toBeNull()
    expect(gueltigAbPruefen('2026-12-31', '2024-01-01', '2026-12-31')).toBeNull()
    expect(gueltigAbPruefen('2027-01-01', '2024-01-01', '2026-12-31')).not.toBeNull()
  })
})

describe('AC-15 rounding', () => {
  it('rounds exactly half a cent up and just below half down (integer math, no float drift)', () => {
    // 1 cent × 15 ÷ 10 = 1.5 → 2 ; 1 × 14 ÷ 10 = 1.4 → 1
    expect(indexVorschlag(1, 15, 10).cent).toBe(2)
    expect(indexVorschlag(1, 14, 10).cent).toBe(1)
    // large amounts: 99.999,99 € × 200,0 ÷ 100,0 stays exact
    expect(indexVorschlag(9999999, 2000, 1000).cent).toBe(19999998)
    // float-prone case: 650,00 × 123,4 ÷ 117,6 = 682,057… → 682,06
    expect(indexVorschlag(65000, 1234, 1176).cent).toBe(68206)
  })
})

describe('date edges', () => {
  it('vortag crosses month, year and leap-day boundaries', () => {
    expect(vortag('2024-03-01')).toBe('2024-02-29')
    expect(vortag('2025-03-01')).toBe('2025-02-28')
    expect(vortag('2025-01-01')).toBe('2024-12-31')
  })
  it('AC-28 reference date: start day = today counts as active; end day = today stays today', () => {
    expect(stichtagFuerListe('2026-11-29', null, '2026-11-29')).toBe('2026-11-29')
    expect(stichtagFuerListe('2026-11-30', null, '2026-11-29')).toBe('2026-11-30')
    expect(stichtagFuerListe('2020-01-01', '2026-11-29', '2026-11-29')).toBe('2026-11-29')
    expect(stichtagFuerListe('2020-01-01', '2026-11-28', '2026-11-29')).toBe('2026-11-28')
  })
})

describe('mieteAmTag edges', () => {
  const KALT = teil({ id: 'kalt', art: 'kaltmiete', monatCent: 65000 })
  const GARTEN = teil({ id: 'garten', art: 'zuschlag', bezeichnung: 'Garten', monatCent: 2000, position: 1 })

  it('EC-10: an item set to 0,00 € stays with 0 cents, unlike "entfällt"', () => {
    const a: AnpassungKern = { id: 'a1', gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: 'garten', neuCent: 0 }] }
    const tag = mieteAmTag([KALT, GARTEN], [a], '2025-01-01')
    expect(tag.map((t) => [t.id, t.monatCent])).toEqual([
      ['kalt', 65000],
      ['garten', 0],
    ])
  })

  it('applies an adjustment from its own day, not the day before', () => {
    const a: AnpassungKern = { id: 'a1', gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: 'kalt', neuCent: 68000 }] }
    expect(mieteAmTag([KALT], [a], '2024-12-31')[0].monatCent).toBe(65000)
    expect(mieteAmTag([KALT], [a], '2025-01-01')[0].monatCent).toBe(68000)
  })

  it('EC-4: a dropped item does not come back through a later amount change', () => {
    const weg: AnpassungKern = { id: 'a1', gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: 'garten', neuCent: null }] }
    const spaeter: AnpassungKern = { id: 'a2', gueltigAb: '2025-06-01', aenderungen: [{ bestandteilId: 'garten', neuCent: 3000 }] }
    expect(mieteAmTag([KALT, GARTEN], [weg, spaeter], '2025-07-01').map((t) => t.id)).toEqual(['kalt'])
  })

  it('an added item joins only from the adding adjustment and is applied in date order regardless of input order', () => {
    const STELL = teil({ id: 'stell', art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 5000, hinzugefuegtDurch: 'a1' })
    const a1: AnpassungKern = { id: 'a1', gueltigAb: '2025-01-01', aenderungen: [] }
    const a2: AnpassungKern = { id: 'a2', gueltigAb: '2025-06-01', aenderungen: [{ bestandteilId: 'stell', neuCent: 5500 }] }
    expect(mieteAmTag([KALT, STELL], [a2, a1], '2024-12-31').map((t) => t.id)).toEqual(['kalt'])
    expect(mieteAmTag([KALT, STELL], [a2, a1], '2025-06-01').map((t) => [t.id, t.monatCent])).toEqual([
      ['kalt', 65000],
      ['stell', 5500],
    ])
  })
})
