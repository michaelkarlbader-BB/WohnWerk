import { describe, expect, it } from 'vitest'
import {
  MELDUNG,
  alsFormular,
  auftragSchema,
  leeresFormular,
  mietvertragSchema,
  monatLesen,
  type MietvertragFormular,
} from './mietvertrag.schema'

const W = '11111111-1111-4111-8111-111111111111'
const M1 = '22222222-2222-4222-8222-222222222222'
const M2 = '33333333-3333-4333-8333-333333333333'

function formular(teil: Partial<MietvertragFormular> = {}): MietvertragFormular {
  const leer = leeresFormular(W)
  return { ...leer, mieterIds: [M1], mietbeginn: '2024-01-01', kaltmiete: { ...leer.kaltmiete, betrag: '800,00' }, ...teil }
}

/** Field errors as { 'path.to.field': message }. */
function fehler(f: MietvertragFormular): Record<string, string> {
  const ergebnis = mietvertragSchema.safeParse(f)
  if (ergebnis.success) return {}
  return Object.fromEntries(ergebnis.error.issues.map((i) => [i.path.join('.'), i.message]))
}

function eingabe(f: MietvertragFormular) {
  const ergebnis = mietvertragSchema.safeParse(f)
  if (!ergebnis.success) throw new Error(JSON.stringify(ergebnis.error.issues))
  return ergebnis.data
}

describe('required fields (AC-7, AC-8)', () => {
  it('accepts apartment, one tenant, start and base rent', () => {
    expect(fehler(formular())).toEqual({})
  })

  it('names each missing required field', () => {
    const leer = leeresFormular()
    expect(fehler(leer)).toEqual({
      wohnungId: MELDUNG.wohnungFehlt,
      mieterIds: MELDUNG.mieterFehlt,
      mietbeginn: MELDUNG.mietbeginnFehlt,
      'kaltmiete.betrag': MELDUNG.kaltmieteFehlt,
    })
  })

  it('takes 1 to 10 different tenants (AC-11)', () => {
    const ids = Array.from({ length: 11 }, () => crypto.randomUUID())
    expect(fehler(formular({ mieterIds: ids.slice(0, 10) }))).toEqual({})
    expect(fehler(formular({ mieterIds: ids }))).toEqual({ mieterIds: MELDUNG.mieterZuViele })
    expect(fehler(formular({ mieterIds: [M1, M2, M1] }))).toEqual({ mieterIds: MELDUNG.mieterDoppelt })
    expect(fehler(formular({ mieterIds: ['kein-uuid'] }))).toHaveProperty('mieterIds.0')
  })
})

describe('amounts (AC-19)', () => {
  it('reads German notation into whole cents', () => {
    const e = eingabe(
      formular({
        kaltmiete: { id: crypto.randomUUID(), betrag: '1.234,56' },
        betriebskosten: { id: crypto.randomUUID(), betrag: '150', pauschale: true },
        kaution: '2.400,00',
      })
    )
    expect(e.bestandteile.map((b) => [b.art, b.monatCent, b.pauschale])).toEqual([
      ['kaltmiete', 123456, false],
      ['betriebskosten', 15000, true],
    ])
    expect(e.kautionCent).toBe(240000)
  })

  it('rejects a base rent of 0, wrong formats, three decimals and negative values', () => {
    const k = (betrag: string) => fehler(formular({ kaltmiete: { id: crypto.randomUUID(), betrag } }))['kaltmiete.betrag']
    expect(k('0')).toBe(MELDUNG.kaltmieteNull)
    expect(k('0,01')).toBeUndefined()
    expect(k('1,234.5')).toBe(MELDUNG.betragFormat)
    expect(k('1,234')).toBe(MELDUNG.betragStellen)
    expect(k('-5')).toBe(MELDUNG.betragNegativ)
  })

  it('allows 99.999,99 € per month and 999.999,99 € deposit, not a cent more', () => {
    const k = (betrag: string) => fehler(formular({ kaltmiete: { id: crypto.randomUUID(), betrag } }))['kaltmiete.betrag']
    expect(k('99.999,99')).toBeUndefined()
    expect(k('100.000,00')).toBe(MELDUNG.monatZuGross)
    const hk = (betrag: string) =>
      fehler(formular({ heizkosten: { id: crypto.randomUUID(), betrag, pauschale: false } }))['heizkosten.betrag']
    expect(hk('99.999,99')).toBeUndefined()
    expect(hk('100.000,00')).toBe(MELDUNG.monatZuGross)
    expect(hk('0')).toBeUndefined()
    expect(fehler(formular({ kaution: '999.999,99' }))).toEqual({})
    expect(fehler(formular({ kaution: '1.000.000,00' }))).toEqual({ kaution: MELDUNG.kautionZuGross })
    expect(fehler(formular({ kautionZurueck: '1.000.000,00', kautionZurueckAm: '2025-01-01' }))).toEqual({
      kautionZurueck: MELDUNG.kautionZuGross,
    })
  })

  it('drops an empty operating or heating cost position (EC-10)', () => {
    const e = eingabe(formular({ betriebskosten: { id: crypto.randomUUID(), betrag: '', pauschale: true } }))
    expect(e.bestandteile.map((b) => b.art)).toEqual(['kaltmiete'])
  })
})

