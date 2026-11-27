/**
 * Boundary values of the apartment rules (written by /qa PROJ-3).
 * Complements wohnung.schema.test.ts / wohnung.rules.test.ts: exact limits on both sides,
 * number formats a user may type, and the co-owner sum with an invalid entry.
 * Expected messages are literals on purpose - not imported from the module under test.
 */
import { describe, expect, it } from 'vitest'
import {
  abrechnungSchema,
  leeresFormular,
  wohnungSchema,
  type WohnungFormular,
} from './wohnung.schema'
import { bemessungsgrundlageCent } from './wohnung.rules'
import { dezimalLesen } from '@/lib/betrag-datum.rules'

const JAHR = 2026
const schema = wohnungSchema(JAHR)
const ID1 = '11111111-1111-4111-8111-111111111111'
const ID2 = '22222222-2222-4222-8222-222222222222'

function formular(teil: Partial<WohnungFormular> = {}): WohnungFormular {
  return { ...leeresFormular(), bezeichnung: 'WE 1', strasse: 'Weg 1', plz: '10115', ort: 'Berlin', ...teil }
}

function fehler(werte: WohnungFormular): Record<string, string> {
  const ergebnis = schema.safeParse(werte)
  if (ergebnis.success) return {}
  const liste: Record<string, string> = {}
  for (const issue of ergebnis.error.issues) liste[issue.path.join('.')] ??= issue.message
  return liste
}

function gespeichert(werte: WohnungFormular) {
  const ergebnis = schema.safeParse(werte)
  if (!ergebnis.success) throw new Error(JSON.stringify(ergebnis.error.issues))
  return ergebnis.data
}

