// QA boundary tests for PROJ-6 (written by /qa from spec.md, not from the implementation).
// Every expected value below is taken from the wording of the acceptance criteria.
import { describe, expect, it } from 'vitest'
import {
  aktiveVertraegeJeWohnung,
  ausserhalbEigentum,
  einbehaltCent,
  gesamtmieteCent,
  kopfzeile,
  loeschFrage,
  mieteAbText,
  mieterVertragsstand,
  anzahlText,
  ueberschneidungText,
  vertragStatus,
  type Laufzeit,
  type VertragUebersicht,
} from './mietvertrag.rules'
import { alsFormular, mietvertragSchema, monatText, type MietvertragFormular } from './mietvertrag.schema'

const HEUTE = '2026-11-27'
const GESTERN = '2026-11-26'
const MORGEN = '2026-11-28'

const W1 = '11111111-1111-4111-8111-111111111111'
const M1 = '22222222-2222-4222-8222-222222222222'
const M2 = '33333333-3333-4333-8333-333333333333'
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

function formular(teil: Partial<MietvertragFormular> = {}): MietvertragFormular {
  return {
    wohnungId: W1,
    mieterIds: [M1],
    mietbeginn: '2024-01-01',
    mietende: '',
    vermietetAb: '',
    vermietetBis: '',
    vertragsart: 'standard',
    indexMonat: '',
    indexStand: '',
    kaltmiete: { id: id(1), betrag: '800,00' },
    betriebskosten: { id: id(2), betrag: '', pauschale: false },
    heizkosten: { id: id(3), betrag: '', pauschale: false },
    zuschlaege: [],
    kaution: '',
    kautionsart: '',
    kautionErhaltenAm: '',
    kautionskonto: '',
    kautionZurueckAm: '',
    kautionZurueck: '',
    notiz: '',
    ...teil,
  }
}

/** Paths of all field errors ("kaltmiete.betrag", "zuschlaege.0.bezeichnung"). */
function fehlerPfade(f: MietvertragFormular): string[] {
  const r = mietvertragSchema.safeParse(f)
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'))
}

function gueltig(f: MietvertragFormular) {
  const r = mietvertragSchema.safeParse(f)
  if (!r.success) throw new Error(`erwartet gültig, Fehler an: ${r.error.issues.map((i) => i.path.join('.')).join(', ')}`)
  return r.data
}

const laufzeit = (teil: Partial<Laufzeit>): Laufzeit => ({
  mietbeginn: '2024-01-01',
  mietende: null,
  vermietetAb: null,
  vermietetBis: null,
  ...teil,
})

describe('AC-8 – Pflichtfelder', () => {
  it('fehlende Wohnung, Mieter, Mietbeginn und Kaltmiete werden je am Feld abgelehnt', () => {
    const pfade = fehlerPfade(formular({ wohnungId: '', mieterIds: [], mietbeginn: '', kaltmiete: { id: id(1), betrag: '' } }))
    expect(pfade).toEqual(expect.arrayContaining(['wohnungId', 'mieterIds', 'mietbeginn', 'kaltmiete.betrag']))
  })
})

describe('AC-11 – jeder Mieter nur einmal je Vertrag', () => {
  it('derselbe Mieter zweimal wird abgelehnt, zwei verschiedene sind erlaubt', () => {
    expect(fehlerPfade(formular({ mieterIds: [M1, M1] }))).toContain('mieterIds')
    expect(gueltig(formular({ mieterIds: [M1, M2] })).mieterIds).toEqual([M1, M2])
  })
})

