// @vitest-environment node
// Integration test of the data layer against the Dev project (test data only), with the two QA
// accounts from the env file (QA_TEST_EMAIL/QA_TEST_PASSWORT, QA_TEST2_EMAIL/QA_TEST2_PASSWORT).
// It proves what only the database can prove: access rules, the save function (version, repeat,
// same-name question) and the field rules as database checks. Without those variables (e.g. in
// CI) it is skipped. Values are read at run time and never printed.
import { readFileSync } from 'node:fs'
import { createClient as createSupabase, type SupabaseClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const h = vi.hoisted(() => ({ client: null as unknown }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.client }))

import type { MieterEingabe } from './mieter.rules'
import { mieterListeLesen, mieterLesen, mieterLoeschen, mieterSpeichern } from './mieter.data'

// Next's own loader skips .env.local under NODE_ENV=test; Vite's loader reads it (values stay in memory).
const ENV = loadEnv('development', process.cwd(), '')

const URL = ENV.NEXT_PUBLIC_SUPABASE_URL
const KEY = ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY
const KONTEN = [
  [ENV.QA_TEST_EMAIL, ENV.QA_TEST_PASSWORT],
  [ENV.QA_TEST2_EMAIL, ENV.QA_TEST2_PASSWORT],
] as const
const BEREIT = Boolean(URL && KEY && KONTEN.every(([e, p]) => e && p))
// The Dev project uses Cloudflare's Turnstile test secret: any token passes there (memory/QA notes).
const TEST_CAPTCHA = 'XXXX.DUMMY.TOKEN.XXXX'
const PRAEFIX = 'IT-PROJ5-'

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

function eingabe(teil: Partial<MieterEingabe> = {}): MieterEingabe {
  return {
    anrede: null,
    vorname: null,
    nachname: `${PRAEFIX}${id().slice(0, 8)}`,
    telefon: null,
    email: null,
    strasse: null,
    plz: null,
    ort: null,
    notiz: null,
    ...teil,
  }
}

