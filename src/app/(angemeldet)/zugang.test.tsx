// @vitest-environment node
// BUG-2: addresses the proxy skips (e.g. /konto.png) reach the signed-in pages directly. Their
// own checks must be as strict as the proxy: session, 30-minute inactivity, second factor.
// 2nd run: a partial render (RSC) skips the layout, so every page must check by itself.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AKTIVITAET_COOKIE } from '@/features/konto/konto.rules'

const h = vi.hoisted(() => ({
  auth: {
    getUser: vi.fn(),
    mfa: { getAuthenticatorAssuranceLevel: vi.fn(), listFactors: vi.fn() },
  },
  cookie: undefined as string | undefined,
  redirect: vi.fn((ziel: string) => {
    throw new Error(`REDIRECT ${ziel}`)
  }),
  notFound: vi.fn(() => {
    throw new Error('NOT_FOUND')
  }),
  wohnungenLesen: vi.fn(),
  mieterListeLesen: vi.fn(),
  vertragsUebersichtLesen: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === AKTIVITAET_COOKIE && h.cookie !== undefined ? { value: h.cookie } : undefined,
  }),
}))
vi.mock('next/navigation', () => ({ redirect: h.redirect, notFound: h.notFound }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: h.auth }) }))
vi.mock('@/features/konto/konto.data', () => ({
  profilLesen: async () => ({ id: 'u1', anzeigename: null, angelegtAm: '2026-11-01' }),
}))
vi.mock('@/features/konto/auth.actions', () => ({ abmelden: vi.fn() }))
vi.mock('@/features/wohnungen/wohnung.data', () => ({
  wohnungenLesen: h.wohnungenLesen,
}))
vi.mock('@/features/mieter/mieter.data', () => ({
  mieterListeLesen: h.mieterListeLesen,
}))
vi.mock('@/features/mietvertraege/mietvertrag.data', () => ({
  vertragsUebersichtLesen: h.vertragsUebersichtLesen,
}))

import AngemeldetLayout from './layout'
import KontoPage from './konto/page'
import MieterSeite, { metadata as mieterMetadata } from './mieter/page'
import MietvertraegeSeite, { metadata as mietvertraegeMetadata } from './mietvertraege/page'
import WohnungenSeite from './wohnungen/page'
import UnbekannteAdresse from './[...pfad]/page'
import RahmenTestPage from './rahmen-test/page'

const JETZT = new Date('2026-11-16T10:00:00Z').getTime()
const MINUTE = 60_000

function sitzung({ faktorOffen = false, aktivVorMin = 1 } = {}) {
  h.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'a@b.de' } }, error: null })
  h.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
    data: { currentLevel: 'aal1', nextLevel: faktorOffen ? 'aal2' : 'aal1' },
    error: null,
  })
  h.cookie = String(JETZT - aktivVorMin * MINUTE)
}

const SEITEN = [
  ['layout', () => AngemeldetLayout({ children: null })],
  ['account page', () => KontoPage()],
  ['apartments page', () => WohnungenSeite()],
  ['tenants page', () => MieterSeite()],
  ['leases page', () => MietvertraegeSeite()],
  ['test page of the frame', () => RahmenTestPage()],
  // Shown in full, the catch-all answers "not found" - never a redirect.
  [
    'catch-all',
    async () => {
      try {
        await UnbekannteAdresse()
      } catch (fehler) {
        if (String(fehler).includes('NOT_FOUND')) return true
        throw fehler
      }
    },
  ],
] as const

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(JETZT)
  h.redirect.mockClear()
  h.auth.getUser.mockReset()
  h.auth.mfa.getAuthenticatorAssuranceLevel.mockReset()
  h.auth.mfa.listFactors.mockReset().mockResolvedValue({ data: { totp: [] }, error: null })
  h.wohnungenLesen.mockReset().mockResolvedValue([])
  h.mieterListeLesen.mockReset().mockResolvedValue([])
  h.vertragsUebersichtLesen.mockReset().mockResolvedValue([])
  h.cookie = undefined
})

describe.each(SEITEN)('%s', (_, zeichnen) => {
  it('is shown to a fully signed-in, active session', async () => {
    sitzung()
    await expect(zeichnen()).resolves.toBeTruthy()
    expect(h.redirect).not.toHaveBeenCalled()
  })

  it('sends a session whose second factor is still open to the sign-in', async () => {
    sitzung({ faktorOffen: true })
    await expect(zeichnen()).rejects.toThrow(/REDIRECT \/anmelden/)
  })

  it('sends a session inactive for more than 30 minutes to the sign-in', async () => {
    sitzung({ aktivVorMin: 31 })
    await expect(zeichnen()).rejects.toThrow(/REDIRECT \/anmelden/)
  })

  it('sends a session without activity cookie to the sign-in (fail closed)', async () => {
    sitzung()
    h.cookie = undefined
    await expect(zeichnen()).rejects.toThrow(/REDIRECT \/anmelden/)
  })

  it('sends a visitor without session to the sign-in', async () => {
    h.auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
    await expect(zeichnen()).rejects.toThrow(/REDIRECT \/anmelden/)
  })
})

