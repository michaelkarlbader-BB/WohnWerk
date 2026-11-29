// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  zugang: { stufe: 'voll' } as { stufe: string },
  zugangFehler: false,
  speichern: vi.fn(),
  loeschen: vi.fn(),
  revalidatePath: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: h.revalidatePath }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: '1' }) }) }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }))
vi.mock('@/features/konto/zugang', () => ({
  zugangPruefen: async () => {
    if (h.zugangFehler) throw new Error('auth down')
    return h.zugang
  },
}))
vi.mock('./mietanpassung.data', async (original) => {
  const echt = await original<typeof import('./mietanpassung.data')>()
  return { ...echt, mietanpassungSpeichern: h.speichern, mietanpassungLoeschen: h.loeschen }
})

import { DatenFehler } from './mietvertrag.data'
import { mietanpassungLoeschen, mietanpassungSpeichern } from './mietanpassung.actions'
import { MELDUNG, type AnpassungFormular } from './mietanpassung.schema'

const ID = '11111111-1111-4111-8111-111111111111'
const VERTRAG = '22222222-2222-4222-8222-222222222222'
const KALT = '33333333-3333-4333-8333-333333333333'

function werte(teil: Partial<AnpassungFormular> = {}): AnpassungFormular {
  return {
    gueltigAb: '2025-03-01',
    grund: 'Geheimer Grund',
    indexStand: '123,4',
    aenderungen: [{ bestandteilId: KALT, art: 'kaltmiete', neu: '812,34', entfaellt: false }],
    hinzu: [],
    ...teil,
  }
}

function auftrag(teil: Record<string, unknown> = {}) {
  return { neu: true, id: ID, vertragId: VERTRAG, version: 0, werte: werte(), ...teil }
}

let protokoll: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  h.zugang = { stufe: 'voll' }
  h.zugangFehler = false
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 1 })
  h.loeschen.mockReset().mockResolvedValue({ ok: true })
  h.revalidatePath.mockReset()
  protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  protokoll.mockRestore()
})

describe('mietanpassungSpeichern', () => {
  it('saves the checked input and refreshes the lists (AC-10)', async () => {
    expect(await mietanpassungSpeichern(auftrag())).toEqual({ ok: true, version: 1 })
    expect(h.speichern).toHaveBeenCalledWith({
      neu: true,
      id: ID,
      vertragId: VERTRAG,
      version: 0,
      eingabe: {
        gueltigAb: '2025-03-01',
        grund: 'Geheimer Grund',
        indexStandZehntel: 1234,
        aenderungen: [{ bestandteilId: KALT, neuCent: 81234 }],
        hinzu: [],
      },
    })
    expect(h.revalidatePath.mock.calls.map((c) => c[0]).sort()).toEqual(['/mieter', '/mietvertraege', '/wohnungen'])
  })

  it('rejects without access, fail closed, and saves nothing', async () => {
    h.zugang = { stufe: 'zweite_stufe' }
    expect(await mietanpassungSpeichern(auftrag())).toEqual({ ok: false, code: 'nicht_angemeldet' })
    h.zugangFehler = true
    expect(await mietanpassungSpeichern(auftrag())).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('returns field errors for invalid input and saves nothing (AC-18)', async () => {
    expect(await mietanpassungSpeichern(auftrag({ werte: werte({ gueltigAb: '', grund: '' }) }))).toEqual({
      ok: false,
      code: 'ungueltig',
      feldFehler: { gueltigAb: MELDUNG.gueltigAbFehlt, grund: MELDUNG.grundFehlt },
    })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('rejects a malformed request (ids, version)', async () => {
    expect(await mietanpassungSpeichern(auftrag({ vertragId: '../x' }))).toEqual({ ok: false, code: 'ungueltig' })
    expect(await mietanpassungSpeichern(auftrag({ id: 'x' }))).toEqual({ ok: false, code: 'ungueltig' })
    expect(await mietanpassungSpeichern(auftrag({ version: -1 }))).toEqual({ ok: false, code: 'ungueltig' })
    expect(await mietanpassungSpeichern('Unsinn')).toEqual({ ok: false, code: 'ungueltig' })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('passes every database answer on, with period and date from the database (AC-19, AC-20, AC-30, EC-4, EC-5)', async () => {
    for (const antwort of [
      { ok: false, code: 'ausserhalb_zeitraum', beginn: '2024-01-01', ende: null },
      { ok: false, code: 'ausserhalb_zeitraum', beginn: '2024-01-01', ende: '2025-06-30' },
      { ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: '2026-01-01' },
      { ok: false, code: 'datum_belegt' },
      { ok: false, code: 'keine_aenderung' },
      { ok: false, code: 'konflikt' },
      { ok: false, code: 'nicht_gefunden' },
    ]) {
      h.speichern.mockResolvedValueOnce(antwort)
      expect(await mietanpassungSpeichern(auftrag())).toEqual(antwort)
    }
    expect(h.revalidatePath).not.toHaveBeenCalled()
    expect(protokoll).not.toHaveBeenCalled()
  })

  it('answers "service unavailable" on a database error and logs code, area and id only (EC-6, AC-34)', async () => {
    h.speichern.mockRejectedValue(new DatenFehler('mietanpassungSpeichern failed', { code: '08006', message: 'Geheimer Grund 812,34' }))
    expect(await mietanpassungSpeichern(auftrag())).toEqual({ ok: false, code: 'dienst_nicht_erreichbar' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietanpassung', id: ID, code: '08006' })
    const text = JSON.stringify(protokoll.mock.calls)
    for (const wert of ['Geheimer', '812', '2025-03-01', '123,4', '1234']) expect(text).not.toContain(wert)
  })

  it('logs a rejected save with code only', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'ungueltig' })
    expect(await mietanpassungSpeichern(auftrag())).toEqual({ ok: false, code: 'ungueltig' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietanpassung', id: ID, code: 'ungueltig' })
  })
})

describe('mietanpassungLoeschen (AC-23)', () => {
  it('deletes the adjustment and refreshes the lists', async () => {
    expect(await mietanpassungLoeschen(ID)).toEqual({ ok: true })
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(h.revalidatePath).toHaveBeenCalledWith('/mietvertraege', 'layout')
  })

  it('passes "bestandteil_spaeter_geaendert" on and refreshes nothing (EC-4)', async () => {
    h.loeschen.mockResolvedValue({ ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: '2026-01-01' })
    expect(await mietanpassungLoeschen(ID)).toEqual({ ok: false, code: 'bestandteil_spaeter_geaendert', gueltigAb: '2026-01-01' })
    expect(h.revalidatePath).not.toHaveBeenCalled()
  })

  it('rejects without access and deletes nothing', async () => {
    h.zugang = { stufe: 'abgemeldet' }
    expect(await mietanpassungLoeschen(ID)).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('treats a malformed id as already gone', async () => {
    expect(await mietanpassungLoeschen('../etwas')).toEqual({ ok: true })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('answers "service unavailable" on a database error with a code-only log', async () => {
    h.loeschen.mockRejectedValue(new DatenFehler('mietanpassungLoeschen failed', { code: '08006', message: 'Vertraulich' }))
    expect(await mietanpassungLoeschen(ID)).toEqual({ ok: false, code: 'dienst_nicht_erreichbar' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietanpassung', id: ID, code: '08006' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toContain('Vertraulich')
  })
})
