import { describe, expect, it } from 'vitest'
import {
  abschreibungsplan,
  anlageVEuro,
  euroGanzText,
  FEHLT,
  HINWEIS_TEXT,
  MAX_PLANJAHRE,
  nutzungsdauer,
  type Plan,
  type PlanEingabe,
  type PlanErgebnis,
} from './abschreibung.rules'

const STICHTAG = '2026-11-26'

function eingabe(teil: Partial<PlanEingabe> = {}): PlanEingabe {
  return {
    afaModell: 'linear_2',
    sonderAfa: false,
    erwerbsart: 'kauf',
    uebergang: '2020-01-15',
    fertigstellung: null,
    baujahr: 1990,
    bmgErrechnetCent: 20_000_000,
    bmgKostenabrechnungCent: null,
    wohnflaecheHundertstel: 6_000,
    bauantrag: null,
    baubeginn: null,
    kaufdatum: '2019-12-01',
    verkaufsdatum: null,
    wechseljahr: null,
    eigentumsform: 'allein',
    eigenerAnteilHundertstel: null,
    ...teil,
  }
}

function plan(e: PlanEingabe, stichtag = STICHTAG): Plan {
  const ergebnis: PlanErgebnis = abschreibungsplan(e, stichtag)
  if (ergebnis.art !== 'plan') throw new Error(`kein Plan: ${JSON.stringify(ergebnis)}`)
  return ergebnis
}

const zeile = (p: Plan, jahr: number) => {
  const z = p.zeilen.find((x) => x.jahr === jahr)
  if (!z) throw new Error(`keine Zeile ${jahr}`)
  return z
}

/** BMF rounds to whole euros: 1 € tolerance per year (design.md → Qualität). */
const ungefaehr = (cent: number, euro: number) => expect(Math.abs(cent - euro * 100)).toBeLessThanOrEqual(100)

function summeGleichBmg(p: Plan) {
  const summe = p.zeilen.reduce((s, z) => s + z.summeCent, 0)
  expect(summe).toBe(p.kopf.bmgCent)
  expect(p.zeilen.at(-1)!.restwertCent).toBe(0)
  for (const z of p.zeilen) {
    expect(z.afaCent).toBeGreaterThanOrEqual(0)
    expect(z.sonderCent ?? 0).toBeGreaterThanOrEqual(0)
    expect(z.restwertCent).toBeGreaterThanOrEqual(0)
  }
}

