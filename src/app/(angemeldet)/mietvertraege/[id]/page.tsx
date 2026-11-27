import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { MietvertragDetail } from '@/features/mietvertraege/components/mietvertrag-detail'
import { auswahlLesen, istUuid, mietvertragLesen } from '@/features/mietvertraege/mietvertrag.data'
import { heuteBerlin } from '@/lib/betrag-datum.rules'
import { fehlerCode } from '@/lib/fehler-code'

type Props = { params: Promise<{ id: string }> }

// Title and page read the lease once per request. RLS: someone else's is simply not there.
const lesen = cache(mietvertragLesen)

// AC-40: only "WohnWerk – Mietverträge" in the tab; apartment, tenants and amounts appear only inside
// the window. A missing, foreign or malformed lease gets the title of every unknown address.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  if (!istUuid(id)) return { title: 'Seite nicht gefunden' }
  try {
    return { title: (await lesen(id)) ? tabTitel('mietvertraege') : 'Seite nicht gefunden' }
  } catch {
    return { title: tabTitel('mietvertraege') } // the page itself reports the load error
  }
}

// Detail of one lease (AC-9). Missing, foreign or malformed → "Diese Seite gibt es nicht." (AC-35, EC-1).
export default async function MietvertragSeite({ params }: Props) {
  const { id } = await params
  await seiteSchuetzen(istUuid(id) ? `/mietvertraege/${id}` : '/mietvertraege') // checks itself
  if (!istUuid(id)) notFound()

  let vertrag, auswahl
  try {
    ;[vertrag, auswahl] = await Promise.all([lesen(id), auswahlLesen()])
  } catch (fehler) {
    // AC-41: area, record id and error code only.
    console.error('[mietvertraege] Laden fehlgeschlagen', { bereich: 'mietvertraege', id, code: fehlerCode(fehler) })
    throw new Error('Mietvertrag konnte nicht geladen werden.')
  }
  if (!vertrag) notFound()

  return <MietvertragDetail key={vertrag.id} vertrag={vertrag} auswahl={auswahl} stichtag={heuteBerlin(new Date())} />
}
