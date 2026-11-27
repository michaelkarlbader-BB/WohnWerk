import { describe, expect, it } from 'vitest'
import { MELDUNG, VERSION_MAX, alsFormular, auftragSchema, leeresFormular, mieterSchema, type MieterFormular } from './mieter.schema'

function formular(teil: Partial<MieterFormular> = {}): MieterFormular {
  return { ...leeresFormular(), nachname: 'Müller', ...teil }
}

function fehler(teil: Partial<MieterFormular>): Record<string, string> {
  const ergebnis = mieterSchema.safeParse(formular(teil))
  if (ergebnis.success) return {}
  const felder: Record<string, string> = {}
  for (const issue of ergebnis.error.issues) felder[issue.path.join('.')] ??= issue.message
  return felder
}

describe('mieterSchema – required last name (AC-6, AC-7)', () => {
  it('accepts a tenant with only the last name', () => {
    const ergebnis = mieterSchema.parse(formular())
    expect(ergebnis).toEqual({
      anrede: null,
      vorname: null,
      nachname: 'Müller',
      telefon: null,
      email: null,
      strasse: null,
      plz: null,
      ort: null,
      notiz: null,
    })
  })

  it('rejects a missing or blank last name', () => {
    expect(fehler({ nachname: '' })).toEqual({ nachname: MELDUNG.nachnameFehlt })
    expect(fehler({ nachname: '   ' })).toEqual({ nachname: MELDUNG.nachnameFehlt })
  })
})

describe('mieterSchema – names (AC-13, EC-6)', () => {
  it('trims names and accepts 50 characters', () => {
    const ergebnis = mieterSchema.parse(formular({ vorname: '  Thomas ', nachname: ` ${'x'.repeat(50)} ` }))
    expect(ergebnis.vorname).toBe('Thomas')
    expect(ergebnis.nachname).toBe('x'.repeat(50))
  })

  it('rejects names longer than 50 characters', () => {
    expect(fehler({ vorname: 'x'.repeat(51) })).toEqual({ vorname: MELDUNG.vornameZuLang })
    expect(fehler({ nachname: 'x'.repeat(51) })).toEqual({ nachname: MELDUNG.nachnameZuLang })
  })

  it('keeps umlauts, ß, accents, hyphens and apostrophes unchanged', () => {
    const ergebnis = mieterSchema.parse(formular({ vorname: "D'Angelo", nachname: 'Groß-Özdemir' }))
    expect(ergebnis).toMatchObject({ vorname: "D'Angelo", nachname: 'Groß-Özdemir' })
    expect(mieterSchema.parse(formular({ nachname: 'Müller-Lüdenscheidt é' })).nachname).toBe('Müller-Lüdenscheidt é')
  })
})

describe('mieterSchema – salutation (AC-10)', () => {
  it('accepts Frau, Herr and no answer', () => {
    expect(mieterSchema.parse(formular({ anrede: 'frau' })).anrede).toBe('frau')
    expect(mieterSchema.parse(formular({ anrede: 'herr' })).anrede).toBe('herr')
    expect(mieterSchema.parse(formular({ anrede: '' })).anrede).toBeNull()
  })

  it('rejects any other value with a German message', () => {
    expect(fehler({ anrede: 'divers' as MieterFormular['anrede'] })).toEqual({ anrede: MELDUNG.anrede })
  })
})

describe('mieterSchema – contact (AC-14)', () => {
  it('accepts a phone number with the allowed signs and 30 characters', () => {
    expect(mieterSchema.parse(formular({ telefon: ' +49 (0)89 / 123-45 ' })).telefon).toBe('+49 (0)89 / 123-45')
    expect(fehler({ telefon: '1'.repeat(30) })).toEqual({})
  })

  it('rejects a phone number that is too long, has other signs or no digit', () => {
    expect(fehler({ telefon: '1'.repeat(31) })).toEqual({ telefon: MELDUNG.telefonZuLang })
    expect(fehler({ telefon: '089 12a' })).toEqual({ telefon: MELDUNG.telefonZeichen })
    expect(fehler({ telefon: '+ / -' })).toEqual({ telefon: MELDUNG.telefonOhneZiffer })
  })

  it('accepts a valid e-mail address and rejects an invalid one', () => {
    expect(mieterSchema.parse(formular({ email: ' t.mueller@example.de ' })).email).toBe('t.mueller@example.de')
    expect(fehler({ email: 'x@y' })).toEqual({ email: MELDUNG.email })
    expect(fehler({ email: 'kein-at.de' })).toEqual({ email: MELDUNG.email })
    expect(fehler({ email: `${'a'.repeat(250)}@x.de` })).toEqual({ email: MELDUNG.email })
  })
})

