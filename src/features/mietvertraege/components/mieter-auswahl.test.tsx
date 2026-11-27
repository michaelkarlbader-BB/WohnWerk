import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { beforeAll, describe, expect, it } from 'vitest'
import type { VertragsMieter } from '../mietvertrag.rules'
import { MieterAuswahl } from './mieter-auswahl'

// jsdom lacks what the search list (cmdk) and the popover measure with.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= () => {}
})

const ALLE: VertragsMieter[] = [
  { id: 'm1', vorname: 'Thomas', nachname: 'Müller' },
  { id: 'm2', vorname: 'Anna', nachname: 'Müller' },
  { id: 'm3', vorname: null, nachname: 'Ärger' },
  { id: 'm4', vorname: 'Zoe', nachname: 'Bauer' },
]

function Feld({ start = [], fehler }: { start?: string[]; fehler?: Record<string, string> }) {
  const [ids, setIds] = useState<string[]>(start)
  return (
    <>
      <MieterAuswahl id="mieter" alle={ALLE} gewaehlt={ids} onChange={setIds} zeilenFehler={fehler} />
      <output data-testid="ids">{ids.join(',')}</output>
    </>
  )
}

const ids = () => screen.getByTestId('ids').textContent

function oeffnen() {
  fireEvent.click(screen.getByRole('button', { name: 'Mieter hinzufügen…' }))
  return screen.getAllByRole('option').map((o) => o.textContent)
}

describe('MieterAuswahl (AC-11)', () => {
  it('offers all own tenants sorted by name, "Nachname, Vorname"', () => {
    render(<Feld />)
    expect(oeffnen()).toEqual(['Ärger', 'Bauer, Zoe', 'Müller, Anna', 'Müller, Thomas'])
  })

  it('adds tenants in the order chosen and offers each only once', () => {
    render(<Feld />)
    oeffnen()
    fireEvent.click(screen.getByRole('option', { name: 'Müller, Thomas' }))
    expect(oeffnen()).toEqual(['Ärger', 'Bauer, Zoe', 'Müller, Anna'])
    fireEvent.click(screen.getByRole('option', { name: 'Müller, Anna' }))
    expect(ids()).toBe('m1,m2')
    const zeilen = within(screen.getByRole('list', { name: 'Gewählte Mieter' })).getAllByRole('listitem')
    expect(zeilen.map((z) => z.textContent)).toEqual(['Müller, Thomas✕', 'Müller, Anna✕'])
  })

  it('removes a tenant with ✕, who is then offered again', () => {
    render(<Feld start={['m1', 'm2']} />)
    fireEvent.click(screen.getByRole('button', { name: 'Müller, Thomas entfernen' }))
    expect(ids()).toBe('m2')
    expect(oeffnen()).toContain('Müller, Thomas')
  })

  it('filters the list by the search text', () => {
    render(<Feld />)
    oeffnen()
    fireEvent.change(screen.getByPlaceholderText('Mieter suchen…'), { target: { value: 'mül' } })
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Müller, Anna', 'Müller, Thomas'])
  })

  it('shows an error under a tenant that is gone (EC-5)', () => {
    render(<Feld start={['m1', 'm2']} fehler={{ m2: 'Diesen Mieter gibt es nicht mehr.' }} />)
    const zeilen = within(screen.getByRole('list', { name: 'Gewählte Mieter' })).getAllByRole('listitem')
    expect(within(zeilen[1]).getByText('Diesen Mieter gibt es nicht mehr.')).toBeTruthy()
    expect(within(zeilen[0]).queryByText('Diesen Mieter gibt es nicht mehr.')).toBeNull()
  })

  it('points to the area "Mieter" for new tenants and disables "add" when all are chosen', () => {
    render(<Feld start={['m1', 'm2', 'm3', 'm4']} />)
    expect(screen.getByText('Neue Mieter legst du im Bereich „Mieter“ an.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Mieter hinzufügen…' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
