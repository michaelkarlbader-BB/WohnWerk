'use client'

import { useState, type ReactNode } from 'react'
import { useFieldArray, useFormContext, useFormState, useWatch, type FieldError } from 'react-hook-form'
import { GroupBox } from '@/components/retro/window'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { aktuelleVorauszahlung, istGeplant } from '../wohnung.rules'
import {
  MELDUNG,
  abrechnungSchema,
  vorauszahlungSchema,
  type AbrechnungFormular,
  type VorauszahlungFormular,
  type WohnungFormular,
} from '../wohnung.schema'
import { BetragFeld } from '@/components/formular/betrag-feld'
import { FeldZeile, fehlerAttribute } from '@/components/formular/feld-zeile'
import { Rueckfrage } from '@/components/formular/rueckfrage'
import { EintragDialog } from './rueckfrage'
import { datumText, dezimalLesen, euroText } from '@/lib/betrag-datum.rules'

type Bearbeitung<T> = { index: number | null; werte: T; fehler: Record<string, string> }

/** First message of a field array's errors (list-level or of any entry). */
function ersteMeldung(fehler: unknown): string | undefined {
  if (!fehler || typeof fehler !== 'object') return undefined
  const f = fehler as FieldError & { root?: FieldError }
  if (typeof f.message === 'string') return f.message
  if (f.root?.message) return f.root.message
  for (const wert of Object.values(fehler)) {
    const meldung = ersteMeldung(wert)
    if (meldung) return meldung
  }
  return undefined
}

function zuFehlern(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const fehler: Record<string, string> = {}
  for (const issue of issues) fehler[String(issue.path[0])] ??= issue.message
  return fehler
}

const centAus = (text: string) => {
  const gelesen = dezimalLesen(text, 2)
  return gelesen.ok ? gelesen.wert : null
}

