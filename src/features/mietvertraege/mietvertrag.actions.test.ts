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
vi.mock('./mietvertrag.data', async (original) => {
  const echt = await original<typeof import('./mietvertrag.data')>()
  return { ...echt, mietvertragSpeichern: h.speichern, mietvertragLoeschen: h.loeschen }
})

import { DatenFehler } from './mietvertrag.data'
import { mietvertragLoeschen, mietvertragSpeichern } from './mietvertrag.actions'
import { MELDUNG, leeresFormular, type MietvertragFormular } from './mietvertrag.schema'

const ID = '11111111-1111-4111-8111-111111111111'
const W = '22222222-2222-4222-8222-222222222222'
const M = '33333333-3333-4333-8333-333333333333'

function werte(teil: Partial<MietvertragFormular> = {}): MietvertragFormular {
  const leer = leeresFormular(W)
  return {
    ...leer,
    mieterIds: [M],
    mietbeginn: '2024-01-01',
    kaltmiete: { ...leer.kaltmiete, betrag: '812,34' },
    kautionskonto: 'Geheimbank 4711',
    notiz: 'Vertraulich',
    ...teil,
  }
}

function auftrag(teil: Record<string, unknown> = {}) {
  return { neu: false, id: ID, version: 1, werte: werte(), ...teil }
}

let protokoll: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  h.zugang = { stufe: 'voll' }
  h.zugangFehler = false
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 2 })
  h.loeschen.mockReset().mockResolvedValue(undefined)
  h.revalidatePath.mockReset()
  protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  protokoll.mockRestore()
})

describe('mietvertragSpeichern', () => {
  it('saves the checked input and refreshes leases, apartments and tenants (AC-7, AC-17)', async () => {
    expect(await mietvertragSpeichern(auftrag())).toEqual({ ok: true, version: 2 })
    const aufruf = h.speichern.mock.calls[0][0]
    expect(aufruf).toMatchObject({ neu: false, id: ID, version: 1 })
    expect(aufruf.eingabe).toMatchObject({ wohnungId: W, mieterIds: [M], mietbeginn: '2024-01-01', kautionskonto: 'Geheimbank 4711' })
    expect(aufruf.eingabe.bestandteile[0]).toMatchObject({ art: 'kaltmiete', monatCent: 81234 })
    expect(h.revalidatePath.mock.calls.map((c) => c[0]).sort()).toEqual(['/mieter', '/mietvertraege', '/wohnungen'])
  })

  it('rejects without access, fail closed, and saves nothing', async () => {
    h.zugang = { stufe: 'zweite_stufe' }
    expect(await mietvertragSpeichern(auftrag())).toEqual({ ok: false, code: 'nicht_angemeldet' })
    h.zugangFehler = true
    expect(await mietvertragSpeichern(auftrag())).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('returns field errors for invalid input and saves nothing (AC-8)', async () => {
    const ergebnis = await mietvertragSpeichern(auftrag({ werte: werte({ mieterIds: [], mietbeginn: '' }) }))
    expect(ergebnis).toEqual({
      ok: false,
      code: 'eingabe',
      feldFehler: { mieterIds: MELDUNG.mieterFehlt, mietbeginn: MELDUNG.mietbeginnFehlt },
    })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('rejects a malformed request (version, id)', async () => {
    expect(await mietvertragSpeichern(auftrag({ version: 2_147_483_648 }))).toEqual({ ok: false, code: 'ungueltig' })
    expect(await mietvertragSpeichern(auftrag({ id: '../x' }))).toEqual({ ok: false, code: 'ungueltig' })
    expect(await mietvertragSpeichern('Unsinn')).toEqual({ ok: false, code: 'ungueltig' })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('passes the database answers on (AC-24, AC-33, EC-1, EC-5)', async () => {
    for (const antwort of [
      { ok: false, code: 'ueberschneidung', mieter: 'Müller, Thomas', beginn: '2024-01-01' },
      { ok: false, code: 'mieter_fehlt', mieterIds: [M] },
      { ok: false, code: 'wohnung_fehlt' },
      { ok: false, code: 'konflikt' },
      { ok: false, code: 'nicht_gefunden' },
    ]) {
      h.speichern.mockResolvedValueOnce(antwort)
      expect(await mietvertragSpeichern(auftrag())).toEqual(antwort)
    }
    expect(h.revalidatePath).not.toHaveBeenCalled()
    expect(protokoll).not.toHaveBeenCalled()
  })

  it('passes the rent adjustment answers on with their details (PROJ-7 AC-25, AC-26)', async () => {
    const K = '44444444-4444-4444-8444-444444444444'
    for (const antwort of [
      { ok: false, code: 'anpassung_ausserhalb', gueltigAb: '2026-01-01' },
      { ok: false, code: 'bestandteil_in_anpassung', bestandteilId: K, gueltigAb: '2025-01-01' },
      { ok: false, code: 'bestandteil_in_anpassung', bestandteilId: null, gueltigAb: null },
    ]) {
      h.speichern.mockResolvedValueOnce(antwort)
      expect(await mietvertragSpeichern(auftrag())).toEqual(antwort)
    }
    expect(h.revalidatePath).not.toHaveBeenCalled()
    expect(protokoll).not.toHaveBeenCalled()
  })

  it('answers "service unavailable" on a database error and logs code, area and id only (EC-3, AC-41)', async () => {
    h.speichern.mockRejectedValue(new DatenFehler('mietvertragSpeichern failed', { code: '08006', message: 'Geheimbank 4711 Vertraulich' }))
    expect(await mietvertragSpeichern(auftrag())).toEqual({ ok: false, code: 'dienst_nicht_erreichbar' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietvertraege', id: ID, code: '08006' })
    const text = JSON.stringify(protokoll.mock.calls)
    for (const wert of ['Geheimbank', 'Vertraulich', '812', '2024-01-01']) expect(text).not.toContain(wert)
  })

  it('logs a rejected save with code only and never a non-ID as id', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'ungueltig' })
    expect(await mietvertragSpeichern(auftrag())).toEqual({ ok: false, code: 'ungueltig' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietvertraege', id: ID, code: 'ungueltig' })
  })
})

describe('mietvertragLoeschen (AC-26)', () => {
  it('deletes the lease and refreshes the lists', async () => {
    expect(await mietvertragLoeschen(ID)).toEqual({ ok: true })
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(h.revalidatePath).toHaveBeenCalledWith('/mietvertraege')
  })

  it('rejects without access and deletes nothing', async () => {
    h.zugang = { stufe: 'abgemeldet' }
    expect(await mietvertragLoeschen(ID)).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('treats a malformed id as already gone', async () => {
    expect(await mietvertragLoeschen('../etwas')).toEqual({ ok: true })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('answers "service unavailable" on a database error with a code-only log', async () => {
    h.loeschen.mockRejectedValue(new DatenFehler('mietvertragLoeschen failed', { code: '08006', message: 'Vertraulich' }))
    expect(await mietvertragLoeschen(ID)).toEqual({ ok: false, code: 'dienst_nicht_erreichbar' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mietvertraege', id: ID, code: '08006' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toContain('Vertraulich')
  })
})
