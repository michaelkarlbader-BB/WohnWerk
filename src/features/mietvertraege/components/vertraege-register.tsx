'use client'

// Content of the tab "Verträge" in the apartment and the tenant detail (AC-28, AC-31). The route
// puts it together and hands it over as finished content - apartments and tenants never import
// lease code. Rows are protected links of the frame: unsaved changes are asked about first.
import { InhaltHinweis } from '@/components/rahmen/inhalt-meldungen'
import { RahmenLink } from '@/components/rahmen/rahmen-kontext'
import { Button } from '@/components/ui/button'
import { euroText } from '@/lib/betrag-datum.rules'
import { cn } from '@/lib/utils'
import { STATUS_TEXT, type VertragsZeile } from '../mietvertrag.rules'

type VertraegeRegisterProps =
  | { variante: 'wohnung'; wohnungId: string; zeilen: VertragsZeile[] }
  | { variante: 'mieter'; zeilen: VertragsZeile[] }

const pfad = (id: string) => `/mietvertraege/${id}`

export function VertraegeRegister(props: VertraegeRegisterProps) {
  const { variante, zeilen } = props
  const wohnung = variante === 'wohnung'

  const neu = wohnung && (
    <Button asChild variant="outline" className="w-full md:w-auto">
      <RahmenLink href={`/mietvertraege/neu?wohnung=${props.wohnungId}`}>Neuer Mietvertrag…</RahmenLink>
    </Button>
  )

  if (zeilen.length === 0) {
    return (
      <InhaltHinweis>
        <p>Noch keine Mietverträge.</p>
        {neu}
      </InhaltHinweis>
    )
  }

  return (
    <div className="space-y-3 p-3 md:p-4">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse" aria-label="Verträge">
          <thead>
            <tr className="[&>th]:edge-raised [&>th]:bg-background [&>th]:px-2 [&>th]:text-left [&>th]:font-bold">
              <th scope="col">{wohnung ? 'Mieter' : 'Wohnung'}</th>
              <th scope="col">Vermietungszeitraum</th>
              {wohnung && (
                <th scope="col" className="!text-right">
                  Kaltmiete/Monat
                </th>
              )}
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => (
              <tr
                key={z.id}
                className={cn(
                  'even:bg-muted/40 [&>td]:border [&>td]:border-border [&>td]:px-2 [&>td]:py-0.5',
                  z.status === 'beendet' && 'text-muted-foreground'
                )}
              >
                <td>
                  <RahmenLink href={pfad(z.id)} className="underline">
                    {wohnung ? z.mieter : z.wohnung}
                  </RahmenLink>
                </td>
                <td>{z.zeitraum}</td>
                {wohnung && <td className="zahl text-right">{euroText(z.kaltmieteCent)}</td>}
                <td>{STATUS_TEXT[z.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="grid gap-2 md:hidden" aria-label="Verträge">
        {zeilen.map((z) => (
          <li key={z.id}>
            <RahmenLink
              href={pfad(z.id)}
              className={cn('edge-raised block min-h-11 bg-background p-3', z.status === 'beendet' && 'text-muted-foreground')}
            >
              <span className="block font-bold">{wohnung ? z.mieter : z.wohnung}</span>
              <span className="block">{z.zeitraum}</span>
              <span className="block">
                {wohnung && `${euroText(z.kaltmieteCent)} · `}
                {STATUS_TEXT[z.status]}
              </span>
            </RahmenLink>
          </li>
        ))}
      </ul>

      {neu}
    </div>
  )
}
