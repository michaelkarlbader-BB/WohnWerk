// Input rules of PROJ-6 for the form AND the server (one source). The form holds strings; the
// schema checks them and turns them into a MietvertragEingabe (trimmed, empty = null, money in
// whole cents, index level in tenths). Every message is German and names the field's own problem.
import { z } from 'zod'
import { dezimalLesen, dezimalText, gueltigesDatum } from '@/lib/betrag-datum.rules'
import type { Bestandteil, Kautionsart, MietvertragEingabe, Vertragsart } from './mietvertrag.rules'

// ---- Form values ---------------------------------------------------------------------------

export type NebenkostenFormular = { id: string; betrag: string; pauschale: boolean }
export type ZuschlagFormular = { id: string; bezeichnung: string; betrag: string }

export type MietvertragFormular = {
  wohnungId: string
  /** In the order they were added (AC-11). */
  mieterIds: string[]
  /** Dates as `YYYY-MM-DD` (date input), empty = none. */
  mietbeginn: string
  mietende: string
  vermietetAb: string
  vermietetBis: string
  vertragsart: Vertragsart
  /** "MM.JJJJ" */
  indexMonat: string
  /** "117,6" */
  indexStand: string
  kaltmiete: { id: string; betrag: string }
  betriebskosten: NebenkostenFormular
  heizkosten: NebenkostenFormular
  zuschlaege: ZuschlagFormular[]
  kaution: string
  kautionsart: Kautionsart | ''
  kautionErhaltenAm: string
  kautionskonto: string
  kautionZurueckAm: string
  kautionZurueck: string
  notiz: string
}

// ---- Limits and messages --------------------------------------------------------------------

export const MONAT_MAX_CENT = 9_999_999 // 99.999,99 €
export const KAUTION_MAX_CENT = 99_999_999 // 999.999,99 €
export const INDEX_MAX_ZEHNTEL = 99_999 // 9.999,9
export const MIETER_MAX = 10
export const ZUSCHLAEGE_MAX = 20

export const MELDUNG = {
  wohnungFehlt: 'Bitte wähle eine Wohnung.',
  wohnungWeg: 'Diese Wohnung gibt es nicht mehr.',
  mieterFehlt: 'Bitte wähle mindestens einen Mieter.',
  mieterDoppelt: 'Jeder Mieter darf nur einmal im Vertrag stehen.',
  mieterZuViele: `Höchstens ${MIETER_MAX} Mieter je Vertrag.`,
  mieterWeg: 'Diesen Mieter gibt es nicht mehr.',
  mietbeginnFehlt: 'Bitte gib den Mietbeginn ein.',
  datum: 'Bitte gib ein gültiges Datum ein.',
  mietendeVorBeginn: 'Das Mietende darf nicht vor dem Mietbeginn liegen.',
  vermietetAbVorBeginn: '„Von mir vermietet ab“ darf nicht vor dem Mietbeginn liegen.',
  vermietetAbNachEnde: '„Von mir vermietet ab“ darf nicht nach dem Mietende liegen.',
  vermietetBisNachEnde: '„Von mir vermietet bis“ darf nicht nach dem Mietende liegen.',
  vermietetBisVorAb: '„Von mir vermietet bis“ darf nicht vor „von mir vermietet ab“ liegen.',
  vermietetBisVorBeginn: '„Von mir vermietet bis“ darf nicht vor dem Mietbeginn liegen.',
  vertragsart: 'Bitte wähle Standard, Staffelmiete oder Indexmiete.',
  indexMonatFormat: 'Bitte gib den Monat als MM.JJJJ ein, z. B. 10.2023.',
  indexMonatFehlt: 'Bitte gib auch den Ausgangsmonat ein – oder lass beide Angaben leer.',
  indexStand: 'Der Indexstand muss größer als 0 sein und hat höchstens eine Nachkommastelle, z. B. 117,6.',
  indexStandFehlt: 'Bitte gib auch den Indexstand ein – oder lass beide Angaben leer.',
  betragFormat: 'Bitte gib einen Betrag wie 1.234,56 ein.',
  betragStellen: 'Höchstens 2 Nachkommastellen.',
  betragNegativ: 'Der Betrag darf nicht negativ sein.',
  betragFehlt: 'Bitte gib einen Betrag ein.',
  kaltmieteFehlt: 'Bitte gib die Kaltmiete ein.',
  kaltmieteNull: 'Die Kaltmiete muss größer als 0 sein.',
  monatZuGross: 'Höchstens 99.999,99 € im Monat.',
  kautionZuGross: 'Höchstens 999.999,99 €.',
  zuschlagBezeichnungFehlt: 'Bitte gib eine Bezeichnung ein, z. B. „Stellplatz“.',
  zuschlagBezeichnungZuLang: 'Die Bezeichnung darf höchstens 50 Zeichen haben.',
  zuschlaegeZuViele: `Höchstens ${ZUSCHLAEGE_MAX} Zuschläge je Vertrag.`,
  kautionsart: 'Bitte wähle eine Art der Kaution.',
  zurueckVorErhalten: '„Zurückgezahlt am“ darf nicht vor „erhalten am“ liegen.',
  zurueckDatumFehlt: 'Bitte gib auch das Datum der Rückzahlung ein.',
  zurueckBetragFehlt: 'Bitte gib auch den Rückzahlungsbetrag ein.',
  kautionskontoZuLang: 'Das Kautionskonto darf höchstens 200 Zeichen haben.',
  notizZuLang: 'Die Notiz darf höchstens 1.000 Zeichen haben.',
} as const

