// Input rules of PROJ-3 for the form AND the server (one source). The form holds strings in
// German notation ("1.234,56"); the schema checks them and turns them into a WohnungEingabe
// with whole cents / hundredths. The current year is an input, so the rules stay pure.
import { z } from 'zod'
import { bemessungsgrundlageCent } from './wohnung.rules'
import type {
  AbrechnungsErgebnis,
  AfaModell,
  Eigentumsform,
  Erwerbsart,
  GrundanteilArt,
  WohnungEingabe,
} from './wohnung.rules'

// ---- Form values ---------------------------------------------------------------------------

export type MiteigentuemerFormular = { id: string; name: string; anteil: string }
export type VorauszahlungFormular = { id: string; gueltigAb: string; monatsbetrag: string }
export type AbrechnungFormular = {
  id: string
  jahr: string
  ergebnis: AbrechnungsErgebnis
  betrag: string
  zahlungsdatum: string
  ruecklage: string
  umlagefaehig: string
}

export type WohnungFormular = {
  bezeichnung: string
  strasse: string
  plz: string
  ort: string
  lage: string
  wohnflaeche: string
  zimmer: string
  mea: string
  aufteilungsplanNr: string
  stellplatzKeller: string
  notiz: string
  wohnanlage: string
  verwaltungFirma: string
  ansprechpartner: string
  telefon: string
  email: string
  amtsgericht: string
  grundbuchblatt: string
  kaufdatum: string
  uebergang: string
  kaufpreis: string
  grundanteilArt: GrundanteilArt
  grundanteil: string
  nebenkosten: string
  baujahr: string
  afaModell: AfaModell | ''
  sonderAfa: boolean
  verkaufsdatum: string
  verkaufspreis: string
  eigentumsform: Eigentumsform
  eigenerAnteil: string
  miteigentuemer: MiteigentuemerFormular[]
  vorauszahlungen: VorauszahlungFormular[]
  abrechnungen: AbrechnungFormular[]
  // Abschreibungsplan (PROJ-4)
  erwerbsart: Erwerbsart
  fertigstellung: string
  bmgKostenabrechnung: string
  bauantrag: string
  baubeginn: string
  wechseljahr: string
}

// ---- Messages (German, shown under the field) ----------------------------------------------

