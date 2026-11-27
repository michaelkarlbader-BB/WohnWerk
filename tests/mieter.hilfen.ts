import { expect, type Page } from '@playwright/test'
import { statustext, werkzeugleiste } from './rahmen.hilfen'

// Shared steps of the PROJ-5 browser tests (tests/PROJ-5-mieter-*.spec.ts).
// Every test creates its own tenants with a unique "E2E-P5-…" last name and deletes them again,
// so the tests can run in parallel on the shared test account.

export const MIETER_ID_IN_ADRESSE =
  /\/mieter\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/

/** A unique last name (at most 50 characters, AC-13). */
export function testNachname(zweck: string): string {
  return `E2E-P5-${zweck}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export const mieterTabelle = (page: Page) => page.getByRole('table', { name: 'Mieter' })
/** A list row; a string matches regardless of case, a RegExp as written. */
export const mieterZeile = (page: Page, text: string | RegExp) =>
  mieterTabelle(page).getByRole('row').filter({ hasText: text })
export const speichernKnopf = (page: Page) => page.getByRole('button', { name: 'Speichern', exact: true })
export const feld = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })

/** Waits until the client has taken over: the toolbar's "Neu" only works after hydration. */
export async function bereit(page: Page) {
  await expect(werkzeugleiste(page).getByRole('button', { name: 'Neu' })).toBeEnabled()
}

/** Creates a tenant on /mieter/neu with the given fields and returns its id (AC-6). */
export async function mieterAnlegen(page: Page, felder: Record<string, string>): Promise<string> {
  await page.goto('/mieter/neu')
  await bereit(page)
  for (const [name, wert] of Object.entries(felder)) await feld(page, name).fill(wert)
  await speichernKnopf(page).click()
  await expect(page).toHaveURL(MIETER_ID_IN_ADRESSE)
  await expect(statustext(page)).toHaveText('Mieter gespeichert.')
  return MIETER_ID_IN_ADRESSE.exec(new URL(page.url()).pathname)![1]
}

/** Clean-up after a test: deletes the tenants that still exist. Never fails the test. */
export async function mieterAufraeumen(page: Page, ids: readonly string[]) {
  for (const id of ids) {
    try {
      await page.goto(`/mieter/${id}`)
      await bereit(page)
      const loeschen = werkzeugleiste(page).getByRole('button', { name: 'Löschen' })
      if (!(await loeschen.isEnabled())) continue // already gone ("Diese Seite gibt es nicht.")
      await loeschen.click()
      await page.getByRole('alertdialog', { name: 'Mieter löschen' }).getByRole('button', { name: 'Löschen' }).click()
      await expect(page).toHaveURL(/\/mieter$/)
    } catch {
      // Left-over "E2E-P5-…" tenants are harmless test data in the Dev project.
    }
  }
}
