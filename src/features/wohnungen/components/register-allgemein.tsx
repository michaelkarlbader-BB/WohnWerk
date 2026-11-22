'use client'

import { GroupBox } from '@/components/retro/window'
import { TextFeld, TextbereichFeld, ZahlFeld } from './formular-feld'

/** Tab "Allgemein" (AC-11): name, address and the object data. */
export function RegisterAllgemein() {
  return (
    <div className="grid gap-3">
      <GroupBox title="Bezeichnung und Anschrift">
        <div className="grid gap-2">
          <TextFeld name="bezeichnung" label="Bezeichnung" pflicht maxLength={50} autoComplete="off" />
          <TextFeld name="strasse" label="Straße und Hausnummer" pflicht maxLength={100} autoComplete="off" />
          <TextFeld name="plz" label="PLZ" pflicht inputMode="numeric" maxLength={5} autoComplete="off" className="md:max-w-24" />
          <TextFeld name="ort" label="Ort" pflicht maxLength={60} autoComplete="off" />
        </div>
      </GroupBox>
      <GroupBox title="Objekt">
        <div className="grid gap-2">
          <TextFeld name="lage" label="Lage/Etage" maxLength={50} autoComplete="off" />
          <ZahlFeld name="wohnflaeche" label="Wohnfläche" einheit="m²" fest={false} />
          <ZahlFeld name="zimmer" label="Zimmer" stellen={1} fest={false} />
          <TextFeld
            name="mea"
            label="Miteigentumsanteil"
            maxLength={30}
            autoComplete="off"
            placeholder="z. B. 125,4/1000"
          />
          <TextFeld name="aufteilungsplanNr" label="Nr. im Aufteilungsplan" maxLength={20} autoComplete="off" />
          <TextFeld name="stellplatzKeller" label="Stellplatz/Keller" maxLength={200} autoComplete="off" />
        </div>
      </GroupBox>
      <GroupBox title="Notiz">
        <TextbereichFeld name="notiz" label="Notiz" maxLength={2000} />
      </GroupBox>
    </div>
  )
}