describe('AC-19 – Beträge', () => {
  it('deutsche Schreibweise „1.234,56“ wird auf den Cent genau angenommen', () => {
    expect(gueltig(formular({ kaltmiete: { id: id(1), betrag: '1.234,56' } })).bestandteile[0].monatCent).toBe(123456)
  })
  it('Kaltmiete muss größer als 0 sein: 0,01 ja, 0 und 0,00 nein', () => {
    expect(gueltig(formular({ kaltmiete: { id: id(1), betrag: '0,01' } })).bestandteile[0].monatCent).toBe(1)
    expect(fehlerPfade(formular({ kaltmiete: { id: id(1), betrag: '0' } }))).toContain('kaltmiete.betrag')
    expect(fehlerPfade(formular({ kaltmiete: { id: id(1), betrag: '0,00' } }))).toContain('kaltmiete.betrag')
  })
  it('höchstens 2 Nachkommastellen', () => {
    expect(fehlerPfade(formular({ kaltmiete: { id: id(1), betrag: '800,001' } }))).toContain('kaltmiete.betrag')
  })
  it('Monatsbeträge höchstens 99.999,99 € – Kaltmiete, Nebenkosten und Zuschlag', () => {
    expect(gueltig(formular({ kaltmiete: { id: id(1), betrag: '99.999,99' } })).bestandteile[0].monatCent).toBe(9_999_999)
    expect(fehlerPfade(formular({ kaltmiete: { id: id(1), betrag: '100.000,00' } }))).toContain('kaltmiete.betrag')
    expect(fehlerPfade(formular({ betriebskosten: { id: id(2), betrag: '100.000,00', pauschale: false } }))).toContain('betriebskosten.betrag')
    expect(fehlerPfade(formular({ heizkosten: { id: id(3), betrag: '100.000,00', pauschale: true } }))).toContain('heizkosten.betrag')
    expect(fehlerPfade(formular({ zuschlaege: [{ id: id(4), bezeichnung: 'Stellplatz', betrag: '100.000,00' }] }))).toContain('zuschlaege.0.betrag')
  })
  it('übrige Beträge dürfen 0, aber nicht negativ sein', () => {
    expect(gueltig(formular({ betriebskosten: { id: id(2), betrag: '0', pauschale: false } })).bestandteile[1].monatCent).toBe(0)
    expect(fehlerPfade(formular({ betriebskosten: { id: id(2), betrag: '-1,00', pauschale: false } }))).toContain('betriebskosten.betrag')
    expect(fehlerPfade(formular({ kaution: '-1' }))).toContain('kaution')
    expect(fehlerPfade(formular({ kautionZurueckAm: '2025-01-01', kautionZurueck: '-0,01' }))).toContain('kautionZurueck')
  })
  it('Kautionsbeträge höchstens 999.999,99 €', () => {
    expect(gueltig(formular({ kaution: '999.999,99' })).kautionCent).toBe(99_999_999)
    expect(fehlerPfade(formular({ kaution: '1.000.000,00' }))).toContain('kaution')
    expect(fehlerPfade(formular({ kautionZurueckAm: '2025-01-01', kautionZurueck: '1.000.000,00' }))).toContain('kautionZurueck')
  })
})

describe('AC-20 – Reihenfolge der Daten (Grenzen beidseitig)', () => {
  it('Mietende am Mietbeginn ist erlaubt, einen Tag davor nicht', () => {
    expect(fehlerPfade(formular({ mietende: '2024-01-01' }))).toEqual([])
    expect(fehlerPfade(formular({ mietende: '2023-12-31' }))).toContain('mietende')
  })
  it('„von mir vermietet ab“ nicht vor Mietbeginn und nicht nach Mietende', () => {
    expect(fehlerPfade(formular({ vermietetAb: '2024-01-01', mietende: '2025-12-31' }))).toEqual([])
    expect(fehlerPfade(formular({ vermietetAb: '2025-12-31', mietende: '2025-12-31' }))).toEqual([])
    expect(fehlerPfade(formular({ vermietetAb: '2023-12-31' }))).toContain('vermietetAb')
    expect(fehlerPfade(formular({ vermietetAb: '2026-01-01', mietende: '2025-12-31' }))).toContain('vermietetAb')
  })
  it('„von mir vermietet bis“ nicht nach Mietende, nicht vor „ab“ bzw. Mietbeginn', () => {
    expect(fehlerPfade(formular({ vermietetBis: '2025-12-31', mietende: '2025-12-31' }))).toEqual([])
    expect(fehlerPfade(formular({ vermietetBis: '2026-01-01', mietende: '2025-12-31' }))).toContain('vermietetBis')
    expect(fehlerPfade(formular({ vermietetAb: '2024-06-01', vermietetBis: '2024-05-31' }))).toContain('vermietetBis')
    expect(fehlerPfade(formular({ vermietetBis: '2023-12-31' }))).toContain('vermietetBis')
  })
  it('„zurückgezahlt am“ nicht vor „erhalten am“; am selben Tag erlaubt', () => {
    const basis = { kaution: '2.400,00', kautionErhaltenAm: '2024-01-01', kautionZurueck: '2.400,00' }
    expect(fehlerPfade(formular({ ...basis, kautionZurueckAm: '2024-01-01' }))).toEqual([])
    expect(fehlerPfade(formular({ ...basis, kautionZurueckAm: '2023-12-31' }))).toContain('kautionZurueckAm')
  })
})