// ---- Field rules ----------------------------------------------------------------------------

type Ctx = { addIssue: (issue: { code: 'custom'; message: string; path?: (string | number)[] }) => void }

/** German amount → whole cents; null when empty; undefined after an error was reported. */
function centPruefen(text: string, ctx: Ctx, pfad?: (string | number)[]): number | null | undefined {
  const ergebnis = dezimalLesen(text, 2)
  if (ergebnis.ok) return ergebnis.wert
  const message =
    ergebnis.fehler === 'stellen' ? MELDUNG.betragStellen : ergebnis.fehler === 'negativ' ? MELDUNG.betragNegativ : MELDUNG.betragFormat
  ctx.addIssue({ code: 'custom', message, ...(pfad ? { path: pfad } : {}) })
  return undefined
}

function betrag(max: number, zuGross: string) {
  return z.string().superRefine((text, ctx) => {
    const cent = centPruefen(text, ctx)
    if (typeof cent === 'number' && cent > max) ctx.addIssue({ code: 'custom', message: zuGross })
  })
}

function datum(pflichtMeldung?: string) {
  return z.string().superRefine((wert, ctx) => {
    const t = wert.trim()
    if (t === '') {
      if (pflichtMeldung) ctx.addIssue({ code: 'custom', message: pflichtMeldung })
      return
    }
    if (!gueltigesDatum(t)) ctx.addIssue({ code: 'custom', message: MELDUNG.datum })
  })
}

function text(max: number, zuLang: string) {
  return z.string().superRefine((wert, ctx) => {
    if (wert.trim().length > max) ctx.addIssue({ code: 'custom', message: zuLang })
  })
}

const MONAT = /^(\d{1,2})\.(\d{4})$/

/** "10.2023" → "2023-10-01"; null when empty or not a month. */
export function monatLesen(text: string): string | null {
  const treffer = MONAT.exec(text.trim())
  if (!treffer) return null
  const monat = Number(treffer[1])
  const jahr = Number(treffer[2])
  if (monat < 1 || monat > 12 || jahr < 1900 || jahr > 2200) return null
  return `${jahr}-${String(monat).padStart(2, '0')}-01`
}

/** "2023-10-01" → "10.2023". */
export function monatText(datum: string | null): string {
  if (!datum) return ''
  const [jahr, monat] = datum.split('-')
  return `${monat}.${jahr}`
}

/** "117,6" → 1176 tenths; null when empty; undefined when invalid. */
function indexLesen(text: string): number | null | undefined {
  const ergebnis = dezimalLesen(text, 1)
  if (!ergebnis.ok) return undefined
  if (ergebnis.wert === null) return null
  return ergebnis.wert > 0 && ergebnis.wert <= INDEX_MAX_ZEHNTEL ? ergebnis.wert : undefined
}

