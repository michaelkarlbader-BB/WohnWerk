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
vi.mock('./mieter.data', async (original) => {
  const echt = await original<typeof import('./mieter.data')>()
  return { ...echt, mieterSpeichern: h.speichern, mieterLoeschen: h.loeschen }
})

import { DatenFehler } from './mieter.data'
import { mieterLoeschen, mieterSpeichern } from './mieter.actions'
import { MELDUNG, leeresFormular, type MieterFormular } from './mieter.schema'

const ID = '11111111-1111-4111-8111-111111111111'

function werte(teil: Partial<MieterFormular> = {}): MieterFormular {
  return {
    ...leeresFormular(),
    vorname: 'Thomas',
    nachname: 'Vertraulich',
    telefon: '0711 999888',
    email: 'geheim@example.de',
    strasse: 'Geheimweg 7',
    plz: '12345',
    ort: 'Musterstadt',
    notiz: 'Schlüssel unter der Matte',
    ...teil,
  }
}

function auftrag(teil: Record<string, unknown> = {}) {
  return { neu: false, id: ID, version: 1, dubletteOk: false, werte: werte(), ...teil }
}

let protokoll: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  h.zugang = { stufe: 'voll' }
  h.zugangFehler = false
  h.speichern.mockReset().mockResolvedValue({ ok: true, version: 2 })
  h.loeschen.mockReset().mockResolvedValue('geloescht')
  h.revalidatePath.mockReset()
  protokoll = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => protokoll.mockRestore())

