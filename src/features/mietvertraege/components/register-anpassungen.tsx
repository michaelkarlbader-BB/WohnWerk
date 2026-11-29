'use client'

// Tab "Anpassungen" (PROJ-7): the rent history newest first, buttons for new / edit / delete and
// the dialog. Adjustments are saved at once, independent of the lease form - which is why they
// are locked while the form has unsaved changes (AC-12).
import { useState } from 'react'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { useRahmen } from '@/components/rahmen/rahmen-kontext'
import { Button } from '@/components/ui/button'
import { datumText, euroText, type Datum } from '@/lib/betrag-datum.rules'
import { cn } from '@/lib/utils'
import { mietanpassungLoeschen } from '../mietanpassung.actions'
import {
  LEER_TEXT,
  LOESCHEN_FEHLGESCHLAGEN,
  MELDUNG_GELOESCHT,
  MELDUNG_GESPEICHERT,
  START_TEXT,
  STATUS_TEXT,
  ZUERST_SPEICHERN,
  loeschFrage,
  mietverlauf,
  spaeterGeaendertText,
  type VerlaufZeile,
} from '../mietanpassung.rules'
import { mietTeile, vermietungsbeginn, vermietungsende, type Mietvertrag } from '../mietvertrag.rules'
import { AnpassungDialog } from './anpassung-dialog'

type RegisterAnpassungenProps = {
  /** The stored lease with its adjustments. */
  vertrag: Mietvertrag
  /** Today in Europe/Berlin, from the server (AC-4, AC-29). */
  heute: Datum
  /** The lease form has unsaved changes (AC-12). */
  ungespeichert: boolean
  /** Reloads the server state (lease with adjustments). */
  onNeuLaden: () => void
  onNichtGefunden: () => void
  onNichtAngemeldet: () => void
}

type Bearbeiten = { id: string; neu: boolean }
type Meldung = { text: string } | null