const leerZuNull = (wert: string): string | null => (wert.trim() === '' ? null : wert.trim())
const cent = (wert: string) => (dezimalLesen(wert, 2) as { wert: number | null }).wert
const ID = z.uuid()

const nebenkostenSchema = z.object({ id: ID, betrag: betrag(MONAT_MAX_CENT, MELDUNG.monatZuGross), pauschale: z.boolean() })

/** Schema of the whole form. Output: MietvertragEingabe. Field errors carry the form path. */
export const mietvertragSchema = z
  .object({
    wohnungId: z.string().superRefine((wert, ctx) => {
      if (!ID.safeParse(wert).success) ctx.addIssue({ code: 'custom', message: MELDUNG.wohnungFehlt })
    }),
    mieterIds: z.array(ID, { error: MELDUNG.mieterFehlt }).superRefine((ids, ctx) => {
      if (ids.length === 0) ctx.addIssue({ code: 'custom', message: MELDUNG.mieterFehlt })
      else if (ids.length > MIETER_MAX) ctx.addIssue({ code: 'custom', message: MELDUNG.mieterZuViele })
      else if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: MELDUNG.mieterDoppelt })
    }),
    mietbeginn: datum(MELDUNG.mietbeginnFehlt),
    mietende: datum(),
    vermietetAb: datum(),
    vermietetBis: datum(),
    vertragsart: z.enum(['standard', 'staffel', 'index'], { error: MELDUNG.vertragsart }),
    indexMonat: z.string(),
    indexStand: z.string(),
    kaltmiete: z.object({
      id: ID,
      betrag: z.string().superRefine((text, ctx) => {
        const wert = centPruefen(text, ctx)
        if (wert === null) ctx.addIssue({ code: 'custom', message: MELDUNG.kaltmieteFehlt })
        else if (wert === 0) ctx.addIssue({ code: 'custom', message: MELDUNG.kaltmieteNull })
        else if (typeof wert === 'number' && wert > MONAT_MAX_CENT) ctx.addIssue({ code: 'custom', message: MELDUNG.monatZuGross })
      }),
    }),
    betriebskosten: nebenkostenSchema,
    heizkosten: nebenkostenSchema,
    zuschlaege: z
      .array(z.object({ id: ID, bezeichnung: z.string(), betrag: z.string() }))
      .max(ZUSCHLAEGE_MAX, { error: MELDUNG.zuschlaegeZuViele }),
    kaution: betrag(KAUTION_MAX_CENT, MELDUNG.kautionZuGross),
    kautionsart: z.enum(['bar', 'kautionskonto', 'buergschaft', ''], { error: MELDUNG.kautionsart }),
    kautionErhaltenAm: datum(),
    kautionskonto: text(200, MELDUNG.kautionskontoZuLang),
    kautionZurueckAm: datum(),
    kautionZurueck: betrag(KAUTION_MAX_CENT, MELDUNG.kautionZuGross),
    notiz: text(1000, MELDUNG.notizZuLang),
  })
  .superRefine((f, ctx) => {
    const d = (wert: string) => (gueltigesDatum(wert.trim()) ? wert.trim() : null)
    const beginn = d(f.mietbeginn)
    const ende = d(f.mietende)
    const ab = d(f.vermietetAb)
    const bis = d(f.vermietetBis)
    const fehler = (pfad: string, message: string) => ctx.addIssue({ code: 'custom', path: [pfad], message })

    // AC-20: order of the dates.
    if (beginn && ende && ende < beginn) fehler('mietende', MELDUNG.mietendeVorBeginn)
    if (ab && beginn && ab < beginn) fehler('vermietetAb', MELDUNG.vermietetAbVorBeginn)
    else if (ab && ende && ab > ende) fehler('vermietetAb', MELDUNG.vermietetAbNachEnde)
    if (bis && ende && bis > ende) fehler('vermietetBis', MELDUNG.vermietetBisNachEnde)
    else if (bis && ab && bis < ab) fehler('vermietetBis', MELDUNG.vermietetBisVorAb)
    else if (bis && beginn && bis < beginn) fehler('vermietetBis', MELDUNG.vermietetBisVorBeginn)

    // AC-12, AC-22: index values only with "Indexmiete", both or none (EC-9: otherwise ignored).
    if (f.vertragsart === 'index') {
      const monat = f.indexMonat.trim()
      const stand = f.indexStand.trim()
      if (monat !== '' && monatLesen(monat) === null) fehler('indexMonat', MELDUNG.indexMonatFormat)
      if (stand !== '' && indexLesen(stand) === undefined) fehler('indexStand', MELDUNG.indexStand)
      if (monat === '' && stand !== '') fehler('indexMonat', MELDUNG.indexMonatFehlt)
      if (stand === '' && monat !== '') fehler('indexStand', MELDUNG.indexStandFehlt)
    }

    // AC-21: surcharge rows - both empty is ignored, otherwise both are needed.
    f.zuschlaege.forEach((z, i) => {
      const bezeichnung = z.bezeichnung.trim()
      const betragLeer = z.betrag.trim() === ''
      if (bezeichnung === '' && betragLeer) return
      if (bezeichnung === '') ctx.addIssue({ code: 'custom', path: ['zuschlaege', i, 'bezeichnung'], message: MELDUNG.zuschlagBezeichnungFehlt })
      else if (bezeichnung.length > 50) {
        ctx.addIssue({ code: 'custom', path: ['zuschlaege', i, 'bezeichnung'], message: MELDUNG.zuschlagBezeichnungZuLang })
      }
      if (betragLeer) ctx.addIssue({ code: 'custom', path: ['zuschlaege', i, 'betrag'], message: MELDUNG.betragFehlt })
      else {
        const wert = centPruefen(z.betrag, ctx, ['zuschlaege', i, 'betrag'])
        if (typeof wert === 'number' && wert > MONAT_MAX_CENT) {
          ctx.addIssue({ code: 'custom', path: ['zuschlaege', i, 'betrag'], message: MELDUNG.monatZuGross })
        }
      }
    })

    // AC-23: repayment only with date and amount together; not before receipt (AC-20).
    const zurueckAm = d(f.kautionZurueckAm)
    const zurueckLeer = f.kautionZurueck.trim() === ''
    if (f.kautionZurueckAm.trim() !== '' && zurueckLeer) fehler('kautionZurueck', MELDUNG.zurueckBetragFehlt)
    if (f.kautionZurueckAm.trim() === '' && !zurueckLeer) fehler('kautionZurueckAm', MELDUNG.zurueckDatumFehlt)
    const erhalten = d(f.kautionErhaltenAm)
    if (zurueckAm && erhalten && zurueckAm < erhalten) fehler('kautionZurueckAm', MELDUNG.zurueckVorErhalten)
  })
  .transform((f): MietvertragEingabe => {
    const bestandteile: Bestandteil[] = [
      { id: f.kaltmiete.id, art: 'kaltmiete', bezeichnung: null, monatCent: cent(f.kaltmiete.betrag)!, pauschale: false, position: 0 },
    ]
    for (const art of ['betriebskosten', 'heizkosten'] as const) {
      const n = f[art]
      const wert = cent(n.betrag)
      // EC-10: an empty amount means there is no such position.
      if (wert !== null) bestandteile.push({ id: n.id, art, bezeichnung: null, monatCent: wert, pauschale: n.pauschale, position: bestandteile.length })
    }
    for (const z of f.zuschlaege) {
      if (z.bezeichnung.trim() === '' && z.betrag.trim() === '') continue
      bestandteile.push({
        id: z.id,
        art: 'zuschlag',
        bezeichnung: z.bezeichnung.trim(),
        monatCent: cent(z.betrag)!,
        pauschale: false,
        position: bestandteile.length,
      })
    }
    const index = f.vertragsart === 'index'
    return {
      wohnungId: f.wohnungId,
      mieterIds: f.mieterIds,
      mietbeginn: f.mietbeginn.trim(),
      mietende: leerZuNull(f.mietende),
      vermietetAb: leerZuNull(f.vermietetAb),
      vermietetBis: leerZuNull(f.vermietetBis),
      vertragsart: f.vertragsart,
      indexMonat: index ? monatLesen(f.indexMonat) : null,
      indexStandZehntel: index ? (indexLesen(f.indexStand) ?? null) : null,
      kautionCent: cent(f.kaution),
      kautionsart: f.kautionsart === '' ? null : f.kautionsart,
      kautionErhaltenAm: leerZuNull(f.kautionErhaltenAm),
      kautionskonto: leerZuNull(f.kautionskonto),
      kautionZurueckAm: leerZuNull(f.kautionZurueckAm),
      kautionZurueckCent: cent(f.kautionZurueck),
      notiz: leerZuNull(f.notiz),
      bestandteile,
    }
  })

