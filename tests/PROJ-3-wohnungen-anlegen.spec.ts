import { expect, test } from '@playwright/test'
import { statustext, werkzeugleiste } from './rahmen.hilfen'
import { ID_IN_ADRESSE, aufraeumen, bereit, speichernKnopf, testName, zeile } from './wohnungen.hilfen'

// Critical journey 1 (PROJ-3): a landlord creates a new apartment.

let angelegt: string | null = null
test.afterEach(async ({ page }) => aufraeumen(page, angelegt))

test('Wohnung anlegen: Pflichtfelder fehlen → Fehler; ausgefüllt → Detail öffnet sich und die Wohnung steht in der Liste (AC-7, AC-8, AC-2, AC-10, AC-35)', async ({
  page,
}) => {
  const name = testName('anlegen')

  // From the list, "Neu" opens the empty form.
  await page.goto('/wohnungen')
  await bereit(page)
  await werkzeugleiste(page).getByRole('button', { name: 'Neu' }).click()
  await expect(page).toHaveURL(/\/wohnungen\/neu$/)
  await expect(page.getByRole('heading', { level: 2, name: 'Neue Wohnung' })).toBeVisible()

  // AC-8: saving without the required fields names every missing one and saves nothing.
  await speichernKnopf(page).click()
  await expect(page.getByText('Bitte gib eine Bezeichnung ein.')).toBeVisible()
  await expect(page.getByText('Bitte gib Straße und Hausnummer ein.')).toBeVisible()
  await expect(page.getByText('Bitte gib die PLZ ein.')).toBeVisible()
  await expect(page.getByText('Bitte gib den Ort ein.')).toBeVisible()
  await expect(page).toHaveURL(/\/wohnungen\/neu$/) // still the new form, nothing in the address

  // AC-7: filled in and saved → the detail of the new apartment opens with a confirmation.
  await page.getByRole('textbox', { name: 'Bezeichnung', exact: true }).fill(name)
  await page.getByLabel('Straße und Hausnummer').fill('Testweg 7')
  await page.getByRole('textbox', { name: 'PLZ', exact: true }).fill('12345')
  await page.getByRole('textbox', { name: 'Ort', exact: true }).fill('Teststadt')
  await page.getByRole('textbox', { name: 'Notiz', exact: true }).fill('Vertraulicher Vermerk')
  await speichernKnopf(page).click()
  await expect(page).toHaveURL(ID_IN_ADRESSE)
  angelegt = ID_IN_ADRESSE.exec(new URL(page.url()).pathname)![1]
  await expect(statustext(page)).toHaveText('Wohnung gespeichert.')

  // AC-10: the detail shows name and street; AC-35: tab and address carry no record data.
  await expect(page.getByRole('heading', { level: 2, name: `${name} – Testweg 7` })).toBeVisible()
  await expect(page).toHaveTitle('WohnWerk – Wohnungen')
  for (const geheim of [name, 'Testweg', 'Teststadt', 'Vertraulicher']) {
    expect(decodeURIComponent(page.url())).not.toContain(geheim)
  }

  // AC-2: the list shows the new apartment with its address.
  await page.goto('/wohnungen')
  await expect(zeile(page, name)).toContainText('Testweg 7, 12345 Teststadt')
})
