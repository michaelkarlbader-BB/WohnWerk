'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { InhaltHinweis } from '@/components/rahmen/inhalt-meldungen'
import { useRahmen, useRahmenBereich, useRahmenLaden } from '@/components/rahmen/rahmen-kontext'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { wohnungLoeschen } from '../wohnung.actions'
import {
  anschriftText,
  anzahlText,
  flaecheText,
  listeSortieren,
  listenZeile,
  sichtbareZeilen,
  type ListenVertrag,
  type ListenWohnung,
  type ListenZeile,
  type Richtung,
  type Sortierspalte,
} from '../wohnung.rules'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { loeschFrage } from './rueckfrage'
import { euroText } from '@/lib/betrag-datum.rules'

const SPALTEN: readonly { spalte: Sortierspalte; titel: string; zahl?: boolean }[] = [
  { spalte: 'bezeichnung', titel: 'Bezeichnung' },
  { spalte: 'anschrift', titel: 'Anschrift' },
  { spalte: 'wohnflaeche', titel: 'Wohnfläche', zahl: true },
  { spalte: 'hausgeld', titel: 'Hausgeld/Monat', zahl: true },
  { spalte: 'mieter', titel: 'Mieter' },
  { spalte: 'gesamtmiete', titel: 'Gesamtmiete/Monat', zahl: true },
  { spalte: 'hinweis', titel: 'Hinweis' },
]

const detailPfad = (id: string) => `/wohnungen/${id}`

/** PROJ-6 AC-29. */
const MELDUNG_HAT_VERTRAEGE =
  'Die Wohnung hat Mietverträge und kann nicht gelöscht werden. Verkaufte Wohnungen bitte als verkauft markieren.'

type WohnungenListeProps = {
  wohnungen: ListenWohnung[]
  /** Today in Europe/Berlin, from the server. */
  stichtag: string
  /** PROJ-6 AC-27: active lease per apartment id, supplied by the route; missing = "–". */
  vertraege?: Record<string, ListenVertrag>
}

