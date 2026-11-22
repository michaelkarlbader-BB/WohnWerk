import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { WohnungDetail } from '@/features/wohnungen/components/wohnung-detail'
import { fehlerCode, istUuid, wohnungLesen } from '@/features/wohnungen/wohnung.data'
import { heuteBerlin } from '@/features/wohnungen/wohnung.rules'

// AC-35: only "WohnWerk – Wohnungen" in the tab; name and address appear only inside the window.
export const metadata: Metadata = { title: tabTitel('wohnungen') }

type Props = { params: Promise<{ id: string }> }

// Detail of one apartment (AC-6, AC-10). Missing, foreign or malformed → "Diese Seite gibt es nicht." (AC-32).
export default async function WohnungSeite({ params }: Props) {
  const { id } = await params
  await seiteSchuetzen(istUuid(id) ? `/wohnungen/${id}` : '/wohnungen') // checks itself (BUG-2)
  if (!istUuid(id)) notFound()

  let wohnung
  try {
    wohnung = await wohnungLesen(id) // RLS: someone else's apartment is simply not there
  } catch (fehler) {
    // AC-36: area, record id and error code only.
    console.error('[wohnungen] Laden fehlgeschlagen', { bereich: 'wohnungen', id, code: fehlerCode(fehler) })
    throw new Error('Wohnung konnte nicht geladen werden.')
  }
  if (!wohnung) notFound()

  return <WohnungDetail key={wohnung.id} wohnung={wohnung} stichtag={heuteBerlin(new Date())} />
}
