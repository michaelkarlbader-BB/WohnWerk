// @vitest-environment node
// Unit tests (written by /qa PROJ-5) for the mapping between the app and the `tenants` table in
// mieter.data.ts. The integration test covers the same module against the Dev database, but it is
// skipped without the QA variables - these run everywhere and need no database.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ rpc: h.rpc, from: h.from }) }))

import {
  DatenFehler,
  istUuid,
  mieterLesen,
  mieterLoeschen,
  mieterSpeichern,
  speicherAntwort,
  speicherArgumente,
  zeileZuMieter,
} from './mieter.data'
import type { MieterEingabe } from './mieter.rules'

const ID = '6f1c2f9e-3a7b-4c1d-9e8f-0a1b2c3d4e5f'

const VOLL: MieterEingabe = {
  anrede: 'frau',
  vorname: 'Ayşe',
  nachname: 'Groß-Özdemir',
  telefon: '+49 89 1',
  email: 'a@b.de',
  strasse: 'Hauptstr. 1',
  plz: '80331',
  ort: 'München',
  notiz: 'Schlüssel bei Nachbarin',
}

const LEER: MieterEingabe = {
  anrede: null,
  vorname: null,
  nachname: 'Müller',
  telefon: null,
  email: null,
  strasse: null,
  plz: null,
  ort: null,
  notiz: null,
}

beforeEach(() => {
  h.rpc.mockReset()
  h.from.mockReset()
})

describe('speicherAntwort – answer of save_tenant → result', () => {
  it('maps "ok" with the new version', () => {
    expect(speicherAntwort({ ergebnis: 'ok', version: 3 })).toEqual({ ok: true, version: 3 })
  })

  it('maps the same-name answer with the found display name (AC-8)', () => {
    expect(speicherAntwort({ ergebnis: 'name_vorhanden', name: 'Müller, Thomas' })).toEqual({
      ok: false,
      code: 'name_vorhanden',
      name: 'Müller, Thomas',
    })
  })

  it('maps conflict, not found and invalid (AC-18, EC-1)', () => {
    expect(speicherAntwort({ ergebnis: 'konflikt' })).toEqual({ ok: false, code: 'konflikt' })
    expect(speicherAntwort({ ergebnis: 'nicht_gefunden' })).toEqual({ ok: false, code: 'nicht_gefunden' })
    expect(speicherAntwort({ ergebnis: 'ungueltig' })).toEqual({ ok: false, code: 'ungueltig' })
  })

  it('treats anything else as a data error, never as success', () => {
    for (const daten of [
      null,
      undefined,
      'ok',
      {},
      { ergebnis: 'ok' },
      { ergebnis: 'ok', version: '3' },
      { ergebnis: 'name_vorhanden' },
      { ergebnis: 'gelöscht' },
    ]) {
      expect(() => speicherAntwort(daten), JSON.stringify(daten)).toThrow(DatenFehler)
    }
  })
})

describe('speicherArgumente – every field is always written (AC-23)', () => {
  it('sends all fields of a filled tenant under the column names', () => {
    expect(speicherArgumente(false, ID, 4, true, VOLL)).toEqual({
      p_neu: false,
      p_id: ID,
      p_version: 4,
      p_dublette_ok: true,
      p_daten: {
        salutation: 'frau',
        first_name: 'Ayşe',
        last_name: 'Groß-Özdemir',
        phone: '+49 89 1',
        email: 'a@b.de',
        street: 'Hauptstr. 1',
        postal_code: '80331',
        city: 'München',
        note: 'Schlüssel bei Nachbarin',
      },
    })
  })

  it('sends cleared fields as null instead of leaving them out', () => {
    const { p_daten } = speicherArgumente(true, ID, 0, false, LEER)
    expect(Object.keys(p_daten).sort()).toEqual(
      ['city', 'email', 'first_name', 'last_name', 'note', 'phone', 'postal_code', 'salutation', 'street'].sort(),
    )
    expect(p_daten).toEqual({
      salutation: null,
      first_name: null,
      last_name: 'Müller',
      phone: null,
      email: null,
      street: null,
      postal_code: null,
      city: null,
      note: null,
    })
  })
})

describe('zeileZuMieter – table row → tenant', () => {
  const zeile = {
    id: ID,
    version: 2,
    salutation: 'herr',
    first_name: 'Thomas',
    last_name: 'Müller',
    phone: '089 1',
    email: 't@m.de',
    street: 'S 1',
    postal_code: 'SW1A 1AA',
    city: 'London',
    note: 'n',
  }

  it('maps every column to its field', () => {
    expect(zeileZuMieter(zeile)).toEqual({
      id: ID,
      version: 2,
      anrede: 'herr',
      vorname: 'Thomas',
      nachname: 'Müller',
      telefon: '089 1',
      email: 't@m.de',
      strasse: 'S 1',
      plz: 'SW1A 1AA',
      ort: 'London',
      notiz: 'n',
    })
  })

  it('shows an unknown or empty salutation as "keine Angabe"', () => {
    expect(zeileZuMieter({ ...zeile, salutation: 'divers' }).anrede).toBeNull()
    expect(zeileZuMieter({ ...zeile, salutation: null }).anrede).toBeNull()
    expect(zeileZuMieter({ ...zeile, salutation: 'frau' }).anrede).toBe('frau')
  })
})

describe('istUuid (AC-20)', () => {
  it('accepts a UUID in either case', () => {
    expect(istUuid(ID)).toBe(true)
    expect(istUuid(ID.toUpperCase())).toBe(true)
  })

  it('rejects anything else', () => {
    for (const wert of ['', 'neu', 'Müller', `${ID}x`, ` ${ID}`, ID.slice(0, -1), `${ID}\n`, "' or 1=1 --"]) {
      expect(istUuid(wert), JSON.stringify(wert)).toBe(false)
    }
  })
})

describe('public functions – no database call for an invalid ID, errors without values (AC-20, AC-26)', () => {
  it('reads nothing for an invalid ID', async () => {
    expect(await mieterLesen('Müller')).toBeNull()
    expect(h.from).not.toHaveBeenCalled()
  })

  it('deletes nothing for an invalid ID', async () => {
    await mieterLoeschen('../alle')
    expect(h.from).not.toHaveBeenCalled()
  })

  it('turns a database error into a DatenFehler whose message holds no input value', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { code: '23514', message: 'violates check' } })
    const fehler = await mieterSpeichern({ neu: true, id: ID, version: 0, dubletteOk: false, eingabe: VOLL }).catch(
      (f: unknown) => f,
    )
    expect(fehler).toBeInstanceOf(DatenFehler)
    const text = (fehler as Error).message
    expect(text).toBe('mieterSpeichern failed')
    for (const wert of Object.values(VOLL)) if (wert) expect(text).not.toContain(wert)
  })

  it('turns a transport error (thrown) into a DatenFehler as well', async () => {
    h.rpc.mockRejectedValue(new TypeError('fetch failed'))
    await expect(
      mieterSpeichern({ neu: false, id: ID, version: 1, dubletteOk: false, eingabe: LEER }),
    ).rejects.toBeInstanceOf(DatenFehler)
  })
})
