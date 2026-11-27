import { describe, expect, it } from 'vitest'
import {
  aktuelleVorauszahlung,
  anschriftText,
  anzahlText,
  bemessungsgrundlageCent,
  detailKopf,
  fehlendeAngaben,
  flaecheText,
  istGeplant,
  istVerkauft,
  listeSortieren,
  listenZeile,
  prozentText,
  sichtbareZeilen,
  vorauszahlungenSortiert,
  type ListenWohnung,
} from './wohnung.rules'

const STICHTAG = '2026-11-22'

describe('current fee advance (AC-25, EC-4, EC-8)', () => {
  const liste = [
    { gueltigAb: '2025-01-01', monatCent: 25000 },
    { gueltigAb: '2026-01-01', monatCent: 28000 },
    { gueltigAb: '2027-01-01', monatCent: 30000 },
  ]

  it('takes the latest entry that is not in the future', () => {
    expect(aktuelleVorauszahlung(liste, STICHTAG)?.monatCent).toBe(28000)
  })

  it('counts an entry starting exactly today as current', () => {
    expect(aktuelleVorauszahlung(liste, '2027-01-01')?.monatCent).toBe(30000)
  })

  it('is null without entries or with only future entries', () => {
    expect(aktuelleVorauszahlung([], STICHTAG)).toBeNull()
    expect(aktuelleVorauszahlung([liste[2]], STICHTAG)).toBeNull()
  })

  it('does not depend on the order of the list', () => {
    expect(aktuelleVorauszahlung([...liste].reverse(), STICHTAG)?.monatCent).toBe(28000)
  })

  it('marks future entries as planned, today and earlier not', () => {
    expect(istGeplant({ gueltigAb: '2026-11-23' }, STICHTAG)).toBe(true)
    expect(istGeplant({ gueltigAb: STICHTAG }, STICHTAG)).toBe(false)
  })

  it('sorts the history newest first', () => {
    expect(vorauszahlungenSortiert(liste).map((v) => v.gueltigAb)).toEqual([
      '2027-01-01',
      '2026-01-01',
      '2025-01-01',
    ])
  })
})

describe('sold (AC-28, EC-7)', () => {
  it('is sold from the sale date on, not before', () => {
    expect(istVerkauft('2026-11-22', STICHTAG)).toBe(true)
    expect(istVerkauft('2026-11-23', STICHTAG)).toBe(false)
    expect(istVerkauft(null, STICHTAG)).toBe(false)
  })
})

describe('missing details (AC-18)', () => {
  const vollstaendig = {
    wohnflaecheHundertstel: 6250,
    kaufpreisCent: 20000000,
    grundanteilArt: 'prozent' as const,
    uebergang: '2020-01-01',
    afaModell: 'linear_2' as const,
  }

  it('is empty when everything is there', () => {
    expect(fehlendeAngaben(vollstaendig)).toEqual([])
  })

  it('names every missing field in form order', () => {
    expect(
      fehlendeAngaben({
        wohnflaecheHundertstel: null,
        kaufpreisCent: null,
        grundanteilArt: null,
        uebergang: null,
        afaModell: null,
      })
    ).toEqual(['Wohnfläche', 'Kaufpreis', 'Anteil Grund und Boden', 'Übergang von Nutzen und Lasten', 'AfA-Modell'])
  })

  it('treats a price of 0 as given, not as missing', () => {
    expect(fehlendeAngaben({ ...vollstaendig, kaufpreisCent: 0 })).toEqual([])
  })
})

