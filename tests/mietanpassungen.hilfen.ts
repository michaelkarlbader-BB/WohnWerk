import { expect, type Locator, type Page } from '@playwright/test'
import { mieterAnlegen, mieterAufraeumen } from './mieter.hilfen'
import { statustext, werkzeugleiste } from './rahmen.hilfen'
import { aufraeumen as wohnungAufraeumen, bereit, wohnungAnlegen } from './wohnungen.hilfen'

// Shared steps of the PROJ-7 browser tests (tests/PROJ-7-mietanpassungen-*.spec.ts).
// Every test creates its own apartment, tenant and lease ("E2E-P7-…") and deletes them again,
// so the tests can run in parallel on the shared test account. Deleting the lease takes its
// adjustments with it (PROJ-7 AC-24).

export const VERTRAG_ID_IN_ADRESSE =
  /\/mietvertraege\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/

/** A unique name (at most 50 characters). */
export function testName(zweck: string): string {
  return `E2E-P7-${zweck}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export type Testvertrag = {
  wohnungId: string
  wohnung: string
  mieterId: string
  vertragId: string
}

type VertragsDaten = {
  mietbeginn: string // YYYY-MM-DD
  mietende?: string
  kaltmiete: string // German notation, e.g. "650,00"
  bk?: string
  zuschlag?: { bezeichnung: string; betrag: string }
  index?: { monat: string; stand: string } // "01.2024", "117,6"
}

export const register = (page: Page, titel: string) => page.getByRole('tab', { name: titel, exact: true })
export const speichernKnopf = (page: Page) => page.getByRole('button', { name: 'Speichern', exact: true })
export const mietverlauf = (page: Page) => page.getByRole('table', { name: 'Mietverlauf' })
export const verlaufZeile = (page: Page, text: string) => mietverlauf(page).getByRole('row').filter({ hasText: text })

/**
 * Creates apartment, tenant and lease (PROJ-6) and leaves the browser on the lease's detail.
 * `ablage` receives every id as soon as it exists, so the clean-up works after a failure, too.
 */
export async function vertragAnlegen(
  page: Page,
  zweck: string,
  daten: VertragsDaten,
  ablage: Partial<Testvertrag>
): Promise<Testvertrag> {
  const wohnung = testName(zweck)
  const nachname = testName(zweck)
  ablage.wohnung = wohnung
  const wohnungId = (ablage.wohnungId = await wohnungAnlegen(page, wohnung))
  const mieterId = (ablage.mieterId = await mieterAnlegen(page, { Vorname: 'Erika', Nachname: nachname }))

  await page.goto('/mietvertraege/neu')
  await bereit(page)
  await page.getByRole('combobox', { name: 'Wohnung' }).click()
  // The test account holds many apartments: the option may lie outside the list's visible part,
  // where a click cannot reach it - focus it (the list scrolls to it) and choose it by keyboard.
  await page.getByRole('option', { name: wohnung, exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('combobox', { name: 'Wohnung' })).toHaveText(wohnung)
  // The row label "Mieter" names the button, so it is found by its visible text.
  await page.getByText('Mieter hinzufügen…').click()
  await page.getByRole('combobox', { name: 'Mieter suchen' }).fill(nachname)
  await page.getByRole('option', { name: `${nachname}, Erika` }).click()
  await page.getByLabel('Mietbeginn').fill(daten.mietbeginn)
  if (daten.mietende) await page.getByLabel('Mietende').fill(daten.mietende)
  if (daten.index) {
    await page.getByRole('radio', { name: 'Indexmiete' }).click()
    await page.getByRole('textbox', { name: 'Ausgangsmonat', exact: true }).fill(daten.index.monat)
    await page.getByRole('textbox', { name: 'Indexstand', exact: true }).fill(daten.index.stand)
  }

  await register(page, 'Miete').click()
  await page.getByRole('textbox', { name: 'Kaltmiete', exact: true }).fill(daten.kaltmiete)
  if (daten.bk) await page.getByRole('textbox', { name: 'BK-Vorauszahlung', exact: true }).fill(daten.bk)
  if (daten.zuschlag) {
    await page.getByRole('button', { name: 'Zuschlag hinzufügen' }).click()
    await page.getByRole('textbox', { name: 'Zuschlag 1 – Bezeichnung' }).fill(daten.zuschlag.bezeichnung)
    await page.getByRole('textbox', { name: 'Zuschlag 1 – Betrag' }).fill(daten.zuschlag.betrag)
  }

  await speichernKnopf(page).click()
  // The status confirms the save; the switch to the detail's address waits for the dev server to
  // compile that page, which takes longer than the 15 s default while the whole suite runs.
  await expect(statustext(page)).toHaveText('Mietvertrag gespeichert.', { timeout: 45_000 })
  await expect(page).toHaveURL(VERTRAG_ID_IN_ADRESSE, { timeout: 45_000 })
  const vertragId = (ablage.vertragId = VERTRAG_ID_IN_ADRESSE.exec(new URL(page.url()).pathname)![1])
  return { wohnungId, wohnung, mieterId, vertragId }
}

/** Opens the lease's detail on the tab "Anpassungen". */
export async function anpassungenOeffnen(page: Page, vertragId: string) {
  await page.goto(`/mietvertraege/${vertragId}`)
  await bereit(page)
  await register(page, 'Anpassungen').click()
  await expect(page.getByRole('button', { name: 'Neue Anpassung…' })).toBeEnabled()
}

/** Opens the dialog "Neue Mietanpassung" and fills Gültig ab and Grund. */
export async function neueAnpassung(page: Page, gueltigAb: string, grund: string): Promise<Locator> {
  await page.getByRole('button', { name: 'Neue Anpassung…' }).click()
  const dialog = page.getByRole('dialog', { name: 'Neue Mietanpassung' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Gültig ab').fill(gueltigAb)
  await dialog.getByRole('textbox', { name: 'Grund', exact: true }).fill(grund)
  return dialog
}

/** "OK" in the dialog; the adjustment is saved at once (AC-10). */
export async function anpassungSpeichern(page: Page, dialog: Locator) {
  await dialog.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(statustext(page)).toHaveText('Mietanpassung gespeichert.')
}

/** Clean-up after a test: lease (with its adjustments), tenant, apartment. Never fails the test. */
export async function testvertragAufraeumen(page: Page, t: Partial<Testvertrag> | null) {
  if (!t) return
  if (t.vertragId) {
    try {
      await page.goto(`/mietvertraege/${t.vertragId}`)
      await bereit(page)
      const loeschen = werkzeugleiste(page).getByRole('button', { name: 'Löschen' })
      if (await loeschen.isEnabled()) {
        await loeschen.click()
        await page.getByRole('alertdialog', { name: 'Mietvertrag löschen' }).getByRole('button', { name: 'Löschen' }).click()
        await expect(page).toHaveURL(/\/mietvertraege$/)
      }
    } catch {
      // Left-over "E2E-P7-…" data is harmless test data in the Dev project.
    }
  }
  if (t.mieterId) await mieterAufraeumen(page, [t.mieterId])
  await wohnungAufraeumen(page, t.wohnungId ?? null)
}
