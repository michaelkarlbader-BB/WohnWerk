import { describe, expect, it } from 'vitest'
import { datumText, dezimalLesen, dezimalText, euroText, gueltigesDatum, heuteBerlin } from './betrag-datum.rules'

describe('German decimals', () => {
  it('reads German notation into whole units without floating point', () => {
    expect(dezimalLesen('1.234,56', 2)).toEqual({ ok: true, wert: 123456 })
    expect(dezimalLesen('1234,5', 2)).toEqual({ ok: true, wert: 123450 })
    expect(dezimalLesen(' 62 ', 2)).toEqual({ ok: true, wert: 6200 })
    expect(dezimalLesen('0,29', 2)).toEqual({ ok: true, wert: 29 }) // 0.29 * 100 = 28.999… in floats
    expect(dezimalLesen('2,5', 1)).toEqual({ ok: true, wert: 25 })
    expect(dezimalLesen('', 2)).toEqual({ ok: true, wert: null })
  })

  it('rejects wrong formats, too many decimals and negative values', () => {
    expect(dezimalLesen('1,234.56', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('12.34', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('abc', 2)).toEqual({ ok: false, fehler: 'format' })
    expect(dezimalLesen('1,234', 2)).toEqual({ ok: false, fehler: 'stellen' })
    expect(dezimalLesen('-5', 2)).toEqual({ ok: false, fehler: 'negativ' })
  })

  it('writes whole units back as German text', () => {
    expect(dezimalText(123456, 2)).toBe('1.234,56')
    expect(dezimalText(6250, 2, false)).toBe('62,5')
    expect(dezimalText(25, 1, false)).toBe('2,5')
    expect(dezimalText(null, 2)).toBe('')
  })
})

describe('heuteBerlin', () => {
  it('uses the Berlin calendar day shortly after midnight (server in UTC)', () => {
    // 23:30 UTC on 21 Nov = 00:30 on 22 Nov in Berlin (CET, UTC+1)
    expect(heuteBerlin(new Date('2026-11-21T23:30:00Z'))).toBe('2026-11-22')
  })

  it('respects summer time (UTC+2)', () => {
    expect(heuteBerlin(new Date('2026-06-30T22:10:00Z'))).toBe('2026-07-01')
    expect(heuteBerlin(new Date('2026-06-30T21:50:00Z'))).toBe('2026-06-30')
  })
})

describe('display formats', () => {
  it('formats money in German with two decimals', () => {
    expect(euroText(123456)).toBe('1.234,56 €')
    expect(euroText(0)).toBe('0,00 €')
    expect(euroText(null)).toBe('–')
  })

  it('formats dates', () => {
    expect(datumText('2026-01-05')).toBe('05.01.2026')
    expect(datumText(null)).toBe('–')
  })
})

describe('gueltigesDatum', () => {
  it('accepts real calendar dates only', () => {
    expect(gueltigesDatum('2024-02-29')).toBe(true)
    expect(gueltigesDatum('2023-02-29')).toBe(false)
    expect(gueltigesDatum('2026-13-01')).toBe(false)
    expect(gueltigesDatum('1.1.2026')).toBe(false)
  })
})