describe('building basis (AC-14)', () => {
  const basis = {
    kaufpreisCent: 20000000, // 200.000,00 €
    nebenkostenCent: 2000000, // 20.000,00 €
    grundanteilArt: 'prozent' as const,
    grundanteilCent: null,
    grundanteilHundertstel: 2000, // 20 %
  }

  it('applies a percentage land share to price plus incidental costs', () => {
    expect(bemessungsgrundlageCent(basis)).toBe(17600000) // 220.000 × 0,8
  })

  it('treats a land share in € as share of the purchase price', () => {
    // 220.000 × (1 − 50.000/200.000) = 165.000
    expect(
      bemessungsgrundlageCent({ ...basis, grundanteilArt: 'euro', grundanteilCent: 5000000, grundanteilHundertstel: null })
    ).toBe(16500000)
  })

  it('counts missing incidental costs as 0', () => {
    expect(bemessungsgrundlageCent({ ...basis, nebenkostenCent: null })).toBe(16000000)
  })

  it('rounds half up to whole cents', () => {
    // 1,01 € × (1 − 0,5) = 0,505 € → 0,51 €
    expect(
      bemessungsgrundlageCent({ ...basis, kaufpreisCent: 101, nebenkostenCent: null, grundanteilHundertstel: 5000 })
    ).toBe(51)
    // 3,00 € × (1 − 1/3) = 2,00 €; mit 1,00 € Nebenkosten 2,666… € → 2,67 €
    expect(
      bemessungsgrundlageCent({
        ...basis,
        kaufpreisCent: 300,
        nebenkostenCent: null,
        grundanteilArt: 'euro',
        grundanteilCent: 100,
        grundanteilHundertstel: null,
      })
    ).toBe(200)
    expect(
      bemessungsgrundlageCent({
        ...basis,
        kaufpreisCent: 300,
        nebenkostenCent: 100,
        grundanteilArt: 'euro',
        grundanteilCent: 100,
        grundanteilHundertstel: null,
      })
    ).toBe(267)
  })

  it('stays exact at the upper limit (no floating point)', () => {
    expect(
      bemessungsgrundlageCent({
        kaufpreisCent: 99999999999,
        nebenkostenCent: 99999999999,
        grundanteilArt: 'euro',
        grundanteilCent: 33333333333,
        grundanteilHundertstel: null,
      })
    ).toBe(133333333332)
  })

  it('is null without price or land share', () => {
    expect(bemessungsgrundlageCent({ ...basis, kaufpreisCent: null })).toBeNull()
    expect(bemessungsgrundlageCent({ ...basis, grundanteilArt: null, grundanteilHundertstel: null })).toBeNull()
  })
})

describe('display formats', () => {
  it('formats areas, percentages, addresses and dates', () => {
    expect(flaecheText(6250)).toBe('62,5 m²')
    expect(flaecheText(null)).toBe('–')
    expect(prozentText(1254)).toBe('12,54 %')
    expect(anschriftText({ strasse: 'Musterstraße 5', plz: '12345', ort: 'Musterstadt' })).toBe(
      'Musterstraße 5, 12345 Musterstadt'
    )
    expect(detailKopf({ bezeichnung: 'WE 03', strasse: 'Musterstraße 5' })).toBe('WE 03 – Musterstraße 5')
  })

  it('counts apartments in the status bar (AC-4)', () => {
    expect(anzahlText(1)).toBe('1 Wohnung')
    expect(anzahlText(4)).toBe('4 Wohnungen')
    expect(anzahlText(0)).toBe('0 Wohnungen')
  })
})

