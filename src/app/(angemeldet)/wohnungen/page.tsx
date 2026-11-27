import type { Metadata } from 'next'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { WohnungenListe } from '@/features/wohnungen/components/wohnungen-liste'
import { wohnungenLesen } from '@/features/wohnungen/wohnung.data'
import { fehlerCode } from '@/lib/fehler-code'
import { heuteBerlin } from '@/features/wohnungen/wohnung.rules'

// AC-35: the tab title is only the area's label, never a record value.
export const metadata: Metadata = { title: tabTitel('wohnungen') }

// Start page of the frame (PROJ-2 AC-5): the apartment list of PROJ-3.
export default async function WohnungenSeite() {
  await seiteSchuetzen('/wohnungen') // every page checks itself, the layout may be skipped (BUG-2)
  let wohnungen
  try {
    wohnungen = await wohnungenLesen()
  } catch (fehler) {
    // AC-36: area and error code only; the frame's error boundary shows "Hier ist etwas schiefgelaufen."
    console.error('[wohnungen] Laden fehlgeschlagen', { bereich: 'wohnungen', code: fehlerCode(fehler) })
    throw new Error('Wohnungen konnten nicht geladen werden.')
  }
  return <WohnungenListe wohnungen={wohnungen} stichtag={heuteBerlin(new Date())} />
}
