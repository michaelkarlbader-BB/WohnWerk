// Pure depreciation plan of PROJ-4 (design.md → Rechenregeln 1–11). Own input interface, no
// form or apartment types; only type imports. Money is whole cents, areas and shares whole
// hundredths; products run in BigInt and every amount is rounded half up to the cent once.
// Legal basis: § 7 Abs. 4, 5a, § 7a Abs. 9, § 7b EStG and BMF letter of 21.05.2025 (Beispiel 7).
import type { AfaModell, Datum, Eigentumsform, Erwerbsart } from './wohnung.rules'

// ---- Input and result -----------------------------------------------------------------------

export type PlanEingabe = {
  afaModell: AfaModell | null
  sonderAfa: boolean
  erwerbsart: Erwerbsart
  uebergang: Datum | null
  fertigstellung: Datum | null
  baujahr: number | null
  /** Basis calculated from "Kauf & AfA" (PROJ-3 `bemessungsgrundlageCent`). */
  bmgErrechnetCent: number | null
  bmgKostenabrechnungCent: number | null
  wohnflaecheHundertstel: number | null
  bauantrag: Datum | null
  baubeginn: Datum | null
  kaufdatum: Datum | null
  verkaufsdatum: Datum | null
  wechseljahr: number | null
  eigentumsform: Eigentumsform
  eigenerAnteilHundertstel: number | null
}

export type BmgHerkunft = 'kostenabrechnung' | 'errechnet'

export type HinweisCode =
  | 'satz_3_vor_2023'
  | 'satz_2_vor_1925'
  | 'satz_2_5_ab_1925'
  | 'degressiv_kauf'
  | 'degressiv_herstellung'
  | 'sonder_kauf_nicht_neu'
  | 'baujahr_abweichend'
  | 'sonder_bauantrag_fehlt'
  | 'sonder_wohnflaeche_fehlt'
  | 'sonder_bauantrag_ausserhalb'
  | 'sonder_baukosten_ueberschritten'
  | 'sonder_nach_2026'
  | 'wechsel_ausserhalb'
  | 'sonder_pruefung_fest'

export type PlanKopf = {
  erwerbsart: Erwerbsart
  afaBeginn: Datum
  bmgCent: number
  bmgHerkunft: BmgHerkunft
  afaModell: AfaModell
  /** Typified useful life in years (33 / 40 / 50). */
  nutzungsdauer: number
  /** Sonder-AfA § 7b chosen by the user (whether or not it can be calculated). */
  sonderAfa: boolean
  /** § 7b basis = min(BMG, Höchstwert × Wohnfläche); null when no Sonder-AfA is calculated. */
  sonderBmgCent: number | null
  /** Höchstwert × Wohnfläche; null when application date or living area is unknown. */
  sonderHoechstwertCent: number | null
  bauantrag: Datum | null
  wechseljahr: number | null
  /** Own share with co-ownership, else null (AC-18). */
  anteilHundertstel: number | null
}

export type PlanZeile = {
  jahr: number
  /** 1 = year of the AfA start. */
  planjahr: number
  monate: number
  afaCent: number
  /** null = no Sonder-AfA this year ("–"). */
  sonderCent: number | null
  summeCent: number
  /** Sum rounded up to whole euros (AC-9). */
  anlageVEuro: number
  /** BMG − all amounts up to and including this year (AC-8). */
  restwertCent: number
  anteilCent: number | null
  anteilAnlageVEuro: number | null
  /** First year of the switch to linear (AC-12). */
  linearAb: boolean
  geplant: boolean
  aktuell: boolean
}

export type Plan = {
  art: 'plan'
  kopf: PlanKopf
  zeilen: PlanZeile[]
  /** Sum of all years before the reference year (AC-19, EC-1). */
  bisherCent: number
  /** "bisher abgeschrieben bis Ende <bisherBisJahr>". */
  bisherBisJahr: number
  /** AC-13: first year in which linear would be higher; only degressive without a switch year. */
  vorschlagWechseljahr: number | null
  hinweise: HinweisCode[]
}

