// @vitest-environment node
// Integration test of the data layer against the Dev project (test data only), with the two QA
// accounts from the env file (QA_TEST_EMAIL/QA_TEST_PASSWORT, QA_TEST2_EMAIL/QA_TEST2_PASSWORT).
// It proves what only the database can prove: access rules, the save function (version, repeat,
// existence, overlap) and the field rules as database checks. Without those variables (e.g. in
// CI) it is skipped. Values are read at run time and never printed.
import { createClient as createSupabase, type SupabaseClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const h = vi.hoisted(() => ({ client: null as unknown }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.client }))

import type { Bestandteil, MietvertragEingabe } from './mietvertrag.rules'
import {
  UEBERSICHT_SPALTEN,
  auswahlLesen,
  mietvertragLesen,
  mietvertragLoeschen,
  mietvertragSpeichern,
  vertragsUebersichtLesen,
} from './mietvertrag.data'
import { mietanpassungSpeichern } from './mietanpassung.data'

// Next's own loader skips .env.local under NODE_ENV=test; Vite's loader reads it (values stay in memory).
const ENV = loadEnv('development', process.cwd(), '')

const URL = ENV.NEXT_PUBLIC_SUPABASE_URL
const KEY = ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY
const KONTEN = [
  [ENV.QA_TEST_EMAIL, ENV.QA_TEST_PASSWORT],
  [ENV.QA_TEST2_EMAIL, ENV.QA_TEST2_PASSWORT],
] as const
const BEREIT = Boolean(URL && KEY && KONTEN.every(([e, p]) => e && p))
// The Dev project uses Cloudflare's Turnstile test secret: any token passes there.
const TEST_CAPTCHA = 'XXXX.DUMMY.TOKEN.XXXX'
const PRAEFIX = 'IT-PROJ6-'

