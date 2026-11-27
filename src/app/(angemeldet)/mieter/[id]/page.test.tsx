// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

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
vi.mock('@/features/mieter/mieter.data', async (original) => {
  const echt = await original<typeof import('@/features/mieter/mieter.data')>()
  return { ...echt, mieterLesen: h.lesen }
})

import * as modul from './page'

const MieterDetailSeite = modul.default
const ID = '11111111-1111-4111-8111-111111111111'
const seite = (id: string) => MieterDetailSeite({ params: Promise.resolve({ id }) })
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
      wohnung: { id: 'w1', bezeichnung: 'WE 03' },
      mieter: [{ id: ID, vorname: 'Thomas', nachname: 'Müller' }],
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
  h.lesen.mockReset().mockResolvedValue({ id: ID, version: 2, vorname: 'Thomas', nachname: 'Müller' })
  h.notFound.mockClear()
})

describe('tenant detail route', () => {
  it('keeps the tab title free of record data (AC-25)', async () => {
    expect(await titel(ID)).toBe('Mieter')
  })

  it('names a missing, foreign or malformed tenant like any unknown address (lesson from PROJ-3 BUG-4)', async () => {
    h.lesen.mockResolvedValue(null)
    expect(await titel(ID)).toBe('Seite nicht gefunden')
    h.lesen.mockClear()
    expect(await titel('gibt-es-nicht')).toBe('Seite nicht gefunden')
    expect(h.lesen).not.toHaveBeenCalled()
  })

  it('keeps the area title when the tenant cannot be loaded - the page shows the error', async () => {
    h.lesen.mockRejectedValue(new Error('Müller'))
    expect(await titel(ID)).toBe('Mieter')
  })

  it('checks access before reading anything (AC-20)', async () => {
    h.schuetzen.mockRejectedValue(new Error('REDIRECT /anmelden'))
    await expect(seite(ID)).rejects.toThrow('REDIRECT')
    expect(h.schuetzen).toHaveBeenCalledWith(`/mieter/${ID}`)
    expect(h.lesen).not.toHaveBeenCalled()
  })

  it('shows the detail of an own tenant (AC-5, AC-9)', async () => {
    const element = (await seite(ID)) as { props: { mieter: { id: string } } }
    expect(h.lesen).toHaveBeenCalledWith(ID)
    expect(element.props.mieter.id).toBe(ID)
  })

  it('answers not found for a missing or foreign tenant (AC-20, EC-1)', async () => {
    h.lesen.mockResolvedValue(null)
    await expect(seite(ID)).rejects.toThrow('NOT_FOUND')
  })

  it('answers not found for a malformed id without reading and without putting it into the sign-in address', async () => {
    await expect(seite('Müller')).rejects.toThrow('NOT_FOUND')
    expect(h.lesen).not.toHaveBeenCalled()
    expect(h.schuetzen).toHaveBeenCalledWith('/mieter')
  })

  it('passes a load error on and logs only area, id and code (AC-26)', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.lesen.mockRejectedValue(new Error('Müller', { cause: { code: '42501', message: 'Thomas Vertraulich' } }))
    await expect(seite(ID)).rejects.toThrow('Mieter konnte nicht geladen werden.')
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mieter', id: ID, code: '42501' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toMatch(/Müller|Vertraulich/)
    protokoll.mockRestore()
  })

  it('hands the tab "Verträge" with only the leases of this tenant to the detail (PROJ-6 AC-31)', async () => {
    const element = (await seite(ID)) as { props: { vertraege: { props: Record<string, unknown> } } }
    const register = element.props.vertraege.props
    expect(register.variante).toBe('mieter')
    expect((register.zeilen as { id: string }[]).map((z) => z.id)).toEqual(['v-eigen'])
  })

  it('passes a load error of the leases on like its own (PROJ-6)', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.uebersicht.mockRejectedValue(new Error('Müller', { cause: { code: '08006' } }))
    await expect(seite(ID)).rejects.toThrow()
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mieter', id: ID, code: '08006' })
    protokoll.mockRestore()
  })
})
