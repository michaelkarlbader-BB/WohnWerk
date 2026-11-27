// Pure rules of PROJ-3 (apartments): only pure imports, the reference date is always an input.
// Money is whole cents, areas and percentages are whole hundredths, rooms whole tenths -
// nothing here calculates with floating-point fractions (design.md → Datenmodell).

import type { Datum } from '@/lib/betrag-datum.rules'

// ---- Domain types -----------------------------------------------------------------------

export type GrundanteilArt = 'euro' | 'prozent'
export type AfaModell = 'linear_2' | 'linear_2_5' | 'linear_3' | 'degressiv_5a'
export type Eigentumsform = 'allein' | 'mit'
export type AbrechnungsErgebnis = 'nachzahlung' | 'rueckzahlung'
/** PROJ-4 AC-1: bought, or built as owner-builder (Bauherr). */
export type Erwerbsart = 'kauf' | 'herstellung'

export type { Datum }

export type Miteigentuemer = { id: string; name: string; anteilHundertstel: number }
export type Vorauszahlung = { id: string; gueltigAb: Datum; monatCent: number }
export type Abrechnung = {
  id: string
  jahr: number
  ergebnis: AbrechnungsErgebnis
  betragCent: number
  zahlungsdatum: Datum | null
  ruecklageCent: number | null
  umlagefaehigCent: number | null
}

/** Everything the user enters for one apartment (without id and version). */
export type WohnungEingabe = {
  // Allgemein
  bezeichnung: string
  strasse: string
  plz: string
  ort: string
  lage: string | null
  wohnflaecheHundertstel: number | null
  zimmerZehntel: number | null
  mea: string | null
  aufteilungsplanNr: string | null
  stellplatzKeller: string | null
  notiz: string | null
  // WEG
  wohnanlage: string | null
  verwaltungFirma: string | null
  ansprechpartner: string | null
  telefon: string | null
  email: string | null
  amtsgericht: string | null
  grundbuchblatt: string | null
  // Kauf & AfA
  kaufdatum: Datum | null
  uebergang: Datum | null
  kaufpreisCent: number | null
  grundanteilArt: GrundanteilArt | null
  grundanteilCent: number | null
  grundanteilHundertstel: number | null
  nebenkostenCent: number | null
  baujahr: number | null
  afaModell: AfaModell | null
  sonderAfa: boolean
  // Verkauf
  verkaufsdatum: Datum | null
  verkaufspreisCent: number | null
  // Eigentum
  eigentumsform: Eigentumsform
  eigenerAnteilHundertstel: number | null
  miteigentuemer: Miteigentuemer[]
  // Hausgeld
  vorauszahlungen: Vorauszahlung[]
  abrechnungen: Abrechnung[]
  // Abschreibungsplan (PROJ-4)
  erwerbsart: Erwerbsart
  /** Only with `herstellung`. */
  fertigstellung: Datum | null
  /** Building basis from the cost statement / tax adviser; replaces the calculated basis. */
  bmgKostenabrechnungCent: number | null
  /** Only with Sonder-AfA § 7b. */
  bauantrag: Datum | null
  /** Only with degressive AfA and `herstellung`. */
  baubeginn: Datum | null
  /** Only with degressive AfA. */
  wechseljahr: number | null
}

export type Wohnung = WohnungEingabe & { id: string; version: number }

/** What the list needs of one apartment. */
export type ListenWohnung = Pick<
  Wohnung,
  | 'id'
  | 'bezeichnung'
  | 'strasse'
  | 'plz'
  | 'ort'
  | 'wohnflaecheHundertstel'
  | 'verkaufsdatum'
  | 'kaufpreisCent'
  | 'grundanteilArt'
  | 'uebergang'
  | 'afaModell'
> & { vorauszahlungen: Pick<Vorauszahlung, 'gueltigAb' | 'monatCent'>[] }

export const AFA_MODELLE: readonly { wert: AfaModell; beschriftung: string }[] = [
  { wert: 'linear_2', beschriftung: 'linear 2 %' },
  { wert: 'linear_2_5', beschriftung: 'linear 2,5 %' },
  { wert: 'linear_3', beschriftung: 'linear 3 %' },
  { wert: 'degressiv_5a', beschriftung: 'degressiv § 7 Abs. 5a EStG' },
]

// ---- Today, current fee, sold --------------------------------------------------------------

