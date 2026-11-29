// Server-side data access for PROJ-7 (rent adjustments): save and delete through the database
// functions, which lock the lease first and check the whole rent history (design.md). Reading
// runs embedded in the lease queries of mietvertrag.data.ts. Every call uses the per-request
// client - RLS and the functions decide what the caller may do. Errors leave this module as fixed
// codes, never with field values (AC-34).
import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { Datum } from '@/lib/betrag-datum.rules'
import { DatenFehler, istUuid } from './mietvertrag.data'
import type { AnpassungEingabe } from './mietanpassung.schema'

export type AnpassungCode = 'nicht_gefunden' | 'konflikt' | 'datum_belegt' | 'keine_aenderung' | 'ungueltig'

export type AnpassungSpeicherErgebnis =
  | { ok: true; version: number }
  | { ok: false; code: 'ausserhalb_zeitraum'; beginn: Datum; ende: Datum | null }
  | { ok: false; code: 'bestandteil_spaeter_geaendert'; gueltigAb: Datum }
  | { ok: false; code: AnpassungCode }

export type AnpassungLoeschErgebnis = { ok: true } | { ok: false; code: 'bestandteil_spaeter_geaendert'; gueltigAb: Datum }

const CODES: readonly AnpassungCode[] = ['nicht_gefunden', 'konflikt', 'datum_belegt', 'keine_aenderung', 'ungueltig']

type Client = Awaited<ReturnType<typeof createClient>>

async function zugriff<T>(name: string, aktion: (supabase: Client) => Promise<T>): Promise<T> {
  try {
    return await aktion(await createClient())
  } catch (fehler) {
    if (fehler instanceof DatenFehler) throw fehler
    throw new DatenFehler(`${name} failed`, fehler)
  }
}

const alsObjekt = (data: unknown) => (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>

/** Arguments of `save_rent_adjustment`. */
export function speicherArgumente(neu: boolean, id: string, vertragId: string, version: number, e: AnpassungEingabe) {
  return {
    p_neu: neu,
    p_id: id,
    p_vertrag: vertragId,
    p_version: version,
    p_gueltig_ab: e.gueltigAb,
    p_grund: e.grund,
    p_indexstand: e.indexStandZehntel,
    p_aenderungen: e.aenderungen.map((a) => ({ rent_item_id: a.bestandteilId, new_monthly_cents: a.neuCent })),
    p_hinzu: e.hinzu.map((h) => ({
      id: h.id,
      kind: h.art,
      label: h.bezeichnung,
      monthly_cents: h.monatCent,
      flat_rate: h.pauschale,
      position: h.position,
    })),
  }
}

/** Database answer of `save_rent_adjustment` → result; anything unexpected is a DatenFehler. */
export function speicherAntwort(data: unknown): AnpassungSpeicherErgebnis {
  const a = alsObjekt(data)
  if (a.ergebnis === 'ok' && typeof a.version === 'number') return { ok: true, version: a.version }
  if (a.ergebnis === 'ausserhalb_zeitraum' && typeof a.beginn === 'string') {
    return { ok: false, code: 'ausserhalb_zeitraum', beginn: a.beginn, ende: typeof a.ende === 'string' ? a.ende : null }
  }
  if (a.ergebnis === 'bestandteil_spaeter_geaendert' && typeof a.gueltig_ab === 'string') {
    return { ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: a.gueltig_ab }
  }
  if (CODES.includes(a.ergebnis as AnpassungCode)) return { ok: false, code: a.ergebnis as AnpassungCode }
  throw new DatenFehler('mietanpassungSpeichern: unexpected result')
}

/** Database answer of `delete_rent_adjustment` → result. */
export function loeschAntwort(data: unknown): AnpassungLoeschErgebnis {
  const a = alsObjekt(data)
  if (a.ergebnis === 'ok') return { ok: true }
  if (a.ergebnis === 'bestandteil_spaeter_geaendert' && typeof a.gueltig_ab === 'string') {
    return { ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: a.gueltig_ab }
  }
  throw new DatenFehler('mietanpassungLoeschen: unexpected result')
}

/** Saves an adjustment in one transaction (`save_rent_adjustment`). */
export async function mietanpassungSpeichern(auftrag: {
  neu: boolean
  id: string
  vertragId: string
  version: number
  eingabe: AnpassungEingabe
}): Promise<AnpassungSpeicherErgebnis> {
  return zugriff('mietanpassungSpeichern', async (supabase) => {
    const { data, error } = await supabase.rpc(
      'save_rent_adjustment',
      speicherArgumente(auftrag.neu, auftrag.id, auftrag.vertragId, auftrag.version, auftrag.eingabe)
    )
    if (error) throw new DatenFehler('mietanpassungSpeichern failed', error)
    return speicherAntwort(data)
  })
}

/** Deletes an own adjustment with its positions and added items. Already gone counts as done (AC-23). */
export async function mietanpassungLoeschen(id: string): Promise<AnpassungLoeschErgebnis> {
  if (!istUuid(id)) return { ok: true }
  return zugriff('mietanpassungLoeschen', async (supabase) => {
    const { data, error } = await supabase.rpc('delete_rent_adjustment', { p_id: id })
    if (error) throw new DatenFehler('mietanpassungLoeschen failed', error)
    return loeschAntwort(data)
  })
}
