'use client'

// Detail of one lease; also the form for a new one (`/mietvertraege/neu`). All tabs are saved
// together (AC-17) through one Server Action; the database decides overlap, conflicts and
// existence of apartment and tenants (AC-24, AC-33, EC-1, EC-5). PROJ-7 adds the tab
// "Anpassungen": adjustments are saved on their own, from the stored lease.
import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { FormProvider, useForm, useWatch, type FieldErrors, type FieldPath } from 'react-hook-form'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { InhaltHinweis, NichtGefunden } from '@/components/rahmen/inhalt-meldungen'
import { RahmenLink, useRahmen, useRahmenBereich, useRahmenLaden } from '@/components/rahmen/rahmen-kontext'
import { MessageBox } from '@/components/retro/window'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { gueltigesDatum, type Datum } from '@/lib/betrag-datum.rules'
import { mietvertragLoeschen, mietvertragSpeichern, type SpeichernErgebnis } from '../mietvertrag.actions'
import { ZUERST_SPEICHERN, anpassungAusserhalbText, bestandteilInAnpassungText } from '../mietanpassung.rules'
import {
  HINWEIS_AUSSERHALB,
  MELDUNG_GELOESCHT,
  MELDUNG_GESPEICHERT,
  STATUS_TEXT,
  ausserhalbEigentum,
  kopfzeile,
  loeschFrage,
  mietTeile,
  ueberschneidungText,
  vertragStatus,
  type Auswahl,
  type Laufzeit,
  type Mietvertrag,
  type MietvertragEingabe,
} from '../mietvertrag.rules'
import { MELDUNG, alsFormular, leeresFormular, mietvertragSchema, type MietvertragFormular } from '../mietvertrag.schema'
import { RegisterAllgemein } from './register-allgemein'
import { RegisterAnpassungen } from './register-anpassungen'
import { RegisterKaution } from './register-kaution'
import { RegisterMiete } from './register-miete'

type Register = 'allgemein' | 'miete' | 'anpassungen' | 'kaution'

/** Tabs in their order with the form fields that live there (first field with an error gets the focus). */
const REGISTER: readonly { wert: Register; titel: string; felder: readonly string[] }[] = [
  {
    wert: 'allgemein',
    titel: 'Allgemein',
    felder: ['wohnungId', 'mieterIds', 'mietbeginn', 'mietende', 'vermietetAb', 'vermietetBis', 'vertragsart', 'indexMonat', 'indexStand', 'notiz'],
  },
  { wert: 'miete', titel: 'Miete', felder: ['kaltmiete', 'betriebskosten', 'heizkosten', 'zuschlaege'] },
  // PROJ-7 AC-1: adjustments are not part of the lease form.
  { wert: 'anpassungen', titel: 'Anpassungen', felder: [] },
  {
    wert: 'kaution',
    titel: 'Kaution',
    felder: ['kaution', 'kautionsart', 'kautionErhaltenAm', 'kautionskonto', 'kautionZurueckAm', 'kautionZurueck'],
  },
]

const registerVonFeld = (pfad: string): Register | null =>
  REGISTER.find((r) => r.felder.includes(pfad.split('.')[0]))?.wert ?? null

/** All error paths of the form, nested ones as "zuschlaege.2.betrag". */
function fehlerPfade(fehler: FieldErrors, praefix = ''): string[] {
  const pfade: string[] = []
  for (const [schluessel, wert] of Object.entries(fehler)) {
    if (!wert || typeof wert !== 'object') continue
    const pfad = praefix ? `${praefix}.${schluessel}` : schluessel
    if ('message' in wert && typeof wert.message === 'string') pfade.push(pfad)
    else pfade.push(...fehlerPfade(wert as FieldErrors, pfad))
  }
  return pfade
}

/** Order of the paths as they appear in the form. */
function ersterPfad(pfade: readonly string[]): string | null {
  const reihenfolge = REGISTER.flatMap((r) => r.felder)
  return [...pfade].sort((a, b) => reihenfolge.indexOf(a.split('.')[0]) - reihenfolge.indexOf(b.split('.')[0]))[0] ?? null
}

/** PROJ-7 AC-26: the form path of a rent item from the start; a removed surcharge → its list. */
function bestandteilPfad(werte: MietvertragFormular, bestandteilId: string | null): string {
  if (bestandteilId === werte.kaltmiete.id) return 'kaltmiete.betrag'
  if (bestandteilId === werte.betriebskosten.id) return 'betriebskosten.betrag'
  if (bestandteilId === werte.heizkosten.id) return 'heizkosten.betrag'
  const index = werte.zuschlaege.findIndex((z) => z.id === bestandteilId)
  return index >= 0 ? `zuschlaege.${index}.betrag` : 'zuschlaege.root'
}

