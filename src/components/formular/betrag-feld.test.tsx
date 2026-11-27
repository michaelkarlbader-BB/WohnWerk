import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { BetragFeld } from './betrag-feld'

function Feld({ start = '', stellen, fest, onBlur }: { start?: string; stellen?: number; fest?: boolean; onBlur?: () => void }) {
  const [wert, setWert] = useState(start)
  return (
    <label>
      Kaufpreis
      <BetragFeld value={wert} onChange={setWert} stellen={stellen} fest={fest} onBlur={onBlur} />
    </label>
  )
}

const feld = () => screen.getByLabelText('Kaufpreis') as HTMLInputElement

describe('BetragFeld', () => {
  it('offers the decimal keyboard and keeps typing free', () => {
    render(<Feld />)
    expect(feld()).toHaveAttribute('inputmode', 'decimal')
    fireEvent.change(feld(), { target: { value: '1234,5' } })
    expect(feld().value).toBe('1234,5')
  })

  it('shows a money amount in German notation on leaving the field (AC-19)', () => {
    render(<Feld />)
    fireEvent.change(feld(), { target: { value: '1234,5' } })
    fireEvent.blur(feld())
    expect(feld().value).toBe('1.234,50')
  })

  it('shows only the needed places for areas', () => {
    render(<Feld fest={false} />)
    fireEvent.change(feld(), { target: { value: '62,50' } })
    fireEvent.blur(feld())
    expect(feld().value).toBe('62,5')
  })

  it('leaves invalid input untouched for the schema to report (AC-20)', () => {
    render(<Feld />)
    for (const eingabe of ['62,125', '-5', 'abc']) {
      fireEvent.change(feld(), { target: { value: eingabe } })
      fireEvent.blur(feld())
      expect(feld().value).toBe(eingabe)
    }
  })

  it('keeps an empty field empty and still reports leaving it', () => {
    const verlassen = vi.fn()
    render(<Feld onBlur={verlassen} />)
    fireEvent.blur(feld())
    expect(feld().value).toBe('')
    expect(verlassen).toHaveBeenCalledTimes(1)
  })

  it('formats one decimal place for rooms', () => {
    render(<Feld stellen={1} fest={false} />)
    fireEvent.change(feld(), { target: { value: '2,5' } })
    fireEvent.blur(feld())
    expect(feld().value).toBe('2,5')
  })
})
