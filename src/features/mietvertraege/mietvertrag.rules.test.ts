import { describe, expect, it } from 'vitest'
import {
  aktiveVertraegeJeWohnung,
  anzahlText,
  ausserhalbEigentum,
  einbehaltCent,
  gesamtmieteCent,
  kaltmieteCent,
  kopfzeile,
  listeSortieren,
  listenZeile,
  loeschFrage,
  mieteAmStichtag,
  mietTeile,
  mieteAbText,
  mieterText,
  mieterVertragsstand,
  sichtbareZeilen,
  ueberschneidungText,
  vermietungsbeginn,
  vermietungsende,
  vertraegeDerWohnung,
  vertraegeDesMieters,
  vertragStatus,
  zeitraumText,
  type Laufzeit,
  type VertragUebersicht,
} from './mietvertrag.rules'

const HEUTE = '2026-11-27'

function laufzeit(teil: Partial<Laufzeit> = {}): Laufzeit {
  return { mietbeginn: '2024-01-01', mietende: null, vermietetAb: null, vermietetBis: null, ...teil }
}

const THOMAS = { id: 't1', vorname: 'Thomas', nachname: 'Müller' }
const ANNA = { id: 't2', vorname: 'Anna', nachname: 'Müller' }
const KARL = { id: 't3', vorname: null, nachname: 'Kaiser' }

function vertrag(teil: Partial<VertragUebersicht> & { id: string }): VertragUebersicht {
  return {
    ...laufzeit(),
    wohnung: { id: 'w1', bezeichnung: 'WE 03' },
    mieter: [THOMAS],
    bestandteile: [{ art: 'kaltmiete', monatCent: 80000 }],
    ...teil,
  }
}

describe('rental period (AC-16)', () => {
  it('uses "von mir vermietet ab/bis" before start and end of the lease', () => {
    expect(vermietungsbeginn(laufzeit())).toBe('2024-01-01')
    expect(vermietungsbeginn(laufzeit({ vermietetAb: '2025-03-01' }))).toBe('2025-03-01')
    expect(vermietungsende(laufzeit())).toBeNull()
    expect(vermietungsende(laufzeit({ mietende: '2026-12-31' }))).toBe('2026-12-31')
    expect(vermietungsende(laufzeit({ mietende: '2026-12-31', vermietetBis: '2026-06-30' }))).toBe('2026-06-30')
  })
})

describe('status (AC-16, EC-8, EC-12)', () => {
  it('is active from the first to the last day, both included', () => {
    expect(vertragStatus(laufzeit({ mietbeginn: HEUTE }), HEUTE)).toBe('aktiv')
    expect(vertragStatus(laufzeit({ mietende: HEUTE }), HEUTE)).toBe('aktiv')
  })

  it('is ended from the day after the end, future before the start', () => {
    expect(vertragStatus(laufzeit({ mietende: '2026-11-26' }), HEUTE)).toBe('beendet')
    expect(vertragStatus(laufzeit({ mietbeginn: '2026-11-28' }), HEUTE)).toBe('kuenftig')
  })

  it('stays active without an end and follows the own rental period', () => {
    expect(vertragStatus(laufzeit(), HEUTE)).toBe('aktiv')
    expect(vertragStatus(laufzeit({ mietende: '2030-01-01', vermietetBis: '2026-11-26' }), HEUTE)).toBe('beendet')
    expect(vertragStatus(laufzeit({ vermietetAb: '2026-12-01' }), HEUTE)).toBe('kuenftig')
  })

  it('changes with the date alone (EC-12)', () => {
    const l = laufzeit({ mietbeginn: '2026-11-28' })
    expect(vertragStatus(l, HEUTE)).toBe('kuenftig')
    expect(vertragStatus(l, '2026-11-28')).toBe('aktiv')
  })
})

describe('outside the ownership period (AC-25)', () => {
  const ohne = { uebergang: null, verkauf: null }
  it('warns when the rental starts before the handover', () => {
    expect(ausserhalbEigentum(laufzeit(), { ...ohne, uebergang: '2024-01-02' })).toBe(true)
    expect(ausserhalbEigentum(laufzeit(), { ...ohne, uebergang: '2024-01-01' })).toBe(false)
    expect(ausserhalbEigentum(laufzeit({ vermietetAb: '2024-02-01' }), { ...ohne, uebergang: '2024-02-01' })).toBe(false)
  })

  it('warns when the rental runs past the sale or has no end', () => {
    expect(ausserhalbEigentum(laufzeit(), { ...ohne, verkauf: '2026-06-30' })).toBe(true)
    expect(ausserhalbEigentum(laufzeit({ mietende: '2026-07-01' }), { ...ohne, verkauf: '2026-06-30' })).toBe(true)
    expect(ausserhalbEigentum(laufzeit({ mietende: '2026-06-30' }), { ...ohne, verkauf: '2026-06-30' })).toBe(false)
    expect(ausserhalbEigentum(laufzeit(), ohne)).toBe(false)
  })
})

