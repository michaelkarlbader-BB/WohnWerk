import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { tabTitel } from '@/components/rahmen/navigation.rules'
import { seiteSchuetzen } from '@/features/konto/seite-schuetzen'
import { VertraegeRegister } from '@/features/mietvertraege/components/vertraege-register'
import { vertragsUebersichtLesen } from '@/features/mietvertraege/mietvertrag.data'
import { vertraegeDerWohnung } from '@/features/mietvertraege/mietvertrag.rules'
import { WohnungDetail } from '@/features/wohnungen/components/wohnung-detail'
import { istUuid, wohnungLesen } from '@/features/wohnungen/wohnung.data'
import { fehlerCode } from '@/lib/fehler-code'
import { heuteBerlin } from '@/lib/betrag-datum.rules'

type Props = { params: Promise<{ id: string }> }

// Title and page read the apartment once per request. RLS: someone else's is simply not there.
const lesen = cache(wohnungLesen)

// AC-35: only "WohnWerk – Wohnungen" in the tab; name and address appear only inside the window.
// BUG-4: a missing, foreign or malformed apartment gets the title of every unknown address
// ("Seite nicht gefunden", like the catch-all route - PROJ-2 AC-36).
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  if (!istUuid(id)) return { title: 'Seite nicht gefunden' }
  try {
    return { title: (await lesen(id)) ? tabTitel('wohnungen') : 'Seite nicht gefunden' }
  } catch {
    return { title: tabTitel('wohnungen') } // the page itself reports the load error
  }
}

// Detail of one apartment (AC-6, AC-10). Missing, foreign or malformed → "Diese Seite gibt es nicht." (AC-32).
export default async function WohnungSeite({ params }: Props) {
  const { id } = await params
  await seiteSchuetzen(istUuid(id) ? `/wohnungen/${id}` : '/wohnungen') // checks itself (BUG-2)
  if (!istUuid(id)) notFound()

  let wohnung, vertraege
  try {
    ;[wohnung, vertraege] = await Promise.all([lesen(id), vertragsUebersichtLesen()])
  } catch (fehler) {
    // AC-36: area, record id and error code only.
    console.error('[wohnungen] Laden fehlgeschlagen', { bereich: 'wohnungen', id, code: fehlerCode(fehler) })
    throw new Error('Wohnung konnte nicht geladen werden.')
  }
  if (!wohnung) notFound()

  // PROJ-6 AC-28: the route puts the tab "Verträge" together - `wohnungen` never imports lease code.
  const stichtag = heuteBerlin(new Date())
  return (
    <WohnungDetail
      key={wohnung.id}
      wohnung={wohnung}
      stichtag={stichtag}
      vertraege={
        <VertraegeRegister variante="wohnung" wohnungId={wohnung.id} zeilen={vertraegeDerWohnung(vertraege, wohnung.id, stichtag)} />
      }
    />
  )
}
