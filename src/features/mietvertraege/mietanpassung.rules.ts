// Pure rules of the rent adjustments (PROJ-7). A rent adjustment stores only the change (new
// amount or "entfällt" per rent item, plus items it adds); the rent on any day is always computed
// from the rent at the start of the rental plus all adjustments up to that day. The reference date
// is always an input; money is whole cents, index levels whole tenths - no floating point.
// Only `import type` from mietvertrag.rules: that module imports this one at run time.
import { datumText, dezimalText, euroText, type Datum } from '@/lib/betrag-datum.rules'
import type { Bestandteilart } from './mietvertrag.rules'

// ---- Input types ----------------------------------------------------------------------------

/** A rent item as the adjustments see it; `hinzugefuegtDurch` null = valid from the start. */
export type MietTeil = {
  id: string
  art: Bestandteilart
  bezeichnung: string | null
  monatCent: number
  pauschale: boolean
  position: number
  hinzugefuegtDurch: string | null
}

/**
 * The least the rent calculation needs of a rent item (lists carry no names). Without
 * `hinzugefuegtDurch` an item counts as valid from the start.
 */
export type TeilKern = {
  id?: string
  monatCent: number
  position?: number
  hinzugefuegtDurch?: string | null
}

/** One position of an adjustment: new amount, or null = "entfällt" (AC-7). */
export type Aenderung = { bestandteilId: string; neuCent: number | null }

/** What the rent calculation needs of an adjustment (the overview never carries the reason). */
export type AnpassungKern = { id: string; gueltigAb: Datum; aenderungen: readonly Aenderung[] }

/** A full adjustment as the detail reads it. */
export type Mietanpassung = AnpassungKern & {
  version: number
  grund: string
  /** Index level in tenths (123,4 → 1234). */
  indexStandZehntel: number | null
}

export type AnpassungStatus = 'geplant' | 'wirksam'

export const STATUS_TEXT: Record<AnpassungStatus, string> = { geplant: 'geplant', wirksam: 'wirksam' }

// ---- Dates ----------------------------------------------------------------------------------

/** The calendar day before `datum` ("2025-03-01" → "2025-02-28"). */
export function vortag(datum: Datum): Datum {
  const [j, m, t] = datum.split('-').map(Number)
  return new Date(Date.UTC(j, m - 1, t - 1)).toISOString().slice(0, 10)
}

/** AC-4: planned while it starts after today, otherwise effective. */
export function anpassungStatus(gueltigAb: Datum, heute: Datum): AnpassungStatus {
  return gueltigAb > heute ? 'geplant' : 'wirksam'
}

/** AC-28: active → today, future → start of the rental, ended → its last day. */
export function stichtagFuerListe(beginn: Datum, ende: Datum | null, heute: Datum): Datum {
  if (beginn > heute) return beginn
  if (ende !== null && ende < heute) return ende
  return heute
}

// ---- Rent on a day ----------------------------------------------------------------------------

const nachDatum = <T extends { gueltigAb: Datum }>(a: T, b: T) => (a.gueltigAb < b.gueltigAb ? -1 : a.gueltigAb > b.gueltigAb ? 1 : 0)
const nachPosition = (a: TeilKern, b: TeilKern) => (a.position ?? 0) - (b.position ?? 0)
const abBeginn = (t: TeilKern) => !t.hinzugefuegtDurch

/**
 * The rent items valid on `tag` with their amount: items from the start, then per adjustment with
 * Gültig ab ≤ tag in date order - its added items join, each position sets the amount or drops the
 * item. `ohne` leaves one adjustment out (with the items it adds) - for the dialog (AC-6).
 */
export function mieteAmTag<T extends TeilKern>(
  teile: readonly T[],
  anpassungen: readonly AnpassungKern[],
  tag: Datum,
  ohne: string | null = null
): T[] {
  let gueltig = teile.filter(abBeginn).sort(nachPosition)
  const relevante = anpassungen.filter((a) => a.id !== ohne && a.gueltigAb <= tag).sort(nachDatum)
  for (const a of relevante) {
    const neu = new Map(a.aenderungen.map((x) => [x.bestandteilId, x.neuCent]))
    gueltig = gueltig.flatMap((t) => {
      if (t.id === undefined || !neu.has(t.id)) return [t]
      const cent = neu.get(t.id)!
      return cent === null ? [] : [{ ...t, monatCent: cent }]
    })
    gueltig.push(...teile.filter((t) => t.hinzugefuegtDurch === a.id).sort(nachPosition))
  }
  return gueltig
}