function neuerClient(): SupabaseClient {
  return createSupabase(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function anmelden(email: string, passwort: string): Promise<SupabaseClient> {
  const client = neuerClient()
  const { error } = await client.auth.signInWithPassword({ email, password: passwort, options: { captchaToken: TEST_CAPTCHA } })
  if (error) throw new Error(`Anmeldung des QA-Kontos fehlgeschlagen: ${error.code ?? error.name}`)
  return client
}

const id = () => crypto.randomUUID()

function kaltmiete(cent = 80000): Bestandteil {
  return { id: id(), art: 'kaltmiete', bezeichnung: null, monatCent: cent, pauschale: false, position: 0 }
}

describe.skipIf(!BEREIT)('leases in the Dev database', () => {
  let a: SupabaseClient // QA account 1 - owner
  let b: SupabaseClient // QA account 2 - stranger

  /** Acts as `client` for the data module. */
  function als(client: SupabaseClient) {
    h.client = client
  }

  async function aufraeumen(client: SupabaseClient) {
    const { data } = await client.from('apartments').select('id').like('name', `${PRAEFIX}%`)
    const wohnungen = (data ?? []).map((w) => w.id as string)
    if (wohnungen.length) await client.from('leases').delete().in('apartment_id', wohnungen)
    await client.from('apartments').delete().like('name', `${PRAEFIX}%`)
    await client.from('tenants').delete().like('last_name', `${PRAEFIX}%`)
  }

  async function wohnung(client: SupabaseClient, teil: Record<string, unknown> = {}): Promise<string> {
    const neueId = id()
    const { error } = await client.from('apartments').insert({
      id: neueId,
      name: `${PRAEFIX}${neueId.slice(0, 8)}`,
      street: 'Teststr. 1',
      postal_code: '12345',
      city: 'Teststadt',
      ...teil,
    })
    if (error) throw new Error(`Wohnung anlegen: ${error.code}`)
    return neueId
  }

  async function mieter(client: SupabaseClient, vorname: string | null = null): Promise<string> {
    const neueId = id()
    const { error } = await client
      .from('tenants')
      .insert({ id: neueId, first_name: vorname, last_name: `${PRAEFIX}${neueId.slice(0, 8)}` })
    if (error) throw new Error(`Mieter anlegen: ${error.code}`)
    return neueId
  }

  function eingabe(wohnungId: string, mieterIds: string[], teil: Partial<MietvertragEingabe> = {}): MietvertragEingabe {
    return {
      wohnungId,
      mieterIds,
      mietbeginn: '2024-01-01',
      mietende: null,
      vermietetAb: null,
      vermietetBis: null,
      vertragsart: 'standard',
      indexMonat: null,
      indexStandZehntel: null,
      kautionCent: null,
      kautionsart: null,
      kautionErhaltenAm: null,
      kautionskonto: null,
      kautionZurueckAm: null,
      kautionZurueckCent: null,
      notiz: null,
      bestandteile: [kaltmiete()],
      ...teil,
    }
  }

  async function anlegen(e: MietvertragEingabe): Promise<string> {
    const neueId = id()
    expect(await mietvertragSpeichern({ neu: true, id: neueId, version: 0, eingabe: e })).toEqual({ ok: true, version: 1 })
    return neueId
  }

  beforeAll(async () => {
    a = await anmelden(KONTEN[0][0]!, KONTEN[0][1]!)
    b = await anmelden(KONTEN[1][0]!, KONTEN[1][1]!)
    await aufraeumen(a)
    await aufraeumen(b)
  }, 30_000)

  afterAll(async () => {
    if (a) await aufraeumen(a)
    if (b) await aufraeumen(b)
  }, 30_000)

  beforeEach(() => als(a))

  it('creates and reads back a lease with all fields, tenants in order and rent items (AC-7, AC-10–AC-15)', async () => {
    const w = await wohnung(a)
    const m1 = await mieter(a, 'Thomas')
    const m2 = await mieter(a, 'Anna')
    const e = eingabe(w, [m2, m1], {
      mietende: '2026-12-31',
      vermietetAb: '2024-03-01',
      vermietetBis: '2026-06-30',
      vertragsart: 'index',
      indexMonat: '2023-10-01',
      indexStandZehntel: 1176,
      kautionCent: 240000,
      kautionsart: 'kautionskonto',
      kautionErhaltenAm: '2024-01-15',
      kautionskonto: 'Sparkasse, Konto 123',
      kautionZurueckAm: '2026-07-15',
      kautionZurueckCent: 200000,
      notiz: 'Schlüssel 2x',
      bestandteile: [
        kaltmiete(80000),
        { id: id(), art: 'betriebskosten', bezeichnung: null, monatCent: 15000, pauschale: true, position: 1 },
        { id: id(), art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 4000, pauschale: false, position: 2 },
      ],
    })
    const neueId = await anlegen(e)
    expect(await mietvertragLesen(neueId)).toEqual({ ...e, id: neueId, version: 1, anpassungen: [], hinzugefuegt: [] })
  })

  it('lists the overview without deposit or note, and offers own apartments and tenants (AC-39, AC-11)', async () => {
    expect(UEBERSICHT_SPALTEN).not.toMatch(/deposit|note|reason|index_value/)
    const w = await wohnung(a, { handover_date: '2023-12-01', sale_date: null })
    const m = await mieter(a, 'Thomas')
    const e = eingabe(w, [m], { kautionskonto: 'Geheim', notiz: 'Geheim' })
    const neueId = await anlegen(e)
    const zeile = (await vertragsUebersichtLesen()).find((v) => v.id === neueId)
    expect(zeile).toEqual({
      id: neueId,
      mietbeginn: '2024-01-01',
      mietende: null,
      vermietetAb: null,
      vermietetBis: null,
      wohnung: { id: w, bezeichnung: `${PRAEFIX}${w.slice(0, 8)}` },
      mieter: [{ id: m, vorname: 'Thomas', nachname: `${PRAEFIX}${m.slice(0, 8)}` }],
      bestandteile: [{ id: e.bestandteile[0].id, art: 'kaltmiete', monatCent: 80000, position: 0, hinzugefuegtDurch: null }],
      anpassungen: [],
    })
    expect(JSON.stringify(zeile)).not.toContain('Geheim')
    const auswahl = await auswahlLesen()
    expect(auswahl.wohnungen).toContainEqual({ id: w, bezeichnung: `${PRAEFIX}${w.slice(0, 8)}`, uebergang: '2023-12-01', verkauf: null })
    expect(auswahl.mieter).toContainEqual({ id: m, vorname: 'Thomas', nachname: `${PRAEFIX}${m.slice(0, 8)}` })
  })

  describe('overlap per apartment (AC-24, EC-4, EC-8)', () => {
    it('rejects an overlapping lease and names the other one', async () => {
      const w = await wohnung(a)
      const m = await mieter(a, 'Thomas')
      await anlegen(eingabe(w, [m], { mietende: '2025-12-31' }))
      const ergebnis = await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(w, [m], { mietbeginn: '2025-12-31' }) })
      expect(ergebnis).toEqual({ ok: false, code: 'ueberschneidung', mieter: `${PRAEFIX}${m.slice(0, 8)}, Thomas`, beginn: '2024-01-01' })
    })

    it('allows an end on the day before and a vacancy in between', async () => {
      const w = await wohnung(a)
      const m = await mieter(a)
      await anlegen(eingabe(w, [m], { mietende: '2025-12-31' }))
      await anlegen(eingabe(w, [m], { mietbeginn: '2026-01-01', mietende: '2026-03-31' }))
      await anlegen(eingabe(w, [m], { mietbeginn: '2026-06-01' }))
    })

    it('rejects an open-ended lease before a later one, and removing the end of an earlier one (EC-8)', async () => {
      const w = await wohnung(a)
      const m = await mieter(a)
      const frueher = await anlegen(eingabe(w, [m], { mietende: '2025-12-31' }))
      await anlegen(eingabe(w, [m], { mietbeginn: '2026-01-01' }))
      const offen = await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(w, [m], { mietbeginn: '2020-01-01' }) })
      expect(offen).toMatchObject({ ok: false, code: 'ueberschneidung', beginn: '2024-01-01' })
      const verlaengert = await mietvertragSpeichern({ neu: false, id: frueher, version: 1, eingabe: eingabe(w, [m]) })
      expect(verlaengert).toMatchObject({ ok: false, code: 'ueberschneidung', beginn: '2026-01-01' })
    })

    it('uses "von mir vermietet ab/bis" as the rental period', async () => {
      const w = await wohnung(a)
      const m = await mieter(a)
      // Lease runs on, but my own rental ended (sold) - the next lease of the buyer's period is fine.
      await anlegen(eingabe(w, [m], { mietbeginn: '2020-01-01', vermietetBis: '2024-06-30' }))
      await anlegen(eingabe(w, [m], { mietbeginn: '2020-01-01', vermietetAb: '2024-07-01' }))
    })

    it('rejects an overlapping direct insert at the database itself', async () => {
      const w = await wohnung(a)
      const m = await mieter(a)
      await anlegen(eingabe(w, [m]))
      const { error } = await a.from('leases').insert({ id: id(), apartment_id: w, start_date: '2030-01-01' })
      expect(error?.code).toBe('23P01')
    })
  })

  it('overwrites nothing when two saves start from the same version (AC-33)', async () => {
    const w = await wohnung(a)
    const m = await mieter(a)
    const neueId = await anlegen(eingabe(w, [m]))
    expect(await mietvertragSpeichern({ neu: false, id: neueId, version: 1, eingabe: eingabe(w, [m], { notiz: 'erstes' }) })).toEqual({
      ok: true,
      version: 2,
    })
    expect(await mietvertragSpeichern({ neu: false, id: neueId, version: 1, eingabe: eingabe(w, [m], { notiz: 'zweites' }) })).toEqual({
      ok: false,
      code: 'konflikt',
    })
    expect((await mietvertragLesen(neueId))?.notiz).toBe('erstes')
  })

  it('answers "nicht_gefunden" for a deleted lease and creates nothing (EC-1)', async () => {
    const w = await wohnung(a)
    const m = await mieter(a)
    const weg = id()
    expect(await mietvertragSpeichern({ neu: false, id: weg, version: 1, eingabe: eingabe(w, [m]) })).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    expect(await mietvertragLesen(weg)).toBeNull()
  })

  it('creates exactly one lease when the same "new" request repeats (EC-2)', async () => {
    const w = await wohnung(a)
    const m = await mieter(a)
    const neueId = id()
    expect(await mietvertragSpeichern({ neu: true, id: neueId, version: 0, eingabe: eingabe(w, [m]) })).toEqual({ ok: true, version: 1 })
    expect(await mietvertragSpeichern({ neu: true, id: neueId, version: 0, eingabe: eingabe(w, [m], { notiz: 'nochmal' }) })).toEqual({
      ok: true,
      version: 2,
    })
    const { data } = await a.from('leases').select('id').eq('id', neueId)
    expect(data).toHaveLength(1)
    expect(await mietvertragSpeichern({ neu: true, id: neueId, version: 0, eingabe: eingabe(w, [m]) })).toEqual({
      ok: false,
      code: 'konflikt',
    })
  })

  it('rejects a missing tenant or base rent as "ungueltig" (AC-8)', async () => {
    const w = await wohnung(a)
    const m = await mieter(a)
    expect(await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(w, []) })).toEqual({ ok: false, code: 'ungueltig' })
    expect(await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(w, [m], { bestandteile: [] }) })).toEqual({
      ok: false,
      code: 'ungueltig',
    })
    expect(await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(w, [m, m]) })).toEqual({ ok: false, code: 'ungueltig' })
  })

  it('treats a stranger\'s apartment or tenant exactly like a missing one (EC-5, AC-36)', async () => {
    const fremdeWohnung = await wohnung(b)
    const fremderMieter = await mieter(b)
    const w = await wohnung(a)
    const m = await mieter(a)
    const zufall = id()
    expect(await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(fremdeWohnung, [m]) })).toEqual({
      ok: false,
      code: 'wohnung_fehlt',
    })
    expect(await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(zufall, [m]) })).toEqual({
      ok: false,
      code: 'wohnung_fehlt',
    })
    expect(await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(w, [m, fremderMieter]) })).toEqual({
      ok: false,
      code: 'mieter_fehlt',
      mieterIds: [fremderMieter],
    })
    expect(await mietvertragSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe(w, [zufall]) })).toEqual({
      ok: false,
      code: 'mieter_fehlt',
      mieterIds: [zufall],
    })
    // Directly, the composite references make a lease on a stranger's apartment impossible.
    const direkt = await a.from('leases').insert({ id: id(), apartment_id: fremdeWohnung, start_date: '2024-01-01' })
    expect(direkt.error?.code).toBe('23503')
  })

  it('shows, changes and deletes nothing of a stranger\'s lease (AC-35)', async () => {
    const w = await wohnung(a)
    const m = await mieter(a)
    const neueId = await anlegen(eingabe(w, [m]))

    for (const tabelle of ['leases', 'lease_rent_items', 'lease_tenants'] as const) {
      const spalte = tabelle === 'leases' ? 'id' : 'lease_id'
      const { data } = await b.from(tabelle).select('*').eq(spalte, neueId)
      expect(data).toEqual([])
      const geaendert = await b.from(tabelle).update({ position: 5 } as never).eq(spalte, neueId).select()
      expect(geaendert.data ?? []).toEqual([])
      await b.from(tabelle).delete().eq(spalte, neueId)
    }
    const fremdBestandteil = await b
      .from('lease_rent_items')
      .insert({ lease_id: neueId, kind: 'zuschlag', label: 'X', monthly_cents: 1 })
    expect(fremdBestandteil.error).not.toBeNull()

    als(b)
    expect(await mietvertragLesen(neueId)).toBeNull()
    expect((await vertragsUebersichtLesen()).some((v) => v.id === neueId)).toBe(false)
    expect(await mietvertragSpeichern({ neu: false, id: neueId, version: 1, eingabe: eingabe(w, [m]) })).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    expect(await mietvertragSpeichern({ neu: true, id: neueId, version: 0, eingabe: eingabe(w, [m]) })).toEqual({
      ok: false,
      code: 'wohnung_fehlt',
    })
    await mietvertragLoeschen(neueId)

    als(a)
    const nachher = await mietvertragLesen(neueId)
    expect(nachher?.version).toBe(1)
    expect(nachher?.mieterIds).toEqual([m])
    expect(nachher?.bestandteile).toHaveLength(1)
  })

  // Class of BUG-1/BUG-2: overlap and uniqueness rules must not fire on a stranger's rows before the
  // (ID, owner) reference does - otherwise the error code tells occupied periods and existing rows
  // apart from free ones. Covers all five rules, including the two fee rules of PROJ-3 (AC-27).
  it('answers a stranger\'s write against existing rows exactly like a missing reference (AC-35, AC-36)', async () => {
    const w = await wohnung(a)
    const m = await mieter(a)
    const vertrag = await anlegen(eingabe(w, [m]))
    const vorschuss = await a.from('apartment_fee_advances').insert({ apartment_id: w, valid_from: '2024-01-01', monthly_cents: 30000 })
    expect(vorschuss.error).toBeNull()
    const abrechnung = await a
      .from('apartment_fee_settlements')
      .insert({ apartment_id: w, settlement_year: 2024, result: 'nachzahlung', amount_cents: 1000 })
    expect(abrechnung.error).toBeNull()

    const versuche = {
      ueberschneidung: await b.from('leases').insert({ id: id(), apartment_id: w, start_date: '2024-06-01' }),
      kaltmiete: await b.from('lease_rent_items').insert({ lease_id: vertrag, kind: 'kaltmiete', monthly_cents: 1000 }),
      vertragspartei: await b.from('lease_tenants').insert({ lease_id: vertrag, tenant_id: m }),
      hausgeld: await b.from('apartment_fee_advances').insert({ apartment_id: w, valid_from: '2024-01-01', monthly_cents: 1 }),
      jahresabrechnung: await b
        .from('apartment_fee_settlements')
        .insert({ apartment_id: w, settlement_year: 2024, result: 'nachzahlung', amount_cents: 1 }),
    }
    expect(Object.fromEntries(Object.entries(versuche).map(([name, { error }]) => [name, error?.code]))).toEqual({
      ueberschneidung: '23503',
      kaltmiete: '23503',
      vertragspartei: '23503',
      hausgeld: '23503',
      jahresabrechnung: '23503',
    })

    // Moving an own lease onto the stranger's apartment answers the same way.
    als(b)
    const eigeneWohnung = await wohnung(b)
    const eigenerVertrag = await anlegen(eingabe(eigeneWohnung, [await mieter(b)]))
    const verschoben = await b.from('leases').update({ apartment_id: w }).eq('id', eigenerVertrag)
    expect(verschoben.error?.code).toBe('23503')
  })

  it('rejects invalid values on direct inserts (AC-19 – AC-23)', async () => {
    const w = await wohnung(a)
    const ungueltig = [
      { start_date: '2024-01-01', end_date: '2023-12-31' },
      { start_date: '2024-01-01', let_from: '2023-12-31' },
      { start_date: '2024-01-01', end_date: '2024-12-31', let_until: '2025-01-01' },
      { start_date: '2024-01-01', index_base_month: '2023-10-01', index_base_value: 1176 },
      { start_date: '2024-01-01', lease_type: 'index', index_base_month: '2023-10-01' },
      { start_date: '2024-01-01', lease_type: 'index', index_base_month: '2023-10-15', index_base_value: 1176 },
      { start_date: '2024-01-01', deposit_returned_on: '2024-02-01' },
      { start_date: '2024-01-01', deposit_received_on: '2024-02-01', deposit_returned_on: '2024-01-31', deposit_returned_cents: 1 },
      { start_date: '2024-01-01', deposit_cents: 100000000 },
      { start_date: '2024-01-01', deposit_account: 'x'.repeat(201) },
      { start_date: '2024-01-01', note: 'x'.repeat(1001) },
    ]
    for (const zeile of ungueltig) {
      const { error } = await a.from('leases').insert({ id: id(), apartment_id: w, ...zeile })
      expect(error?.code, JSON.stringify(Object.keys(zeile))).toBe('23514')
    }

    const m = await mieter(a)
    const neueId = await anlegen(eingabe(w, [m]))
    const teile = [
      { kind: 'kaltmiete', monthly_cents: 0 },
      { kind: 'zuschlag', monthly_cents: 100 },
      { kind: 'betriebskosten', monthly_cents: 100, label: 'x' },
      { kind: 'zuschlag', monthly_cents: 100, label: 'Stellplatz', flat_rate: true },
      { kind: 'heizkosten', monthly_cents: 10000000 },
      { kind: 'zuschlag', monthly_cents: 100, label: 'x'.repeat(51) },
    ]
    for (const teil of teile) {
      const { error } = await a.from('lease_rent_items').insert({ lease_id: neueId, ...teil })
      expect(error?.code, JSON.stringify(teil)).toBe('23514')
    }
    const zweiteKaltmiete = await a.from('lease_rent_items').insert({ lease_id: neueId, kind: 'kaltmiete', monthly_cents: 1 })
    expect(zweiteKaltmiete.error?.code).toBe('23505')
  })

  it('forgets emptied fields, removed tenants, surcharges and index values (AC-38, EC-9, EC-10)', async () => {
    const w = await wohnung(a)
    const m1 = await mieter(a, 'Eins')
    const m2 = await mieter(a, 'Zwei')
    const kalt = kaltmiete()
    const voll = eingabe(w, [m1, m2], {
      vertragsart: 'index',
      indexMonat: '2023-10-01',
      indexStandZehntel: 1176,
      kautionCent: 1000,
      kautionskonto: 'Konto',
      kautionErhaltenAm: '2024-01-02',
      kautionZurueckAm: '2024-02-01',
      kautionZurueckCent: 900,
      notiz: 'Notiz',
      bestandteile: [
        kalt,
        { id: id(), art: 'heizkosten', bezeichnung: null, monatCent: 100, pauschale: false, position: 1 },
        { id: id(), art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 4000, pauschale: false, position: 2 },
      ],
    })
    const neueId = await anlegen(voll)
    const leer = eingabe(w, [m2], { vertragsart: 'staffel', bestandteile: [kalt] })
    expect(await mietvertragSpeichern({ neu: false, id: neueId, version: 1, eingabe: leer })).toEqual({ ok: true, version: 2 })
    expect(await mietvertragLesen(neueId)).toEqual({ ...leer, id: neueId, version: 2, anpassungen: [], hinzugefuegt: [] })
    // The rent item kept its ID (PROJ-7 will refer to it); removed tenant m1 is free again.
    const { data } = await a.from('lease_tenants').select('tenant_id').eq('lease_id', neueId)
    expect(data).toEqual([{ tenant_id: m2 }])
  })

  it('deletes a lease with its rent items and tenant links; tenants stay; gone counts as done (AC-26)', async () => {
    const w = await wohnung(a)
    const m = await mieter(a)
    const neueId = await anlegen(eingabe(w, [m]))
    await mietvertragLoeschen(neueId)
    expect(await mietvertragLesen(neueId)).toBeNull()
    expect((await a.from('lease_rent_items').select('id').eq('lease_id', neueId)).data).toEqual([])
    expect((await a.from('lease_tenants').select('tenant_id').eq('lease_id', neueId)).data).toEqual([])
    expect((await a.from('tenants').select('id').eq('id', m)).data).toHaveLength(1)
    await expect(mietvertragLoeschen(neueId)).resolves.toBeUndefined()
    await expect(mietvertragLoeschen('keine-uuid')).resolves.toBeUndefined()
  })

  describe('together with rent adjustments (PROJ-7)', () => {
    /** Lease with base rent, BK and surcharge "Garten" plus one adjustment on 2025-01-01. */
    async function mitAnpassung(teil: Partial<MietvertragEingabe> = {}) {
      const w = await wohnung(a)
      const m = await mieter(a)
      const kalt = kaltmiete(65000)
      const bk: Bestandteil = { id: id(), art: 'betriebskosten', bezeichnung: null, monatCent: 12000, pauschale: false, position: 1 }
      const garten: Bestandteil = { id: id(), art: 'zuschlag', bezeichnung: 'Garten', monatCent: 2000, pauschale: false, position: 2 }
      const e = eingabe(w, [m], { bestandteile: [kalt, bk, garten], ...teil })
      const vertragId = await anlegen(e)
      const anpassungId = id()
      const garage = id()
      const ergebnis = await mietanpassungSpeichern({
        neu: true,
        id: anpassungId,
        vertragId,
        version: 0,
        eingabe: {
          gueltigAb: '2025-01-01',
          grund: 'Geheimer Grund',
          indexStandZehntel: 1234,
          aenderungen: [{ bestandteilId: garten.id, neuCent: 3000 }],
          hinzu: [{ id: garage, art: 'zuschlag', bezeichnung: 'Garage', monatCent: 6000, pauschale: false, position: 0 }],
        },
      })
      expect(ergebnis).toEqual({ ok: true, version: 1 })
      return { e, vertragId, anpassungId, garage, kalt, bk, garten }
    }

    it('reads all items and adjustments in the detail, but never the reason in the overview (AC-28)', async () => {
      const v = await mitAnpassung()
      const gelesen = await mietvertragLesen(v.vertragId)
      expect(gelesen?.bestandteile).toEqual(v.e.bestandteile)
      expect(gelesen?.hinzugefuegt).toEqual([
        { id: v.garage, art: 'zuschlag', bezeichnung: 'Garage', monatCent: 6000, pauschale: false, position: 0, hinzugefuegtDurch: v.anpassungId },
      ])
      expect(gelesen?.anpassungen).toEqual([
        {
          id: v.anpassungId,
          version: 1,
          gueltigAb: '2025-01-01',
          grund: 'Geheimer Grund',
          indexStandZehntel: 1234,
          aenderungen: [{ bestandteilId: v.garten.id, neuCent: 3000 }],
        },
      ])
      const zeile = (await vertragsUebersichtLesen()).find((x) => x.id === v.vertragId)
      expect(zeile?.anpassungen).toEqual([{ id: v.anpassungId, gueltigAb: '2025-01-01', aenderungen: [{ bestandteilId: v.garten.id, neuCent: 3000 }] }])
      expect(zeile?.bestandteile).toContainEqual({ id: v.garage, art: 'zuschlag', monatCent: 6000, position: 0, hinzugefuegtDurch: v.anpassungId })
      expect(JSON.stringify(zeile)).not.toMatch(/Geheimer Grund|1234/)
    })

    it('refuses a shorter rental period that leaves an adjustment outside (AC-25, EC-3)', async () => {
      const v = await mitAnpassung()
      expect(await mietvertragSpeichern({ neu: false, id: v.vertragId, version: 1, eingabe: { ...v.e, mietende: '2024-12-31' } })).toEqual({
        ok: false,
        code: 'anpassung_ausserhalb',
        gueltigAb: '2025-01-01',
      })
      expect(await mietvertragSpeichern({ neu: false, id: v.vertragId, version: 1, eingabe: { ...v.e, vermietetAb: '2025-01-01' } })).toEqual({
        ok: false,
        code: 'anpassung_ausserhalb',
        gueltigAb: '2025-01-01',
      })
      expect((await mietvertragLesen(v.vertragId))?.version).toBe(1)
    })

    it('refuses removing an item an adjustment changes, allows removing an unused one (AC-26)', async () => {
      const v = await mitAnpassung()
      const ohneGarten = { ...v.e, bestandteile: [v.kalt, v.bk] }
      expect(await mietvertragSpeichern({ neu: false, id: v.vertragId, version: 1, eingabe: ohneGarten })).toEqual({
        ok: false,
        code: 'bestandteil_in_anpassung',
        bestandteilId: v.garten.id,
        gueltigAb: '2025-01-01',
      })
      const ohneBk = { ...v.e, bestandteile: [v.kalt, v.garten] }
      expect(await mietvertragSpeichern({ neu: false, id: v.vertragId, version: 1, eingabe: ohneBk })).toEqual({ ok: true, version: 2 })
      const gelesen = await mietvertragLesen(v.vertragId)
      expect(gelesen?.bestandteile.map((b) => b.id)).toEqual([v.kalt.id, v.garten.id])
      // The added item and the adjustment stay untouched.
      expect(gelesen?.hinzugefuegt?.map((b) => b.id)).toEqual([v.garage])
      expect(gelesen?.anpassungen).toHaveLength(1)
    })

    it('changes the base rent without touching the adjustments (EC-7)', async () => {
      const v = await mitAnpassung()
      const neu = { ...v.e, bestandteile: [{ ...v.kalt, monatCent: 64000 }, v.bk, { ...v.garten, monatCent: 2500 }] }
      expect(await mietvertragSpeichern({ neu: false, id: v.vertragId, version: 1, eingabe: neu })).toEqual({ ok: true, version: 2 })
      const gelesen = await mietvertragLesen(v.vertragId)
      expect(gelesen?.bestandteile).toEqual(neu.bestandteile)
      expect(gelesen?.anpassungen?.[0]).toMatchObject({ version: 1, aenderungen: [{ bestandteilId: v.garten.id, neuCent: 3000 }] })
    })

    it('refuses a BK from the start when an adjustment adds BK (AC-26, rent history)', async () => {
      const w = await wohnung(a)
      const m = await mieter(a)
      const kalt = kaltmiete()
      const e = eingabe(w, [m], { bestandteile: [kalt] })
      const vertragId = await anlegen(e)
      expect(
        await mietanpassungSpeichern({
          neu: true,
          id: id(),
          vertragId,
          version: 0,
          eingabe: {
            gueltigAb: '2025-01-01',
            grund: 'BK neu',
            indexStandZehntel: null,
            aenderungen: [],
            hinzu: [{ id: id(), art: 'betriebskosten', bezeichnung: null, monatCent: 9000, pauschale: false, position: 0 }],
          },
        })
      ).toEqual({ ok: true, version: 1 })
      const bk: Bestandteil = { id: id(), art: 'betriebskosten', bezeichnung: null, monatCent: 8000, pauschale: false, position: 1 }
      expect(await mietvertragSpeichern({ neu: false, id: vertragId, version: 1, eingabe: { ...e, bestandteile: [kalt, bk] } })).toEqual({
        ok: false,
        code: 'bestandteil_in_anpassung',
        bestandteilId: bk.id,
        gueltigAb: '2025-01-01',
      })
      expect((await mietvertragLesen(vertragId))?.bestandteile).toEqual([kalt])
    })

    it('refuses to take over an item an adjustment added', async () => {
      const v = await mitAnpassung()
      const garage: Bestandteil = { id: v.garage, art: 'zuschlag', bezeichnung: 'Garage', monatCent: 1, pauschale: false, position: 3 }
      expect(
        await mietvertragSpeichern({ neu: false, id: v.vertragId, version: 1, eingabe: { ...v.e, bestandteile: [...v.e.bestandteile, garage] } })
      ).toEqual({ ok: false, code: 'ungueltig' })
    })
  })
})