describe('surcharges (AC-13, AC-21)', () => {
  const z = (bezeichnung: string, betrag: string) => ({ id: crypto.randomUUID(), bezeichnung, betrag })

  it('keeps rows in order, trims names and ignores fully empty rows', () => {
    const e = eingabe(formular({ zuschlaege: [z(' Stellplatz ', '40'), z('', ''), z('Küche', '25,50')] }))
    expect(e.bestandteile.filter((b) => b.art === 'zuschlag').map((b) => [b.bezeichnung, b.monatCent, b.position])).toEqual([
      ['Stellplatz', 4000, 1],
      ['Küche', 2550, 2],
    ])
  })

  it('needs a name with an amount and an amount with a name', () => {
    expect(fehler(formular({ zuschlaege: [z('', '40')] }))).toEqual({ 'zuschlaege.0.bezeichnung': MELDUNG.zuschlagBezeichnungFehlt })
    expect(fehler(formular({ zuschlaege: [z('Stellplatz', '')] }))).toEqual({ 'zuschlaege.0.betrag': MELDUNG.betragFehlt })
    expect(fehler(formular({ zuschlaege: [z('x'.repeat(50), '1')] }))).toEqual({})
    expect(fehler(formular({ zuschlaege: [z('x'.repeat(51), '1')] }))).toEqual({
      'zuschlaege.0.bezeichnung': MELDUNG.zuschlagBezeichnungZuLang,
    })
    expect(fehler(formular({ zuschlaege: [z('Stellplatz', '100.000,00')] }))).toEqual({ 'zuschlaege.0.betrag': MELDUNG.monatZuGross })
  })

  it('takes at most 20 surcharges', () => {
    expect(fehler(formular({ zuschlaege: Array.from({ length: 20 }, () => z('S', '1')) }))).toEqual({})
    expect(fehler(formular({ zuschlaege: Array.from({ length: 21 }, () => z('S', '1')) }))).toEqual({
      zuschlaege: MELDUNG.zuschlaegeZuViele,
    })
  })
})

describe('dates (AC-20)', () => {
  it('rejects invalid dates and an end before the start', () => {
    expect(fehler(formular({ mietbeginn: '2024-02-30' }))).toEqual({ mietbeginn: MELDUNG.datum })
    expect(fehler(formular({ mietende: '2023-12-31' }))).toEqual({ mietende: MELDUNG.mietendeVorBeginn })
    expect(fehler(formular({ mietende: '2024-01-01' }))).toEqual({})
  })

  it('keeps "von mir vermietet ab/bis" within the lease', () => {
    const lauf = { mietende: '2025-12-31' }
    expect(fehler(formular({ ...lauf, vermietetAb: '2023-12-31' }))).toEqual({ vermietetAb: MELDUNG.vermietetAbVorBeginn })
    expect(fehler(formular({ ...lauf, vermietetAb: '2026-01-01' }))).toEqual({ vermietetAb: MELDUNG.vermietetAbNachEnde })
    expect(fehler(formular({ ...lauf, vermietetAb: '2025-12-31', vermietetBis: '2025-12-31' }))).toEqual({})
    expect(fehler(formular({ ...lauf, vermietetBis: '2026-01-01' }))).toEqual({ vermietetBis: MELDUNG.vermietetBisNachEnde })
    expect(fehler(formular({ vermietetAb: '2024-06-01', vermietetBis: '2024-05-31' }))).toEqual({
      vermietetBis: MELDUNG.vermietetBisVorAb,
    })
    expect(fehler(formular({ vermietetBis: '2023-12-31' }))).toEqual({ vermietetBis: MELDUNG.vermietetBisVorBeginn })
  })

  it('rejects a repayment before the receipt of the deposit', () => {
    const k = { kautionErhaltenAm: '2024-01-15', kautionZurueck: '100' }
    expect(fehler(formular({ ...k, kautionZurueckAm: '2024-01-14' }))).toEqual({ kautionZurueckAm: MELDUNG.zurueckVorErhalten })
    expect(fehler(formular({ ...k, kautionZurueckAm: '2024-01-15' }))).toEqual({})
  })
})

