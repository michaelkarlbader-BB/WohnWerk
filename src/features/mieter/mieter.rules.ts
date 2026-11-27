// Pure rules of the tenants feature (PROJ-5): display name, duplicate key, list order, call
// target and status texts. No framework, no IO.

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

// ---- List order (AC-2, EC-4, EC-6) ----------------------------------------------------------

export type Sortierspalte = 'name' | 'telefon' | 'email'
export type Richtung = 'auf' | 'ab'

// German order: Ä next to A, upper/lower case ignored, numbers compared naturally.
const TEXT = new Intl.Collator('de-DE', { numeric: true, sensitivity: 'base' })
// Phone numbers sign by sign ("0171…" before "089…"), not as numbers.
const ZEICHEN = new Intl.Collator('de-DE', { sensitivity: 'base' })

function spaltenWert(m: ListenMieter, spalte: Sortierspalte): string {
  switch (spalte) {
    case 'name':
      return anzeigeName(m)
    case 'telefon':
      return m.telefon?.trim() ?? ''
    case 'email':
      return m.email?.trim() ?? ''
  }
}

/**
 * Sorted copy. Empty values stay at the end in both directions (EC-4); ties are ordered by name
 * and then by ID so the order never jumps.
 */
export function listeSortieren<T extends ListenMieter>(zeilen: readonly T[], spalte: Sortierspalte, richtung: Richtung): T[] {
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