function Tabelle({ name, spalten, children }: { name: string; spalten: { titel: string; zahl?: boolean }[]; children: ReactNode }) {
  return (
    <div className="edge-sunken overflow-x-auto bg-field p-0.5">
      <table className="w-full border-collapse" aria-label={name}>
        <thead>
          <tr className="[&>th]:edge-raised [&>th]:whitespace-nowrap [&>th]:bg-background [&>th]:px-2 [&>th]:font-bold">
            {spalten.map(({ titel, zahl }) => (
              <th key={titel} scope="col" className={zahl ? 'text-right' : 'text-left'}>
                {titel}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Aktionen</span>
            </th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

const ZEILE = 'even:bg-muted/40 [&>td]:border [&>td]:border-border [&>td]:px-2 [&>td]:py-0.5'

function Aktionen({ name, onBearbeiten, onEntfernen }: { name: string; onBearbeiten: () => void; onEntfernen: () => void }) {
  return (
    <td className="w-px whitespace-nowrap">
      <div className="flex gap-1">
        <Button type="button" variant="outline" aria-label={`${name} bearbeiten`} onClick={onBearbeiten}>
          ✎
        </Button>
        <Button type="button" variant="outline" aria-label={`${name} entfernen`} onClick={onEntfernen}>
          −
        </Button>
      </div>
    </td>
  )
}

type RegisterHausgeldProps = {
  /** Today in Europe/Berlin (from the server). */
  stichtag: string
  aktuellesJahr: number
}

/** Tab "Hausgeld" (AC-25 – AC-27, EC-4): monthly advances with history and annual settlements. */
export function RegisterHausgeld({ stichtag, aktuellesJahr }: RegisterHausgeldProps) {
  const { control } = useFormContext<WohnungFormular>()
  const vorauszahlungen = useFieldArray({ control, name: 'vorauszahlungen', keyName: 'schluessel' })
  const abrechnungen = useFieldArray({ control, name: 'abrechnungen', keyName: 'schluessel' })
  const [vListe, aListe] = useWatch({ control, name: ['vorauszahlungen', 'abrechnungen'] })
  const { errors } = useFormState({ control, name: ['vorauszahlungen', 'abrechnungen'] })

  const [vorauszahlung, setVorauszahlung] = useState<Bearbeitung<VorauszahlungFormular> | null>(null)
  const [abrechnung, setAbrechnung] = useState<Bearbeitung<AbrechnungFormular> | null>(null)
  const [entfernen, setEntfernen] = useState<{ art: 'v' | 'a'; index: number; name: string } | null>(null)

  // History newest first (AC-25); indices point into the form's list.
  const vReihenfolge = vListe.map((v, index) => ({ v, index })).sort((x, y) => (x.v.gueltigAb < y.v.gueltigAb ? 1 : -1))
  const aReihenfolge = aListe.map((a, index) => ({ a, index })).sort((x, y) => Number(y.a.jahr) - Number(x.a.jahr))
  const aktuell = aktuelleVorauszahlung(vListe, stichtag)

  function vorauszahlungUebernehmen() {
    if (!vorauszahlung) return
    const geprueft = vorauszahlungSchema.safeParse(vorauszahlung.werte)
    const fehler = geprueft.success ? {} : zuFehlern(geprueft.error.issues)
    // AC-27: one advance per "valid from"
    if (!fehler.gueltigAb && vListe.some((v, i) => i !== vorauszahlung.index && v.gueltigAb === vorauszahlung.werte.gueltigAb)) {
      fehler.gueltigAb = MELDUNG.vorauszahlungDoppelt
    }
    if (Object.keys(fehler).length > 0) return setVorauszahlung({ ...vorauszahlung, fehler })
    if (vorauszahlung.index === null) vorauszahlungen.append(vorauszahlung.werte)
    else vorauszahlungen.update(vorauszahlung.index, vorauszahlung.werte)
    setVorauszahlung(null)
  }

  function abrechnungUebernehmen() {
    if (!abrechnung) return
    const geprueft = abrechnungSchema(aktuellesJahr).safeParse(abrechnung.werte)
    const fehler = geprueft.success ? {} : zuFehlern(geprueft.error.issues)
    const jahr = abrechnung.werte.jahr.trim()
    if (!fehler.jahr && aListe.some((a, i) => i !== abrechnung.index && a.jahr.trim() === jahr)) {
      fehler.jahr = MELDUNG.abrechnungDoppelt
    }
    if (Object.keys(fehler).length > 0) return setAbrechnung({ ...abrechnung, fehler })
    const eintrag = { ...abrechnung.werte, jahr }
    if (abrechnung.index === null) abrechnungen.append(eintrag)
    else abrechnungen.update(abrechnung.index, eintrag)
    setAbrechnung(null)
  }

  const vSetzen = (teil: Partial<VorauszahlungFormular>) =>
    vorauszahlung && setVorauszahlung({ ...vorauszahlung, werte: { ...vorauszahlung.werte, ...teil } })
  const aSetzen = (teil: Partial<AbrechnungFormular>) =>
    abrechnung && setAbrechnung({ ...abrechnung, werte: { ...abrechnung.werte, ...teil } })

  const vFehler = ersteMeldung(errors.vorauszahlungen)
  const aFehler = ersteMeldung(errors.abrechnungen)

  return (
    <div className="grid gap-3">
      <GroupBox title="Hausgeld-Vorauszahlungen">
        <div className="grid gap-3">
          <p>
            Aktuelles Hausgeld:{' '}
            <strong className="tabular-nums">{aktuell ? `${euroText(centAus(aktuell.monatsbetrag))} / Monat` : '–'}</strong>
          </p>
          <Tabelle name="Hausgeld-Vorauszahlungen" spalten={[{ titel: 'Gültig ab' }, { titel: 'Monatsbetrag', zahl: true }, { titel: 'Status' }]}>
            {vReihenfolge.length === 0 && (
              <tr>
                <td colSpan={4} className="px-2 py-1 text-muted-foreground">
                  Noch keine Vorauszahlungen erfasst
                </td>
              </tr>
            )}
            {vReihenfolge.map(({ v, index }) => (
              <tr key={vorauszahlungen.fields[index]?.schluessel ?? v.id} className={ZEILE}>
                <td>{datumText(v.gueltigAb)}</td>
                <td className="zahl">{euroText(centAus(v.monatsbetrag))}</td>
                <td>{istGeplant(v, stichtag) ? 'geplant' : v === aktuell ? 'aktuell' : ''}</td>
                <Aktionen
                  name={`Vorauszahlung ab ${datumText(v.gueltigAb)}`}
                  onBearbeiten={() => setVorauszahlung({ index, werte: { ...v }, fehler: {} })}
                  onEntfernen={() => setEntfernen({ art: 'v', index, name: `Vorauszahlung ab ${datumText(v.gueltigAb)}` })}
                />
              </tr>
            ))}
          </Tabelle>
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVorauszahlung({ index: null, werte: { id: crypto.randomUUID(), gueltigAb: '', monatsbetrag: '' }, fehler: {} })}
            >
              Vorauszahlung hinzufügen…
            </Button>
          </div>
          {vFehler && (
            <p role="alert" className="text-destructive">
              {vFehler}
            </p>
          )}
        </div>
      </GroupBox>

      <GroupBox title="Jahresabrechnungen">
        <div className="grid gap-3">
          <Tabelle
            name="Jahresabrechnungen"
            spalten={[
              { titel: 'Jahr' },
              { titel: 'Ergebnis' },
              { titel: 'Betrag', zahl: true },
              { titel: 'Zahlung am' },
              { titel: 'Rücklage', zahl: true },
              { titel: 'Umlagefähig', zahl: true },
            ]}
          >
            {aReihenfolge.length === 0 && (
              <tr>
                <td colSpan={7} className="px-2 py-1 text-muted-foreground">
                  Noch keine Jahresabrechnungen erfasst
                </td>
              </tr>
            )}
            {aReihenfolge.map(({ a, index }) => (
              <tr key={abrechnungen.fields[index]?.schluessel ?? a.id} className={ZEILE}>
                <td>{a.jahr}</td>
                <td>{a.ergebnis === 'nachzahlung' ? 'Nachzahlung' : 'Rückzahlung'}</td>
                <td className="zahl">{euroText(centAus(a.betrag))}</td>
                <td>{datumText(a.zahlungsdatum || null)}</td>
                <td className="zahl">{euroText(centAus(a.ruecklage))}</td>
                <td className="zahl">{euroText(centAus(a.umlagefaehig))}</td>
                <Aktionen
                  name={`Jahresabrechnung ${a.jahr}`}
                  onBearbeiten={() => setAbrechnung({ index, werte: { ...a }, fehler: {} })}
                  onEntfernen={() => setEntfernen({ art: 'a', index, name: `Jahresabrechnung ${a.jahr}` })}
                />
              </tr>
            ))}
          </Tabelle>
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setAbrechnung({
                  index: null,
                  werte: {
                    id: crypto.randomUUID(),
                    jahr: '',
                    ergebnis: 'nachzahlung',
                    betrag: '',
                    zahlungsdatum: '',
                    ruecklage: '',
                    umlagefaehig: '',
                  },
                  fehler: {},
                })
              }
            >
              Jahresabrechnung hinzufügen…
            </Button>
          </div>
          {aFehler && (
            <p role="alert" className="text-destructive">
              {aFehler}
            </p>
          )}
        </div>
      </GroupBox>

      <EintragDialog
        offen={vorauszahlung !== null}
        titel={vorauszahlung?.index === null ? 'Vorauszahlung hinzufügen' : 'Vorauszahlung bearbeiten'}
        onUebernehmen={vorauszahlungUebernehmen}
        onAbbrechen={() => setVorauszahlung(null)}
      >
        {vorauszahlung && (
          <>
            <FeldZeile id="vorauszahlung-gueltig-ab" label="Gültig ab" pflicht fehler={vorauszahlung.fehler.gueltigAb}>
              <Input
                id="vorauszahlung-gueltig-ab"
                type="date"
                className="md:max-w-44"
                value={vorauszahlung.werte.gueltigAb}
                onChange={(e) => vSetzen({ gueltigAb: e.target.value })}
                {...fehlerAttribute('vorauszahlung-gueltig-ab', vorauszahlung.fehler.gueltigAb)}
              />
            </FeldZeile>
            <FeldZeile id="vorauszahlung-betrag" label="Monatsbetrag in €" pflicht fehler={vorauszahlung.fehler.monatsbetrag}>
              <BetragFeld
                id="vorauszahlung-betrag"
                className="md:max-w-44"
                value={vorauszahlung.werte.monatsbetrag}
                onChange={(monatsbetrag) => vSetzen({ monatsbetrag })}
                {...fehlerAttribute('vorauszahlung-betrag', vorauszahlung.fehler.monatsbetrag)}
              />
            </FeldZeile>
          </>
        )}
      </EintragDialog>

      <EintragDialog
        offen={abrechnung !== null}
        titel={abrechnung?.index === null ? 'Jahresabrechnung hinzufügen' : 'Jahresabrechnung bearbeiten'}
        onUebernehmen={abrechnungUebernehmen}
        onAbbrechen={() => setAbrechnung(null)}
      >
        {abrechnung && (
          <>
            <FeldZeile id="abrechnung-jahr" label="Abrechnungsjahr" pflicht fehler={abrechnung.fehler.jahr}>
              <Input
                id="abrechnung-jahr"
                inputMode="numeric"
                maxLength={4}
                className="md:max-w-24"
                value={abrechnung.werte.jahr}
                onChange={(e) => aSetzen({ jahr: e.target.value })}
                {...fehlerAttribute('abrechnung-jahr', abrechnung.fehler.jahr)}
              />
            </FeldZeile>
            <FeldZeile id="abrechnung-ergebnis" label="Ergebnis">
              <RadioGroup
                id="abrechnung-ergebnis"
                aria-label="Ergebnis"
                className="flex flex-wrap gap-4"
                value={abrechnung.werte.ergebnis}
                onValueChange={(wert) => aSetzen({ ergebnis: wert as AbrechnungFormular['ergebnis'] })}
              >
                {(
                  [
                    ['nachzahlung', 'Nachzahlung'],
                    ['rueckzahlung', 'Rückzahlung'],
                  ] as const
                ).map(([wert, beschriftung]) => (
                  // BUG-5: the whole 44 px row is the target on the phone (PROJ-2 AC-26).
                  <Label key={wert} className="flex min-h-11 items-center gap-2 md:min-h-0">
                    <RadioGroupItem id={`abrechnung-${wert}`} value={wert} />
                    {beschriftung}
                  </Label>
                ))}
              </RadioGroup>
            </FeldZeile>
            <FeldZeile
              id="abrechnung-betrag"
              label="Betrag in €"
              pflicht
              fehler={abrechnung.fehler.betrag}
              hinweis="0 € = ausgeglichen"
            >
              <BetragFeld
                id="abrechnung-betrag"
                className="md:max-w-44"
                value={abrechnung.werte.betrag}
                onChange={(betrag) => aSetzen({ betrag })}
                {...fehlerAttribute('abrechnung-betrag', abrechnung.fehler.betrag)}
              />
            </FeldZeile>
            <FeldZeile id="abrechnung-zahlung" label="Datum der Zahlung" fehler={abrechnung.fehler.zahlungsdatum}>
              <Input
                id="abrechnung-zahlung"
                type="date"
                className="md:max-w-44"
                value={abrechnung.werte.zahlungsdatum}
                onChange={(e) => aSetzen({ zahlungsdatum: e.target.value })}
                {...fehlerAttribute('abrechnung-zahlung', abrechnung.fehler.zahlungsdatum)}
              />
            </FeldZeile>
            <FeldZeile id="abrechnung-ruecklage" label="Zuführung Erhaltungsrücklage in €" fehler={abrechnung.fehler.ruecklage}>
              <BetragFeld
                id="abrechnung-ruecklage"
                className="md:max-w-44"
                value={abrechnung.werte.ruecklage}
                onChange={(ruecklage) => aSetzen({ ruecklage })}
                {...fehlerAttribute('abrechnung-ruecklage', abrechnung.fehler.ruecklage)}
              />
            </FeldZeile>
            <FeldZeile id="abrechnung-umlagefaehig" label="Umlagefähige Kosten in €" fehler={abrechnung.fehler.umlagefaehig}>
              <BetragFeld
                id="abrechnung-umlagefaehig"
                className="md:max-w-44"
                value={abrechnung.werte.umlagefaehig}
                onChange={(umlagefaehig) => aSetzen({ umlagefaehig })}
                {...fehlerAttribute('abrechnung-umlagefaehig', abrechnung.fehler.umlagefaehig)}
              />
            </FeldZeile>
          </>
        )}
      </EintragDialog>

      <Rueckfrage
        offen={entfernen !== null}
        titel="Eintrag entfernen"
        bestaetigen="Entfernen"
        destruktiv
        onBestaetigen={() => {
          if (entfernen?.art === 'v') vorauszahlungen.remove(entfernen.index)
          if (entfernen?.art === 'a') abrechnungen.remove(entfernen.index)
          setEntfernen(null)
        }}
        onAbbrechen={() => setEntfernen(null)}
      >
        <p>{entfernen?.name} entfernen? Gespeichert wird die Änderung mit der Wohnung.</p>
      </Rueckfrage>
    </div>
  )
}
