import { describe, expect, it } from 'vitest'
import {
  anrufZiel,
  anzahlText,
  anzeigeName,
  HINWEIS_EHEMALIG,
  listenZeilen,
  listeSortieren,
  LOESCHEN_HAT_VERTRAEGE,
  loeschFrage,
  namensSchluessel,
  sichtbareZeilen,
  type ListenMieter,
} from './mieter.rules'

function m(id: string, nachname: string, vorname: string | null = null, telefon: string | null = null, email: string | null = null): ListenMieter {
  return { id, nachname, vorname, telefon, email }
}

describe('anzeigeName (AC-2, AC-9, EC-4)', () => {
  it('shows "Nachname, Vorname"', () => {
    expect(anzeigeName({ vorname: 'Thomas', nachname: 'Müller' })).toBe('Müller, Thomas')
  })

  it('shows only the last name without a first name', () => {
    expect(anzeigeName({ vorname: null, nachname: 'Müller' })).toBe('Müller')
    expect(anzeigeName({ vorname: '  ', nachname: 'Müller' })).toBe('Müller')
  })

  it('keeps umlauts, accents, hyphens and apostrophes unchanged (EC-6)', () => {
    expect(anzeigeName({ vorname: "D'Angelo", nachname: 'Groß-Özdemir' })).toBe("Groß-Özdemir, D'Angelo")
  })
})

describe('namensSchluessel (AC-8)', () => {
  it('ignores upper/lower case and spaces at the edges', () => {
    expect(namensSchluessel({ vorname: ' thomas ', nachname: 'MÜLLER ' })).toBe(
      namensSchluessel({ vorname: 'Thomas', nachname: 'Müller' }),
    )
  })

  it('tells first and last name apart', () => {
    expect(namensSchluessel({ vorname: 'Müller', nachname: 'Thomas' })).not.toBe(
      namensSchluessel({ vorname: 'Thomas', nachname: 'Müller' }),
    )
  })

  it('treats a missing first name as empty', () => {
    expect(namensSchluessel({ vorname: null, nachname: 'Müller' })).toBe('|müller')
    expect(namensSchluessel({ vorname: 'Thomas', nachname: 'Müller' })).toBe('thomas|müller')
  })
})

describe('texts', () => {
  it('counts tenants in the status bar (AC-3)', () => {
    expect(anzahlText(1)).toBe('1 Mieter')
    expect(anzahlText(12)).toBe('12 Mieter')
  })

  it('asks before deleting with the display name (AC-17)', () => {
    expect(loeschFrage({ vorname: 'Thomas', nachname: 'Müller' })).toBe('Mieter Müller, Thomas endgültig löschen?')
  })

  it('refuses deleting a tenant with a lease with the exact text (PROJ-6 AC-32)', () => {
    expect(LOESCHEN_HAT_VERTRAEGE).toBe('Der Mieter ist einem Mietvertrag zugeordnet und kann nicht gelöscht werden.')
  })

  it('marks a former tenant with "ehemalig" (PROJ-6 AC-30)', () => {
    expect(HINWEIS_EHEMALIG).toBe('ehemalig')
  })
})

describe('anrufZiel (AC-4)', () => {
  it('keeps only "+" and digits', () => {
    expect(anrufZiel('+49 89 / 123-45')).toBe('tel:+498912345')
    expect(anrufZiel('0171 2345678')).toBe('tel:01712345678')
  })

  it('drops the "(0)" after a country code, because it is not dialled from abroad (BUG-1)', () => {
    expect(anrufZiel('+49 (0)89 / 123-45')).toBe('tel:+498912345')
    expect(anrufZiel('+49 (0) 89 123456')).toBe('tel:+4989123456')
    expect(anrufZiel('+49( 0 )171 2345678')).toBe('tel:+491712345678')
    expect(anrufZiel('0049 (0)89 123456')).toBe('tel:004989123456')
  })

  it('keeps the 0 of a number without country code and any other bracket', () => {
    expect(anrufZiel('(0)89 123456')).toBe('tel:089123456')
    expect(anrufZiel('(089) 123456')).toBe('tel:089123456')
    expect(anrufZiel('+1 (212) 555-0100')).toBe('tel:+12125550100')
    expect(anrufZiel('+39 06 1234')).toBe('tel:+39061234')
  })

  it('drops a "+" that is not the first sign', () => {
    expect(anrufZiel('0049+89')).toBe('tel:004989')
  })

  it('gives no target without a digit', () => {
    expect(anrufZiel(null)).toBeNull()
    expect(anrufZiel('')).toBeNull()
    expect(anrufZiel('+ / -')).toBeNull()
  })
})

