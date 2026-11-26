import { expect, test } from '@playwright/test'
import { statustext, werkzeugleiste } from './rahmen.hilfen'
import { aufraeumen, bereit, register, speichernKnopf, testName, wohnungAnlegen, zeile } from './wohnungen.hilfen'

// Critical journey 3 (PROJ-3): a sold apartment disappears from the list but keeps its data;
// deleting is final and only happens after the question.

let angelegt: string | null = null
test.afterEach(async ({ page }) => aufraeumen(page, angelegt))

test('Verkaufen und Löschen: verkauft wird ausgeblendet, „Verkaufte anzeigen“ zeigt sie, Löschen erst nach der Rückfrage (AC-3, AC-28, AC-29)', async ({
  page,
}) => {
  const name = testName('verkauf')
  angelegt = await wohnungAnlegen(page, name)

  // AC-28: a sale date in the past marks the apartment as sold.
  await register(page, 'Kauf & AfA').click()
  await page.getByLabel('Verkaufsdatum').fill('2024-06-30')
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')

  // AC-3: hidden in the list until "Verkaufte anzeigen" is on, then shown as "verkauft".
  await page.goto('/wohnungen')
  await bereit(page)
  await expect(zeile(page, name)).toHaveCount(0)
  await page.getByText('Verkaufte anzeigen').click()
  await expect(zeile(page, name)).toContainText('verkauft')

  // AC-29: "Löschen" asks first; cancelling keeps the apartment.
  await zeile(page, name).click()
  const loeschen = werkzeugleiste(page).getByRole('button', { name: 'Löschen' })
  await loeschen.click()
  const frage = page.getByRole('alertdialog', { name: 'Wohnung löschen' })
  await expect(frage).toContainText(`Wohnung ${name} endgültig löschen?`)
  await frage.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(frage).toBeHidden()
  await expect(zeile(page, name)).toHaveCount(1)

  // Confirmed → gone from the list, and its address shows "Diese Seite gibt es nicht."
  await loeschen.click()
  await frage.getByRole('button', { name: 'Löschen' }).click()
  await expect(statustext(page)).toHaveText('Wohnung gelöscht.')
  await expect(zeile(page, name)).toHaveCount(0)
  await page.goto(`/wohnungen/${angelegt}`)
  await expect(page.getByText('Diese Seite gibt es nicht.')).toBeVisible()
  angelegt = null
})