export const MELDUNG = {
  bezeichnungFehlt: 'Bitte gib eine Bezeichnung ein.',
  bezeichnungZuLang: 'Die Bezeichnung darf höchstens 50 Zeichen haben.',
  bezeichnungVergeben: 'Diese Bezeichnung gibt es schon.',
  strasseFehlt: 'Bitte gib Straße und Hausnummer ein.',
  plzFehlt: 'Bitte gib die PLZ ein.',
  plzFormat: 'Die PLZ besteht aus 5 Ziffern.',
  ortFehlt: 'Bitte gib den Ort ein.',
  zuLang: (max: number) => `Höchstens ${max} Zeichen.`,
  zahlFormat: 'Bitte gib eine Zahl wie 1.234,56 ein.',
  nachkommastellen: (stellen: number) =>
    stellen === 1 ? 'Höchstens 1 Nachkommastelle.' : `Höchstens ${stellen} Nachkommastellen.`,
  negativ: 'Der Betrag darf nicht negativ sein.',
  betragZuGross: 'Der Betrag ist zu groß.',
  betragFehlt: 'Bitte gib einen Betrag ein.',
  wohnflaeche: 'Die Wohnfläche muss größer als 0 und höchstens 1.000 m² sein.',
  zimmer: 'Die Zimmerzahl muss größer als 0 und höchstens 20 sein.',
  telefon: 'Bitte nur Ziffern, Leerzeichen und + - / ( ) verwenden.',
  email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  datum: 'Bitte gib ein gültiges Datum ein.',
  datumFehlt: 'Bitte gib ein Datum ein.',
  uebergangVorKauf: 'Der Übergang von Nutzen und Lasten darf nicht vor dem Kaufdatum liegen.',
  verkaufVorUebergang: 'Das Verkaufsdatum darf nicht vor dem Übergang von Nutzen und Lasten liegen.',
  verkaufVorKauf: 'Das Verkaufsdatum darf nicht vor dem Kaufdatum liegen.',
  verkaufspreisOhneDatum: 'Ein Verkaufspreis braucht ein Verkaufsdatum.',
  baujahr: (bis: number) => `Bitte gib ein Jahr zwischen 1800 und ${bis} ein.`,
  grundanteilEuro: 'Der Anteil Grund und Boden muss kleiner als der Kaufpreis sein.',
  grundanteilProzent: 'Der Anteil Grund und Boden muss mindestens 0 und unter 100 % liegen.',
  eigenerAnteil: 'Bitte gib deinen Anteil ein: über 0 und unter 100 %.',
  anteil: 'Der Anteil muss über 0 und unter 100 % liegen.',
  anteileSumme: (summe: string) => `Die Anteile ergeben zusammen ${summe} % statt 100 %.`,
  nameFehlt: 'Bitte gib einen Namen ein.',
  jahr: (bis: number) => `Bitte gib ein Jahr zwischen 1990 und ${bis} ein.`,
  vorauszahlungDoppelt:
    'Für dieses Datum gibt es schon eine Vorauszahlung – bitte den bestehenden Eintrag bearbeiten.',
  abrechnungDoppelt: 'Für dieses Jahr gibt es schon eine Abrechnung – bitte den bestehenden Eintrag bearbeiten.',
  // PROJ-4
  bmgNichtPositiv: 'Die Bemessungsgrundlage muss größer als 0 sein.',
  datumBereich: (bis: number) => `Bitte gib ein Datum zwischen 1800 und ${bis} ein.`,
  bauantragNachBeginn: (herstellung: boolean) =>
    herstellung
      ? 'Der Bauantrag darf nicht nach der Fertigstellung liegen.'
      : 'Der Bauantrag darf nicht nach dem Übergang von Nutzen und Lasten liegen.',
  baubeginnVorBauantrag: 'Der Baubeginn darf nicht vor dem Bauantrag liegen.',
  baubeginnNachFertigstellung: 'Der Baubeginn darf nicht nach der Fertigstellung liegen.',
  wechseljahrFormat: 'Bitte gib ein Jahr wie 2040 ein.',
  wechseljahrZuFrueh: (ab: number) => `Der Wechsel ist frühestens ab ${ab} möglich (nach dem ersten Planjahr).`,
  wechseljahrNach7b: (ab: number) =>
    `Mit Sonder-AfA § 7b ist der Wechsel frühestens ab ${ab} möglich (nach den vier § 7b-Jahren).`,
} as const

// ---- German decimal numbers ---------------------------------------------------------------

export const BETRAG_MAX_CENT = 99_999_999_999

export type DezimalErgebnis =
  | { ok: true; wert: number | null }
  | { ok: false; fehler: 'format' | 'stellen' | 'negativ' }

const ZAHL = /^(-)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/

/**
 * Reads "1.234,56", "1234,5" or "62" as a whole number of 10^-stellen units, without floating
 * point: ("1.234,56", 2) → 123456. Empty → null. Thousands separators only in groups of three.
 */
export function dezimalLesen(text: string, stellen: number): DezimalErgebnis {
  const wert = text.trim()
  if (wert === '') return { ok: true, wert: null }
  const treffer = ZAHL.exec(wert)
  if (!treffer) return { ok: false, fehler: 'format' }
  const [, minus, ganz, nachkomma = ''] = treffer
  if (nachkomma.length > stellen) return { ok: false, fehler: 'stellen' }
  const zahl = Number(ganz.replaceAll('.', '') + nachkomma.padEnd(stellen, '0'))
  if (!Number.isSafeInteger(zahl)) return { ok: false, fehler: 'format' }
  if (minus && zahl !== 0) return { ok: false, fehler: 'negativ' }
  return { ok: true, wert: zahl }
}

const ANZEIGE = [0, 1, 2].map(
  (stellen) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen })
)
const ANZEIGE_FREI = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/**
 * Whole units back to German input text: (123456, 2) → "1.234,56". `fest`: always all decimals
 * (money); otherwise only the needed ones ("62,5"). Null → "".
 */