export function RegisterAnpassungen({ vertrag, heute, ungespeichert, onNeuLaden, onNichtGefunden, onNichtAngemeldet }: RegisterAnpassungenProps) {
  const { bestaetigen, ladenBeginnen } = useRahmen()
  const [markiert, setMarkiert] = useState<string | null>(null)
  const [bearbeiten, setBearbeiten] = useState<Bearbeiten | null>(null)
  const [loeschFrageOffen, setLoeschFrageOffen] = useState(false)
  const [loescht, setLoescht] = useState(false)
  const [meldung, setMeldung] = useState<Meldung>(null)

  const anpassungen = vertrag.anpassungen ?? []
  const teile = mietTeile(vertrag)
  const zeitraum = { beginn: vermietungsbeginn(vertrag), ende: vermietungsende(vertrag) }
  const { zeilen, start } = mietverlauf(teile, anpassungen, zeitraum, heute)

  const auswahl = zeilen.find((z) => z.id === markiert) ?? null
  // After "Neu laden" the stored adjustment opens with its current state; gone → the dialog closes.
  const offene = bearbeiten ? (anpassungen.find((a) => a.id === bearbeiten.id) ?? null) : null
  const dialogOffen = bearbeiten !== null && (bearbeiten.neu || offene !== null)

  function neu() {
    if (ungespeichert) return
    setBearbeiten({ id: crypto.randomUUID(), neu: true }) // EC-1: the ID is chosen in the browser
  }

  function oeffnen(id: string) {
    if (ungespeichert) return
    setMarkiert(id)
    setBearbeiten({ id, neu: false })
  }

  function gespeichert() {
    setBearbeiten(null)
    bestaetigen(MELDUNG_GESPEICHERT) // AC-10
    onNeuLaden()
  }

  async function loeschen() {
    if (!auswahl || loescht) return
    setLoescht(true)
    const ende = ladenBeginnen()
    try {
      const ergebnis = await mietanpassungLoeschen(auswahl.id)
      if (ergebnis.ok) {
        setLoeschFrageOffen(false)
        setMarkiert(null)
        bestaetigen(MELDUNG_GELOESCHT) // AC-23
        onNeuLaden()
      } else if (ergebnis.code === 'bestandteil_spaeter_geaendert') {
        setLoeschFrageOffen(false)
        setMeldung({ text: spaeterGeaendertText(ergebnis.gueltigAb) }) // EC-4: nothing deleted
      } else if (ergebnis.code === 'nicht_angemeldet') {
        onNichtAngemeldet()
      } else {
        setLoeschFrageOffen(false)
        setMeldung({ text: LOESCHEN_FEHLGESCHLAGEN })
      }
    } catch {
      setLoeschFrageOffen(false)
      setMeldung({ text: LOESCHEN_FEHLGESCHLAGEN }) // EC-6
    } finally {
      setLoescht(false)
      ende()
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={ungespeichert} onClick={neu}>
          Neue Anpassung…
        </Button>
        <Button type="button" variant="outline" disabled={ungespeichert || !auswahl} onClick={() => auswahl && oeffnen(auswahl.id)}>
          Bearbeiten…
        </Button>
        <Button type="button" variant="outline" disabled={ungespeichert || !auswahl} onClick={() => setLoeschFrageOffen(true)}>
          Löschen
        </Button>
        {ungespeichert && (
          <p role="status" className="text-muted-foreground">
            {ZUERST_SPEICHERN}
          </p>
        )}
      </div>

      {zeilen.length === 0 && <p className="text-muted-foreground">{LEER_TEXT}</p>}

      {/* Desktop and tablet: table (AC-3) */}
      <div className="edge-sunken hidden overflow-x-auto bg-field p-0.5 md:block">
        <table className="w-full border-collapse" aria-label="Mietverlauf">
          <thead>
            <tr>
              <th scope="col" className="edge-raised bg-background px-2 text-left font-bold">Gültig ab</th>
              <th scope="col" className="edge-raised bg-background px-2 text-left font-bold">Grund</th>
              <th scope="col" className="edge-raised bg-background px-2 text-left font-bold">Änderungen</th>
              <th scope="col" className="edge-raised bg-background px-2 text-right font-bold">Gesamtmiete/Monat danach</th>
              <th scope="col" className="edge-raised bg-background px-2 text-left font-bold">Status</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => {
              const gewaehlt = z.id === markiert
              return (
                <tr
                  key={z.id}
                  tabIndex={0}
                  aria-selected={gewaehlt}
                  onClick={() => setMarkiert(z.id)}
                  onDoubleClick={() => oeffnen(z.id)}
                  onKeyDown={(ereignis) => {
                    if (ereignis.key === 'Enter') oeffnen(z.id)
                    if (ereignis.key === ' ') {
                      ereignis.preventDefault()
                      setMarkiert(z.id)
                    }
                  }}
                  onFocus={() => setMarkiert(z.id)}
                  className={cn(
                    'cursor-default align-top even:bg-muted/40 [&>td]:border [&>td]:border-border [&>td]:px-2 [&>td]:py-0.5',
                    zeilenKlasse(z),
                    gewaehlt && 'auswahl-primaer even:bg-primary'
                  )}
                >
                  <td>
                    {datumText(z.gueltigAb)}
                    <HeuteHinweis zeile={z} />
                  </td>
                  <td className="break-words">{z.grund}</td>
                  <td>{z.aenderungen}</td>
                  <td className="zahl">{euroText(z.gesamtNachCent)}</td>
                  <td>{STATUS_TEXT[z.status]}</td>
                </tr>
              )
            })}
            <tr className={cn('[&>td]:border [&>td]:border-border [&>td]:px-2 [&>td]:py-0.5', start.hervorgehoben && 'font-bold')}>
              <td>
                {datumText(start.datum)}
                {start.hervorgehoben && <span className="sr-only"> (gilt heute)</span>}
              </td>
              <td colSpan={2}>{START_TEXT}</td>
              <td className="zahl">{euroText(start.gesamtCent)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Phone: cards (AC-5) - tapping opens the adjustment */}
      <ul className="grid gap-2 md:hidden" aria-label="Mietverlauf">
        {zeilen.map((z) => (
          <li key={z.id}>
            <button
              type="button"
              disabled={ungespeichert}
              onClick={() => oeffnen(z.id)}
              className={cn('edge-raised block min-h-11 w-full bg-background p-3 text-left', zeilenKlasse(z))}
            >
              <span className="block">
                ab {datumText(z.gueltigAb)} · {STATUS_TEXT[z.status]}
                <HeuteHinweis zeile={z} />
              </span>
              <span className="block">{euroText(z.gesamtNachCent)}/Monat</span>
              <span className="block text-muted-foreground">{z.aenderungen}</span>
            </button>
          </li>
        ))}
        <li className={cn('edge-raised bg-background p-3', start.hervorgehoben && 'font-bold')}>
          <span className="block">
            {START_TEXT} · {datumText(start.datum)}
          </span>
          <span className="block">{euroText(start.gesamtCent)}/Monat</span>
        </li>
      </ul>

      {dialogOffen && bearbeiten && (
        <AnpassungDialog
          // A newer stored version (after "Neu laden") remounts the dialog with that state (AC-30).
          key={`${bearbeiten.id}-${offene?.version ?? 0}`}
          vertragId={vertrag.id}
          anpassung={offene}
          neueId={bearbeiten.id}
          teile={teile}
          anpassungen={anpassungen}
          zeitraum={zeitraum}
          vertragsart={vertrag.vertragsart}
          vertragIndexZehntel={vertrag.indexStandZehntel}
          heute={heute}
          onGespeichert={gespeichert}
          onNeuLaden={() => {
            setBearbeiten((b) => (b ? { ...b, neu: false } : b))
            onNeuLaden()
          }}
          onNichtGefunden={() => {
            setBearbeiten(null)
            onNichtGefunden()
          }}
          onNichtAngemeldet={onNichtAngemeldet}
          onSchliessen={() => setBearbeiten(null)}
        />
      )}

      <Rueckfrage
        offen={loeschFrageOffen}
        titel="Mietanpassung löschen"
        bestaetigen={loescht ? 'Löscht…' : 'Löschen'}
        destruktiv
        onBestaetigen={loeschen}
        onAbbrechen={() => !loescht && setLoeschFrageOffen(false)}
      >
        <p>{auswahl ? loeschFrage(auswahl.gueltigAb) : ''}</p>
      </Rueckfrage>
      <Rueckfrage
        offen={meldung !== null}
        titel="Mietanpassung"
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

/** AC-4: today's row stands out, planned rows are italic. */
function zeilenKlasse(z: VerlaufZeile): string {
  return cn(z.hervorgehoben && 'font-bold', z.status === 'geplant' && 'italic')
}

function HeuteHinweis({ zeile }: { zeile: VerlaufZeile }) {
  return zeile.hervorgehoben ? <span className="sr-only"> (gilt heute)</span> : null
}
