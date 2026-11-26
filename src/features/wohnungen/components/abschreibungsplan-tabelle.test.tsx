import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abschreibungsplan, type Plan, type PlanEingabe } from '../abschreibung.rules'
import { AbschreibungsplanTabelle } from './abschreibungsplan-tabelle'

const STICHTAG = '2026-11-26'

function plan(teil: Partial<PlanEingabe> = {}): Plan {
  const ergebnis = abschreibungsplan(
    {
      afaModell: 'linear_2',
      sonderAfa: false,
      erwerbsart: 'kauf',
      uebergang: '2020-04-15',
      fertigstellung: null,
      baujahr: 1990,
      bmgErrechnetCent: 20_000_000,
      bmgKostenabrechnungCent: null,
      wohnflaecheHundertstel: 6_000,
      bauantrag: null,
      baubeginn: null,
      kaufdatum: null,
      verkaufsdatum: null,
      wechseljahr: null,
      eigentumsform: 'allein',
      eigenerAnteilHundertstel: null,
      ...teil,
    },
    STICHTAG
  )
  if (ergebnis.art !== 'plan') throw new Error('kein Plan')
  return ergebnis
}

const tabelle = () => screen.getByRole('table', { name: 'Abschreibungsplan' })
const liste = () => screen.getByRole('list', { name: 'Abschreibungsplan' })
const tabellenZeile = (jahr: number) => within(tabelle()).getByRole('rowheader', { name: new RegExp(`^${jahr}`) }).closest('tr')!

describe('AbschreibungsplanTabelle', () => {
  const scrollIntoView = vi.fn()
  beforeEach(() => {
    scrollIntoView.mockClear()
    Element.prototype.scrollIntoView = scrollIntoView
  })
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  })

  it('AC-19: shows one row per year with all columns in German notation', () => {
    render(<AbschreibungsplanTabelle plan={plan()} />)
    const koepfe = within(tabelle()).getAllByRole('columnheader').map((th) => th.textContent)
    expect(koepfe).toEqual(['Jahr', 'Monate', 'AfA', 'Sonder-AfA § 7b', 'Summe', 'für Anlage V', 'Restwert 31.12.'])
    // 2020 from April: 9 months × 4.000 €/12 = 3.000 €; 50 years + 1 partial year
    expect(within(tabelle()).getAllByRole('rowheader')).toHaveLength(51)
    const zellen = within(tabellenZeile(2020)).getAllByRole('cell').map((td) => td.textContent)
    expect(zellen).toEqual(['9', '3.000,00 €', '–', '3.000,00 €', '3.000 €', '197.000,00 €'])
  })

  it('AC-9: the Anlage V column rounds up to whole euros', () => {
    render(<AbschreibungsplanTabelle plan={plan({ bmgErrechnetCent: 20_000_050 })} />)
    // 2 % of 200.000,50 € = 4.000,01 €
    expect(within(tabellenZeile(2021)).getAllByRole('cell')[4]).toHaveTextContent('4.001 €')
  })

  it('AC-20: highlights the current year, marks planned years and scrolls to the current year once', () => {
    const { rerender } = render(<AbschreibungsplanTabelle plan={plan()} />)
    expect(tabellenZeile(2026)).toHaveAttribute('aria-current', 'date')
    expect(tabellenZeile(2025)).not.toHaveAttribute('aria-current')
    expect(tabellenZeile(2027)).toHaveTextContent('geplant')
    expect(tabellenZeile(2026)).not.toHaveTextContent('geplant')
    expect(scrollIntoView).toHaveBeenCalled()
    const aufrufe = scrollIntoView.mock.calls.length
    rerender(<AbschreibungsplanTabelle plan={plan({ afaModell: 'linear_3' })} />)
    expect(scrollIntoView).toHaveBeenCalledTimes(aufrufe) // not again while typing
  })

  it('AC-19, EC-1: shows "bisher abgeschrieben" up to the end of the previous year', () => {
    render(<AbschreibungsplanTabelle plan={plan()} />)
    // 2020: 3.000 € + 2021–2025: 5 × 4.000 €
    expect(screen.getByText(/bisher abgeschrieben bis Ende 2025/)).toHaveTextContent('23.000,00 €')
    render(<AbschreibungsplanTabelle plan={plan({ uebergang: '2027-01-01' })} />)
    expect(screen.getAllByText(/bisher abgeschrieben bis Ende 2025/)[1]).toHaveTextContent('0,00 €')
  })

  it('AC-12: marks the switch year "ab hier linear"', () => {
    render(<AbschreibungsplanTabelle plan={plan({ afaModell: 'degressiv_5a', baujahr: 2020, wechseljahr: 2034 })} />)
    expect(tabellenZeile(2034)).toHaveTextContent('ab hier linear')
    expect(tabellenZeile(2033)).not.toHaveTextContent('ab hier linear')
  })

  it('AC-13: marks the year from which the switch to linear pays off (degressive without switch year)', () => {
    render(<AbschreibungsplanTabelle plan={plan({ afaModell: 'degressiv_5a', baujahr: 2020 })} />)
    // completed 2020 → useful life 50 → plan year 32 = 2051
    expect(tabellenZeile(2051)).toHaveTextContent('Wechsel zu linear lohnt ab hier')
    expect(tabellenZeile(2050)).not.toHaveTextContent('Wechsel zu linear lohnt')
  })

  it('AC-18: adds "mein Anteil" with its Anlage V value only with co-ownership', () => {
    const { unmount } = render(<AbschreibungsplanTabelle plan={plan()} />)
    expect(within(tabelle()).queryByRole('columnheader', { name: /mein Anteil/ })).toBeNull()
    unmount()
    render(<AbschreibungsplanTabelle plan={plan({ eigentumsform: 'mit', eigenerAnteilHundertstel: 2_500 })} />)
    expect(within(tabelle()).getByRole('columnheader', { name: 'mein Anteil (25 %)' })).toBeInTheDocument()
    const zellen = within(tabellenZeile(2021)).getAllByRole('cell').map((td) => td.textContent)
    expect(zellen.slice(-2)).toEqual(['1.000,00 €', '1.000 €'])
  })

  it('AC-23: the phone list shows year, sum, Anlage V and rest; tapping shows all values of the year', () => {
    render(<AbschreibungsplanTabelle plan={plan()} />)
    const jahr2020 = within(liste()).getByRole('button', { name: /^2020/ })
    expect(jahr2020).toHaveAttribute('aria-expanded', 'false')
    expect(within(jahr2020).getByLabelText('Summe')).toHaveTextContent('3.000,00 €')
    expect(within(jahr2020).getByLabelText('für Anlage V')).toHaveTextContent('3.000 €')
    expect(within(jahr2020).getByLabelText('Restwert 31.12.')).toHaveTextContent('197.000,00 €')
    expect(within(liste()).queryByText('Monate')).toBeNull()

    fireEvent.click(jahr2020)
    expect(jahr2020).toHaveAttribute('aria-expanded', 'true')
    const details = jahr2020.parentElement!.querySelector('dl')!
    expect(within(details).getByText('Monate').nextElementSibling).toHaveTextContent('9')
    expect(within(details).getByText('Sonder-AfA § 7b').nextElementSibling).toHaveTextContent('–')

    fireEvent.click(jahr2020)
    expect(jahr2020).toHaveAttribute('aria-expanded', 'false')
    expect(within(liste()).getByRole('button', { name: /^2026/ })).toHaveAttribute('aria-current', 'date')
  })
})
