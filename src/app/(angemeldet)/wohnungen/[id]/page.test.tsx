// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  schuetzen: vi.fn(),
  lesen: vi.fn(),
  uebersicht: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NOT_FOUND')
  }),
}))

vi.mock('server-only', () => ({}))
vi.mock('next/navigation', () => ({ notFound: h.notFound, redirect: vi.fn() }))
vi.mock('@/features/konto/seite-schuetzen', () => ({ seiteSchuetzen: h.schuetzen }))
vi.mock('@/features/mietvertraege/mietvertrag.data', () => ({ vertragsUebersichtLesen: h.uebersicht }))
vi.mock('@/features/wohnungen/wohnung.data', async (original) => {
  const echt = await original<typeof import('@/features/wohnungen/wohnung.data')>()
  return { ...echt, wohnungLesen: h.lesen }
})

import * as modul from './page'

const WohnungSeite = modul.default
const ID = '11111111-1111-4111-8111-111111111111'
const seite = (id: string) => WohnungSeite({ params: Promise.resolve({ id }) })
const titel = async (id: string) =>
  (await (modul as unknown as { generateMetadata: (p: unknown) => Promise<{ title: unknown }> }).generateMetadata({
    params: Promise.resolve({ id }),
  })).title

beforeEach(() => {
  h.uebersicht.mockReset().mockResolvedValue([
    {
      id: 'v-eigen',
      mietbeginn: '2020-01-01',
      mietende: null,
      vermietetAb: null,
      vermietetBis: null,
      wohnung: { id: ID, bezeichnung: 'WE 03' },
      mieter: [{ id: 'm1', vorname: 'Thomas', nachname: 'Müller' }],
      bestandteile: [{ art: 'kaltmiete', monatCent: 80000 }],
    },
    {
      id: 'v-fremd',
      mietbeginn: '2021-01-01',
      mietende: null,
      vermietetAb: null,
      vermietetBis: null,
      wohnung: { id: '99999999-9999-4999-8999-999999999999', bezeichnung: 'WE 09' },
      mieter: [{ id: '99999999-9999-4999-8999-999999999999', vorname: null, nachname: 'Kaiser' }],
      bestandteile: [{ art: 'kaltmiete', monatCent: 1 }],
    },
  ])
  h.schuetzen.mockReset().mockResolvedValue({ id: 'u1' })
  h.lesen.mockReset().mockResolvedValue({ id: ID, version: 2, bezeichnung: 'WE 03', strasse: 'Musterstraße 5' })
  h.notFound.mockClear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-21T23:30:00Z')) // already 22 Nov in Berlin
})

afterEach(() => vi.useRealTimers())

describe('apartment detail route', () => {
  it('keeps the tab title free of record data (AC-35)', async () => {
    expect(await titel(ID)).toBe('Wohnungen')
  })

  it('names a missing, foreign or malformed apartment like any unknown address (BUG-4, PROJ-2 AC-36)', async () => {
    h.lesen.mockResolvedValue(null)
    expect(await titel(ID)).toBe('Seite nicht gefunden')
    h.lesen.mockClear()
    expect(await titel('gibt-es-nicht')).toBe('Seite nicht gefunden')
    expect(h.lesen).not.toHaveBeenCalled()
  })

  it('keeps the area title when the apartment cannot be loaded - the page shows the error (BUG-4)', async () => {
    h.lesen.mockRejectedValue(new Error('Musterstraße 5'))
    expect(await titel(ID)).toBe('Wohnungen')
  })

  it('checks access before reading anything (BUG-2, AC-32)', async () => {
    h.schuetzen.mockRejectedValue(new Error('REDIRECT /anmelden'))
    await expect(seite(ID)).rejects.toThrow('REDIRECT')
    expect(h.schuetzen).toHaveBeenCalledWith(`/wohnungen/${ID}`)
    expect(h.lesen).not.toHaveBeenCalled()
  })

  it('shows the detail of an own apartment with the Berlin date (AC-6, AC-10)', async () => {
    const element = (await seite(ID)) as { props: { wohnung: { id: string }; stichtag: string } }
    expect(h.lesen).toHaveBeenCalledWith(ID)
    expect(element.props.wohnung.id).toBe(ID)
    expect(element.props.stichtag).toBe('2026-11-22')
  })

  it("answers not found for a missing or someone else's apartment (AC-32, EC-1)", async () => {
    h.lesen.mockResolvedValue(null)
    await expect(seite(ID)).rejects.toThrow('NOT_FOUND')
  })

  it('answers not found for a malformed id without reading and without putting it into the sign-in address', async () => {
    await expect(seite('WE 03')).rejects.toThrow('NOT_FOUND')
    expect(h.lesen).not.toHaveBeenCalled()
    expect(h.schuetzen).toHaveBeenCalledWith('/wohnungen')
  })

  it('passes a load error on and logs only area, id and code (AC-36)', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.lesen.mockRejectedValue(new Error('Musterstraße 5', { cause: { code: '42501', message: 'Frau Vertraulich' } }))
    await expect(seite(ID)).rejects.toThrow('Wohnung konnte nicht geladen werden.')
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'wohnungen', id: ID, code: '42501' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toMatch(/Musterstraße|Vertraulich/)
    protokoll.mockRestore()
  })

  it('hands the tab "Verträge" with only the leases of this apartment to the detail (PROJ-6 AC-28)', async () => {
    const element = (await seite(ID)) as { props: { vertraege: { props: Record<string, unknown> } } }
    const register = element.props.vertraege.props
    expect(register.variante).toBe('wohnung')
    expect(register.wohnungId).toBe(ID)
    expect((register.zeilen as { id: string }[]).map((z) => z.id)).toEqual(['v-eigen'])
  })

  it('passes a load error of the leases on like its own (PROJ-6)', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.uebersicht.mockRejectedValue(new Error('Müller', { cause: { code: '08006' } }))
    await expect(seite(ID)).rejects.toThrow()
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'wohnungen', id: ID, code: '08006' })
    protokoll.mockRestore()
  })
})
