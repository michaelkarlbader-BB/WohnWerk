'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { FormProvider, useController, useForm, useFormContext, type FieldPath } from 'react-hook-form'
import { FeldZeile, fehlerAttribute } from '@/components/formular/feld-zeile'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { NichtGefunden } from '@/components/rahmen/inhalt-meldungen'
import { useRahmen, useRahmenBereich, useRahmenLaden } from '@/components/rahmen/rahmen-kontext'
import { GroupBox } from '@/components/retro/window'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { mieterLoeschen, mieterSpeichern, type SpeichernErgebnis } from '../mieter.actions'
import { ANREDEN, anzeigeName, loeschFrage, type Mieter, type MieterEingabe } from '../mieter.rules'
import { MELDUNG, alsFormular, leeresFormular, mieterSchema, type MieterFormular } from '../mieter.schema'

type Feld = FieldPath<MieterFormular>

const feldId = (name: string) => `mieter-${name}`

/** Order of the fields in the form: the first one with an error gets the focus. */
const FELDER: readonly Feld[] = ['anrede', 'vorname', 'nachname', 'telefon', 'email', 'strasse', 'plz', 'ort', 'notiz']

export const HINWEIS_NOTIZ = 'Bitte keine Angaben zu Gesundheit, Religion oder anderen sensiblen Themen.'
const MELDUNG_SPEICHERN = 'Speichern hat nicht geklappt. Bitte versuche es erneut.'
export const MELDUNG_HAT_VERTRAEGE = 'Der Mieter ist einem Mietvertrag zugeordnet und kann nicht gelöscht werden.'

// ---- Fields ---------------------------------------------------------------------------------

type TextFeldProps = {
  name: Exclude<Feld, 'anrede' | 'notiz'>
  label: string
  pflicht?: boolean
  hinweis?: ReactNode
} & Omit<ComponentProps<typeof Input>, 'name' | 'id' | 'value' | 'onChange' | 'onBlur'>

function TextFeld({ name, label, pflicht, hinweis, ...rest }: TextFeldProps) {
  const { control } = useFormContext<MieterFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label={label} pflicht={pflicht} fehler={fehler} hinweis={hinweis}>
      <Input
        autoComplete="off"
        {...rest}
        id={id}
        name={name}
        required={pflicht}
        aria-required={pflicht || undefined}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
        {...fehlerAttribute(id, fehler)}
      />
    </FeldZeile>
  )
}

function AnredeFeld() {
  const { control } = useFormContext<MieterFormular>()
  const {
    field: { value, onChange, ref },
    fieldState,
  } = useController({ control, name: 'anrede' })
  const id = feldId('anrede')
  return (
    <FeldZeile id={id} label="Anrede" fehler={fieldState.error?.message}>
      <RadioGroup
        id={id}
        aria-label="Anrede"
        className="flex flex-wrap gap-x-4 gap-y-0"
        value={value}
        onValueChange={onChange}
        ref={ref}
      >
        {ANREDEN.map(({ wert, beschriftung }) => (
          // 44 px row on the phone (PROJ-2 AC-26, lesson from PROJ-3 BUG-5)
          <Label key={wert ?? 'keine'} className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
            <RadioGroupItem id={`anrede-${wert ?? 'keine'}`} value={wert ?? ''} />
            {beschriftung}
          </Label>
        ))}
      </RadioGroup>
    </FeldZeile>
  )
}

function NotizFeld() {
  const { control } = useFormContext<MieterFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name: 'notiz' })
  const id = feldId('notiz')
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Notiz" fehler={fehler} hinweis={HINWEIS_NOTIZ}>
      <Textarea
        id={id}
        name="notiz"
        rows={4}
        maxLength={1000}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
        {...fehlerAttribute(id, fehler)}
      />
    </FeldZeile>
  )
}

// ---- Detail ---------------------------------------------------------------------------------

type Dialog = 'loeschen' | 'konflikt' | 'fehler' | 'loeschenFehler' | 'hatVertraege' | 'neuLaden' | 'dublette' | null

type Register = 'kontaktdaten' | 'vertraege'

type MieterDetailProps = {
  /** The stored tenant; null for a new one (`/mieter/neu`). */
  mieter: Mieter | null
  /**
   * Content of the tab "Verträge", put together by the route (PROJ-6 AC-31). Only given for a stored
   * tenant; with it the detail gets the tabs "Kontaktdaten" · "Verträge", without it it is the plain form.
   */
  vertraege?: ReactNode
}