describe('number formats a user may type (AC-19)', () => {
  it('reads thousands separators only in groups of three', () => {
    expect(dezimalLesen('1.000.000,00', 2)).toEqual({ ok: true, wert: 100000000 })
    expect(dezimalLesen('1.23,40', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('1.2345', 2)).toEqual({ ok: false, fehler: 'format' })
  })

  it('rejects a decimal comma without digits in front or behind', () => {
    expect(dezimalLesen(',5', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('5,', 2)).toEqual({ ok: false, fehler: 'format' })
  })

  it('treats "-0" as zero, not as negative', () => {
    expect(dezimalLesen('-0,00', 2)).toEqual({ ok: true, wert: 0 })
  })

  it('rejects numbers beyond the safe integer range instead of rounding them', () => {
    expect(dezimalLesen('99999999999999999', 2)).toEqual({ ok: false, fehler: 'format' })
  })
})

describe('amount upper limit (≈ 1 Mrd. €)', () => {
  it('accepts 999.999.999,99 € and rejects one cent more', () => {
    expect(gespeichert(formular({ kaufpreis: '999.999.999,99' })).kaufpreisCent).toBe(99999999999)
    expect(fehler(formular({ kaufpreis: '1.000.000.000,00' }))).toEqual({ kaufpreis: 'Der Betrag ist zu groß.' })
  })
})

describe('area and rooms at their limits (AC-20)', () => {
  it('accepts 0,01 and 1.000,00 m², rejects 1.000,01 m²', () => {
    expect(gespeichert(formular({ wohnflaeche: '0,01' })).wohnflaecheHundertstel).toBe(1)
    expect(gespeichert(formular({ wohnflaeche: '1.000,00' })).wohnflaecheHundertstel).toBe(100000)
    expect(fehler(formular({ wohnflaeche: '1.000,01' }))).toHaveProperty('wohnflaeche')
    expect(fehler(formular({ wohnflaeche: '-1' }))).toHaveProperty('wohnflaeche')
  })

  it('accepts 20 rooms, rejects 20,5 and 0', () => {
    expect(gespeichert(formular({ zimmer: '20' })).zimmerZehntel).toBe(200)
    expect(fehler(formular({ zimmer: '20,5' }))).toHaveProperty('zimmer')
    expect(fehler(formular({ zimmer: '0' }))).toHaveProperty('zimmer')
    expect(fehler(formular({ zimmer: '2,55' }))).toEqual({ zimmer: 'Höchstens 1 Nachkommastelle.' })
  })
})

describe('land share at its limits (AC-21)', () => {
  it('accepts 0 % and 99,99 %, rejects 100 %', () => {
    expect(gespeichert(formular({ grundanteilArt: 'prozent', grundanteil: '0' })).grundanteilHundertstel).toBe(0)
    expect(gespeichert(formular({ grundanteilArt: 'prozent', grundanteil: '99,99' })).grundanteilHundertstel).toBe(9999)
    expect(fehler(formular({ grundanteilArt: 'prozent', grundanteil: '100' }))).toHaveProperty('grundanteil')
  })

  it('accepts a land share one cent below the price, rejects one equal to the price', () => {
    const preis = { kaufpreis: '200.000,00', grundanteilArt: 'euro' as const }
    expect(gespeichert(formular({ ...preis, grundanteil: '199.999,99' })).grundanteilCent).toBe(19999999)
    expect(fehler(formular({ ...preis, grundanteil: '200.000,00' }))).toEqual({
      grundanteil: 'Der Anteil Grund und Boden muss kleiner als der Kaufpreis sein.',
    })
  })
})

describe('dates on the same day (AC-22)', () => {
  it('allows handover and sale on the purchase day', () => {
    const w = gespeichert(formular({ kaufdatum: '2020-05-01', uebergang: '2020-05-01', verkaufsdatum: '2020-05-01' }))
    expect([w.kaufdatum, w.uebergang, w.verkaufsdatum]).toEqual(['2020-05-01', '2020-05-01', '2020-05-01'])
  })

  it('rejects a 29 February outside a leap year, accepts it in one', () => {
    expect(fehler(formular({ kaufdatum: '2023-02-29' }))).toHaveProperty('kaufdatum')
    expect(gespeichert(formular({ kaufdatum: '2024-02-29' })).kaufdatum).toBe('2024-02-29')
  })

  it('checks the year of construction at both ends', () => {
    expect(gespeichert(formular({ baujahr: '1800' })).baujahr).toBe(1800)
    expect(gespeichert(formular({ baujahr: String(JAHR + 3) })).baujahr).toBe(JAHR + 3)
    expect(fehler(formular({ baujahr: '1799' }))).toHaveProperty('baujahr')
    expect(fehler(formular({ baujahr: String(JAHR + 4) }))).toHaveProperty('baujahr')
    expect(fehler(formular({ baujahr: '20a0' }))).toHaveProperty('baujahr')
  })
})

describe('settlement year (design.md → Jahresabrechnung)', () => {
  const abrechnung = abrechnungSchema(JAHR)
  const eintrag = (jahr: string) => ({
    id: ID1,
    jahr,
    ergebnis: 'nachzahlung' as const,
    betrag: '0',
    zahlungsdatum: '',
    ruecklage: '',
    umlagefaehig: '',
  })

  it('accepts 1990 and the next year, rejects 1989 and two years ahead', () => {
    expect(abrechnung.safeParse(eintrag('1990')).success).toBe(true)
    expect(abrechnung.safeParse(eintrag(String(JAHR + 1))).success).toBe(true)
    expect(abrechnung.safeParse(eintrag('1989')).success).toBe(false)
    expect(abrechnung.safeParse(eintrag(String(JAHR + 2))).success).toBe(false)
  })

  it('rejects an unknown result', () => {
    expect(abrechnung.safeParse({ ...eintrag('2024'), ergebnis: 'erstattung' }).success).toBe(false)
  })
})

describe('co-ownership sum (AC-24)', () => {
  const mit = (eigen: string, anteile: string[]) =>
    formular({
      eigentumsform: 'mit',
      eigenerAnteil: eigen,
      miteigentuemer: anteile.map((anteil, i) => ({ id: [ID1, ID2][i], name: `Person ${i + 1}`, anteil })),
    })

  it('adds shares with decimals exactly (33,33 + 33,33 + 33,34)', () => {
    expect(gespeichert(mit('33,33', ['33,33', '33,34'])).eigenerAnteilHundertstel).toBe(3333)
  })

  it('reports the current sum with decimals', () => {
    expect(fehler(mit('50', ['49,99']))).toEqual({
      miteigentuemer: 'Die Anteile ergeben zusammen 99,99 % statt 100 %.',
    })
  })

  it('reports the invalid co-owner share instead of a misleading sum', () => {
    const f = fehler(mit('50', ['abc']))
    expect(f).toHaveProperty(['miteigentuemer.0.anteil'])
    expect(f).not.toHaveProperty('miteigentuemer')
  })

  it('rejects co-ownership with an own share of 100 %', () => {
    expect(fehler(mit('100', []))).toHaveProperty('eigenerAnteil')
  })
})

describe('building basis with a land share in € (AC-14)', () => {
  it('scales the incidental costs with the same land quota and rounds half up', () => {
    // (100.000,00 + 10.000,00) × (1 − 25.000/100.000) = 82.500,00 €
    expect(
      bemessungsgrundlageCent({
        kaufpreisCent: 10_000_000,
        nebenkostenCent: 1_000_000,
        grundanteilArt: 'euro',
        grundanteilCent: 2_500_000,
        grundanteilHundertstel: null,
      })
    ).toBe(8_250_000)
    // (3,00 + 0) × (1 − 1/3) = 2,00 € exactly
    expect(
      bemessungsgrundlageCent({
        kaufpreisCent: 300,
        nebenkostenCent: null,
        grundanteilArt: 'euro',
        grundanteilCent: 100,
        grundanteilHundertstel: null,
      })
    ).toBe(200)
  })

  it('is the full amount for a land share of 0 %', () => {
    expect(
      bemessungsgrundlageCent({
        kaufpreisCent: 12_345_678,
        nebenkostenCent: 11,
        grundanteilArt: 'prozent',
        grundanteilCent: null,
        grundanteilHundertstel: 0,
      })
    ).toBe(12_345_689)
  })
})
