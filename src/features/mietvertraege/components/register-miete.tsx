'use client'

import type { ReactNode } from 'react'
import { useController, useFieldArray, useFormContext, useFormState, useWatch, type FieldError } from 'react-hook-form'
import { GroupBox } from '@/components/retro/window'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { BetragFeld } from '@/components/formular/betrag-feld'
import { FeldZeile, fehlerAttribute } from '@/components/formular/feld-zeile'
import { dezimalLesen, euroText, gueltigesDatum, type Datum } from '@/lib/betrag-datum.rules'
import {
  aktuelleMiete,
  aktuelleMieteText,
  naechsteAnpassung,
  naechsteAnpassungText,
  teilName,
  type AnpassungKern,
  type MietTeil,
} from '../mietanpassung.rules'
import { gesamtmieteCent, mieteAbText } from '../mietvertrag.rules'
import { ZUSCHLAEGE_MAX, type MietvertragFormular } from '../mietvertrag.schema'

type BetragName = 'kaltmiete.betrag' | 'betriebskosten.betrag' | 'heizkosten.betrag'
type PauschaleName = 'betriebskosten.pauschale' | 'heizkosten.pauschale'

const feldId = (name: string) => `mietvertrag-${name.replaceAll('.', '-')}`

/** Empty or invalid amounts count as 0 so the live total never shows NaN (EC-10). */
const centOderNull = (text: string | undefined) => {
  const gelesen = dezimalLesen(text ?? '', 2)
  return gelesen.ok && gelesen.wert !== null ? gelesen.wert : 0
}

const datumOderNull = (wert: string | undefined) => (wert && gueltigesDatum(wert.trim()) ? wert.trim() : null)

/** Message of a field array's own error (set directly or as `root`). */
function listenMeldung(fehler: unknown): string | undefined {
  if (!fehler || typeof fehler !== 'object') return undefined
  const f = fehler as FieldError & { root?: FieldError }
  if (typeof f.message === 'string') return f.message
  return f.root?.message
}

function Einheit() {
  return <span className="shrink-0 text-muted-foreground">€ / Monat</span>
}

function BetragZeile({ name, label, pflicht, children }: { name: BetragName; label: string; pflicht?: boolean; children?: ReactNode }) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, onBlur, ref },
    fieldState,
  } = useController({ control, name })
  const id = feldId(name)
  const fehler = fieldState.error?.message
  return (
    <FeldZeile id={id} label={label} pflicht={pflicht} fehler={fehler}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="flex items-center gap-2">
          <BetragFeld
            id={id}
            ref={ref}
            name={name}
            className="md:max-w-44"
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            {...fehlerAttribute(id, fehler)}
          />
          <Einheit />
        </div>
        {children}
      </div>
    </FeldZeile>
  )
}

function PauschaleSchalter({ name, kurz }: { name: PauschaleName; kurz: string }) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value, onChange, onBlur, ref },
  } = useController({ control, name })
  return (
    // The whole 44 px row is the target on the phone (PROJ-2 AC-26), not just the 24 px switch.
    <Label className="flex min-h-11 w-fit items-center gap-2 md:min-h-0">
      <Switch
        id={feldId(name)}
        ref={ref}
        aria-label={`${kurz}: Pauschale statt Vorauszahlung`}
        checked={value}
        onCheckedChange={onChange}
        onBlur={onBlur}
      />
      Pauschale statt Vorauszahlung
    </Label>
  )
}

function ZuschlagZeile({ index, onEntfernen }: { index: number; onEntfernen: () => void }) {
  const { control } = useFormContext<MietvertragFormular>()
  const {
    field: { value: bezeichnung, onChange: bezeichnungAendern, onBlur: bezeichnungVerlassen, ref: bezeichnungRef },
    fieldState: bezeichnungStatus,
  } = useController({ control, name: `zuschlaege.${index}.bezeichnung` })
  const {
    field: { value: betrag, onChange: betragAendern, onBlur: betragVerlassen, ref: betragRef },
    fieldState: betragStatus,
  } = useController({ control, name: `zuschlaege.${index}.betrag` })
  const nummer = index + 1
  const bezeichnungId = feldId(`zuschlaege.${index}.bezeichnung`)
  const betragId = feldId(`zuschlaege.${index}.betrag`)
  const bezeichnungFehler = bezeichnungStatus.error?.message
  const betragFehler = betragStatus.error?.message
  return (
    <div
      role="group"
      aria-label={`Zuschlag ${nummer}`}
      className="grid gap-x-2 gap-y-1 border-b border-border pb-2 md:grid-cols-[minmax(0,1fr)_14rem_auto] md:items-start md:border-0 md:pb-0"
    >
      <div className="grid min-w-0 gap-1">
        <Label htmlFor={bezeichnungId} className="md:sr-only">
          Zuschlag {nummer} – Bezeichnung
        </Label>
        <Input
          id={bezeichnungId}
          ref={bezeichnungRef}
          name={`zuschlaege.${index}.bezeichnung`}
          placeholder="z. B. Stellplatz"
          maxLength={100}
          value={bezeichnung}
          onChange={bezeichnungAendern}
          onBlur={bezeichnungVerlassen}
          {...fehlerAttribute(bezeichnungId, bezeichnungFehler)}
        />
        {bezeichnungFehler && (
          <p id={`${bezeichnungId}-fehler`} className="text-destructive">
            {bezeichnungFehler}
          </p>
        )}
      </div>
      <div className="grid min-w-0 gap-1">
        <Label htmlFor={betragId} className="md:sr-only">
          Zuschlag {nummer} – Betrag
        </Label>
        <div className="flex items-center gap-2">
          <BetragFeld
            id={betragId}
            ref={betragRef}
            name={`zuschlaege.${index}.betrag`}
            value={betrag}
            onChange={betragAendern}
            onBlur={betragVerlassen}
            {...fehlerAttribute(betragId, betragFehler)}
          />
          <Einheit />
        </div>
        {betragFehler && (
          <p id={`${betragId}-fehler`} className="text-destructive">
            {betragFehler}
          </p>
        )}
      </div>
      <div className="md:self-start">
        <Button type="button" variant="outline" aria-label={`Zuschlag ${nummer} entfernen`} onClick={onEntfernen}>
          ✕
        </Button>
      </div>
    </div>
  )
}