describe('BMF-Schreiben 21.05.2025, Beispiel 7 (AC-14, AC-15)', () => {
  // Beispiele 4–6: förderfähige HK 807.500 €, 323 m², 2.500 €/m² → § 7b-BMG 2.000 € × 323 = 646.000 €.
  const bauherr = {
    erwerbsart: 'herstellung' as const,
    uebergang: null,
    kaufdatum: null,
    bmgErrechnetCent: null,
    bmgKostenabrechnungCent: 80_750_000,
    wohnflaecheHundertstel: 32_300,
    sonderAfa: true,
  }

  it('Teil 1: linear 2 %, § 7b in Jahr 1–4, ab Jahr 5 Restwert ÷ 46 = 13.342 €', () => {
    const p = plan(
      eingabe({ ...bauherr, afaModell: 'linear_2', fertigstellung: '2021-01-15', baujahr: 2021, bauantrag: '2020-05-04' })
    )
    expect(p.kopf.sonderBmgCent).toBe(64_600_000)
    expect(p.kopf.sonderHoechstwertCent).toBe(64_600_000)
    for (const jahr of [2021, 2022, 2023, 2024]) {
      expect(zeile(p, jahr).afaCent).toBe(1_615_000)
      expect(zeile(p, jahr).sonderCent).toBe(3_230_000)
      expect(zeile(p, jahr).summeCent).toBe(4_845_000)
    }
    expect(zeile(p, 2024).restwertCent).toBe(61_370_000)
    ungefaehr(zeile(p, 2025).afaCent, 13_342)
    expect(zeile(p, 2025).sonderCent).toBeNull()
    expect(zeile(p, 2030).afaCent).toBe(zeile(p, 2025).afaCent)
    summeGleichBmg(p)
  })

  it('Teil 2: Fertigstellung 2026, Bauantrag 2018–2021 → § 7b nur 2026, ab Jahr 5 Restwert ÷ 29 = 23.390 €', () => {
    const p = plan(
      eingabe({ ...bauherr, afaModell: 'linear_3', fertigstellung: '2026-01-20', baujahr: 2026, bauantrag: '2021-03-01' })
    )
    expect(zeile(p, 2026).sonderCent).toBe(3_230_000)
    for (const jahr of [2027, 2028, 2029]) expect(zeile(p, jahr).sonderCent).toBeNull()
    for (const jahr of [2026, 2027, 2028, 2029]) expect(zeile(p, jahr).afaCent).toBe(2_422_500)
    expect(zeile(p, 2029).restwertCent).toBe(67_830_000)
    ungefaehr(zeile(p, 2030).afaCent, 23_390)
    summeGleichBmg(p)
  })

  it('Teil 3: degressiv + § 7b – Jahr 4 = 42.869 €, Jahr 5 = 30.725 €', () => {
    const p = plan(
      eingabe({
        ...bauherr,
        afaModell: 'degressiv_5a',
        fertigstellung: '2025-01-01',
        baujahr: 2025,
        bauantrag: '2023-06-01',
        baubeginn: '2023-11-02',
        bmgKostenabrechnungCent: 100_000_000,
        wohnflaecheHundertstel: 25_000,
      })
    )
    expect(p.kopf.sonderBmgCent).toBe(100_000_000)
    const erwartet = [50_000, 47_500, 45_125, 42_869]
    erwartet.forEach((euro, i) => {
      ungefaehr(zeile(p, 2025 + i).afaCent, euro)
      expect(zeile(p, 2025 + i).sonderCent).toBe(5_000_000)
    })
    ungefaehr(zeile(p, 2028).restwertCent, 614_506)
    ungefaehr(zeile(p, 2029).afaCent, 30_725)
    expect(zeile(p, 2029).sonderCent).toBeNull()
    // degressive continues on the full rest from year 6 on
    expect(zeile(p, 2030).afaCent).toBe(Math.round(zeile(p, 2029).restwertCent / 20))
  })
})

describe('Grundlagen (AC-5 … AC-9)', () => {
  it('AC-5: Kauf beginnt im Übergangsmonat, Herstellung im Fertigstellungsmonat', () => {
    expect(plan(eingabe({ uebergang: '2022-07-31' })).zeilen[0]).toMatchObject({ jahr: 2022, monate: 6 })
    const h = plan(
      eingabe({ erwerbsart: 'herstellung', fertigstellung: '2023-10-01', bmgKostenabrechnungCent: 12_000_000 })
    )
    expect(h.kopf.afaBeginn).toBe('2023-10-01')
    expect(h.zeilen[0]).toMatchObject({ jahr: 2023, monate: 3 })
  })

  it('AC-6: Wert laut Kostenabrechnung vor errechnetem Wert; Herkunft im Kopf', () => {
    expect(plan(eingabe()).kopf).toMatchObject({ bmgCent: 20_000_000, bmgHerkunft: 'errechnet' })
    expect(plan(eingabe({ bmgKostenabrechnungCent: 19_000_000 })).kopf).toMatchObject({
      bmgCent: 19_000_000,
      bmgHerkunft: 'kostenabrechnung',
    })
  })

  it('AC-7: Teiljahr = Jahresbetrag × Monate ÷ 12', () => {
    // 3 % von 200.000 € = 6.000 €; ab August → 5 Monate = 2.500 €
    const p = plan(eingabe({ afaModell: 'linear_3', uebergang: '2024-08-01' }))
    expect(p.zeilen[0]).toMatchObject({ monate: 5, afaCent: 250_000 })
    expect(p.zeilen[1]).toMatchObject({ monate: 12, afaCent: 600_000 })
  })

  it('AC-8: kaufmännisch auf Cent, Restwert = BMG − Summe', () => {
    // 2 % von 1.234,57 € = 24,6914 € → 24,69 €; 2,5 % → 30,86425 → 30,86 €
    const p = plan(eingabe({ bmgErrechnetCent: 123_457 }))
    expect(p.zeilen[1].afaCent).toBe(2_469)
    expect(plan(eingabe({ afaModell: 'linear_2_5', bmgErrechnetCent: 123_457 })).zeilen[1].afaCent).toBe(3_086)
    let rest = 123_457
    for (const z of p.zeilen) {
      rest -= z.summeCent
      expect(z.restwertCent).toBe(rest)
    }
  })

  it('AC-9: Anlage V aufgerundet auf volle Euro', () => {
    expect(anlageVEuro(412_001)).toBe(4_121)
    expect(anlageVEuro(412_000)).toBe(4_120)
    expect(anlageVEuro(0)).toBe(0)
    expect(euroGanzText(4_121)).toBe('4.121 €')
    expect(plan(eingabe({ bmgErrechnetCent: 123_457 })).zeilen[1].anlageVEuro).toBe(25)
  })
})

