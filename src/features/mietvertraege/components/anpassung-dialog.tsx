'use client'

// Dialog "Mietanpassung" (PROJ-7): new or edit, saved at once through its own Server Action -
// independent of the lease form (AC-10). Inputs hang on the rent item's ID; "bisher" is always
// the rent the day before Gültig ab, computed without the adjustment being edited (AC-6, AC-13).
import { useRef, useState, type FormEvent } from 'react'
import { useController, useFieldArray, useForm, useWatch, type Control, type FieldPath } from 'react-hook-form'
import { BetragFeld } from '@/components/formular/betrag-feld'
import { FeldZeile, fehlerAttribute } from '@/components/formular/feld-zeile'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { useRahmenLaden } from '@/components/rahmen/rahmen-kontext'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { dezimalLesen, dezimalText, euroText, gueltigesDatum, type Datum } from '@/lib/betrag-datum.rules'
import { mietanpassungSpeichern, type AnpassungSpeichernErgebnis } from '../mietanpassung.actions'
import {
  DATUM_BELEGT,
  HINWEIS_GRUND,
  KEIN_AUSGANGSWERT,
  KEINE_AENDERUNG,
  KONFLIKT,
  SPEICHERN_FEHLGESCHLAGEN,
  ausserhalbZeitraumText,
  basisIndex,
  gueltigAbPruefen,
  indexVorschlag,
  mieteAmTag,
  spaeterGeaendertText,
  standAmVortag,
  summeCent,
  teilName,
  type Mietanpassung,
  type MietTeil,
} from '../mietanpassung.rules'
import { anpassungSchema, indexLesen, HINZU_MAX, type AnpassungFormular, type HinzuArt, type HinzuFormular } from '../mietanpassung.schema'
import type { Vertragsart } from '../mietvertrag.rules'

/** Shown when the database rejects the combination (e.g. a second BK on one day). */
export const MELDUNG_VERLAUF_UNGUELTIG = 'Die Eingaben passen nicht zum Mietverlauf. Bitte prüfe die Beträge und Bestandteile.'

type Position = { neu: string; entfaellt: boolean }

type DialogFormular = {
  gueltigAb: string
  grund: string
  indexStand: string
  /** Keyed by the rent item's ID - a row and its input vanish together (AC-6). */
  positionen: Record<string, Position>
  hinzu: HinzuFormular[]
}

export type AnpassungDialogProps = {
  vertragId: string
  /** The stored adjustment, or null for a new one. */
  anpassung: Mietanpassung | null
  /** ID of a new adjustment, chosen in the browser when the dialog opens (EC-1). */
  neueId: string
  /** All rent items of the lease (from the start and added ones). */
  teile: readonly MietTeil[]
  anpassungen: readonly Mietanpassung[]
  zeitraum: { beginn: Datum; ende: Datum | null }
  vertragsart: Vertragsart
  vertragIndexZehntel: number | null
  /** Today in Europe/Berlin, from the server. */
  heute: Datum
  onGespeichert: () => void
  /** "Neu laden" after a conflict: the caller reloads the server state (AC-30). */
  onNeuLaden: () => void
  onNichtGefunden: () => void
  onNichtAngemeldet: () => void
  onSchliessen: () => void
}

const cent = (text: string): number | null => {
  const gelesen = dezimalLesen(text, 2)
  return gelesen.ok ? gelesen.wert : null
}
const geld = (wert: number) => dezimalText(wert, 2)
const feldId = (name: string) => `anpassung-${name.replaceAll('.', '-')}`

function startwerte(anpassung: Mietanpassung | null, teile: readonly MietTeil[]): DialogFormular {
  if (!anpassung) return { gueltigAb: '', grund: '', indexStand: '', positionen: {}, hinzu: [] }
  return {
    gueltigAb: anpassung.gueltigAb,
    grund: anpassung.grund,
    indexStand: anpassung.indexStandZehntel === null ? '' : dezimalText(anpassung.indexStandZehntel, 1),
    positionen: Object.fromEntries(
      anpassung.aenderungen.map((a) => [a.bestandteilId, { neu: a.neuCent === null ? '' : geld(a.neuCent), entfaellt: a.neuCent === null }])
    ),
    hinzu: teile
      .filter((t) => t.hinzugefuegtDurch === anpassung.id)
      .sort((a, b) => a.position - b.position)
      .map((t) => ({
        id: t.id,
        art: t.art as HinzuArt,
        bezeichnung: t.bezeichnung ?? '',
        betrag: geld(t.monatCent),
        pauschale: t.pauschale,
      })),
  }
}