/** Largest value of the database's integer column (lesson from PROJ-3 BUG-13). */
export const VERSION_MAX = 2_147_483_647

/**
 * The save request around the form values: new or existing, the record ID chosen by the browser
 * and the version the user opened (0 for a new lease). The values are checked with
 * `mietvertragSchema` separately.
 */
export const auftragSchema = z.object({
  neu: z.boolean(),
  id: z.uuid(),
  version: z.number().int().min(0).max(VERSION_MAX),
  werte: z.record(z.string(), z.unknown()),
})

export type Auftrag = { neu: boolean; id: string; version: number; werte: MietvertragFormular }

// ---- Conversion -----------------------------------------------------------------------------

const neueId = () => crypto.randomUUID()

export function leeresFormular(wohnungId = ''): MietvertragFormular {
  return {
    wohnungId,
    mieterIds: [],
    mietbeginn: '',
    mietende: '',
    vermietetAb: '',
    vermietetBis: '',
    vertragsart: 'standard',
    indexMonat: '',
    indexStand: '',
    kaltmiete: { id: neueId(), betrag: '' },
    betriebskosten: { id: neueId(), betrag: '', pauschale: false },
    heizkosten: { id: neueId(), betrag: '', pauschale: false },
    zuschlaege: [],
    kaution: '',
    kautionsart: '',
    kautionErhaltenAm: '',
    kautionskonto: '',
    kautionZurueckAm: '',
    kautionZurueck: '',
    notiz: '',
  }
}