export const MELDUNG_SPEICHERN = 'Speichern hat nicht geklappt. Bitte versuche es erneut.'
export const MELDUNG_ZUERST_ANLEGEN = 'Lege zuerst eine Wohnung und einen Mieter an.'

type Dialog = 'loeschen' | 'konflikt' | 'ueberschneidung' | 'ausserhalb' | 'fehler' | 'loeschenFehler' | 'neuLaden' | null

type MietvertragDetailProps = {
  /** The stored lease; null for a new one. */
  vertrag: Mietvertrag | null
  /** Own apartments and tenants for the selections. */
  auswahl: Auswahl
  /** Today in Europe/Berlin, from the server (status, AC-16). */
  stichtag: Datum
  /** `?wohnung=<id>` of a new lease, already checked by the route to be an own apartment (AC-28). */
  wohnungVorbelegt?: string
}

type Gespeichert = Pick<MietvertragEingabe, 'wohnungId' | 'mieterIds'> & Laufzeit

function gespeicherterStand(v: MietvertragEingabe): Gespeichert {
  return {
    wohnungId: v.wohnungId,
    mieterIds: v.mieterIds,
    mietbeginn: v.mietbeginn,
    mietende: v.mietende,
    vermietetAb: v.vermietetAb,
    vermietetBis: v.vermietetBis,
  }
}

export function MietvertragDetail({ vertrag, auswahl, stichtag, wohnungVorbelegt }: MietvertragDetailProps) {
  const ohneStammdaten = vertrag === null && (auswahl.wohnungen.length === 0 || auswahl.mieter.length === 0)
  if (ohneStammdaten) return <ZuerstAnlegen />
  return <Formular vertrag={vertrag} auswahl={auswahl} stichtag={stichtag} wohnungVorbelegt={wohnungVorbelegt} />
}

/** EC-7: a lease needs an apartment and a tenant. */
function ZuerstAnlegen() {
  const { navigieren } = useRahmen()
  useRahmenBereich({ aktionen: { neu: { ausfuehren: () => navigieren('/mietvertraege/neu'), verfuegbar: false } } })
  return (
    <InhaltHinweis>
      <p>{MELDUNG_ZUERST_ANLEGEN}</p>
      <p className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <RahmenLink href="/wohnungen">Zu den Wohnungen</RahmenLink>
        </Button>
        <Button asChild variant="outline">
          <RahmenLink href="/mieter">Zu den Mietern</RahmenLink>
        </Button>
      </p>
    </InhaltHinweis>
  )
}

