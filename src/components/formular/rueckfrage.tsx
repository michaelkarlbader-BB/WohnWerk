'use client'

import type { ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

// Shared by the area features (PROJ-3, PROJ-5): moved from src/features/wohnungen/components/ with PROJ-5.

type RueckfrageProps = {
  offen: boolean
  titel: string
  children: ReactNode
  /** Label of the confirming button, e.g. "Löschen", "Neu laden". */
  bestaetigen: string
  /** Label of the cancelling button; null shows only the confirming one (plain message). */
  abbrechen?: string | null
  /** Confirming button in the negative colour (deleting, discarding). */
  destruktiv?: boolean
  onBestaetigen: () => void
  /** Also runs for Esc. */
  onAbbrechen: () => void
}

/** Message window in dialog style (design system → Fehler, app-shell → Löschen): question or message. */
export function Rueckfrage({
  offen,
  titel,
  children,
  bestaetigen,
  abbrechen = 'Abbrechen',
  destruktiv = false,
  onBestaetigen,
  onAbbrechen,
}: RueckfrageProps) {
  return (
    <AlertDialog
      open={offen}
      onOpenChange={(wert) => {
        if (!wert) onAbbrechen()
      }}
    >
      <AlertDialogContent className="edge-raised w-[calc(100%-2rem)] max-w-md gap-0 border-0 bg-background p-1 sm:rounded-none">
        <AlertDialogTitle className="titlebar truncate px-2 py-1 text-base md:text-sm">{titel}</AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div className="space-y-2 p-3 text-base text-foreground md:text-sm">{children}</div>
        </AlertDialogDescription>
        <AlertDialogFooter className="gap-2 p-3 pt-0 sm:space-x-0">
          {abbrechen !== null && (
            <AlertDialogCancel className="mt-0" onClick={onAbbrechen}>
              {abbrechen}
            </AlertDialogCancel>
          )}
          <AlertDialogAction className={destruktiv ? 'bg-destructive' : 'bg-primary'} onClick={onBestaetigen}>
            {bestaetigen}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