export type PlanErgebnis = { art: 'fehlt'; felder: string[] } | { art: 'verkauf_vor_beginn' } | Plan

// ---- Constants -------------------------------------------------------------------------------

/** Protection against endless plans (degressive without switch never reaches 0 by itself). */
export const MAX_PLANJAHRE = 120

/** Rates in hundredths of a percent (basis points). */
const SATZ: Record<AfaModell, number> = { linear_2: 200, linear_2_5: 250, linear_3: 300, degressiv_5a: 500 }
const SONDER_SATZ = 500
const SONDER_JAHRE = 4

type SonderZeitraum = {
  von: Datum
  bis: Datum
  hoechstCentProM2: number
  grenzeCentProM2: number
  /** § 52 Abs. 15a EStG: Sonder-AfA only in calendar years up to this one. */
  letztesJahr: number | null
}

/** AC-15: periods by date of the building application. */
export const SONDER_ZEITRAEUME: readonly SonderZeitraum[] = [
  { von: '2018-09-01', bis: '2021-12-31', hoechstCentProM2: 200_000, grenzeCentProM2: 300_000, letztesJahr: 2026 },
  { von: '2023-01-01', bis: '2029-09-30', hoechstCentProM2: 400_000, grenzeCentProM2: 520_000, letztesJahr: null },
]

export const FEHLT = {
  afaModell: 'AfA-Modell',
  uebergang: 'Übergang von Nutzen und Lasten',
  fertigstellung: 'Fertigstellungsdatum',
  bmgKauf: 'Bemessungsgrundlage (Kaufpreis und Anteil Grund und Boden oder Wert laut Kostenabrechnung)',
  bmgHerstellung: 'Bemessungsgrundlage laut Kostenabrechnung',
} as const

// ---- Arithmetic --------------------------------------------------------------------------------

/** wert × zaehler ÷ nenner, rounded half up to a whole number (non-negative inputs). */
function anteil(wert: number, zaehler: number, nenner: number): number {
  const z = BigInt(wert) * BigInt(zaehler)
  const n = BigInt(nenner)
  return Number((z * BigInt(2) + n) / (n * BigInt(2)))
}

/** AC-9: cents rounded UP to whole euros (4.120,01 € → 4.121). */
export function anlageVEuro(cent: number): number {
  return Math.ceil(cent / 100)
}

function jahrMonat(datum: Datum): { jahr: number; monat: number } {
  return { jahr: Number(datum.slice(0, 4)), monat: Number(datum.slice(5, 7)) }
}

// ---- Building blocks -----------------------------------------------------------------------------

/** Rule 1 / AC-6: the cost-statement value wins; with `herstellung` it is the only source. */
export function bemessungsgrundlage(e: PlanEingabe): { cent: number; herkunft: BmgHerkunft } | null {
  if (e.bmgKostenabrechnungCent !== null && e.bmgKostenabrechnungCent > 0) {
    return { cent: e.bmgKostenabrechnungCent, herkunft: 'kostenabrechnung' }
  }
  if (e.erwerbsart === 'kauf' && e.bmgErrechnetCent !== null && e.bmgErrechnetCent > 0) {
    return { cent: e.bmgErrechnetCent, herkunft: 'errechnet' }
  }
  return null
}

/** AC-5: purchase → transfer of benefits and burdens; owner-builder → completion. */
export function afaBeginn(e: PlanEingabe): Datum | null {
  return e.erwerbsart === 'kauf' ? e.uebergang : e.fertigstellung
}

/** Year of completion: completion date, otherwise year of construction. */
export function fertigstellungsjahr(e: PlanEingabe): number | null {
  return e.fertigstellung ? jahrMonat(e.fertigstellung).jahr : e.baujahr
}