/** AC-6: the rent on the day before Gültig ab, without the adjustment being edited. */
export function standAmVortag(
  teile: readonly MietTeil[],
  anpassungen: readonly AnpassungKern[],
  gueltigAb: Datum,
  ohne: string | null
): MietTeil[] {
  return mieteAmTag(teile, anpassungen, vortag(gueltigAb), ohne)
}

export function summeCent(teile: readonly Pick<MietTeil, 'monatCent'>[]): number {
  return teile.reduce((s, t) => s + t.monatCent, 0)
}

export function kaltCent(teile: readonly Pick<MietTeil, 'art' | 'monatCent'>[]): number | null {
  return teile.find((t) => t.art === 'kaltmiete')?.monatCent ?? null
}

// ---- Texts ----------------------------------------------------------------------------------

/** "Kaltmiete", "BK-Vorauszahlung", "HK-Pauschale", or the surcharge's own name. */
export function teilName(t: Pick<MietTeil, 'art' | 'bezeichnung' | 'pauschale'>): string {
  switch (t.art) {
    case 'kaltmiete':
      return 'Kaltmiete'
    case 'betriebskosten':
      return t.pauschale ? 'BK-Pauschale' : 'BK-Vorauszahlung'
    case 'heizkosten':
      return t.pauschale ? 'HK-Pauschale' : 'HK-Vorauszahlung'
    case 'zuschlag':
      return t.bezeichnung ?? 'Zuschlag'
  }
}

/** "123,4" */
export function indexText(zehntel: number): string {
  return dezimalText(zehntel, 1)
}

/**
 * AC-3, AC-17: "Kaltmiete 650,00 → 680,00 €; Stellplatz neu 50,00 €; Garten entfällt; Index 123,4".
 * "alt" is always computed from the rent the day before (AC-13, EC-7).
 */
export function aenderungsText(
  a: AnpassungKern & { indexStandZehntel?: number | null },
  teile: readonly MietTeil[],
  anpassungen: readonly AnpassungKern[]
): string {
  const vorher = standAmVortag(teile, anpassungen, a.gueltigAb, a.id)
  const alleTeile = new Map(teile.map((t) => [t.id, t]))
  const teileVorher = new Map(vorher.map((t) => [t.id, t]))
  const reihenfolge = new Map(vorher.map((t, i) => [t.id, i]))
  const teilstuecke: string[] = []
  const positionen = [...a.aenderungen].sort(
    (x, y) => (reihenfolge.get(x.bestandteilId) ?? Infinity) - (reihenfolge.get(y.bestandteilId) ?? Infinity)
  )
  for (const p of positionen) {
    const teil = teileVorher.get(p.bestandteilId) ?? alleTeile.get(p.bestandteilId)
    if (!teil) continue
    const name = teilName(teil)
    if (p.neuCent === null) teilstuecke.push(`${name} entfällt`)
    else {
      const alt = teileVorher.get(p.bestandteilId)?.monatCent
      teilstuecke.push(alt === undefined ? `${name} ${euroText(p.neuCent)}` : `${name} ${dezimalText(alt, 2)} → ${euroText(p.neuCent)}`)
    }
  }
  for (const t of teile.filter((x) => x.hinzugefuegtDurch === a.id).sort(nachPosition)) {
    teilstuecke.push(`${teilName(t)} neu ${euroText(t.monatCent)}`)
  }
  if (a.indexStandZehntel != null) teilstuecke.push(`Index ${indexText(a.indexStandZehntel)}`)
  return teilstuecke.join('; ')
}

// ---- History (AC-3, AC-4, AC-13) ---------------------------------------------------------------

