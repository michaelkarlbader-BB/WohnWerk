// Deutsche Zahlen und Daten – reine Helfer, von mehreren Features genutzt (PROJ-3, PROJ-6).
// Keine Imports aus Features; Beträge sind ganze Cent, nie Gleitkomma-Bruchteile.

/** Calendar date as `YYYY-MM-DD`. */
export type Datum = string

// ---- German decimal numbers ---------------------------------------------------------------

export type DezimalErgebnis =
  | { ok: true; wert: number | null }
  | { ok: false; fehler: 'format' | 'stellen' | 'negativ' }

const ZAHL = /^(-)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/

/**
 * Reads "1.234,56", "1234,5" or "62" as a whole number of 10^-stellen units, without floating
 * point: ("1.234,56", 2) → 123456. Empty → null. Thousands separators only in groups of three.
 */
export function dezimalLesen(text: string, stellen: number): DezimalErgebnis {
  const wert = text.trim()
  if (wert === '') return { ok: true, wert: null }
  const treffer = ZAHL.exec(wert)
  if (!treffer) return { ok: false, fehler: 'format' }
  const [, minus, ganz, nachkomma = ''] = treffer
  if (nachkomma.length > stellen) return { ok: false, fehler: 'stellen' }
  const zahl = Number(ganz.replaceAll('.', '') + nachkomma.padEnd(stellen, '0'))
  if (!Number.isSafeInteger(zahl)) return { ok: false, fehler: 'format' }
  if (minus && zahl !== 0) return { ok: false, fehler: 'negativ' }
  return { ok: true, wert: zahl }
}

const ANZEIGE = [0, 1, 2].map(
  (stellen) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen })
)
const ANZEIGE_FREI = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/**
 * Whole units back to German input text: (123456, 2) → "1.234,56". `fest`: always all decimals
 * (money); otherwise only the needed ones ("62,5"). Null → "".
 */
export function dezimalText(wert: number | null, stellen: number, fest = true): string {
  if (wert === null) return ''
  const zahl = wert / 10 ** stellen
  return fest ? ANZEIGE[stellen].format(zahl) : ANZEIGE_FREI.format(zahl)
}

// ---- Dates ----------------------------------------------------------------------------------

const DATUM = /^\d{4}-\d{2}-\d{2}$/

/** Real calendar date as `YYYY-MM-DD`. */
export function gueltigesDatum(wert: string): boolean {
  if (!DATUM.test(wert)) return false
  const [j, m, t] = wert.split('-').map(Number)
  const d = new Date(Date.UTC(j, m - 1, t))
  return d.getUTCFullYear() === j && d.getUTCMonth() === m - 1 && d.getUTCDate() === t
}

/** Today's calendar date in Europe/Berlin for a point in time (the server runs in UTC). */
export function heuteBerlin(zeitpunkt: Date): Datum {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(zeitpunkt)
}

/** "2026-11-22" → "22.11.2026"; null → "–". */
export function datumText(datum: Datum | null): string {
  if (!datum) return '–'
  const [jahr, monat, tag] = datum.split('-')
  return `${tag}.${monat}.${jahr}`
}

// ---- Money ----------------------------------------------------------------------------------

const EURO = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 123456 → "1.234,56 €"; null → "–". */
export function euroText(cent: number | null): string {
  return cent === null ? '–' : `${EURO.format(cent / 100)} €`
}
