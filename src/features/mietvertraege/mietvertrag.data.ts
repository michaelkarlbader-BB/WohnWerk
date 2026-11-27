// Server-side data access for PROJ-6 (leases).
// Every call uses the per-request client: the session comes from the cookies, so Row Level
// Security and the database function decide what the caller may see or change. No service key,
// no owner parameter a caller could forge. Errors leave this module as fixed codes - never with
// field values (AC-41).
import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { Datum } from '@/lib/betrag-datum.rules'
import type {
  Auswahl,
  Bestandteil,
  Bestandteilart,
  Kautionsart,
  Mietvertrag,
  MietvertragEingabe,
  Vertragsart,
  VertragUebersicht,
} from './mietvertrag.rules'

/** Thrown for any database/transport error. `cause` holds the original error - never log it whole. */
export class DatenFehler extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'DatenFehler'
  }
}

export type SpeicherCode = 'wohnung_fehlt' | 'konflikt' | 'nicht_gefunden' | 'ungueltig'

export type SpeicherErgebnis =
  | { ok: true; version: number }
  | { ok: false; code: 'ueberschneidung'; mieter: string; beginn: Datum }
  | { ok: false; code: 'mieter_fehlt'; mieterIds: string[] }
  | { ok: false; code: SpeicherCode }

const SPEICHER_CODES: readonly SpeicherCode[] = ['wohnung_fehlt', 'konflikt', 'nicht_gefunden', 'ungueltig']

type Client = Awaited<ReturnType<typeof createClient>>

