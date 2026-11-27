import type { Metadata } from 'next'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { MieterDetail } from '@/features/mieter/components/mieter-detail'

// AC-25: the tab title is only the area's label.
export const metadata: Metadata = { title: tabTitel('mieter') }

// AC-6: the empty detail; its id is chosen in the browser (EC-2).
export default async function NeuerMieterSeite() {
  await seiteSchuetzen('/mieter/neu') // checks itself
  return <MieterDetail mieter={null} />
}
