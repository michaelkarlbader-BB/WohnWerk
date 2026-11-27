'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { FormProvider, useForm, useWatch, type FieldErrors, type FieldPath } from 'react-hook-form'
import { NichtGefunden } from '@/components/rahmen/inhalt-meldungen'
import { useRahmen, useRahmenBereich, useRahmenLaden } from '@/components/rahmen/rahmen-kontext'
import { MessageBox } from '@/components/retro/window'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { wohnungLoeschen, wohnungSpeichern, type SpeichernErgebnis } from '../wohnung.actions'
import { detailKopf, fehlendeAngaben, type Wohnung, type WohnungEingabe } from '../wohnung.rules'
import { alsFormular, leeresFormular, wohnungSchema, type WohnungFormular } from '../wohnung.schema'
import { RegisterAbschreibungsplan } from './register-abschreibungsplan'
import { RegisterAllgemein } from './register-allgemein'
import { RegisterEigentum } from './register-eigentum'
import { RegisterHausgeld } from './register-hausgeld'
import { RegisterKaufAfa } from './register-kauf-afa'
import { RegisterWeg } from './register-weg'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { loeschFrage } from './rueckfrage'

// ---- Tabs and which fields live on them ---------------------------------------------------

type FormularRegister = 'allgemein' | 'weg' | 'kauf' | 'eigentum' | 'hausgeld' | 'afa-plan'
/** "Verträge" holds no form fields; its content comes from the route (PROJ-6 AC-28). */
type Register = FormularRegister | 'vertraege'

const REGISTER: readonly { wert: FormularRegister; titel: string; felder: readonly string[] }[] = [
  {
    wert: 'allgemein',
    titel: 'Allgemein',
    felder: ['bezeichnung', 'strasse', 'plz', 'ort', 'lage', 'wohnflaeche', 'zimmer', 'mea', 'aufteilungsplanNr', 'stellplatzKeller', 'notiz'],
  },
  {
    wert: 'weg',
    titel: 'WEG',
    felder: ['wohnanlage', 'verwaltungFirma', 'ansprechpartner', 'telefon', 'email', 'amtsgericht', 'grundbuchblatt'],
  },
  {
    wert: 'kauf',
    titel: 'Kauf & AfA',
    felder: [
      'kaufdatum',
      'uebergang',
      'kaufpreis',
      'grundanteilArt',
      'grundanteil',
      'nebenkosten',
      'baujahr',
      'afaModell',
      'sonderAfa',
      'verkaufsdatum',
      'verkaufspreis',
    ],
  },
  { wert: 'eigentum', titel: 'Eigentum', felder: ['eigentumsform', 'eigenerAnteil', 'miteigentuemer'] },
  { wert: 'hausgeld', titel: 'Hausgeld', felder: ['vorauszahlungen', 'abrechnungen'] },
  {
    wert: 'afa-plan',
    titel: 'Abschreibungsplan',
    felder: ['erwerbsart', 'fertigstellung', 'bmgKostenabrechnung', 'bauantrag', 'baubeginn', 'wechseljahr'],
  },
]

function registerMitFehlern(fehler: FieldErrors<WohnungFormular>): FormularRegister[] {
  const felder = Object.keys(fehler)
  return REGISTER.filter((r) => r.felder.some((f) => felder.includes(f))).map((r) => r.wert)
}

function registerVonFeld(pfad: string): FormularRegister | null {
  const feld = pfad.split('.')[0]
  return REGISTER.find((r) => r.felder.includes(feld))?.wert ?? null
}

/** AC-18: missing details judged on the values as they stand in the form. */
function fehlendImFormular(w: Pick<WohnungFormular, 'wohnflaeche' | 'kaufpreis' | 'grundanteil' | 'grundanteilArt' | 'uebergang' | 'afaModell'>) {
  const da = (text: string) => (text.trim() === '' ? null : 1)
  return fehlendeAngaben({
    wohnflaecheHundertstel: da(w.wohnflaeche),
    kaufpreisCent: da(w.kaufpreis),
    grundanteilArt: w.grundanteil.trim() === '' ? null : w.grundanteilArt,
    uebergang: w.uebergang.trim() === '' ? null : w.uebergang,
    afaModell: w.afaModell === '' ? null : w.afaModell,
  })
}

