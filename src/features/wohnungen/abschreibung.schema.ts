// PROJ-4: form values → input of the depreciation plan (design.md → Code-Struktur). Only the
// conversion; the field rules live in wohnung.schema. A value that cannot be read right now
// (half typed, invalid) counts as missing - the tab then shows "fehlt" instead of a wrong table.
import type { PlanEingabe } from './abschreibung.rules'
import {
  bemessungAusFormular,
  geltendeFelder,
  type WohnungFormular,
} from './wohnung.schema'
import { dezimalLesen, gueltigesDatum } from '@/lib/betrag-datum.rules'

/** Readable value in whole units, null when empty; `undefined` when it cannot be read. */
function lesen(text: string, stellen: number): number | null | undefined {
  const ergebnis = dezimalLesen(text, stellen)
  return ergebnis.ok ? ergebnis.wert : undefined
}

const datum = (text: string) => (gueltigesDatum(text.trim()) ? text.trim() : null)
const jahr = (text: string) => (/^\d{4}$/.test(text.trim()) ? Number(text.trim()) : null)

/** AC-6, AC-21, AC-22: current (also unsaved) form values → plan input. */
export function planEingabeAusFormular(f: WohnungFormular): PlanEingabe {
  const g = geltendeFelder(f)
  const kostenabrechnung = lesen(f.bmgKostenabrechnung, 2)
  const flaeche = lesen(f.wohnflaeche, 2)
  const anteil = lesen(f.eigenerAnteil, 2)
  const anteilOk = typeof anteil === 'number' && anteil > 0 && anteil < 10_000

  return {
    afaModell: f.afaModell === '' ? null : f.afaModell,
    sonderAfa: f.sonderAfa,
    erwerbsart: f.erwerbsart,
    uebergang: datum(f.uebergang),
    fertigstellung: g.fertigstellung ? datum(f.fertigstellung) : null,
    baujahr: jahr(f.baujahr),
    // A half-typed cost-statement value must not fall back to the calculated basis.
    bmgErrechnetCent: kostenabrechnung === undefined ? null : bemessungAusFormular(f),
    bmgKostenabrechnungCent: kostenabrechnung ?? null,
    wohnflaecheHundertstel: typeof flaeche === 'number' && flaeche > 0 ? flaeche : null,
    bauantrag: g.bauantrag ? datum(f.bauantrag) : null,
    baubeginn: g.baubeginn ? datum(f.baubeginn) : null,
    kaufdatum: datum(f.kaufdatum),
    verkaufsdatum: datum(f.verkaufsdatum),
    wechseljahr: g.wechseljahr ? jahr(f.wechseljahr) : null,
    eigentumsform: f.eigentumsform,
    eigenerAnteilHundertstel: f.eigentumsform === 'mit' && anteilOk ? anteil : null,
  }
}
