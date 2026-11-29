'use server'

// Server Actions of PROJ-6: save and delete a lease. Every call checks access first (fail closed,
// the same check as `seiteSchuetzen`), checks the input with the shared schema and answers with
// fixed codes. Logs carry area, record id and code only - never an input value (AC-41).
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { AKTIVITAET_COOKIE } from '@/features/konto/konto.rules'
import { zugangPruefen } from '@/features/konto/zugang'
import { fehlerCode } from '@/lib/fehler-code'
import { createClient } from '@/lib/supabase/server'
import * as daten from './mietvertrag.data'
import { auftragSchema, mietvertragSchema } from './mietvertrag.schema'

export type AktionsCode = daten.SpeicherCode | 'eingabe' | 'nicht_angemeldet' | 'dienst_nicht_erreichbar'

export type SpeichernErgebnis =
  | { ok: true; version: number }
  | { ok: false; code: 'ueberschneidung'; mieter: string; beginn: string }
  | { ok: false; code: 'mieter_fehlt'; mieterIds: string[] }
  | { ok: false; code: 'anpassung_ausserhalb'; gueltigAb: string }
  | { ok: false; code: 'bestandteil_in_anpassung'; bestandteilId: string | null; gueltigAb: string | null }
  | { ok: false; code: AktionsCode; feldFehler?: Record<string, string> }

export type LoeschenErgebnis = { ok: true } | { ok: false; code: 'nicht_angemeldet' | 'dienst_nicht_erreichbar' }

const BEREICH = 'mietvertraege'

/** Only the record id if it is one; anything else could be an input value. */
function protokollId(id: unknown): string {
  return typeof id === 'string' && daten.istUuid(id) ? id : 'ungueltig'
}

function protokollieren(aktion: string, id: unknown, code: string) {
  console.error(`[${BEREICH}] ${aktion} fehlgeschlagen`, { bereich: BEREICH, id: protokollId(id), code })
}

/** True only for a fully signed-in, active session (session, inactivity, second factor). */
async function hatZugang(): Promise<boolean> {
  try {
    const supabase = await createClient()
    const aktivitaet = (await cookies()).get(AKTIVITAET_COOKIE)?.value
    return (await zugangPruefen(supabase, aktivitaet, Date.now())).stufe === 'voll'
  } catch {
    return false
  }
}

/** First message per field ("mietbeginn", "zuschlaege.2.betrag"). */
function feldFehlerAus(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const feldFehler: Record<string, string> = {}
  for (const issue of issues) {
    const pfad = issue.path.map(String).join('.') || 'formular'
    feldFehler[pfad] ??= issue.message
  }
  return feldFehler
}

/** Lists of apartments and tenants show lease data, too (AC-27, AC-30). */
function neuLaden() {
  revalidatePath('/mietvertraege')
  revalidatePath('/wohnungen')
  revalidatePath('/mieter')
}

/**
 * AC-7, AC-17, AC-24, AC-33, AC-36, EC-1, EC-2, EC-5: saves a lease with all its tabs in one
 * transaction.
 */
export async function mietvertragSpeichern(auftrag: unknown): Promise<SpeichernErgebnis> {
  const id = typeof auftrag === 'object' && auftrag !== null ? (auftrag as { id?: unknown }).id : undefined
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }

  const rahmen = auftragSchema.safeParse(auftrag)
  if (!rahmen.success) return { ok: false, code: 'ungueltig' }
  const geprueft = mietvertragSchema.safeParse(rahmen.data.werte)
  if (!geprueft.success) return { ok: false, code: 'eingabe', feldFehler: feldFehlerAus(geprueft.error.issues) }

  let ergebnis: daten.SpeicherErgebnis
  try {
    ergebnis = await daten.mietvertragSpeichern({
      neu: rahmen.data.neu,
      id: rahmen.data.id,
      version: rahmen.data.version,
      eingabe: geprueft.data,
    })
  } catch (fehler) {
    protokollieren('Speichern', id, fehlerCode(fehler))
    return { ok: false, code: 'dienst_nicht_erreichbar' }
  }

  if (ergebnis.ok) {
    neuLaden()
    return ergebnis
  }
  if (ergebnis.code === 'ungueltig') protokollieren('Speichern', id, ergebnis.code)
  return ergebnis
}

/** AC-26: deletes the lease with rent items and tenant links; already gone counts as done. */
export async function mietvertragLoeschen(id: unknown): Promise<LoeschenErgebnis> {
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }
  if (typeof id !== 'string' || !daten.istUuid(id)) return { ok: true }
  try {
    await daten.mietvertragLoeschen(id)
  } catch (fehler) {
    protokollieren('Löschen', id, fehlerCode(fehler))
    return { ok: false, code: 'dienst_nicht_erreichbar' }
  }
  neuLaden()
  return { ok: true }
}
