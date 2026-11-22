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
vi.mock('./wohnung.data', async (original) => {
  const echt = await original<typeof import('./wohnung.data')>()
  return { ...echt, wohnungSpeichern: h.speichern, wohnungLoeschen: h.loeschen }
})

import { DatenFehler } from './wohnung.data'
import { fehlerCode, wohnungLoeschen, wohnungSpeichern } from './wohnung.actions'
import { MELDUNG, leeresFormular, type WohnungFormular } from './wohnung.schema'

const ID = '11111111-1111-4111-8111-111111111111'

function werte(teil: Partial<WohnungFormular> = {}): WohnungFormular {
  return {
    ...leeresFormular(),
    bezeichnung: 'WE 03',
    strasse: 'Geheimweg 7',
    plz: '12345',
    ort: 'Musterstadt',
    ansprechpartner: 'Frau Vertraulich',
    telefon: '0711 999888',
    kaufpreis: '189.500',
    ...teil,
  }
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

afterEach(() => protokoll.mockRestore())

describe('wohnungSpeichern', () => {
  it('saves the checked input and refreshes the list (AC-7, AC-16, AC-19)', async () => {
    const ergebnis = await wohnungSpeichern({ neu: false, id: ID, version: 1, werte: werte() })
    expect(ergebnis).toEqual({ ok: true, version: 2 })
    const auftrag = h.speichern.mock.calls[0][0]
    expect(auftrag).toMatchObject({ neu: false, id: ID, version: 1 })
    expect(auftrag.eingabe.kaufpreisCent).toBe(18950000)
    expect(auftrag.eingabe.bezeichnung).toBe('WE 03')
    expect(h.revalidatePath).toHaveBeenCalledWith('/wohnungen')
  })

  it.each([
    ['signed out', { stufe: 'abgemeldet' }],
    ['second factor still open', { stufe: 'zweiter-faktor-offen' }],
    ['inactive', { stufe: 'inaktiv' }],
  ])('rejects a session that is %s and writes nothing (AC-32)', async (_, zugang) => {
    h.zugang = zugang
    expect(await wohnungSpeichern({ neu: true, id: ID, version: 0, werte: werte() })).toEqual({
      ok: false,
      code: 'nicht_angemeldet',
    })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('fails closed when the access check itself fails', async () => {
    h.zugangFehler = true
    expect((await wohnungSpeichern({ neu: true, id: ID, version: 0, werte: werte() })).ok).toBe(false)
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('returns field errors for invalid input and writes nothing (AC-8, AC-19 – AC-23)', async () => {
    const ergebnis = await wohnungSpeichern({
      neu: true,
      id: ID,
      version: 0,
      werte: werte({ bezeichnung: '', kaufpreis: '-1', wohnflaeche: '0', email: 'x' }),
    })
    expect(ergebnis).toEqual({
      ok: false,
      code: 'eingabe',
      feldFehler: {
        bezeichnung: MELDUNG.bezeichnungFehlt,
        kaufpreis: MELDUNG.negativ,
        wohnflaeche: MELDUNG.wohnflaeche,
        email: MELDUNG.email,
      },
    })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('rejects malformed requests (no uuid, no form, negative version)', async () => {
    for (const auftrag of [
      null,
      'x',
      { neu: true, id: 'nicht-uuid', version: 0, werte: werte() },
      { neu: true, id: ID, version: -1, werte: werte() },
      { neu: 'ja', id: ID, version: 0, werte: werte() },
      { neu: true, id: ID, version: 0 },
      { neu: true, id: ID, version: 0, werte: { bezeichnung: 5 } },
    ]) {
      expect((await wohnungSpeichern(auftrag)).ok).toBe(false)
    }
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('turns "name taken" into the field error of AC-9', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'bezeichnung_vergeben' })
    expect(await wohnungSpeichern({ neu: true, id: ID, version: 0, werte: werte() })).toEqual({
      ok: false,
      code: 'bezeichnung_vergeben',
      feldFehler: { bezeichnung: 'Diese Bezeichnung gibt es schon.' },
    })
  })

  it.each(['konflikt', 'nicht_gefunden', 'eintrag_doppelt', 'anteile_ungleich_100'] as const)(
    'passes the code %s on without refreshing',
    async (code) => {
      h.speichern.mockResolvedValue({ ok: false, code })
      expect(await wohnungSpeichern({ neu: false, id: ID, version: 1, werte: werte() })).toEqual({ ok: false, code })
      expect(h.revalidatePath).not.toHaveBeenCalled()
    }
  )

  it('answers "service unavailable" on a database error and logs only area, id and code (AC-36, EC-3)', async () => {
    h.speichern.mockRejectedValue(
      new DatenFehler('wohnungSpeichern failed', {
        code: '23514',
        message: 'Failing row contains (Geheimweg 7, Frau Vertraulich, 0711 999888, 18950000)',
        details: 'Geheimweg 7',
      })
    )
    expect(await wohnungSpeichern({ neu: false, id: ID, version: 1, werte: werte() })).toEqual({
      ok: false,
      code: 'dienst_nicht_erreichbar',
    })
    expect(protokoll).toHaveBeenCalledTimes(1)
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'wohnungen', id: ID, code: '23514' })
    const alles = JSON.stringify(protokoll.mock.calls)
    for (const wert of ['Geheimweg', 'Vertraulich', '999888', '18950000', '189.500']) {
      expect(alles).not.toContain(wert)
    }
  })
})

describe('fehlerCode', () => {
  it('keeps database codes and error names, never messages', async () => {
    expect(await fehlerCode(new DatenFehler('x', { code: 'PGRST116' }))).toBe('PGRST116')
    expect(await fehlerCode(new DatenFehler('x', { code: 'Geheimweg 7' }))).toBe('DatenFehler')
    expect(await fehlerCode(new TypeError('Geheimweg 7'))).toBe('TypeError')
    expect(await fehlerCode('Geheimweg 7')).toBe('unbekannt')
  })
})

describe('wohnungLoeschen', () => {
  it('deletes the apartment and refreshes the list (AC-29)', async () => {
    expect(await wohnungLoeschen(ID)).toEqual({ ok: true })
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(h.revalidatePath).toHaveBeenCalledWith('/wohnungen')
  })

  it('rejects without access and deletes nothing', async () => {
    h.zugang = { stufe: 'abgemeldet' }
    expect(await wohnungLoeschen(ID)).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('treats a malformed id as already gone', async () => {
    expect(await wohnungLoeschen('../etwas')).toEqual({ ok: true })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('answers "service unavailable" on a database error with a code-only log', async () => {
    h.loeschen.mockRejectedValue(new DatenFehler('wohnungLoeschen failed', { code: '23503', message: 'WE 03' }))
    expect(await wohnungLoeschen(ID)).toEqual({ ok: false, code: 'dienst_nicht_erreichbar' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'wohnungen', id: ID, code: '23503' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toContain('WE 03')
  })
})