type Meldung = 'konflikt' | 'spaeter' | 'fehler' | 'verlauf' | null

export function AnpassungDialog(props: AnpassungDialogProps) {
  const { vertragId, anpassung, neueId, teile, anpassungen, zeitraum, vertragsart, vertragIndexZehntel, heute } = props
  const id = anpassung?.id ?? neueId
  const ohne = anpassung?.id ?? null

  const form = useForm<DialogFormular>({ defaultValues: startwerte(anpassung, teile) })
  const hinzu = useFieldArray({ control: form.control, name: 'hinzu', keyName: 'schluessel' })
  const [gueltigAb, positionen, hinzuWerte, indexStand] = useWatch({
    control: form.control,
    name: ['gueltigAb', 'positionen', 'hinzu', 'indexStand'],
  })

  const [speichert, setSpeichert] = useState(false)
  const laeuft = useRef(false)
  const [meldung, setMeldung] = useState<Meldung>(null)
  const [spaeterDatum, setSpaeterDatum] = useState<Datum>('')
  const [formFehler, setFormFehler] = useState<string | null>(null)
  const [hinzuFehler, setHinzuFehler] = useState<string | null>(null)
  const [indexHinweis, setIndexHinweis] = useState<string | null>(null)
  useRahmenLaden(speichert)

  // AC-6: without a valid date the rent today (or at the start of a future rental) is shown.
  const datum = gueltigesDatum(gueltigAb.trim()) ? gueltigAb.trim() : null
  const stand = datum
    ? standAmVortag(teile, anpassungen, datum, ohne)
    : mieteAmTag(teile, anpassungen, heute < zeitraum.beginn ? zeitraum.beginn : heute, ohne)
  const kalt = stand.find((t) => t.art === 'kaltmiete') ?? null

  const hatArt = (art: HinzuArt) => stand.some((t) => t.art === art) || (hinzuWerte ?? []).some((x) => x.art === art)
  const indexSichtbar = vertragsart === 'index' || (anpassung?.indexStandZehntel ?? null) !== null

  // AC-9: running total; empty or invalid inputs count as unchanged (never NaN).
  const bisherCent = summeCent(stand)
  const neuCent =
    stand.reduce((summe, t) => {
      const p = positionen?.[t.id]
      if (p?.entfaellt) return summe
      const wert = p ? cent(p.neu) : null
      return summe + (wert ?? t.monatCent)
    }, 0) + (hinzuWerte ?? []).reduce((summe, x) => summe + (cent(x.betrag) ?? 0), 0)

  /** AC-15, AC-16: proposal on leaving the index field; the user may overwrite it. */
  function indexVerlassen() {
    const neu = indexLesen(form.getValues('indexStand'))
    if (neu === null || neu === undefined) {
      setIndexHinweis(null)
      return
    }
    const basis = basisIndex(anpassungen, datum, ohne, vertragIndexZehntel)
    if (basis === null) {
      setIndexHinweis(KEIN_AUSGANGSWERT)
      return
    }
    if (!kalt) return
    const vorschlag = indexVorschlag(kalt.monatCent, neu, basis)
    form.setValue(`positionen.${kalt.id}`, { neu: geld(vorschlag.cent), entfaellt: false }, { shouldDirty: true })
    setIndexHinweis(vorschlag.text)
  }

  /** The dialog values as the schema expects them; "neu = bisher" is no change (AC-18). */
  function alsFormular(): { werte: AnpassungFormular; zeilen: string[] } {
    const werte = form.getValues()
    const zeilen: string[] = []
    const aenderungen: AnpassungFormular['aenderungen'] = []
    for (const t of stand) {
      const p = werte.positionen[t.id]
      if (!p) continue
      const leer = p.neu.trim() === ''
      if (!p.entfaellt && (leer || cent(p.neu) === t.monatCent)) continue
      zeilen.push(t.id)
      aenderungen.push({ bestandteilId: t.id, art: t.art, neu: p.entfaellt ? '' : p.neu, entfaellt: p.entfaellt })
    }
    return {
      werte: { gueltigAb: werte.gueltigAb, grund: werte.grund, indexStand: indexSichtbar ? werte.indexStand : '', aenderungen, hinzu: werte.hinzu },
      zeilen,
    }
  }

  /** Puts schema/server messages on their fields; "aenderungen.2.neu" → the row's own field. */
  function fehlerSetzen(feldFehler: Record<string, string>, zeilen: readonly string[]) {
    let erstes: string | null = null
    for (const [pfad, message] of Object.entries(feldFehler)) {
      const teilePfad = pfad.split('.')
      let ziel: string | null = null
      if (pfad === 'aenderungen' || pfad === 'formular') setFormFehler(message)
      else if (pfad === 'hinzu') setHinzuFehler(message)
      else if (teilePfad[0] === 'aenderungen') ziel = `positionen.${zeilen[Number(teilePfad[1])]}.neu`
      else ziel = pfad
      if (ziel) {
        form.setError(ziel as FieldPath<DialogFormular>, { type: 'server', message })
        erstes ??= ziel
      }
    }
    // A row is registered as "positionen.<id>" (amount and switch together); its ref is the amount field.
    const fokus = erstes?.replace(/^(positionen\.[^.]+)\.neu$/, '$1')
    if (fokus) setTimeout(() => form.setFocus(fokus as FieldPath<DialogFormular>))
  }

  async function absenden() {
    if (laeuft.current) return // EC-1: one request at a time
    form.clearErrors()
    setFormFehler(null)
    setHinzuFehler(null)
    const { werte, zeilen } = alsFormular()

    const geprueft = anpassungSchema.safeParse(werte)
    const feldFehler: Record<string, string> = {}
    if (!geprueft.success) {
      for (const issue of geprueft.error.issues) feldFehler[issue.path.map(String).join('.') || 'formular'] ??= issue.message
    }
    // AC-19 right away; the database checks it again against the current state.
    if (datum && !feldFehler.gueltigAb) {
      const zeitraumFehler = gueltigAbPruefen(datum, zeitraum.beginn, zeitraum.ende)
      if (zeitraumFehler) feldFehler.gueltigAb = zeitraumFehler
    }
    if (Object.keys(feldFehler).length > 0) {
      fehlerSetzen(feldFehler, zeilen)
      return
    }

    laeuft.current = true
    setSpeichert(true)
    let ergebnis: AnpassungSpeichernErgebnis
    try {
      ergebnis = await mietanpassungSpeichern({ neu: anpassung === null, id, vertragId, version: anpassung?.version ?? 0, werte })
    } catch {
      ergebnis = { ok: false, code: 'dienst_nicht_erreichbar' } // EC-6: connection lost
    } finally {
      laeuft.current = false
      setSpeichert(false)
    }

    if (ergebnis.ok) {
      props.onGespeichert()
      return
    }
    switch (ergebnis.code) {
      case 'ungueltig':
        if ('feldFehler' in ergebnis && ergebnis.feldFehler) fehlerSetzen(ergebnis.feldFehler, zeilen)
        else setMeldung('verlauf')
        return
      case 'ausserhalb_zeitraum':
        // The period from the database, not from a possibly outdated form (design.md).
        if ('beginn' in ergebnis) fehlerSetzen({ gueltigAb: ausserhalbZeitraumText(ergebnis.beginn, ergebnis.ende) }, zeilen)
        return
      case 'datum_belegt':
        fehlerSetzen({ gueltigAb: DATUM_BELEGT }, zeilen) // AC-20, EC-2
        return
      case 'keine_aenderung':
        setFormFehler(KEINE_AENDERUNG) // AC-18
        return
      case 'bestandteil_spaeter_geaendert':
        if ('gueltigAb' in ergebnis) setSpaeterDatum(ergebnis.gueltigAb)
        setMeldung('spaeter') // EC-4
        return
      case 'konflikt':
        setMeldung('konflikt') // AC-30
        return
      case 'nicht_gefunden':
        props.onNichtGefunden() // EC-5, AC-31
        return
      case 'nicht_angemeldet':
        props.onNichtAngemeldet()
        return
      default:
        setMeldung('fehler') // EC-6: the dialog stays open with the inputs
    }
  }

  // handleSubmit runs inside the submit event, never during render. React passes events on through
  // the portal: without stopPropagation the surrounding lease form would be submitted, too.
  const senden = (ereignis: FormEvent<HTMLFormElement>) => {
    ereignis.stopPropagation()
    return form.handleSubmit(() => absenden())(ereignis)
  }

  function hinzufuegen(art: HinzuArt) {
    setHinzuFehler(null)
    hinzu.append({ id: crypto.randomUUID(), art, bezeichnung: '', betrag: '', pauschale: false })
  }

  const titel = anpassung ? 'Mietanpassung bearbeiten' : 'Neue Mietanpassung'

  return (
    <>
      <Dialog open onOpenChange={(offen) => !offen && !speichert && props.onSchliessen()}>
        {/* Phone: full screen (design.md); the built-in close button (English label) is hidden. */}
        <DialogContent className="edge-raised flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 border-0 bg-background p-1 text-foreground sm:rounded-none md:h-auto md:max-h-[90dvh] md:w-[calc(100%-2rem)] md:max-w-2xl [&>button:last-child]:hidden">
          <DialogTitle className="titlebar truncate px-2 py-1 text-base font-bold leading-normal tracking-normal md:text-sm">{titel}</DialogTitle>
          <DialogDescription className="sr-only">Gültig ab, Grund und die geänderten Mietbestandteile.</DialogDescription>
          {/* method="post": submitted before hydration, the inputs go into the body, never into the address. */}
          <form method="post" noValidate onSubmit={senden} className="flex min-h-0 flex-1 flex-col" aria-label={titel}>
            <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-3">
              <DatumFeld control={form.control} />
              <GrundFeld control={form.control} />
              {indexSichtbar && <IndexFeld control={form.control} onVerlassen={indexVerlassen} hinweis={indexHinweis} />}

              <fieldset className="grid gap-2">
                <legend className="mb-1 font-bold">Mietbestandteile</legend>
                {formFehler && (
                  <p role="alert" className="text-destructive">
                    {formFehler}
                  </p>
                )}
                <div aria-hidden="true" className="hidden gap-x-2 text-muted-foreground md:grid md:grid-cols-[minmax(0,1fr)_7rem_10rem_8rem]">
                  <span>Bestandteil</span>
                  <span className="text-right">bisher</span>
                  <span>neu</span>
                  <span />
                </div>
                {stand.map((t) => (
                  <BestandteilZeile key={t.id} control={form.control} teil={t} />
                ))}
              </fieldset>

              <fieldset className="grid gap-2">
                <legend className="mb-1 font-bold">Hinzugefügte Bestandteile</legend>
                {hinzu.fields.map((eintrag, index) => (
                  <HinzuZeile key={eintrag.schluessel} control={form.control} index={index} art={eintrag.art} onEntfernen={() => hinzu.remove(index)} />
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" disabled={hinzu.fields.length >= HINZU_MAX} onClick={() => hinzufuegen('zuschlag')}>
                    Zuschlag hinzufügen
                  </Button>
                  {!hatArt('betriebskosten') && (
                    <Button type="button" variant="outline" onClick={() => hinzufuegen('betriebskosten')}>
                      Betriebskosten hinzufügen
                    </Button>
                  )}
                  {!hatArt('heizkosten') && (
                    <Button type="button" variant="outline" onClick={() => hinzufuegen('heizkosten')}>
                      Heizkosten hinzufügen
                    </Button>
                  )}
                </div>
                {hinzuFehler && (
                  <p role="alert" className="text-destructive">
                    {hinzuFehler}
                  </p>
                )}
              </fieldset>

              <p className="font-bold" aria-live="polite">
                Gesamtmiete bisher <span className="tabular-nums">{euroText(bisherCent)}</span> → neu{' '}
                <span className="tabular-nums">{euroText(neuCent)}</span>
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-border p-3">
              <Button type="submit" className="bg-primary" disabled={speichert}>
                OK
              </Button>
              <Button type="button" variant="outline" disabled={speichert} onClick={props.onSchliessen}>
                Abbrechen
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Rueckfrage
        offen={meldung === 'konflikt'}
        titel="Mietanpassung geändert"
        bestaetigen="Neu laden"
        onBestaetigen={() => {
          setMeldung(null)
          props.onNeuLaden()
        }}
        onAbbrechen={() => setMeldung(null)}
      >
        <p>{KONFLIKT}</p>
        <p>„Neu laden“ verwirft deine Eingaben und zeigt den aktuellen Stand.</p>
      </Rueckfrage>
      <Rueckfrage
        offen={meldung === 'spaeter' || meldung === 'fehler' || meldung === 'verlauf'}
        titel={meldung === 'fehler' ? 'Fehler' : 'Mietanpassung'}
        bestaetigen="OK"
        abbrechen={null}
        onBestaetigen={() => setMeldung(null)}
        onAbbrechen={() => setMeldung(null)}
      >
        <p>
          {meldung === 'spaeter' ? spaeterGeaendertText(spaeterDatum) : meldung === 'verlauf' ? MELDUNG_VERLAUF_UNGUELTIG : SPEICHERN_FEHLGESCHLAGEN}
        </p>
      </Rueckfrage>
    </>
  )
}

// ---- Fields -----------------------------------------------------------------------------------

type FeldProps = { control: Control<DialogFormular> }

function DatumFeld({ control }: FeldProps) {
  const {
    field: { value, onChange, onBlur, ref, name },
    fieldState,
  } = useController({ control, name: 'gueltigAb' })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Gültig ab" pflicht fehler={fehler}>
      <Input id={id} ref={ref} name={name} type="date" className="md:max-w-44" value={value} onChange={onChange} onBlur={onBlur} {...fehlerAttribute(id, fehler)} />
    </FeldZeile>
  )
}

function GrundFeld({ control }: FeldProps) {
  const {
    field: { value, onChange, onBlur, ref, name },
    fieldState,
  } = useController({ control, name: 'grund' })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Grund" pflicht fehler={fehler} hinweis={HINWEIS_GRUND}>
      <Textarea id={id} ref={ref} name={name} rows={2} maxLength={250} value={value} onChange={onChange} onBlur={onBlur} {...fehlerAttribute(id, fehler)} />
    </FeldZeile>
  )
}

function IndexFeld({ control, onVerlassen, hinweis }: FeldProps & { onVerlassen: () => void; hinweis: string | null }) {
  const {
    field: { value, onChange, onBlur, ref, name },
    fieldState,
  } = useController({ control, name: 'indexStand' })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label="Neuer Indexstand" fehler={fehler} hinweis={hinweis ?? undefined}>
      <BetragFeld
        id={id}
        ref={ref}
        name={name}
        stellen={1}
        placeholder="z. B. 123,4"
        className="md:max-w-44"
        value={value}
        onChange={onChange}
        onBlur={() => {
          onBlur()
          onVerlassen()
        }}
        {...fehlerAttribute(id, fehler)}
      />
    </FeldZeile>
  )
}

