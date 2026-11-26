import { expect, test, type Page } from '@playwright/test'
import { statustext } from './rahmen.hilfen'
import { aufraeumen, register, speichernKnopf, testName, wohnungAnlegen } from './wohnungen.hilfen'

// Critical journey 1 (PROJ-4): a bought apartment - the plan appears from the purchase data,
// recalculates live from unsaved changes, rounds up for the Anlage V and shows the current year.

let angelegt: string | null = null
test.afterEach(async ({ page }) => aufraeumen(page, angelegt))

const JAHR = new Date().getFullYear()
const EURO = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const euro = (cent: number) => `${EURO.format(cent / 100)} €`

const planTabelle = (page: Page) => page.getByRole('table', { name: 'Abschreibungsplan' })
const planZeile = (page: Page, jahr: number) =>
  planTabelle(page).getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${jahr}`) }) })

test('Kauf: der Plan entsteht aus den Kaufdaten, rechnet ungespeicherte Änderungen sofort mit, rundet für die Anlage V auf und zeigt das aktuelle Jahr (AC-6, AC-7, AC-9, AC-19, AC-20, AC-21)', async ({
  page,
}) => {
  angelegt = await wohnungAnlegen(page, testName('afa-kauf'))

  // Purchase data on "Kauf & AfA": (250.000,50 €) × 80 % = 200.000,40 € building basis.
  await register(page, 'Kauf & AfA').click()
  await page.getByLabel('Übergang von Nutzen und Lasten').fill('2000-04-15')
  await page.getByRole('textbox', { name: 'Kaufpreis', exact: true }).fill('250.000,50')
  await page.getByRole('textbox', { name: 'Anteil Grund und Boden', exact: true }).fill('20')
  await page.getByRole('textbox', { name: 'Baujahr/Fertigstellung', exact: true }).fill('1990')
  await page.getByRole('radio', { name: 'linear 2 %' }).click()

  // AC-19, AC-6: header and first year (April → 9 months; 4.000,008 € × 9/12 = 3.000,01 €).
  await register(page, 'Abschreibungsplan').click()
  await expect(page.getByText('Bemessungsgrundlage', { exact: true }).locator('..')).toContainText(
    '200.000,40 € errechnet aus Kauf & AfA'
  )
  await expect(planZeile(page, 2000).getByRole('cell')).toHaveText(['9', '3.000,01 €', '–', '3.000,01 €', '3.001 €', '197.000,39 €'])

  // AC-9: a full year is 4.000,01 € - "für Anlage V" rounds UP to 4.001 €.
  const aktuell = planZeile(page, JAHR)
  await expect(aktuell.getByRole('cell').nth(3)).toHaveText('4.000,01 €')
  await expect(aktuell.getByRole('cell').nth(4)).toHaveText('4.001 €')

  // AC-20: the current year is marked and was scrolled into view (it lies far below the first rows).
  await expect(aktuell).toHaveAttribute('aria-current', 'date')
  await expect(aktuell).toBeInViewport()
  await expect(planZeile(page, JAHR + 1)).toContainText('geplant')
  const bisher = 300_001 + (JAHR - 2001) * 400_001
  await expect(page.getByText(`bisher abgeschrieben bis Ende ${JAHR - 1}:`)).toContainText(euro(bisher))

  // AC-21: change the price on another tab without saving - the plan follows at once.
  await register(page, 'Kauf & AfA').click()
  await page.getByRole('textbox', { name: 'Kaufpreis', exact: true }).fill('300.000')
  await register(page, 'Abschreibungsplan').click()
  await expect(page.getByText('Bemessungsgrundlage', { exact: true }).locator('..')).toContainText('240.000,00 €')
  await expect(planZeile(page, 2001).getByRole('cell').nth(1)).toHaveText('4.800,00 €')

  // The unsaved state is the apartment's; saving it confirms as always (AC-2).
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')
})
