import { describe, expect, it } from 'vitest'
import { abschreibungsplan, FEHLT } from './abschreibung.rules'
import { planEingabeAusFormular } from './abschreibung.schema'
import { leeresFormular, type WohnungFormular } from './wohnung.schema'

function formular(teil: Partial<WohnungFormular> = {}): WohnungFormular {
  return {
    ...leeresFormular(),
    bezeichnung: 'WE 03',
    strasse: 'Musterstraße 5',
    plz: '12345',
    ort: 'Musterstadt',
    wohnflaeche: '62,5',
    kaufdatum: '2020-02-01',
    uebergang: '2020-03-01',
    kaufpreis: '250.000',
    grundanteilArt: 'prozent',
    grundanteil: '20',
    nebenkosten: '10.000',
    baujahr: '1995',
    afaModell: 'linear_2',
    ...teil,
  }
}

describe('planEingabeAusFormular (AC-6, AC-21, AC-22)', () => {
  it('turns readable form values into the plan input', () => {
    expect(planEingabeAusFormular(formular())).toEqual({
      afaModell: 'linear_2',
      sonderAfa: false,
      erwerbsart: 'kauf',
      uebergang: '2020-03-01',
      fertigstellung: null,
      baujahr: 1995,
      bmgErrechnetCent: 20_800_000, // (250.000 + 10.000) × 80 %
      bmgKostenabrechnungCent: null,
      wohnflaecheHundertstel: 6_250,
      bauantrag: null,
      baubeginn: null,
      kaufdatum: '2020-02-01',
      verkaufsdatum: null,
      wechseljahr: null,
      eigentumsform: 'allein',
      eigenerAnteilHundertstel: null,
    })
  })

  it('AC-6: passes the cost-statement value; the plan prefers it and names its origin', () => {
    const eingabe = planEingabeAusFormular(formular({ bmgKostenabrechnung: '199.999,99' }))
    expect(eingabe.bmgKostenabrechnungCent).toBe(19_999_999)
    const plan = abschreibungsplan(eingabe, '2026-11-26')
    expect(plan.art === 'plan' && plan.kopf).toMatchObject({ bmgCent: 19_999_999, bmgHerkunft: 'kostenabrechnung' })
  })

  it('AC-5: takes the AfA start per acquisition type; completion date only with "Herstellung"', () => {
    const kauf = planEingabeAusFormular(formular({ fertigstellung: '2024-05-01' }))
    expect(kauf.fertigstellung).toBeNull()
    const bauherr = planEingabeAusFormular(
      formular({ erwerbsart: 'herstellung', fertigstellung: '2024-05-01', bmgKostenabrechnung: '300.000' })
    )
    expect(bauherr).toMatchObject({ erwerbsart: 'herstellung', fertigstellung: '2024-05-01' })
    const plan = abschreibungsplan(bauherr, '2026-11-26')
    expect(plan.art === 'plan' && plan.kopf.afaBeginn).toBe('2024-05-01')
  })

  it('passes only the inputs that apply to the combination (AC-1, AC-4)', () => {
    const versteckt = formular({ bauantrag: '2023-01-01', baubeginn: '2023-02-01', wechseljahr: '2040' })
    expect(planEingabeAusFormular(versteckt)).toMatchObject({ bauantrag: null, baubeginn: null, wechseljahr: null })
    const sichtbar = { ...versteckt, erwerbsart: 'herstellung' as const, afaModell: 'degressiv_5a' as const, sonderAfa: true }
    expect(planEingabeAusFormular(sichtbar)).toMatchObject({ bauantrag: '2023-01-01', baubeginn: '2023-02-01', wechseljahr: 2040 })
  })

  it('AC-22: half-typed or invalid values count as missing – never a wrong table', () => {
    const fehlt = (teil: Partial<WohnungFormular>) => abschreibungsplan(planEingabeAusFormular(formular(teil)), '2026-11-26')
    expect(fehlt({ uebergang: '2020-02-3' })).toEqual({ art: 'fehlt', felder: [FEHLT.uebergang] })
    expect(fehlt({ kaufpreis: '250.00' })).toEqual({ art: 'fehlt', felder: [FEHLT.bmgKauf] })
    expect(fehlt({ nebenkosten: '1,2,3' })).toEqual({ art: 'fehlt', felder: [FEHLT.bmgKauf] })
    expect(fehlt({ grundanteil: '100' })).toEqual({ art: 'fehlt', felder: [FEHLT.bmgKauf] })
    // a half-typed cost-statement value does not fall back to the calculated basis
    expect(fehlt({ bmgKostenabrechnung: '199.99' })).toEqual({ art: 'fehlt', felder: [FEHLT.bmgKauf] })
    expect(planEingabeAusFormular(formular({ wohnflaeche: '62,' })).wohnflaecheHundertstel).toBeNull()
    expect(planEingabeAusFormular(formular({ baujahr: '19' })).baujahr).toBeNull()
  })

  it('AC-18: own share only with co-ownership and a valid value', () => {
    expect(planEingabeAusFormular(formular({ eigentumsform: 'mit', eigenerAnteil: '33,33' })).eigenerAnteilHundertstel).toBe(3_333)
    expect(planEingabeAusFormular(formular({ eigentumsform: 'mit', eigenerAnteil: '100' })).eigenerAnteilHundertstel).toBeNull()
    expect(planEingabeAusFormular(formular({ eigentumsform: 'allein', eigenerAnteil: '50' })).eigenerAnteilHundertstel).toBeNull()
  })
})
