// Server-side data access for PROJ-3 (apartments).
// Every call uses the per-request client: the session comes from the cookies, so Row Level
// Security and the database function decide what the caller may see or change. No service key,
// no owner parameter a caller could forge. Errors leave this module as fixed codes - never with
// field values (AC-36).
import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type {
  Abrechnung,
  AfaModell,
  Eigentumsform,
  Erwerbsart,
  GrundanteilArt,
  ListenWohnung,
  Miteigentuemer,
  Vorauszahlung,
  Wohnung,
  WohnungEingabe,
} from './wohnung.rules'

/** Thrown for any database/transport error. `cause` holds the original error - never log it whole. */
export class DatenFehler extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'DatenFehler'
  }
}

export type SpeicherCode =
  | 'konflikt'
  | 'nicht_gefunden'
  | 'bezeichnung_vergeben'
  | 'eintrag_doppelt'
  | 'anteile_ungleich_100'
  | 'ungueltig'

export type SpeicherErgebnis = { ok: true; version: number } | { ok: false; code: SpeicherCode }

const SPEICHER_CODES: readonly SpeicherCode[] = [
  'konflikt',
  'nicht_gefunden',
  'bezeichnung_vergeben',
  'eintrag_doppelt',
  'anteile_ungleich_100',
  'ungueltig',
]

type Client = Awaited<ReturnType<typeof createClient>>

async function zugriff<T>(name: string, aktion: (supabase: Client) => Promise<T>): Promise<T> {
  try {
    return await aktion(await createClient())
  } catch (fehler) {
    if (fehler instanceof DatenFehler) throw fehler
    throw new DatenFehler(`${name} failed`, fehler)
  }
}

// ---- Number conversion: no floating-point arithmetic on stored values -----------------------

/** Database numeric (JSON number or string) → whole units of 10^-stellen. */
function ganzzahl(wert: unknown, stellen: number): number | null {
  if (wert === null || wert === undefined) return null
  const zahl = typeof wert === 'string' ? Number(wert) : (wert as number)
  return Math.round(zahl * 10 ** stellen)
}

/** Whole units → exact decimal text for the database: (6250, 2) → "62.50". */
function dezimal(wert: number | null, stellen: number): string | null {
  if (wert === null) return null
  const teiler = 10 ** stellen
  return `${Math.trunc(wert / teiler)}.${String(wert % teiler).padStart(stellen, '0')}`
}

// ---- Rows ↔ domain -----------------------------------------------------------------------

type Zeile = Record<string, unknown>

const LISTEN_SPALTEN =
  'id, name, street, postal_code, city, living_area, sale_date, purchase_price_cents, land_share_type, handover_date, afa_model, apartment_fee_advances(valid_from, monthly_cents)'

const ALLE_SPALTEN =
  '*, apartment_co_owners(id, name, share_percent), apartment_fee_advances(id, valid_from, monthly_cents), apartment_fee_settlements(id, settlement_year, result, amount_cents, payment_date, reserve_cents, allocable_cents)'

const s = (wert: unknown) => (wert === null || wert === undefined ? null : String(wert))
const n = (wert: unknown) => (wert === null || wert === undefined ? null : Number(wert))
const liste = (wert: unknown): Zeile[] => (Array.isArray(wert) ? (wert as Zeile[]) : [])

function listenWohnung(z: Zeile): ListenWohnung {
  return {
    id: String(z.id),
    bezeichnung: String(z.name),
    strasse: String(z.street),
    plz: String(z.postal_code),
    ort: String(z.city),
    wohnflaecheHundertstel: ganzzahl(z.living_area, 2),
    verkaufsdatum: s(z.sale_date),
    kaufpreisCent: n(z.purchase_price_cents),
    grundanteilArt: s(z.land_share_type) as GrundanteilArt | null,
    uebergang: s(z.handover_date),
    afaModell: s(z.afa_model) as AfaModell | null,
    vorauszahlungen: liste(z.apartment_fee_advances).map((v) => ({
      gueltigAb: String(v.valid_from),
      monatCent: Number(v.monthly_cents),
    })),
  }
}

