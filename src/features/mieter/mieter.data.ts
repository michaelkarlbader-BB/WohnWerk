// Server-side data access for PROJ-5 (tenants).
// Every call uses the per-request client: the session comes from the cookies, so Row Level
// Security and the database function decide what the caller may see or change. No service key,
// no owner parameter a caller could forge. Errors leave this module as fixed codes - never with
// field values (AC-26).
import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { Anrede, ListenMieter, Mieter, MieterEingabe } from './mieter.rules'

/** Thrown for any database/transport error. `cause` holds the original error - never log it whole. */
export class DatenFehler extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'DatenFehler'
  }
}

export type SpeicherCode = 'konflikt' | 'nicht_gefunden' | 'ungueltig'

export type SpeicherErgebnis =
  | { ok: true; version: number }
  | { ok: false; code: 'name_vorhanden'; name: string }
  | { ok: false; code: SpeicherCode }

const SPEICHER_CODES: readonly SpeicherCode[] = ['konflikt', 'nicht_gefunden', 'ungueltig']

type Client = Awaited<ReturnType<typeof createClient>>

async function zugriff<T>(name: string, aktion: (supabase: Client) => Promise<T>): Promise<T> {
  try {
    return await aktion(await createClient())
  } catch (fehler) {
    if (fehler instanceof DatenFehler) throw fehler
    throw new DatenFehler(`${name} failed`, fehler)
  }
}

// ---- Rows ↔ tenants -----------------------------------------------------------------------

const LISTEN_SPALTEN = 'id, first_name, last_name, phone, email'
const ALLE_SPALTEN = 'id, version, salutation, first_name, last_name, phone, email, street, postal_code, city, note'

type Zeile = {
  id: string
  version: number
  salutation: string | null
  first_name: string | null
  last_name: string
  phone: string | null
  email: string | null
  street: string | null
  postal_code: string | null
  city: string | null
  note: string | null
}

function liste(data: unknown): Zeile[] {
  return Array.isArray(data) ? (data as Zeile[]) : []
}

function listenMieter(z: Zeile): ListenMieter {
  return { id: z.id, vorname: z.first_name, nachname: z.last_name, telefon: z.phone, email: z.email }
}

export function zeileZuMieter(z: Zeile): Mieter {
  return {
    id: z.id,
    version: z.version,
    anrede: z.salutation === 'frau' || z.salutation === 'herr' ? (z.salutation as Anrede) : null,
    vorname: z.first_name,
    nachname: z.last_name,
    telefon: z.phone,
    email: z.email,
    strasse: z.street,
    plz: z.postal_code,
    ort: z.city,
    notiz: z.note,
  }
}

/** Arguments of `save_tenant`: every field always written, empty = null (AC-23). */
export function speicherArgumente(neu: boolean, id: string, version: number, dubletteOk: boolean, m: MieterEingabe) {
  return {
    p_neu: neu,
    p_id: id,
    p_version: version,
    p_dublette_ok: dubletteOk,
    p_daten: {
      salutation: m.anrede,
      first_name: m.vorname,
      last_name: m.nachname,
      phone: m.telefon,
      email: m.email,
      street: m.strasse,
      postal_code: m.plz,
      city: m.ort,
      note: m.notiz,
    },
  }
}

/** Database answer of `save_tenant` → result; anything unexpected is a DatenFehler. */
export function speicherAntwort(data: unknown): SpeicherErgebnis {
  const antwort = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  if (antwort.ergebnis === 'ok' && typeof antwort.version === 'number') return { ok: true, version: antwort.version }
  if (antwort.ergebnis === 'name_vorhanden' && typeof antwort.name === 'string') {
    return { ok: false, code: 'name_vorhanden', name: antwort.name }
  }
  if (SPEICHER_CODES.includes(antwort.ergebnis as SpeicherCode)) {
    return { ok: false, code: antwort.ergebnis as SpeicherCode }
  }
  throw new DatenFehler('mieterSpeichern: unexpected result')
}

// ---- Public functions ------------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function istUuid(wert: string): boolean {
  return UUID.test(wert)
}

/** Own tenants with what the list needs (RLS: only own rows are visible). */
export async function mieterListeLesen(): Promise<ListenMieter[]> {
  return zugriff('mieterListeLesen', async (supabase) => {
    const { data, error } = await supabase.from('tenants').select(LISTEN_SPALTEN)
    if (error) throw new DatenFehler('mieterListeLesen failed', error)
    return liste(data).map(listenMieter)
  })
}

/** One own tenant with all fields; null when it does not exist or belongs to someone else. */
export async function mieterLesen(id: string): Promise<Mieter | null> {
  if (!istUuid(id)) return null
  return zugriff('mieterLesen', async (supabase) => {
    const { data, error } = await supabase.from('tenants').select(ALLE_SPALTEN).eq('id', id).maybeSingle()
    if (error) throw new DatenFehler('mieterLesen failed', error)
    return data ? zeileZuMieter(data as Zeile) : null
  })
}

/** Saves a tenant in one transaction (`save_tenant`): version, repeat and same-name question. */
export async function mieterSpeichern(auftrag: {
  neu: boolean
  id: string
  version: number
  dubletteOk: boolean
  eingabe: MieterEingabe
}): Promise<SpeicherErgebnis> {
  return zugriff('mieterSpeichern', async (supabase) => {
    const { data, error } = await supabase.rpc(
      'save_tenant',
      speicherArgumente(auftrag.neu, auftrag.id, auftrag.version, auftrag.dubletteOk, auftrag.eingabe),
    )
    if (error) throw new DatenFehler('mieterSpeichern failed', error)
    return speicherAntwort(data)
  })
}

export type LoeschErgebnis = 'geloescht' | 'hat_vertraege'

/**
 * Deletes an own tenant. Already gone (or not own) counts as done (AC-17). A tenant on a lease is
 * protected by the database ("Löschen verhindert", PROJ-6 AC-32); the reference from the lease
 * only ever points to an own tenant (AC-36).
 */
export async function mieterLoeschen(id: string): Promise<LoeschErgebnis> {
  if (!istUuid(id)) return 'geloescht'
  return zugriff('mieterLoeschen', async (supabase) => {
    const { error } = await supabase.from('tenants').delete().eq('id', id)
    if (error?.code === '23503') return 'hat_vertraege'
    if (error) throw new DatenFehler('mieterLoeschen failed', error)
    return 'geloescht'
  })
}
