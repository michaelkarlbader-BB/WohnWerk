// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ schuetzen: vi.fn(), auswahl: vi.fn() }))

vi.mock('server-only', () => ({}))
vi.mock('@/features/konto/seite-schuetzen', () => ({ seiteSchuetzen: h.schuetzen }))
vi.mock('@/features/mietvertraege/mietvertrag.data', () => ({ auswahlLesen: h.auswahl }))
// The detail is a client component; the route only decides what it gets.
vi.mock('@/features/mietvertraege/components/mietvertrag-detail', () => ({ MietvertragDetail: () => null }))

import NeuerMietvertragSeite, { metadata } from './page'

const EIGENE = '22222222-2222-4222-8222-222222222222'
const AUSWAHL = { wohnungen: [{ id: EIGENE, bezeichnung: 'WE 03', uebergang: null, verkauf: null }], mieter: [] }

type Props = { vertrag: unknown; auswahl: unknown; wohnungVorbelegt?: string }
const seite = async (wohnung?: string | string[]) =>
  (await NeuerMietvertragSeite({ searchParams: Promise.resolve(wohnung === undefined ? {} : { wohnung }) })) as {
    props: Props
  }

beforeEach(() => {
  h.schuetzen.mockReset().mockResolvedValue({ id: 'u1' })
  h.auswahl.mockReset().mockResolvedValue(AUSWAHL)
})

describe('new lease route', () => {
  it('keeps the tab title free of record data (AC-40)', () => {
    expect(metadata.title).toBe('Mietverträge')
  })

  it('checks access first and reads nothing without it', async () => {
    h.schuetzen.mockRejectedValue(new Error('REDIRECT /anmelden'))
    await expect(seite()).rejects.toThrow('REDIRECT')
    expect(h.schuetzen).toHaveBeenCalledWith('/mietvertraege/neu')
    expect(h.auswahl).not.toHaveBeenCalled()
  })

  it('shows an empty detail with the selections - the id is chosen in the browser (AC-7, EC-2)', async () => {
    const { props } = await seite()
    expect(props.vertrag).toBeNull()
    expect(props.auswahl).toBe(AUSWAHL)
    expect(props.wohnungVorbelegt).toBeUndefined()
    expect(props).not.toHaveProperty('id')
  })

  it('takes over "?wohnung=" only for an own apartment, silently ignores anything else (AC-28, AC-36)', async () => {
    expect((await seite(EIGENE)).props.wohnungVorbelegt).toBe(EIGENE)
    expect((await seite('99999999-9999-4999-8999-999999999999')).props.wohnungVorbelegt).toBeUndefined()
    expect((await seite([EIGENE, EIGENE])).props.wohnungVorbelegt).toBeUndefined()
    expect((await seite('<script>')).props.wohnungVorbelegt).toBeUndefined()
  })

  it('passes a load error on and logs only area and code (AC-41)', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
    h.auswahl.mockRejectedValue(new Error('Müller', { cause: { code: '08006' } }))
    await expect(seite()).rejects.toThrow('Mietvertrag konnte nicht geladen werden.')
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietvertraege', code: '08006' })
    protokoll.mockRestore()
  })
})
