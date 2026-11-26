// QA (PROJ-4): exact boundary dates and amounts of the depreciation rules, one day / one cent on
// either side - the places where a "<" instead of "<=" changes the tax figures.
import { describe, expect, it } from 'vitest'
import { abschreibungsplan, anlageVEuro, type Plan, type PlanEingabe } from './abschreibung.rules'
import { wohnungSchema, leeresFormular, type WohnungFormular } from './wohnung.schema'

const STICHTAG = '2026-11-26'

function plan(teil: Partial<PlanEingabe>): Plan {
  const ergebnis = abschreibungsplan(
    {
      afaModell: 'linear_3',
      sonderAfa: true,
      erwerbsart: 'herstellung',
      uebergang: null,
      fertigstellung: '2030-01-10',
      baujahr: null,
      bmgErrechnetCent: null,
      bmgKostenabrechnungCent: 16_000_000, // 160.000 €
      wohnflaecheHundertstel: 8_000, // 80 m² → 2.000 €/m²
      bauantrag: '2023-01-01',
      baubeginn: null,
      kaufdatum: null,
      verkaufsdatum: null,
      wechseljahr: null,
      eigentumsform: 'allein',
      eigenerAnteilHundertstel: null,
      ...teil,
    },
    STICHTAG
  )
  if (ergebnis.art !== 'plan') throw new Error(`kein Plan: ${JSON.stringify(ergebnis)}`)
  return ergebnis
}

describe('§ 7b periods by application date (AC-15, EC-8)', () => {
  it.each([
    ['2018-08-31', null],
    ['2018-09-01', 16_000_000], // 2.000 €/m² × 80 m²
    ['2021-12-31', 16_000_000],
    ['2022-01-01', null],
    ['2022-12-31', null],
    ['2023-01-01', 16_000_000], // 4.000 €/m² × 80 m² = 320.000 € > BMG → BMG
    ['2029-09-30', 16_000_000],
    ['2029-10-01', null],
  ])('Bauantrag %s → § 7b-BMG %s', (bauantrag, erwartet) => {
    // Old period ends in 2026: start the plan in 2024 so both periods can give Sonder-AfA.
    const p = plan({ bauantrag, fertigstellung: '2024-01-10' })
    expect(p.kopf.sonderBmgCent).toBe(erwartet)
  })

  it('takes the lower of BMG and Höchstwert × area (old period 2.000 €/m²)', () => {
    expect(plan({ bauantrag: '2020-05-01', fertigstellung: '2024-01-10', bmgKostenabrechnungCent: 20_000_000 }).kopf).toMatchObject({
      sonderHoechstwertCent: 16_000_000,
      sonderBmgCent: 16_000_000,
    })
  })
})

describe('construction cost limit: equal is allowed, one cent above is not (AC-16)', () => {
  it.each([
    ['2024-03-01', 41_600_000, 41_600_001], // 5.200 €/m² × 80 m²
    ['2020-03-01', 24_000_000, 24_000_001], // 3.000 €/m² × 80 m²
  ])('Bauantrag %s: %i Cent ok, %i Cent zu hoch', (bauantrag, grenze, darueber) => {
    const basis = { bauantrag, fertigstellung: '2024-06-10' }
    expect(plan({ ...basis, bmgKostenabrechnungCent: grenze }).kopf.sonderBmgCent).not.toBeNull()
    const zuHoch = plan({ ...basis, bmgKostenabrechnungCent: darueber })
    expect(zuHoch.kopf.sonderBmgCent).toBeNull()
    expect(zuHoch.hinweise).toContain('sonder_baukosten_ueberschritten')
  })
})

describe('Sonder-AfA ends 2026 for applications 2018–2021 (AC-15)', () => {
  it('start 2026 → Sonder-AfA only in 2026; start 2027 → none', () => {
    const p = plan({ bauantrag: '2021-12-31', fertigstellung: '2026-02-01', wohnflaecheHundertstel: 10_000 })
    expect(p.zeilen.slice(0, 4).map((z) => z.sonderCent)).toEqual([800_000, null, null, null])
    const spaet = plan({ bauantrag: '2021-12-31', fertigstellung: '2027-01-01', wohnflaecheHundertstel: 10_000 })
    expect(spaet.kopf.sonderBmgCent).toBeNull()
    expect(spaet.hinweise).toContain('sonder_nach_2026')
  })
})