/** Rule 3: typified useful life. */
export function nutzungsdauer(modell: AfaModell, fertigJahr: number | null): number {
  if (modell === 'linear_3') return 33
  if (modell === 'linear_2_5') return 40
  if (modell === 'linear_2') return 50
  if (fertigJahr === null || fertigJahr >= 2023) return 33
  return fertigJahr >= 1925 ? 50 : 40
}

export type SonderPruefung =
  | { ok: true; bmgCent: number; hoechstwertCent: number; letztesJahr: number | null }
  | { ok: false; gruende: HinweisCode[]; hoechstwertCent: number | null }

/** Rule 8 / AC-15, AC-16: whether and on which basis Sonder-AfA § 7b is calculated. */
export function sonderPruefung(e: PlanEingabe, bmgCent: number, beginnJahr: number): SonderPruefung {
  const gruende: HinweisCode[] = []
  if (e.bauantrag === null) gruende.push('sonder_bauantrag_fehlt')
  if (e.wohnflaecheHundertstel === null) gruende.push('sonder_wohnflaeche_fehlt')
  const zeitraum =
    e.bauantrag === null ? null : SONDER_ZEITRAEUME.find((z) => e.bauantrag! >= z.von && e.bauantrag! <= z.bis)
  if (e.bauantrag !== null && !zeitraum) gruende.push('sonder_bauantrag_ausserhalb')

  const flaeche = e.wohnflaecheHundertstel
  const hoechstwertCent = zeitraum && flaeche !== null ? anteil(zeitraum.hoechstCentProM2, flaeche, 100) : null
  if (!zeitraum || flaeche === null) return { ok: false, gruende, hoechstwertCent }

  // BMG ÷ area > limit, without division: BMG × 100 > limit × area in hundredths.
  if (BigInt(bmgCent) * BigInt(100) > BigInt(zeitraum.grenzeCentProM2) * BigInt(flaeche)) {
    return { ok: false, gruende: ['sonder_baukosten_ueberschritten'], hoechstwertCent }
  }
  // § 52 Abs. 15a: starts after the last allowed year → no Sonder-AfA at all.
  if (zeitraum.letztesJahr !== null && beginnJahr > zeitraum.letztesJahr) {
    return { ok: false, gruende: ['sonder_nach_2026'], hoechstwertCent }
  }
  return {
    ok: true,
    bmgCent: Math.min(bmgCent, hoechstwertCent!),
    hoechstwertCent: hoechstwertCent!,
    letztesJahr: zeitraum.letztesJahr,
  }
}

// ---- The plan --------------------------------------------------------------------------------------

/**
 * AC-5 … AC-23, EC-1 … EC-7. Total for every input: returns "fehlt", "Verkauf vor AfA-Beginn"
 * or a plan. `stichtag` = today in Europe/Berlin (marks the current and planned years).
 */