describe('Modelle (AC-10 … AC-13)', () => {
  it.each([
    ['linear_2', 50],
    ['linear_2_5', 40],
    ['linear_3', 33],
  ] as const)('AC-10: %s endet genau bei 0 nach Nutzungsdauer', (afaModell, nd) => {
    const p = plan(eingabe({ afaModell, uebergang: '2020-01-01' }))
    summeGleichBmg(p)
    // 3 % × 33 = 99 % → ein 34. Jahr mit dem Rest
    expect(p.zeilen.length).toBe(afaModell === 'linear_3' ? 34 : nd)
    expect(p.zeilen.at(-1)!.afaCent).toBeLessThanOrEqual(p.zeilen[0].afaCent)
  })

  it('AC-11: degressiv 5 % vom Restwert des Vorjahres, erstes Jahr zeitanteilig', () => {
    const p = plan(eingabe({ afaModell: 'degressiv_5a', uebergang: '2024-04-01', baujahr: 2024 }))
    expect(p.zeilen[0]).toMatchObject({ monate: 9, afaCent: 750_000 }) // 5 % × 200.000 × 9/12
    expect(p.zeilen[1].afaCent).toBe(Math.round(p.zeilen[0].restwertCent / 20))
    expect(p.zeilen[2].afaCent).toBe(Math.round(p.zeilen[1].restwertCent / 20))
  })

  it('AC-12: Wechsel in Jahr 15 bei ND 33 – gleiche Beträge = Restwert ÷ 19, endet bei 0', () => {
    const p = plan(eingabe({ afaModell: 'degressiv_5a', uebergang: '2024-01-01', baujahr: 2024, wechseljahr: 2038 }))
    const w = zeile(p, 2038)
    expect(w.planjahr).toBe(15)
    expect(w.linearAb).toBe(true)
    expect(p.zeilen.filter((z) => z.linearAb)).toHaveLength(1)
    expect(w.afaCent).toBe(Math.round(zeile(p, 2037).restwertCent / 19))
    expect(zeile(p, 2045).afaCent).toBe(w.afaCent)
    expect(p.zeilen.at(-1)!.jahr).toBe(2056) // 2038 + 19 − 1
    summeGleichBmg(p)
    expect(p.vorschlagWechseljahr).toBeNull()
  })

  it('AC-13: Vorschlag = erstes Jahr mit Restnutzungsdauer < 20; bei § 7b frühestens Jahr 5', () => {
    expect(plan(eingabe({ afaModell: 'degressiv_5a', uebergang: '2024-05-01', baujahr: 2024 })).vorschlagWechseljahr).toBe(2038)
    // Fertigstellung 2000 → ND 50 → Planjahr 32
    expect(plan(eingabe({ afaModell: 'degressiv_5a', uebergang: '2024-05-01', baujahr: 2000 })).vorschlagWechseljahr).toBe(2055)
    expect(nutzungsdauer('degressiv_5a', 1900)).toBe(40)
    expect(nutzungsdauer('degressiv_5a', null)).toBe(33)
    // Verkauf vor dem Vorschlagsjahr → kein Vorschlag
    expect(
      plan(eingabe({ afaModell: 'degressiv_5a', uebergang: '2024-05-01', baujahr: 2024, verkaufsdatum: '2030-06-30' }))
        .vorschlagWechseljahr
    ).toBeNull()
  })

  it('degressiv ohne Wechsel endet spätestens nach 120 Jahren', () => {
    const p = plan(eingabe({ afaModell: 'degressiv_5a', uebergang: '2024-01-01', baujahr: 2024 }))
    expect(p.zeilen).toHaveLength(MAX_PLANJAHRE)
    expect(p.zeilen.at(-1)!.restwertCent).toBeGreaterThan(0)
  })
})