describe('degressive window 1.10.2023–30.9.2029 (AC-24)', () => {
  const kauf = (kaufdatum: string) =>
    plan({
      erwerbsart: 'kauf',
      afaModell: 'degressiv_5a',
      sonderAfa: false,
      bauantrag: null,
      fertigstellung: null,
      baujahr: 2024,
      uebergang: '2024-02-01',
      kaufdatum,
      bmgKostenabrechnungCent: null,
      bmgErrechnetCent: 30_000_000,
    }).hinweise
  const bau = (baubeginn: string) =>
    plan({ afaModell: 'degressiv_5a', sonderAfa: false, bauantrag: null, fertigstellung: '2030-06-01', baubeginn }).hinweise

  it.each([
    ['2023-09-30', true],
    ['2023-10-01', false],
    ['2029-09-30', false],
    ['2029-10-01', true],
  ])('Kaufdatum %s → Hinweis degressiv_kauf: %s', (kaufdatum, hinweis) => {
    expect(kauf(kaufdatum).includes('degressiv_kauf')).toBe(hinweis)
  })

  it.each([
    ['2023-09-30', true],
    ['2023-10-01', false],
    ['2029-09-30', false],
    ['2029-10-01', true],
  ])('Baubeginn %s → Hinweis degressiv_herstellung: %s', (baubeginn, hinweis) => {
    expect(bau(baubeginn).includes('degressiv_herstellung')).toBe(hinweis)
  })
})

describe('Anlage V and own share round up to whole euros (AC-9, AC-18)', () => {
  it.each([
    [0, 0],
    [1, 1],
    [100, 1],
    [101, 2],
    [412_000, 4_120],
    [412_001, 4_121],
  ])('%i Cent → %i €', (cent, euro) => {
    expect(anlageVEuro(cent)).toBe(euro)
  })
})

describe('form rules at their boundaries (AC-3)', () => {
  const schema = wohnungSchema(2026)
  const formular = (teil: Partial<WohnungFormular>): WohnungFormular => ({
    ...leeresFormular(),
    bezeichnung: 'WE 1',
    strasse: 'Straße 1',
    plz: '12345',
    ort: 'Ort',
    ...teil,
  })
  const ok = (teil: Partial<WohnungFormular>) => schema.safeParse(formular(teil)).success

  it('building basis: 0,01 € ok, 0,00 € not', () => {
    expect(ok({ bmgKostenabrechnung: '0,01' })).toBe(true)
    expect(ok({ bmgKostenabrechnung: '0,00' })).toBe(false)
  })

  it('completion date: 1800-01-01 and current year + 3 ok, one day outside not', () => {
    const bauherr = { erwerbsart: 'herstellung' as const }
    expect(ok({ ...bauherr, fertigstellung: '1800-01-01' })).toBe(true)
    expect(ok({ ...bauherr, fertigstellung: '1799-12-31' })).toBe(false)
    expect(ok({ ...bauherr, fertigstellung: '2029-12-31' })).toBe(true)
    expect(ok({ ...bauherr, fertigstellung: '2030-01-01' })).toBe(false)
  })

  it('switch year: first plan year + 1 ok (with § 7b: + 4), one year earlier not', () => {
    const degressiv = { afaModell: 'degressiv_5a' as const, uebergang: '2024-03-01' }
    expect(ok({ ...degressiv, wechseljahr: '2025' })).toBe(true)
    expect(ok({ ...degressiv, wechseljahr: '2024' })).toBe(false)
    const mit7b = { ...degressiv, sonderAfa: true }
    expect(ok({ ...mit7b, wechseljahr: '2028' })).toBe(true)
    expect(ok({ ...mit7b, wechseljahr: '2027' })).toBe(false)
  })

  it('application date equal to the AfA start is allowed, one day later not', () => {
    const kauf = { sonderAfa: true, uebergang: '2024-03-01' }
    expect(ok({ ...kauf, bauantrag: '2024-03-01' })).toBe(true)
    expect(ok({ ...kauf, bauantrag: '2024-03-02' })).toBe(false)
  })
})
