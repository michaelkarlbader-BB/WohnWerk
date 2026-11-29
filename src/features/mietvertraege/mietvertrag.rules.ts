// Pure rules of the leases feature (PROJ-6): rental period, status, sums, texts, list order and
// the summaries other areas show (apartments, tenants). The reference date is always an input;
// money is whole cents - nothing here calculates with floating-point fractions.
import { datumText, type Datum } from '@/lib/betrag-datum.rules'
import { anzeigeName } from '@/features/mieter/mieter.rules'
import { mieteAmTag, stichtagFuerListe, type AnpassungKern, type Mietanpassung, type MietTeil, type TeilKern } from './mietanpassung.rules'

// ---- Domain types -----------------------------------------------------------------------

export type Vertragsart = 'standard' | 'staffel' | 'index'
export type Kautionsart = 'bar' | 'kautionskonto' | 'buergschaft'
export type Bestandteilart = 'kaltmiete' | 'betriebskosten' | 'heizkosten' | 'zuschlag'
export type Status = 'kuenftig' | 'aktiv' | 'beendet'

export const VERTRAGSARTEN: readonly { wert: Vertragsart; beschriftung: string }[] = [
  { wert: 'standard', beschriftung: 'Standard' },
  { wert: 'staffel', beschriftung: 'Staffelmiete' },
  { wert: 'index', beschriftung: 'Indexmiete' },
]

export const KAUTIONSARTEN: readonly { wert: Kautionsart; beschriftung: string }[] = [
  { wert: 'bar', beschriftung: 'Barkaution/Überweisung' },
  { wert: 'kautionskonto', beschriftung: 'Kautionskonto/Sparbuch' },
  { wert: 'buergschaft', beschriftung: 'Bürgschaft' },
]

export const STATUS_TEXT: Record<Status, string> = {
  kuenftig: 'künftig',
  aktiv: 'aktiv',
  beendet: 'beendet',
}

/** A tenant as a lease shows it ("Nachname, Vorname"). */
export type VertragsMieter = { id: string; vorname: string | null; nachname: string }

/** One monthly amount of a lease from the start of the rental (AC-13). */
export type Bestandteil = {
  id: string
  art: Bestandteilart
  /** Only for surcharges ("Stellplatz"); null otherwise. */
  bezeichnung: string | null
  monatCent: number
  /** "Pauschale statt Vorauszahlung" - only for operating and heating costs. */
  pauschale: boolean
  position: number
}

/** Term of the contract and the user's own rental period (AC-10, AC-16). */
export type Laufzeit = {
  mietbeginn: Datum
  mietende: Datum | null
  vermietetAb: Datum | null
  vermietetBis: Datum | null
}

/** Everything the user enters for one lease (without id and version); empty = null. */
export type MietvertragEingabe = Laufzeit & {
  wohnungId: string
  /** In the order they were added (AC-11). */
  mieterIds: string[]
  vertragsart: Vertragsart
  /** First day of the base month; only with "Indexmiete". */
  indexMonat: Datum | null
  /** Index level in tenths (117,6 → 1176); only with "Indexmiete". */
  indexStandZehntel: number | null
  kautionCent: number | null
  kautionsart: Kautionsart | null
  kautionErhaltenAm: Datum | null
  kautionskonto: string | null
  kautionZurueckAm: Datum | null
  kautionZurueckCent: number | null
  notiz: string | null
  bestandteile: Bestandteil[]
}

/**
 * A stored lease. `bestandteile` are the items from the start of the rental (the form); items an
 * adjustment added and the adjustments themselves come along when read (PROJ-7). Missing = none.
 */
export type Mietvertrag = MietvertragEingabe & {
  id: string
  version: number
  anpassungen?: Mietanpassung[]
  hinzugefuegt?: MietTeil[]
}

/** The fields of the overview (lists, "Verträge" tabs) - never deposit account or note (AC-39). */
export type VertragUebersicht = Laufzeit & {
  id: string
  wohnung: { id: string; bezeichnung: string }
  mieter: VertragsMieter[]
  /** All items, also those an adjustment added (PROJ-7). */
  bestandteile: (Pick<Bestandteil, 'art' | 'monatCent'> & TeilKern)[]
  /** Never the reason or the index level (data minimisation). Missing = none. */
  anpassungen?: AnpassungKern[]
}