describe('money (AC-14, AC-15, EC-10)', () => {
  it('sums all parts in whole cents, with flat rates and 20 surcharges at the limit', () => {
    const teile = [
      { monatCent: 9_999_999 },
      { monatCent: 9_999_999 },
      { monatCent: 9_999_999 },
      ...Array.from({ length: 20 }, () => ({ monatCent: 9_999_999 })),
    ]
    expect(gesamtmieteCent(teile)).toBe(229_999_977)
    expect(gesamtmieteCent([{ monatCent: 1 }, { monatCent: 2 }])).toBe(3)
    expect(gesamtmieteCent([])).toBe(0)
  })

  it('finds the base rent', () => {
    expect(kaltmieteCent([{ art: 'betriebskosten', monatCent: 5 }, { art: 'kaltmiete', monatCent: 7 }])).toBe(7)
    expect(kaltmieteCent([])).toBeNull()
  })

  it('shows a retention only when less was repaid', () => {
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: 200000 })).toBe(40000)
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: 240000 })).toBeNull()
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: 250000 })).toBeNull()
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: null })).toBeNull()
    expect(einbehaltCent({ kautionCent: null, kautionZurueckCent: 0 })).toBeNull()
  })
})

describe('texts', () => {
  it('joins tenants in the order they were added (AC-2, AC-9)', () => {
    expect(mieterText([THOMAS, ANNA])).toBe('Müller, Thomas; Müller, Anna')
    expect(mieterText([KARL])).toBe('Kaiser')
    expect(kopfzeile('WE 03', [THOMAS, ANNA])).toBe('WE 03 – Müller, Thomas; Müller, Anna')
    expect(kopfzeile('', [])).toBe('')
  })

  it('names the start of the rent (AC-14) and the rental period', () => {
    expect(mieteAbText(laufzeit())).toBe('Miete ab 01.01.2024')
    expect(mieteAbText(laufzeit({ vermietetAb: '2025-03-01' }))).toBe('Miete ab 01.03.2025')
    expect(zeitraumText(laufzeit())).toBe('01.01.2024 – unbefristet')
    expect(zeitraumText(laufzeit({ mietende: '2025-12-31' }))).toBe('01.01.2024 – 31.12.2025')
  })

  it('counts leases (AC-4)', () => {
    expect(anzahlText(1)).toBe('1 Mietvertrag')
    expect(anzahlText(5)).toBe('5 Mietverträge')
    expect(anzahlText(0)).toBe('0 Mietverträge')
  })

  it('asks before deleting and advises to keep ended leases (AC-26)', () => {
    const frage = 'Mietvertrag WE 03 – Müller, Thomas endgültig löschen? Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten.'
    expect(loeschFrage('WE 03 – Müller, Thomas', 'aktiv')).toBe(frage)
    expect(loeschFrage('WE 03 – Müller, Thomas', null)).toBe(frage)
    expect(loeschFrage('WE 03 – Müller, Thomas', 'beendet')).toBe(
      `${frage} Beendete Verträge besser behalten – sie belegen die Mieteinnahmen.`
    )
  })

  it('names the overlapping lease (AC-24)', () => {
    expect(ueberschneidungText('Müller, Thomas', '2024-01-01')).toBe(
      'Überschneidet sich mit dem Vertrag Müller, Thomas ab 01.01.2024. Bitte dort zuerst das Mietende eintragen.'
    )
  })
})

