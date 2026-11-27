// Pure rules of the tenants feature (PROJ-5, PROJ-6 AC-30/AC-32): display name, duplicate key, list
// rows and order, call target and status texts. No framework, no IO.

export type Anrede = 'frau' | 'herr'

export const ANREDEN: readonly { wert: Anrede | null; beschriftung: string }[] = [
  { wert: 'frau', beschriftung: 'Frau' },
  { wert: 'herr', beschriftung: 'Herr' },
  { wert: null, beschriftung: 'keine Angabe' },
]

/** What the user enters; empty optional fields are null. */
export type MieterEingabe = {
  anrede: Anrede | null
  vorname: string | null
  nachname: string
  telefon: string | null
  email: string | null
  strasse: string | null
  plz: string | null
  ort: string | null
  notiz: string | null
}

export type Mieter = MieterEingabe & { id: string; version: number }

/** The fields the list needs (AC-2). */
export type ListenMieter = Pick<Mieter, 'id' | 'vorname' | 'nachname' | 'telefon' | 'email'>

/**
 * Lease facts of one tenant, supplied from outside (the route, PROJ-6 AC-30): the apartment text
 * from active and future leases (null = none) and whether the tenant is former (at least one lease,
 * none active or future).
 */
export type VertragsAngabe = { wohnung: string | null; ehemalig: boolean }

/** Lease facts by tenant ID; a tenant missing here has no lease. */
export type VertragsAngaben = Record<string, VertragsAngabe>

/** One row of the tenant list (AC-2, PROJ-6 AC-30). */
export type ListenZeile = ListenMieter & VertragsAngabe

const OHNE_VERTRAG: VertragsAngabe = { wohnung: null, ehemalig: false }

/** List rows: each tenant with its lease facts; without an entry no apartment and not former. */
export function listenZeilen(mieter: readonly ListenMieter[], angaben: VertragsAngaben = {}): ListenZeile[] {
  return mieter.map((m) => {
    const angabe = Object.prototype.hasOwnProperty.call(angaben, m.id) ? angaben[m.id] : OHNE_VERTRAG
    return { ...m, wohnung: angabe.wohnung, ehemalig: angabe.ehemalig }
  })
}

/** Former tenants only with "Ehemalige anzeigen"; tenants without a lease always (PROJ-6 AC-30). */
export function sichtbareZeilen<T extends Pick<ListenZeile, 'ehemalig'>>(zeilen: readonly T[], ehemaligeAnzeigen: boolean): T[] {
  return ehemaligeAnzeigen ? [...zeilen] : zeilen.filter((z) => !z.ehemalig)
}

type Name = { vorname: string | null; nachname: string }

/** "Nachname, Vorname", or only the last name without a first name (AC-2, AC-9, EC-4). */
export function anzeigeName({ vorname, nachname }: Name): string {
  const vor = vorname?.trim() ?? ''
  const nach = nachname.trim()
  return vor ? `${nach}, ${vor}` : nach
}

/**
 * Key for the "same name" question (AC-8): trimmed, lower case, no first name = empty. The same
 * rule as `public.save_tenant` in the database.
 */
export function namensSchluessel({ vorname, nachname }: Name): string {
  return `${(vorname ?? '').trim().toLowerCase()}|${nachname.trim().toLowerCase()}`
}

/** Status bar count (AC-3). */
export function anzahlText(anzahl: number): string {
  return `${anzahl} Mieter`
}

/** Refusal when the tenant belongs to a lease (PROJ-6 AC-32). */
export const LOESCHEN_HAT_VERTRAEGE = 'Der Mieter ist einem Mietvertrag zugeordnet und kann nicht gelöscht werden.'

/** Hint on a former tenant (PROJ-6 AC-30). */
export const HINWEIS_EHEMALIG = 'ehemalig'

/** Confirmation text before deleting (AC-17). */
export function loeschFrage(name: Name): string {
  return `Mieter ${anzeigeName(name)} endgültig löschen?`
}

/**
 * Target of the call link on the phone card (AC-4): "tel:" with "+" and digits only, or null
 * when the number holds no digit. After a country code ("+49" or "0049") the German "(0)" is
 * dropped: it marks the trunk 0 that is not dialled from abroad ("+49 (0)89" → "+4989"). Without
 * a country code it stays ("(0)89" → "089").
 */
export function anrufZiel(telefon: string | null): string | null {
  if (!telefon) return null
  const international = /^\s*(\+|00)/.test(telefon)
  const ohneVerbindungsnull = international ? telefon.replace(/\(\s*0\s*\)/g, '') : telefon
  const ziffern = ohneVerbindungsnull.replace(/[^\d+]/g, '')
  const ohnePlusMitten = ziffern.slice(0, 1) + ziffern.slice(1).replace(/\+/g, '')
  return /\d/.test(ohnePlusMitten) ? `tel:${ohnePlusMitten}` : null
}

// ---- List order (AC-2, EC-4, EC-6, PROJ-6 AC-30) ----------------------------------------------------------

export type Sortierspalte = 'name' | 'telefon' | 'email' | 'wohnung'
export type Richtung = 'auf' | 'ab'

// German order: Ä next to A, upper/lower case ignored, numbers compared naturally.
const TEXT = new Intl.Collator('de-DE', { numeric: true, sensitivity: 'base' })
// Phone numbers sign by sign ("0171…" before "089…"), not as numbers.
const ZEICHEN = new Intl.Collator('de-DE', { sensitivity: 'base' })

/** Rows to sort; the apartment text is only needed for the column "Wohnung". */
type SortierZeile = ListenMieter & { wohnung?: string | null }

function spaltenWert(m: SortierZeile, spalte: Sortierspalte): string {
  switch (spalte) {
    case 'name':
      return anzeigeName(m)
    case 'telefon':
      return m.telefon?.trim() ?? ''
    case 'email':
      return m.email?.trim() ?? ''
    case 'wohnung':
      return m.wohnung?.trim() ?? ''
  }
}

/**
 * Sorted copy. Empty values stay at the end in both directions (EC-4); ties are ordered by name
 * and then by ID so the order never jumps.
 */
export function listeSortieren<T extends SortierZeile>(zeilen: readonly T[], spalte: Sortierspalte, richtung: Richtung): T[] {
  const faktor = richtung === 'auf' ? 1 : -1
  return [...zeilen].sort((a, b) => {
    const wa = spaltenWert(a, spalte)
    const wb = spaltenWert(b, spalte)
    if ((wa === '') !== (wb === '')) return wa === '' ? 1 : -1
    const vergleich = spalte === 'telefon' ? ZEICHEN : TEXT
    return (
      faktor * vergleich.compare(wa, wb) ||
      TEXT.compare(anzeigeName(a), anzeigeName(b)) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    )
  })
}