describe('Sonder-AfA § 7b (AC-14 … AC-16)', () => {
  const neubau = {
    erwerbsart: 'herstellung' as const,
    fertigstellung: '2025-06-15',
    baujahr: 2025,
    afaModell: 'linear_3' as const,
    sonderAfa: true,
    bauantrag: '2023-03-01',
    bmgKostenabrechnungCent: 30_000_000, // 300.000 €
    wohnflaecheHundertstel: 7_000, // 70 m² → 4.286 €/m²
  }

  it('AC-14: volle 5 % ohne Zwölftelung im anteiligen ersten Jahr; Höchstwert 4.000 €/m²', () => {
    const p = plan(eingabe(neubau))
    expect(p.kopf.sonderHoechstwertCent).toBe(28_000_000)
    expect(p.kopf.sonderBmgCent).toBe(28_000_000)
    expect(p.zeilen[0]).toMatchObject({ monate: 7, sonderCent: 1_400_000, afaCent: 525_000 })
    expect(p.zeilen.slice(0, 4).every((z) => z.sonderCent === 1_400_000)).toBe(true)
    expect(p.zeilen[4].sonderCent).toBeNull()
    summeGleichBmg(p)
  })

  it('AC-14: Verkauf im Jahr 3 beendet die Sonder-AfA mit dem Verkaufsjahr', () => {
    const p = plan(eingabe({ ...neubau, verkaufsdatum: '2027-02-10' }))
    expect(p.zeilen.map((z) => z.jahr)).toEqual([2025, 2026, 2027])
    expect(p.zeilen[2]).toMatchObject({ monate: 2, sonderCent: 1_400_000 })
  })

  it.each([
    ['Bauantrag fehlt', { bauantrag: null }],
    ['Wohnfläche fehlt', { wohnflaecheHundertstel: null }],
    ['Bauantrag 2022', { bauantrag: '2022-06-01' }],
    ['Bauantrag vor 1.9.2018', { bauantrag: '2018-08-31' }],
    ['Baukostenobergrenze überschritten', { wohnflaecheHundertstel: 5_000 }], // 6.000 €/m² > 5.200
    ['Bauantrag 2018–2021 und Beginn nach 2026', { bauantrag: '2021-05-01', fertigstellung: '2027-03-01', wohnflaecheHundertstel: 11_000 }],
  ])('AC-16: %s → keine Sonder-AfA, reguläre AfA trotzdem', (_, teil) => {
    const p = plan(eingabe({ ...neubau, ...teil }))
    expect(p.kopf.sonderBmgCent).toBeNull()
    expect(p.zeilen.every((z) => z.sonderCent === null)).toBe(true)
    expect(p.zeilen[1].afaCent).toBe(900_000)
    summeGleichBmg(p)
  })

  it('AC-15: Grenzen 2018–2021 – 3.000 €/m² Obergrenze, 2.000 €/m² Höchstwert', () => {
    const alt = { ...neubau, fertigstellung: '2024-01-10', bauantrag: '2021-12-31', bmgKostenabrechnungCent: 21_000_000 }
    expect(plan(eingabe(alt)).kopf.sonderBmgCent).toBe(14_000_000) // 3.000 €/m² genau an der Grenze
    expect(plan(eingabe({ ...alt, bmgKostenabrechnungCent: 21_000_001 })).kopf.sonderBmgCent).toBeNull()
    // Sonder-AfA nur 2024–2026, Begünstigungszeitraum bleibt 4 Jahre
    const p = plan(eingabe(alt))
    expect(p.zeilen.slice(0, 4).map((z) => z.sonderCent)).toEqual([700_000, 700_000, 700_000, null])
    expect(p.zeilen[4].afaCent).toBe(Math.round(p.zeilen[3].restwertCent / 29))
  })
})