export function zeileZuWohnung(z: Zeile): Wohnung {
  return {
    id: String(z.id),
    version: Number(z.version),
    bezeichnung: String(z.name),
    strasse: String(z.street),
    plz: String(z.postal_code),
    ort: String(z.city),
    lage: s(z.floor),
    wohnflaecheHundertstel: ganzzahl(z.living_area, 2),
    zimmerZehntel: ganzzahl(z.rooms, 1),
    mea: s(z.ownership_fraction),
    aufteilungsplanNr: s(z.division_plan_no),
    stellplatzKeller: s(z.parking_storage),
    notiz: s(z.note),
    wohnanlage: s(z.complex_name),
    verwaltungFirma: s(z.manager_company),
    ansprechpartner: s(z.manager_contact),
    telefon: s(z.manager_phone),
    email: s(z.manager_email),
    amtsgericht: s(z.land_court),
    grundbuchblatt: s(z.land_register_sheet),
    kaufdatum: s(z.purchase_date),
    uebergang: s(z.handover_date),
    kaufpreisCent: n(z.purchase_price_cents),
    grundanteilArt: s(z.land_share_type) as GrundanteilArt | null,
    grundanteilCent: n(z.land_share_cents),
    grundanteilHundertstel: ganzzahl(z.land_share_percent, 2),
    nebenkostenCent: n(z.incidental_costs_cents),
    baujahr: n(z.construction_year),
    afaModell: s(z.afa_model) as AfaModell | null,
    sonderAfa: z.special_afa_7b === true,
    verkaufsdatum: s(z.sale_date),
    verkaufspreisCent: n(z.sale_price_cents),
    eigentumsform: (s(z.ownership_type) ?? 'allein') as Eigentumsform,
    eigenerAnteilHundertstel: ganzzahl(z.own_share_percent, 2),
    miteigentuemer: liste(z.apartment_co_owners)
      .map(
        (m): Miteigentuemer => ({
          id: String(m.id),
          name: String(m.name),
          anteilHundertstel: ganzzahl(m.share_percent, 2) ?? 0,
        })
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'de')),
    vorauszahlungen: liste(z.apartment_fee_advances).map(
      (v): Vorauszahlung => ({ id: String(v.id), gueltigAb: String(v.valid_from), monatCent: Number(v.monthly_cents) })
    ),
    abrechnungen: liste(z.apartment_fee_settlements)
      .map(
        (a): Abrechnung => ({
          id: String(a.id),
          jahr: Number(a.settlement_year),
          ergebnis: a.result === 'rueckzahlung' ? 'rueckzahlung' : 'nachzahlung',
          betragCent: Number(a.amount_cents),
          zahlungsdatum: s(a.payment_date),
          ruecklageCent: n(a.reserve_cents),
          umlagefaehigCent: n(a.allocable_cents),
        })
      )
      .sort((a, b) => b.jahr - a.jahr),
    // PROJ-4
    erwerbsart: (s(z.acquisition_type) ?? 'kauf') as Erwerbsart,
    fertigstellung: s(z.completion_date),
    bmgKostenabrechnungCent: n(z.building_basis_cents),
    bauantrag: s(z.building_application_date),
    baubeginn: s(z.construction_start_date),
    wechseljahr: n(z.linear_switch_year),
  }
}

/** Domain → arguments of `save_apartment` (keys = column names). */
export function speicherArgumente(neu: boolean, id: string, version: number, w: WohnungEingabe) {
  return {
    p_neu: neu,
    p_id: id,
    p_version: version,
    p_daten: {
      name: w.bezeichnung,
      street: w.strasse,
      postal_code: w.plz,
      city: w.ort,
      floor: w.lage,
      living_area: dezimal(w.wohnflaecheHundertstel, 2),
      rooms: dezimal(w.zimmerZehntel, 1),
      ownership_fraction: w.mea,
      division_plan_no: w.aufteilungsplanNr,
      parking_storage: w.stellplatzKeller,
      note: w.notiz,
      complex_name: w.wohnanlage,
      manager_company: w.verwaltungFirma,
      manager_contact: w.ansprechpartner,
      manager_phone: w.telefon,
      manager_email: w.email,
      land_court: w.amtsgericht,
      land_register_sheet: w.grundbuchblatt,
      purchase_date: w.kaufdatum,
      handover_date: w.uebergang,
      purchase_price_cents: w.kaufpreisCent,
      land_share_type: w.grundanteilArt,
      land_share_cents: w.grundanteilCent,
      land_share_percent: dezimal(w.grundanteilHundertstel, 2),
      incidental_costs_cents: w.nebenkostenCent,
      construction_year: w.baujahr,
      afa_model: w.afaModell,
      special_afa_7b: w.sonderAfa,
      sale_date: w.verkaufsdatum,
      sale_price_cents: w.verkaufspreisCent,
      ownership_type: w.eigentumsform,
      own_share_percent: dezimal(w.eigenerAnteilHundertstel, 2),
      acquisition_type: w.erwerbsart,
      completion_date: w.fertigstellung,
      building_basis_cents: w.bmgKostenabrechnungCent,
      building_application_date: w.bauantrag,
      construction_start_date: w.baubeginn,
      linear_switch_year: w.wechseljahr,
    },
    p_miteigentuemer: w.miteigentuemer.map((m) => ({
      id: m.id,
      name: m.name,
      share_percent: dezimal(m.anteilHundertstel, 2),
    })),
    p_vorauszahlungen: w.vorauszahlungen.map((v) => ({
      id: v.id,
      valid_from: v.gueltigAb,
      monthly_cents: v.monatCent,
    })),
    p_abrechnungen: w.abrechnungen.map((a) => ({
      id: a.id,
      settlement_year: a.jahr,
      result: a.ergebnis,
      amount_cents: a.betragCent,
      payment_date: a.zahlungsdatum,
      reserve_cents: a.ruecklageCent,
      allocable_cents: a.umlagefaehigCent,
    })),
  }
}