/** One rent item valid the day before: name · bisher · neu · "entfällt" (not for the base rent). */
function BestandteilZeile({ control, teil }: FeldProps & { teil: MietTeil }) {
  const {
    field: { value, onChange, onBlur, ref, name },
    fieldState,
  } = useController({ control, name: `positionen.${teil.id}`, defaultValue: { neu: '', entfaellt: false } })
  const position = value ?? { neu: '', entfaellt: false }
  const name_ = teilName(teil)
  const id = feldId(`positionen.${teil.id}.neu`)
  const fehler = fieldState.error?.message ?? (fieldState.error as { neu?: { message?: string } } | undefined)?.neu?.message
  return (
    <div role="group" aria-label={name_} className="grid gap-x-2 gap-y-1 border-b border-border pb-2 md:grid-cols-[minmax(0,1fr)_7rem_10rem_8rem] md:items-center md:border-0 md:pb-0">
      <Label htmlFor={id} className="min-h-11 content-center md:min-h-0">
        {name_}
      </Label>
      <span className="tabular-nums md:text-right">
        <span className="md:sr-only">bisher </span>
        {euroText(teil.monatCent)}
      </span>
      <BetragFeld
        id={id}
        ref={ref}
        name={`${name}.neu`}
        aria-label={`${name_} neu`}
        placeholder="unverändert"
        disabled={position.entfaellt}
        value={position.entfaellt ? '' : position.neu}
        onChange={(neu) => onChange({ ...position, neu })}
        onBlur={onBlur}
        {...fehlerAttribute(id, fehler)}
      />
      {teil.art === 'kaltmiete' ? (
        <span />
      ) : (
        <Label className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
          <Switch aria-label={`${name_} entfällt`} checked={position.entfaellt} onCheckedChange={(entfaellt) => onChange({ ...position, entfaellt })} />
          entfällt
        </Label>
      )}
      {fehler && (
        <p id={`${id}-fehler`} className="text-destructive md:col-span-4">
          {fehler}
        </p>
      )}
    </div>
  )
}

