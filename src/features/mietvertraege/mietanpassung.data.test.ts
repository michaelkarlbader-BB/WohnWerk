// @vitest-environment node
// Integration test of the rent adjustments against the Dev project (test data only), with the two
// QA accounts from the env file (QA_TEST_EMAIL/QA_TEST_PASSWORT, QA_TEST2_EMAIL/QA_TEST2_PASSWORT).
// It proves what only the database can prove: access rules, the save/delete functions (version,
// repeat, rental period, same date, rent history) and the field rules as database checks. Without
// those variables (e.g. in CI) it is skipped. Values are read at run time and never printed.
import { createClient as createSupabase, type SupabaseClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const h = vi.hoisted(() => ({ client: null as unknown }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.client }))

import type { MietvertragEingabe } from './mietvertrag.rules'
import { mietvertragLoeschen, mietvertragSpeichern } from './mietvertrag.data'
import { mietanpassungLoeschen, mietanpassungSpeichern } from './mietanpassung.data'
import type { AnpassungEingabe } from './mietanpassung.schema'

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
const PRAEFIX = 'IT-PROJ7-'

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

/** A lease with base rent 650,00 €, BK 120,00 € and a surcharge "Garten" 20,00 €. */
type Vertrag = { id: string; kalt: string; bk: string; garten: string; eingabe: MietvertragEingabe }

