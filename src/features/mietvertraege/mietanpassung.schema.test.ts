import { describe, expect, it } from 'vitest'
import { anpassungAuftragSchema, anpassungSchema, MELDUNG, type AnpassungFormular } from './mietanpassung.schema'

const KALT = '11111111-1111-4111-8111-111111111111'
const BK = '22222222-2222-4222-8222-222222222222'
const NEU = '33333333-3333-4333-8333-333333333333'

function formular(teil: Partial<AnpassungFormular> = {}): AnpassungFormular {
  return {
    gueltigAb: '2025-03-01',
    grund: '  Staffelstufe 2 ',
    indexStand: '',
    aenderungen: [
      { bestandteilId: KALT, art: 'kaltmiete', neu: '680,00', entfaellt: false },
      { bestandteilId: BK, art: 'betriebskosten', neu: '', entfaellt: false },
    ],
    hinzu: [],
    ...teil,
  }
}

/** Field path → message of the first issue. */
function fehler(f: AnpassungFormular): Record<string, string> {
  const r = anpassungSchema.safeParse(f)
  if (r.success) return {}
  const ergebnis: Record<string, string> = {}
  for (const i of r.error.issues) ergebnis[i.path.join('.')] ??= i.message
  return ergebnis
}

describe('anpassungSchema', () => {
  it('turns the dialog into cents and tenths, trims and keeps only real changes', () => {
    const r = anpassungSchema.parse(
      formular({
        indexStand: '123,4',
        hinzu: [
          { id: NEU, art: 'zuschlag', bezeichnung: ' Stellplatz ', betrag: '50', pauschale: true },
        ],
      })
    )
    expect(r).toEqual({
      gueltigAb: '2025-03-01',
      grund: 'Staffelstufe 2',
      indexStandZehntel: 1234,
      aenderungen: [{ bestandteilId: KALT, neuCent: 68000 }],
      hinzu: [{ id: NEU, art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 5000, pauschale: false, position: 0 }],
    })
  })

  it('maps "entfällt" to null and keeps 0,00 € as an amount (AC-7, EC-10)', () => {
    const r = anpassungSchema.parse(
      formular({
        aenderungen: [
          { bestandteilId: KALT, art: 'kaltmiete', neu: '', entfaellt: false },
          { bestandteilId: BK, art: 'betriebskosten', neu: '0,00', entfaellt: false },
          { bestandteilId: NEU, art: 'zuschlag', neu: '12', entfaellt: true },
        ],
      })
    )
    expect(r.aenderungen).toEqual([
      { bestandteilId: BK, neuCent: 0 },
      { bestandteilId: NEU, neuCent: null },
    ])
  })

  it('requires Gültig ab, a reason and at least one change (AC-18)', () => {
    expect(fehler(formular({ gueltigAb: '', grund: '   ', aenderungen: [] }))).toEqual({
      gueltigAb: MELDUNG.gueltigAbFehlt,
      grund: MELDUNG.grundFehlt,
      aenderungen: MELDUNG.keineAenderung,
    })
    expect(fehler(formular({ gueltigAb: '2025-02-30' }))).toEqual({ gueltigAb: MELDUNG.datum })
  })

  it('limits the reason to 200 characters after trimming (AC-22)', () => {
    expect(fehler(formular({ grund: ` ${'x'.repeat(200)} ` }))).toEqual({})
    expect(fehler(formular({ grund: 'x'.repeat(201) }))).toEqual({ grund: MELDUNG.grundZuLang })
  })

  it('checks the index level on both sides (AC-22)', () => {
    expect(fehler(formular({ indexStand: '0,1' }))).toEqual({})
    expect(fehler(formular({ indexStand: '9.999,9' }))).toEqual({})
    for (const falsch of ['0', '0,0', '10.000', '123,45', '-1', 'abc']) {
      expect(fehler(formular({ indexStand: falsch })), falsch).toEqual({ indexStand: MELDUNG.indexStand })
    }
  })

  it('checks amounts like the lease does (AC-21)', () => {
    const mit = (neu: string) => formular({ aenderungen: [{ bestandteilId: BK, art: 'betriebskosten', neu, entfaellt: false }] })
    expect(fehler(mit('99.999,99'))).toEqual({})
    expect(fehler(mit('100.000,00'))).toEqual({ 'aenderungen.0.neu': MELDUNG.monatZuGross })
    expect(fehler(mit('1,234'))).toEqual({ 'aenderungen.0.neu': MELDUNG.betragStellen })
    expect(fehler(mit('-5'))).toEqual({ 'aenderungen.0.neu': MELDUNG.betragNegativ })
    expect(fehler(mit('12a'))).toEqual({ 'aenderungen.0.neu': MELDUNG.betragFormat })
  })

  it('keeps the base rent above 0 and never lets it drop (AC-7, AC-21)', () => {
    const kalt = (neu: string, entfaellt = false) => formular({ aenderungen: [{ bestandteilId: KALT, art: 'kaltmiete', neu, entfaellt }] })
    expect(fehler(kalt('0,00'))).toEqual({ 'aenderungen.0.neu': MELDUNG.kaltmieteNull })
    expect(fehler(kalt('', true))).toEqual({ 'aenderungen.0.neu': MELDUNG.kaltmieteEntfaellt })
    expect(fehler(kalt('0,01'))).toEqual({})
  })

  it('checks added items: name 1–50 for surcharges, amount, one BK/HK each, at most 20 (AC-8, AC-22)', () => {
    const zuschlag = (bezeichnung: string, betrag = '10') => ({ id: crypto.randomUUID(), art: 'zuschlag' as const, bezeichnung, betrag, pauschale: false })
    expect(fehler(formular({ aenderungen: [], hinzu: [zuschlag('x'.repeat(50))] }))).toEqual({})
    expect(fehler(formular({ aenderungen: [], hinzu: [zuschlag('x'.repeat(51))] }))).toEqual({ 'hinzu.0.bezeichnung': MELDUNG.bezeichnungZuLang })
    expect(fehler(formular({ aenderungen: [], hinzu: [zuschlag('  ')] }))).toEqual({ 'hinzu.0.bezeichnung': MELDUNG.bezeichnungFehlt })
    expect(fehler(formular({ aenderungen: [], hinzu: [zuschlag('Garage', '')] }))).toEqual({ 'hinzu.0.betrag': MELDUNG.betragFehlt })
    expect(fehler(formular({ aenderungen: [], hinzu: [zuschlag('Garage', '0')] }))).toEqual({})
    const bk = () => ({ id: crypto.randomUUID(), art: 'betriebskosten' as const, bezeichnung: '', betrag: '100', pauschale: true })
    expect(fehler(formular({ aenderungen: [], hinzu: [bk(), bk()] }))).toEqual({ hinzu: MELDUNG.nebenkostenDoppelt })
    expect(anpassungSchema.parse(formular({ aenderungen: [], hinzu: [bk()] })).hinzu[0]).toMatchObject({ bezeichnung: null, pauschale: true })
    expect(fehler(formular({ hinzu: Array.from({ length: 20 }, () => zuschlag('Z')) }))).toEqual({})
    expect(fehler(formular({ hinzu: Array.from({ length: 21 }, () => zuschlag('Z')) }))).toEqual({ hinzu: MELDUNG.zuVieleHinzu })
  })

  it('allows at most 30 changes and every item only once', () => {
    const zeilen = (n: number) => Array.from({ length: n }, () => ({ bestandteilId: crypto.randomUUID(), neu: '1', entfaellt: false }))
    expect(fehler(formular({ aenderungen: zeilen(30) }))).toEqual({})
    expect(fehler(formular({ aenderungen: zeilen(31) }))).toEqual({ aenderungen: MELDUNG.zuVieleAenderungen })
    const doppelt = [
      { bestandteilId: BK, neu: '1', entfaellt: false },
      { bestandteilId: BK, neu: '2', entfaellt: false },
    ]
    expect(fehler(formular({ aenderungen: doppelt }))).toEqual({ aenderungen: MELDUNG.doppelt })
  })
})

describe('anpassungAuftragSchema', () => {
  it('accepts a request with UUIDs and a version in range', () => {
    const auftrag = { neu: true, id: NEU, vertragId: KALT, version: 0, werte: {} }
    expect(anpassungAuftragSchema.safeParse(auftrag).success).toBe(true)
    expect(anpassungAuftragSchema.safeParse({ ...auftrag, id: 'x' }).success).toBe(false)
    expect(anpassungAuftragSchema.safeParse({ ...auftrag, vertragId: 'x' }).success).toBe(false)
    expect(anpassungAuftragSchema.safeParse({ ...auftrag, version: -1 }).success).toBe(false)
    expect(anpassungAuftragSchema.safeParse({ ...auftrag, version: 2_147_483_648 }).success).toBe(false)
  })
})