/** What the selection lists offer (AC-11, EC-11, AC-25). */
export type AuswahlWohnung = { id: string; bezeichnung: string; uebergang: Datum | null; verkauf: Datum | null }
export type Auswahl = { wohnungen: AuswahlWohnung[]; mieter: VertragsMieter[] }

// ---- Rental period and status (AC-16, EC-8, EC-12) --------------------------------------------

/** "von mir vermietet ab", otherwise the start of the lease. */
export function vermietungsbeginn(l: Laufzeit): Datum {
  return l.vermietetAb ?? l.mietbeginn
}

/** "von mir vermietet bis", otherwise the end of the lease; null = open-ended. */
export function vermietungsende(l: Laufzeit): Datum | null {
  return l.vermietetBis ?? l.mietende
}

/** Future while the rental starts after the reference date, ended once it ended before it. */
export function vertragStatus(l: Laufzeit, stichtag: Datum): Status {
  if (vermietungsbeginn(l) > stichtag) return 'kuenftig'
  const ende = vermietungsende(l)
  if (ende !== null && ende < stichtag) return 'beendet'
  return 'aktiv'
}

/** AC-25: the rental starts before the handover or runs past the sale (or has no end). */
export function ausserhalbEigentum(l: Laufzeit, w: Pick<AuswahlWohnung, 'uebergang' | 'verkauf'>): boolean {
  const ende = vermietungsende(l)
  return (
    (w.uebergang !== null && vermietungsbeginn(l) < w.uebergang) ||
    (w.verkauf !== null && (ende === null || ende > w.verkauf))
  )
}

export const HINWEIS_AUSSERHALB = 'Der Vermietungszeitraum liegt teilweise außerhalb der Eigentumszeit der Wohnung.'

// ---- Rent on the reference date (PROJ-7 AC-28) ----------------------------------------------

/** All rent items of a stored lease for the adjustment rules (from the start and added ones). */
export function mietTeile(v: Pick<Mietvertrag, 'bestandteile' | 'hinzugefuegt'>): MietTeil[] {
  return [...v.bestandteile.map((b) => ({ ...b, hinzugefuegtDurch: null })), ...(v.hinzugefuegt ?? [])]
}

/** Rent items valid on the list's reference date: active → today, future → start, ended → last day. */
export function mieteAmStichtag(v: VertragUebersicht, heute: Datum) {
  return mieteAmTag(v.bestandteile, v.anpassungen ?? [], stichtagFuerListe(vermietungsbeginn(v), vermietungsende(v), heute))
}

// ---- Money (AC-14, AC-15, EC-10) ----------------------------------------------------------

/** Sum of all monthly amounts; flat rates count, missing positions do not exist. */
export function gesamtmieteCent(bestandteile: readonly Pick<Bestandteil, 'monatCent'>[]): number {
  return bestandteile.reduce((summe, b) => summe + b.monatCent, 0)
}

export function kaltmieteCent(bestandteile: readonly Pick<Bestandteil, 'art' | 'monatCent'>[]): number | null {
  return bestandteile.find((b) => b.art === 'kaltmiete')?.monatCent ?? null
}

/** Agreed minus repaid, only when both are known and less was repaid (AC-15). */
export function einbehaltCent(k: { kautionCent: number | null; kautionZurueckCent: number | null }): number | null {
  if (k.kautionCent === null || k.kautionZurueckCent === null) return null
  return k.kautionZurueckCent < k.kautionCent ? k.kautionCent - k.kautionZurueckCent : null
}

// ---- Texts ----------------------------------------------------------------------------------

/** "Müller, Thomas; Müller, Anna" in the order they were added (AC-2, AC-9). */
export function mieterText(mieter: readonly Omit<VertragsMieter, 'id'>[]): string {
  return mieter.map(anzeigeName).join('; ')
}

/** Header of the detail: "<Wohnung> – <Mieter>" (AC-9). */
export function kopfzeile(wohnung: string, mieter: readonly Omit<VertragsMieter, 'id'>[]): string {
  return [wohnung.trim(), mieterText(mieter)].filter(Boolean).join(' – ')
}

/** "Miete ab <Datum>" - from the start of the user's own rental (AC-14). */
export function mieteAbText(l: Laufzeit): string {
  return `Miete ab ${datumText(vermietungsbeginn(l))}`
}