function Formular({ vertrag, auswahl, stichtag, wohnungVorbelegt }: MietvertragDetailProps) {
  const router = useRouter()
  const { bestaetigen, navigieren, ladenBeginnen } = useRahmen()

  // EC-2: the id of a new lease is chosen here, in the browser - a repeated request hits the same id.
  const [id] = useState(() => vertrag?.id ?? crypto.randomUUID())
  const [neu, setNeu] = useState(vertrag === null)
  const [version, setVersion] = useState(vertrag?.version ?? 0)
  // Header, status and delete question show the stored state, not what is being typed.
  const [gespeichert, setGespeichert] = useState<Gespeichert | null>(vertrag ? gespeicherterStand(vertrag) : null)
  const [register, setRegister] = useState<Register>('allgemein')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [ueberschneidung, setUeberschneidung] = useState('')
  const [ausserhalbText, setAusserhalbText] = useState('')
  const [mieterFehler, setMieterFehler] = useState<Record<string, string>>({})
  const [weg, setWeg] = useState(false)
  const [speichert, setSpeichert] = useState(false)
  const [laedtNeu, neuLaden] = useTransition()
  const laeuft = useRef(false)
  useRahmenLaden(speichert || laedtNeu)

  const form = useForm<MietvertragFormular, unknown, MietvertragEingabe>({
    defaultValues: vertrag ? alsFormular(vertrag) : leeresFormular(wohnungVorbelegt ?? ''),
    resolver: zodResolver(mietvertragSchema),
  })
  const { isDirty, errors } = form.formState

  // A newer stored state from the server (after "Neu laden" / "Aktualisieren") replaces the form.
  const geladeneVersion = useRef(vertrag?.version ?? 0)
  useEffect(() => {
    if (!vertrag || vertrag.version === geladeneVersion.current) return
    geladeneVersion.current = vertrag.version
    form.reset(alsFormular(vertrag))
    setVersion(vertrag.version)
    setGespeichert(gespeicherterStand(vertrag))
  }, [vertrag, form])

  // Focus on the apartment when a new lease opens.
  useEffect(() => {
    if (vertrag === null) setTimeout(() => form.setFocus('wohnungId'))
  }, [vertrag, form])

  const mieterVon = (ids: readonly string[]) =>
    ids.flatMap((mid) => auswahl.mieter.filter((m) => m.id === mid))
  const wohnungVon = (wid: string) => auswahl.wohnungen.find((w) => w.id === wid)

  const kopf = gespeichert
    ? kopfzeile(wohnungVon(gespeichert.wohnungId)?.bezeichnung ?? '', mieterVon(gespeichert.mieterIds))
    : 'Neuer Mietvertrag'
  const status = gespeichert ? vertragStatus(gespeichert, stichtag) : null

  // AC-25: hint judged on the values as they stand in the form; saving stays possible.
  const [wohnungId, mietbeginn, mietende, vermietetAb, vermietetBis] = useWatch({
    control: form.control,
    name: ['wohnungId', 'mietbeginn', 'mietende', 'vermietetAb', 'vermietetBis'],
  })
  const datumOderNull = (wert: string) => (gueltigesDatum(wert.trim()) ? wert.trim() : null)
  const gewaehlteWohnung = wohnungVon(wohnungId)
  const ausserhalb =
    gewaehlteWohnung !== undefined &&
    gueltigesDatum(mietbeginn.trim()) &&
    ausserhalbEigentum(
      {
        mietbeginn: mietbeginn.trim(),
        mietende: datumOderNull(mietende),
        vermietetAb: datumOderNull(vermietetAb),
        vermietetBis: datumOderNull(vermietetBis),
      },
      gewaehlteWohnung
    )

  const fehlerRegister = new Set(fehlerPfade(errors).map(registerVonFeld))

  const zurAnmeldung = () =>
    router.push(`/anmelden?weiter=${encodeURIComponent(neu ? '/mietvertraege/neu' : `/mietvertraege/${id}`)}`)

  function zumErstenFehler(pfade: readonly string[]) {
    const erster = ersterPfad(pfade)
    if (!erster) return
    const ziel = registerVonFeld(erster)
    if (ziel) setRegister(ziel)
    setTimeout(() => form.setFocus(erster as FieldPath<MietvertragFormular>))
  }

  async function absenden() {
    if (laeuft.current) return // EC-2: one request at a time
    laeuft.current = true
    setSpeichert(true)
    setMieterFehler({})
    const werte = form.getValues()
    let ergebnis: SpeichernErgebnis
    try {
      ergebnis = await mietvertragSpeichern({ neu, id, version, werte })
    } catch {
      ergebnis = { ok: false, code: 'dienst_nicht_erreichbar' } // EC-3: connection lost
    } finally {
      laeuft.current = false
      setSpeichert(false)
    }

    if (ergebnis.ok) {
      const stand = mietvertragSchema.parse(werte) // the stored, trimmed values
      geladeneVersion.current = ergebnis.version
      setVersion(ergebnis.version)
      form.reset(alsFormular(stand)) // clears "unsaved"
      setGespeichert(gespeicherterStand(stand))
      bestaetigen(MELDUNG_GESPEICHERT)
      if (neu) {
        setNeu(false)
        router.replace(`/mietvertraege/${id}`) // AC-7: the new lease's detail opens, no extra history entry
      } else {
        // PROJ-7: the adjustments compute with the stored rent items and rental period.
        neuLaden(() => router.refresh())
      }
      return
    }

    switch (ergebnis.code) {
      case 'eingabe': {
        const feldFehler = 'feldFehler' in ergebnis ? (ergebnis.feldFehler ?? {}) : {}
        for (const [feld, message] of Object.entries(feldFehler)) {
          form.setError(feld as FieldPath<MietvertragFormular>, { type: 'server', message })
        }
        zumErstenFehler(Object.keys(feldFehler))
        return
      }
      case 'ueberschneidung':
        if ('beginn' in ergebnis) setUeberschneidung(ueberschneidungText(ergebnis.mieter, ergebnis.beginn))
        setRegister('allgemein')
        setDialog('ueberschneidung') // AC-24
        return
      case 'anpassung_ausserhalb':
        // PROJ-7 AC-25: inputs and "unsaved" stay.
        if ('gueltigAb' in ergebnis) setAusserhalbText(anpassungAusserhalbText(ergebnis.gueltigAb))
        setRegister('allgemein')
        setDialog('ausserhalb')
        return
      case 'bestandteil_in_anpassung': {
        // PROJ-7 AC-26: the message at the rent item; a removed surcharge has no row left → the list.
        const message = bestandteilInAnpassungText('gueltigAb' in ergebnis ? ergebnis.gueltigAb : null)
        const pfad = bestandteilPfad(form.getValues(), 'bestandteilId' in ergebnis ? ergebnis.bestandteilId : null)
        form.setError(pfad as FieldPath<MietvertragFormular>, { type: 'server', message })
        setRegister('miete')
        if (pfad !== 'zuschlaege.root') setTimeout(() => form.setFocus(pfad as FieldPath<MietvertragFormular>))
        return
      }
      case 'wohnung_fehlt':
        form.setError('wohnungId', { type: 'server', message: MELDUNG.wohnungWeg }) // EC-5
        zumErstenFehler(['wohnungId'])
        return
      case 'mieter_fehlt':
        if ('mieterIds' in ergebnis) {
          setMieterFehler(Object.fromEntries(ergebnis.mieterIds.map((mid) => [mid, MELDUNG.mieterWeg]))) // EC-5
        }
        setRegister('allgemein')
        return
      case 'konflikt':
        setDialog('konflikt') // AC-33
        return
      case 'nicht_gefunden':
        setWeg(true) // EC-1
        return
      case 'nicht_angemeldet':
        zurAnmeldung()
        return
      default:
        setDialog('fehler') // EC-3: inputs and "unsaved" stay
    }
  }

  // handleSubmit runs inside the submit event, never during render.
  const speichern = (ereignis: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(
      () => absenden(),
      (fehler) => zumErstenFehler(fehlerPfade(fehler as FieldErrors))
    )(ereignis)

  function abbrechen() {
    form.reset() // AC-17: back to the stored state
    setMieterFehler({})
  }

  async function loeschen() {
    setDialog(null)
    const ende = ladenBeginnen()
    try {
      const ergebnis = await mietvertragLoeschen(id)
      if (ergebnis.ok) {
        bestaetigen(MELDUNG_GELOESCHT)
        router.push('/mietvertraege') // deliberately without the "unsaved" question: the lease is gone
      } else if (ergebnis.code === 'nicht_angemeldet') {
        zurAnmeldung()
      } else {
        setDialog('loeschenFehler')
      }
    } catch {
      setDialog('loeschenFehler')
    } finally {
      ende()
    }
  }

  function vomServerLaden() {
    form.reset(form.getValues()) // the reload itself must not count as leaving with changes
    setMieterFehler({})
    if (neu) {
      // Lesson from PROJ-3 BUG-11: after a conflict on "new" the stored lease lives at its own address.
      router.replace(`/mietvertraege/${id}`)
      return
    }
    geladeneVersion.current = -1 // the next server state replaces the form, whatever its version
    neuLaden(() => router.refresh())
  }

  useRahmenBereich({
    aktionen: {
      neu: { ausfuehren: () => navigieren('/mietvertraege/neu'), verfuegbar: true },
      bearbeiten: {
        ausfuehren: () => {
          setRegister('allgemein')
          setTimeout(() => form.setFocus('wohnungId'))
        },
        verfuegbar: !weg,
      },
      loeschen: { ausfuehren: () => setDialog('loeschen'), verfuegbar: !neu && !weg },
      aktualisieren: {
        ausfuehren: () => (isDirty ? setDialog('neuLaden') : vomServerLaden()),
        verfuegbar: !neu && !weg,
      },
    },
    detailtitel: weg ? undefined : kopf,
    ungespeichert: !weg && isDirty,
  })

  if (weg) return <NichtGefunden />

  return (
    <FormProvider {...form}>
      <Tabs value={register} onValueChange={(wert) => setRegister(wert as Register)}>
        {/* method="post": submitted before hydration, the inputs go into the body, never into the address (AC-40). */}
        <form method="post" noValidate onSubmit={speichern} className="grid gap-3 p-3 md:p-4" aria-label={kopf}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="min-w-0 break-words text-lg font-bold md:text-base">
              {kopf}
              {status && <span className="ml-2 font-normal text-muted-foreground">({STATUS_TEXT[status]})</span>}
            </h2>
            <div className="flex gap-2">
              <Button type="submit" className="bg-primary" disabled={speichert}>
                Speichern
              </Button>
              <Button type="button" variant="outline" onClick={abbrechen} disabled={speichert || !isDirty}>
                Abbrechen
              </Button>
            </div>
          </div>

          {ausserhalb && <MessageBox kind="warning">{HINWEIS_AUSSERHALB}</MessageBox>}

          <div>
            <TabsList className="h-auto flex-wrap justify-start">
              {REGISTER.map((r) => (
                <TabsTrigger key={r.wert} value={r.wert} className={cn(r.wert === 'anpassungen' && neu && 'text-muted-foreground')}>
                  {r.titel}
                  {(fehlerRegister.has(r.wert) || (r.wert === 'allgemein' && Object.keys(mieterFehler).length > 0)) && (
                    <>
                      <span aria-hidden="true" className="ml-1 font-bold text-destructive">
                        !
                      </span>
                      <span className="sr-only"> (enthält Fehler)</span>
                    </>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* All tabs stay mounted: the focus can reach a field with an error on any of them. */}
            <TabsContent value="allgemein" forceMount className="data-[state=inactive]:hidden">
              <RegisterAllgemein auswahl={auswahl} mieterFehler={mieterFehler} />
            </TabsContent>
            <TabsContent value="miete" forceMount className="data-[state=inactive]:hidden">
              <RegisterMiete
                mietverlauf={vertrag && !neu ? { teile: mietTeile(vertrag), anpassungen: vertrag.anpassungen ?? [], heute: stichtag } : undefined}
              />
            </TabsContent>
            <TabsContent value="anpassungen" className="pt-3">
              {vertrag && !neu ? (
                <RegisterAnpassungen
                  vertrag={vertrag}
                  heute={stichtag}
                  ungespeichert={isDirty}
                  onNeuLaden={() => neuLaden(() => router.refresh())}
                  onNichtGefunden={() => setWeg(true)}
                  onNichtAngemeldet={zurAnmeldung}
                />
              ) : (
                <p className="text-muted-foreground">{ZUERST_SPEICHERN}</p>
              )}
            </TabsContent>
            <TabsContent value="kaution" forceMount className="data-[state=inactive]:hidden">
              <RegisterKaution />
            </TabsContent>
          </div>
        </form>
      </Tabs>

      <Rueckfrage
        offen={dialog === 'loeschen'}
        titel="Mietvertrag löschen"
        bestaetigen="Löschen"
        destruktiv
        onBestaetigen={loeschen}
        onAbbrechen={() => setDialog(null)}
      >
        <p>{loeschFrage(kopf, status)}</p>
      </Rueckfrage>
      <Rueckfrage
        offen={dialog === 'konflikt'}
        titel="Mietvertrag geändert"
        bestaetigen="Neu laden"
        onBestaetigen={() => {
          setDialog(null)
          vomServerLaden()
        }}
        onAbbrechen={() => setDialog(null)}
      >
        <p>Dieser Mietvertrag wurde inzwischen an anderer Stelle geändert.</p>
        <p>„Neu laden“ verwirft deine Eingaben und zeigt den aktuellen Stand.</p>
      </Rueckfrage>
      <Rueckfrage
        offen={dialog === 'neuLaden'}
        titel="Nicht gespeicherte Änderungen verwerfen?"
        bestaetigen="Verwerfen"
        destruktiv
        onBestaetigen={() => {
          setDialog(null)
          vomServerLaden()
        }}
        onAbbrechen={() => setDialog(null)}
      >
        <p>Deine Eingaben auf dieser Seite gehen sonst verloren.</p>
      </Rueckfrage>
      <Rueckfrage
        offen={dialog === 'ueberschneidung' || dialog === 'ausserhalb' || dialog === 'fehler' || dialog === 'loeschenFehler'}
        titel={dialog === 'ueberschneidung' ? 'Zeitraum überschneidet sich' : dialog === 'ausserhalb' ? 'Mietanpassungen außerhalb' : 'Fehler'}
        bestaetigen="OK"
        abbrechen={null}
        onBestaetigen={() => setDialog(null)}
        onAbbrechen={() => setDialog(null)}
      >
        <p>
          {dialog === 'ueberschneidung'
            ? ueberschneidung
            : dialog === 'ausserhalb'
              ? ausserhalbText
              : dialog === 'loeschenFehler'
                ? 'Löschen hat nicht geklappt. Bitte versuche es erneut.'
                : MELDUNG_SPEICHERN}
        </p>
      </Rueckfrage>
    </FormProvider>
  )
}