describe('mieterSpeichern', () => {
  it('saves the checked input and refreshes the list (AC-6, AC-11)', async () => {
    expect(await mieterSpeichern(auftrag({ werte: werte({ vorname: '  Thomas ' }) }))).toEqual({ ok: true, version: 2 })
    const gesendet = h.speichern.mock.calls[0][0]
    expect(gesendet).toMatchObject({ neu: false, id: ID, version: 1, dubletteOk: false })
    expect(gesendet.eingabe).toMatchObject({ vorname: 'Thomas', nachname: 'Vertraulich', anrede: null })
    expect(h.revalidatePath).toHaveBeenCalledWith('/mieter')
  })

  it('passes the confirmation of the same-name question on (AC-8)', async () => {
    await mieterSpeichern(auftrag({ neu: true, version: 0, dubletteOk: true }))
    expect(h.speichern.mock.calls[0][0]).toMatchObject({ neu: true, version: 0, dubletteOk: true })
  })

  it('answers the same-name question with the name found and refreshes nothing (AC-8)', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'name_vorhanden', name: 'Müller, Thomas' })
    expect(await mieterSpeichern(auftrag())).toEqual({ ok: false, code: 'name_vorhanden', name: 'Müller, Thomas' })
    expect(h.revalidatePath).not.toHaveBeenCalled()
  })

  it.each([
    ['signed out', { stufe: 'abgemeldet' }],
    ['second factor still open', { stufe: 'zweiter-faktor-offen' }],
    ['inactive', { stufe: 'inaktiv' }],
  ])('rejects a session that is %s and writes nothing (AC-20)', async (_, zugang) => {
    h.zugang = zugang
    expect(await mieterSpeichern(auftrag())).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('fails closed when the access check itself fails', async () => {
    h.zugangFehler = true
    expect(await mieterSpeichern(auftrag())).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('returns field errors for invalid input and writes nothing (AC-7, AC-13 – AC-16)', async () => {
    const ergebnis = await mieterSpeichern(auftrag({ werte: werte({ nachname: ' ', email: 'x', ort: '', telefon: '0711 a' }) }))
    expect(ergebnis).toEqual({
      ok: false,
      code: 'eingabe',
      feldFehler: { nachname: MELDUNG.nachnameFehlt, email: MELDUNG.email, ort: MELDUNG.ortFehlt, telefon: MELDUNG.telefonZeichen },
    })
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it('rejects malformed requests (no uuid, version out of range, missing flag, no form)', async () => {
    for (const falsch of [
      null,
      'x',
      auftrag({ id: 'nicht-uuid' }),
      auftrag({ version: -1 }),
      auftrag({ version: 2_147_483_648 }),
      auftrag({ dubletteOk: 'ja' }),
      auftrag({ neu: 'ja' }),
      auftrag({ werte: undefined }),
      auftrag({ werte: { nachname: 5 } }),
    ]) {
      expect((await mieterSpeichern(falsch)).ok).toBe(false)
    }
    expect(h.speichern).not.toHaveBeenCalled()
  })

  it.each(['konflikt', 'nicht_gefunden'] as const)('passes the code %s on without refreshing (AC-18, EC-1)', async (code) => {
    h.speichern.mockResolvedValue({ ok: false, code })
    expect(await mieterSpeichern(auftrag())).toEqual({ ok: false, code })
    expect(h.revalidatePath).not.toHaveBeenCalled()
    expect(protokoll).not.toHaveBeenCalled()
  })

  it('logs an unexpected "invalid" answer with code only', async () => {
    h.speichern.mockResolvedValue({ ok: false, code: 'ungueltig' })
    expect(await mieterSpeichern(auftrag())).toEqual({ ok: false, code: 'ungueltig' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mieter', id: ID, code: 'ungueltig' })
  })

  it('answers "service unavailable" on a database error and logs only area, id and code (AC-26, EC-3)', async () => {
    h.speichern.mockRejectedValue(
      new DatenFehler('mieterSpeichern failed', {
        code: '23514',
        message: 'Failing row contains (Vertraulich, 0711 999888, geheim@example.de, Geheimweg 7)',
        details: 'Schlüssel unter der Matte',
      }),
    )
    expect(await mieterSpeichern(auftrag())).toEqual({ ok: false, code: 'dienst_nicht_erreichbar' })
    expect(protokoll).toHaveBeenCalledTimes(1)
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mieter', id: ID, code: '23514' })
    const alles = JSON.stringify(protokoll.mock.calls)
    for (const wert of ['Vertraulich', '999888', 'geheim@', 'Geheimweg', 'Matte', 'Thomas']) {
      expect(alles).not.toContain(wert)
    }
  })

  it('never logs a non-uuid id (it could be an input value)', async () => {
    h.speichern.mockRejectedValue(new Error('x'))
    await mieterSpeichern({ ...auftrag(), id: 'Vertraulich' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toContain('Vertraulich')
  })
})

describe('mieterLoeschen', () => {
  it('deletes the tenant and refreshes the list (AC-17)', async () => {
    expect(await mieterLoeschen(ID)).toEqual({ ok: true })
    expect(h.loeschen).toHaveBeenCalledWith(ID)
    expect(h.revalidatePath).toHaveBeenCalledWith('/mieter')
  })

  it('rejects without access and deletes nothing (AC-20)', async () => {
    h.zugang = { stufe: 'abgemeldet' }
    expect(await mieterLoeschen(ID)).toEqual({ ok: false, code: 'nicht_angemeldet' })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('refuses while leases depend on it, changes nothing and logs nothing (PROJ-6 AC-32)', async () => {
    h.loeschen.mockResolvedValue('hat_vertraege')
    expect(await mieterLoeschen(ID)).toEqual({ ok: false, code: 'hat_vertraege' })
    expect(h.revalidatePath).not.toHaveBeenCalled()
    expect(protokoll).not.toHaveBeenCalled()
  })

  it('treats a malformed id as already gone', async () => {
    expect(await mieterLoeschen('../etwas')).toEqual({ ok: true })
    expect(h.loeschen).not.toHaveBeenCalled()
  })

  it('answers "service unavailable" on a database error with a code-only log (AC-26)', async () => {
    h.loeschen.mockRejectedValue(new DatenFehler('mieterLoeschen failed', { code: '23503', message: 'Vertraulich' }))
    expect(await mieterLoeschen(ID)).toEqual({ ok: false, code: 'dienst_nicht_erreichbar' })
    expect(protokoll.mock.calls[0][1]).toEqual({ bereich: 'mieter', id: ID, code: '23503' })
    expect(JSON.stringify(protokoll.mock.calls)).not.toContain('Vertraulich')
  })
})