describe('AC-21 – Texte', () => {
  it('Zuschlags-Bezeichnung: fehlt bei Betrag → Fehler; 50 Zeichen ja, 51 nein; Rand wird entfernt', () => {
    expect(fehlerPfade(formular({ zuschlaege: [{ id: id(4), bezeichnung: '  ', betrag: '30,00' }] }))).toContain('zuschlaege.0.bezeichnung')
    expect(fehlerPfade(formular({ zuschlaege: [{ id: id(4), bezeichnung: 'x'.repeat(50), betrag: '30,00' }] }))).toEqual([])
    expect(fehlerPfade(formular({ zuschlaege: [{ id: id(4), bezeichnung: 'x'.repeat(51), betrag: '30,00' }] }))).toContain('zuschlaege.0.bezeichnung')
    const zuschlag = gueltig(formular({ zuschlaege: [{ id: id(4), bezeichnung: '  Stellplatz  ', betrag: '30,00' }] })).bestandteile[1]
    expect(zuschlag).toMatchObject({ art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 3000 })
  })
  it('Kautionskonto höchstens 200, Notiz höchstens 1.000 Zeichen; Rand wird entfernt', () => {
    expect(fehlerPfade(formular({ kautionskonto: 'k'.repeat(200) }))).toEqual([])
    expect(fehlerPfade(formular({ kautionskonto: 'k'.repeat(201) }))).toContain('kautionskonto')
    expect(fehlerPfade(formular({ notiz: 'n'.repeat(1000) }))).toEqual([])
    expect(fehlerPfade(formular({ notiz: 'n'.repeat(1001) }))).toContain('notiz')
    const d = gueltig(formular({ kautionskonto: '  Sparkasse DE00  ', notiz: '  Schlüssel 2x  ' }))
    expect(d.kautionskonto).toBe('Sparkasse DE00')
    expect(d.notiz).toBe('Schlüssel 2x')
  })
})

describe('AC-22 – Indexmiete', () => {
  it('nur Ausgangsmonat oder nur Indexstand wird abgelehnt', () => {
    expect(fehlerPfade(formular({ vertragsart: 'index', indexMonat: '10.2023' }))).toContain('indexStand')
    expect(fehlerPfade(formular({ vertragsart: 'index', indexStand: '117,6' }))).toContain('indexMonat')
  })
  it('Indexstand muss > 0 sein und hat höchstens eine Nachkommastelle', () => {
    expect(gueltig(formular({ vertragsart: 'index', indexMonat: '10.2023', indexStand: '117,6' }))).toMatchObject({
      indexMonat: '2023-10-01',
      indexStandZehntel: 1176,
    })
    expect(gueltig(formular({ vertragsart: 'index', indexMonat: '10.2023', indexStand: '0,1' })).indexStandZehntel).toBe(1)
    expect(fehlerPfade(formular({ vertragsart: 'index', indexMonat: '10.2023', indexStand: '0' }))).toContain('indexStand')
    expect(fehlerPfade(formular({ vertragsart: 'index', indexMonat: '10.2023', indexStand: '-117,6' }))).toContain('indexStand')
    expect(fehlerPfade(formular({ vertragsart: 'index', indexMonat: '10.2023', indexStand: '117,65' }))).toContain('indexStand')
  })
  it('ein Monat außerhalb 1–12 ist kein Ausgangsmonat; der gespeicherte Monat kommt als MM.JJJJ zurück', () => {
    expect(fehlerPfade(formular({ vertragsart: 'index', indexMonat: '13.2023', indexStand: '117,6' }))).toContain('indexMonat')
    expect(monatText('2023-10-01')).toBe('10.2023')
    expect(monatText(null)).toBe('')
  })
})

describe('AC-23 – Rückzahlung nur mit Datum und Betrag', () => {
  it('nur Datum → Fehler am Betrag; nur Betrag → Fehler am Datum', () => {
    expect(fehlerPfade(formular({ kautionZurueckAm: '2025-01-01' }))).toEqual(['kautionZurueck'])
    expect(fehlerPfade(formular({ kautionZurueck: '100,00' }))).toEqual(['kautionZurueckAm'])
  })
})