/** The stored rent history of a lease (PROJ-7); absent for a new lease. */
export type MietverlaufDaten = { teile: readonly MietTeil[]; anpassungen: readonly AnpassungKern[]; heute: Datum }

/** PROJ-7 AC-27: the rent today (once an adjustment is effective) and the next planned adjustment. */
function GeltendeMiete({ teile, anpassungen, heute }: MietverlaufDaten) {
  const aktuell = aktuelleMiete(teile, anpassungen, heute)
  const naechste = naechsteAnpassung(teile, anpassungen, heute)
  if (!aktuell && !naechste) return null
  return (
    <>
      {aktuell && (
        <GroupBox title={aktuelleMieteText(aktuell.ab)}>
          <dl className="grid gap-1 md:grid-cols-[13rem_auto] md:justify-start md:gap-x-4">
            {aktuell.teile.map((t) => (
              <div key={t.id} className="contents">
                <dt>{teilName(t)}</dt>
                <dd className="tabular-nums md:text-right">{euroText(t.monatCent)}</dd>
              </div>
            ))}
            <dt className="font-bold">Gesamtmiete/Monat</dt>
            <dd className="font-bold tabular-nums md:text-right">{euroText(aktuell.gesamtCent)}</dd>
          </dl>
        </GroupBox>
      )}
      {naechste && <p>{naechsteAnpassungText(naechste.ab, naechste.gesamtCent)}</p>}
    </>
  )
}

/**
 * Tab "Miete" (AC-13, AC-14, EC-10): rent items from the start of the rental and the live total.
 * Items an adjustment added never appear here - they belong to the adjustment (PROJ-7).
 */
export function RegisterMiete({ mietverlauf }: { mietverlauf?: MietverlaufDaten }) {
  const { control } = useFormContext<MietvertragFormular>()
  const zuschlaege = useFieldArray({ control, name: 'zuschlaege', keyName: 'schluessel' })
  const [mietbeginn, vermietetAb, kalt, bk, hk, zListe] = useWatch({
    control,
    name: ['mietbeginn', 'vermietetAb', 'kaltmiete.betrag', 'betriebskosten.betrag', 'heizkosten.betrag', 'zuschlaege'],
  })
  const { errors } = useFormState({ control, name: 'zuschlaege' })

  const beginn = datumOderNull(mietbeginn)
  const ab = datumOderNull(vermietetAb)
  // "von mir vermietet ab" wins over Mietbeginn; without a valid date the heading stays generic.
  const start = ab ?? beginn
  const ueberschrift = start
    ? mieteAbText({ mietbeginn: start, mietende: null, vermietetAb: ab, vermietetBis: null })
    : 'Miete ab Vermietungsbeginn'

  // EC-10: flat rates count like advances.
  const gesamt = gesamtmieteCent(
    [kalt, bk, hk, ...(zListe ?? []).map((z) => z?.betrag)].map((text) => ({ monatCent: centOderNull(text) }))
  )

  const listenFehler = listenMeldung(errors.zuschlaege)
  const voll = zuschlaege.fields.length >= ZUSCHLAEGE_MAX

  return (
    <div className="grid gap-3">
      <GroupBox title={ueberschrift}>
        <div className="grid gap-3">
          <BetragZeile name="kaltmiete.betrag" label="Kaltmiete" pflicht />
          <BetragZeile name="betriebskosten.betrag" label="BK-Vorauszahlung">
            <PauschaleSchalter name="betriebskosten.pauschale" kurz="Betriebskosten" />
          </BetragZeile>
          <BetragZeile name="heizkosten.betrag" label="HK-Vorauszahlung">
            <PauschaleSchalter name="heizkosten.pauschale" kurz="Heizkosten" />
          </BetragZeile>
        </div>
      </GroupBox>

      <GroupBox title="Zuschläge">
        <div className="grid gap-2">
          {zuschlaege.fields.length > 0 && (
            <div aria-hidden="true" className="hidden gap-x-2 font-bold md:grid md:grid-cols-[minmax(0,1fr)_14rem_auto]">
              <span>Bezeichnung</span>
              <span>Betrag</span>
              <span className="w-11" />
            </div>
          )}
          {zuschlaege.fields.length === 0 && <p className="text-muted-foreground">Keine Zuschläge</p>}
          {zuschlaege.fields.map((eintrag, index) => (
            <ZuschlagZeile key={eintrag.schluessel} index={index} onEntfernen={() => zuschlaege.remove(index)} />
          ))}
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={voll}
              onClick={() => zuschlaege.append({ id: crypto.randomUUID(), bezeichnung: '', betrag: '' })}
            >
              Zuschlag hinzufügen
            </Button>
          </div>
          {listenFehler && (
            <p role="alert" className="text-destructive">
              {listenFehler}
            </p>
          )}
        </div>
      </GroupBox>

      <p className="font-bold">
        Gesamtmiete/Monat: <span className="tabular-nums">{euroText(gesamt)}</span>
      </p>
      {mietverlauf && <GeltendeMiete {...mietverlauf} />}
    </div>
  )
}
