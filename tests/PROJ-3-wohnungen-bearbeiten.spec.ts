import { expect, test } from '@playwright/test'
import { statustext } from './rahmen.hilfen'
import { aufraeumen, bereit, register, speichernKnopf, testName, wohnungAnlegen, zeile } from './wohnungen.hilfen'

// Critical journey 2 (PROJ-3): master data, co-ownership and Hausgeld history are entered on
// several tabs, saved together and are all still there after a reload.

let angelegt: string | null = null
test.afterEach(async ({ page }) => aufraeumen(page, angelegt))

const NAECHSTES_JAHR = new Date().getFullYear() + 1

test('Wohnung bearbeiten: Angaben auf mehreren Registerkarten werden zusammen gespeichert und bleiben nach dem Neuladen erhalten (AC-11, AC-16, AC-24, AC-25)', async ({
  page,
}) => {
  const name = testName('bearbeiten')
  angelegt = await wohnungAnlegen(page, name)

  // AC-11: object data on "Allgemein".
  await page.getByRole('textbox', { name: 'Wohnfläche', exact: true }).fill('62,5')

  // AC-24: co-ownership with own share and one co-owner, together 100 %.
  await register(page, 'Eigentum').click()
  await page.getByRole('radio', { name: 'Miteigentum' }).click()
  await page.getByRole('textbox', { name: 'Mein Anteil', exact: true }).fill('50')
  await page.getByRole('button', { name: 'Miteigentümer hinzufügen…' }).click()
  const miteigentuemerDialog = page.getByRole('dialog', { name: 'Miteigentümer hinzufügen' })
  await miteigentuemerDialog.getByRole('textbox', { name: 'Name', exact: true }).fill('E2E Partnerin')
  await miteigentuemerDialog.getByLabel('Anteil in %').fill('50')
  await miteigentuemerDialog.getByRole('button', { name: 'OK' }).click()
  await expect(page.getByText('Summe: 100 %')).toBeVisible()

  // AC-25: Hausgeld history - two past advances and one planned for next year.
  await register(page, 'Hausgeld').click()
  for (const [ab, betrag] of [
    ['2024-01-01', '250'],
    ['2025-01-01', '300'],
    [`${NAECHSTES_JAHR}-01-01`, '350'],
  ]) {
    await page.getByRole('button', { name: 'Vorauszahlung hinzufügen…' }).click()
    const dialog = page.getByRole('dialog', { name: 'Vorauszahlung hinzufügen' })
    await dialog.getByLabel('Gültig ab').fill(ab)
    await dialog.getByLabel('Monatsbetrag in €').fill(betrag)
    await dialog.getByRole('button', { name: 'OK' }).click()
    await expect(dialog).toBeHidden()
  }

  // AC-16: one "Speichern" stores everything.
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')

  // After a reload everything comes back from the database.
  await page.reload()
  await bereit(page)
  await expect(page.getByRole('textbox', { name: 'Wohnfläche', exact: true })).toHaveValue('62,5')
  await register(page, 'Eigentum').click()
  await expect(page.getByRole('radio', { name: 'Miteigentum' })).toBeChecked()
  await expect(page.getByRole('table', { name: 'Miteigentümer' })).toContainText('E2E Partnerin')
  await register(page, 'Hausgeld').click()
  await expect(page.getByText('Aktuelles Hausgeld:')).toContainText('300,00 € / Monat')
  const historie = page.getByRole('table', { name: 'Hausgeld-Vorauszahlungen' })
  await expect(historie.getByRole('row')).toHaveCount(4) // header + 3 entries
  await expect(historie.getByRole('row').nth(1)).toContainText('geplant') // newest first, planned

  // The list shows the current Hausgeld, not the planned one.
  await page.goto('/wohnungen')
  await expect(zeile(page, name)).toContainText('300,00 €')
  await expect(zeile(page, name)).toContainText('62,5 m²')
})