/** AC-25, EC-4, EC-8: the advance with the latest "valid from" that is not after the reference date. */
export function aktuelleVorauszahlung<T extends Pick<Vorauszahlung, 'gueltigAb'>>(
  liste: readonly T[],
  stichtag: Datum
): T | null {
  let aktuell: T | null = null
  for (const eintrag of liste) {
    if (eintrag.gueltigAb <= stichtag && (!aktuell || eintrag.gueltigAb > aktuell.gueltigAb)) {
      aktuell = eintrag
    }
  }
  return aktuell
}

/** EC-4: an advance that starts after the reference date is "planned". */
export function istGeplant(eintrag: Pick<Vorauszahlung, 'gueltigAb'>, stichtag: Datum): boolean {
  return eintrag.gueltigAb > stichtag
}

/** AC-28, EC-7: sold from the sale date on. */
export function istVerkauft(verkaufsdatum: Datum | null, stichtag: Datum): boolean {
  return verkaufsdatum !== null && verkaufsdatum <= stichtag
}

/** Advances sorted by "valid from", newest first (history of AC-25). */
export function vorauszahlungenSortiert<T extends Pick<Vorauszahlung, 'gueltigAb'>>(liste: readonly T[]): T[] {
  return [...liste].sort((a, b) => (a.gueltigAb < b.gueltigAb ? 1 : a.gueltigAb > b.gueltigAb ? -1 : 0))
}

// ---- Incomplete details (AC-18) ----------------------------------------------------------------

type Vollstaendigkeit = Pick<
  WohnungEingabe,
  'wohnflaecheHundertstel' | 'kaufpreisCent' | 'grundanteilArt' | 'uebergang' | 'afaModell'
>

/** Labels of the missing fields, in the order of the form; empty = complete. */
export function fehlendeAngaben(w: Vollstaendigkeit): string[] {
  const fehlend: string[] = []
  if (w.wohnflaecheHundertstel === null) fehlend.push('Wohnfläche')
  if (w.kaufpreisCent === null) fehlend.push('Kaufpreis')
  if (w.grundanteilArt === null) fehlend.push('Anteil Grund und Boden')
  if (w.uebergang === null) fehlend.push('Übergang von Nutzen und Lasten')
  if (w.afaModell === null) fehlend.push('AfA-Modell')
  return fehlend
}

export const HINWEIS_UNVOLLSTAENDIG = 'Angaben unvollständig'
export const HINWEIS_VERKAUFT = 'verkauft'

// ---- Building basis (AC-14) ------------------------------------------------------------------

type Bemessung = Pick<
  WohnungEingabe,
  'kaufpreisCent' | 'nebenkostenCent' | 'grundanteilArt' | 'grundanteilCent' | 'grundanteilHundertstel'
>

/** Integer division rounded half up (non-negative numerator, positive denominator). */
function teileKaufmaennisch(zaehler: bigint, nenner: bigint): bigint {
  return (zaehler * BigInt(2) + nenner) / (nenner * BigInt(2))
}

/**
 * (Kaufpreis + Nebenkosten) × (1 − Grundquote) in whole cents, rounded half up.
 * Grundquote = percent / 100, or land share in € / Kaufpreis. Null when the price or the land
 * share is missing (missing incidental costs count as 0).
 */
export function bemessungsgrundlageCent(w: Bemessung): number | null {
  if (w.kaufpreisCent === null || w.grundanteilArt === null) return null
  const basis = BigInt(w.kaufpreisCent) + BigInt(w.nebenkostenCent ?? 0)

  if (w.grundanteilArt === 'prozent') {
    if (w.grundanteilHundertstel === null) return null
    return Number(teileKaufmaennisch(basis * BigInt(10000 - w.grundanteilHundertstel), BigInt(10000)))
  }

  if (w.grundanteilCent === null || w.kaufpreisCent <= 0) return null
  const kaufpreis = BigInt(w.kaufpreisCent)
  return Number(teileKaufmaennisch(basis * (kaufpreis - BigInt(w.grundanteilCent)), kaufpreis))
}

// ---- Display formats ------------------------------------------------------------------------

const ZAHL_2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const ZAHL_BIS_2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/** Whole hundredths as German decimal text without unit, e.g. 6250 → "62,5". */
function hundertstelText(wert: number, festeStellen = false): string {
  return (festeStellen ? ZAHL_2 : ZAHL_BIS_2).format(wert / 100)
}

/** 6250 → "62,5 m²"; null → "–". */
export function flaecheText(hundertstel: number | null): string {
  return hundertstel === null ? '–' : `${hundertstelText(hundertstel)} m²`
}

/** 2550 → "25,5 %". */
export function prozentText(hundertstel: number): string {
  return `${hundertstelText(hundertstel)} %`
}