describe('list (AC-2, AC-3)', () => {
  function wohnung(teil: Partial<ListenWohnung>): ListenWohnung {
    return {
      id: teil.bezeichnung ?? 'x',
      bezeichnung: 'WE 1',
      strasse: 'A-Straße 1',
      plz: '10000',
      ort: 'Ort',
      wohnflaecheHundertstel: 5000,
      verkaufsdatum: null,
      kaufpreisCent: 100,
      grundanteilArt: 'euro',
      uebergang: '2020-01-01',
      afaModell: 'linear_2',
      vorauszahlungen: [],
      ...teil,
    }
  }

  const zeilen = [
    wohnung({ bezeichnung: 'WE 10', wohnflaecheHundertstel: 3000 }),
    wohnung({ bezeichnung: 'WE 2', wohnflaecheHundertstel: null }),
    wohnung({ bezeichnung: 'we 1', wohnflaecheHundertstel: 7000, verkaufsdatum: '2026-01-01' }),
  ].map((w) => listenZeile(w, STICHTAG))

  it('derives fee, sold and hint per row', () => {
    const z = listenZeile(
      wohnung({
        verkaufsdatum: '2026-01-01',
        afaModell: null,
        vorauszahlungen: [{ gueltigAb: '2026-01-01', monatCent: 31000 }],
      }),
      STICHTAG
    )
    expect(z.aktuellesHausgeldCent).toBe(31000)
    expect(z.verkauft).toBe(true)
    expect(z.hinweis).toBe('verkauft · Angaben unvollständig')
    expect(listenZeile(wohnung({}), STICHTAG).hinweis).toBe('')
  })

  it('sorts names in German with natural numbers', () => {
    expect(listeSortieren(zeilen, 'bezeichnung', 'auf').map((z) => z.bezeichnung)).toEqual(['we 1', 'WE 2', 'WE 10'])
    expect(listeSortieren(zeilen, 'bezeichnung', 'ab').map((z) => z.bezeichnung)).toEqual(['WE 10', 'WE 2', 'we 1'])
  })

  it('keeps empty values at the end in both directions', () => {
    expect(listeSortieren(zeilen, 'wohnflaeche', 'auf').map((z) => z.bezeichnung)).toEqual(['WE 10', 'we 1', 'WE 2'])
    expect(listeSortieren(zeilen, 'wohnflaeche', 'ab').map((z) => z.bezeichnung)).toEqual(['we 1', 'WE 10', 'WE 2'])
  })

  it('hides sold apartments unless asked to show them (AC-3)', () => {
    expect(sichtbareZeilen(zeilen, false).map((z) => z.bezeichnung)).toEqual(['WE 10', 'WE 2'])
    expect(sichtbareZeilen(zeilen, true)).toHaveLength(3)
  })
})

describe('list with leases (PROJ-6 AC-27)', () => {
  function wohnung(bezeichnung: string): ListenWohnung {
    return {
      id: bezeichnung,
      bezeichnung,
      strasse: 'A-Straße 1',
      plz: '10000',
      ort: 'Ort',
      wohnflaecheHundertstel: 5000,
      verkaufsdatum: null,
      kaufpreisCent: 100,
      grundanteilArt: 'euro',
      uebergang: '2020-01-01',
      afaModell: 'linear_2',
      vorauszahlungen: [],
    }
  }

  const zeilen = [
    listenZeile(wohnung('WE 1'), STICHTAG, { mieter: 'Zander, Paul', gesamtmieteCent: 95000 }),
    listenZeile(wohnung('WE 2'), STICHTAG),
    listenZeile(wohnung('WE 3'), STICHTAG, { mieter: 'Özdemir, Ayşe; Müller, Anna', gesamtmieteCent: 120050 }),
    listenZeile(wohnung('WE 4'), STICHTAG, null),
    listenZeile(wohnung('WE 5'), STICHTAG, { mieter: 'Ahrens, Jan', gesamtmieteCent: 0 }),
  ]

  it('carries tenants and total rent of the active lease into the row', () => {
    expect(zeilen[0]).toMatchObject({ mieter: 'Zander, Paul', gesamtmieteCent: 95000 })
    expect(zeilen[4]).toMatchObject({ mieter: 'Ahrens, Jan', gesamtmieteCent: 0 })
  })

  it('leaves both values empty without an active lease', () => {
    expect(zeilen[1]).toMatchObject({ mieter: null, gesamtmieteCent: null })
    expect(zeilen[3]).toMatchObject({ mieter: null, gesamtmieteCent: null })
  })

  it('sorts tenants in German order with empty ones at the end in both directions', () => {
    expect(listeSortieren(zeilen, 'mieter', 'auf').map((z) => z.bezeichnung)).toEqual(['WE 5', 'WE 3', 'WE 1', 'WE 2', 'WE 4'])
    expect(listeSortieren(zeilen, 'mieter', 'ab').map((z) => z.bezeichnung)).toEqual(['WE 1', 'WE 3', 'WE 5', 'WE 2', 'WE 4'])
  })

  it('sorts the total rent numerically with empty ones at the end in both directions', () => {
    expect(listeSortieren(zeilen, 'gesamtmiete', 'auf').map((z) => z.bezeichnung)).toEqual(['WE 5', 'WE 1', 'WE 3', 'WE 2', 'WE 4'])
    expect(listeSortieren(zeilen, 'gesamtmiete', 'ab').map((z) => z.bezeichnung)).toEqual(['WE 3', 'WE 1', 'WE 5', 'WE 2', 'WE 4'])
  })
})
