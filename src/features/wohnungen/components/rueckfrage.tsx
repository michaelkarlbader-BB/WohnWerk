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
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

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

type EintragDialogProps = {
  offen: boolean
  titel: string
  children: ReactNode
  /** Checks and takes the entry over; the dialog stays open while it shows errors. */
  onUebernehmen: () => void
  onAbbrechen: () => void
}

/**
 * Small dialog for one entry of the apartment (co-owner, advance, settlement). The entry only
 * goes into the form - it is saved with the apartment (app-shell → Seitenmuster Detail).
 */
export function EintragDialog({ offen, titel, children, onUebernehmen, onAbbrechen }: EintragDialogProps) {
  return (
    <Dialog
      open={offen}
      onOpenChange={(wert) => {
        if (!wert) onAbbrechen()
      }}
    >
      <DialogContent className="edge-raised w-[calc(100%-2rem)] max-w-lg gap-0 border-0 bg-background p-1 sm:rounded-none [&>button:last-child]:hidden">
        <DialogTitle className="titlebar truncate px-2 py-1 text-base md:text-sm">{titel}</DialogTitle>
        <DialogDescription className="sr-only">Eintrag erfassen; gespeichert wird er mit der Wohnung.</DialogDescription>
        <form
          method="post" // BUG-1 / AC-35: never a GET with the inputs in the address
          noValidate
          className="grid gap-3 p-3"
          onSubmit={(ereignis) => {
            ereignis.preventDefault()
            ereignis.stopPropagation() // never submits the apartment form around it
            onUebernehmen()
          }}
        >
          <div className="grid gap-2">{children}</div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={onAbbrechen}>
              Abbrechen
            </Button>
            <Button type="submit">OK</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** AC-29: text of the delete question. */
export function loeschFrage(bezeichnung: string): string {
  return `Wohnung ${bezeichnung} endgültig löschen? Hausgeld, Jahresabrechnungen und Miteigentümer werden mitgelöscht. Verkaufte Wohnungen besser als verkauft markieren.`
}
