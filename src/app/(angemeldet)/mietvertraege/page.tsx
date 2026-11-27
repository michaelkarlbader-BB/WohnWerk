import type { Metadata } from 'next'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { MietvertraegeListe } from '@/features/mietvertraege/components/mietvertraege-liste'
import { vertragsUebersichtLesen } from '@/features/mietvertraege/mietvertrag.data'
import { heuteBerlin } from '@/lib/betrag-datum.rules'
import { fehlerCode } from '@/lib/fehler-code'

// AC-40: the tab title is only the area's label, never a record value.
export const metadata: Metadata = { title: tabTitel('mietvertraege') }

// The lease list of PROJ-6 (AC-1 – AC-6, AC-34); the status follows today in Berlin (AC-16, EC-12).
export default async function MietvertraegeSeite() {
  await seiteSchuetzen('/mietvertraege') // every page checks itself, the layout may be skipped
  let vertraege
  try {
    vertraege = await vertragsUebersichtLesen()
  } catch (fehler) {
    // AC-41: area and error code only; the frame's error boundary shows "Hier ist etwas schiefgelaufen."
    console.error('[mietvertraege] Laden fehlgeschlagen', { bereich: 'mietvertraege', code: fehlerCode(fehler) })
    throw new Error('Mietverträge konnten nicht geladen werden.')
  }
  return <MietvertraegeListe vertraege={vertraege} stichtag={heuteBerlin(new Date())} />
}