const MELDUNG_SPEICHERN = 'Speichern hat nicht geklappt. Bitte versuche es erneut.'
const MELDUNG_DOPPELT = 'Für ein Datum bzw. Jahr gibt es schon einen Eintrag – bitte den bestehenden Eintrag bearbeiten.'
const MELDUNG_ANTEILE = 'Die Anteile ergeben zusammen nicht 100 %.'
export const MELDUNG_HAT_VERTRAEGE =
  'Die Wohnung hat Mietverträge und kann nicht gelöscht werden. Verkaufte Wohnungen bitte als verkauft markieren.'

type Dialog =
  | 'loeschen'
  | 'konflikt'
  | 'fehler'
  | 'doppelt'
  | 'miteigentuemer'
  | 'loeschenFehler'
  | 'hatVertraege'
  | 'neuLaden'
  | null

type WohnungDetailProps = {
  /** The stored apartment; null for a new one (`/wohnungen/neu`). */
  wohnung: Wohnung | null
  /** Today in Europe/Berlin, from the server. */
  stichtag: string
  /**
   * Content of the tab "Verträge", put together by the route (PROJ-6 AC-28). Only given for a stored
   * apartment; without it there is no such tab. It sits outside the form: no field of it is saved here.
   */
  vertraege?: ReactNode
}