describe('Verkauf, Miteigentum, Anzeige (AC-17 … AC-20)', () => {
  it('AC-17: endet im Verkaufsjahr mit AfA bis einschließlich Verkaufsmonat', () => {
    const p = plan(eingabe({ verkaufsdatum: '2025-09-01' }))
    expect(p.zeilen.at(-1)).toMatchObject({ jahr: 2025, monate: 9, afaCent: 300_000 })
    expect(p.zeilen.at(-1)!.restwertCent).toBe(20_000_000 - p.zeilen.reduce((s, z) => s + z.summeCent, 0))
  })

  it('AC-18: Spalte „mein Anteil“ nur bei Miteigentum', () => {
    expect(plan(eingabe()).zeilen[1].anteilCent).toBeNull()
    const p = plan(eingabe({ eigentumsform: 'mit', eigenerAnteilHundertstel: 3_333, bmgErrechnetCent: 20_000_100 }))
    // Summe 4.000,02 € × 33,33 % = 1.333,2067 → 1.333,21 €, Anlage V 1.334 €
    expect(p.zeilen[1]).toMatchObject({ summeCent: 400_002, anteilCent: 133_321, anteilAnlageVEuro: 1_334 })
    expect(p.kopf.anteilHundertstel).toBe(3_333)
  })

  it('AC-19, AC-20: bisher abgeschrieben bis Ende Vorjahr, aktuelles Jahr, geplante Jahre', () => {
    const p = plan(eingabe())
    expect(p.bisherBisJahr).toBe(2025)
    expect(p.bisherCent).toBe(6 * 400_000) // 2020–2025
    expect(zeile(p, 2026)).toMatchObject({ aktuell: true, geplant: false })
    expect(zeile(p, 2025)).toMatchObject({ aktuell: false, geplant: false })
    expect(zeile(p, 2027)).toMatchObject({ aktuell: false, geplant: true })
  })
})

