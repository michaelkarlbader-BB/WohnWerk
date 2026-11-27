import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RahmenKontext } from '@/components/rahmen/rahmen-kontext'
import type { VertragsZeile } from '../mietvertrag.rules'

const h = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }))

vi.mock('next/navigation', () => ({
  usePathname: () => '/wohnungen/w1',
  useRouter: () => ({ push: h.push, refresh: h.refresh }),
}))

import { VertraegeRegister } from './vertraege-register'

const ZEILEN: VertragsZeile[] = [
  { id: 'v2', wohnung: 'WE 03', mieter: 'Müller, Thomas; Müller, Anna', zeitraum: '01.01.2024 – unbefristet', kaltmieteCent: 80000, status: 'aktiv' },
  { id: 'v1', wohnung: 'WE 03', mieter: 'Kaiser', zeitraum: '01.01.2020 – 31.12.2023', kaltmieteCent: 70000, status: 'beendet' },
]

function aufbauen(element: React.ReactNode) {
  return render(<RahmenKontext abmelden={async () => {}}>{element}</RahmenKontext>)
}

beforeEach(() => {
  h.push.mockReset()
})

describe('VertraegeRegister – apartment (AC-28)', () => {
  it('lists tenants, rental period, base rent and status in the given order (newest first)', () => {
    aufbauen(<VertraegeRegister variante="wohnung" wohnungId="w1" zeilen={ZEILEN} />)
    const tabelle = screen.getByRole('table', { name: 'Verträge' })
    expect(within(tabelle).getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Mieter',
      'Vermietungszeitraum',
      'Kaltmiete/Monat',
      'Status',
    ])
    const zeilen = within(tabelle).getAllByRole('row').slice(1)
    expect(zeilen.map((z) => within(z).getAllByRole('cell').map((td) => td.textContent))).toEqual([
      ['Müller, Thomas; Müller, Anna', '01.01.2024 – unbefristet', '800,00 €', 'aktiv'],
      ['Kaiser', '01.01.2020 – 31.12.2023', '700,00 €', 'beendet'],
    ])
    expect(zeilen[1].className).toContain('text-muted-foreground')
  })

  it('opens a lease through the protected link and offers a new lease for this apartment', () => {
    aufbauen(<VertraegeRegister variante="wohnung" wohnungId="w1" zeilen={ZEILEN} />)
    const tabelle = screen.getByRole('table', { name: 'Verträge' })
    const link = within(tabelle).getByRole('link', { name: 'Kaiser' })
    expect(link.getAttribute('href')).toBe('/mietvertraege/v1')
    fireEvent.click(link)
    expect(h.push).toHaveBeenCalledWith('/mietvertraege/v1')
    expect(screen.getByRole('link', { name: 'Neuer Mietvertrag…' }).getAttribute('href')).toBe('/mietvertraege/neu?wohnung=w1')
  })

  it('shows a grey hint and the button when there is no lease yet', () => {
    aufbauen(<VertraegeRegister variante="wohnung" wohnungId="w1" zeilen={[]} />)
    expect(screen.getByText('Noch keine Mietverträge.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Neuer Mietvertrag…' })).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('shows cards with the same data on the phone', () => {
    aufbauen(<VertraegeRegister variante="wohnung" wohnungId="w1" zeilen={ZEILEN} />)
    const karten = within(screen.getByRole('list', { name: 'Verträge' })).getAllByRole('link')
    expect(karten.map((k) => k.textContent)).toEqual([
      'Müller, Thomas; Müller, Anna01.01.2024 – unbefristet800,00 € · aktiv',
      'Kaiser01.01.2020 – 31.12.2023700,00 € · beendet',
    ])
  })
})

describe('VertraegeRegister – tenant (AC-31)', () => {
  it('lists apartment, rental period and status without base rent or "new" button', () => {
    aufbauen(<VertraegeRegister variante="mieter" zeilen={ZEILEN} />)
    const tabelle = screen.getByRole('table', { name: 'Verträge' })
    expect(within(tabelle).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Wohnung', 'Vermietungszeitraum', 'Status'])
    expect(within(tabelle).getAllByRole('link', { name: 'WE 03' })[0].getAttribute('href')).toBe('/mietvertraege/v2')
    expect(screen.queryByRole('link', { name: 'Neuer Mietvertrag…' })).toBeNull()
  })

  it('shows only the hint when the tenant has no lease', () => {
    aufbauen(<VertraegeRegister variante="mieter" zeilen={[]} />)
    expect(screen.getByText('Noch keine Mietverträge.')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