describe('AC-38, EC-9, EC-10 – Leeren entfernt den Wert', () => {
  it('geleerte optionale Felder werden zu „kein Wert“', () => {
    const d = gueltig(formular({ kautionskonto: '   ', notiz: '', kaution: '' }))
    expect(d).toMatchObject({ kautionskonto: null, notiz: null, kautionCent: null, kautionZurueckCent: null, kautionZurueckAm: null })
  })
  it('EC-9: bei Standard oder Staffelmiete sind Ausgangsmonat und Indexstand nicht mehr gespeichert', () => {
    for (const vertragsart of ['standard', 'staffel'] as const) {
      expect(gueltig(formular({ vertragsart, indexMonat: '10.2023', indexStand: '117,6' }))).toMatchObject({
        indexMonat: null,
        indexStandZehntel: null,
      })
    }
  })
  it('EC-10: leerer BK-/HK-Betrag = keine Position; Pauschale zählt zur Gesamtmiete', () => {
    const ohne = gueltig(formular())
    expect(ohne.bestandteile.map((b) => b.art)).toEqual(['kaltmiete'])
    const mit = gueltig(
      formular({
        betriebskosten: { id: id(2), betrag: '150,00', pauschale: true },
        heizkosten: { id: id(3), betrag: '90,50', pauschale: false },
        zuschlaege: [{ id: id(4), bezeichnung: 'Stellplatz', betrag: '40,00' }],
      })
    )
    expect(gesamtmieteCent(mit.bestandteile)).toBe(80000 + 15000 + 9050 + 4000)
  })
  it('Formular → gespeichert → Formular verliert keinen Betrag (Cent genau)', () => {
    const f = formular({ kaltmiete: { id: id(1), betrag: '1.234,56' }, kaution: '999.999,99' })
    const zurueck = alsFormular(gueltig(f))
    expect(zurueck.kaltmiete.betrag).toBe('1.234,56')
    expect(zurueck.kaution).toBe('999.999,99')
  })
})

describe('AC-16, EC-12 – Status nach Datum', () => {
  it('Beginn heute → aktiv, Beginn morgen → künftig', () => {
    expect(vertragStatus(laufzeit({ mietbeginn: HEUTE }), HEUTE)).toBe('aktiv')
    expect(vertragStatus(laufzeit({ mietbeginn: MORGEN }), HEUTE)).toBe('kuenftig')
  })
  it('Ende heute → aktiv, Ende gestern → beendet, ohne Ende → aktiv', () => {
    expect(vertragStatus(laufzeit({ mietende: HEUTE }), HEUTE)).toBe('aktiv')
    expect(vertragStatus(laufzeit({ mietende: GESTERN }), HEUTE)).toBe('beendet')
    expect(vertragStatus(laufzeit({}), HEUTE)).toBe('aktiv')
  })
  it('„von mir vermietet ab/bis“ gehen Mietbeginn/-ende vor', () => {
    expect(vertragStatus(laufzeit({ vermietetAb: MORGEN }), HEUTE)).toBe('kuenftig')
    expect(vertragStatus(laufzeit({ vermietetBis: GESTERN }), HEUTE)).toBe('beendet')
    expect(vertragStatus(laufzeit({ mietende: GESTERN, vermietetBis: GESTERN }), HEUTE)).toBe('beendet')
  })
  it('derselbe Vertrag wechselt den Status allein durch den Stichtag (EC-12)', () => {
    const v = laufzeit({ mietbeginn: MORGEN })
    expect(vertragStatus(v, HEUTE)).toBe('kuenftig')
    expect(vertragStatus(v, MORGEN)).toBe('aktiv')
  })
})

describe('Texte aus der Spec (AC-4, AC-9, AC-14, AC-15, AC-24, AC-26)', () => {
  it('AC-4: „5 Mietverträge“, „1 Mietvertrag“', () => {
    expect(anzahlText(5)).toBe('5 Mietverträge')
    expect(anzahlText(1)).toBe('1 Mietvertrag')
    expect(anzahlText(0)).toBe('0 Mietverträge')
  })
  it('AC-9: „WE 03 – Müller, Thomas; Müller, Anna“', () => {
    const mieter = [
      { vorname: 'Thomas', nachname: 'Müller' },
      { vorname: 'Anna', nachname: 'Müller' },
    ]
    expect(kopfzeile('WE 03', mieter)).toBe('WE 03 – Müller, Thomas; Müller, Anna')
  })
  it('AC-14: „Miete ab <von mir vermietet ab, sonst Mietbeginn>“', () => {
    expect(mieteAbText(laufzeit({ mietbeginn: '2024-01-01' }))).toBe('Miete ab 01.01.2024')
    expect(mieteAbText(laufzeit({ mietbeginn: '2020-05-01', vermietetAb: '2024-03-01' }))).toBe('Miete ab 01.03.2024')
  })
  it('AC-15: Einbehalt nur, wenn die Rückzahlung kleiner als der vereinbarte Betrag ist', () => {
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: 200000 })).toBe(40000)
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: 240000 })).toBeNull()
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: 241000 })).toBeNull()
    expect(einbehaltCent({ kautionCent: 240000, kautionZurueckCent: null })).toBeNull()
  })
  it('AC-24: Überschneidungsmeldung wörtlich', () => {
    expect(ueberschneidungText('Müller, Thomas', '2024-01-01')).toBe(
      'Überschneidet sich mit dem Vertrag Müller, Thomas ab 01.01.2024. Bitte dort zuerst das Mietende eintragen.'
    )
  })
  it('AC-26: Löschfrage wörtlich, bei beendeten mit Zusatz', () => {
    const frage = 'Mietvertrag WE 03 – Müller, Thomas endgültig löschen? Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten.'
    expect(loeschFrage('WE 03 – Müller, Thomas', 'aktiv')).toBe(frage)
    expect(loeschFrage('WE 03 – Müller, Thomas', 'beendet')).toBe(
      `${frage} Beendete Verträge besser behalten – sie belegen die Mieteinnahmen.`
    )
  })
})

