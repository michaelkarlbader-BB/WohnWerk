// Input rules of PROJ-5 for the form AND the server (one source). The form holds strings; the
// schema checks them and turns them into a MieterEingabe (trimmed, empty = null). Every message
// is German and names the field's own problem (lesson from PROJ-3 BUG-9/10).
import { z } from 'zod'
import type { Anrede, MieterEingabe } from './mieter.rules'

// ---- Form values ---------------------------------------------------------------------------

export type MieterFormular = {
  anrede: Anrede | ''
  vorname: string
  nachname: string
  telefon: string
  email: string
  strasse: string
  plz: string
  ort: string
  notiz: string
}

// ---- Messages (German, shown under the field) ----------------------------------------------

export const MELDUNG = {
  anrede: 'Bitte wähle Frau, Herr oder keine Angabe.',
  nachnameFehlt: 'Bitte gib den Nachnamen ein.',
  vornameZuLang: 'Der Vorname darf höchstens 50 Zeichen haben.',
  nachnameZuLang: 'Der Nachname darf höchstens 50 Zeichen haben.',
  telefonZuLang: 'Die Telefonnummer darf höchstens 30 Zeichen haben.',
  telefonZeichen: 'Bitte nur Ziffern, Leerzeichen und + - / ( ) verwenden.',
  telefonOhneZiffer: 'Die Telefonnummer braucht mindestens eine Ziffer.',
  email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  strasseFehlt: 'Bitte gib Straße und Hausnummer ein – oder lass die weitere Anschrift ganz leer.',
  strasseZuLang: 'Straße und Hausnummer dürfen höchstens 100 Zeichen haben.',
  plzFehlt: 'Bitte gib die PLZ ein – oder lass die weitere Anschrift ganz leer.',
  plzFormat: 'Die PLZ hat höchstens 10 Zeichen: Buchstaben, Ziffern, Leerzeichen oder Bindestrich.',
  ortFehlt: 'Bitte gib den Ort ein – oder lass die weitere Anschrift ganz leer.',
  ortZuLang: 'Der Ort darf höchstens 60 Zeichen haben.',
  notizZuLang: 'Die Notiz darf höchstens 1.000 Zeichen haben.',
  nameVorhanden: (name: string) => `Es gibt bereits einen Mieter „${name}“. Trotzdem speichern?`,
} as const

// ---- Field rules ----------------------------------------------------------------------------

function text(max: number, zuLang: string, fehlt?: string) {
  return z.string().superRefine((wert, ctx) => {
    const t = wert.trim()
    if (fehlt && t === '') ctx.addIssue({ code: 'custom', message: fehlt })
    else if (t.length > max) ctx.addIssue({ code: 'custom', message: zuLang })
  })
}

const TELEFON_ZEICHEN = /^[0-9 +()/-]+$/
const PLZ = /^[A-Za-z0-9 -]{1,10}$/

const leerZuNull = (wert: string): string | null => (wert.trim() === '' ? null : wert.trim())

/** Schema of the whole form. Output: MieterEingabe. Field errors carry the field name. */
export const mieterSchema = z
  .object({
    anrede: z.enum(['frau', 'herr', ''], { error: MELDUNG.anrede }),
    vorname: text(50, MELDUNG.vornameZuLang),
    nachname: text(50, MELDUNG.nachnameZuLang, MELDUNG.nachnameFehlt),
    telefon: z.string().superRefine((wert, ctx) => {
      const t = wert.trim()
      if (t === '') return
      if (t.length > 30) ctx.addIssue({ code: 'custom', message: MELDUNG.telefonZuLang })
      else if (!TELEFON_ZEICHEN.test(t)) ctx.addIssue({ code: 'custom', message: MELDUNG.telefonZeichen })
      else if (!/\d/.test(t)) ctx.addIssue({ code: 'custom', message: MELDUNG.telefonOhneZiffer })
    }),
    email: z.string().superRefine((wert, ctx) => {
      const t = wert.trim()
      if (t !== '' && (t.length > 254 || !z.email().safeParse(t).success)) {
        ctx.addIssue({ code: 'custom', message: MELDUNG.email })
      }
    }),
    strasse: text(100, MELDUNG.strasseZuLang),
    plz: z.string().superRefine((wert, ctx) => {
      const t = wert.trim()
      if (t !== '' && !PLZ.test(t)) ctx.addIssue({ code: 'custom', message: MELDUNG.plzFormat })
    }),
    ort: text(60, MELDUNG.ortZuLang),
    notiz: text(1000, MELDUNG.notizZuLang),
  })
  .superRefine((f, ctx) => {
    // AC-15: the further address is complete or empty; an error under each missing field.
    const teile = [f.strasse, f.plz, f.ort].map((w) => w.trim() !== '')
    if (teile.some(Boolean) && !teile.every(Boolean)) {
      if (!teile[0]) ctx.addIssue({ code: 'custom', path: ['strasse'], message: MELDUNG.strasseFehlt })
      if (!teile[1]) ctx.addIssue({ code: 'custom', path: ['plz'], message: MELDUNG.plzFehlt })
      if (!teile[2]) ctx.addIssue({ code: 'custom', path: ['ort'], message: MELDUNG.ortFehlt })
    }
  })
  .transform(
    (f): MieterEingabe => ({
      anrede: f.anrede === '' ? null : f.anrede,
      vorname: leerZuNull(f.vorname),
      nachname: f.nachname.trim(),
      telefon: leerZuNull(f.telefon),
      email: leerZuNull(f.email),
      strasse: leerZuNull(f.strasse),
      plz: leerZuNull(f.plz),
      ort: leerZuNull(f.ort),
      notiz: leerZuNull(f.notiz),
    }),
  )

/** Largest value of the database's integer column (lesson from PROJ-3 BUG-13). */
export const VERSION_MAX = 2_147_483_647

/**
 * The save request around the form values: new or existing, the record ID chosen by the
 * browser, the version the user opened (0 for a new tenant) and whether the user confirmed the
 * "same name" question. The values are checked with `mieterSchema` separately.
 */
export const auftragSchema = z.object({
  neu: z.boolean(),
  id: z.uuid(),
  version: z.number().int().min(0).max(VERSION_MAX),
  dubletteOk: z.boolean(),
  werte: z.record(z.string(), z.unknown()),
})

export type Auftrag = { neu: boolean; id: string; version: number; dubletteOk: boolean; werte: MieterFormular }

// ---- Conversion -----------------------------------------------------------------------------

export function leeresFormular(): MieterFormular {
  return { anrede: '', vorname: '', nachname: '', telefon: '', email: '', strasse: '', plz: '', ort: '', notiz: '' }
}

/** Stored tenant → form values. */
export function alsFormular(m: MieterEingabe): MieterFormular {
  return {
    anrede: m.anrede ?? '',
    vorname: m.vorname ?? '',
    nachname: m.nachname,
    telefon: m.telefon ?? '',
    email: m.email ?? '',
    strasse: m.strasse ?? '',
    plz: m.plz ?? '',
    ort: m.ort ?? '',
    notiz: m.notiz ?? '',
  }
}