/** "Musterstraße 5, 12345 Musterstadt". */
export function anschriftText(w: Pick<WohnungEingabe, 'strasse' | 'plz' | 'ort'>): string {
  return `${w.strasse}, ${w.plz} ${w.ort}`
}

/** Header of the detail (AC-10): "<Bezeichnung> – <Straße mit Hausnummer>". */
export function detailKopf(w: Pick<WohnungEingabe, 'bezeichnung' | 'strasse'>): string {
  return [w.bezeichnung.trim(), w.strasse.trim()].filter(Boolean).join(' – ')
}

/** Status bar count (AC-4). */
export function anzahlText(anzahl: number): string {
  return anzahl === 1 ? '1 Wohnung' : `${anzahl} Wohnungen`
}

// ---- List (AC-2, AC-3) ------------------------------------------------------------------------

/**
 * PROJ-6 AC-27: tenants and total rent of the apartment's active lease, supplied from outside
 * (the route) - `wohnungen` never imports the lease code.
 */
export type ListenVertrag = { mieter: string; gesamtmieteCent: number }

export type ListenZeile = ListenWohnung & {
  aktuellesHausgeldCent: number | null
  /** Tenant text of the active lease ("A; B"); null without an active lease. */
  mieter: string | null
  /** Total monthly rent of the active lease in cents; null without an active lease. */
  gesamtmieteCent: number | null
  verkauft: boolean
  unvollstaendig: boolean
  /** "verkauft", "Angaben unvollständig", both, or "". */
  hinweis: string
}

export type Sortierspalte =
  | 'bezeichnung'
  | 'anschrift'
  | 'wohnflaeche'
  | 'hausgeld'
  | 'mieter'
  | 'gesamtmiete'
  | 'hinweis'
export type Richtung = 'auf' | 'ab'

export function listenZeile(w: ListenWohnung, stichtag: Datum, vertrag?: ListenVertrag | null): ListenZeile {
  const verkauft = istVerkauft(w.verkaufsdatum, stichtag)
  const unvollstaendig = fehlendeAngaben(w).length > 0
  return {
    ...w,
    aktuellesHausgeldCent: aktuelleVorauszahlung(w.vorauszahlungen, stichtag)?.monatCent ?? null,
    mieter: vertrag?.mieter.trim() ? vertrag.mieter : null,
    gesamtmieteCent: vertrag?.gesamtmieteCent ?? null,
    verkauft,
    unvollstaendig,
    hinweis: [verkauft && HINWEIS_VERKAUFT, unvollstaendig && HINWEIS_UNVOLLSTAENDIG]
      .filter(Boolean)
      .join(' · '),
  }
}

// German order, numbers compared naturally ("WE 2" before "WE 10").
const TEXT = new Intl.Collator('de-DE', { numeric: true, sensitivity: 'base' })

function vergleiche(a: string | number | null, b: string | number | null): number {
  if (a === null || a === '') return b === null || b === '' ? 0 : 1
  if (b === null || b === '') return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return TEXT.compare(String(a), String(b))
}

function spaltenWert(z: ListenZeile, spalte: Sortierspalte): string | number | null {
  switch (spalte) {
    case 'bezeichnung':
      return z.bezeichnung
    case 'anschrift':
      return anschriftText(z)
    case 'wohnflaeche':
      return z.wohnflaecheHundertstel
    case 'hausgeld':
      return z.aktuellesHausgeldCent
    case 'mieter':
      return z.mieter
    case 'gesamtmiete':
      return z.gesamtmieteCent
    case 'hinweis':
      return z.hinweis
  }
}

/**
 * Sorted copy. Empty values stay at the end in both directions; ties are ordered by name so the
 * order never jumps.
 */
export function listeSortieren(zeilen: readonly ListenZeile[], spalte: Sortierspalte, richtung: Richtung): ListenZeile[] {
  const faktor = richtung === 'auf' ? 1 : -1
  return [...zeilen].sort((a, b) => {
    const wa = spaltenWert(a, spalte)
    const wb = spaltenWert(b, spalte)
    const leerA = wa === null || wa === ''
    const leerB = wb === null || wb === ''
    if (leerA !== leerB) return leerA ? 1 : -1
    return faktor * vergleiche(wa, wb) || TEXT.compare(a.bezeichnung, b.bezeichnung)
  })
}

/** AC-3, EC-7: sold apartments only with "Verkaufte anzeigen". */
export function sichtbareZeilen(zeilen: readonly ListenZeile[], verkaufteAnzeigen: boolean): ListenZeile[] {
  return verkaufteAnzeigen ? [...zeilen] : zeilen.filter((z) => !z.verkauft)
}