export function dezimalText(wert: number | null, stellen: number, fest = true): string {
  if (wert === null) return ''
  const zahl = wert / 10 ** stellen
  return fest ? ANZEIGE[stellen].format(zahl) : ANZEIGE_FREI.format(zahl)
}

/** AC-14: building basis from the values as typed; "–" while price or land share is missing or invalid. */
export function bemessungAusFormular(
  werte: Pick<WohnungFormular, 'kaufpreis' | 'nebenkosten' | 'grundanteilArt' | 'grundanteil'>
): number | null {
  const preis = dezimalLesen(werte.kaufpreis, 2)
  const nebenkosten = dezimalLesen(werte.nebenkosten, 2)
  const grund = dezimalLesen(werte.grundanteil, 2)
  if (!preis.ok || !nebenkosten.ok || !grund.ok || grund.wert === null) return null
  if (werte.grundanteilArt === 'prozent' && grund.wert >= 10000) return null
  if (werte.grundanteilArt === 'euro' && preis.wert !== null && grund.wert >= preis.wert) return null
  return bemessungsgrundlageCent({
    kaufpreisCent: preis.wert,
    nebenkostenCent: nebenkosten.wert,
    grundanteilArt: werte.grundanteilArt,
    grundanteilCent: werte.grundanteilArt === 'euro' ? grund.wert : null,
    grundanteilHundertstel: werte.grundanteilArt === 'prozent' ? grund.wert : null,
  })
}

// ---- Field helpers ------------------------------------------------------------------------

type Ctx = { addIssue: (issue: { code: 'custom'; message: string }) => void }

function dezimalPruefen(text: string, stellen: number, ctx: Ctx): number | null | undefined {
  const ergebnis = dezimalLesen(text, stellen)
  if (ergebnis.ok) return ergebnis.wert
  ctx.addIssue({
    code: 'custom',
    message:
      ergebnis.fehler === 'stellen'
        ? MELDUNG.nachkommastellen(stellen)
        : ergebnis.fehler === 'negativ'
          ? MELDUNG.negativ
          : MELDUNG.zahlFormat,
  })
  return undefined
}

/** Optional money amount ≥ 0 with at most 2 decimals (AC-19). */
function betrag({ pflicht = false } = {}) {
  return z.string().superRefine((text, ctx) => {
    const cent = dezimalPruefen(text, 2, ctx)
    if (cent === null && pflicht) ctx.addIssue({ code: 'custom', message: MELDUNG.betragFehlt })
    if (typeof cent === 'number' && cent > BETRAG_MAX_CENT) {
      ctx.addIssue({ code: 'custom', message: MELDUNG.betragZuGross })
    }
  })
}

/** Optional decimal with a range check: (min, max] or [min, max) in whole units. */
function dezimal(stellen: number, imBereich: (wert: number) => boolean, meldung: string, pflicht = false) {
  return z.string().superRefine((text, ctx) => {
    const wert = dezimalPruefen(text, stellen, ctx)
    if (wert === null && pflicht) ctx.addIssue({ code: 'custom', message: meldung })
    if (typeof wert === 'number' && !imBereich(wert)) ctx.addIssue({ code: 'custom', message: meldung })
  })
}