/** "01.01.2024 – 31.12.2025" or "01.01.2024 – unbefristet". */
export function zeitraumText(l: Laufzeit): string {
  const ende = vermietungsende(l)
  return `${datumText(vermietungsbeginn(l))} – ${ende ? datumText(ende) : 'unbefristet'}`
}

/** Status bar of the list (AC-4). */
export function anzahlText(anzahl: number): string {
  return anzahl === 1 ? '1 Mietvertrag' : `${anzahl} Mietverträge`
}

/** Question before deleting (AC-26, PROJ-7 AC-24), with advice to keep ended leases. */
export function loeschFrage(kopf: string, status: Status | null): string {
  const frage = `Mietvertrag ${kopf} endgültig löschen? Miete, Mietanpassungen und Kaution werden mitgelöscht, die Mieter bleiben erhalten.`
  return status === 'beendet' ? `${frage} Beendete Verträge besser behalten – sie belegen die Mieteinnahmen.` : frage
}

/** AC-24: names the other lease by its tenants and the start of its rental. */
export function ueberschneidungText(mieter: string, beginn: Datum): string {
  return `Überschneidet sich mit dem Vertrag ${mieter} ab ${datumText(beginn)}. Bitte dort zuerst das Mietende eintragen.`
}

export const MELDUNG_GESPEICHERT = 'Mietvertrag gespeichert.'
export const MELDUNG_GELOESCHT = 'Mietvertrag gelöscht.'

// ---- List (AC-2, AC-3) ----------------------------------------------------------------------

export type ListenZeile = {
  id: string
  wohnungId: string
  wohnung: string
  mieter: string
  mietbeginn: Datum
  mietende: Datum | null
  beginn: Datum
  kaltmieteCent: number | null
  gesamtmieteCent: number
  status: Status
}

export type Sortierspalte = 'wohnung' | 'mieter' | 'mietbeginn' | 'mietende' | 'kaltmiete' | 'gesamtmiete' | 'status'
export type Richtung = 'auf' | 'ab'

export function listenZeile(v: VertragUebersicht, stichtag: Datum): ListenZeile {
  const miete = mieteAmStichtag(v, stichtag)
  return {
    id: v.id,
    wohnungId: v.wohnung.id,
    wohnung: v.wohnung.bezeichnung,
    mieter: mieterText(v.mieter),
    mietbeginn: v.mietbeginn,
    mietende: v.mietende,
    beginn: vermietungsbeginn(v),
    kaltmieteCent: kaltmieteCent(miete),
    gesamtmieteCent: gesamtmieteCent(miete),
    status: vertragStatus(v, stichtag),
  }
}

// German order, numbers compared naturally ("WE 2" before "WE 10").
const TEXT = new Intl.Collator('de-DE', { numeric: true, sensitivity: 'base' })
const STATUS_FOLGE: Record<Status, number> = { aktiv: 0, kuenftig: 1, beendet: 2 }

function spaltenWert(z: ListenZeile, spalte: Sortierspalte): string | number | null {
  switch (spalte) {
    case 'wohnung':
      return z.wohnung
    case 'mieter':
      return z.mieter
    case 'mietbeginn':
      return z.mietbeginn
    case 'mietende':
      return z.mietende
    case 'kaltmiete':
      return z.kaltmieteCent
    case 'gesamtmiete':
      return z.gesamtmieteCent
    case 'status':
      return STATUS_FOLGE[z.status]
  }
}

function vergleiche(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  // ISO dates compare correctly as plain strings; names in German order.
  return TEXT.compare(String(a), String(b))
}

