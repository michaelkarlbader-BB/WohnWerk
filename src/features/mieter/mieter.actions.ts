'use server'

// Server Actions of PROJ-5: save and delete a tenant. Every call checks access first (fail
// closed, the same check as `seiteSchuetzen`), checks the input with the shared schema and
// answers with fixed codes. Logs carry area, record id and code only - never an input value
// (AC-26).
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { AKTIVITAET_COOKIE } from '@/features/konto/konto.rules'
import { zugangPruefen } from '@/features/konto/zugang'
import { fehlerCode } from '@/lib/fehler-code'
import { createClient } from '@/lib/supabase/server'
import * as daten from './mieter.data'
import { auftragSchema, mieterSchema } from './mieter.schema'

export type AktionsCode = daten.SpeicherCode | 'eingabe' | 'nicht_angemeldet' | 'dienst_nicht_erreichbar'

export type SpeichernErgebnis =
  | { ok: true; version: number }
  | { ok: false; code: 'name_vorhanden'; name: string }
  | { ok: false; code: AktionsCode; feldFehler?: Record<string, string> }

export type LoeschenErgebnis =
  | { ok: true }
  | { ok: false; code: 'nicht_angemeldet' | 'dienst_nicht_erreichbar' | 'hat_vertraege' }

const BEREICH = 'mieter'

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

/** First message per field ("nachname", "plz"). */
function feldFehlerAus(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const feldFehler: Record<string, string> = {}
  for (const issue of issues) {
    const pfad = issue.path.map(String).join('.') || 'formular'
    feldFehler[pfad] ??= issue.message
  }
  return feldFehler
}

/**
 * AC-6, AC-8, AC-11, AC-18: saves a tenant. `dubletteOk` is true after the user confirmed
 * "Trotzdem speichern?"; without it a tenant with the same name answers `name_vorhanden`.
 */
export async function mieterSpeichern(auftrag: unknown): Promise<SpeichernErgebnis> {
  const id = typeof auftrag === 'object' && auftrag !== null ? (auftrag as { id?: unknown }).id : undefined
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }

  const rahmen = auftragSchema.safeParse(auftrag)
  if (!rahmen.success) return { ok: false, code: 'ungueltig' }
  const geprueft = mieterSchema.safeParse(rahmen.data.werte)
  if (!geprueft.success) return { ok: false, code: 'eingabe', feldFehler: feldFehlerAus(geprueft.error.issues) }

  let ergebnis: daten.SpeicherErgebnis
  try {
    ergebnis = await daten.mieterSpeichern({
      neu: rahmen.data.neu,
      id: rahmen.data.id,
      version: rahmen.data.version,
      dubletteOk: rahmen.data.dubletteOk,
      eingabe: geprueft.data,
    })
  } catch (fehler) {
    protokollieren('Speichern', id, fehlerCode(fehler))
    return { ok: false, code: 'dienst_nicht_erreichbar' }
  }

  if (ergebnis.ok) {
    revalidatePath('/mieter')
    return ergebnis
  }
  if (ergebnis.code === 'ungueltig') protokollieren('Speichern', id, ergebnis.code)
  return ergebnis
}

/** AC-17: deletes the tenant; already gone counts as done. */
export async function mieterLoeschen(id: unknown): Promise<LoeschenErgebnis> {
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }
  if (typeof id !== 'string' || !daten.istUuid(id)) return { ok: true }
  let ergebnis: daten.LoeschErgebnis
  try {
    ergebnis = await daten.mieterLoeschen(id)
  } catch (fehler) {
    protokollieren('Löschen', id, fehlerCode(fehler))
    return { ok: false, code: 'dienst_nicht_erreichbar' }
  }
  // PROJ-6 AC-32: a tenant on a lease stays - an expected refusal, nothing changed, nothing to log.
  if (ergebnis === 'hat_vertraege') return { ok: false, code: 'hat_vertraege' }
  revalidatePath('/mieter')
  return { ok: true }
}