// PROJ-3 T13: the start page shows the apartment list instead of the placeholder.
describe('apartments page content', () => {
  it('hands the own apartments and today in Berlin to the list (AC-1 – AC-4, AC-31)', async () => {
    sitzung()
    const liste = [{ id: 'w1', bezeichnung: 'WE 03' }]
    h.wohnungenLesen.mockResolvedValue(liste)
    const seite = (await WohnungenSeite()) as { props: { wohnungen: unknown; stichtag: string } }
    expect(seite.props.wohnungen).toBe(liste)
    expect(seite.props.stichtag).toBe('2026-11-16')
  })

  it('loads nothing for a visitor without session', async () => {
    h.auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
    await expect(WohnungenSeite()).rejects.toThrow(/REDIRECT/)
    expect(h.wohnungenLesen).not.toHaveBeenCalled()
  })

  it('passes a load error to the frame and logs only area and code (AC-36)', async () => {
    sitzung()
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.wohnungenLesen.mockRejectedValue(new Error('Musterstraße 5', { cause: { code: 'PGRST301', details: 'Frau Vertraulich' } }))
    await expect(WohnungenSeite()).rejects.toThrow('Wohnungen konnten nicht geladen werden.')
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'wohnungen', code: 'PGRST301' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toMatch(/Musterstraße|Vertraulich/)
    protokoll.mockRestore()
  })
})

// PROJ-5 T10: /mieter shows the tenant list instead of the catch-all.
describe('tenants page content', () => {
  it('keeps the tab title free of record data (AC-25)', () => {
    expect(mieterMetadata.title).toBe('Mieter')
  })

  it('hands the own tenants to the list (AC-1 - AC-3, AC-19)', async () => {
    sitzung()
    const liste = [{ id: 'm1', nachname: 'Müller', vorname: null, telefon: null, email: null }]
    h.mieterListeLesen.mockResolvedValue(liste)
    const seite = (await MieterSeite()) as { props: { mieter: unknown } }
    expect(seite.props.mieter).toBe(liste)
  })

  it('loads nothing for a visitor without session', async () => {
    h.auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
    await expect(MieterSeite()).rejects.toThrow(/REDIRECT/)
    expect(h.mieterListeLesen).not.toHaveBeenCalled()
  })

  it('passes a load error to the frame and logs only area and code (AC-26)', async () => {
    sitzung()
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.mieterListeLesen.mockRejectedValue(new Error('Müller', { cause: { code: 'PGRST301', details: 'Thomas Vertraulich' } }))
    await expect(MieterSeite()).rejects.toThrow('Mieter konnten nicht geladen werden.')
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mieter', code: 'PGRST301' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toMatch(/Müller|Vertraulich/)
    protokoll.mockRestore()
  })
})

// PROJ-6 T23: /mietvertraege shows the lease list instead of the catch-all.
describe('leases page content', () => {
  const VERTRAG = {
    id: 'v1',
    mietbeginn: '2026-01-01',
    mietende: null,
    vermietetAb: null,
    vermietetBis: null,
    wohnung: { id: 'w1', bezeichnung: 'WE 03' },
    mieter: [{ id: 'm1', vorname: 'Thomas', nachname: 'Müller' }],
    bestandteile: [{ art: 'kaltmiete', monatCent: 80000 }],
  }

  it('keeps the tab title free of record data (AC-40)', () => {
    expect(mietvertraegeMetadata.title).toBe('Mietverträge')
  })

  it('hands the own leases and today in Berlin to the list (AC-1, AC-2, AC-16, EC-12)', async () => {
    sitzung()
    const liste = [VERTRAG]
    h.vertragsUebersichtLesen.mockResolvedValue(liste)
    const seite = (await MietvertraegeSeite()) as { props: { vertraege: unknown; stichtag: string } }
    expect(seite.props.vertraege).toBe(liste)
    expect(seite.props.stichtag).toBe('2026-11-16')
  })

  it('loads nothing for a visitor without session', async () => {
    h.auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
    await expect(MietvertraegeSeite()).rejects.toThrow(/REDIRECT/)
    expect(h.vertragsUebersichtLesen).not.toHaveBeenCalled()
  })

  it('passes a load error to the frame and logs only area and code (AC-41)', async () => {
    sitzung()
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.vertragsUebersichtLesen.mockRejectedValue(new Error('Müller', { cause: { code: 'PGRST301', details: '800,00 Sparkasse' } }))
    await expect(MietvertraegeSeite()).rejects.toThrow('Mietverträge konnten nicht geladen werden.')
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietvertraege', code: 'PGRST301' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toMatch(/Müller|Sparkasse|800/)
    protokoll.mockRestore()
  })

  it('adds tenants and total rent of the active lease to the apartment list (AC-27)', async () => {
    sitzung()
    h.vertragsUebersichtLesen.mockResolvedValue([VERTRAG])
    const seite = (await WohnungenSeite()) as { props: { vertraege: unknown } }
    expect(seite.props.vertraege).toEqual({ w1: { mieter: 'Müller, Thomas', gesamtmieteCent: 80000 } })
  })

  it('adds the apartment of active leases to the tenant list (AC-30)', async () => {
    sitzung()
    h.vertragsUebersichtLesen.mockResolvedValue([VERTRAG])
    const seite = (await MieterSeite()) as { props: { vertragsAngaben: unknown } }
    expect(seite.props.vertragsAngaben).toEqual({ m1: { wohnung: 'WE 03', ehemalig: false } })
  })
})