describe('list (AC-2, AC-3)', () => {
  const zeilen = [
    vertrag({ id: 'a', wohnung: { id: 'w10', bezeichnung: 'WE 10' }, mieter: [KARL] }),
    vertrag({ id: 'b', wohnung: { id: 'w2', bezeichnung: 'WE 2' }, mietbeginn: '2020-01-01', mietende: '2023-12-31' }),
    vertrag({
      id: 'c',
      wohnung: { id: 'w2', bezeichnung: 'WE 2' },
      mieter: [ANNA],
      bestandteile: [
        { art: 'kaltmiete', monatCent: 50000 },
        { art: 'zuschlag', monatCent: 4000 },
      ],
    }),
    vertrag({ id: 'd', wohnung: { id: 'w3', bezeichnung: 'WE 3' }, mietbeginn: '2027-01-01', mietende: '2028-12-31' }),
  ].map((v) => listenZeile(v, HEUTE))

  it('builds the row with rents and status', () => {
    const c = zeilen.find((z) => z.id === 'c')!
    expect(c).toMatchObject({ wohnung: 'WE 2', mieter: 'Müller, Anna', kaltmieteCent: 50000, gesamtmieteCent: 54000, status: 'aktiv' })
    expect(zeilen.find((z) => z.id === 'b')!.status).toBe('beendet')
    expect(zeilen.find((z) => z.id === 'd')!.status).toBe('kuenftig')
  })

  it('sorts by apartment naturally, then the newest rental first', () => {
    expect(listeSortieren(zeilen, 'wohnung', 'auf').map((z) => z.id)).toEqual(['c', 'b', 'd', 'a'])
    expect(listeSortieren(zeilen, 'wohnung', 'ab').map((z) => z.id)).toEqual(['a', 'd', 'c', 'b'])
  })

  it('keeps open-ended leases at the end in both directions', () => {
    expect(listeSortieren(zeilen, 'mietende', 'auf').map((z) => z.id)).toEqual(['b', 'd', 'c', 'a'])
    expect(listeSortieren(zeilen, 'mietende', 'ab').map((z) => z.id)).toEqual(['d', 'b', 'c', 'a'])
  })

  it('sorts amounts numerically, tenants by name and status active → future → ended', () => {
    expect(listeSortieren(zeilen, 'gesamtmiete', 'auf').map((z) => z.id)).toEqual(['c', 'b', 'd', 'a'])
    expect(listeSortieren(zeilen, 'mieter', 'auf').map((z) => z.id)).toEqual(['a', 'c', 'b', 'd'])
    expect(listeSortieren(zeilen, 'status', 'auf').map((z) => z.status)).toEqual(['aktiv', 'aktiv', 'kuenftig', 'beendet'])
    expect(listeSortieren(zeilen, 'mietbeginn', 'ab')[0].id).toBe('d')
  })

  it('hides ended leases unless "Beendete anzeigen" is on', () => {
    expect(sichtbareZeilen(zeilen, false).map((z) => z.id).sort()).toEqual(['a', 'c', 'd'])
    expect(sichtbareZeilen(zeilen, true)).toHaveLength(4)
  })
})

describe('summaries for apartments and tenants (AC-27, AC-28, AC-30, AC-31)', () => {
  const uebersicht = [
    vertrag({ id: 'alt', mieter: [KARL], mietbeginn: '2020-01-01', mietende: '2023-12-31' }),
    vertrag({
      id: 'jetzt',
      mieter: [THOMAS, ANNA],
      bestandteile: [
        { art: 'kaltmiete', monatCent: 80000 },
        { art: 'betriebskosten', monatCent: 15000 },
      ],
    }),
    vertrag({ id: 'bald', wohnung: { id: 'w2', bezeichnung: 'WE 10' }, mieter: [ANNA], mietbeginn: '2027-01-01' }),
  ]

  it('gives each apartment the tenants and total rent of its active lease', () => {
    expect(aktiveVertraegeJeWohnung(uebersicht, HEUTE)).toEqual({
      w1: { mieter: 'Müller, Thomas; Müller, Anna', gesamtmieteCent: 95000 },
    })
  })

  it('lists the leases of an apartment and of a tenant, newest first', () => {
    expect(vertraegeDerWohnung(uebersicht, 'w1', HEUTE)).toEqual([
      { id: 'jetzt', wohnung: 'WE 03', mieter: 'Müller, Thomas; Müller, Anna', zeitraum: '01.01.2024 – unbefristet', kaltmieteCent: 80000, status: 'aktiv' },
      { id: 'alt', wohnung: 'WE 03', mieter: 'Kaiser', zeitraum: '01.01.2020 – 31.12.2023', kaltmieteCent: 80000, status: 'beendet' },
    ])
    expect(vertraegeDesMieters(uebersicht, 't2', HEUTE).map((z) => z.id)).toEqual(['bald', 'jetzt'])
    expect(vertraegeDerWohnung(uebersicht, 'w9', HEUTE)).toEqual([])
  })

  it('names the apartments of active and future leases and marks former tenants', () => {
    expect(mieterVertragsstand(uebersicht, HEUTE)).toEqual({
      t1: { wohnung: 'WE 03', ehemalig: false },
      t2: { wohnung: 'WE 03, WE 10', ehemalig: false },
      t3: { wohnung: null, ehemalig: true },
    })
  })
})