describe.skipIf(!BEREIT)('rent adjustments in the Dev database', () => {
  let a: SupabaseClient // QA account 1 - owner
  let b: SupabaseClient // QA account 2 - stranger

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

  async function vertrag(client: SupabaseClient, teil: Partial<MietvertragEingabe> = {}): Promise<Vertrag> {
    const wohnung = id()
    const w = await client.from('apartments').insert({
      id: wohnung,
      name: `${PRAEFIX}${wohnung.slice(0, 8)}`,
      street: 'Teststr. 1',
      postal_code: '12345',
      city: 'Teststadt',
    })
    if (w.error) throw new Error(`Wohnung anlegen: ${w.error.code}`)
    const mieter = id()
    const m = await client.from('tenants').insert({ id: mieter, last_name: `${PRAEFIX}${mieter.slice(0, 8)}` })
    if (m.error) throw new Error(`Mieter anlegen: ${m.error.code}`)
    const v = { id: id(), kalt: id(), bk: id(), garten: id() }
    const eingabe: MietvertragEingabe = {
      wohnungId: wohnung,
      mieterIds: [mieter],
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
      bestandteile: [
        { id: v.kalt, art: 'kaltmiete', bezeichnung: null, monatCent: 65000, pauschale: false, position: 0 },
        { id: v.bk, art: 'betriebskosten', bezeichnung: null, monatCent: 12000, pauschale: false, position: 1 },
        { id: v.garten, art: 'zuschlag', bezeichnung: 'Garten', monatCent: 2000, pauschale: false, position: 2 },
      ],
      ...teil,
    }
    als(client)
    expect(await mietvertragSpeichern({ neu: true, id: v.id, version: 0, eingabe })).toEqual({ ok: true, version: 1 })
    return { ...v, eingabe }
  }

  function eingabe(teil: Partial<AnpassungEingabe> = {}): AnpassungEingabe {
    return { gueltigAb: '2025-01-01', grund: 'Staffelstufe 2', indexStandZehntel: null, aenderungen: [], hinzu: [], ...teil }
  }

  async function speichern(v: Vertrag, anpassungId: string, e: AnpassungEingabe, neu = true, version = 0) {
    return mietanpassungSpeichern({ neu, id: anpassungId, vertragId: v.id, version, eingabe: e })
  }

  async function anpassungLesen(client: SupabaseClient, anpassungId: string) {
    const { data } = await client
      .from('rent_adjustments')
      .select('version, valid_from, reason, index_value, rent_adjustment_changes!rent_adjustment_changes_adjustment_fkey(rent_item_id, new_monthly_cents)')
      .eq('id', anpassungId)
      .maybeSingle()
    return data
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

  it('creates, changes and deletes an adjustment; after a change only the new state exists (AC-10, AC-11, AC-23, AC-35)', async () => {
    const v = await vertrag(a)
    const anp = id()
    const e = eingabe({ indexStandZehntel: 1234, aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] })
    expect(await speichern(v, anp, e)).toEqual({ ok: true, version: 1 })
    expect(await anpassungLesen(a, anp)).toEqual({
      version: 1,
      valid_from: '2025-01-01',
      reason: 'Staffelstufe 2',
      index_value: 1234,
      rent_adjustment_changes: [{ rent_item_id: v.kalt, new_monthly_cents: 68000 }],
    })

    const geaendert = eingabe({ grund: 'Korrektur', aenderungen: [{ bestandteilId: v.bk, neuCent: 14000 }] })
    expect(await speichern(v, anp, geaendert, false, 1)).toEqual({ ok: true, version: 2 })
    expect(await anpassungLesen(a, anp)).toEqual({
      version: 2,
      valid_from: '2025-01-01',
      reason: 'Korrektur',
      index_value: null,
      rent_adjustment_changes: [{ rent_item_id: v.bk, new_monthly_cents: 14000 }],
    })

    expect(await mietanpassungLoeschen(anp)).toEqual({ ok: true })
    expect(await anpassungLesen(a, anp)).toBeNull()
    expect((await a.from('rent_adjustment_changes').select('rent_item_id').eq('adjustment_id', anp)).data).toEqual([])
    // Already gone, or not an ID at all, counts as done.
    expect(await mietanpassungLoeschen(anp)).toEqual({ ok: true })
    expect(await mietanpassungLoeschen('keine-uuid')).toEqual({ ok: true })
  })

  it('rejects a second adjustment on the same date, also as a direct insert (AC-20, EC-2)', async () => {
    const v = await vertrag(a)
    expect(await speichern(v, id(), eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] }))).toMatchObject({ ok: true })
    expect(await speichern(v, id(), eingabe({ aenderungen: [{ bestandteilId: v.bk, neuCent: 13000 }] }))).toEqual({
      ok: false,
      code: 'datum_belegt',
    })
    const direkt = await a.from('rent_adjustments').insert({ id: id(), lease_id: v.id, valid_from: '2025-01-01', reason: 'x' })
    expect(direkt.error?.code).toBe('23505')
  })

  it('creates exactly one adjustment when the same "new" request repeats (EC-1)', async () => {
    const v = await vertrag(a)
    const anp = id()
    const e = eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] })
    expect(await speichern(v, anp, e)).toEqual({ ok: true, version: 1 })
    expect(await speichern(v, anp, e)).toEqual({ ok: true, version: 2 })
    expect((await a.from('rent_adjustments').select('id').eq('lease_id', v.id)).data).toHaveLength(1)
    expect(await speichern(v, anp, e)).toEqual({ ok: false, code: 'konflikt' })
  })

  it('overwrites nothing when two saves start from the same version, and answers "konflikt" for a deleted one (AC-30)', async () => {
    const v = await vertrag(a)
    const anp = id()
    await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] }))
    expect(await speichern(v, anp, eingabe({ grund: 'erstes', aenderungen: [{ bestandteilId: v.kalt, neuCent: 69000 }] }), false, 1)).toEqual({
      ok: true,
      version: 2,
    })
    expect(await speichern(v, anp, eingabe({ grund: 'zweites', aenderungen: [{ bestandteilId: v.kalt, neuCent: 70000 }] }), false, 1)).toEqual({
      ok: false,
      code: 'konflikt',
    })
    expect((await anpassungLesen(a, anp))?.reason).toBe('erstes')

    await mietanpassungLoeschen(anp)
    expect(await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 70000 }] }), false, 2)).toEqual({
      ok: false,
      code: 'konflikt',
    })
    expect(await anpassungLesen(a, anp)).toBeNull()
  })

  it('accepts Gültig ab only after the start and at the latest on the end of the rental (AC-19, EC-9)', async () => {
    const v = await vertrag(a, { mietende: '2025-06-30' })
    const kalt = [{ bestandteilId: v.kalt, neuCent: 68000 }]
    for (const gueltigAb of ['2024-01-01', '2023-12-31', '2025-07-01']) {
      expect(await speichern(v, id(), eingabe({ gueltigAb, aenderungen: kalt })), gueltigAb).toEqual({
        ok: false,
        code: 'ausserhalb_zeitraum',
        beginn: '2024-01-01',
        ende: '2025-06-30',
      })
    }
    // The lease has ended (today is later) - an adjustment inside the period is still fine.
    expect(await speichern(v, id(), eingabe({ gueltigAb: '2025-06-30', aenderungen: kalt }))).toMatchObject({ ok: true })
    expect(await speichern(v, id(), eingabe({ gueltigAb: '2024-01-02', aenderungen: [{ bestandteilId: v.bk, neuCent: 1 }] }))).toMatchObject({
      ok: true,
    })
  })

  it('answers "keine_aenderung" when nothing differs from the day before (AC-18)', async () => {
    const v = await vertrag(a)
    expect(await speichern(v, id(), eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 65000 }] }))).toEqual({
      ok: false,
      code: 'keine_aenderung',
    })
    expect((await a.from('rent_adjustments').select('id').eq('lease_id', v.id)).data).toEqual([])
  })

  it('never lets the base rent drop and allows only one BK per day (AC-7, AC-8)', async () => {
    const v = await vertrag(a)
    expect(await speichern(v, id(), eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: null }] }))).toEqual({
      ok: false,
      code: 'ungueltig',
    })
    expect(await speichern(v, id(), eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 0 }] }))).toEqual({ ok: false, code: 'ungueltig' })
    const bkDazu = eingabe({ hinzu: [{ id: id(), art: 'betriebskosten', bezeichnung: null, monatCent: 5000, pauschale: false, position: 0 }] })
    expect(await speichern(v, id(), bkDazu)).toEqual({ ok: false, code: 'ungueltig' })
    // After BK was dropped, adding a new one is fine.
    expect(await speichern(v, id(), eingabe({ aenderungen: [{ bestandteilId: v.bk, neuCent: null }] }))).toMatchObject({ ok: true })
    expect(await speichern(v, id(), { ...bkDazu, gueltigAb: '2025-06-01' })).toMatchObject({ ok: true })
  })

  it('keeps an item set to 0,00 € (EC-10)', async () => {
    const v = await vertrag(a)
    const anp = id()
    expect(await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.garten, neuCent: 0 }] }))).toMatchObject({ ok: true })
    expect((await anpassungLesen(a, anp))?.rent_adjustment_changes).toEqual([{ rent_item_id: v.garten, new_monthly_cents: 0 }])
    // A later adjustment can still change it - it exists.
    expect(await speichern(v, id(), eingabe({ gueltigAb: '2026-01-01', aenderungen: [{ bestandteilId: v.garten, neuCent: 500 }] }))).toMatchObject({
      ok: true,
    })
  })

  it('protects an added item a later adjustment changes: delete or move the earlier one is refused (EC-4)', async () => {
    const v = await vertrag(a)
    const aId = id()
    const bId = id()
    const stellplatz = id()
    const aEingabe = eingabe({
      aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }],
      hinzu: [{ id: stellplatz, art: 'zuschlag', bezeichnung: 'Stellplatz', monatCent: 5000, pauschale: false, position: 0 }],
    })
    expect(await speichern(v, aId, aEingabe)).toEqual({ ok: true, version: 1 })
    expect(await speichern(v, bId, eingabe({ gueltigAb: '2026-01-01', aenderungen: [{ bestandteilId: stellplatz, neuCent: 5500 }] }))).toEqual({
      ok: true,
      version: 1,
    })

    expect(await mietanpassungLoeschen(aId)).toEqual({ ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: '2026-01-01' })
    expect(await speichern(v, aId, { ...aEingabe, gueltigAb: '2026-06-01' }, false, 1)).toEqual({
      ok: false,
      code: 'bestandteil_spaeter_geaendert',
      gueltigAb: '2026-01-01',
    })
    // Removing the added item from A is refused as well.
    expect(await speichern(v, aId, { ...aEingabe, hinzu: [] }, false, 1)).toEqual({
      ok: false,
      code: 'bestandteil_spaeter_geaendert',
      gueltigAb: '2026-01-01',
    })
    // Everything unchanged.
    expect((await anpassungLesen(a, aId))).toMatchObject({ version: 1, valid_from: '2025-01-01' })
    expect((await a.from('lease_rent_items').select('id, added_by').eq('id', stellplatz)).data).toEqual([{ id: stellplatz, added_by: aId }])
    // A direct delete of the item fails at the reference.
    const direkt = await a.from('lease_rent_items').delete().eq('id', stellplatz)
    expect(direkt.error?.code).toBe('23503')
  })

  it('answers "nicht_gefunden" for a deleted or stranger\'s lease and creates nothing (EC-5, AC-31)', async () => {
    const v = await vertrag(a)
    const anp = id()
    als(b)
    expect(await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] }))).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    als(a)
    await mietvertragLoeschen(v.id)
    expect(await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] }))).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    expect(await anpassungLesen(a, anp)).toBeNull()
  })

  it('shows, changes and deletes nothing of a stranger\'s adjustments (AC-31)', async () => {
    const v = await vertrag(a)
    const anp = id()
    await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] }))

    for (const [tabelle, spalte] of [
      ['rent_adjustments', 'id'],
      ['rent_adjustment_changes', 'adjustment_id'],
    ] as const) {
      expect((await b.from(tabelle).select('*').eq(spalte, anp)).data).toEqual([])
      const geaendert = await b.from(tabelle).update({ updated_at: new Date().toISOString() }).eq(spalte, anp).select()
      expect(geaendert.data ?? []).toEqual([])
      await b.from(tabelle).delete().eq(spalte, anp)
    }
    const fremdeAnpassung = await b.from('rent_adjustments').insert({ id: id(), lease_id: v.id, valid_from: '2026-01-01', reason: 'x' })
    expect(fremdeAnpassung.error?.code).toBe('23503')
    // Same date as the owner's adjustment: the same answer - no oracle about existing rows.
    const gleichesDatum = await b.from('rent_adjustments').insert({ id: id(), lease_id: v.id, valid_from: '2025-01-01', reason: 'x' })
    expect(gleichesDatum.error?.code).toBe('23503')
    const fremdePosition = await b.from('rent_adjustment_changes').insert({ adjustment_id: anp, rent_item_id: v.bk, lease_id: v.id, new_monthly_cents: 1 })
    expect(fremdePosition.error?.code).toBe('23503')

    als(b)
    expect(await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 1 }] }), false, 1)).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    expect(await mietanpassungLoeschen(anp)).toEqual({ ok: true })

    als(a)
    expect(await anpassungLesen(a, anp)).toMatchObject({ version: 1, rent_adjustment_changes: [{ rent_item_id: v.kalt, new_monthly_cents: 68000 }] })
  })

  it('cannot change a rent item of another lease, even an own one', async () => {
    const v = await vertrag(a)
    const anderer = await vertrag(a)
    expect(await speichern(v, id(), eingabe({ aenderungen: [{ bestandteilId: anderer.kalt, neuCent: 70000 }] }))).toEqual({
      ok: false,
      code: 'konflikt',
    })
  })

  it('rejects invalid values on direct inserts (AC-21, AC-22)', async () => {
    const v = await vertrag(a)
    const ungueltig = [
      { valid_from: '2025-01-01', reason: '' },
      { valid_from: '2025-01-01', reason: ' x' },
      { valid_from: '2025-01-01', reason: 'x'.repeat(201) },
      { valid_from: '2025-01-01', reason: 'x', index_value: 0 },
      { valid_from: '2025-01-01', reason: 'x', index_value: 100000 },
      { valid_from: '2025-01-01', reason: 'x', version: 0 },
    ]
    for (const zeile of ungueltig) {
      const { error } = await a.from('rent_adjustments').insert({ id: id(), lease_id: v.id, ...zeile })
      expect(error?.code, JSON.stringify(Object.keys(zeile))).toBe('23514')
    }
    const anp = id()
    await speichern(v, anp, eingabe({ aenderungen: [{ bestandteilId: v.kalt, neuCent: 68000 }] }))
    const position = await a
      .from('rent_adjustment_changes')
      .insert({ adjustment_id: anp, rent_item_id: v.bk, lease_id: v.id, new_monthly_cents: 10000000 })
    expect(position.error?.code).toBe('23514')
    const kaltHinzu = await a.from('lease_rent_items').insert({ lease_id: v.id, kind: 'kaltmiete', monthly_cents: 1, added_by: anp })
    expect(kaltHinzu.error?.code).toBe('23514')
  })

  it('deletes adjustments, positions and added items with the lease (AC-24)', async () => {
    const v = await vertrag(a)
    const anp = id()
    const dazu = id()
    await speichern(
      v,
      anp,
      eingabe({
        aenderungen: [{ bestandteilId: v.garten, neuCent: 3000 }],
        hinzu: [{ id: dazu, art: 'zuschlag', bezeichnung: 'Garage', monatCent: 6000, pauschale: false, position: 0 }],
      })
    )
    await mietvertragLoeschen(v.id)
    expect((await a.from('rent_adjustments').select('id').eq('lease_id', v.id)).data).toEqual([])
    expect((await a.from('rent_adjustment_changes').select('adjustment_id').eq('lease_id', v.id)).data).toEqual([])
    expect((await a.from('lease_rent_items').select('id').eq('lease_id', v.id)).data).toEqual([])
  })
})