describe.skipIf(!BEREIT)('tenants in the Dev database', () => {
  let a: SupabaseClient // QA account 1 - owner
  let b: SupabaseClient // QA account 2 - stranger

  async function aufraeumen(client: SupabaseClient) {
    await client.from('tenants').delete().like('last_name', `${PRAEFIX}%`)
  }

  /** Acts as `client` for the data module. */
  function als(client: SupabaseClient) {
    h.client = client
  }

  async function anlegen(teil: Partial<MieterEingabe> = {}) {
    const neueId = id()
    const ergebnis = await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: false, eingabe: eingabe(teil) })
    expect(ergebnis).toEqual({ ok: true, version: 1 })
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

  it('creates and reads back a tenant with all fields, and lists it (AC-6, AC-10)', async () => {
    const m = eingabe({
      anrede: 'frau',
      vorname: 'Anna',
      telefon: '+49 (0)89 / 123-45',
      email: 'anna@example.de',
      strasse: 'Baker St 1',
      plz: 'SW1A 1AA',
      ort: 'London',
      notiz: 'Schlüssel bei Nachbarin',
    })
    const neueId = id()
    expect(await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: false, eingabe: m })).toEqual({ ok: true, version: 1 })
    expect(await mieterLesen(neueId)).toEqual({ ...m, id: neueId, version: 1 })
    expect(await mieterListeLesen()).toContainEqual({
      id: neueId,
      vorname: 'Anna',
      nachname: m.nachname,
      telefon: m.telefon,
      email: m.email,
    })
  })

  it('creates exactly one tenant when the same "new" request repeats, and keeps a correction (EC-2)', async () => {
    const neueId = id()
    const m = eingabe()
    expect(await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: false, eingabe: m })).toEqual({ ok: true, version: 1 })
    const korrigiert = { ...m, notiz: 'nach Abbruch geändert' }
    expect(await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: false, eingabe: korrigiert })).toEqual({
      ok: true,
      version: 2,
    })
    const { data } = await a.from('tenants').select('id').eq('id', neueId)
    expect(data).toHaveLength(1)
    expect((await mieterLesen(neueId))?.notiz).toBe('nach Abbruch geändert')
  })

  it('reports a conflict when a "new" request repeats after the tenant was changed meanwhile (EC-2, AC-18)', async () => {
    const neueId = await anlegen()
    const stand = (await mieterLesen(neueId))!
    expect(await mieterSpeichern({ neu: false, id: neueId, version: 1, dubletteOk: false, eingabe: { ...stand, notiz: 'anderer Tab' } })).toEqual({
      ok: true,
      version: 2,
    })
    expect(await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: false, eingabe: { ...stand, notiz: 'Wiederholung' } })).toEqual({
      ok: false,
      code: 'konflikt',
    })
    expect((await mieterLesen(neueId))?.notiz).toBe('anderer Tab')
  })

  it('rejects a save based on an old version and keeps the first one (AC-18)', async () => {
    const neueId = await anlegen()
    const stand = (await mieterLesen(neueId))!
    const erster = { ...stand, notiz: 'erster Stand' }
    const zweiter = { ...stand, notiz: 'zweiter Stand' }
    expect(await mieterSpeichern({ neu: false, id: neueId, version: 1, dubletteOk: false, eingabe: erster })).toEqual({ ok: true, version: 2 })
    expect(await mieterSpeichern({ neu: false, id: neueId, version: 1, dubletteOk: false, eingabe: zweiter })).toEqual({
      ok: false,
      code: 'konflikt',
    })
    expect((await mieterLesen(neueId))?.notiz).toBe('erster Stand')
  })

  it('answers "not found" for a tenant deleted meanwhile and creates nothing (EC-1)', async () => {
    const neueId = await anlegen()
    await mieterLoeschen(neueId)
    expect(await mieterSpeichern({ neu: false, id: neueId, version: 1, dubletteOk: false, eingabe: eingabe() })).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    expect(await mieterLesen(neueId)).toBeNull()
  })

  it('asks before saving a second tenant with the same name, ignoring case and spaces (AC-8)', async () => {
    const nachname = `${PRAEFIX}Müller-${id().slice(0, 6)}`
    await anlegen({ vorname: 'Thomas', nachname })
    const neueId = id()
    const gleich = eingabe({ vorname: 'thomas', nachname: nachname.toUpperCase() })
    expect(await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: false, eingabe: gleich })).toEqual({
      ok: false,
      code: 'name_vorhanden',
      name: `${nachname}, Thomas`,
    })
    expect(await mieterLesen(neueId)).toBeNull() // nothing was saved
    expect(await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: true, eingabe: gleich })).toEqual({ ok: true, version: 1 })
    // EC-2 + AC-8: repeating the confirmed request hits the same row with its name unchanged → no question
    expect(await mieterSpeichern({ neu: true, id: neueId, version: 0, dubletteOk: false, eingabe: gleich })).toEqual({ ok: true, version: 2 })
    const { data } = await a.from('tenants').select('id').ilike('last_name', nachname)
    expect(data).toHaveLength(2)
  })

  it('treats a missing first name as part of the name (AC-8)', async () => {
    const nachname = `${PRAEFIX}Ohne-${id().slice(0, 6)}`
    await anlegen({ nachname })
    expect(await mieterSpeichern({ neu: true, id: id(), version: 0, dubletteOk: false, eingabe: eingabe({ nachname, vorname: 'Eva' }) })).toEqual({
      ok: true,
      version: 1,
    })
    expect(await mieterSpeichern({ neu: true, id: id(), version: 0, dubletteOk: false, eingabe: eingabe({ nachname }) })).toEqual({
      ok: false,
      code: 'name_vorhanden',
      name: nachname,
    })
  })

  it('asks when an existing tenant is renamed to a name in use, but not when the name stays (AC-8, EC-5)', async () => {
    const nachname = `${PRAEFIX}Gleich-${id().slice(0, 6)}`
    await anlegen({ vorname: 'Paul', nachname })
    const zweiter = await anlegen({ vorname: 'Paula', nachname })
    const stand = (await mieterLesen(zweiter))!
    expect(await mieterSpeichern({ neu: false, id: zweiter, version: 1, dubletteOk: false, eingabe: { ...stand, vorname: 'Paul' } })).toEqual({
      ok: false,
      code: 'name_vorhanden',
      name: `${nachname}, Paul`,
    })
    expect((await mieterLesen(zweiter))?.version).toBe(1)
    expect(await mieterSpeichern({ neu: false, id: zweiter, version: 1, dubletteOk: true, eingabe: { ...stand, vorname: 'Paul' } })).toEqual({
      ok: true,
      version: 2,
    })
    // EC-5: saving the twin again with the name unchanged asks nothing
    expect(
      await mieterSpeichern({ neu: false, id: zweiter, version: 2, dubletteOk: false, eingabe: { ...stand, vorname: 'Paul', notiz: 'x' } }),
    ).toEqual({ ok: true, version: 3 })
  })

  it('asks nothing when only another account has a tenant with that name (AC-21)', async () => {
    const nachname = `${PRAEFIX}Fremd-${id().slice(0, 6)}`
    await anlegen({ vorname: 'Ida', nachname })
    als(b)
    expect(await mieterSpeichern({ neu: true, id: id(), version: 0, dubletteOk: false, eingabe: eingabe({ vorname: 'Ida', nachname }) })).toEqual({
      ok: true,
      version: 1,
    })
  })

  it('keeps tenants of other accounts invisible and untouchable (AC-20)', async () => {
    const fremdeId = await anlegen({ vorname: 'Geheim', telefon: '089 1' })
    als(b)
    expect(await mieterLesen(fremdeId)).toBeNull()
    expect((await mieterListeLesen()).map((m) => m.id)).not.toContain(fremdeId)
    expect(await mieterSpeichern({ neu: false, id: fremdeId, version: 1, dubletteOk: true, eingabe: eingabe({ notiz: 'übernommen' }) })).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    // "new" with a foreign ID ends as a key violation, never as a takeover
    expect(await mieterSpeichern({ neu: true, id: fremdeId, version: 0, dubletteOk: true, eingabe: eingabe() })).toEqual({
      ok: false,
      code: 'ungueltig',
    })
    await mieterLoeschen(fremdeId)
    const direkt = await b.from('tenants').update({ note: 'direkt' }).eq('id', fremdeId).select('id')
    expect(direkt.data).toEqual([])
    const insert = await b.from('tenants').insert({ last_name: `${PRAEFIX}x`, owner_id: (await a.auth.getUser()).data.user!.id }).select('id')
    expect(insert.error).not.toBeNull()

    als(a)
    const gelesen = await mieterLesen(fremdeId)
    expect(gelesen).toMatchObject({ vorname: 'Geheim', telefon: '089 1', notiz: null, version: 1 })
  })

  it('rejects invalid values written directly to the table (field rules as database checks)', async () => {
    const ungueltig: Record<string, unknown>[] = [
      { last_name: '' },
      { last_name: ' Müller' },
      { last_name: `${PRAEFIX}${'x'.repeat(50)}` },
      { last_name: `${PRAEFIX}a`, salutation: 'divers' },
      { last_name: `${PRAEFIX}a`, phone: '089 12a' },
      { last_name: `${PRAEFIX}a`, phone: '+ / -' },
      { last_name: `${PRAEFIX}a`, email: 'x@y' },
      { last_name: `${PRAEFIX}a`, street: 'S 1' },
      { last_name: `${PRAEFIX}a`, street: 'S 1', postal_code: '80331!', city: 'X' },
      { last_name: `${PRAEFIX}a`, note: 'x'.repeat(1001) },
      { last_name: `${PRAEFIX}a`, first_name: '' },
      { last_name: `${PRAEFIX}a`, version: 0 },
    ]
    for (const zeile of ungueltig) {
      const { error } = await a.from('tenants').insert(zeile)
      expect(error?.code, JSON.stringify(Object.keys(zeile))).toBe('23514')
    }
  })

  it('forgets emptied fields (AC-23)', async () => {
    const neueId = await anlegen({
      vorname: 'Voll',
      telefon: '089 1',
      email: 'v@example.de',
      strasse: 'S 1',
      plz: '1',
      ort: 'O',
      notiz: 'weg damit',
    })
    const stand = (await mieterLesen(neueId))!
    const geleert = { ...stand, telefon: null, email: null, strasse: null, plz: null, ort: null, notiz: null }
    expect(await mieterSpeichern({ neu: false, id: neueId, version: 1, dubletteOk: false, eingabe: geleert })).toEqual({ ok: true, version: 2 })
    const { data } = await a.from('tenants').select('phone, email, street, postal_code, city, note').eq('id', neueId).single()
    expect(data).toEqual({ phone: null, email: null, street: null, postal_code: null, city: null, note: null })
  })

  it('deletes a tenant; deleting again counts as done (AC-17)', async () => {
    const neueId = await anlegen()
    await mieterLoeschen(neueId)
    expect(await mieterLesen(neueId)).toBeNull()
    await expect(mieterLoeschen(neueId)).resolves.toBe('geloescht')
  })

  it('refuses to delete a tenant on a lease; removed from the lease it can go (PROJ-6 AC-32, EC-6)', async () => {
    const neueId = await anlegen()
    const zweiterId = await anlegen()
    const wohnungId = id()
    const vertragId = id()
    const wohnung = await a.from('apartments').insert({
      id: wohnungId,
      name: `${PRAEFIX}${wohnungId.slice(0, 8)}`,
      street: 'Teststr. 1',
      postal_code: '12345',
      city: 'Teststadt',
    })
    expect(wohnung.error).toBeNull()
    try {
      const { data } = await a.rpc('save_lease', {
      p_neu: true,
      p_id: vertragId,
      p_version: 0,
      p_daten: { apartment_id: wohnungId, start_date: '2024-01-01' },
      p_mieter: [neueId, zweiterId],
      p_bestandteile: [{ kind: 'kaltmiete', monthly_cents: 50000, position: 0 }],
    })
      expect(data).toEqual({ ergebnis: 'ok', version: 1 })

      expect(await mieterLoeschen(neueId)).toBe('hat_vertraege')
      expect((await mieterLesen(neueId))?.version).toBe(1)

      // Only the second tenant stays on the lease - the first one can go now.
      const ohne = await a.rpc('save_lease', {
        p_neu: false,
        p_id: vertragId,
        p_version: 1,
        p_daten: { apartment_id: wohnungId, start_date: '2024-01-01' },
        p_mieter: [zweiterId],
        p_bestandteile: [{ kind: 'kaltmiete', monthly_cents: 50000, position: 0 }],
      })
      expect(ohne.data).toEqual({ ergebnis: 'ok', version: 2 })
      expect(await mieterLoeschen(neueId)).toBe('geloescht')
      expect(await mieterLoeschen(zweiterId)).toBe('hat_vertraege')
    } finally {
      await a.from('leases').delete().eq('id', vertragId)
      await a.from('apartments').delete().eq('id', wohnungId)
    }
  })
})

// AC-22: the QA accounts must not be deleted, so the account cascade is proven on the migration
// itself: the owner column cascades with the account.
describe('account deletion removes all tenants (AC-22)', () => {
  const sql = readFileSync('supabase/migrations/20261127120000_mieter.sql', 'utf8')

  it('tenants cascade with the account', () => {
    const block = sql.split('create table public.tenants (')[1]?.split('\n);')[0] ?? ''
    expect(block).toMatch(/owner_id uuid not null default auth\.uid\(\) references auth\.users \(id\) on delete cascade/)
  })

  it('has the owner policies and the 2FA rule (ADR-001)', () => {
    for (const regel of ['eigene lesen', 'eigene anlegen', 'eigene aendern', 'eigene loeschen']) {
      expect(sql).toContain(`"tenants: ${regel}"`)
    }
    expect(sql).toMatch(/"tenants: zweite Stufe bei eingerichteter 2FA" on public\.tenants as restrictive/)
    expect(sql).toContain('alter table public.tenants enable row level security')
  })
})
