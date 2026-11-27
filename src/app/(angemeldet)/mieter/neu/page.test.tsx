// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ schuetzen: vi.fn() }))

vi.mock('server-only', () => ({}))
vi.mock('@/features/konto/seite-schuetzen', () => ({ seiteSchuetzen: h.schuetzen }))
// The detail component is a client component; the route only decides what it gets.
vi.mock('@/features/mieter/components/mieter-detail', () => ({ MieterDetail: () => null }))

import NeuerMieterSeite, { metadata } from './page'

beforeEach(() => {
  h.schuetzen.mockReset().mockResolvedValue({ id: 'u1' })
})

describe('new tenant route', () => {
  it('keeps the tab title free of record data (AC-25)', () => {
    expect(metadata.title).toBe('Mieter')
  })

  it('checks access first', async () => {
    h.schuetzen.mockRejectedValue(new Error('REDIRECT /anmelden'))
    await expect(NeuerMieterSeite()).rejects.toThrow('REDIRECT')
    expect(h.schuetzen).toHaveBeenCalledWith('/mieter/neu')
  })

  it('shows an empty detail - the id is chosen in the browser (AC-6, EC-2)', async () => {
    const element = (await NeuerMieterSeite()) as { props: { mieter: unknown } }
    expect(element.props.mieter).toBeNull()
    expect(element.props).not.toHaveProperty('id')
  })
})
