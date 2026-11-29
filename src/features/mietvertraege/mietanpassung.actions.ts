'use server'

// Server Actions of PROJ-7: save and delete a rent adjustment. Every call checks access first
// (fail closed, the same check as `seiteSchuetzen`), checks the input with the shared schema and
// answers with fixed codes. Logs carry area, record id and code only - never an input value (AC-34).
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { AKTIVITAET_COOKIE } from '@/features/konto/konto.rules'
import { zugangPruefen } from '@/features/konto/zugang'
import { fehlerCode } from '@/lib/fehler-code'
import { createClient } from '@/lib/supabase/server'
import { istUuid } from './mietvertrag.data'
import * as daten from './mietanpassung.data'
import { anpassungAuftragSchema, anpassungSchema } from './mietanpassung.schema'

export type AnpassungAktionsCode = daten.AnpassungCode | 'nicht_angemeldet' | 'dienst_nicht_erreichbar'

export type AnpassungSpeichernErgebnis =
  | { ok: true; version: number }
  | { ok: false; code: 'ausserhalb_zeitraum'; beginn: string; ende: string | null }
  | { ok: false; code: 'bestandteil_spaeter_geaendert'; gueltigAb: string }
  | { ok: false; code: AnpassungAktionsCode; feldFehler?: Record<string, string> }

export type AnpassungLoeschenErgebnis =
  | { ok: true }
  | { ok: false; code: 'bestandteil_spaeter_geaendert'; gueltigAb: string }
  | { ok: false; code: 'nicht_angemeldet' | 'dienst_nicht_erreichbar' }

const BEREICH = 'mietanpassung'

/** Only the record id if it is one; anything else could be an input value. */
function protokollId(id: unknown): string {
  return typeof id === 'string' && istUuid(id) ? id : 'ungueltig'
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

/** First message per field ("gueltigAb", "aenderungen.2.neu"). */
function feldFehlerAus(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const feldFehler: Record<string, string> = {}
  for (const issue of issues) {
    const pfad = issue.path.map(String).join('.') || 'formular'
    feldFehler[pfad] ??= issue.message
  }
  return feldFehler
}

/** Lists of leases, apartments and tenants show the rent on the reference date (AC-28). */
function neuLaden() {
  revalidatePath('/mietvertraege', 'layout')
  revalidatePath('/wohnungen')
  revalidatePath('/mieter')
}

/** AC-10, AC-11, AC-18–AC-22, AC-30, AC-31, EC-1–EC-5: saves an adjustment at once. */
export async function mietanpassungSpeichern(auftrag: unknown): Promise<AnpassungSpeichernErgebnis> {
  const id = typeof auftrag === 'object' && auftrag !== null ? (auftrag as { id?: unknown }).id : undefined
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }

  const rahmen = anpassungAuftragSchema.safeParse(auftrag)
  if (!rahmen.success) return { ok: false, code: 'ungueltig' }
  const geprueft = anpassungSchema.safeParse(rahmen.data.werte)
  if (!geprueft.success) return { ok: false, code: 'ungueltig', feldFehler: feldFehlerAus(geprueft.error.issues) }

  let ergebnis: daten.AnpassungSpeicherErgebnis
  try {
    ergebnis = await daten.mietanpassungSpeichern({
      neu: rahmen.data.neu,
      id: rahmen.data.id,
      vertragId: rahmen.data.vertragId,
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

/** AC-23, EC-4: deletes an adjustment; already gone counts as done. */
export async function mietanpassungLoeschen(id: unknown): Promise<AnpassungLoeschenErgebnis> {
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }
  if (typeof id !== 'string' || !istUuid(id)) return { ok: true }
  let ergebnis: daten.AnpassungLoeschErgebnis
  try {
    ergebnis = await daten.mietanpassungLoeschen(id)
  } catch (fehler) {
    protokollieren('Löschen', id, fehlerCode(fehler))
    return { ok: false, code: 'dienst_nicht_erreichbar' }
  }
  if (ergebnis.ok) neuLaden()
  return ergebnis
}
