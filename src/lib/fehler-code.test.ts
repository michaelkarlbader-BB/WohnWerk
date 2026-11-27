import { describe, expect, it } from 'vitest'
import { fehlerCode } from './fehler-code'

class DatenFehler extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'DatenFehler'
  }
}

describe('fehlerCode', () => {
  it('keeps database codes and error names, never messages', () => {
    expect(fehlerCode(new DatenFehler('x', { code: 'PGRST116' }))).toBe('PGRST116')
    expect(fehlerCode(new DatenFehler('x', { code: '23514' }))).toBe('23514')
    expect(fehlerCode(new DatenFehler('x', { code: 'Geheimweg 7' }))).toBe('DatenFehler')
    expect(fehlerCode(new TypeError('Geheimweg 7'))).toBe('TypeError')
    expect(fehlerCode('Geheimweg 7')).toBe('unbekannt')
  })
})