describe('listeSortieren (AC-2, EC-4, EC-6)', () => {
  const liste = [
    m('1', 'Zander', 'Anna', '0171', null),
    m('2', 'Äbt', 'Bernd', null, 'b@x.de'),
    m('3', 'adler', 'Carla', '089', 'c@x.de'),
    m('4', 'Müller', null, null, 'a@x.de'),
  ]

  it('sorts by name in German order, Ä next to A, case ignored', () => {
    expect(listeSortieren(liste, 'name', 'auf').map((z) => z.id)).toEqual(['2', '3', '4', '1'])
    expect(listeSortieren(liste, 'name', 'ab').map((z) => z.id)).toEqual(['1', '4', '3', '2'])
  })

  it('keeps empty phone numbers at the end in both directions', () => {
    expect(listeSortieren(liste, 'telefon', 'auf').map((z) => z.id)).toEqual(['1', '3', '2', '4'])
    expect(listeSortieren(liste, 'telefon', 'ab').map((z) => z.id)).toEqual(['3', '1', '2', '4'])
  })

  it('keeps empty e-mail addresses at the end in both directions', () => {
    expect(listeSortieren(liste, 'email', 'auf').map((z) => z.id)).toEqual(['4', '2', '3', '1'])
    expect(listeSortieren(liste, 'email', 'ab').map((z) => z.id)).toEqual(['3', '2', '4', '1'])
  })

  it('orders equal names by ID so the order never jumps', () => {
    const gleich = [m('b', 'Müller', 'Thomas'), m('a', 'Müller', 'Thomas')]
    expect(listeSortieren(gleich, 'name', 'auf').map((z) => z.id)).toEqual(['a', 'b'])
  })

  it('does not change the given list', () => {
    const kopie = [...liste]
    listeSortieren(liste, 'name', 'ab')
    expect(liste).toEqual(kopie)
  })
})

describe('listenZeilen and sichtbareZeilen (PROJ-6 AC-30)', () => {
  const mieter = [m('1', 'Aktiv'), m('2', 'Ehemalig'), m('3', 'Ohne')]
  const angaben = {
    '1': { wohnung: 'Whg 2; Whg 10', ehemalig: false },
    '2': { wohnung: null, ehemalig: true },
  }

  it('adds the lease facts; a tenant without an entry has no apartment and is not former', () => {
    expect(listenZeilen(mieter, angaben).map(({ id, wohnung, ehemalig }) => ({ id, wohnung, ehemalig }))).toEqual([
      { id: '1', wohnung: 'Whg 2; Whg 10', ehemalig: false },
      { id: '2', wohnung: null, ehemalig: true },
      { id: '3', wohnung: null, ehemalig: false },
    ])
  })

  it('treats every tenant as without a lease when no facts are given', () => {
    expect(listenZeilen(mieter).every((z) => z.wohnung === null && !z.ehemalig)).toBe(true)
  })

  it('does not read inherited keys as lease facts', () => {
    expect(listenZeilen([m('constructor', 'Proto')], {})[0]).toMatchObject({ wohnung: null, ehemalig: false })
  })

  it('hides former tenants by default and shows them with the switch; tenants without a lease always', () => {
    const zeilen = listenZeilen(mieter, angaben)
    expect(sichtbareZeilen(zeilen, false).map((z) => z.id)).toEqual(['1', '3'])
    expect(sichtbareZeilen(zeilen, true).map((z) => z.id)).toEqual(['1', '2', '3'])
  })
})

describe('listeSortieren by apartment (PROJ-6 AC-30)', () => {
  const zeilen = listenZeilen(
    [m('1', 'A'), m('2', 'B'), m('3', 'C'), m('4', 'D')],
    {
      '1': { wohnung: 'Whg 10', ehemalig: false },
      '2': { wohnung: 'Whg 2', ehemalig: false },
      '4': { wohnung: 'äußere Whg', ehemalig: false },
    },
  )

  it('sorts in German order with natural numbers, empty apartments at the end in both directions', () => {
    expect(listeSortieren(zeilen, 'wohnung', 'auf').map((z) => z.id)).toEqual(['4', '2', '1', '3'])
    expect(listeSortieren(zeilen, 'wohnung', 'ab').map((z) => z.id)).toEqual(['1', '2', '4', '3'])
  })
})