function text(max: number, fehltMeldung?: string, zuLangMeldung?: string) {
  return z.string().superRefine((wert, ctx) => {
    const t = wert.trim()
    if (fehltMeldung && t === '') ctx.addIssue({ code: 'custom', message: fehltMeldung })
    if (t.length > max) ctx.addIssue({ code: 'custom', message: zuLangMeldung ?? MELDUNG.zuLang(max) })
  })
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/

/** Real calendar date as `YYYY-MM-DD`. */
export function gueltigesDatum(wert: string): boolean {
  if (!DATUM.test(wert)) return false
  const [j, m, t] = wert.split('-').map(Number)
  const d = new Date(Date.UTC(j, m - 1, t))
  return d.getUTCFullYear() === j && d.getUTCMonth() === m - 1 && d.getUTCDate() === t
}

function datum({ pflicht = false } = {}) {
  return z.string().superRefine((wert, ctx) => {
    const t = wert.trim()
    if (t === '') {
      if (pflicht) ctx.addIssue({ code: 'custom', message: MELDUNG.datumFehlt })
      return
    }
    if (!gueltigesDatum(t)) ctx.addIssue({ code: 'custom', message: MELDUNG.datum })
  })
}

function jahr(von: number, bis: number, meldung: string, pflicht = false) {
  return z.string().superRefine((wert, ctx) => {
    const t = wert.trim()
    if (t === '') {
      if (pflicht) ctx.addIssue({ code: 'custom', message: meldung })
      return
    }
    const zahl = /^\d{4}$/.test(t) ? Number(t) : NaN
    if (!(zahl >= von && zahl <= bis)) ctx.addIssue({ code: 'custom', message: meldung })
  })
}

const leerZuNull = (wert: string): string | null => (wert.trim() === '' ? null : wert.trim())
const cent = (wert: string) => (dezimalLesen(wert, 2) as { wert: number | null }).wert
const hundertstel = cent
const zehntel = (wert: string) => (dezimalLesen(wert, 1) as { wert: number | null }).wert
const jahrZahl = (wert: string) => (wert.trim() === '' ? null : Number(wert.trim()))

const ID = z.uuid()
const ANTEIL_OK = (w: number) => w > 0 && w < 10000

// ---- Entries (dialogs of the tabs "Eigentum" and "Hausgeld") -------------------------------

export const miteigentuemerSchema = z.object({
  id: ID,
  name: text(100, MELDUNG.nameFehlt),
  anteil: dezimal(2, ANTEIL_OK, MELDUNG.anteil, true),
})

export const vorauszahlungSchema = z.object({
  id: ID,
  gueltigAb: datum({ pflicht: true }),
  monatsbetrag: betrag({ pflicht: true }),
})

/** Settlement year 1990 … current year + 1 (design.md → Jahresabrechnung). */
export function abrechnungSchema(aktuellesJahr: number) {
  return z.object({
    id: ID,
    jahr: jahr(1990, aktuellesJahr + 1, MELDUNG.jahr(aktuellesJahr + 1), true),
    ergebnis: z.enum(['nachzahlung', 'rueckzahlung']),
    betrag: betrag({ pflicht: true }),
    zahlungsdatum: datum(),
    ruecklage: betrag(),
    umlagefaehig: betrag(),
  })
}

// ---- The whole apartment ------------------------------------------------------------------

/**
 * Schema of the whole form. Output: WohnungEingabe. Field errors carry the form path
 * (e.g. `kaufpreis`, `vorauszahlungen.2.gueltigAb`), so the form shows them under the field.
 */
export function wohnungSchema(aktuellesJahr: number) {
  const baujahrBis = aktuellesJahr + 3

  return z
    .object({
      bezeichnung: text(50, MELDUNG.bezeichnungFehlt, MELDUNG.bezeichnungZuLang),
      strasse: text(100, MELDUNG.strasseFehlt),
      plz: z.string().superRefine((wert, ctx) => {
        const t = wert.trim()
        if (t === '') ctx.addIssue({ code: 'custom', message: MELDUNG.plzFehlt })
        else if (!/^\d{5}$/.test(t)) ctx.addIssue({ code: 'custom', message: MELDUNG.plzFormat })
      }),
      ort: text(60, MELDUNG.ortFehlt),
      lage: text(50),
      wohnflaeche: dezimal(2, (w) => w > 0 && w <= 100000, MELDUNG.wohnflaeche),
      zimmer: dezimal(1, (w) => w > 0 && w <= 200, MELDUNG.zimmer),
      mea: text(30),
      aufteilungsplanNr: text(20),
      stellplatzKeller: text(200),
      notiz: text(2000),
      wohnanlage: text(100),
      verwaltungFirma: text(100),
      ansprechpartner: text(100),
      telefon: z.string().superRefine((wert, ctx) => {
        const t = wert.trim()
        if (t.length > 30) ctx.addIssue({ code: 'custom', message: MELDUNG.zuLang(30) })
        else if (t !== '' && !/^[0-9 +()/-]+$/.test(t)) ctx.addIssue({ code: 'custom', message: MELDUNG.telefon })
      }),
      email: z.string().superRefine((wert, ctx) => {
        const t = wert.trim()
        if (t !== '' && (t.length > 254 || !z.email().safeParse(t).success)) {
          ctx.addIssue({ code: 'custom', message: MELDUNG.email })
        }
      }),
      amtsgericht: text(60),
      grundbuchblatt: text(30),
      kaufdatum: datum(),
      uebergang: datum(),
      kaufpreis: betrag(),
      grundanteilArt: z.enum(['euro', 'prozent']),
      grundanteil: z.string(), // checked below, depends on the kind
      nebenkosten: betrag(),
      baujahr: jahr(1800, baujahrBis, MELDUNG.baujahr(baujahrBis)),
      afaModell: z.enum(['', 'linear_2', 'linear_2_5', 'linear_3', 'degressiv_5a']),
      sonderAfa: z.boolean(),
      verkaufsdatum: datum(),
      verkaufspreis: betrag(),
      eigentumsform: z.enum(['allein', 'mit']),
      eigenerAnteil: z.string(), // checked below, depends on the ownership form
      miteigentuemer: z.array(miteigentuemerSchema).max(50),
      vorauszahlungen: z.array(vorauszahlungSchema).max(500),
      abrechnungen: z.array(abrechnungSchema(aktuellesJahr)).max(200),
      erwerbsart: z.enum(['kauf', 'herstellung']),
      // Checked below only where they apply (AC-1, AC-4): a hidden field never blocks saving.
      fertigstellung: z.string(),
      bmgKostenabrechnung: betrag().superRefine((wert, ctx) => {
        if (cent(wert) === 0) ctx.addIssue({ code: 'custom', message: MELDUNG.bmgNichtPositiv })
      }),
      bauantrag: z.string(),
      baubeginn: z.string(),
      wechseljahr: z.string(),
    })
    .superRefine((f, ctx) => {
      const fehler = (pfad: (string | number)[], message: string) =>
        ctx.addIssue({ code: 'custom', path: pfad, message })

      // AC-21, EC-5: land share in € below the price, in % within [0, 100).
      const stellen = 2
      const grund = dezimalLesen(f.grundanteil, stellen)
      if (!grund.ok) {
        fehler(
          ['grundanteil'],
          grund.fehler === 'stellen'
            ? MELDUNG.nachkommastellen(stellen)
            : grund.fehler === 'negativ'
              ? f.grundanteilArt === 'euro'
                ? MELDUNG.negativ
                : MELDUNG.grundanteilProzent
              : MELDUNG.zahlFormat
        )
      } else if (grund.wert !== null) {
        const preis = dezimalLesen(f.kaufpreis, 2)
        if (f.grundanteilArt === 'prozent' && grund.wert >= 10000) {
          fehler(['grundanteil'], MELDUNG.grundanteilProzent)
        }
        if (f.grundanteilArt === 'euro' && preis.ok && preis.wert !== null && grund.wert >= preis.wert) {
          fehler(['grundanteil'], MELDUNG.grundanteilEuro)
        }
      }

      // AC-22: dates in order (only where the dates themselves are valid).
      const kauf = gueltigesDatum(f.kaufdatum) ? f.kaufdatum : null
      const uebergang = gueltigesDatum(f.uebergang) ? f.uebergang : null
      const verkauf = gueltigesDatum(f.verkaufsdatum) ? f.verkaufsdatum : null
      if (kauf && uebergang && uebergang < kauf) fehler(['uebergang'], MELDUNG.uebergangVorKauf)
      if (verkauf && uebergang && verkauf < uebergang) fehler(['verkaufsdatum'], MELDUNG.verkaufVorUebergang)
      else if (verkauf && !uebergang && kauf && verkauf < kauf) fehler(['verkaufsdatum'], MELDUNG.verkaufVorKauf)
      if (f.verkaufsdatum.trim() === '' && f.verkaufspreis.trim() !== '') {
        fehler(['verkaufspreis'], MELDUNG.verkaufspreisOhneDatum)
      }

      // AC-24: co-ownership - own share plus co-owners exactly 100 %.
      if (f.eigentumsform === 'mit') {
        const eigen = dezimalLesen(f.eigenerAnteil, 2)
        if (!eigen.ok || eigen.wert === null || !ANTEIL_OK(eigen.wert)) {
          fehler(['eigenerAnteil'], eigen.ok || eigen.fehler !== 'stellen' ? MELDUNG.eigenerAnteil : MELDUNG.nachkommastellen(2))
        } else {
          const anteile = f.miteigentuemer.map((m) => dezimalLesen(m.anteil, 2))
          if (anteile.every((a) => a.ok && a.wert !== null)) {
            const summe = anteile.reduce((s, a) => s + ((a as { wert: number }).wert ?? 0), eigen.wert)
            if (summe !== 10000) fehler(['miteigentuemer'], MELDUNG.anteileSumme(dezimalText(summe, 2, false)))
          }
        }
      }

      // AC-27: one advance per "valid from", one settlement per year.
      const gesehen = new Set<string>()
      f.vorauszahlungen.forEach((v, i) => {
        if (gesehen.has(v.gueltigAb)) fehler(['vorauszahlungen', i, 'gueltigAb'], MELDUNG.vorauszahlungDoppelt)
        gesehen.add(v.gueltigAb)
      })
      const jahre = new Set<string>()
      f.abrechnungen.forEach((a, i) => {
        const j = a.jahr.trim()
        if (jahre.has(j)) fehler(['abrechnungen', i, 'jahr'], MELDUNG.abrechnungDoppelt)
        jahre.add(j)
      })

      // PROJ-4 AC-3: depreciation inputs, only those that apply to the chosen combination.
      const g = geltendeFelder(f)
      const datumImBereich = (feld: 'fertigstellung' | 'bauantrag' | 'baubeginn'): string | null => {
        const t = f[feld].trim()
        if (t === '') return null
        if (!gueltigesDatum(t)) fehler([feld], MELDUNG.datum)
        else if (Number(t.slice(0, 4)) < 1800 || Number(t.slice(0, 4)) > baujahrBis) {
          fehler([feld], MELDUNG.datumBereich(baujahrBis))
        } else return t
        return null
      }
      const fertig = g.fertigstellung ? datumImBereich('fertigstellung') : null
      const antrag = g.bauantrag ? datumImBereich('bauantrag') : null
      const beginn = g.baubeginn ? datumImBereich('baubeginn') : null
      const afaBeginn = g.fertigstellung ? fertig : uebergang

      if (antrag && afaBeginn && antrag > afaBeginn) fehler(['bauantrag'], MELDUNG.bauantragNachBeginn(g.fertigstellung))
      if (beginn && antrag && beginn < antrag) fehler(['baubeginn'], MELDUNG.baubeginnVorBauantrag)
      else if (beginn && fertig && beginn > fertig) fehler(['baubeginn'], MELDUNG.baubeginnNachFertigstellung)

      const wechsel = f.wechseljahr.trim()
      if (g.wechseljahr && wechsel !== '') {
        const zahl = /^\d{4}$/.test(wechsel) ? Number(wechsel) : NaN
        if (!(zahl >= 1800 && zahl <= 2200)) fehler(['wechseljahr'], MELDUNG.wechseljahrFormat)
        else if (afaBeginn) {
          const erstesJahr = Number(afaBeginn.slice(0, 4))
          if (f.sonderAfa && zahl < erstesJahr + 4) fehler(['wechseljahr'], MELDUNG.wechseljahrNach7b(erstesJahr + 4))
          else if (zahl <= erstesJahr) fehler(['wechseljahr'], MELDUNG.wechseljahrZuFrueh(erstesJahr + 1))
        }
      }
    })
    .transform((f): WohnungEingabe => {
      const grundWert = hundertstel(f.grundanteil)
      const mit = f.eigentumsform === 'mit'
      return {
        bezeichnung: f.bezeichnung.trim(),
        strasse: f.strasse.trim(),
        plz: f.plz.trim(),
        ort: f.ort.trim(),
        lage: leerZuNull(f.lage),
        wohnflaecheHundertstel: hundertstel(f.wohnflaeche),
        zimmerZehntel: zehntel(f.zimmer),
        mea: leerZuNull(f.mea),
        aufteilungsplanNr: leerZuNull(f.aufteilungsplanNr),
        stellplatzKeller: leerZuNull(f.stellplatzKeller),
        notiz: leerZuNull(f.notiz),
        wohnanlage: leerZuNull(f.wohnanlage),
        verwaltungFirma: leerZuNull(f.verwaltungFirma),
        ansprechpartner: leerZuNull(f.ansprechpartner),
        telefon: leerZuNull(f.telefon),
        email: leerZuNull(f.email),
        amtsgericht: leerZuNull(f.amtsgericht),
        grundbuchblatt: leerZuNull(f.grundbuchblatt),
        kaufdatum: leerZuNull(f.kaufdatum),
        uebergang: leerZuNull(f.uebergang),
        kaufpreisCent: cent(f.kaufpreis),
        grundanteilArt: grundWert === null ? null : f.grundanteilArt,
        grundanteilCent: grundWert !== null && f.grundanteilArt === 'euro' ? grundWert : null,
        grundanteilHundertstel: grundWert !== null && f.grundanteilArt === 'prozent' ? grundWert : null,
        nebenkostenCent: cent(f.nebenkosten),
        baujahr: jahrZahl(f.baujahr),
        afaModell: f.afaModell === '' ? null : f.afaModell,
        sonderAfa: f.sonderAfa,
        verkaufsdatum: leerZuNull(f.verkaufsdatum),
        verkaufspreisCent: cent(f.verkaufspreis),
        eigentumsform: f.eigentumsform,
        eigenerAnteilHundertstel: mit ? hundertstel(f.eigenerAnteil) : null,
        // EC-6: Alleineigentum keeps no co-owners.
        miteigentuemer: mit
          ? f.miteigentuemer.map((m) => ({ id: m.id, name: m.name.trim(), anteilHundertstel: hundertstel(m.anteil)! }))
          : [],
        vorauszahlungen: f.vorauszahlungen.map((v) => ({
          id: v.id,
          gueltigAb: v.gueltigAb.trim(),
          monatCent: cent(v.monatsbetrag)!,
        })),
        abrechnungen: f.abrechnungen.map((a) => ({
          id: a.id,
          jahr: Number(a.jahr.trim()),
          ergebnis: a.ergebnis,
          betragCent: cent(a.betrag)!,
          zahlungsdatum: leerZuNull(a.zahlungsdatum),
          ruecklageCent: cent(a.ruecklage),
          umlagefaehigCent: cent(a.umlagefaehig),
        })),
        // PROJ-4 AC-4: fields that no longer apply are emptied on save.
        ...abschreibungsEingaben(f),
      }
    })
}

/** PROJ-4 AC-1, AC-4: which depreciation inputs apply to the chosen combination. */
export function geltendeFelder(f: Pick<WohnungFormular, 'erwerbsart' | 'afaModell' | 'sonderAfa'>) {
  const herstellung = f.erwerbsart === 'herstellung'
  const degressiv = f.afaModell === 'degressiv_5a'
  return {
    fertigstellung: herstellung,
    bauantrag: f.sonderAfa,
    baubeginn: degressiv && herstellung,
    wechseljahr: degressiv,
  }
}

function abschreibungsEingaben(f: WohnungFormular) {
  const g = geltendeFelder(f)
  return {
    erwerbsart: f.erwerbsart,
    fertigstellung: g.fertigstellung ? leerZuNull(f.fertigstellung) : null,
    bmgKostenabrechnungCent: cent(f.bmgKostenabrechnung),
    bauantrag: g.bauantrag ? leerZuNull(f.bauantrag) : null,
    baubeginn: g.baubeginn ? leerZuNull(f.baubeginn) : null,
    wechseljahr: g.wechseljahr ? jahrZahl(f.wechseljahr) : null,
  }
}

// ---- Stored values → form ------------------------------------------------------------------

/** Form values of a new, empty apartment (AC-7: only name and address are required). */
export function leeresFormular(): WohnungFormular {
  return {
    bezeichnung: '',
    strasse: '',
    plz: '',
    ort: '',
    lage: '',
    wohnflaeche: '',
    zimmer: '',
    mea: '',
    aufteilungsplanNr: '',
    stellplatzKeller: '',
    notiz: '',
    wohnanlage: '',
    verwaltungFirma: '',
    ansprechpartner: '',
    telefon: '',
    email: '',
    amtsgericht: '',
    grundbuchblatt: '',
    kaufdatum: '',
    uebergang: '',
    kaufpreis: '',
    grundanteilArt: 'prozent',
    grundanteil: '',
    nebenkosten: '',
    baujahr: '',
    afaModell: '',
    sonderAfa: false,
    verkaufsdatum: '',
    verkaufspreis: '',
    eigentumsform: 'allein',
    eigenerAnteil: '',
    miteigentuemer: [],
    vorauszahlungen: [],
    abrechnungen: [],
    erwerbsart: 'kauf',
    fertigstellung: '',
    bmgKostenabrechnung: '',
    bauantrag: '',
    baubeginn: '',
    wechseljahr: '',
  }
}

const t = (wert: string | null) => wert ?? ''

/** Stored apartment → form values (German notation). */
export function alsFormular(w: WohnungEingabe): WohnungFormular {
  return {
    bezeichnung: w.bezeichnung,
    strasse: w.strasse,
    plz: w.plz,
    ort: w.ort,
    lage: t(w.lage),
    wohnflaeche: dezimalText(w.wohnflaecheHundertstel, 2, false),
    zimmer: dezimalText(w.zimmerZehntel, 1, false),
    mea: t(w.mea),
    aufteilungsplanNr: t(w.aufteilungsplanNr),
    stellplatzKeller: t(w.stellplatzKeller),
    notiz: t(w.notiz),
    wohnanlage: t(w.wohnanlage),
    verwaltungFirma: t(w.verwaltungFirma),
    ansprechpartner: t(w.ansprechpartner),
    telefon: t(w.telefon),
    email: t(w.email),
    amtsgericht: t(w.amtsgericht),
    grundbuchblatt: t(w.grundbuchblatt),
    kaufdatum: t(w.kaufdatum),
    uebergang: t(w.uebergang),
    kaufpreis: dezimalText(w.kaufpreisCent, 2),
    grundanteilArt: w.grundanteilArt ?? 'prozent',
    grundanteil:
      w.grundanteilArt === 'euro'
        ? dezimalText(w.grundanteilCent, 2)
        : dezimalText(w.grundanteilHundertstel, 2, false),
    nebenkosten: dezimalText(w.nebenkostenCent, 2),
    baujahr: w.baujahr === null ? '' : String(w.baujahr),
    afaModell: w.afaModell ?? '',
    sonderAfa: w.sonderAfa,
    verkaufsdatum: t(w.verkaufsdatum),
    verkaufspreis: dezimalText(w.verkaufspreisCent, 2),
    eigentumsform: w.eigentumsform,
    eigenerAnteil: dezimalText(w.eigenerAnteilHundertstel, 2, false),
    miteigentuemer: w.miteigentuemer.map((m) => ({
      id: m.id,
      name: m.name,
      anteil: dezimalText(m.anteilHundertstel, 2, false),
    })),
    vorauszahlungen: w.vorauszahlungen.map((v) => ({
      id: v.id,
      gueltigAb: v.gueltigAb,
      monatsbetrag: dezimalText(v.monatCent, 2),
    })),
    abrechnungen: w.abrechnungen.map((a) => ({
      id: a.id,
      jahr: String(a.jahr),
      ergebnis: a.ergebnis,
      betrag: dezimalText(a.betragCent, 2),
      zahlungsdatum: t(a.zahlungsdatum),
      ruecklage: dezimalText(a.ruecklageCent, 2),
      umlagefaehig: dezimalText(a.umlagefaehigCent, 2),
    })),
    erwerbsart: w.erwerbsart,
    fertigstellung: t(w.fertigstellung),
    bmgKostenabrechnung: dezimalText(w.bmgKostenabrechnungCent, 2),
    bauantrag: t(w.bauantrag),
    baubeginn: t(w.baubeginn),
    wechseljahr: w.wechseljahr === null ? '' : String(w.wechseljahr),
  }
}