export function abschreibungsplan(e: PlanEingabe, stichtag: Datum): PlanErgebnis {
  const beginn = afaBeginn(e)
  const bmg = bemessungsgrundlage(e)

  // Rule 1 / AC-22
  const fehlt: string[] = []
  if (e.afaModell === null) fehlt.push(FEHLT.afaModell)
  if (beginn === null) fehlt.push(e.erwerbsart === 'kauf' ? FEHLT.uebergang : FEHLT.fertigstellung)
  if (bmg === null) fehlt.push(e.erwerbsart === 'kauf' ? FEHLT.bmgKauf : FEHLT.bmgHerstellung)
  if (e.afaModell === null || beginn === null || bmg === null) return { art: 'fehlt', felder: fehlt }

  // EC-3
  if (e.verkaufsdatum !== null && e.verkaufsdatum < beginn) return { art: 'verkauf_vor_beginn' }

  const modell = e.afaModell
  const degressiv = modell === 'degressiv_5a'
  const start = jahrMonat(beginn)
  const verkauf = e.verkaufsdatum ? jahrMonat(e.verkaufsdatum) : null
  const nd = nutzungsdauer(modell, fertigstellungsjahr(e))
  const sonder = e.sonderAfa ? sonderPruefung(e, bmg.cent, start.jahr) : null
  const sonderAktiv = sonder?.ok === true ? sonder : null
  const fruehesterWechsel = sonderAktiv ? SONDER_JAHRE + 1 : 2

  // Rule 7: a switch year counts only inside the plan (EC-4 is decided after the loop).
  const wechselPlanjahr = degressiv && e.wechseljahr !== null ? e.wechseljahr - start.jahr + 1 : null
  const wechselGueltig = wechselPlanjahr !== null && wechselPlanjahr >= fruehesterWechsel

  const stichtagJahr = jahrMonat(stichtag).jahr
  const anteilH = e.eigentumsform === 'mit' ? e.eigenerAnteilHundertstel : null

  const zeilen: PlanZeile[] = []
  let rest = bmg.cent
  let regulaerSumme = 0
  let festbetrag: number | null = null

  for (let planjahr = 1; planjahr <= MAX_PLANJAHRE; planjahr++) {
    const jahr = start.jahr + planjahr - 1
    const verkaufsjahr = verkauf !== null && verkauf.jahr === jahr
    // Rule 2 / AC-7: start and sale month count fully.
    const ersterMonat = planjahr === 1 ? start.monat : 1
    const monate = (verkaufsjahr ? verkauf!.monat : 12) - ersterMonat + 1

    // Rule 7 / 8: fixed equal amounts after the switch, or for linear after the § 7b period.
    let linearAb = false
    if (festbetrag === null) {
      if (wechselGueltig && planjahr === wechselPlanjahr) {
        festbetrag = gleicherBetrag(rest, nd - (planjahr - 1))
        linearAb = true
      } else if (sonderAktiv && !degressiv && planjahr === SONDER_JAHRE + 1) {
        festbetrag = gleicherBetrag(rest, nd - SONDER_JAHRE)
      }
    }

    let afa: number
    if (festbetrag !== null) {
      // The last year of the remaining useful life takes the rest (rounding of the fixed amount).
      afa = planjahr >= nd && !verkaufsjahr ? rest : anteil(festbetrag, monate, 12)
    } else if (degressiv) {
      // During the § 7b years the degressive base ignores the Sonder-AfA (BMF Beispiel 7, Teil 3).
      const buchwert = sonderAktiv && planjahr <= SONDER_JAHRE ? bmg.cent - regulaerSumme : rest
      afa = anteil(buchwert, SATZ.degressiv_5a * monate, 120_000)
    } else {
      afa = anteil(bmg.cent, SATZ[modell] * monate, 120_000)
    }
    afa = Math.min(afa, rest)

    let sonderCent: number | null = null
    if (sonderAktiv && planjahr <= SONDER_JAHRE && (sonderAktiv.letztesJahr === null || jahr <= sonderAktiv.letztesJahr)) {
      sonderCent = Math.min(anteil(sonderAktiv.bmgCent, SONDER_SATZ, 10_000), rest - afa)
    }

    // Rule 4 addition: a full year whose amount rounds to 0 writes off the rest - otherwise a
    // tiny basis (e.g. 1 cent) would never end (EC-6).
    if (afa + (sonderCent ?? 0) === 0 && monate === 12 && !verkaufsjahr) afa = rest

    const summe = afa + (sonderCent ?? 0)
    rest -= summe
    regulaerSumme += afa
    const anteilCent = anteilH === null ? null : anteil(summe, anteilH, 10_000)

    zeilen.push({
      jahr,
      planjahr,
      monate,
      afaCent: afa,
      sonderCent,
      summeCent: summe,
      anlageVEuro: anlageVEuro(summe),
      restwertCent: rest,
      anteilCent,
      anteilAnlageVEuro: anteilCent === null ? null : anlageVEuro(anteilCent),
      linearAb,
      geplant: jahr > stichtagJahr,
      aktuell: jahr === stichtagJahr,
    })

    if (verkaufsjahr || rest === 0) break
  }

  // Rule 9 / AC-13: linear beats 5 % once the remaining life is below 20 years.
  let vorschlagWechseljahr: number | null = null
  if (degressiv && e.wechseljahr === null) {
    const k = Math.max(fruehesterWechsel, nd - 18)
    if (k <= zeilen.length) vorschlagWechseljahr = start.jahr + k - 1
  }

  return {
    art: 'plan',
    kopf: {
      erwerbsart: e.erwerbsart,
      afaBeginn: beginn,
      bmgCent: bmg.cent,
      bmgHerkunft: bmg.herkunft,
      afaModell: modell,
      nutzungsdauer: nd,
      sonderAfa: e.sonderAfa,
      sonderBmgCent: sonderAktiv ? sonderAktiv.bmgCent : null,
      sonderHoechstwertCent: sonder ? sonder.hoechstwertCent : null,
      bauantrag: e.bauantrag,
      wechseljahr: e.wechseljahr,
      anteilHundertstel: anteilH,
    },
    zeilen,
    bisherCent: zeilen.filter((z) => z.jahr < stichtagJahr).reduce((s, z) => s + z.summeCent, 0),
    bisherBisJahr: stichtagJahr - 1,
    vorschlagWechseljahr,
    hinweise: hinweiseErmitteln(e, start.jahr, sonder, zeilen),
  }
}

