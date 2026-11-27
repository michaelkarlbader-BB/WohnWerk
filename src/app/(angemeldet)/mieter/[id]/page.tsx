import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { VertraegeRegister } from '@/features/mietvertraege/components/vertraege-register'
import { vertragsUebersichtLesen } from '@/features/mietvertraege/mietvertrag.data'
import { vertraegeDesMieters } from '@/features/mietvertraege/mietvertrag.rules'
import { MieterDetail } from '@/features/mieter/components/mieter-detail'
import { istUuid, mieterLesen } from '@/features/mieter/mieter.data'
import { heuteBerlin } from '@/lib/betrag-datum.rules'
import { fehlerCode } from '@/lib/fehler-code'

type Props = { params: Promise<{ id: string }> }

// Title and page read the tenant once per request. RLS: someone else's is simply not there.
const lesen = cache(mieterLesen)

// AC-25: only "WohnWerk – Mieter" in the tab; names appear only inside the window. A missing,
// foreign or malformed tenant gets the title of every unknown address ("Seite nicht gefunden",
// lesson from PROJ-3 BUG-4).
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  if (!istUuid(id)) return { title: 'Seite nicht gefunden' }
  try {
    return { title: (await lesen(id)) ? tabTitel('mieter') : 'Seite nicht gefunden' }
  } catch {
    return { title: tabTitel('mieter') } // the page itself reports the load error
  }
}

// Detail of one tenant (AC-5, AC-9). Missing, foreign or malformed → "Diese Seite gibt es nicht." (AC-20, EC-1).
export default async function MieterDetailSeite({ params }: Props) {
  const { id } = await params
  await seiteSchuetzen(istUuid(id) ? `/mieter/${id}` : '/mieter') // checks itself
  if (!istUuid(id)) notFound()

  let mieter, vertraege
  try {
    ;[mieter, vertraege] = await Promise.all([lesen(id), vertragsUebersichtLesen()])
  } catch (fehler) {
    // AC-26: area, record id and error code only.
    console.error('[mieter] Laden fehlgeschlagen', { bereich: 'mieter', id, code: fehlerCode(fehler) })
    throw new Error('Mieter konnte nicht geladen werden.')
  }
  if (!mieter) notFound()

  // PROJ-6 AC-31: the route puts the tab "Verträge" together - `mieter` never imports lease code.
  return (
    <MieterDetail
      key={mieter.id}
      mieter={mieter}
      vertraege={<VertraegeRegister variante="mieter" zeilen={vertraegeDesMieters(vertraege, mieter.id, heuteBerlin(new Date()))} />}
    />
  )
}