/** Detail of one tenant; also the form for a new one (AC-6 – AC-12, AC-17, AC-18, AC-24; PROJ-6 AC-31, AC-32). */
export function MieterDetail({ mieter, vertraege }: MieterDetailProps) {
  const router = useRouter()
  const { bestaetigen, navigieren, ladenBeginnen } = useRahmen()

  // EC-2: the id of a new tenant is chosen here, in the browser - a repeated request hits the same id.
  const [id] = useState(() => mieter?.id ?? crypto.randomUUID())
  const [neu, setNeu] = useState(mieter === null)
  const [version, setVersion] = useState(mieter?.version ?? 0)
  // Header and delete question show the stored name, not what is being typed.
  const [gespeichert, setGespeichert] = useState<Pick<MieterEingabe, 'vorname' | 'nachname'> | null>(
    mieter ? { vorname: mieter.vorname, nachname: mieter.nachname } : null,
  )
  const [register, setRegister] = useState<Register>('kontaktdaten')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dublette, setDublette] = useState('')
  const [weg, setWeg] = useState(false)
  const [speichert, setSpeichert] = useState(false)
  const [laedtNeu, neuLaden] = useTransition()
  const laeuft = useRef(false)
  useRahmenLaden(speichert || laedtNeu)

  const form = useForm<MieterFormular, unknown, MieterEingabe>({
    defaultValues: mieter ? alsFormular(mieter) : leeresFormular(),
    resolver: zodResolver(mieterSchema),
  })
  const { isDirty } = form.formState

  // A newer stored state from the server (after "Neu laden" / "Aktualisieren") replaces the form.
  const geladeneVersion = useRef(mieter?.version ?? 0)
  useEffect(() => {
    if (!mieter || mieter.version === geladeneVersion.current) return
    geladeneVersion.current = mieter.version
    form.reset(alsFormular(mieter))
    setVersion(mieter.version)
    setGespeichert({ vorname: mieter.vorname, nachname: mieter.nachname })
  }, [mieter, form])

  const kopf = gespeichert ? anzeigeName(gespeichert) : 'Neuer Mieter'
  const mitVertraegen = vertraege != null
  const zurAnmeldung = () =>
    router.push(`/anmelden?weiter=${encodeURIComponent(neu ? '/mieter/neu' : `/mieter/${id}`)}`)

  function zumErstenFehler(felder: readonly string[]) {
    const erstes = FELDER.find((f) => felder.includes(f))
    if (!erstes) return
    setRegister('kontaktdaten') // all fields live there
    setTimeout(() => form.setFocus(erstes))
  }

  async function absenden(dubletteOk: boolean) {
    if (laeuft.current) return // EC-2: one request at a time
    laeuft.current = true
    setSpeichert(true)
    const werte = form.getValues()
    let ergebnis: SpeichernErgebnis
    try {
      ergebnis = await mieterSpeichern({ neu, id, version, dubletteOk, werte })
    } catch {
      ergebnis = { ok: false, code: 'dienst_nicht_erreichbar' } // EC-3: connection lost
    } finally {
      laeuft.current = false
      setSpeichert(false)
    }

    if (ergebnis.ok) {
      const stand = mieterSchema.parse(werte) // the stored, trimmed values
      geladeneVersion.current = ergebnis.version
      setVersion(ergebnis.version)
      form.reset(alsFormular(stand)) // clears "unsaved"
      setGespeichert({ vorname: stand.vorname, nachname: stand.nachname })
      bestaetigen('Mieter gespeichert.')
      if (neu) {
        setNeu(false)
        router.replace(`/mieter/${id}`) // AC-6: the new tenant's detail opens
      }
      return
    }

    switch (ergebnis.code) {
      case 'name_vorhanden':
        setDublette(ergebnis.name) // AC-8: ask, save only after "Speichern"
        setDialog('dublette')
        return
      case 'eingabe': {
        const feldFehler = 'feldFehler' in ergebnis ? (ergebnis.feldFehler ?? {}) : {}
        for (const [feld, message] of Object.entries(feldFehler)) {
          form.setError(feld as Feld, { type: 'server', message })
        }
        zumErstenFehler(Object.keys(feldFehler))
        return
      }
      case 'konflikt':
        setDialog('konflikt') // AC-18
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
      () => absenden(false),
      (fehler) => zumErstenFehler(Object.keys(fehler)),
    )(ereignis)

  function abbrechen() {
    form.reset() // AC-11: back to the stored state
  }

  async function loeschen() {
    setDialog(null)
    const ende = ladenBeginnen()
    try {
      const ergebnis = await mieterLoeschen(id)
      if (ergebnis.ok) {
        bestaetigen('Mieter gelöscht.')
        router.push('/mieter') // deliberately without the "unsaved" question: the tenant is gone
      } else if (ergebnis.code === 'nicht_angemeldet') {
        zurAnmeldung()
      } else if (ergebnis.code === 'hat_vertraege') {
        setDialog('hatVertraege') // PROJ-6 AC-32: the database refuses; the detail stays as it is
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
    if (neu) {
      // Lesson from PROJ-3 BUG-11: after a conflict on "new" the stored tenant lives at its own address.
      router.replace(`/mieter/${id}`)
      return
    }
    geladeneVersion.current = -1 // the next server state replaces the form, whatever its version
    neuLaden(() => router.refresh())
  }

  useRahmenBereich({
    aktionen: {
      neu: { ausfuehren: () => navigieren('/mieter/neu'), verfuegbar: true },
      bearbeiten: {
        ausfuehren: () => {
          setRegister('kontaktdaten')
          setTimeout(() => form.setFocus('vorname'))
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

  const felder = (
    <>
      <GroupBox title="Person">
        <div className="grid gap-2">
          <AnredeFeld />
          {/* A new tenant starts in the first name (the order of the form). */}
          <TextFeld name="vorname" label="Vorname" maxLength={50} autoFocus={mieter === null} />
          <TextFeld name="nachname" label="Nachname" pflicht maxLength={50} />
        </div>
      </GroupBox>
      <GroupBox title="Kontakt">
        <div className="grid gap-2">
          <TextFeld name="telefon" label="Telefon" type="tel" inputMode="tel" maxLength={30} />
          <TextFeld name="email" label="E-Mail" type="email" inputMode="email" maxLength={254} />
        </div>
      </GroupBox>
      <GroupBox title="Weitere Anschrift">
        <div className="grid gap-2">
          <p className="text-muted-foreground">z. B. neue Anschrift nach dem Auszug – ganz ausfüllen oder leer lassen.</p>
          <TextFeld name="strasse" label="Straße und Hausnummer" maxLength={100} />
          <TextFeld name="plz" label="PLZ" maxLength={10} className="md:max-w-32" />
          <TextFeld name="ort" label="Ort" maxLength={60} />
        </div>
      </GroupBox>
      <GroupBox title="Notiz">
        <NotizFeld />
      </GroupBox>
    </>
  )

  const formular = (
    // method="post": submitted before hydration, the inputs go into the body, never into the address (AC-25).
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

      {mitVertraegen ? (
        <div>
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="kontaktdaten">Kontaktdaten</TabsTrigger>
            <TabsTrigger value="vertraege">Verträge</TabsTrigger>
          </TabsList>
          {/* Stays mounted while "Verträge" is open: unsaved inputs survive the switch (PROJ-6 AC-18). */}
          <TabsContent value="kontaktdaten" forceMount className="grid gap-3 data-[state=inactive]:hidden">
            {felder}
          </TabsContent>
        </div>
      ) : (
        felder
      )}
    </form>
  )

  return (
    <FormProvider {...form}>
      {mitVertraegen ? (
        // The tabs wrap the form: the panel "Verträge" lies outside of it (no nested forms, no accidental submit).
        <Tabs value={register} onValueChange={(wert) => setRegister(wert as Register)}>
          {formular}
          <TabsContent value="vertraege" className="-mt-1 px-3 pb-3 md:-mt-2 md:px-4 md:pb-4">
            {vertraege}
          </TabsContent>
        </Tabs>
      ) : (
        formular
      )}

      <Rueckfrage
        offen={dialog === 'dublette'}
        titel="Gleicher Name"
        bestaetigen="Speichern"
        onBestaetigen={() => {
          setDialog(null)
          void absenden(true)
        }}
        onAbbrechen={() => setDialog(null)}
      >
        <p>{MELDUNG.nameVorhanden(dublette)}</p>
      </Rueckfrage>
      <Rueckfrage
        offen={dialog === 'loeschen'}
        titel="Mieter löschen"
        bestaetigen="Löschen"
        destruktiv
        onBestaetigen={loeschen}
        onAbbrechen={() => setDialog(null)}
      >
        <p>{gespeichert ? loeschFrage(gespeichert) : ''}</p>
      </Rueckfrage>
      <Rueckfrage
        offen={dialog === 'konflikt'}
        titel="Mieter geändert"
        bestaetigen="Neu laden"
        onBestaetigen={() => {
          setDialog(null)
          vomServerLaden()
        }}
        onAbbrechen={() => setDialog(null)}
      >
        <p>Dieser Mieter wurde inzwischen an anderer Stelle geändert.</p>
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
        offen={dialog === 'fehler' || dialog === 'loeschenFehler' || dialog === 'hatVertraege'}
        titel="Fehler"
        bestaetigen="OK"
        abbrechen={null}
        onBestaetigen={() => setDialog(null)}
        onAbbrechen={() => setDialog(null)}
      >
        <p>
          {dialog === 'hatVertraege'
            ? MELDUNG_HAT_VERTRAEGE
            : dialog === 'loeschenFehler'
              ? 'Löschen hat nicht geklappt. Bitte versuche es erneut.'
              : MELDUNG_SPEICHERN}
        </p>
      </Rueckfrage>
    </FormProvider>
  )
}