// ---- Plausibility notes (rule 11; AC-16, AC-24, AC-25, EC-4, EC-8) ---------------------------------

/** § 7 Abs. 5a: purchase contract or construction start in this window. */
const DEGRESSIV_VON = '2023-10-01'
const DEGRESSIV_BIS = '2029-09-30'

const imDegressivZeitraum = (datum: Datum) => datum >= DEGRESSIV_VON && datum <= DEGRESSIV_BIS

/** Fixed texts, in the order they are shown. Never a lock: the plan is calculated anyway. */
export const HINWEIS_TEXT: Record<HinweisCode, string> = {
  satz_3_vor_2023:
    'Linear 3 % gilt nur bei Fertigstellung ab 2023 – bei Fertigstellung vor 2023 beträgt der Satz 2 % (vor 1925: 2,5 %).',
  satz_2_vor_1925: 'Bei Fertigstellung vor 1925 beträgt der lineare Satz 2,5 %, nicht 2 %.',
  satz_2_5_ab_1925:
    'Linear 2,5 % gilt nur bei Fertigstellung vor 1925 – ab 1925 beträgt der Satz 2 % (ab 2023: 3 %).',
  degressiv_kauf:
    'Degressive AfA bei Kauf nur, wenn im Jahr der Fertigstellung gekauft wurde (Übergang) und der Kaufvertrag zwischen 01.10.2023 und 30.09.2029 liegt.',
  degressiv_herstellung:
    'Degressive AfA bei Herstellung nur, wenn der Baubeginn laut Baubeginnsanzeige zwischen 01.10.2023 und 30.09.2029 liegt – bitte Baubeginn prüfen bzw. eintragen.',
  sonder_kauf_nicht_neu:
    'Sonder-AfA § 7b bei Kauf nur, wenn bis zum Ende des Fertigstellungsjahres gekauft wurde – der Übergang liegt nicht im Jahr der Fertigstellung.',
  baujahr_abweichend: 'Baujahr und Jahr des Fertigstellungsdatums weichen voneinander ab.',
  sonder_bauantrag_fehlt: 'Bauantrag/Bauanzeige fehlt – keine Sonder-AfA § 7b berechnet.',
  sonder_wohnflaeche_fehlt: 'Wohnfläche fehlt – keine Sonder-AfA § 7b berechnet.',
  sonder_bauantrag_ausserhalb:
    'Bauantrag außerhalb der § 7b-Zeiträume (01.09.2018–31.12.2021 und 01.01.2023–30.09.2029) – keine Sonder-AfA § 7b.',
  sonder_baukosten_ueberschritten: 'Baukostenobergrenze überschritten – § 7b nicht möglich.',
  sonder_nach_2026:
    'Bei Bauantrag bis 31.12.2021 gibt es Sonder-AfA § 7b nur bis 2026 – die AfA beginnt später, keine Sonder-AfA.',
  wechsel_ausserhalb:
    'Das Wechseljahr liegt nicht mehr im Plan (nach dem Verkauf bzw. dem Planende) – der Plan bleibt durchgehend degressiv.',
  sonder_pruefung_fest:
    'WohnWerk prüft nicht, ob der Effizienzhaus-40-Standard (bei Bauantrag ab 2023) erreicht ist und die Wohnung zehn Jahre entgeltlich vermietet wird. Bei einem Verstoß wird die Sonder-AfA rückgängig gemacht.',
}

