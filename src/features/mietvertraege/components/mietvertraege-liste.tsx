'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { InhaltHinweis } from '@/components/rahmen/inhalt-meldungen'
import { useRahmen, useRahmenBereich, useRahmenLaden } from '@/components/rahmen/rahmen-kontext'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { datumText, euroText } from '@/lib/betrag-datum.rules'
import { cn } from '@/lib/utils'
import { mietvertragLoeschen } from '../mietvertrag.actions'
import {
  anzahlText,
  listeSortieren,
  listenZeile,
  loeschFrage,
  MELDUNG_GELOESCHT,
  sichtbareZeilen,
  STATUS_TEXT,
  type ListenZeile,
  type Richtung,
  type Sortierspalte,
  type VertragUebersicht,
} from '../mietvertrag.rules'

const SPALTEN: readonly { spalte: Sortierspalte; titel: string; zahl?: boolean }[] = [
  { spalte: 'wohnung', titel: 'Wohnung' },
  { spalte: 'mieter', titel: 'Mieter' },
  { spalte: 'mietbeginn', titel: 'Mietbeginn' },
  { spalte: 'mietende', titel: 'Mietende' },
  { spalte: 'kaltmiete', titel: 'Kaltmiete/Monat', zahl: true },
  { spalte: 'gesamtmiete', titel: 'Gesamtmiete/Monat', zahl: true },
  { spalte: 'status', titel: 'Status' },
]

const detailPfad = (id: string) => `/mietvertraege/${id}`

/** "<Wohnung> – <Mieter>" from the texts the list row already carries (AC-26). */
const kopf = (z: ListenZeile) => [z.wohnung.trim(), z.mieter].filter(Boolean).join(' – ')

type MietvertraegeListeProps = {
  /** Overview of all leases - never deposit account or note (AC-39). */
  vertraege: VertragUebersicht[]
  /** Today in Europe/Berlin, from the server. */
  stichtag: string
}

/** List of the area "Mietverträge" (AC-1 – AC-6, AC-16, AC-26, AC-34). */
export function MietvertraegeListe({ vertraege, stichtag }: MietvertraegeListeProps) {
  const router = useRouter()
  const { navigieren, bestaetigen } = useRahmen()
  // Default: by apartment ascending - the rules then put the newest rental first.
  const [sortierung, setSortierung] = useState<{ spalte: Sortierspalte; richtung: Richtung }>({
    spalte: 'wohnung',
    richtung: 'auf',
  })
  const [beendeteAnzeigen, setBeendeteAnzeigen] = useState(false)
  const [markiert, setMarkiert] = useState<string | null>(null)
  const [loeschenOffen, setLoeschenOffen] = useState(false)
  const [fehlerOffen, setFehlerOffen] = useState(false)
  const [aktualisiert, aktualisieren] = useTransition()
  useRahmenLaden(aktualisiert)

  const zeilen = useMemo(() => {
    const alle = vertraege.map((v) => listenZeile(v, stichtag))
    return listeSortieren(sichtbareZeilen(alle, beendeteAnzeigen), sortierung.spalte, sortierung.richtung)
  }, [vertraege, stichtag, beendeteAnzeigen, sortierung])

  // A selection that is no longer shown (hidden as ended, deleted elsewhere) does not count.
  const auswahl = zeilen.find((z) => z.id === markiert) ?? null

  async function loeschen(zeile: ListenZeile) {
    setLoeschenOffen(false)
    const ergebnis = await mietvertragLoeschen(zeile.id)
    if (ergebnis.ok) {
      setMarkiert(null)
      bestaetigen(MELDUNG_GELOESCHT)
      aktualisieren(() => router.refresh())
    } else if (ergebnis.code === 'nicht_angemeldet') {
      router.push('/anmelden?weiter=%2Fmietvertraege')
    } else {
      setFehlerOffen(true)
    }
  }

  useRahmenBereich({
    aktionen: {
      neu: { ausfuehren: () => navigieren('/mietvertraege/neu'), verfuegbar: true },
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
        titel="Mietvertrag löschen"
        bestaetigen="Löschen"
        destruktiv
        onBestaetigen={() => auswahl && loeschen(auswahl)}
        onAbbrechen={() => setLoeschenOffen(false)}
      >
        <p>{auswahl ? loeschFrage(kopf(auswahl), auswahl.status) : ''}</p>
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
    </>
  )

  if (vertraege.length === 0) {
    return (
      <InhaltHinweis>
        <p>Noch keine Mietverträge erfasst</p>
        <Button type="button" variant="outline" onClick={() => navigieren('/mietvertraege/neu')}>
          Neuer Mietvertrag…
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
      {/* The whole 44 px row is the target on the phone (PROJ-2 AC-26), not just the 24 px switch. */}
      <Label className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
        <Switch id="beendete-anzeigen" checked={beendeteAnzeigen} onCheckedChange={setBeendeteAnzeigen} />
        Beendete anzeigen
      </Label>

      {zeilen.length === 0 ? (
        <p className="text-muted-foreground">Keine laufenden Mietverträge – beendete zeigt „Beendete anzeigen“.</p>
      ) : (
        <>
          {/* Desktop and tablet: table (AC-2) */}
          <div className="edge-sunken hidden overflow-x-auto bg-field p-0.5 md:block">
            <table className="w-full border-collapse" aria-label="Mietverträge">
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
                        z.status === 'beendet' && 'text-muted-foreground',
                        gewaehlt && 'auswahl-primaer even:bg-primary'
                      )}
                    >
                      <td>{z.wohnung}</td>
                      <td>{z.mieter}</td>
                      <td>{datumText(z.mietbeginn)}</td>
                      <td>{z.mietende ? datumText(z.mietende) : 'unbefristet'}</td>
                      <td className="zahl">{euroText(z.kaltmieteCent)}</td>
                      <td className="zahl">{euroText(z.gesamtmieteCent)}</td>
                      <td>{STATUS_TEXT[z.status]}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Phone: cards (AC-5) */}
          <ul className="grid gap-2 md:hidden" aria-label="Mietverträge">
            {zeilen.map((z) => (
              <li key={z.id}>
                <button
                  type="button"
                  onClick={() => navigieren(detailPfad(z.id))}
                  className={cn(
                    'edge-raised block min-h-11 w-full bg-background p-3 text-left',
                    z.status === 'beendet' && 'text-muted-foreground'
                  )}
                >
                  <span className="block font-bold">{z.wohnung}</span>
                  {z.mieter && <span className="block">{z.mieter}</span>}
                  <span className="block">{euroText(z.gesamtmieteCent)}/Monat</span>
                  <span className="block text-muted-foreground">{STATUS_TEXT[z.status]}</span>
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