/** Default order: apartment, then the newest rental first (ties never jump). */
function standardFolge(a: ListenZeile, b: ListenZeile): number {
  return (
    TEXT.compare(a.wohnung, b.wohnung) ||
    (a.beginn < b.beginn ? 1 : a.beginn > b.beginn ? -1 : 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )
}

/** Sorted copy. Empty values (open-ended lease) stay at the end in both directions. */
export function listeSortieren(zeilen: readonly ListenZeile[], spalte: Sortierspalte, richtung: Richtung): ListenZeile[] {
  const faktor = richtung === 'auf' ? 1 : -1
  return [...zeilen].sort((a, b) => {
    const wa = spaltenWert(a, spalte)
    const wb = spaltenWert(b, spalte)
    const leerA = wa === null || wa === ''
    const leerB = wb === null || wb === ''
    if (leerA !== leerB) return leerA ? 1 : -1
    if (leerA) return standardFolge(a, b)
    return faktor * vergleiche(wa as string | number, wb as string | number) || standardFolge(a, b)
  })
}

/** AC-3: ended leases only with "Beendete anzeigen". */
export function sichtbareZeilen(zeilen: readonly ListenZeile[], beendeteAnzeigen: boolean): ListenZeile[] {
  return beendeteAnzeigen ? [...zeilen] : zeilen.filter((z) => z.status !== 'beendet')
}

// ---- Summaries for other areas (AC-27, AC-28, AC-30, AC-31) ----------------------------------

/** AC-27: tenants and total rent of the active lease of each apartment (at most one, AC-24). */
export function aktiveVertraegeJeWohnung(
  uebersicht: readonly VertragUebersicht[],
  stichtag: Datum
): Record<string, { mieter: string; gesamtmieteCent: number }> {
  const ergebnis: Record<string, { mieter: string; gesamtmieteCent: number }> = {}
  for (const v of uebersicht) {
    if (vertragStatus(v, stichtag) !== 'aktiv') continue
    ergebnis[v.wohnung.id] = { mieter: mieterText(v.mieter), gesamtmieteCent: gesamtmieteCent(mieteAmStichtag(v, stichtag)) }
  }
  return ergebnis
}

/** One row of a "Verträge" tab (apartment or tenant). */
export type VertragsZeile = {
  id: string
  wohnung: string
  mieter: string
  zeitraum: string
  kaltmieteCent: number | null
  status: Status
}

function vertragsZeilen(vertraege: readonly VertragUebersicht[], stichtag: Datum): VertragsZeile[] {
  return [...vertraege]
    .sort((a, b) => {
      const ba = vermietungsbeginn(a)
      const bb = vermietungsbeginn(b)
      return ba < bb ? 1 : ba > bb ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
    })
    .map((v) => ({
      id: v.id,
      wohnung: v.wohnung.bezeichnung,
      mieter: mieterText(v.mieter),
      zeitraum: zeitraumText(v),
      kaltmieteCent: kaltmieteCent(mieteAmStichtag(v, stichtag)),
      status: vertragStatus(v, stichtag),
    }))
}

/** AC-28: all leases of one apartment, newest first. */
export function vertraegeDerWohnung(
  uebersicht: readonly VertragUebersicht[],
  wohnungId: string,
  stichtag: Datum
): VertragsZeile[] {
  return vertragsZeilen(
    uebersicht.filter((v) => v.wohnung.id === wohnungId),
    stichtag
  )
}

/** AC-31: all leases of one tenant, newest first. */
export function vertraegeDesMieters(
  uebersicht: readonly VertragUebersicht[],
  mieterId: string,
  stichtag: Datum
): VertragsZeile[] {
  return vertragsZeilen(
    uebersicht.filter((v) => v.mieter.some((m) => m.id === mieterId)),
    stichtag
  )
}

/**
 * AC-30: per tenant with at least one lease - the apartments of active and future leases
 * ("WE 03, WE 10", or null) and whether the tenant is a former one (leases, but none active or
 * future). Tenants without any lease are missing from the result: they are always shown.
 */
export function mieterVertragsstand(
  uebersicht: readonly VertragUebersicht[],
  stichtag: Datum
): Record<string, { wohnung: string | null; ehemalig: boolean }> {
  const wohnungen: Record<string, Set<string>> = {}
  for (const v of uebersicht) {
    const laufend = vertragStatus(v, stichtag) !== 'beendet'
    for (const m of v.mieter) {
      wohnungen[m.id] ??= new Set()
      if (laufend) wohnungen[m.id].add(v.wohnung.bezeichnung)
    }
  }
  const ergebnis: Record<string, { wohnung: string | null; ehemalig: boolean }> = {}
  for (const [id, menge] of Object.entries(wohnungen)) {
    const liste = [...menge].sort(TEXT.compare)
    ergebnis[id] = { wohnung: liste.length ? liste.join(', ') : null, ehemalig: liste.length === 0 }
  }
  return ergebnis
}
