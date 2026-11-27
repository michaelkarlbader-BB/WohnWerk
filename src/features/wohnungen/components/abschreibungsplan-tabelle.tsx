'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { euroGanzText, type Plan, type PlanZeile } from '../abschreibung.rules'
import { prozentText } from '../wohnung.rules'
import { euroText } from '@/lib/betrag-datum.rules'

const KOPF = '[&>th]:edge-raised [&>th]:whitespace-nowrap [&>th]:bg-background [&>th]:px-2 [&>th]:font-bold'

/** AC-20: current year highlighted (primary), planned years muted; zebra stripes otherwise. */
function zeilenStil(z: PlanZeile) {
  return cn(
    '[&>td]:border [&>td]:border-border [&>td]:px-2 [&>td]:py-0.5',
    z.aktuell ? 'bg-primary-subtle font-bold' : 'even:bg-muted/40',
    z.geplant && 'text-muted-foreground'
  )
}

function Kennzeichen({ zeile, vorschlag }: { zeile: PlanZeile; vorschlag: number | null }) {
  return (
    <>
      {zeile.linearAb && <span className="ml-2 whitespace-nowrap text-xs font-normal">ab hier linear</span>}
      {zeile.jahr === vorschlag && (
        <span className="ml-2 whitespace-nowrap text-xs font-normal">Wechsel zu linear lohnt ab hier</span>
      )}
      {zeile.geplant && <span className="ml-2 text-xs font-normal">geplant</span>}
    </>
  )
}

const sonderText = (cent: number | null) => (cent === null ? '–' : euroText(cent))

type Wert = { titel: string; text: (z: PlanZeile) => string }

/** All values of one year, in the order of the wide table (AC-19, AC-18). */
function alleWerte(plan: Plan): Wert[] {
  const werte: Wert[] = [
    { titel: 'Monate', text: (z) => String(z.monate) },
    { titel: 'AfA', text: (z) => euroText(z.afaCent) },
    { titel: 'Sonder-AfA § 7b', text: (z) => sonderText(z.sonderCent) },
    { titel: 'Summe', text: (z) => euroText(z.summeCent) },
    { titel: 'für Anlage V', text: (z) => euroGanzText(z.anlageVEuro) },
    { titel: 'Restwert 31.12.', text: (z) => euroText(z.restwertCent) },
  ]
  if (plan.kopf.anteilHundertstel !== null) {
    werte.push(
      { titel: `mein Anteil (${prozentText(plan.kopf.anteilHundertstel)})`, text: (z) => euroText(z.anteilCent) },
      { titel: 'mein Anteil für Anlage V', text: (z) => euroGanzText(z.anteilAnlageVEuro) }
    )
  }
  return werte
}

/** Phone (below md, AC-23): year · sum · Anlage V · rest; tapping a year shows all its values. */
function PlanListe({ plan, aktuellRef }: { plan: Plan; aktuellRef: (el: HTMLElement | null) => void }) {
  const [offen, setOffen] = useState<number | null>(null)
  const werte = alleWerte(plan)
  return (
    <ul aria-label="Abschreibungsplan" className="edge-sunken bg-field p-0.5 md:hidden">
      {plan.zeilen.map((z) => {
        const aufgeklappt = offen === z.jahr
        return (
          <li key={z.jahr} ref={z.aktuell ? aktuellRef : undefined} className={cn('border-b border-border', zeilenStil(z))}>
            <button
              type="button"
              aria-expanded={aufgeklappt}
              aria-current={z.aktuell ? 'date' : undefined}
              onClick={() => setOffen(aufgeklappt ? null : z.jahr)}
              className="grid min-h-11 w-full grid-cols-[4rem_1fr] items-center gap-x-2 px-2 py-1 text-left"
            >
              <span className="font-bold">
                {z.jahr}
                <Kennzeichen zeile={z} vorschlag={plan.vorschlagWechseljahr} />
              </span>
              <span className="zahl grid grid-cols-3 gap-1 text-right">
                <span aria-label="Summe">{euroText(z.summeCent)}</span>
                <span aria-label="für Anlage V">{euroGanzText(z.anlageVEuro)}</span>
                <span aria-label="Restwert 31.12.">{euroText(z.restwertCent)}</span>
              </span>
            </button>
            {aufgeklappt && (
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 px-2 pb-2">
                {werte.map((w) => (
                  <div key={w.titel} className="contents">
                    <dt>{w.titel}</dt>
                    <dd className="zahl text-right">{w.text(z)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** AC-18 – AC-20, AC-23, EC-1: the plan as a table (from md) or a tappable list (phone). */
export function AbschreibungsplanTabelle({ plan }: { plan: Plan }) {
  const werte = alleWerte(plan)
  const aktuelle = useRef<HTMLElement[]>([])
  const merken = (el: HTMLElement | null) => {
    if (el && !aktuelle.current.includes(el)) aktuelle.current.push(el)
  }

  // AC-20: bring the current year into view once when the plan is first shown - not again while typing.
  useEffect(() => {
    for (const el of aktuelle.current) el.scrollIntoView?.({ block: 'nearest' })
  }, [])

  return (
    <div className="grid gap-2">
      <div className="edge-sunken hidden max-h-[28rem] overflow-auto bg-field p-0.5 md:block">
        <table className="w-full border-collapse" aria-label="Abschreibungsplan">
          <thead className="sticky top-0">
            <tr className={KOPF}>
              <th scope="col" className="text-left">
                Jahr
              </th>
              {werte.map((w) => (
                <th key={w.titel} scope="col" className="text-right">
                  {w.titel}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.zeilen.map((z) => (
              <tr
                key={z.jahr}
                ref={z.aktuell ? merken : undefined}
                aria-current={z.aktuell ? 'date' : undefined}
                className={zeilenStil(z)}
              >
                <th scope="row" className="whitespace-nowrap border border-border px-2 py-0.5 text-left">
                  {z.jahr}
                  <Kennzeichen zeile={z} vorschlag={plan.vorschlagWechseljahr} />
                </th>
                {werte.map((w) => (
                  <td key={w.titel} className="zahl text-right whitespace-nowrap">
                    {w.text(z)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PlanListe plan={plan} aktuellRef={merken} />
      <p>
        bisher abgeschrieben bis Ende {plan.bisherBisJahr}: <span className="zahl font-bold">{euroText(plan.bisherCent)}</span>
      </p>
    </div>
  )
}