describe('AC-25 – Vermietungszeitraum außerhalb der Eigentumszeit', () => {
  const w = (uebergang: string | null, verkauf: string | null) => ({ uebergang, verkauf })
  it('Beginn am Übergang ist innerhalb, einen Tag davor außerhalb', () => {
    expect(ausserhalbEigentum(laufzeit({ mietbeginn: '2024-01-01', mietende: '2024-12-31' }), w('2024-01-01', null))).toBe(false)
    expect(ausserhalbEigentum(laufzeit({ mietbeginn: '2023-12-31', mietende: '2024-12-31' }), w('2024-01-01', null))).toBe(true)
  })
  it('Ende am Verkaufsdatum ist innerhalb, danach oder ohne Ende außerhalb', () => {
    expect(ausserhalbEigentum(laufzeit({ mietende: '2025-06-30' }), w(null, '2025-06-30'))).toBe(false)
    expect(ausserhalbEigentum(laufzeit({ mietende: '2025-07-01' }), w(null, '2025-06-30'))).toBe(true)
    expect(ausserhalbEigentum(laufzeit({}), w(null, '2025-06-30'))).toBe(true)
  })
  it('„von mir vermietet ab/bis“ zählen statt Mietbeginn/-ende', () => {
    expect(ausserhalbEigentum(laufzeit({ mietbeginn: '2020-01-01', vermietetAb: '2024-01-01' }), w('2024-01-01', null))).toBe(false)
    expect(ausserhalbEigentum(laufzeit({ vermietetBis: '2025-06-30' }), w(null, '2025-06-30'))).toBe(false)
  })
})

describe('AC-27, AC-30 – Zusammenfassungen für Wohnungen und Mieter', () => {
  const vertrag = (n: number, teil: Partial<VertragUebersicht>): VertragUebersicht => ({
    id: id(100 + n),
    wohnung: { id: W1, bezeichnung: 'WE 03' },
    mieter: [{ id: M1, vorname: 'Thomas', nachname: 'Müller' }],
    bestandteile: [{ art: 'kaltmiete', monatCent: 80000 }],
    mietbeginn: '2024-01-01',
    mietende: null,
    vermietetAb: null,
    vermietetBis: null,
    ...teil,
  })
  it('AC-27: nur der aktive Vertrag liefert Mieter und Gesamtmiete; ohne aktiven fehlt die Wohnung', () => {
    const beendet = vertrag(1, { mietbeginn: '2020-01-01', mietende: '2023-12-31' })
    const aktiv = vertrag(2, { bestandteile: [{ art: 'kaltmiete', monatCent: 80000 }, { art: 'betriebskosten', monatCent: 15000 }] })
    expect(aktiveVertraegeJeWohnung([beendet, aktiv], HEUTE)).toEqual({ [W1]: { mieter: 'Müller, Thomas', gesamtmieteCent: 95000 } })
    expect(aktiveVertraegeJeWohnung([beendet], HEUTE)).toEqual({})
    expect(aktiveVertraegeJeWohnung([vertrag(3, { mietbeginn: MORGEN })], HEUTE)).toEqual({})
  })
  it('AC-30: ehemalig nur mit Verträgen, aber ohne aktiven oder künftigen; künftige zählen als Wohnung', () => {
    const nurBeendet = vertrag(1, { mietbeginn: '2020-01-01', mietende: '2023-12-31' })
    expect(mieterVertragsstand([nurBeendet], HEUTE)[M1]).toEqual({ wohnung: null, ehemalig: true })
    const kuenftig = vertrag(2, { mietbeginn: MORGEN, wohnung: { id: id(9), bezeichnung: 'WE 10' } })
    expect(mieterVertragsstand([nurBeendet, kuenftig], HEUTE)[M1]).toEqual({ wohnung: 'WE 10', ehemalig: false })
    expect(mieterVertragsstand([], HEUTE)[M1]).toBeUndefined()
  })
})