/** List of the area "Wohnungen" (AC-1 – AC-6, AC-31). */
export function WohnungenListe({ wohnungen, stichtag, vertraege }: WohnungenListeProps) {
  const router = useRouter()
  const { navigieren, bestaetigen } = useRahmen()
  const [sortierung, setSortierung] = useState<{ spalte: Sortierspalte; richtung: Richtung }>({
    spalte: 'bezeichnung',
    richtung: 'auf',
  })
  const [verkaufteAnzeigen, setVerkaufteAnzeigen] = useState(false)
  const [markiert, setMarkiert] = useState<string | null>(null)
  const [loeschenOffen, setLoeschenOffen] = useState(false)
  const [fehlerOffen, setFehlerOffen] = useState(false)
  const [hatVertraegeOffen, setHatVertraegeOffen] = useState(false)
  const [aktualisiert, aktualisieren] = useTransition()
  useRahmenLaden(aktualisiert)

  const zeilen = useMemo(() => {
    const alle = wohnungen.map((w) => listenZeile(w, stichtag, vertraege?.[w.id]))
    return listeSortieren(sichtbareZeilen(alle, verkaufteAnzeigen), sortierung.spalte, sortierung.richtung)
  }, [wohnungen, stichtag, vertraege, verkaufteAnzeigen, sortierung])

  // A selection that is no longer shown (hidden as sold, deleted elsewhere) does not count.
  const auswahl = zeilen.find((z) => z.id === markiert) ?? null

  async function loeschen(zeile: ListenZeile) {
    setLoeschenOffen(false)
    const ergebnis = await wohnungLoeschen(zeile.id)
    if (ergebnis.ok) {
      setMarkiert(null)
      bestaetigen('Wohnung gelöscht.')
      aktualisieren(() => router.refresh())
    } else if (ergebnis.code === 'nicht_angemeldet') {
      router.push('/anmelden?weiter=%2Fwohnungen')
    } else if (ergebnis.code === 'hat_vertraege') {
      // AC-29: refused, nothing changed - no reload, the row stays.
      setHatVertraegeOffen(true)
    } else {
      setFehlerOffen(true)
    }
  }

  useRahmenBereich({
    aktionen: {
      neu: { ausfuehren: () => navigieren('/wohnungen/neu'), verfuegbar: true },
      bearbeiten: {
        ausfuehren: () => {
          if (auswahl) navigieren(detailPfad(auswahl.id))
        },
        verfuegbar: auswahl !== null,
      },
      loeschen: { ausfuehren: () => setLoeschenOffen(true), verfuegbar: auswahl !== null },
      aktualisieren: { ausfuehren: () => aktualisieren(() => router.refresh()), verfuegbar: true },
    },
    anzahl: anzahlText(zeilen.length),
  })

  const dialoge = (
    <>
      <Rueckfrage
        offen={loeschenOffen && auswahl !== null}
        titel="Wohnung löschen"
        bestaetigen="Löschen"
        destruktiv
        onBestaetigen={() => auswahl && loeschen(auswahl)}
        onAbbrechen={() => setLoeschenOffen(false)}
      >
        <p>{auswahl ? loeschFrage(auswahl.bezeichnung) : ''}</p>
      </Rueckfrage>
      <Rueckfrage
        offen={fehlerOffen}
        titel="Fehler"
        bestaetigen="OK"
        abbrechen={null}
        onBestaetigen={() => setFehlerOffen(false)}
        onAbbrechen={() => setFehlerOffen(false)}
      >
        <p>Löschen hat nicht geklappt. Bitte versuche es erneut.</p>
      </Rueckfrage>
      <Rueckfrage
        offen={hatVertraegeOffen}
        titel="Wohnung löschen"
        bestaetigen="OK"
        abbrechen={null}
        onBestaetigen={() => setHatVertraegeOffen(false)}
        onAbbrechen={() => setHatVertraegeOffen(false)}
      >
        <p>{MELDUNG_HAT_VERTRAEGE}</p>
      </Rueckfrage>
    </>
  )

  if (wohnungen.length === 0) {
    return (
      <InhaltHinweis>
        <p>Noch keine Wohnungen erfasst</p>
        <Button type="button" variant="outline" onClick={() => navigieren('/wohnungen/neu')}>
          Neue Wohnung…
        </Button>
      </InhaltHinweis>
    )
  }

  function sortieren(spalte: Sortierspalte) {
    setSortierung((alt) => ({
      spalte,
      richtung: alt.spalte === spalte && alt.richtung === 'auf' ? 'ab' : 'auf',
    }))
  }

  return (
    <div className="space-y-3 p-3 md:p-4">
      {/* BUG-5: the whole 44 px row is the target on the phone (PROJ-2 AC-26), not just the 24 px switch. */}
      <Label className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
        <Switch id="verkaufte-anzeigen" checked={verkaufteAnzeigen} onCheckedChange={setVerkaufteAnzeigen} />
        Verkaufte anzeigen
      </Label>

      {zeilen.length === 0 ? (
        <p className="text-muted-foreground">Keine aktiven Wohnungen – verkaufte zeigt „Verkaufte anzeigen“.</p>
      ) : (
        <>
          {/* Desktop and tablet: table (AC-2) */}
          <div className="edge-sunken hidden overflow-x-auto bg-field p-0.5 md:block">
            <table className="w-full border-collapse" aria-label="Wohnungen">
              <thead>
                <tr>
                  {SPALTEN.map(({ spalte, titel, zahl }) => {
                    const aktiv = sortierung.spalte === spalte
                    return (
                      <th
                        key={spalte}
                        scope="col"
                        aria-sort={aktiv ? (sortierung.richtung === 'auf' ? 'ascending' : 'descending') : 'none'}
                        className="p-0 font-bold"
                      >
                        <button
                          type="button"
                          onClick={() => sortieren(spalte)}
                          className={cn(
                            'edge-raised flex h-[23px] w-full items-center gap-1 bg-background px-2 font-bold',
                            zahl ? 'justify-end' : 'justify-start'
                          )}
                        >
                          {titel}
                          {aktiv && <span aria-hidden="true">{sortierung.richtung === 'auf' ? '▲' : '▼'}</span>}
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {zeilen.map((z) => {
                  const gewaehlt = z.id === auswahl?.id
                  return (
                    <tr
                      key={z.id}
                      tabIndex={0}
                      aria-selected={gewaehlt}
                      onClick={() => setMarkiert(z.id)}
                      onDoubleClick={() => navigieren(detailPfad(z.id))}
                      onKeyDown={(ereignis) => {
                        if (ereignis.key === 'Enter') navigieren(detailPfad(z.id))
                        if (ereignis.key === ' ') {
                          ereignis.preventDefault()
                          setMarkiert(z.id)
                        }
                      }}
                      onFocus={() => setMarkiert(z.id)}
                      className={cn(
                        'cursor-default even:bg-muted/40 [&>td]:border [&>td]:border-border [&>td]:px-2 [&>td]:py-0.5',
                        z.verkauft && 'text-muted-foreground',
                        gewaehlt && 'auswahl-primaer even:bg-primary'
                      )}
                    >
                      <td>{z.bezeichnung}</td>
                      <td>{anschriftText(z)}</td>
                      <td className="zahl">{flaecheText(z.wohnflaecheHundertstel)}</td>
                      <td className="zahl">{euroText(z.aktuellesHausgeldCent)}</td>
                      <td>{z.mieter ?? '–'}</td>
                      <td className="zahl">{euroText(z.gesamtmieteCent)}</td>
                      <td>{z.hinweis}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Phone: cards (AC-5) */}
          <ul className="grid gap-2 md:hidden" aria-label="Wohnungen">
            {zeilen.map((z) => (
              <li key={z.id}>
                <button
                  type="button"
                  onClick={() => navigieren(detailPfad(z.id))}
                  className={cn(
                    'edge-raised block min-h-11 w-full bg-background p-3 text-left',
                    z.verkauft && 'text-muted-foreground'
                  )}
                >
                  <span className="block font-bold">{z.bezeichnung}</span>
                  <span className="block">{anschriftText(z)}</span>
                  {z.mieter && <span className="block">{z.mieter}</span>}
                  {z.hinweis && <span className="block text-muted-foreground">{z.hinweis}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {dialoge}
    </div>
  )
}
