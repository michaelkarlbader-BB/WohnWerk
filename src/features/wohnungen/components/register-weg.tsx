'use client'

import { GroupBox } from '@/components/retro/window'
import { TextFeld } from './formular-feld'

/** Tab "WEG" (AC-12): residential complex, management with contact, land register. */
export function RegisterWeg() {
  return (
    <div className="grid gap-3">
      <GroupBox title="Wohnanlage">
        <TextFeld name="wohnanlage" label="Name der Wohnanlage" maxLength={100} autoComplete="off" />
      </GroupBox>
      <GroupBox title="Verwaltung">
        <div className="grid gap-2">
          <TextFeld name="verwaltungFirma" label="Firmenname" maxLength={100} autoComplete="off" />
          <TextFeld name="ansprechpartner" label="Ansprechpartner" maxLength={100} autoComplete="off" />
          <TextFeld name="telefon" label="Telefon" type="tel" maxLength={30} autoComplete="off" />
          <TextFeld name="email" label="E-Mail" type="email" inputMode="email" maxLength={254} autoComplete="off" />
        </div>
      </GroupBox>
      <GroupBox title="Grundbuch">
        <div className="grid gap-2">
          <TextFeld name="amtsgericht" label="Amtsgericht" maxLength={60} autoComplete="off" />
          <TextFeld name="grundbuchblatt" label="Blatt" maxLength={30} autoComplete="off" />
        </div>
      </GroupBox>
    </div>
  )
}
