import { describe, expect, it } from 'vitest'
import {
  MELDUNG,
  abrechnungSchema,
  alsFormular,
  dezimalLesen,
  dezimalText,
  leeresFormular,
  miteigentuemerSchema,
  vorauszahlungSchema,
  wohnungSchema,
  type WohnungFormular,
} from './wohnung.schema'

const JAHR = 2026
const schema = wohnungSchema(JAHR)
const ID1 = '11111111-1111-4111-8111-111111111111'
const ID2 = '22222222-2222-4222-8222-222222222222'
const ID3 = '33333333-3333-4333-8333-333333333333'

function formular(teil: Partial<WohnungFormular> = {}): WohnungFormular {
  return {
    ...leeresFormular(),
    bezeichnung: 'WE 03',
    strasse: 'Musterstraße 5',
    plz: '12345',
    ort: 'Musterstadt',
    ...teil,
  }
}

/** Field errors as { "path": "first message" }. */
function fehler(werte: WohnungFormular): Record<string, string> {
  const ergebnis = schema.safeParse(werte)
  if (ergebnis.success) return {}
  const liste: Record<string, string> = {}
  for (const issue of ergebnis.error.issues) liste[issue.path.join('.')] ??= issue.message
  return liste
}

describe('German decimals', () => {
  it('reads German notation into whole units without floating point', () => {
    expect(dezimalLesen('1.234,56', 2)).toEqual({ ok: true, wert: 123456 })
    expect(dezimalLesen('1234,5', 2)).toEqual({ ok: true, wert: 123450 })
    expect(dezimalLesen(' 62 ', 2)).toEqual({ ok: true, wert: 6200 })
    expect(dezimalLesen('0,29', 2)).toEqual({ ok: true, wert: 29 }) // 0.29 * 100 = 28.999… in floats
    expect(dezimalLesen('2,5', 1)).toEqual({ ok: true, wert: 25 })
    expect(dezimalLesen('', 2)).toEqual({ ok: true, wert: null })
  })

  it('rejects wrong formats, too many decimals and negative values', () => {
    expect(dezimalLesen('1,234.56', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('12.34', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('abc', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('1,234', 2)).toEqual({ ok: false, fehler: 'stellen' })
    expect(dezimalLesen('-5', 2)).toEqual({ ok: false, fehler: 'negativ' })
  })

  it('writes whole units back as German text', () => {
    expect(dezimalText(123456, 2)).toBe('1.234,56')
    expect(dezimalText(6250, 2, false)).toBe('62,5')
    expect(dezimalText(25, 1, false)).toBe('2,5')
    expect(dezimalText(null, 2)).toBe('')
  })
})

describe('required fields (AC-7, AC-8, EC-9)', () => {
  it('accepts an apartment with only name and address', () => {
    const ergebnis = schema.safeParse(formular())
    expect(ergebnis.success).toBe(true)
  })

  it('names every missing required field', () => {
    expect(fehler(formular({ bezeichnung: ' ', strasse: '', plz: '', ort: '' }))).toEqual({
      bezeichnung: MELDUNG.bezeichnungFehlt,
      strasse: MELDUNG.strasseFehlt,
      plz: MELDUNG.plzFehlt,
      ort: MELDUNG.ortFehlt,
    })
  })

  it('checks the postcode format', () => {
    expect(fehler(formular({ plz: '1234' })).plz).toBe(MELDUNG.plzFormat)
  })
})

describe('texts (AC-9, AC-23, AC-34)', () => {
  it('trims the name and limits it to 50 characters', () => {
    const ergebnis = schema.parse(formular({ bezeichnung: '  WE 03  ' }))
    expect(ergebnis.bezeichnung).toBe('WE 03')
    expect(fehler(formular({ bezeichnung: 'x'.repeat(51) })).bezeichnung).toBe(MELDUNG.bezeichnungZuLang)
    expect(fehler(formular({ bezeichnung: 'x'.repeat(50) }))).toEqual({})
  })

  it('rejects an invalid e-mail and phone number of the management', () => {
    expect(fehler(formular({ email: 'keine-adresse' })).email).toBe(MELDUNG.email)
    expect(fehler(formular({ telefon: '0711 123#4' })).telefon).toBe(MELDUNG.telefon)
    expect(fehler(formular({ email: 'info@verwaltung.de', telefon: '+49 (711) 123-45/6' }))).toEqual({})
  })

  it('stores emptied optional fields as "no value"', () => {
    const ergebnis = schema.parse(formular({ ansprechpartner: '   ', telefon: '', notiz: '' }))
    expect(ergebnis.ansprechpartner).toBeNull()
    expect(ergebnis.telefon).toBeNull()
    expect(ergebnis.notiz).toBeNull()
  })

  it('limits optional texts to their maximum', () => {
    expect(fehler(formular({ notiz: 'x'.repeat(2001) })).notiz).toBe(MELDUNG.zuLang(2000))
  })
})

describe('amounts and area (AC-19, AC-20)', () => {
  it('turns amounts into whole cents', () => {
    const ergebnis = schema.parse(formular({ kaufpreis: '189.500,00', nebenkosten: '12.345,6' }))
    expect(ergebnis.kaufpreisCent).toBe(18950000)
    expect(ergebnis.nebenkostenCent).toBe(1234560)
  })

  it('rejects more than 2 decimals and negative amounts', () => {
    expect(fehler(formular({ kaufpreis: '1,234' })).kaufpreis).toBe(MELDUNG.nachkommastellen(2))
    expect(fehler(formular({ kaufpreis: '-1' })).kaufpreis).toBe(MELDUNG.negativ)
    expect(fehler(formular({ nebenkosten: '-0,01' })).nebenkosten).toBe(MELDUNG.negativ)
    expect(fehler(formular({ verkaufsdatum: '2030-01-01', verkaufspreis: '-5' })).verkaufspreis).toBe(MELDUNG.negativ)
  })

  it('rejects an area of 0, above 1.000 m² or with 3 decimals', () => {
    expect(fehler(formular({ wohnflaeche: '0' })).wohnflaeche).toBe(MELDUNG.wohnflaeche)
    expect(fehler(formular({ wohnflaeche: '1.000,01' })).wohnflaeche).toBe(MELDUNG.wohnflaeche)
    expect(fehler(formular({ wohnflaeche: '62,125' })).wohnflaeche).toBe(MELDUNG.nachkommastellen(2))
    expect(schema.parse(formular({ wohnflaeche: '1.000' })).wohnflaecheHundertstel).toBe(100000)
  })

  it('accepts half rooms but not more than 20', () => {
    expect(schema.parse(formular({ zimmer: '2,5' })).zimmerZehntel).toBe(25)
    expect(fehler(formular({ zimmer: '21' })).zimmer).toBe(MELDUNG.zimmer)
  })
})

describe('land share (AC-21, EC-5)', () => {
  it('requires a land share in € below the purchase price', () => {
    expect(fehler(formular({ kaufpreis: '100.000', grundanteilArt: 'euro', grundanteil: '100.000' })).grundanteil).toBe(
      MELDUNG.grundanteilEuro
    )
    const ok = schema.parse(formular({ kaufpreis: '100.000', grundanteilArt: 'euro', grundanteil: '99.999,99' }))
    expect(ok.grundanteilCent).toBe(9999999)
    expect(ok.grundanteilHundertstel).toBeNull()
  })

  it('catches a price lowered below the land share (EC-5)', () => {
    expect(fehler(formular({ kaufpreis: '20.000', grundanteilArt: 'euro', grundanteil: '30.000' })).grundanteil).toBe(
      MELDUNG.grundanteilEuro
    )
  })

  it('requires a percentage from 0 up to (not including) 100', () => {
    expect(fehler(formular({ grundanteilArt: 'prozent', grundanteil: '100' })).grundanteil).toBe(
      MELDUNG.grundanteilProzent
    )
    expect(schema.parse(formular({ grundanteilArt: 'prozent', grundanteil: '0' })).grundanteilHundertstel).toBe(0)
    const ok = schema.parse(formular({ grundanteilArt: 'prozent', grundanteil: '99,99' }))
    expect(ok.grundanteilHundertstel).toBe(9999)
    expect(ok.grundanteilArt).toBe('prozent')
  })

  it('stores no kind without a value', () => {
    expect(schema.parse(formular({ grundanteilArt: 'euro', grundanteil: '' })).grundanteilArt).toBeNull()
  })
})

describe('dates and year of construction (AC-22)', () => {
  it('rejects a handover before the purchase', () => {
    expect(fehler(formular({ kaufdatum: '2020-05-01', uebergang: '2020-04-30' })).uebergang).toBe(
      MELDUNG.uebergangVorKauf
    )
    expect(fehler(formular({ kaufdatum: '2020-05-01', uebergang: '2020-05-01' }))).toEqual({})
  })

  it('rejects a sale before the handover (or the purchase without handover)', () => {
    expect(fehler(formular({ uebergang: '2020-06-01', verkaufsdatum: '2020-05-31' })).verkaufsdatum).toBe(
      MELDUNG.verkaufVorUebergang
    )
    expect(fehler(formular({ kaufdatum: '2020-06-01', verkaufsdatum: '2020-05-31' })).verkaufsdatum).toBe(
      MELDUNG.verkaufVorKauf
    )
  })

  it('needs a sale date for a sale price', () => {
    expect(fehler(formular({ verkaufspreis: '200.000' })).verkaufspreis).toBe(MELDUNG.verkaufspreisOhneDatum)
  })

  it('rejects impossible dates', () => {
    expect(fehler(formular({ kaufdatum: '2026-02-30' })).kaufdatum).toBe(MELDUNG.datum)
  })

  it('accepts years from 1800 to current year + 3', () => {
    expect(fehler(formular({ baujahr: '1799' })).baujahr).toBe(MELDUNG.baujahr(2029))
    expect(fehler(formular({ baujahr: '2030' })).baujahr).toBe(MELDUNG.baujahr(2029))
    expect(schema.parse(formular({ baujahr: '2029' })).baujahr).toBe(2029)
    expect(schema.parse(formular({ baujahr: '1800' })).baujahr).toBe(1800)
  })
})

describe('ownership (AC-24, EC-6)', () => {
  it('saves co-ownership only when all shares add up to exactly 100 %', () => {
    const werte = formular({
      eigentumsform: 'mit',
      eigenerAnteil: '50',
      miteigentuemer: [
        { id: ID1, name: 'Anna', anteil: '25' },
        { id: ID2, name: 'Ben', anteil: '24,5' },
      ],
    })
    expect(fehler(werte).miteigentuemer).toBe(MELDUNG.anteileSumme('99,5'))

    werte.miteigentuemer[1].anteil = '25'
    const ok = schema.parse(werte)
    expect(ok.eigenerAnteilHundertstel).toBe(5000)
    expect(ok.miteigentuemer.map((m) => m.anteilHundertstel)).toEqual([2500, 2500])
  })

  it('requires the own share with co-ownership', () => {
    expect(fehler(formular({ eigentumsform: 'mit', eigenerAnteil: '' })).eigenerAnteil).toBe(MELDUNG.eigenerAnteil)
    expect(fehler(formular({ eigentumsform: 'mit', eigenerAnteil: '100' })).eigenerAnteil).toBe(MELDUNG.eigenerAnteil)
  })

  it('keeps no co-owners and no own share with sole ownership', () => {
    const ok = schema.parse(
      formular({
        eigentumsform: 'allein',
        eigenerAnteil: '50',
        miteigentuemer: [{ id: ID1, name: 'Anna', anteil: '50' }],
      })
    )
    expect(ok.miteigentuemer).toEqual([])
    expect(ok.eigenerAnteilHundertstel).toBeNull()
  })

  it('checks a co-owner entry', () => {
    expect(miteigentuemerSchema.safeParse({ id: ID1, name: ' ', anteil: '0' }).success).toBe(false)
    expect(miteigentuemerSchema.safeParse({ id: ID1, name: 'Anna', anteil: '33,33' }).success).toBe(true)
  })
})

describe('fees (AC-25 – AC-27)', () => {
  const abrechnung = {
    id: ID1,
    jahr: '2025',
    ergebnis: 'nachzahlung' as const,
    betrag: '0',
    zahlungsdatum: '',
    ruecklage: '',
    umlagefaehig: '',
  }

  it('checks an advance entry', () => {
    expect(vorauszahlungSchema.safeParse({ id: ID1, gueltigAb: '2026-01-01', monatsbetrag: '310,00' }).success).toBe(true)
    expect(vorauszahlungSchema.safeParse({ id: ID1, gueltigAb: '', monatsbetrag: '310' }).success).toBe(false)
    expect(vorauszahlungSchema.safeParse({ id: ID1, gueltigAb: '2026-01-01', monatsbetrag: '-1' }).success).toBe(false)
  })

  it('allows a settlement of 0 € and checks year and amount', () => {
    const s = abrechnungSchema(JAHR)
    expect(s.safeParse(abrechnung).success).toBe(true)
    expect(s.safeParse({ ...abrechnung, betrag: '-1' }).success).toBe(false)
    expect(s.safeParse({ ...abrechnung, jahr: '2028' }).success).toBe(false)
    expect(s.safeParse({ ...abrechnung, jahr: '2027' }).success).toBe(true)
    expect(s.safeParse({ ...abrechnung, jahr: '1989' }).success).toBe(false)
  })

  it('rejects a second advance with the same "valid from" and a second settlement for the same year', () => {
    const werte = formular({
      vorauszahlungen: [
        { id: ID1, gueltigAb: '2026-01-01', monatsbetrag: '300' },
        { id: ID2, gueltigAb: '2026-01-01', monatsbetrag: '310' },
      ],
      abrechnungen: [abrechnung, { ...abrechnung, id: ID3 }],
    })
    const f = fehler(werte)
    expect(f['vorauszahlungen.1.gueltigAb']).toBe(MELDUNG.vorauszahlungDoppelt)
    expect(f['abrechnungen.1.jahr']).toBe(MELDUNG.abrechnungDoppelt)
  })

  it('turns entries into cents', () => {
    const ok = schema.parse(
      formular({
        vorauszahlungen: [{ id: ID1, gueltigAb: '2026-01-01', monatsbetrag: '1.310,5' }],
        abrechnungen: [{ ...abrechnung, betrag: '123,45', ruecklage: '400', zahlungsdatum: '2026-05-02' }],
      })
    )
    expect(ok.vorauszahlungen).toEqual([{ id: ID1, gueltigAb: '2026-01-01', monatCent: 131050 }])
    expect(ok.abrechnungen[0]).toMatchObject({
      jahr: 2025,
      betragCent: 12345,
      ruecklageCent: 40000,
      umlagefaehigCent: null,
      zahlungsdatum: '2026-05-02',
    })
  })
})

describe('round trip stored → form → stored', () => {
  it('returns the same values', () => {
    const eingabe = schema.parse(
      formular({
        wohnflaeche: '62,5',
        zimmer: '2,5',
        kaufpreis: '189.500',
        grundanteilArt: 'euro',
        grundanteil: '40.000',
        nebenkosten: '12.000,5',
        eigentumsform: 'mit',
        eigenerAnteil: '50',
        miteigentuemer: [{ id: ID1, name: 'Anna', anteil: '50' }],
        vorauszahlungen: [{ id: ID2, gueltigAb: '2026-01-01', monatsbetrag: '310' }],
      })
    )
    expect(schema.parse(alsFormular(eingabe))).toEqual(eingabe)
  })
})

describe('depreciation inputs (PROJ-4 AC-1, AC-3, AC-4)', () => {
  const bauherr = formular({
    erwerbsart: 'herstellung',
    afaModell: 'degressiv_5a',
    sonderAfa: true,
    fertigstellung: '2025-01-01',
    bmgKostenabrechnung: '1.000.000',
    bauantrag: '2023-06-01',
    baubeginn: '2023-11-02',
    wechseljahr: '2040',
  })

  it('stores all six inputs of a valid owner-builder apartment', () => {
    expect(schema.parse(bauherr)).toMatchObject({
      erwerbsart: 'herstellung',
      fertigstellung: '2025-01-01',
      bmgKostenabrechnungCent: 100_000_000,
      bauantrag: '2023-06-01',
      baubeginn: '2023-11-02',
      wechseljahr: 2040,
    })
  })

  it('starts a new apartment as "Kauf" with empty inputs', () => {
    expect(schema.parse(formular())).toMatchObject({
      erwerbsart: 'kauf',
      fertigstellung: null,
      bmgKostenabrechnungCent: null,
      bauantrag: null,
      baubeginn: null,
      wechseljahr: null,
    })
  })

  it('AC-3: rejects a building basis of 0 or below', () => {
    expect(fehler(formular({ bmgKostenabrechnung: '0' }))).toEqual({ bmgKostenabrechnung: MELDUNG.bmgNichtPositiv })
    expect(fehler(formular({ bmgKostenabrechnung: '-5' }))).toEqual({ bmgKostenabrechnung: MELDUNG.negativ })
  })

  it('AC-3: completion date from 1800 to current year + 3', () => {
    expect(fehler({ ...bauherr, fertigstellung: '1799-12-31' })).toMatchObject({ fertigstellung: MELDUNG.datumBereich(2029) })
    expect(fehler({ ...bauherr, fertigstellung: '2030-01-01', baubeginn: '' })).toEqual({
      fertigstellung: MELDUNG.datumBereich(2029),
    })
    expect(fehler({ ...bauherr, fertigstellung: '2029-12-31' })).toEqual({})
    expect(fehler({ ...bauherr, fertigstellung: '2025-02-30' })).toEqual({ fertigstellung: MELDUNG.datum })
  })

  it('AC-3: application not after the completion, or with a purchase not after the handover', () => {
    expect(fehler({ ...bauherr, bauantrag: '2025-01-02', baubeginn: '' })).toEqual({
      bauantrag: MELDUNG.bauantragNachBeginn(true),
    })
    const kauf = formular({ sonderAfa: true, uebergang: '2024-03-01', bauantrag: '2024-03-02' })
    expect(fehler(kauf)).toEqual({ bauantrag: MELDUNG.bauantragNachBeginn(false) })
    expect(fehler({ ...kauf, bauantrag: '2024-03-01' })).toEqual({})
  })

  it('AC-3: construction start not before the application and not after the completion', () => {
    expect(fehler({ ...bauherr, baubeginn: '2023-05-31' })).toEqual({ baubeginn: MELDUNG.baubeginnVorBauantrag })
    expect(fehler({ ...bauherr, baubeginn: '2025-01-02' })).toEqual({ baubeginn: MELDUNG.baubeginnNachFertigstellung })
  })

  it('AC-3: switch year after the first plan year, with § 7b not before the fifth', () => {
    const ohne7b = { ...bauherr, sonderAfa: false }
    expect(fehler({ ...ohne7b, wechseljahr: '2025' })).toEqual({ wechseljahr: MELDUNG.wechseljahrZuFrueh(2026) })
    expect(fehler({ ...ohne7b, wechseljahr: '2026' })).toEqual({})
    expect(fehler({ ...bauherr, wechseljahr: '2028' })).toEqual({ wechseljahr: MELDUNG.wechseljahrNach7b(2029) })
    expect(fehler({ ...bauherr, wechseljahr: '2029' })).toEqual({})
    expect(fehler({ ...bauherr, wechseljahr: '20x0' })).toEqual({ wechseljahr: MELDUNG.wechseljahrFormat })
  })

  it('AC-1: a hidden field never blocks saving', () => {
    // linear + Kauf: switch year, construction start and completion do not apply
    const versteckt = { ...bauherr, erwerbsart: 'kauf' as const, afaModell: 'linear_2' as const, sonderAfa: false }
    expect(fehler({ ...versteckt, wechseljahr: 'abc', baubeginn: 'x', fertigstellung: '1700-01-01', bauantrag: 'y' })).toEqual({})
  })

  it('AC-4: empties the fields that no longer apply on save', () => {
    expect(schema.parse({ ...bauherr, erwerbsart: 'kauf' })).toMatchObject({
      erwerbsart: 'kauf',
      fertigstellung: null,
      baubeginn: null,
      bauantrag: '2023-06-01',
      wechseljahr: 2040,
      bmgKostenabrechnungCent: 100_000_000,
    })
    expect(schema.parse({ ...bauherr, afaModell: 'linear_3' })).toMatchObject({ wechseljahr: null, baubeginn: null })
    expect(schema.parse({ ...bauherr, sonderAfa: false })).toMatchObject({ bauantrag: null, baubeginn: '2023-11-02' })
  })

  it('round trip stored → form → stored with all six inputs', () => {
    const eingabe = schema.parse(bauherr)
    expect(alsFormular(eingabe)).toMatchObject({ bmgKostenabrechnung: '1.000.000,00', wechseljahr: '2040' })
    expect(schema.parse(alsFormular(eingabe))).toEqual(eingabe)
  })
})