/** Detail of one apartment with six tabs (seven with "Verträge"); also the form for a new one (AC-7, AC-10, AC-16 – AC-18, AC-29 – AC-31). */
export function WohnungDetail({ wohnung, stichtag, vertraege }: WohnungDetailProps) {
  const router = useRouter()
  const { bestaetigen, navigieren, ladenBeginnen } = useRahmen()
  const aktuellesJahr = Number(stichtag.slice(0, 4))

  // EC-2: the id of a new apartment is chosen here, in the browser - a repeated request hits the same id.
  const [id] = useState(() => wohnung?.id ?? crypto.randomUUID())
  const [neu, setNeu] = useState(wohnung === null)
  const [version, setVersion] = useState(wohnung?.version ?? 0)
  // Header and delete question show the stored name, not what is being typed.
  const [gespeichert, setGespeichert] = useState<Pick<WohnungEingabe, 'bezeichnung' | 'strasse'> | null>(
    wohnung ? { bezeichnung: wohnung.bezeichnung, strasse: wohnung.strasse } : null
  )
  const [register, setRegister] = useState<Register>('allgemein')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [weg, setWeg] = useState(false)
  const [speichert, setSpeichert] = useState(false)
  const [laedtNeu, neuLaden] = useTransition()
  const laeuft = useRef(false)
  useRahmenLaden(speichert || laedtNeu)

  const schema = useMemo(() => wohnungSchema(aktuellesJahr), [aktuellesJahr])
  const form = useForm<WohnungFormular, unknown, WohnungEingabe>({
    defaultValues: wohnung ? alsFormular(wohnung) : leeresFormular(),
    resolver: zodResolver(schema),
  })
  const { isDirty, errors } = form.formState
  const fehlerRegister = registerMitFehlern(errors)

  // A newer stored state from the server (after "Neu laden" / "Aktualisieren") replaces the form.
  const geladeneVersion = useRef(wohnung?.version ?? 0)
  useEffect(() => {
    if (!wohnung || wohnung.version === geladeneVersion.current) return
    geladeneVersion.current = wohnung.version
    form.reset(alsFormular(wohnung))
    setVersion(wohnung.version)
    setGespeichert({ bezeichnung: wohnung.bezeichnung, strasse: wohnung.strasse })
  }, [wohnung, form])

  const watched = useWatch({ control: form.control, name: ['wohnflaeche', 'kaufpreis', 'grundanteil', 'grundanteilArt', 'uebergang', 'afaModell'] })
  const fehlend = fehlendImFormular({
    wohnflaeche: watched[0],
    kaufpreis: watched[1],
    grundanteil: watched[2],
    grundanteilArt: watched[3],
    uebergang: watched[4],
    afaModell: watched[5],
  })

  const kopf = gespeichert ? detailKopf(gespeichert) : 'Neue Wohnung'
  const mitVertraegen = vertraege != null

  function zumErstenFehler(pfade: string[]) {
    const ziel = REGISTER.find((r) => pfade.some((p) => registerVonFeld(p) === r.wert))
    if (ziel) setRegister(ziel.wert)
  }

  async function absenden() {
    if (laeuft.current) return // EC-2: one request at a time
    laeuft.current = true
    setSpeichert(true)
    const werte = form.getValues()
    let ergebnis: SpeichernErgebnis
    try {
      ergebnis = await wohnungSpeichern({ neu, id, version, werte })
    } catch {
      ergebnis = { ok: false, code: 'dienst_nicht_erreichbar' } // EC-3: connection lost
    } finally {
      laeuft.current = false
      setSpeichert(false)
    }

    if (ergebnis.ok) {
      geladeneVersion.current = ergebnis.version
      setVersion(ergebnis.version)
      form.reset(werte) // keeps the values, clears "unsaved"
      setGespeichert({ bezeichnung: werte.bezeichnung.trim(), strasse: werte.strasse.trim() })
      bestaetigen('Wohnung gespeichert.')
      if (neu) {
        setNeu(false)
        router.replace(`/wohnungen/${id}`) // AC-7: the new apartment's detail opens
      }
      return
    }

    switch (ergebnis.code) {
      case 'eingabe':
      case 'bezeichnung_vergeben': {
        const feldFehler = ergebnis.feldFehler ?? {}
        for (const [pfad, message] of Object.entries(feldFehler)) {
          form.setError(pfad as FieldPath<WohnungFormular>, { type: 'server', message })
        }
        zumErstenFehler(Object.keys(feldFehler))
        return
      }
      case 'anteile_ungleich_100':
        form.setError('miteigentuemer', { type: 'server', message: MELDUNG_ANTEILE })
        setRegister('eigentum')
        return
      case 'eintrag_doppelt':
        setRegister('hausgeld')
        setDialog('doppelt')
        return
      case 'konflikt':
        setDialog('konflikt') // AC-30
        return
      case 'nicht_gefunden':
        setWeg(true) // EC-1
        return
      case 'nicht_angemeldet':
        router.push(`/anmelden?weiter=${encodeURIComponent(neu ? '/wohnungen/neu' : `/wohnungen/${id}`)}`)
        return
      default:
        setDialog('fehler') // EC-3: inputs and "unsaved" stay
    }
  }

  // handleSubmit runs inside the submit event, never during render.
  const speichern = (ereignis: FormEvent<HTMLFormElement>) =>
    form.handleSubmit(
      () => {
        // EC-6: switching to sole ownership removes stored co-owners - only after confirmation.
        if (form.getValues('eigentumsform') === 'allein' && form.getValues('miteigentuemer').length > 0) {
          setDialog('miteigentuemer')
          return
        }
        return absenden()
      },
      (fehler) => zumErstenFehler(Object.keys(fehler))
    )(ereignis)

  function abbrechen() {
    form.reset() // AC-16: back to the stored state
  }

  async function loeschen() {
    setDialog(null)
    const ende = ladenBeginnen()
    try {
      const ergebnis = await wohnungLoeschen(id)
      if (ergebnis.ok) {
        bestaetigen('Wohnung gelöscht.')
        router.push('/wohnungen') // deliberately without the "unsaved" question: the apartment is gone
      } else if (ergebnis.code === 'nicht_angemeldet') {
        router.push(`/anmelden?weiter=${encodeURIComponent(`/wohnungen/${id}`)}`)
      } else if (ergebnis.code === 'hat_vertraege') {
        setDialog('hatVertraege') // PROJ-6 AC-29: the database refuses; the detail stays as it is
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
    geladeneVersion.current = -1 // the next server state replaces the form, whatever its version
    form.reset(form.getValues()) // the reload itself must not count as leaving with changes
    neuLaden(() => router.refresh())
  }

  useRahmenBereich({
    aktionen: {
      neu: { ausfuehren: () => navigieren('/wohnungen/neu'), verfuegbar: true },
      bearbeiten: {
        ausfuehren: () => {
          setRegister('allgemein')
          setTimeout(() => form.setFocus('bezeichnung'))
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
      {/* The tabs wrap the form: the panel "Verträge" lies outside of it (no nested forms, no accidental submit). */}
      <Tabs value={register} onValueChange={(wert) => setRegister(wert as Register)}>
        {/* BUG-1 / AC-35: method="post" - submitted before hydration, the inputs go into the body, never into the address. */}
        <form method="post" noValidate onSubmit={speichern} className="grid gap-3 p-3 md:p-4" aria-label={kopf}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="min-w-0 break-words text-lg font-bold md:text-base">{kopf}</h2>
            <div className="flex gap-2">
              <Button type="submit" className="bg-primary" disabled={speichert}>
                Speichern
              </Button>
              <Button type="button" variant="outline" onClick={abbrechen} disabled={speichert || !isDirty}>
                Abbrechen
              </Button>
            </div>
          </div>

          {fehlend.length > 0 && (
            <MessageBox kind="warning">
              Angaben unvollständig: {fehlend.join(', ')}. Speichern ist trotzdem möglich.
            </MessageBox>
          )}

          <div>
            <TabsList className="h-auto flex-wrap justify-start">
              {REGISTER.map((r) => (
                <TabsTrigger key={r.wert} value={r.wert}>
                  {r.titel}
                  {fehlerRegister.includes(r.wert) && (
                    <>
                      <span aria-hidden="true" className="ml-1 font-bold text-destructive">
                        !
                      </span>
                      <span className="sr-only"> (enthält Fehler)</span>
                    </>
                  )}
                </TabsTrigger>
              ))}
              {mitVertraegen && <TabsTrigger value="vertraege">Verträge</TabsTrigger>}
            </TabsList>
            <TabsContent value="allgemein">
              <RegisterAllgemein />
            </TabsContent>
            <TabsContent value="weg">
              <RegisterWeg />
            </TabsContent>
            <TabsContent value="kauf">
              <RegisterKaufAfa />
            </TabsContent>
            <TabsContent value="eigentum">
              <RegisterEigentum />
            </TabsContent>
            <TabsContent value="hausgeld">
              <RegisterHausgeld stichtag={stichtag} aktuellesJahr={aktuellesJahr} />
            </TabsContent>
            <TabsContent value="afa-plan">
              <RegisterAbschreibungsplan stichtag={stichtag} />
            </TabsContent>
          </div>
        </form>
        {mitVertraegen && (
          <TabsContent value="vertraege" className="-mt-1 px-3 pb-3 md:-mt-2 md:px-4 md:pb-4">
            {vertraege}
          </TabsContent>
        )}
      </Tabs>

      <Rueckfrage
        offen={dialog === 'loeschen'}
        titel="Wohnung löschen"
        bestaetigen="Löschen"
        destruktiv
        onBestaetigen={loeschen}
        onAbbrechen={() => setDialog(null)}
      >
        <p>{loeschFrage(gespeichert?.bezeichnung ?? '')}</p>
      </Rueckfrage>
      <Rueckfrage
        offen={dialog === 'konflikt'}
        titel="Wohnung geändert"
        bestaetigen="Neu laden"
        onBestaetigen={() => {
          setDialog(null)
          vomServerLaden()
        }}
        onAbbrechen={() => setDialog(null)}
      >
        <p>Diese Wohnung wurde inzwischen an anderer Stelle geändert.</p>
        <p>„Neu laden“ verwirft deine Eingaben und zeigt den aktuellen Stand.</p>
      </Rueckfrage>
      <Rueckfrage
        offen={dialog === 'miteigentuemer'}
        titel="Miteigentümer entfernen?"
        bestaetigen="Entfernen und speichern"
        destruktiv
        onBestaetigen={() => {
          setDialog(null)
          form.setValue('miteigentuemer', [], { shouldDirty: true })
          void absenden()
        }}
        onAbbrechen={() => setDialog(null)}
      >
        <p>Bei Alleineigentum gibt es keine Miteigentümer. Sollen die Miteigentümer dieser Wohnung entfernt werden?</p>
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
        offen={dialog === 'fehler' || dialog === 'loeschenFehler' || dialog === 'hatVertraege' || dialog === 'doppelt'}
        titel="Fehler"
        bestaetigen="OK"
        abbrechen={null}
        onBestaetigen={() => setDialog(null)}
        onAbbrechen={() => setDialog(null)}
      >
        <p>
          {dialog === 'doppelt'
            ? MELDUNG_DOPPELT
            : dialog === 'hatVertraege'
              ? MELDUNG_HAT_VERTRAEGE
              : dialog === 'loeschenFehler'
                ? 'Löschen hat nicht geklappt. Bitte versuche es erneut.'
                : MELDUNG_SPEICHERN}
        </p>
      </Rueckfrage>
    </FormProvider>
  )
}