async function zugriff<T>(name: string, aktion: (supabase: Client) => Promise<T>): Promise<T> {
  try {
    return await aktion(await createClient())
  } catch (fehler) {
    if (fehler instanceof DatenFehler) throw fehler
    throw new DatenFehler(`${name} failed`, fehler)
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function istUuid(wert: string): boolean {
  return UUID.test(wert)
}

// ---- Columns -------------------------------------------------------------------------------

/**
 * AC-39: the overview (lists and "Verträge" tabs) selects only what they show - never the deposit
 * or the note. Embedded rows follow the composite foreign keys (ID, owner).
 */
export const UEBERSICHT_SPALTEN =
  'id, start_date, end_date, let_from, let_until, ' +
  'apartment:apartments!leases_apartment_fkey(id, name), ' +
  'lease_tenants!lease_tenants_lease_fkey(position, tenant:tenants!lease_tenants_tenant_fkey(id, first_name, last_name)), ' +
  'lease_rent_items!lease_rent_items_lease_fkey(kind, monthly_cents)'

const ALLE_SPALTEN =
  'id, version, apartment_id, start_date, end_date, let_from, let_until, ' +
  'lease_type, index_base_month, index_base_value, ' +
  'deposit_cents, deposit_type, deposit_received_on, deposit_account, deposit_returned_on, deposit_returned_cents, note, ' +
  'lease_tenants!lease_tenants_lease_fkey(tenant_id, position), ' +
  'lease_rent_items!lease_rent_items_lease_fkey(id, kind, label, monthly_cents, flat_rate, position)'

// ---- Rows ↔ leases -------------------------------------------------------------------------

type MieterZeile = { id: string; first_name: string | null; last_name: string }

type UebersichtZeile = {
  id: string
  start_date: string
  end_date: string | null
  let_from: string | null
  let_until: string | null
  apartment: { id: string; name: string } | null
  lease_tenants: { position: number; tenant: MieterZeile | null }[] | null
  lease_rent_items: { kind: string; monthly_cents: number }[] | null
}

type BestandteilZeile = {
  id: string
  kind: string
  label: string | null
  monthly_cents: number
  flat_rate: boolean
  position: number
}

type VertragZeile = {
  id: string
  version: number
  apartment_id: string
  start_date: string
  end_date: string | null
  let_from: string | null
  let_until: string | null
  lease_type: string
  index_base_month: string | null
  index_base_value: number | null
  deposit_cents: number | null
  deposit_type: string | null
  deposit_received_on: string | null
  deposit_account: string | null
  deposit_returned_on: string | null
  deposit_returned_cents: number | null
  note: string | null
  lease_tenants: { tenant_id: string; position: number }[] | null
  lease_rent_items: BestandteilZeile[] | null
}

const nachPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position

export function zeileZuUebersicht(z: UebersichtZeile): VertragUebersicht {
  return {
    id: z.id,
    mietbeginn: z.start_date,
    mietende: z.end_date,
    vermietetAb: z.let_from,
    vermietetBis: z.let_until,
    wohnung: { id: z.apartment?.id ?? '', bezeichnung: z.apartment?.name ?? '' },
    mieter: [...(z.lease_tenants ?? [])]
      .sort(nachPosition)
      .flatMap((p) => (p.tenant ? [{ id: p.tenant.id, vorname: p.tenant.first_name, nachname: p.tenant.last_name }] : [])),
    bestandteile: (z.lease_rent_items ?? []).map((b) => ({ art: b.kind as Bestandteilart, monatCent: Number(b.monthly_cents) })),
  }
}

const zahl = (wert: number | null) => (wert === null ? null : Number(wert))

export function zeileZuVertrag(z: VertragZeile): Mietvertrag {
  return {
    id: z.id,
    version: z.version,
    wohnungId: z.apartment_id,
    mietbeginn: z.start_date,
    mietende: z.end_date,
    vermietetAb: z.let_from,
    vermietetBis: z.let_until,
    mieterIds: [...(z.lease_tenants ?? [])].sort(nachPosition).map((p) => p.tenant_id),
    vertragsart: z.lease_type as Vertragsart,
    indexMonat: z.index_base_month,
    indexStandZehntel: z.index_base_value,
    kautionCent: zahl(z.deposit_cents),
    kautionsart: z.deposit_type as Kautionsart | null,
    kautionErhaltenAm: z.deposit_received_on,
    kautionskonto: z.deposit_account,
    kautionZurueckAm: z.deposit_returned_on,
    kautionZurueckCent: zahl(z.deposit_returned_cents),
    notiz: z.note,
    bestandteile: [...(z.lease_rent_items ?? [])].sort(nachPosition).map(
      (b): Bestandteil => ({
        id: b.id,
        art: b.kind as Bestandteilart,
        bezeichnung: b.label,
        monatCent: Number(b.monthly_cents),
        pauschale: b.flat_rate,
        position: b.position,
      })
    ),
  }
}

/** Arguments of `save_lease`: every field always written, empty = null (AC-38). */
export function speicherArgumente(neu: boolean, id: string, version: number, v: MietvertragEingabe) {
  return {
    p_neu: neu,
    p_id: id,
    p_version: version,
    p_daten: {
      apartment_id: v.wohnungId,
      start_date: v.mietbeginn,
      end_date: v.mietende,
      let_from: v.vermietetAb,
      let_until: v.vermietetBis,
      lease_type: v.vertragsart,
      index_base_month: v.indexMonat,
      index_base_value: v.indexStandZehntel,
      deposit_cents: v.kautionCent,
      deposit_type: v.kautionsart,
      deposit_received_on: v.kautionErhaltenAm,
      deposit_account: v.kautionskonto,
      deposit_returned_on: v.kautionZurueckAm,
      deposit_returned_cents: v.kautionZurueckCent,
      note: v.notiz,
    },
    p_mieter: v.mieterIds,
    p_bestandteile: v.bestandteile.map((b) => ({
      id: b.id,
      kind: b.art,
      label: b.bezeichnung,
      monthly_cents: b.monatCent,
      flat_rate: b.pauschale,
      position: b.position,
    })),
  }
}

/** Database answer of `save_lease` → result; anything unexpected is a DatenFehler. */
export function speicherAntwort(data: unknown): SpeicherErgebnis {
  const antwort = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  if (antwort.ergebnis === 'ok' && typeof antwort.version === 'number') return { ok: true, version: antwort.version }
  if (antwort.ergebnis === 'ueberschneidung' && typeof antwort.beginn === 'string') {
    return {
      ok: false,
      code: 'ueberschneidung',
      mieter: typeof antwort.mieter === 'string' ? antwort.mieter : '',
      beginn: antwort.beginn,
    }
  }
  if (antwort.ergebnis === 'mieter_fehlt' && Array.isArray(antwort.mieter)) {
    return { ok: false, code: 'mieter_fehlt', mieterIds: antwort.mieter.filter((m): m is string => typeof m === 'string') }
  }
  if (SPEICHER_CODES.includes(antwort.ergebnis as SpeicherCode)) {
    return { ok: false, code: antwort.ergebnis as SpeicherCode }
  }
  throw new DatenFehler('mietvertragSpeichern: unexpected result')
}

// ---- Public functions ------------------------------------------------------------------------

/** All own leases with the overview fields (RLS: only own rows are visible). */
export async function vertragsUebersichtLesen(): Promise<VertragUebersicht[]> {
  return zugriff('vertragsUebersichtLesen', async (supabase) => {
    const { data, error } = await supabase.from('leases').select(UEBERSICHT_SPALTEN)
    if (error) throw new DatenFehler('vertragsUebersichtLesen failed', error)
    return (Array.isArray(data) ? (data as unknown as UebersichtZeile[]) : []).map(zeileZuUebersicht)
  })
}

/** One own lease with all fields; null when it does not exist or belongs to someone else. */
export async function mietvertragLesen(id: string): Promise<Mietvertrag | null> {
  if (!istUuid(id)) return null
  return zugriff('mietvertragLesen', async (supabase) => {
    const { data, error } = await supabase.from('leases').select(ALLE_SPALTEN).eq('id', id).maybeSingle()
    if (error) throw new DatenFehler('mietvertragLesen failed', error)
    return data ? zeileZuVertrag(data as unknown as VertragZeile) : null
  })
}

/** Own apartments and tenants for the selection lists (AC-11, EC-7, EC-11, AC-25). */
export async function auswahlLesen(): Promise<Auswahl> {
  return zugriff('auswahlLesen', async (supabase) => {
    const [wohnungen, mieter] = await Promise.all([
      supabase.from('apartments').select('id, name, handover_date, sale_date'),
      supabase.from('tenants').select('id, first_name, last_name'),
    ])
    if (wohnungen.error) throw new DatenFehler('auswahlLesen failed', wohnungen.error)
    if (mieter.error) throw new DatenFehler('auswahlLesen failed', mieter.error)
    type W = { id: string; name: string; handover_date: string | null; sale_date: string | null }
    return {
      wohnungen: ((wohnungen.data ?? []) as W[]).map((w) => ({
        id: w.id,
        bezeichnung: w.name,
        uebergang: w.handover_date,
        verkauf: w.sale_date,
      })),
      mieter: ((mieter.data ?? []) as MieterZeile[]).map((m) => ({ id: m.id, vorname: m.first_name, nachname: m.last_name })),
    }
  })
}

/** Saves a lease in one transaction (`save_lease`): version, repeat, overlap, existence checks. */
export async function mietvertragSpeichern(auftrag: {
  neu: boolean
  id: string
  version: number
  eingabe: MietvertragEingabe
}): Promise<SpeicherErgebnis> {
  return zugriff('mietvertragSpeichern', async (supabase) => {
    const { data, error } = await supabase.rpc(
      'save_lease',
      speicherArgumente(auftrag.neu, auftrag.id, auftrag.version, auftrag.eingabe)
    )
    if (error) throw new DatenFehler('mietvertragSpeichern failed', error)
    return speicherAntwort(data)
  })
}

/** Deletes an own lease with its rent items and tenant links. Already gone counts as done (AC-26). */
export async function mietvertragLoeschen(id: string): Promise<void> {
  if (!istUuid(id)) return
  return zugriff('mietvertragLoeschen', async (supabase) => {
    const { error } = await supabase.from('leases').delete().eq('id', id)
    if (error) throw new DatenFehler('mietvertragLoeschen failed', error)
  })
}