describe('mieterSchema – further address (AC-15)', () => {
  it('accepts a complete or an empty address', () => {
    expect(mieterSchema.parse(formular({ strasse: 'Hauptstr. 1', plz: '80331', ort: 'München' }))).toMatchObject({
      strasse: 'Hauptstr. 1',
      plz: '80331',
      ort: 'München',
    })
    expect(mieterSchema.parse(formular())).toMatchObject({ strasse: null, plz: null, ort: null })
  })

  it('names every missing part of an incomplete address', () => {
    expect(fehler({ strasse: 'Hauptstr. 1' })).toEqual({ plz: MELDUNG.plzFehlt, ort: MELDUNG.ortFehlt })
    expect(fehler({ plz: '80331', ort: 'München' })).toEqual({ strasse: MELDUNG.strasseFehlt })
  })

  it('accepts foreign postal codes up to 10 characters', () => {
    expect(fehler({ strasse: 'Baker St 1', plz: 'SW1A 1AA', ort: 'London' })).toEqual({})
    expect(fehler({ strasse: 'Rue 1', plz: '1010', ort: 'Wien' })).toEqual({})
    expect(fehler({ strasse: 'Ul. 1', plz: '00-950', ort: 'Warszawa' })).toEqual({})
  })

  it('rejects a postal code with other signs or more than 10 characters', () => {
    expect(fehler({ strasse: 'S 1', plz: '12345678901', ort: 'X' })).toEqual({ plz: MELDUNG.plzFormat })
    expect(fehler({ strasse: 'S 1', plz: '80331!', ort: 'X' })).toEqual({ plz: MELDUNG.plzFormat })
  })

  it('rejects a street over 100 and a city over 60 characters', () => {
    expect(fehler({ strasse: 'x'.repeat(101), plz: '1', ort: 'X' })).toEqual({ strasse: MELDUNG.strasseZuLang })
    expect(fehler({ strasse: 'S', plz: '1', ort: 'x'.repeat(61) })).toEqual({ ort: MELDUNG.ortZuLang })
  })
})

describe('mieterSchema – note and empty fields (AC-16, AC-23)', () => {
  it('accepts a note of 1.000 characters and rejects a longer one', () => {
    expect(fehler({ notiz: 'x'.repeat(1000) })).toEqual({})
    expect(fehler({ notiz: 'x'.repeat(1001) })).toEqual({ notiz: MELDUNG.notizZuLang })
  })

  it('turns cleared optional fields into "no value"', () => {
    const ergebnis = mieterSchema.parse(formular({ vorname: ' ', telefon: '', email: '  ', notiz: '\n' }))
    expect(ergebnis).toMatchObject({ vorname: null, telefon: null, email: null, notiz: null })
  })
})

describe('auftragSchema (version range, lesson from PROJ-3 BUG-13)', () => {
  const auftrag = { neu: false, id: '6f1c2f9e-3a7b-4c1d-9e8f-0a1b2c3d4e5f', version: 1, dubletteOk: false, werte: {} }

  it('accepts versions from 0 up to the largest database integer', () => {
    expect(auftragSchema.safeParse({ ...auftrag, version: 0 }).success).toBe(true)
    expect(auftragSchema.safeParse({ ...auftrag, version: VERSION_MAX }).success).toBe(true)
  })

  it('rejects versions out of range, fractions, a missing flag and a foreign ID', () => {
    expect(auftragSchema.safeParse({ ...auftrag, version: VERSION_MAX + 1 }).success).toBe(false)
    expect(auftragSchema.safeParse({ ...auftrag, version: -1 }).success).toBe(false)
    expect(auftragSchema.safeParse({ ...auftrag, version: 1.5 }).success).toBe(false)
    expect(auftragSchema.safeParse({ ...auftrag, dubletteOk: undefined }).success).toBe(false)
    expect(auftragSchema.safeParse({ ...auftrag, id: 'Müller' }).success).toBe(false)
  })
})

describe('form conversion', () => {
  it('gives the stored tenant back as form values and back again', () => {
    const eingabe = mieterSchema.parse(
      formular({ anrede: 'herr', vorname: 'Thomas', telefon: '089 1', email: 'a@b.de', strasse: 'S 1', plz: '1', ort: 'O', notiz: 'n' }),
    )
    expect(mieterSchema.parse(alsFormular(eingabe))).toEqual(eingabe)
  })
})
