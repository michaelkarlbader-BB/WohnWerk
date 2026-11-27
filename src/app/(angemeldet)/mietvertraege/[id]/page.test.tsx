// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  schuetzen: vi.fn(),
  lesen: vi.fn(),
  auswahl: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NOT_FOUND')
  }),
}))

vi.mock('server-only', () => ({}))
vi.mock('next/navigation', () => ({ notFound: h.notFound, redirect: vi.fn() }))
vi.mock('@/features/konto/seite-schuetzen', () => ({ seiteSchuetzen: h.schuetzen }))
vi.mock('@/features/mietvertraege/mietvertrag.data', async (original) => {
  const echt = await original<typeof import('@/features/mietvertraege/mietvertrag.data')>()
  return { ...echt, mietvertragLesen: h.lesen, auswahlLesen: h.auswahl }
})
// The detail is a client component; the route only decides what it gets.
vi.mock('@/features/mietvertraege/components/mietvertrag-detail', () => ({ MietvertragDetail: () => null }))

import * as modul from './page'

const MietvertragSeite = modul.default
const ID = '11111111-1111-4111-8111-111111111111'
const AUSWAHL = { wohnungen: [{ id: 'w1', bezeichnung: 'WE 03', uebergang: null, verkauf: null }], mieter: [] }
const seite = (id: string) => MietvertragSeite({ params: Promise.resolve({ id }) })
const titel = async (id: string) =>
  (await (modul as unknown as { generateMetadata: (p: unknown) => Promise<{ title: unknown }> }).generateMetadata({
    params: Promise.resolve({ id }),
  })).title

beforeEach(() => {
  vi.useRealTimers()
  h.schuetzen.mockReset().mockResolvedValue({ id: 'u1' })
  h.lesen.mockReset().mockResolvedValue({ id: ID, version: 2, wohnungId: 'w1', notiz: 'Vertraulich' })
  h.auswahl.mockReset().mockResolvedValue(AUSWAHL)
  h.notFound.mockClear()
})

describe('lease detail route', () => {
  it('keeps the tab title free of record data (AC-40)', async () => {
    expect(await titel(ID)).toBe('Mietverträge')
  })

  it('names a missing, foreign or malformed lease like any unknown address', async () => {
    h.lesen.mockResolvedValue(null)
    expect(await titel(ID)).toBe('Seite nicht gefunden')
    h.lesen.mockClear()
    expect(await titel('WE 03')).toBe('Seite nicht gefunden')
    expect(h.lesen).not.toHaveBeenCalled()
  })

  it('keeps the area title when the lease cannot be loaded - the page shows the error', async () => {
    h.lesen.mockRejectedValue(new Error('Müller'))
    expect(await titel(ID)).toBe('Mietverträge')
  })

  it('checks access before reading anything (AC-35)', async () => {
    h.schuetzen.mockRejectedValue(new Error('REDIRECT /anmelden'))
    await expect(seite(ID)).rejects.toThrow('REDIRECT')
    expect(h.schuetzen).toHaveBeenCalledWith(`/mietvertraege/${ID}`)
    expect(h.lesen).not.toHaveBeenCalled()
  })

  it('shows the detail with the selections and today in Berlin (AC-9, EC-12)', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-27T23:30:00Z')) // already the 28th in Berlin
    const element = (await seite(ID)) as { props: { vertrag: { id: string }; auswahl: unknown; stichtag: string } }
    expect(h.lesen).toHaveBeenCalledWith(ID)
    expect(element.props.vertrag.id).toBe(ID)
    expect(element.props.auswahl).toBe(AUSWAHL)
    expect(element.props.stichtag).toBe('2026-11-28')
  })

  it('answers not found for a missing or foreign lease (AC-35, EC-1)', async () => {
    h.lesen.mockResolvedValue(null)
    await expect(seite(ID)).rejects.toThrow('NOT_FOUND')
  })

  it('answers not found for a malformed id without reading and without putting it into the sign-in address', async () => {
    await expect(seite('WE 03 Müller')).rejects.toThrow('NOT_FOUND')
    expect(h.lesen).not.toHaveBeenCalled()
    expect(h.schuetzen).toHaveBeenCalledWith('/mietvertraege')
  })

  it('passes a load error on and logs only area, id and code (AC-41)', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.auswahl.mockRejectedValue(new Error('Müller', { cause: { code: '42501', message: 'Thomas 812,34' } }))
    await expect(seite(ID)).rejects.toThrow('Mietvertrag konnte nicht geladen werden.')
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietvertraege', id: ID, code: '42501' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toMatch(/Müller|Thomas|812/)
    protokoll.mockRestore()
  })
})
