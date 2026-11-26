import { expect, test, type Page } from '@playwright/test'
import { statustext } from './rahmen.hilfen'
import { aufraeumen, bereit, register, speichernKnopf, testName, wohnungAnlegen } from './wohnungen.hilfen'

// Critical journey 2 (PROJ-4): an apartment built as owner-builder with Sonder-AfA § 7b - the
// inputs of the tab, the Sonder-AfA in the plan and everything still there after a reload.

let angelegt: string | null = null
test.afterEach(async ({ page }) => aufraeumen(page, angelegt))

const planTabelle = (page: Page) => page.getByRole('table', { name: 'Abschreibungsplan' })
const planZeile = (page: Page, jahr: number) =>
  planTabelle(page).getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${jahr}`) }) })
const bmgFeld = (page: Page) =>
  page.getByRole('textbox', { name: 'Bemessungsgrundlage Gebäude laut Kostenabrechnung/Steuerberater', exact: true })

/** 300.000 €, completed 03/2025, linear 3 %, 80 m² → § 7b basis 300.000 € (limit 4.000 €/m² × 80 m² = 320.000 €). */
async function planPruefen(page: Page) {
  await expect(page.getByText('AfA-Beginn', { exact: true }).locator('..')).toContainText('03/2025 (Fertigstellung)')
  await expect(page.getByText('Bemessungsgrundlage', { exact: true }).locator('..')).toContainText(
    '300.000,00 € laut Kostenabrechnung/Steuerberater'
  )
  // AC-5, AC-14: 10 months of regular AfA, but the full 5 % Sonder-AfA in the first year.
  await expect(planZeile(page, 2025).getByRole('cell')).toHaveText([
    '10',
    '7.500,00 €',
    '15.000,00 €',
    '22.500,00 €',
    '22.500 €',
    '277.500,00 €',
  ])
  await expect(planZeile(page, 2028).getByRole('cell').nth(2)).toHaveText('15.000,00 €')
  // From the fifth year: no Sonder-AfA, rest 205.500 € ÷ (33 − 4) years (§ 7a Abs. 9 EStG).
  await expect(planZeile(page, 2029).getByRole('cell').nth(1)).toHaveText('7.086,21 €')
  await expect(planZeile(page, 2029).getByRole('cell').nth(2)).toHaveText('–')
  // AC-25: the fixed § 7b note.
  await expect(page.getByRole('list', { name: 'Hinweise zum Abschreibungsplan' })).toContainText('Effizienzhaus-40')
}

test('Bauherr mit Sonder-AfA § 7b: Eingaben auf der Registerkarte ergeben den Plan mit Sonder-AfA und bleiben nach dem Neuladen erhalten (AC-1, AC-2, AC-5, AC-14, AC-15, AC-22, AC-25)', async ({
  page,
}) => {
  angelegt = await wohnungAnlegen(page, testName('afa-bauherr'))

  await page.getByRole('textbox', { name: 'Wohnfläche', exact: true }).fill('80')
  await register(page, 'Kauf & AfA').click()
  await page.getByRole('textbox', { name: 'Baujahr/Fertigstellung', exact: true }).fill('2025')
  await page.getByRole('radio', { name: 'linear 3 %' }).click()
  await page.getByRole('checkbox', { name: 'Sonder-AfA § 7b EStG' }).click()

  // AC-1, AC-22: "Herstellung" shows its own fields; until they are filled the tab names what is missing.
  await register(page, 'Abschreibungsplan').click()
  await expect(page.getByLabel('Fertigstellungsdatum')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Herstellung als Bauherr' }).click()
  await expect(
    page.getByText('Für den Abschreibungsplan fehlen: Fertigstellungsdatum, Bemessungsgrundlage laut Kostenabrechnung')
  ).toBeVisible()
  await page.getByLabel('Fertigstellungsdatum').fill('2025-03-10')
  await bmgFeld(page).fill('300.000')
  await page.getByLabel('Bauantrag/Bauanzeige gestellt am').fill('2023-03-01')
  await planPruefen(page)

  // AC-2: saved together with the apartment.
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')

  // After a reload the inputs and the same plan come back from the database.
  await page.reload()
  await bereit(page)
  await register(page, 'Abschreibungsplan').click()
  await expect(page.getByRole('radio', { name: 'Herstellung als Bauherr' })).toBeChecked()
  await expect(page.getByLabel('Fertigstellungsdatum')).toHaveValue('2025-03-10')
  await expect(bmgFeld(page)).toHaveValue('300.000,00')
  await expect(page.getByLabel('Bauantrag/Bauanzeige gestellt am')).toHaveValue('2023-03-01')
  await planPruefen(page)
})
