// Input rules of a rent adjustment (PROJ-7) for the dialog AND the server (one source). The form
// holds strings; the schema checks them and turns them into an AnpassungEingabe (trimmed, money in
// whole cents, index level in tenths). Every message is German and names the field's own problem.
import { z } from 'zod'
import { dezimalLesen, gueltigesDatum, type Datum } from '@/lib/betrag-datum.rules'
import type { Aenderung } from './mietanpassung.rules'
import { INDEX_MAX_ZEHNTEL, MELDUNG as VERTRAG_MELDUNG, MONAT_MAX_CENT, VERSION_MAX } from './mietvertrag.schema'

// ---- Form values ---------------------------------------------------------------------------

export type HinzuArt = 'zuschlag' | 'betriebskosten' | 'heizkosten'

/** One row per rent item valid the day before: "neu" empty = unchanged (AC-6). */
export type AenderungFormular = {
  bestandteilId: string
  /** Only for the messages of the base rent; the database checks it again. */
  art?: string
  neu: string
  entfaellt: boolean
}

export type HinzuFormular = { id: string; art: HinzuArt; bezeichnung: string; betrag: string; pauschale: boolean }

export type AnpassungFormular = {
  /** `YYYY-MM-DD` (date input) */
  gueltigAb: string
  grund: string
  /** "123,4", empty = none */
  indexStand: string
  aenderungen: AenderungFormular[]
  hinzu: HinzuFormular[]
}

export type HinzuEingabe = {
  id: string
  art: HinzuArt
  bezeichnung: string | null
  monatCent: number
  pauschale: boolean
  position: number
}

export type AnpassungEingabe = {
  gueltigAb: Datum
  grund: string
  indexStandZehntel: number | null
  aenderungen: Aenderung[]
  hinzu: HinzuEingabe[]
}

// ---- Limits and messages --------------------------------------------------------------------

export const AENDERUNGEN_MAX = 30
export const HINZU_MAX = 20
export const GRUND_MAX = 200
/** Upper bound of form rows (one per valid rent item), against oversized requests. */
const ZEILEN_MAX = 100

export const MELDUNG = {
  gueltigAbFehlt: 'Bitte gib das Datum ein, ab dem die Anpassung gilt.',
  datum: VERTRAG_MELDUNG.datum,
  grundFehlt: 'Bitte gib einen Grund ein, z. B. „Staffelstufe 3“.',
  grundZuLang: `Der Grund darf höchstens ${GRUND_MAX} Zeichen haben.`,
  indexStand: VERTRAG_MELDUNG.indexStand,
  betragFormat: VERTRAG_MELDUNG.betragFormat,
  betragStellen: VERTRAG_MELDUNG.betragStellen,
  betragNegativ: VERTRAG_MELDUNG.betragNegativ,
  betragFehlt: VERTRAG_MELDUNG.betragFehlt,
  monatZuGross: VERTRAG_MELDUNG.monatZuGross,
  kaltmieteNull: VERTRAG_MELDUNG.kaltmieteNull,
  kaltmieteEntfaellt: 'Die Kaltmiete kann nicht entfallen.',
  bezeichnungFehlt: VERTRAG_MELDUNG.zuschlagBezeichnungFehlt,
  bezeichnungZuLang: VERTRAG_MELDUNG.zuschlagBezeichnungZuLang,
  zuVieleAenderungen: `Höchstens ${AENDERUNGEN_MAX} Änderungen je Anpassung.`,
  zuVieleHinzu: `Höchstens ${HINZU_MAX} hinzugefügte Bestandteile je Anpassung.`,
  doppelt: 'Jeder Bestandteil darf nur einmal geändert werden.',
  nebenkostenDoppelt: 'Je Anpassung höchstens eine Betriebs- und eine Heizkosten-Position.',
  keineAenderung: 'Bitte ändere mindestens einen Betrag oder füge einen Bestandteil hinzu.',
} as const

// ---- Field rules ----------------------------------------------------------------------------

type Ctx = z.RefinementCtx

/** German amount → whole cents; null when empty; undefined after an error was reported. */
function centPruefen(text: string, ctx: Ctx, pfad: (string | number)[]): number | null | undefined {
  const ergebnis = dezimalLesen(text, 2)
  if (!ergebnis.ok) {
    const message =
      ergebnis.fehler === 'stellen' ? MELDUNG.betragStellen : ergebnis.fehler === 'negativ' ? MELDUNG.betragNegativ : MELDUNG.betragFormat
    ctx.addIssue({ code: 'custom', message, path: pfad })
    return undefined
  }
  if (ergebnis.wert !== null && ergebnis.wert > MONAT_MAX_CENT) {
    ctx.addIssue({ code: 'custom', message: MELDUNG.monatZuGross, path: pfad })
    return undefined
  }
  return ergebnis.wert
}

/** "123,4" → 1234 tenths; null when empty; undefined when invalid (> 0, ≤ 9.999,9, one decimal). */
export function indexLesen(text: string): number | null | undefined {
  const ergebnis = dezimalLesen(text, 1)
  if (!ergebnis.ok) return undefined
  if (ergebnis.wert === null) return null
  return ergebnis.wert > 0 && ergebnis.wert <= INDEX_MAX_ZEHNTEL ? ergebnis.wert : undefined
}

