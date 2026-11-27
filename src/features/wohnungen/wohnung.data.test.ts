// @vitest-environment node
// Integration test of the data layer against the Dev project (test data only), with the two QA
// accounts from the env file (QA_TEST_EMAIL/QA_TEST_PASSWORT, QA_TEST2_EMAIL/QA_TEST2_PASSWORT).
// It proves what only the database can prove: access rules, the save function (version, repeat,
// entries, shares) and cascading deletes. Without those variables (e.g. in CI) it is skipped.
// Values are read at run time and never printed.
import { readFileSync } from 'node:fs'
import { createClient as createSupabase, type SupabaseClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const h = vi.hoisted(() => ({ client: null as unknown }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => h.client }))

import type { WohnungEingabe } from './wohnung.rules'
import {
  speicherArgumente,
  wohnungLesen,
  wohnungLoeschen,
  wohnungSpeichern,
  wohnungenLesen,
} from './wohnung.data'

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
const PRAEFIX = 'IT-PROJ3-'

function neuerClient(): SupabaseClient {
  return createSupabase(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function anmelden(email: string, passwort: string): Promise<SupabaseClient> {
  const client = neuerClient()
  const { error } = await client.auth.signInWithPassword({ email, password: passwort, options: { captchaToken: TEST_CAPTCHA } })
  if (error) throw new Error(`Anmeldung des QA-Kontos fehlgeschlagen: ${error.code ?? error.name}`)
  return client
}

function eingabe(teil: Partial<WohnungEingabe> = {}): WohnungEingabe {
  return {
    bezeichnung: `${PRAEFIX}${crypto.randomUUID().slice(0, 8)}`,
    strasse: 'Teststraße 1',
    plz: '12345',
    ort: 'Teststadt',
    lage: null,
    wohnflaecheHundertstel: null,
    zimmerZehntel: null,
    mea: null,
    aufteilungsplanNr: null,
    stellplatzKeller: null,
    notiz: null,
    wohnanlage: null,
    verwaltungFirma: null,
    ansprechpartner: null,
    telefon: null,
    email: null,
    amtsgericht: null,
    grundbuchblatt: null,
    kaufdatum: null,
    uebergang: null,
    kaufpreisCent: null,
    grundanteilArt: null,
    grundanteilCent: null,
    grundanteilHundertstel: null,
    nebenkostenCent: null,
    baujahr: null,
    afaModell: null,
    sonderAfa: false,
    verkaufsdatum: null,
    verkaufspreisCent: null,
    eigentumsform: 'allein',
    eigenerAnteilHundertstel: null,
    miteigentuemer: [],
    vorauszahlungen: [],
    abrechnungen: [],
    erwerbsart: 'kauf',
    fertigstellung: null,
    bmgKostenabrechnungCent: null,
    bauantrag: null,
    baubeginn: null,
    wechseljahr: null,
    ...teil,
  }
}

const id = () => crypto.randomUUID()

describe.skipIf(!BEREIT)('apartments in the Dev database', () => {
  let a: SupabaseClient // QA account 1 - owner
  let b: SupabaseClient // QA account 2 - stranger

  async function aufraeumen(client: SupabaseClient) {
    // PROJ-6: leases protect their apartment - remove leases of test apartments first.
    const { data } = await client.from('apartments').select('id').like('name', `${PRAEFIX}%`)
    const wohnungen = (data ?? []).map((w) => w.id as string)
    if (wohnungen.length) await client.from('leases').delete().in('apartment_id', wohnungen)
    await client.from('apartments').delete().like('name', `${PRAEFIX}%`)
    await client.from('tenants').delete().like('last_name', `${PRAEFIX}%`)
  }

  /** Acts as `client` for the data module. */
  function als(client: SupabaseClient) {
    h.client = client
  }

  async function anlegen(teil: Partial<WohnungEingabe> = {}) {
    const neueId = id()
    const ergebnis = await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: eingabe(teil) })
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

  it('creates and reads back an apartment with all entries (AC-16)', async () => {
    const w = eingabe({
      wohnflaecheHundertstel: 6229,
      zimmerZehntel: 25,
      kaufpreisCent: 18950000,
      grundanteilArt: 'prozent',
      grundanteilHundertstel: 2050,
      nebenkostenCent: 1234567,
      kaufdatum: '2020-03-01',
      uebergang: '2020-04-01',
      afaModell: 'degressiv_5a',
      sonderAfa: true,
      email: 'info@verwaltung.de',
      eigentumsform: 'mit',
      eigenerAnteilHundertstel: 5000,
      miteigentuemer: [{ id: id(), name: 'Anna', anteilHundertstel: 5000 }],
      vorauszahlungen: [{ id: id(), gueltigAb: '2026-01-01', monatCent: 31050 }],
      abrechnungen: [
        { id: id(), jahr: 2025, ergebnis: 'rueckzahlung', betragCent: 0, zahlungsdatum: null, ruecklageCent: 40000, umlagefaehigCent: null },
      ],
    })
    const neueId = id()
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: w })).toEqual({ ok: true, version: 1 })

    const gelesen = await wohnungLesen(neueId)
    expect(gelesen).toEqual({ ...w, id: neueId, version: 1 })
  })

  it('creates exactly one apartment when the same "new" request repeats (EC-2)', async () => {
    const neueId = id()
    const w = eingabe()
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: w })).toEqual({ ok: true, version: 1 })
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: w })).toEqual({ ok: true, version: 2 })
    const { data } = await a.from('apartments').select('id').eq('id', neueId)
    expect(data).toHaveLength(1)
  })

  it('keeps a correction made before repeating a "new" request whose answer got lost (BUG-2, EC-3)', async () => {
    const neueId = id()
    const w = eingabe({ notiz: null })
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: w })).toEqual({ ok: true, version: 1 })
    const korrigiert = { ...w, notiz: 'nach Abbruch geändert' }
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: korrigiert })).toEqual({ ok: true, version: 2 })
    expect((await wohnungLesen(neueId))?.notiz).toBe('nach Abbruch geändert')
  })

  it('reports a conflict when a "new" request repeats after the apartment was changed meanwhile (BUG-2, AC-30)', async () => {
    const neueId = id()
    const w = eingabe()
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: w })).toEqual({ ok: true, version: 1 })
    const anders = { ...w, notiz: 'anderer Tab' }
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: anders })).toEqual({ ok: true, version: 2 })
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: { ...w, notiz: 'Wiederholung' } })).toEqual({
      ok: false,
      code: 'konflikt',
    })
    expect((await wohnungLesen(neueId))?.notiz).toBe('anderer Tab')
  })

  it('rejects a save based on an old version and keeps the first one (AC-30)', async () => {
    const neueId = await anlegen()
    const erster = eingabe({ notiz: 'erster Stand' })
    const zweiter = eingabe({ notiz: 'zweiter Stand' })
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: erster })).toEqual({ ok: true, version: 2 })
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: zweiter })).toEqual({ ok: false, code: 'konflikt' })
    expect((await wohnungLesen(neueId))?.notiz).toBe('erster Stand')
  })

  it('answers "not found" for an apartment deleted meanwhile and creates nothing (EC-1)', async () => {
    const weg = id()
    expect(await wohnungSpeichern({ neu: false, id: weg, version: 1, eingabe: eingabe() })).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    expect(await wohnungLesen(weg)).toBeNull()
  })

  it('rejects a name that exists already, ignoring case (AC-9) - but allows the same address (EC-9)', async () => {
    const name = `${PRAEFIX}Dup-${id().slice(0, 6)}`
    await anlegen({ bezeichnung: name })
    expect(
      await wohnungSpeichern({ neu: true, id: id(), version: 0, eingabe: eingabe({ bezeichnung: name.toLowerCase() }) })
    ).toEqual({ ok: false, code: 'bezeichnung_vergeben' })
    await anlegen() // same street, postcode and town as every test apartment
  })

  it('rejects two advances with the same date and two settlements for the same year (AC-27)', async () => {
    const neueId = await anlegen()
    const doppeltVorauszahlung = eingabe({
      vorauszahlungen: [
        { id: id(), gueltigAb: '2026-01-01', monatCent: 100 },
        { id: id(), gueltigAb: '2026-01-01', monatCent: 200 },
      ],
    })
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: doppeltVorauszahlung })).toEqual({
      ok: false,
      code: 'eintrag_doppelt',
    })
    const abrechnung = { jahr: 2025, ergebnis: 'nachzahlung' as const, betragCent: 1, zahlungsdatum: null, ruecklageCent: null, umlagefaehigCent: null }
    const doppeltAbrechnung = eingabe({ abrechnungen: [{ id: id(), ...abrechnung }, { id: id(), ...abrechnung }] })
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: doppeltAbrechnung })).toEqual({
      ok: false,
      code: 'eintrag_doppelt',
    })
    expect((await wohnungLesen(neueId))?.version).toBe(1) // nothing was written
  })

  it('rejects shares that do not add up to 100 % when called directly (AC-24)', async () => {
    const neueId = await anlegen()
    const falsch = eingabe({
      eigentumsform: 'mit',
      eigenerAnteilHundertstel: 5000,
      miteigentuemer: [{ id: id(), name: 'Anna', anteilHundertstel: 4000 }],
    })
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: falsch })).toEqual({
      ok: false,
      code: 'anteile_ungleich_100',
    })
    const gelesen = await wohnungLesen(neueId)
    expect(gelesen?.version).toBe(1)
    expect(gelesen?.miteigentuemer).toEqual([])
  })

  it('removes co-owners when switching to sole ownership (EC-6) and forgets emptied fields and removed entries (AC-34)', async () => {
    const neueId = id()
    const voll = eingabe({
      ansprechpartner: 'Frau Muster',
      telefon: '0711 12345',
      notiz: 'Notiz',
      eigentumsform: 'mit',
      eigenerAnteilHundertstel: 6000,
      miteigentuemer: [{ id: id(), name: 'Anna', anteilHundertstel: 4000 }],
      vorauszahlungen: [
        { id: id(), gueltigAb: '2025-01-01', monatCent: 100 },
        { id: id(), gueltigAb: '2026-01-01', monatCent: 200 },
      ],
    })
    await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: voll })

    const geleert = eingabe({
      bezeichnung: voll.bezeichnung,
      vorauszahlungen: [voll.vorauszahlungen[1]],
    })
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: geleert })).toEqual({ ok: true, version: 2 })

    const { data } = await a
      .from('apartments')
      .select('manager_contact, manager_phone, note, own_share_percent, ownership_type')
      .eq('id', neueId)
      .single()
    expect(data).toEqual({ manager_contact: null, manager_phone: null, note: null, own_share_percent: null, ownership_type: 'allein' })
    const { data: miteigentuemer } = await a.from('apartment_co_owners').select('id').eq('apartment_id', neueId)
    expect(miteigentuemer).toEqual([])
    const { data: vorauszahlungen } = await a.from('apartment_fee_advances').select('valid_from').eq('apartment_id', neueId)
    expect(vorauszahlungen).toEqual([{ valid_from: '2026-01-01' }])
  })

  it('rejects invalid values in the database as well (second line)', async () => {
    const neueId = id()
    const args = speicherArgumente(true, neueId, 0, eingabe({ kaufpreisCent: 100 }))
    const { data } = await a.rpc('save_apartment', { ...args, p_daten: { ...args.p_daten, land_share_type: 'euro', land_share_cents: 100 } })
    expect(data).toEqual({ ergebnis: 'ungueltig' })
    const { data: negativ } = await a.rpc('save_apartment', { ...args, p_daten: { ...args.p_daten, purchase_price_cents: -1 } })
    expect(negativ).toEqual({ ergebnis: 'ungueltig' })
    const { data: leer } = await a.rpc('save_apartment', { ...args, p_daten: { ...args.p_daten, note: '' } })
    expect(leer).toEqual({ ergebnis: 'ungueltig' })
    expect(await wohnungLesen(neueId)).toBeNull()
  })

  it('saves and reads back the depreciation inputs of PROJ-4 (AC-2)', async () => {
    const w = eingabe({
      afaModell: 'degressiv_5a',
      sonderAfa: true,
      erwerbsart: 'herstellung',
      fertigstellung: '2025-01-01',
      bmgKostenabrechnungCent: 100_000_000,
      bauantrag: '2023-06-01',
      baubeginn: '2023-11-02',
      wechseljahr: 2040,
    })
    const neueId = id()
    expect(await wohnungSpeichern({ neu: true, id: neueId, version: 0, eingabe: w })).toEqual({ ok: true, version: 1 })
    expect(await wohnungLesen(neueId)).toEqual({ ...w, id: neueId, version: 1 })

    // AC-2: a change of a new field alone goes through the version check like any other
    const geaendert = { ...w, wechseljahr: 2041 }
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: geaendert })).toEqual({ ok: true, version: 2 })
    expect(await wohnungSpeichern({ neu: false, id: neueId, version: 1, eingabe: { ...w, wechseljahr: 2042 } })).toEqual({
      ok: false,
      code: 'konflikt',
    })
    expect((await wohnungLesen(neueId))?.wechseljahr).toBe(2041)
  })

  it('gives an apartment without the new inputs the acquisition type "kauf" (design.md → Bestehende Wohnungen)', async () => {
    const neueId = id()
    const args = speicherArgumente(true, neueId, 0, eingabe())
    const { acquisition_type: _ohne, ...ohneErwerbsart } = args.p_daten
    const { data } = await a.rpc('save_apartment', { ...args, p_daten: ohneErwerbsart })
    expect(data).toEqual({ ergebnis: 'ok', version: 1 })
    expect((await wohnungLesen(neueId))?.erwerbsart).toBe('kauf')
  })

  it.each([
    ['unknown acquisition type', { acquisition_type: 'geschenkt' }],
    ['completion date with a purchase', { completion_date: '2024-01-01' }],
    ['building basis of 0', { building_basis_cents: 0 }],
    ['application date without § 7b', { building_application_date: '2023-01-01' }],
    ['construction start without degressive + herstellung', { acquisition_type: 'herstellung', construction_start_date: '2024-01-01' }],
    ['switch year without degressive', { afa_model: 'linear_2', linear_switch_year: 2040 }],
    ['switch year outside 1800–2200', { afa_model: 'degressiv_5a', linear_switch_year: 2201 }],
    [
      'construction start before the application',
      {
        afa_model: 'degressiv_5a',
        special_afa_7b: true,
        acquisition_type: 'herstellung',
        building_application_date: '2024-02-01',
        construction_start_date: '2024-01-01',
      },
    ],
    [
      'completion before the construction start',
      {
        afa_model: 'degressiv_5a',
        acquisition_type: 'herstellung',
        construction_start_date: '2024-06-01',
        completion_date: '2024-05-31',
      },
    ],
    [
      'completion before the application',
      { special_afa_7b: true, acquisition_type: 'herstellung', building_application_date: '2024-06-01', completion_date: '2024-05-31' },
    ],
  ])('rejects contradicting PROJ-4 inputs in the database: %s (AC-3, AC-4)', async (_, teil) => {
    const neueId = id()
    const args = speicherArgumente(true, neueId, 0, eingabe())
    const { data } = await a.rpc('save_apartment', { ...args, p_daten: { ...args.p_daten, ...teil } })
    expect(data).toEqual({ ergebnis: 'ungueltig' })
    expect(await wohnungLesen(neueId)).toBeNull()
  })

  it('lists only own apartments with their advances', async () => {
    const neueId = await anlegen({ vorauszahlungen: [{ id: id(), gueltigAb: '2026-01-01', monatCent: 30000 }] })
    const liste = await wohnungenLesen()
    expect(liste.find((w) => w.id === neueId)?.vorauszahlungen).toEqual([{ gueltigAb: '2026-01-01', monatCent: 30000 }])

    als(b)
    expect((await wohnungenLesen()).some((w) => w.id === neueId)).toBe(false)
  })

  it("never shows or changes another user's apartment or entries (AC-32)", async () => {
    const fremd = await anlegen({
      notiz: 'geheim',
      vorauszahlungen: [{ id: id(), gueltigAb: '2026-01-01', monatCent: 100 }],
    })
    const { data: ichA } = await a.auth.getUser()

    als(b)
    // reading
    expect(await wohnungLesen(fremd)).toBeNull()
    for (const tabelle of ['apartments', 'apartment_co_owners', 'apartment_fee_advances', 'apartment_fee_settlements']) {
      const spalte = tabelle === 'apartments' ? 'id' : 'apartment_id'
      const { data } = await b.from(tabelle).select('id').eq(spalte, fremd)
      expect(data, tabelle).toEqual([])
    }
    // changing and deleting directly
    const { data: geaendert } = await b.from('apartments').update({ note: 'übernommen' }).eq('id', fremd).select('id')
    expect(geaendert).toEqual([])
    await wohnungLoeschen(fremd) // "already gone" for the stranger
    const { data: entfernt } = await b.from('apartment_fee_advances').delete().eq('apartment_id', fremd).select('id')
    expect(entfernt).toEqual([])
    // attaching entries to the foreign apartment - with own and with foreign owner id
    const eigen = await b.from('apartment_fee_advances').insert({ apartment_id: fremd, valid_from: '2027-01-01', monthly_cents: 1 })
    expect(eigen.error).not.toBeNull()
    const vorgetaeuscht = await b
      .from('apartment_fee_advances')
      .insert({ apartment_id: fremd, owner_id: ichA.user!.id, valid_from: '2027-01-01', monthly_cents: 1 })
    expect(vorgetaeuscht.error).not.toBeNull()
    // the save function with the foreign id
    expect(await wohnungSpeichern({ neu: false, id: fremd, version: 1, eingabe: eingabe() })).toEqual({
      ok: false,
      code: 'nicht_gefunden',
    })
    expect(await wohnungSpeichern({ neu: true, id: fremd, version: 0, eingabe: eingabe() })).toEqual({
      ok: false,
      code: 'ungueltig',
    })

    als(a)
    const unveraendert = await wohnungLesen(fremd)
    expect(unveraendert?.notiz).toBe('geheim')
    expect(unveraendert?.version).toBe(1)
    expect(unveraendert?.vorauszahlungen).toHaveLength(1)
  })

  it('gives a visitor without session nothing', async () => {
    const neueId = await anlegen()
    const anonym = neuerClient()
    const { data } = await anonym.from('apartments').select('id').eq('id', neueId)
    expect(data ?? []).toEqual([])
    const { data: rpc, error } = await anonym.rpc('save_apartment', speicherArgumente(false, neueId, 1, eingabe()))
    expect(rpc).toBeNull()
    expect(error).not.toBeNull()
  })

  it('deletes an apartment with all its entries; a second delete is fine (AC-29)', async () => {
    const neueId = await anlegen({
      eigentumsform: 'mit',
      eigenerAnteilHundertstel: 5000,
      miteigentuemer: [{ id: id(), name: 'Anna', anteilHundertstel: 5000 }],
      vorauszahlungen: [{ id: id(), gueltigAb: '2026-01-01', monatCent: 100 }],
      abrechnungen: [{ id: id(), jahr: 2025, ergebnis: 'nachzahlung', betragCent: 1, zahlungsdatum: null, ruecklageCent: null, umlagefaehigCent: null }],
    })
    await wohnungLoeschen(neueId)
    expect(await wohnungLesen(neueId)).toBeNull()
    for (const tabelle of ['apartment_co_owners', 'apartment_fee_advances', 'apartment_fee_settlements']) {
      const { data } = await a.from(tabelle).select('id').eq('apartment_id', neueId)
      expect(data, tabelle).toEqual([])
    }
    await expect(wohnungLoeschen(neueId)).resolves.toBe('geloescht')
  })

  it('refuses to delete an apartment with a lease and changes nothing (PROJ-6 AC-29, EC-6)', async () => {
    const neueId = await anlegen()
    const mieterId = id()
    const vertragId = id()
    expect((await a.from('tenants').insert({ id: mieterId, last_name: `${PRAEFIX}Mieter` })).error).toBeNull()
    const { data } = await a.rpc('save_lease', {
      p_neu: true,
      p_id: vertragId,
      p_version: 0,
      p_daten: { apartment_id: neueId, start_date: '2024-01-01' },
      p_mieter: [mieterId],
      p_bestandteile: [{ kind: 'kaltmiete', monthly_cents: 50000, position: 0 }],
    })
    expect(data).toEqual({ ergebnis: 'ok', version: 1 })

    expect(await wohnungLoeschen(neueId)).toBe('hat_vertraege')
    expect((await wohnungLesen(neueId))?.version).toBe(1)
    expect((await a.from('leases').select('id').eq('id', vertragId)).data).toHaveLength(1)

    // Without the lease the apartment can go.
    await a.from('leases').delete().eq('id', vertragId)
    expect(await wohnungLoeschen(neueId)).toBe('geloescht')
  })
})

// AC-33: the QA accounts must not be deleted, so the account cascade is proven on the migration
// itself: every table's owner column cascades with the account, every entry with its apartment.
describe('account deletion removes all apartment data (AC-33)', () => {
  const sql = readFileSync('supabase/migrations/20261122120000_wohnungen.sql', 'utf8')

  it.each(['apartments', 'apartment_co_owners', 'apartment_fee_advances', 'apartment_fee_settlements'])(
    '%s cascades with the account',
    (tabelle) => {
      const block = sql.split(`create table public.${tabelle} (`)[1]?.split('\n);')[0] ?? ''
      expect(block).toMatch(/owner_id uuid not null default auth\.uid\(\) references auth\.users \(id\) on delete cascade/)
      if (tabelle !== 'apartments') {
        expect(block).toMatch(/references public\.apartments \(id, owner_id\) on delete cascade/)
      }
    }
  )
})
