import type { Metadata } from 'next'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { MietvertragDetail } from '@/features/mietvertraege/components/mietvertrag-detail'
import { auswahlLesen } from '@/features/mietvertraege/mietvertrag.data'
import { heuteBerlin } from '@/lib/betrag-datum.rules'
import { fehlerCode } from '@/lib/fehler-code'

type Props = { searchParams: Promise<{ wohnung?: string | string[] }> }

// AC-40: the tab title is only the area's label.
export const metadata: Metadata = { title: tabTitel('mietvertraege') }

// AC-7: the empty detail; its id is chosen in the browser (EC-2). Without an apartment or a tenant
// the detail shows "Lege zuerst eine Wohnung und einen Mieter an." (EC-7).
export default async function NeuerMietvertragSeite({ searchParams }: Props) {
  await seiteSchuetzen('/mietvertraege/neu') // checks itself
  let auswahl
  try {
    auswahl = await auswahlLesen()
  } catch (fehler) {
    // AC-41: area and error code only.
    console.error('[mietvertraege] Laden fehlgeschlagen', { bereich: 'mietvertraege', code: fehlerCode(fehler) })
    throw new Error('Mietvertrag konnte nicht geladen werden.')
  }
  // AC-28, AC-36: "?wohnung=<id>" from an apartment's tab - only an own apartment is taken over,
  // anything else is silently ignored.
  const { wohnung } = await searchParams
  const vorbelegt = typeof wohnung === 'string' && auswahl.wohnungen.some((w) => w.id === wohnung) ? wohnung : undefined

  return <MietvertragDetail vertrag={null} auswahl={auswahl} stichtag={heuteBerlin(new Date())} wohnungVorbelegt={vorbelegt} />
}