const geld = (wert: number | null) => dezimalText(wert, 2)

/** Stored lease → form values. Rent items keep their IDs (PROJ-7 refers to them). */
export function alsFormular(v: MietvertragEingabe): MietvertragFormular {
  const teil = (art: Bestandteil['art']) => v.bestandteile.find((b) => b.art === art)
  const nebenkosten = (art: 'betriebskosten' | 'heizkosten'): NebenkostenFormular => {
    const b = teil(art)
    return b ? { id: b.id, betrag: geld(b.monatCent), pauschale: b.pauschale } : { id: neueId(), betrag: '', pauschale: false }
  }
  const kalt = teil('kaltmiete')
  return {
    wohnungId: v.wohnungId,
    mieterIds: [...v.mieterIds],
    mietbeginn: v.mietbeginn,
    mietende: v.mietende ?? '',
    vermietetAb: v.vermietetAb ?? '',
    vermietetBis: v.vermietetBis ?? '',
    vertragsart: v.vertragsart,
    indexMonat: monatText(v.indexMonat),
    indexStand: v.indexStandZehntel === null ? '' : dezimalText(v.indexStandZehntel, 1, false),
    kaltmiete: kalt ? { id: kalt.id, betrag: geld(kalt.monatCent) } : { id: neueId(), betrag: '' },
    betriebskosten: nebenkosten('betriebskosten'),
    heizkosten: nebenkosten('heizkosten'),
    zuschlaege: v.bestandteile
      .filter((b) => b.art === 'zuschlag')
      .sort((a, b) => a.position - b.position)
      .map((b) => ({ id: b.id, bezeichnung: b.bezeichnung ?? '', betrag: geld(b.monatCent) })),
    kaution: geld(v.kautionCent),
    kautionsart: v.kautionsart ?? '',
    kautionErhaltenAm: v.kautionErhaltenAm ?? '',
    kautionskonto: v.kautionskonto ?? '',
    kautionZurueckAm: v.kautionZurueckAm ?? '',
    kautionZurueck: geld(v.kautionZurueckCent),
    notiz: v.notiz ?? '',
  }
}
