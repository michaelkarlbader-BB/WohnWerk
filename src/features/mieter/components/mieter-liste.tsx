'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { InhaltHinweis } from '@/components/rahmen/inhalt-meldungen'
import { useRahmen, useRahmenBereich, useRahmenLaden } from '@/components/rahmen/rahmen-kontext'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { mieterLoeschen } from '../mieter.actions'
import {
  anrufZiel,
  anzahlText,
  anzeigeName,
  HINWEIS_EHEMALIG,
  listenZeilen,
  listeSortieren,
  LOESCHEN_HAT_VERTRAEGE,
  loeschFrage,
  sichtbareZeilen,
  type ListenMieter,
  type ListenZeile,
  type Richtung,
  type Sortierspalte,
  type VertragsAngaben,
} from '../mieter.rules'

const SPALTEN: readonly { spalte: Sortierspalte; titel: string }[] = [
  { spalte: 'name', titel: 'Name' },
  { spalte: 'telefon', titel: 'Telefon' },
  { spalte: 'email', titel: 'E-Mail' },
  { spalte: 'wohnung', titel: 'Wohnung' },
]

const LEER = '–'
const detailPfad = (id: string) => `/mieter/${id}`
const FEHLER_LOESCHEN = 'Löschen hat nicht geklappt. Bitte versuche es erneut.'

type MieterListeProps = {
  mieter: ListenMieter[]
  /** Lease facts by tenant ID, supplied by the route (PROJ-6 AC-30); missing = no lease. */
  vertragsAngaben?: VertragsAngaben
}

/** List of the area "Mieter" (AC-1 – AC-5, AC-17, AC-19; PROJ-6 AC-30, AC-32). */
export function MieterListe({ mieter, vertragsAngaben }: MieterListeProps) {
  const router = useRouter()
  const { navigieren, bestaetigen } = useRahmen()
  const [sortierung, setSortierung] = useState<{ spalte: Sortierspalte; richtung: Richtung }>({
    spalte: 'name',
    richtung: 'auf',
  })
  const [ehemaligeAnzeigen, setEhemaligeAnzeigen] = useState(false)
  const [markiert, setMarkiert] = useState<string | null>(null)
  const [loeschenOffen, setLoeschenOffen] = useState(false)
  const [meldung, setMeldung] = useState<{ titel: string; text: string } | null>(null)
  const [aktualisiert, aktualisieren] = useTransition()
  useRahmenLaden(aktualisiert)

  const zeilen = useMemo(
    () =>
      listeSortieren(
        sichtbareZeilen(listenZeilen(mieter, vertragsAngaben), ehemaligeAnzeigen),
        sortierung.spalte,
        sortierung.richtung,
      ),
    [mieter, vertragsAngaben, ehemaligeAnzeigen, sortierung],
  )

  // A selection that is no longer shown (hidden as former, deleted elsewhere) does not count.
  const auswahl = zeilen.find((z) => z.id === markiert) ?? null

  async function loeschen(zeile: ListenZeile) {
    setLoeschenOffen(false)
    try {
      const ergebnis = await mieterLoeschen(zeile.id)
      if (ergebnis.ok) {
        setMarkiert(null)
        bestaetigen('Mieter gelöscht.')
        aktualisieren(() => router.refresh())
      } else if (ergebnis.code === 'nicht_angemeldet') {
        router.push('/anmelden?weiter=%2Fmieter')
      } else if (ergebnis.code === 'hat_vertraege') {
        setMeldung({ titel: 'Löschen nicht möglich', text: LOESCHEN_HAT_VERTRAEGE }) // PROJ-6 AC-32
      } else {
        setMeldung({ titel: 'Fehler', text: FEHLER_LOESCHEN })
      }
    } catch {
      setMeldung({ titel: 'Fehler', text: FEHLER_LOESCHEN }) // connection lost
    }
  }

  useRahmenBereich({
    aktionen: {
      neu: { ausfuehren: () => navigieren('/mieter/neu'), verfuegbar: true },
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

  if (mieter.length === 0) {
    return (
      <InhaltHinweis>
        <p>Noch keine Mieter erfasst</p>
        <Button type="button" variant="outline" onClick={() => navigieren('/mieter/neu')}>
          Neuer Mieter…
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
        <Switch id="ehemalige-anzeigen" checked={ehemaligeAnzeigen} onCheckedChange={setEhemaligeAnzeigen} />
        Ehemalige anzeigen
      </Label>

      {zeilen.length === 0 ? (
        <p className="text-muted-foreground">Keine aktuellen Mieter – ehemalige zeigt „Ehemalige anzeigen“.</p>
      ) : (
        <>
          {/* Desktop and tablet: table (AC-2) */}
          <div className="edge-sunken hidden overflow-x-auto bg-field p-0.5 md:block">
            <table className="w-full border-collapse" aria-label="Mieter">
              <thead>
                <tr>
                  {SPALTEN.map(({ spalte, titel }) => {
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
                          className="edge-raised flex h-[23px] w-full items-center justify-start gap-1 bg-background px-2 font-bold"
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
                        z.ehemalig && 'text-muted-foreground',
                        gewaehlt && 'auswahl-primaer even:bg-primary',
                      )}
                    >
                      <td>{anzeigeName(z)}</td>
                      <td>{z.telefon ?? LEER}</td>
                      <td className="break-all">{z.email ?? LEER}</td>
                      <td>{wohnungText(z)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Phone: cards (AC-4) - phone and e-mail are their own 44 px targets, the rest opens the detail. */}
          <ul className="grid gap-2 md:hidden" aria-label="Mieter">
            {zeilen.map((z) => {
              const anruf = anrufZiel(z.telefon)
              return (
                <li key={z.id} className={cn('edge-raised grid bg-background', z.ehemalig && 'text-muted-foreground')}>
                  <button
                    type="button"
                    onClick={() => navigieren(detailPfad(z.id))}
                    className="block min-h-11 w-full px-3 py-2 text-left"
                  >
                    <span className="block font-bold">{anzeigeName(z)}</span>
                    {(z.wohnung || z.ehemalig) && <span className="block">{wohnungText(z)}</span>}
                  </button>
                  {z.telefon && anruf && (
                    <a href={anruf} className="flex min-h-11 items-center px-3 text-primary underline">
                      <span className="sr-only">Anrufen: </span>
                      {z.telefon}
                    </a>
                  )}
                  {z.email && (
                    <a href={`mailto:${z.email}`} className="flex min-h-11 items-center break-all px-3 text-primary underline">
                      <span className="sr-only">E-Mail schreiben: </span>
                      {z.email}
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      <Rueckfrage
        offen={loeschenOffen && auswahl !== null}
        titel="Mieter löschen"
        bestaetigen="Löschen"
        destruktiv
        onBestaetigen={() => auswahl && loeschen(auswahl)}
        onAbbrechen={() => setLoeschenOffen(false)}
      >
        <p>{auswahl ? loeschFrage(auswahl) : ''}</p>
      </Rueckfrage>
      <Rueckfrage
        offen={meldung !== null}
        titel={meldung?.titel ?? ''}
        bestaetigen="OK"
        abbrechen={null}
        onBestaetigen={() => setMeldung(null)}
        onAbbrechen={() => setMeldung(null)}
      >
        <p>{meldung?.text}</p>
      </Rueckfrage>
    </div>
  )
}

/** Column "Wohnung": apartments of active/future leases, "ehemalig" for a former tenant, else "–" (PROJ-6 AC-30). */
function wohnungText(z: ListenZeile): string {
  if (z.wohnung) return z.wohnung
  return z.ehemalig ? HINWEIS_EHEMALIG : LEER
}
