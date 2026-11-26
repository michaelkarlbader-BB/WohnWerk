import { expect, test } from '@playwright/test'
import { statustext } from './rahmen.hilfen'
import { aufraeumen, bereit, speichernKnopf, testName, wohnungAnlegen } from './wohnungen.hilfen'

// Critical journey 4 (PROJ-3): the same apartment is edited in two tabs. The second save must
// not silently overwrite the first one - that would be lost data.

let angelegt: string | null = null
test.afterEach(async ({ page }) => aufraeumen(page, angelegt))

test('Gleichzeitig bearbeiten: das zweite Speichern meldet den Konflikt, „Neu laden“ zeigt den gespeicherten Stand (AC-30)', async ({
  page,
  context,
}) => {
  const name = testName('konflikt')
  angelegt = await wohnungAnlegen(page, name)

  // A second tab opens the same apartment (same version).
  const zweiterTab = await context.newPage()
  await zweiterTab.goto(`/wohnungen/${angelegt}`)
  await bereit(zweiterTab)

  // First tab saves a change.
  await page.getByRole('textbox', { name: 'Notiz', exact: true }).fill('Stand aus Tab 1')
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')

  // Second tab, still on the old version, saves something else → conflict, nothing overwritten.
  const notizZwei = zweiterTab.getByRole('textbox', { name: 'Notiz', exact: true })
  await notizZwei.fill('Stand aus Tab 2')
  await speichernKnopf(zweiterTab).click()
  const konflikt = zweiterTab.getByRole('alertdialog', { name: 'Wohnung geändert' })
  await expect(konflikt).toContainText('Diese Wohnung wurde inzwischen an anderer Stelle geändert.')

  // "Neu laden" discards the second tab's input and shows the stored state.
  await konflikt.getByRole('button', { name: 'Neu laden' }).click()
  await expect(notizZwei).toHaveValue('Stand aus Tab 1')

  // The database kept the first tab's change.
  await page.reload()
  await bereit(page)
  await expect(page.getByRole('textbox', { name: 'Notiz', exact: true })).toHaveValue('Stand aus Tab 1')
  await zweiterTab.close()
})