describe('Fehlende Angaben und Grenzfälle (AC-22, EC-1 … EC-7)', () => {
  it('AC-22: nennt die fehlenden Angaben je Erwerbsart', () => {
    expect(abschreibungsplan(eingabe({ afaModell: null, uebergang: null, bmgErrechnetCent: null }), STICHTAG)).toEqual({
      art: 'fehlt',
      felder: [FEHLT.afaModell, FEHLT.uebergang, FEHLT.bmgKauf],
    })
    // Herstellung: errechneter Wert zählt nicht, Fertigstellung statt Übergang
    expect(abschreibungsplan(eingabe({ erwerbsart: 'herstellung' }), STICHTAG)).toEqual({
      art: 'fehlt',
      felder: [FEHLT.fertigstellung, FEHLT.bmgHerstellung],
    })
  })

  it('EC-1: Beginn in der Zukunft – alles geplant, bisher 0,00 €', () => {
    const p = plan(eingabe({ uebergang: '2027-03-01' }))
    expect(p.zeilen.every((z) => z.geplant)).toBe(true)
    expect(p.bisherCent).toBe(0)
  })

  it('EC-2: Verkauf im Beginnjahr – genau eine Zeile, § 7b volle 5 %', () => {
    const p = plan(
      eingabe({
        erwerbsart: 'herstellung',
        fertigstellung: '2024-03-01',
        baujahr: 2024,
        afaModell: 'linear_3',
        sonderAfa: true,
        bauantrag: '2023-02-01',
        bmgKostenabrechnungCent: 24_000_000,
        verkaufsdatum: '2024-10-31',
      })
    )
    expect(p.zeilen).toHaveLength(1)
    expect(p.zeilen[0]).toMatchObject({ monate: 8, afaCent: 480_000, sonderCent: 1_200_000 })
  })

  it('EC-3: Verkauf vor AfA-Beginn', () => {
    expect(abschreibungsplan(eingabe({ verkaufsdatum: '2020-01-14' }), STICHTAG)).toEqual({ art: 'verkauf_vor_beginn' })
  })

  it('EC-4: Wechseljahr nach dem Verkauf – durchgehend degressiv', () => {
    const p = plan(
      eingabe({ afaModell: 'degressiv_5a', uebergang: '2024-01-01', wechseljahr: 2040, verkaufsdatum: '2035-05-31' })
    )
    expect(p.zeilen.some((z) => z.linearAb)).toBe(false)
    expect(zeile(p, 2035).afaCent).toBe(Math.round((zeile(p, 2034).restwertCent * 5) / 240))
  })

  it.each([1, 100])('EC-6: sehr kleine BMG (%i Cent) – keine negativen Werte, endet bei 0', (cent) => {
    for (const afaModell of ['linear_2', 'linear_3', 'degressiv_5a'] as const) {
      const p = plan(eingabe({ afaModell, bmgErrechnetCent: cent }))
      summeGleichBmg(p)
    }
  })

  it('EC-5, EC-7: rechnet bei jeder Eingabe neu, auch rückwirkend', () => {
    const a = plan(eingabe({ afaModell: 'linear_2' }))
    const b = plan(eingabe({ afaModell: 'linear_3' }))
    expect(zeile(a, 2021).afaCent).toBe(400_000)
    expect(zeile(b, 2021).afaCent).toBe(600_000)
  })
})

