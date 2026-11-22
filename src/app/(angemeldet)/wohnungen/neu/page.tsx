import type { Metadata } from 'next'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { WohnungDetail } from '@/features/wohnungen/components/wohnung-detail'
import { heuteBerlin } from '@/features/wohnungen/wohnung.rules'

// AC-35: the tab title is only the area's label.
export const metadata: Metadata = { title: tabTitel('wohnungen') }

// AC-7: the empty detail; its id is chosen in the browser (EC-2), the tab "Allgemein" is open.
export default async function NeueWohnungSeite() {
  await seiteSchuetzen('/wohnungen/neu') // checks itself (BUG-2)
  return <WohnungDetail wohnung={null} stichtag={heuteBerlin(new Date())} />
}