export type VerlaufZeile = {
  id: string
  gueltigAb: Datum
  grund: string
  aenderungen: string
  gesamtNachCent: number
  status: AnpassungStatus
  /** The row whose rent applies today (only while today lies in the rental period). */
  hervorgehoben: boolean
}

export type StartZeile = { datum: Datum; gesamtCent: number; hervorgehoben: boolean }

export const START_TEXT = 'Miete bei Vermietungsbeginn'

/** Rows newest first plus the start row "Miete bei Vermietungsbeginn". */
export function mietverlauf(
  teile: readonly MietTeil[],
  anpassungen: readonly Mietanpassung[],
  zeitraum: { beginn: Datum; ende: Datum | null },
  heute: Datum
): { zeilen: VerlaufZeile[]; start: StartZeile } {
  const imZeitraum = zeitraum.beginn <= heute && (zeitraum.ende === null || heute <= zeitraum.ende)
  const aufsteigend = [...anpassungen].sort(nachDatum)
  const heuteGilt = imZeitraum ? (aufsteigend.filter((a) => a.gueltigAb <= heute).at(-1)?.id ?? 'start') : null
  const zeilen = aufsteigend
    .map(
      (a): VerlaufZeile => ({
        id: a.id,
        gueltigAb: a.gueltigAb,
        grund: a.grund,
        aenderungen: aenderungsText(a, teile, anpassungen),
        gesamtNachCent: summeCent(mieteAmTag(teile, anpassungen, a.gueltigAb)),
        status: anpassungStatus(a.gueltigAb, heute),
        hervorgehoben: heuteGilt === a.id,
      })
    )
    .reverse()
  return {
    zeilen,
    start: {
      datum: zeitraum.beginn,
      gesamtCent: summeCent(teile.filter(abBeginn)),
      hervorgehoben: heuteGilt === 'start',
    },
  }
}

// ---- Tab "Miete" (AC-27) ------------------------------------------------------------------------

/** Rent today with the date of the newest effective adjustment; null without one. */
export function aktuelleMiete(
  teile: readonly MietTeil[],
  anpassungen: readonly AnpassungKern[],
  heute: Datum
): { ab: Datum; teile: MietTeil[]; gesamtCent: number } | null {
  const letzte = [...anpassungen].sort(nachDatum).filter((a) => a.gueltigAb <= heute).at(-1)
  if (!letzte) return null
  const geltend = mieteAmTag(teile, anpassungen, heute)
  return { ab: letzte.gueltigAb, teile: geltend, gesamtCent: summeCent(geltend) }
}

/** The earliest planned adjustment with the total rent from then on. */
export function naechsteAnpassung(
  teile: readonly MietTeil[],
  anpassungen: readonly AnpassungKern[],
  heute: Datum
): { ab: Datum; gesamtCent: number } | null {
  const naechste = [...anpassungen].sort(nachDatum).find((a) => a.gueltigAb > heute)
  if (!naechste) return null
  return { ab: naechste.gueltigAb, gesamtCent: summeCent(mieteAmTag(teile, anpassungen, naechste.gueltigAb)) }
}

export function aktuelleMieteText(ab: Datum): string {
  return `Aktuelle Miete (ab ${datumText(ab)})`
}

export function naechsteAnpassungText(ab: Datum, gesamtCent: number): string {
  return `Nächste Anpassung ab ${datumText(ab)}: Gesamtmiete ${euroText(gesamtCent)}`
}

// ---- Index rent (AC-15, AC-16) ------------------------------------------------------------------

/**
 * Index level of the newest adjustment with one before `gueltigAb` (without `ohne`), otherwise the
 * contract's base value, otherwise none. Without a valid date: the newest of all.
 */
export function basisIndex(
  anpassungen: readonly Pick<Mietanpassung, 'id' | 'gueltigAb' | 'indexStandZehntel'>[],
  gueltigAb: Datum | null,
  ohne: string | null,
  vertragIndexZehntel: number | null
): number | null {
  const frueher = anpassungen
    .filter((a) => a.id !== ohne && a.indexStandZehntel !== null && (gueltigAb === null || a.gueltigAb < gueltigAb))
    .sort(nachDatum)
    .at(-1)
  return frueher?.indexStandZehntel ?? vertragIndexZehntel
}