describe('Plausibilitätshinweise (AC-16, AC-24, AC-25, EC-4, EC-8)', () => {
  const hinweise = (teil: Partial<PlanEingabe>) => plan(eingabe(teil)).hinweise

  // Ausgangsfall ohne jeden Hinweis: Kauf eines Altbaus 1990, linear 2 %.
  it('ein stimmiger Fall hat keine Hinweise', () => {
    expect(hinweise({})).toEqual([])
  })

  it.each([
    ['satz_3_vor_2023', { afaModell: 'linear_3', baujahr: 2022, uebergang: '2022-05-01' }, { afaModell: 'linear_3', baujahr: 2023, uebergang: '2023-05-01' }],
    ['satz_2_vor_1925', { baujahr: 1924 }, { baujahr: 1925 }],
    ['satz_2_5_ab_1925', { afaModell: 'linear_2_5', baujahr: 1925 }, { afaModell: 'linear_2_5', baujahr: 1924 }],
    [
      'degressiv_kauf',
      { afaModell: 'degressiv_5a', baujahr: 2024, uebergang: '2025-02-01', kaufdatum: '2024-12-01' },
      { afaModell: 'degressiv_5a', baujahr: 2024, uebergang: '2024-11-01', kaufdatum: '2024-06-01' },
    ],
    [
      'degressiv_kauf',
      { afaModell: 'degressiv_5a', baujahr: 2023, uebergang: '2023-12-01', kaufdatum: '2023-09-30' },
      { afaModell: 'degressiv_5a', baujahr: 2023, uebergang: '2023-12-01', kaufdatum: '2023-10-01' },
    ],
    [
      'degressiv_herstellung',
      { erwerbsart: 'herstellung', fertigstellung: '2025-03-01', baujahr: 2025, bmgKostenabrechnungCent: 1_000_000, afaModell: 'degressiv_5a', baubeginn: null },
      { erwerbsart: 'herstellung', fertigstellung: '2025-03-01', baujahr: 2025, bmgKostenabrechnungCent: 1_000_000, afaModell: 'degressiv_5a', baubeginn: '2023-10-01' },
    ],
    [
      'degressiv_herstellung',
      { erwerbsart: 'herstellung', fertigstellung: '2030-03-01', baujahr: 2030, bmgKostenabrechnungCent: 1_000_000, afaModell: 'degressiv_5a', baubeginn: '2029-10-01' },
      { erwerbsart: 'herstellung', fertigstellung: '2030-03-01', baujahr: 2030, bmgKostenabrechnungCent: 1_000_000, afaModell: 'degressiv_5a', baubeginn: '2029-09-30' },
    ],
    [
      'sonder_kauf_nicht_neu',
      { afaModell: 'linear_3', baujahr: 2024, uebergang: '2025-01-01', sonderAfa: true, bauantrag: '2023-02-01' },
      { afaModell: 'linear_3', baujahr: 2024, uebergang: '2024-12-01', sonderAfa: true, bauantrag: '2023-02-01' },
    ],
    [
      'baujahr_abweichend',
      { erwerbsart: 'herstellung', fertigstellung: '1991-01-10', baujahr: 1990, bmgKostenabrechnungCent: 1_000_000 },
      { erwerbsart: 'herstellung', fertigstellung: '1990-12-10', baujahr: 1990, bmgKostenabrechnungCent: 1_000_000 },
    ],
    [
      'wechsel_ausserhalb',
      { afaModell: 'degressiv_5a', wechseljahr: 2040, verkaufsdatum: '2039-12-31' },
      { afaModell: 'degressiv_5a', wechseljahr: 2040, verkaufsdatum: '2040-01-31' },
    ],
  ] as const)('AC-24/EC-4: %s – mit Auslöser ja, ohne nein', (code, mit, ohne) => {
    expect(hinweise(mit as Partial<PlanEingabe>)).toContain(code)
    expect(hinweise(ohne as Partial<PlanEingabe>)).not.toContain(code)
  })

  const neubau: Partial<PlanEingabe> = {
    erwerbsart: 'herstellung',
    fertigstellung: '2025-06-15',
    baujahr: 2025,
    afaModell: 'linear_3',
    sonderAfa: true,
    bauantrag: '2023-03-01',
    bmgKostenabrechnungCent: 30_000_000,
    wohnflaecheHundertstel: 7_000,
  }

  it.each([
    ['sonder_bauantrag_fehlt', { bauantrag: null }],
    ['sonder_wohnflaeche_fehlt', { wohnflaecheHundertstel: null }],
    ['sonder_bauantrag_ausserhalb', { bauantrag: '2022-06-01' }], // EC-8
    ['sonder_baukosten_ueberschritten', { wohnflaecheHundertstel: 5_000 }],
    ['sonder_nach_2026', { bauantrag: '2021-05-01', fertigstellung: '2027-03-01', baujahr: 2027, wohnflaecheHundertstel: 11_000 }],
  ] as const)('AC-16: %s nennt den Grund, ohne Auslöser kein Grund', (code, teil) => {
    expect(hinweise({ ...neubau, ...teil })).toContain(code)
    expect(hinweise(neubau).filter((c) => c.startsWith('sonder_') && c !== 'sonder_pruefung_fest')).toEqual([])
  })

  it('AC-25: fester § 7b-Hinweis immer bei gewählter Sonder-AfA, sonst nie', () => {
    expect(hinweise(neubau)).toEqual(['sonder_pruefung_fest'])
    expect(hinweise({ ...neubau, sonderAfa: false })).toEqual([])
    expect(HINWEIS_TEXT.sonder_pruefung_fest).toContain('Effizienzhaus-40')
    expect(HINWEIS_TEXT.sonder_baukosten_ueberschritten).toBe('Baukostenobergrenze überschritten – § 7b nicht möglich.')
  })

  it('ohne Fertigstellungsjahr entfallen die Hinweise, die es brauchen', () => {
    expect(hinweise({ afaModell: 'linear_3', baujahr: null })).toEqual([])
  })
})
