// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ schuetzen: vi.fn() }))

vi.mock('server-only', () => ({}))
vi.mock('@/features/konto/seite-schuetzen', () => ({ seiteSchuetzen: h.schuetzen }))
// The detail component is a client component; the route only decides what it gets.
vi.mock('@/features/wohnungen/components/wohnung-detail', () => ({ WohnungDetail: () => null }))

import NeueWohnungSeite, { metadata } from './page'

beforeEach(() => {
  h.schuetzen.mockReset().mockResolvedValue({ id: 'u1' })
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-31T23:30:00Z')) // already 1 Jan 2027 in Berlin
})

afterEach(() => vi.useRealTimers())

describe('new apartment route', () => {
  it('keeps the tab title free of record data (AC-35)', () => {
    expect(metadata.title).toBe('Wohnungen')
  })

  it('checks access first (BUG-2)', async () => {
    h.schuetzen.mockRejectedValue(new Error('REDIRECT /anmelden'))
    await expect(NeueWohnungSeite()).rejects.toThrow('REDIRECT')
    expect(h.schuetzen).toHaveBeenCalledWith('/wohnungen/neu')
  })

  it('shows an empty detail - the id is chosen in the browser (AC-7, EC-2)', async () => {
    const element = (await NeueWohnungSeite()) as { props: { wohnung: unknown; stichtag: string } }
    expect(element.props.wohnung).toBeNull()
    expect(element.props).not.toHaveProperty('id')
    expect(element.props.stichtag).toBe('2027-01-01')
  })
})
