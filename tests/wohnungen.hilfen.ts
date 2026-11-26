import { expect, type Page } from '@playwright/test'
import { statustext, werkzeugleiste } from './rahmen.hilfen'

// Shared steps of the PROJ-3 browser tests (tests/PROJ-3-wohnungen-*.spec.ts).
// Every test creates its own apartment with a unique "E2E-P3-…" name and deletes it again,
// so the tests can run in parallel on the shared test account.

export const ID_IN_ADRESSE = /\/wohnungen\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/

/** A unique name (at most 50 characters, AC-23). */
export function testName(zweck: string): string {
  return `E2E-P3-${zweck}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export const wohnungenTabelle = (page: Page) => page.getByRole('table', { name: 'Wohnungen' })
export const zeile = (page: Page, name: string) => wohnungenTabelle(page).getByRole('row').filter({ hasText: name })
export const speichernKnopf = (page: Page) => page.getByRole('button', { name: 'Speichern', exact: true })
export const register = (page: Page, titel: string) => page.getByRole('tab', { name: titel })

/** Waits until the client has taken over: the toolbar's "Neu" only works after hydration. */
export async function bereit(page: Page) {
  await expect(werkzeugleiste(page).getByRole('button', { name: 'Neu' })).toBeEnabled()
}

/** Creates an apartment with the four required fields and returns its id (AC-7). */
export async function wohnungAnlegen(page: Page, name: string): Promise<string> {
  await page.goto('/wohnungen/neu')
  await bereit(page)
  await page.getByRole('textbox', { name: 'Bezeichnung', exact: true }).fill(name)
  await page.getByLabel('Straße und Hausnummer').fill('Testweg 7')
  await page.getByRole('textbox', { name: 'PLZ', exact: true }).fill('12345')
  await page.getByRole('textbox', { name: 'Ort', exact: true }).fill('Teststadt')
  await speichernKnopf(page).click()
  await expect(page).toHaveURL(ID_IN_ADRESSE)
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')
  return ID_IN_ADRESSE.exec(new URL(page.url()).pathname)![1]
}

/** Clean-up after a test: deletes the apartment if it still exists. Never fails the test. */
export async function aufraeumen(page: Page, id: string | null) {
  if (!id) return
  try {
    await page.goto(`/wohnungen/${id}`)
    await bereit(page)
    const loeschen = werkzeugleiste(page).getByRole('button', { name: 'Löschen' })
    if (!(await loeschen.isEnabled())) return // already gone ("Diese Seite gibt es nicht.")
    await loeschen.click()
    await page.getByRole('alertdialog', { name: 'Wohnung löschen' }).getByRole('button', { name: 'Löschen' }).click()
    await expect(page).toHaveURL(/\/wohnungen$/)
  } catch {
    // Left-over "E2E-P3-…" rows are harmless test data in the Dev project.
  }
}