describe('rent on the reference date (PROJ-7 AC-28, AC-29)', () => {
  // Base rent 800,00 € + BK 150,00 €; one effective adjustment and one planned one (HEUTE = 2026-11-27).
  const teile = [
    { id: 'kalt', art: 'kaltmiete' as const, monatCent: 80000, position: 0, hinzugefuegtDurch: null },
    { id: 'bk', art: 'betriebskosten' as const, monatCent: 15000, position: 1, hinzugefuegtDurch: null },
    { id: 'stell', art: 'zuschlag' as const, monatCent: 5000, position: 0, hinzugefuegtDurch: 'wirksam' },
  ]
  const anpassungen = [
    { id: 'wirksam', gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: 'kalt', neuCent: 85000 }] },
    { id: 'geplant', gueltigAb: '2027-01-01', aenderungen: [{ bestandteilId: 'kalt', neuCent: 90000 }] },
  ]

  it('uses today for an active lease - effective counts, planned does not', () => {
    const v = vertrag({ id: 'a', bestandteile: teile, anpassungen })
    expect(mieteAmStichtag(v, HEUTE).map((t) => t.id)).toEqual(['kalt', 'bk', 'stell'])
    expect(listenZeile(v, HEUTE)).toMatchObject({ kaltmieteCent: 85000, gesamtmieteCent: 105000, status: 'aktiv' })
    expect(aktiveVertraegeJeWohnung([v], HEUTE)).toEqual({ w1: { mieter: 'Müller, Thomas', gesamtmieteCent: 105000 } })
    expect(vertraegeDerWohnung([v], 'w1', HEUTE)[0].kaltmieteCent).toBe(85000)
  })

  it('becomes effective by the date alone (AC-29)', () => {
    const v = vertrag({ id: 'a', bestandteile: teile, anpassungen })
    expect(listenZeile(v, '2027-01-01').kaltmieteCent).toBe(90000)
  })

  it('uses the start of the rental for a future lease', () => {
    const v = vertrag({
      id: 'k',
      mietbeginn: '2027-01-01',
      bestandteile: teile.slice(0, 2),
      anpassungen: [{ id: 'g', gueltigAb: '2027-06-01', aenderungen: [{ bestandteilId: 'kalt', neuCent: 99000 }] }],
    })
    expect(listenZeile(v, HEUTE)).toMatchObject({ kaltmieteCent: 80000, gesamtmieteCent: 95000, status: 'kuenftig' })
    expect(vertraegeDesMieters([v], 't1', HEUTE)[0].kaltmieteCent).toBe(80000)
  })

  it('uses the last day of the rental for an ended lease - an adjustment on that day counts', () => {
    const v = vertrag({
      id: 'b',
      mietende: '2025-06-30',
      bestandteile: teile.slice(0, 2),
      anpassungen: [
        { id: 'x', gueltigAb: '2025-06-30', aenderungen: [{ bestandteilId: 'bk', neuCent: null }] },
      ],
    })
    expect(listenZeile(v, HEUTE)).toMatchObject({ kaltmieteCent: 80000, gesamtmieteCent: 80000, status: 'beendet' })
    expect(vertraegeDerWohnung([v], 'w1', HEUTE)[0]).toMatchObject({ kaltmieteCent: 80000, status: 'beendet' })
  })

  it('leaves a lease without adjustments unchanged', () => {
    const v = vertrag({ id: 'o', bestandteile: teile.slice(0, 2) })
    expect(listenZeile(v, HEUTE)).toMatchObject({ kaltmieteCent: 80000, gesamtmieteCent: 95000 })
  })

  it('collects all rent items of a stored lease for the adjustment rules', () => {
    const kalt = { id: 'k1', art: 'kaltmiete' as const, bezeichnung: null, monatCent: 1, pauschale: false, position: 0 }
    const dazu = { ...kalt, id: 'z1', art: 'zuschlag' as const, bezeichnung: 'Garage', hinzugefuegtDurch: 'a1' }
    expect(mietTeile({ bestandteile: [kalt], hinzugefuegt: [dazu] })).toEqual([{ ...kalt, hinzugefuegtDurch: null }, dazu])
    expect(mietTeile({ bestandteile: [kalt] })).toEqual([{ ...kalt, hinzugefuegtDurch: null }])
  })
})
