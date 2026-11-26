import { expect, test, type Page } from '@playwright/test'
import { statustext } from './rahmen.hilfen'
import { aufraeumen, bereit, register, speichernKnopf, testName, wohnungAnlegen } from './wohnungen.hilfen'

// Critical journey 3 (PROJ-4): degressive AfA - the plan suggests the switch to linear, "Übernehmen"
// fills the field, the plan switches from that year and the choice is saved.

let angelegt: string | null = null
test.afterEach(async ({ page }) => aufraeumen(page, angelegt))

const planTabelle = (page: Page) => page.getByRole('table', { name: 'Abschreibungsplan' })
const planZeile = (page: Page, jahr: number) =>
  planTabelle(page).getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${jahr}`) }) })
const wechselFeld = (page: Page) => page.getByRole('textbox', { name: 'Wechsel zu linear ab Jahr', exact: true })

test('Degressiv: der vorgeschlagene Wechsel zu linear wird übernommen, gespeichert und gilt ab diesem Jahr bis zum Restwert 0 (AC-2, AC-11, AC-12, AC-13)', async ({
  page,
}) => {
  angelegt = await wohnungAnlegen(page, testName('afa-wechsel'))

  // New building bought in its completion year, degressive: (250.000 €) × 80 % = 200.000 €.
  await register(page, 'Kauf & AfA').click()
  await page.getByLabel('Kaufdatum').fill('2024-01-10')
  await page.getByLabel('Übergang von Nutzen und Lasten').fill('2024-01-15')
  await page.getByRole('textbox', { name: 'Kaufpreis', exact: true }).fill('250.000')
  await page.getByRole('textbox', { name: 'Anteil Grund und Boden', exact: true }).fill('20')
  await page.getByRole('textbox', { name: 'Baujahr/Fertigstellung', exact: true }).fill('2024')
  await page.getByRole('radio', { name: 'degressiv § 7 Abs. 5a EStG' }).click()

  // AC-11: 5 % of the basis, then 5 % of the rest.
  await register(page, 'Abschreibungsplan').click()
  await expect(planZeile(page, 2024).getByRole('cell').nth(1)).toHaveText('10.000,00 €')
  await expect(planZeile(page, 2025).getByRole('cell').nth(1)).toHaveText('9.500,00 €')

  // AC-13: useful life 33 years → linear pays off from plan year 15 = 2038; nothing changes without a click.
  await expect(page.getByText('Wechsel zu linear lohnt ab 2038')).toBeVisible()
  await expect(planZeile(page, 2038)).toContainText('Wechsel zu linear lohnt ab hier')
  await expect(wechselFeld(page)).toHaveValue('')
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  await expect(wechselFeld(page)).toHaveValue('2038')
  await expect(page.getByRole('button', { name: 'Übernehmen' })).toHaveCount(0)

  // AC-12: from 2038 equal amounts = rest end of 2037 ÷ 19 years, the plan ends at 0,00 € in 2056.
  await expect(planZeile(page, 2038)).toContainText('ab hier linear')
  const betrag2038 = await planZeile(page, 2038).getByRole('cell').nth(1).textContent()
  await expect(planZeile(page, 2045).getByRole('cell').nth(1)).toHaveText(betrag2038!)
  await expect(planZeile(page, 2056).getByRole('cell').nth(5)).toHaveText('0,00 €')
  await expect(planZeile(page, 2057)).toHaveCount(0)

  // AC-2: the switch year is stored with the apartment.
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')
  await page.reload()
  await bereit(page)
  await register(page, 'Abschreibungsplan').click()
  await expect(wechselFeld(page)).toHaveValue('2038')
  await expect(planZeile(page, 2038)).toContainText('ab hier linear')
  await expect(page.getByText('Wechsel zu linear lohnt ab')).toHaveCount(0)
})
