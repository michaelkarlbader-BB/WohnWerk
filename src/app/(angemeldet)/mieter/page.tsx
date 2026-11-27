import type { Metadata } from 'next'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { MieterListe } from '@/features/mieter/components/mieter-liste'
import { mieterListeLesen } from '@/features/mieter/mieter.data'
import { fehlerCode } from '@/lib/fehler-code'

// AC-25: the tab title is only the area's label, never a record value.
export const metadata: Metadata = { title: tabTitel('mieter') }

// The tenant list of PROJ-5 (AC-1 – AC-5, AC-19).
export default async function MieterSeite() {
  await seiteSchuetzen('/mieter') // every page checks itself, the layout may be skipped
  let mieter
  try {
    mieter = await mieterListeLesen()
  } catch (fehler) {
    // AC-26: area and error code only; the frame's error boundary shows "Hier ist etwas schiefgelaufen."
    console.error('[mieter] Laden fehlgeschlagen', { bereich: 'mieter', code: fehlerCode(fehler) })
    throw new Error('Mieter konnten nicht geladen werden.')
  }
  return <MieterListe mieter={mieter} />
}