/**
 * Previous base rent × new level ÷ base level, rounded half up to the cent - whole numbers only
 * (cents × tenths), rounded once at the end. Returns the cents and the calculation text.
 */
export function indexVorschlag(kaltCent: number, neuZehntel: number, basisZehntel: number): { cent: number; text: string } {
  const zaehler = kaltCent * neuZehntel
  const cent = Math.floor((2 * zaehler + basisZehntel) / (2 * basisZehntel))
  return {
    cent,
    text: `${euroText(kaltCent)} × ${indexText(neuZehntel)} ÷ ${indexText(basisZehntel)} = ${euroText(cent)}`,
  }
}

// ---- Checks and messages ----------------------------------------------------------------------

/**
 * AC-19: Gültig ab lies after the start of the rental and on or before its end. With an
 * open-ended rental the message names only the start.
 */
export function gueltigAbPruefen(gueltigAb: Datum, beginn: Datum, ende: Datum | null): string | null {
  if (gueltigAb > beginn && (ende === null || gueltigAb <= ende)) return null
  return ausserhalbZeitraumText(beginn, ende)
}

export function ausserhalbZeitraumText(beginn: Datum, ende: Datum | null): string {
  return ende === null
    ? `Gültig ab muss nach dem Vermietungsbeginn (${datumText(beginn)}) liegen.`
    : `Gültig ab muss nach dem Vermietungsbeginn (${datumText(beginn)}) und spätestens am Vermietungsende (${datumText(ende)}) liegen.`
}

export const KEIN_AUSGANGSWERT =
  'Kein Ausgangswert erfasst – bitte im Vertrag (Registerkarte Allgemein) eintragen oder die Kaltmiete selbst angeben.'
export const DATUM_BELEGT = 'Für dieses Datum gibt es schon eine Anpassung – bitte diese bearbeiten.'
export const KEINE_AENDERUNG = 'Bitte ändere mindestens einen Betrag oder füge einen Bestandteil hinzu.'
export const KONFLIKT = 'Diese Mietanpassung wurde inzwischen an anderer Stelle geändert.'
export const HINWEIS_GRUND =
  'Kurz und sachlich, z. B. „Staffelstufe 3“ – bitte keine Angaben zu Gesundheit, Lebensumständen oder anderen sensiblen Themen.'
export const LEER_TEXT = 'Noch keine Mietanpassungen erfasst'
export const ZUERST_SPEICHERN = 'Bitte zuerst den Vertrag speichern.'
export const SPEICHERN_FEHLGESCHLAGEN = 'Speichern hat nicht geklappt. Bitte versuche es erneut.'
export const LOESCHEN_FEHLGESCHLAGEN = 'Löschen hat nicht geklappt. Bitte versuche es erneut.'
export const MELDUNG_GESPEICHERT = 'Mietanpassung gespeichert.'
export const MELDUNG_GELOESCHT = 'Mietanpassung gelöscht.'

/** AC-23 */
export function loeschFrage(gueltigAb: Datum): string {
  return `Mietanpassung ab ${datumText(gueltigAb)} endgültig löschen? Ab diesem Datum gilt dann wieder die vorherige Miete.`
}

/** AC-25 */
export function anpassungAusserhalbText(gueltigAb: Datum): string {
  return `Es gibt Mietanpassungen außerhalb des Vermietungszeitraums (ab ${datumText(gueltigAb)}). Bitte diese zuerst ändern oder löschen.`
}

/** AC-26 */
export function bestandteilInAnpassungText(gueltigAb: Datum | null): string {
  const ab = gueltigAb ? ` (ab ${datumText(gueltigAb)})` : ''
  return `Wird in Mietanpassungen verwendet${ab}. Bitte diese zuerst ändern oder löschen.`
}

/** EC-4 */
export function spaeterGeaendertText(gueltigAb: Datum): string {
  return `Spätere Anpassungen ändern diesen Bestandteil (ab ${datumText(gueltigAb)}). Bitte diese zuerst ändern oder löschen.`
}