function hinweiseErmitteln(
  e: PlanEingabe,
  beginnJahr: number,
  sonder: SonderPruefung | null,
  zeilen: readonly PlanZeile[]
): HinweisCode[] {
  const codes: HinweisCode[] = []
  const fj = fertigstellungsjahr(e)
  const kauf = e.erwerbsart === 'kauf'
  const degressiv = e.afaModell === 'degressiv_5a'
  // Purchase: the AfA starts with the handover, so its year is the year of purchase.
  const nichtNeuGekauft = kauf && fj !== null && beginnJahr !== fj

  if (fj !== null) {
    if (e.afaModell === 'linear_3' && fj < 2023) codes.push('satz_3_vor_2023')
    if (e.afaModell === 'linear_2' && fj < 1925) codes.push('satz_2_vor_1925')
    if (e.afaModell === 'linear_2_5' && fj >= 1925) codes.push('satz_2_5_ab_1925')
  }
  if (degressiv && kauf && (nichtNeuGekauft || (e.kaufdatum !== null && !imDegressivZeitraum(e.kaufdatum)))) {
    codes.push('degressiv_kauf')
  }
  if (degressiv && !kauf && (e.baubeginn === null || !imDegressivZeitraum(e.baubeginn))) {
    codes.push('degressiv_herstellung')
  }
  if (e.sonderAfa && nichtNeuGekauft) codes.push('sonder_kauf_nicht_neu')
  if (e.fertigstellung !== null && e.baujahr !== null && jahrMonat(e.fertigstellung).jahr !== e.baujahr) {
    codes.push('baujahr_abweichend')
  }
  if (sonder && !sonder.ok) codes.push(...sonder.gruende)
  if (degressiv && e.wechseljahr !== null && !zeilen.some((z) => z.linearAb)) codes.push('wechsel_ausserhalb')
  if (e.sonderAfa) codes.push('sonder_pruefung_fest')
  return codes
}

/** Equal yearly amount = rest ÷ remaining years; one year or less left → the whole rest. */
function gleicherBetrag(rest: number, restjahre: number): number {
  return restjahre <= 1 ? rest : anteil(rest, 1, restjahre)
}

// ---- Display formats ----------------------------------------------------------------------------

const GANZ = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })

/** 4121 → "4.121 €"; null → "–". */
export function euroGanzText(euro: number | null): string {
  return euro === null ? '–' : `${GANZ.format(euro)} €`
}

export const HERKUNFT_TEXT: Record<BmgHerkunft, string> = {
  kostenabrechnung: 'laut Kostenabrechnung/Steuerberater',
  errechnet: 'errechnet aus Kauf & AfA',
}

/** "2026-03-15" → "03/2026". */
export function monatJahrText(datum: Datum): string {
  return `${datum.slice(5, 7)}/${datum.slice(0, 4)}`
}