const cent = (text: string) => (dezimalLesen(text, 2) as { wert: number | null }).wert
/** A row counts as a change when it drops the item or carries an amount. */
const istAenderung = (a: AenderungFormular) => a.entfaellt || a.neu.trim() !== ''

const ID = z.uuid()

/** Schema of the dialog. Output: AnpassungEingabe. Field errors carry the form path. */
export const anpassungSchema = z
  .object({
    gueltigAb: z.string(),
    grund: z.string(),
    indexStand: z.string(),
    aenderungen: z
      .array(z.object({ bestandteilId: ID, art: z.string().optional(), neu: z.string(), entfaellt: z.boolean() }))
      .max(ZEILEN_MAX, { error: MELDUNG.zuVieleAenderungen }),
    hinzu: z
      .array(
        z.object({
          id: ID,
          art: z.enum(['zuschlag', 'betriebskosten', 'heizkosten']),
          bezeichnung: z.string(),
          betrag: z.string(),
          pauschale: z.boolean(),
        })
      )
      .max(HINZU_MAX, { error: MELDUNG.zuVieleHinzu }),
  })
  .superRefine((f, ctx) => {
    const fehler = (pfad: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path: pfad, message })

    // AC-18, AC-19: Gültig ab is required and a real date (the rental period is checked by the database).
    const gueltigAb = f.gueltigAb.trim()
    if (gueltigAb === '') fehler(['gueltigAb'], MELDUNG.gueltigAbFehlt)
    else if (!gueltigesDatum(gueltigAb)) fehler(['gueltigAb'], MELDUNG.datum)

    // AC-18, AC-22: reason 1–200 characters after trimming.
    const grund = f.grund.trim()
    if (grund === '') fehler(['grund'], MELDUNG.grundFehlt)
    else if (grund.length > GRUND_MAX) fehler(['grund'], MELDUNG.grundZuLang)

    // AC-22: index level > 0, at most one decimal, ≤ 9.999,9.
    if (f.indexStand.trim() !== '' && indexLesen(f.indexStand) === undefined) fehler(['indexStand'], MELDUNG.indexStand)

    // AC-7, AC-21: changed amounts.
    const geaendert = f.aenderungen.filter(istAenderung)
    if (geaendert.length > AENDERUNGEN_MAX) fehler(['aenderungen'], MELDUNG.zuVieleAenderungen)
    const ids = geaendert.map((a) => a.bestandteilId)
    if (new Set(ids).size !== ids.length) fehler(['aenderungen'], MELDUNG.doppelt)
    f.aenderungen.forEach((a, i) => {
      const kalt = a.art === 'kaltmiete'
      if (a.entfaellt) {
        if (kalt) fehler(['aenderungen', i, 'neu'], MELDUNG.kaltmieteEntfaellt)
        return
      }
      const wert = centPruefen(a.neu, ctx, ['aenderungen', i, 'neu'])
      if (kalt && wert === 0) fehler(['aenderungen', i, 'neu'], MELDUNG.kaltmieteNull)
    })

    // AC-8, AC-21, AC-22: added items.
    for (const art of ['betriebskosten', 'heizkosten'] as const) {
      if (f.hinzu.filter((h) => h.art === art).length > 1) fehler(['hinzu'], MELDUNG.nebenkostenDoppelt)
    }
    f.hinzu.forEach((h, i) => {
      if (h.art === 'zuschlag') {
        const bezeichnung = h.bezeichnung.trim()
        if (bezeichnung === '') fehler(['hinzu', i, 'bezeichnung'], MELDUNG.bezeichnungFehlt)
        else if (bezeichnung.length > 50) fehler(['hinzu', i, 'bezeichnung'], MELDUNG.bezeichnungZuLang)
      }
      if (h.betrag.trim() === '') fehler(['hinzu', i, 'betrag'], MELDUNG.betragFehlt)
      else centPruefen(h.betrag, ctx, ['hinzu', i, 'betrag'])
    })

    // AC-18: at least one change or one added item.
    if (geaendert.length === 0 && f.hinzu.length === 0) fehler(['aenderungen'], MELDUNG.keineAenderung)
  })
  .transform(
    (f): AnpassungEingabe => ({
      gueltigAb: f.gueltigAb.trim(),
      grund: f.grund.trim(),
      indexStandZehntel: indexLesen(f.indexStand) ?? null,
      aenderungen: f.aenderungen
        .filter(istAenderung)
        .map((a) => ({ bestandteilId: a.bestandteilId, neuCent: a.entfaellt ? null : cent(a.neu) })),
      hinzu: f.hinzu.map((h, position) => ({
        id: h.id,
        art: h.art,
        bezeichnung: h.art === 'zuschlag' ? h.bezeichnung.trim() : null,
        monatCent: cent(h.betrag)!,
        // "Pauschale statt Vorauszahlung" only for operating and heating costs (AC-8).
        pauschale: h.art !== 'zuschlag' && h.pauschale,
        position,
      })),
    })
  )

/**
 * The save request around the dialog values: new or existing, the adjustment ID chosen by the
 * browser, the lease and the version the user opened (0 for a new adjustment).
 */
export const anpassungAuftragSchema = z.object({
  neu: z.boolean(),
  id: z.uuid(),
  vertragId: z.uuid(),
  version: z.number().int().min(0).max(VERSION_MAX),
  werte: z.record(z.string(), z.unknown()),
})

export type AnpassungAuftrag = { neu: boolean; id: string; vertragId: string; version: number; werte: AnpassungFormular }