const HINZU_NAME: Record<HinzuArt, string> = { zuschlag: 'Zuschlag', betriebskosten: 'Betriebskosten', heizkosten: 'Heizkosten' }

/** An added item: surcharge with name and amount, or BK/HK with amount and "Pauschale". */
function HinzuZeile({ control, index, art, onEntfernen }: FeldProps & { index: number; art: HinzuArt; onEntfernen: () => void }) {
  const bezeichnung = useController({ control, name: `hinzu.${index}.bezeichnung` })
  const betrag = useController({ control, name: `hinzu.${index}.betrag` })
  const pauschale = useController({ control, name: `hinzu.${index}.pauschale` })
  const { value: bezWert, onChange: bezAendern, onBlur: bezVerlassen, ref: bezRef } = bezeichnung.field
  const { value: betragWert, onChange: betragAendern, onBlur: betragVerlassen, ref: betragRef } = betrag.field
  const { value: pauschaleWert, onChange: pauschaleAendern } = pauschale.field
  const titel = `${HINZU_NAME[art]} (neu)`
  const bezId = feldId(`hinzu.${index}.bezeichnung`)
  const betragId = feldId(`hinzu.${index}.betrag`)
  const bezFehler = bezeichnung.fieldState.error?.message
  const betragFehler = betrag.fieldState.error?.message
  return (
    <div role="group" aria-label={titel} className="grid gap-x-2 gap-y-1 border-b border-border pb-2 md:grid-cols-[minmax(0,1fr)_10rem_auto] md:items-start md:border-0 md:pb-0">
      {art === 'zuschlag' ? (
        <div className="grid min-w-0 gap-1">
          <Label htmlFor={bezId}>Bezeichnung</Label>
          <Input id={bezId} ref={bezRef} name={bezeichnung.field.name} placeholder="z. B. Stellplatz" maxLength={100} value={bezWert} onChange={bezAendern} onBlur={bezVerlassen} {...fehlerAttribute(bezId, bezFehler)} />
          {bezFehler && (
            <p id={`${bezId}-fehler`} className="text-destructive">
              {bezFehler}
            </p>
          )}
        </div>
      ) : (
        <div className="grid min-w-0 gap-1">
          <span className="font-bold">{titel}</span>
          <Label className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
            <Switch aria-label={`${HINZU_NAME[art]}: Pauschale statt Vorauszahlung`} checked={pauschaleWert} onCheckedChange={pauschaleAendern} />
            Pauschale statt Vorauszahlung
          </Label>
        </div>
      )}
      <div className="grid min-w-0 gap-1">
        <Label htmlFor={betragId}>Betrag</Label>
        <BetragFeld id={betragId} ref={betragRef} name={betrag.field.name} value={betragWert} onChange={betragAendern} onBlur={betragVerlassen} {...fehlerAttribute(betragId, betragFehler)} />
        {betragFehler && (
          <p id={`${betragId}-fehler`} className="text-destructive">
            {betragFehler}
          </p>
        )}
      </div>
      <div className="md:self-end">
        <Button type="button" variant="outline" aria-label={`${titel} entfernen`} onClick={onEntfernen}>
          ✕
        </Button>
      </div>
    </div>
  )
}
