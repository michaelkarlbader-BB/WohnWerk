'use server'

// Server Actions of PROJ-3: save and delete an apartment. Every call checks access first
// (fail closed, the same check as `seiteSchuetzen`), checks the input with the shared schema
// using the server's date, and answers with fixed codes. Logs carry area, record id and code
// only - never an input value (AC-36).
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { AKTIVITAET_COOKIE } from '@/features/konto/konto.rules'
import { zugangPruefen } from '@/features/konto/zugang'
import { createClient } from '@/lib/supabase/server'
import * as daten from './wohnung.data'
import { heuteBerlin } from './wohnung.rules'
import { MELDUNG, wohnungSchema, type WohnungFormular } from './wohnung.schema'

export type AktionsCode = daten.SpeicherCode | 'eingabe' | 'nicht_angemeldet' | 'dienst_nicht_erreichbar'

export type SpeichernErgebnis =
  | { ok: true; version: number }
  | { ok: false; code: AktionsCode; feldFehler?: Record<string, string> }

export type LoeschenErgebnis = { ok: true } | { ok: false; code: 'nicht_angemeldet' | 'dienst_nicht_erreichbar' }

const BEREICH = 'wohnungen'

/** Only the record id if it is one; anything else could be an input value. */
function protokollId(id: unknown): string {
  return typeof id === 'string' && daten.istUuid(id) ? id : 'ungueltig'
}

/** Reduces an error to a code: a database/PostgREST code or the error's name - never its message. */
export async function fehlerCode(fehler: unknown): Promise<string> {
  const ursache = fehler instanceof Error ? (fehler.cause as { code?: unknown } | undefined) : undefined
  const code = ursache && typeof ursache === 'object' ? ursache.code : undefined
  if (typeof code === 'string' && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(code)) return code
  return fehler instanceof Error ? fehler.name : 'unbekannt'
}

async function protokollieren(aktion: string, id: unknown, code: string) {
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

type Auftrag = { neu: boolean; id: string; version: number; werte: WohnungFormular }

function istAuftrag(wert: unknown): wert is Auftrag {
  if (typeof wert !== 'object' || wert === null) return false
  const a = wert as Record<string, unknown>
  return (
    typeof a.neu === 'boolean' &&
    typeof a.id === 'string' &&
    daten.istUuid(a.id) &&
    typeof a.version === 'number' &&
    Number.isSafeInteger(a.version) &&
    a.version >= 0 &&
    typeof a.werte === 'object' &&
    a.werte !== null
  )
}

/** First message per field path ("kaufpreis", "vorauszahlungen.1.gueltigAb"). */
function feldFehlerAus(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const feldFehler: Record<string, string> = {}
  for (const issue of issues) {
    const pfad = issue.path.map(String).join('.') || 'formular'
    feldFehler[pfad] ??= issue.message
  }
  return feldFehler
}

/** AC-7, AC-16: saves the whole apartment (all tabs together). */
export async function wohnungSpeichern(auftrag: unknown): Promise<SpeichernErgebnis> {
  const id = typeof auftrag === 'object' && auftrag !== null ? (auftrag as { id?: unknown }).id : undefined
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }
  if (!istAuftrag(auftrag)) return { ok: false, code: 'ungueltig' }

  const aktuellesJahr = Number(heuteBerlin(new Date()).slice(0, 4))
  const geprueft = wohnungSchema(aktuellesJahr).safeParse(auftrag.werte)
  if (!geprueft.success) return { ok: false, code: 'eingabe', feldFehler: feldFehlerAus(geprueft.error.issues) }

  let ergebnis: daten.SpeicherErgebnis
  try {
    ergebnis = await daten.wohnungSpeichern({
      neu: auftrag.neu,
      id: auftrag.id,
      version: auftrag.version,
      eingabe: geprueft.data,
    })
  } catch (fehler) {
    await protokollieren('Speichern', id, await fehlerCode(fehler))
    return { ok: false, code: 'dienst_nicht_erreichbar' }
  }

  if (ergebnis.ok) {
    revalidatePath('/wohnungen')
    return ergebnis
  }
  if (ergebnis.code === 'bezeichnung_vergeben') {
    return { ok: false, code: ergebnis.code, feldFehler: { bezeichnung: MELDUNG.bezeichnungVergeben } }
  }
  if (ergebnis.code === 'ungueltig') await protokollieren('Speichern', id, ergebnis.code)
  return { ok: false, code: ergebnis.code }
}

/** AC-29: deletes the apartment with all entries; already gone counts as done. */
export async function wohnungLoeschen(id: unknown): Promise<LoeschenErgebnis> {
  if (!(await hatZugang())) return { ok: false, code: 'nicht_angemeldet' }
  if (typeof id !== 'string' || !daten.istUuid(id)) return { ok: true }
  try {
    await daten.wohnungLoeschen(id)
  } catch (fehler) {
    await protokollieren('Löschen', id, await fehlerCode(fehler))
    return { ok: false, code: 'dienst_nicht_erreichbar' }
  }
  revalidatePath('/wohnungen')
  return { ok: true }
}