describe('index rent (AC-12, AC-22, EC-9)', () => {
  const index = (indexMonat: string, indexStand: string) => formular({ vertragsart: 'index', indexMonat, indexStand })

  it('reads month and index level', () => {
    const e = eingabe(index('10.2023', '117,6'))
    expect([e.indexMonat, e.indexStandZehntel]).toEqual(['2023-10-01', 1176])
    expect(eingabe(index('', '')).indexMonat).toBeNull()
    expect(monatLesen('1.2024')).toBe('2024-01-01')
    expect(monatLesen('13.2024')).toBeNull()
  })

  it('needs both or none and a valid level', () => {
    expect(fehler(index('10.2023', ''))).toEqual({ indexStand: MELDUNG.indexStandFehlt })
    expect(fehler(index('', '117,6'))).toEqual({ indexMonat: MELDUNG.indexMonatFehlt })
    expect(fehler(index('2023-10', '117,6'))).toEqual({ indexMonat: MELDUNG.indexMonatFormat })
    expect(fehler(index('10.2023', '0'))).toEqual({ indexStand: MELDUNG.indexStand })
    expect(fehler(index('10.2023', '117,65'))).toEqual({ indexStand: MELDUNG.indexStand })
    expect(fehler(index('10.2023', '0,1'))).toEqual({})
    expect(fehler(index('10.2023', '9.999,9'))).toEqual({})
    expect(fehler(index('10.2023', '10.000'))).toEqual({ indexStand: MELDUNG.indexStand })
  })

  it('forgets month and level with another contract type (EC-9)', () => {
    const e = eingabe(formular({ vertragsart: 'staffel', indexMonat: '10.2023', indexStand: 'Unsinn' }))
    expect([e.indexMonat, e.indexStandZehntel]).toEqual([null, null])
  })
})

describe('deposit and texts (AC-15, AC-21, AC-23)', () => {
  it('needs repayment date and amount together', () => {
    expect(fehler(formular({ kautionZurueckAm: '2025-01-01' }))).toEqual({ kautionZurueck: MELDUNG.zurueckBetragFehlt })
    expect(fehler(formular({ kautionZurueck: '0' }))).toEqual({ kautionZurueckAm: MELDUNG.zurueckDatumFehlt })
  })

  it('limits account and note, and trims texts (empty = none)', () => {
    expect(fehler(formular({ kautionskonto: 'x'.repeat(200), notiz: 'x'.repeat(1000) }))).toEqual({})
    expect(fehler(formular({ kautionskonto: 'x'.repeat(201) }))).toEqual({ kautionskonto: MELDUNG.kautionskontoZuLang })
    expect(fehler(formular({ notiz: 'x'.repeat(1001) }))).toEqual({ notiz: MELDUNG.notizZuLang })
    const e = eingabe(formular({ kautionskonto: '  Sparkasse  ', notiz: '   ', kautionsart: '' }))
    expect([e.kautionskonto, e.notiz, e.kautionsart]).toEqual(['Sparkasse', null, null])
  })
})

describe('round trip stored → form → stored (AC-38)', () => {
  it('keeps every value and the IDs of the rent items', () => {
    const e = eingabe(
      formular({
        mieterIds: [M2, M1],
        mietende: '2026-12-31',
        vermietetAb: '2024-03-01',
        vermietetBis: '2026-06-30',
        vertragsart: 'index',
        indexMonat: '10.2023',
        indexStand: '117,6',
        betriebskosten: { id: crypto.randomUUID(), betrag: '150', pauschale: true },
        heizkosten: { id: crypto.randomUUID(), betrag: '80', pauschale: false },
        zuschlaege: [{ id: crypto.randomUUID(), bezeichnung: 'Stellplatz', betrag: '40' }],
        kaution: '2.400',
        kautionsart: 'kautionskonto',
        kautionErhaltenAm: '2024-01-15',
        kautionskonto: 'Sparkasse',
        kautionZurueckAm: '2026-07-15',
        kautionZurueck: '2.000',
        notiz: 'Notiz',
      })
    )
    expect(eingabe(alsFormular(e))).toEqual(e)
  })
})

describe('save request', () => {
  it('checks version and ID', () => {
    const gut = { neu: false, id: W, version: 2_147_483_647, werte: {} }
    expect(auftragSchema.safeParse(gut).success).toBe(true)
    expect(auftragSchema.safeParse({ ...gut, version: 2_147_483_648 }).success).toBe(false)
    expect(auftragSchema.safeParse({ ...gut, version: -1 }).success).toBe(false)
    expect(auftragSchema.safeParse({ ...gut, id: 'x' }).success).toBe(false)
  })
})