/** Database answer of `save_apartment` → result; anything unexpected is a DatenFehler. */
export function speicherAntwort(data: unknown): SpeicherErgebnis {
  const antwort = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  if (antwort.ergebnis === 'ok' && typeof antwort.version === 'number') return { ok: true, version: antwort.version }
  if (SPEICHER_CODES.includes(antwort.ergebnis as SpeicherCode)) {
    return { ok: false, code: antwort.ergebnis as SpeicherCode }
  }
  throw new DatenFehler('wohnungSpeichern: unexpected result')
}

// ---- Public functions ------------------------------------------------------------------------

/** Own apartments with what the list needs (RLS: only own rows are visible). */
export async function wohnungenLesen(): Promise<ListenWohnung[]> {
  return zugriff('wohnungenLesen', async (supabase) => {
    const { data, error } = await supabase.from('apartments').select(LISTEN_SPALTEN)
    if (error) throw new DatenFehler('wohnungenLesen failed', error)
    return liste(data).map(listenWohnung)
  })
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function istUuid(wert: string): boolean {
  return UUID.test(wert)
}

/** One own apartment with all entries; null when it does not exist or belongs to someone else. */
export async function wohnungLesen(id: string): Promise<Wohnung | null> {
  if (!istUuid(id)) return null
  return zugriff('wohnungLesen', async (supabase) => {
    const { data, error } = await supabase.from('apartments').select(ALLE_SPALTEN).eq('id', id).maybeSingle()
    if (error) throw new DatenFehler('wohnungLesen failed', error)
    return data ? zeileZuWohnung(data as Zeile) : null
  })
}

/** Saves the whole apartment in one transaction (`save_apartment`). */
export async function wohnungSpeichern(auftrag: {
  neu: boolean
  id: string
  version: number
  eingabe: WohnungEingabe
}): Promise<SpeicherErgebnis> {
  return zugriff('wohnungSpeichern', async (supabase) => {
    const { data, error } = await supabase.rpc(
      'save_apartment',
      speicherArgumente(auftrag.neu, auftrag.id, auftrag.version, auftrag.eingabe)
    )
    if (error) throw new DatenFehler('wohnungSpeichern failed', error)
    return speicherAntwort(data)
  })
}

/** Deletes an own apartment with all entries. Already gone (or not own) counts as done. */
export async function wohnungLoeschen(id: string): Promise<void> {
  if (!istUuid(id)) return
  return zugriff('wohnungLoeschen', async (supabase) => {
    const { error } = await supabase.from('apartments').delete().eq('id', id)
    if (error) throw new DatenFehler('wohnungLoeschen failed', error)
  })
}

/** Reduces an error to a code for logs: a database/PostgREST code or the error's name - never its message (AC-36). */
export function fehlerCode(fehler: unknown): string {
  const ursache = fehler instanceof Error ? (fehler.cause as { code?: unknown } | undefined) : undefined
  const code = ursache && typeof ursache === 'object' ? ursache.code : undefined
  if (typeof code === 'string' && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(code)) return code
  return fehler instanceof Error ? fehler.name : 'unbekannt'
}
