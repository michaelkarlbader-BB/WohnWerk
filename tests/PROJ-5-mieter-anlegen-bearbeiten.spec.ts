import { expect, test } from '@playwright/test'
import { statustext } from './rahmen.hilfen'
import {
  MIETER_ID_IN_ADRESSE,
  bereit,
  feld,
  mieterAufraeumen,
  mieterZeile,
  speichernKnopf,
  testNachname,
} from './mieter.hilfen'

// Critical journey 1 (PROJ-5): a tenant is created with just the last name, completed later,
// a field is cleared again - and after a reload exactly the saved state is there.

const angelegt: string[] = []
test.afterEach(async ({ page }) => mieterAufraeumen(page, angelegt.splice(0)))

test('Mieter anlegen und bearbeiten: nur der Nachname ist Pflicht, Angaben bleiben nach dem Neuladen, geleerte Felder sind weg (AC-6, AC-7, AC-9, AC-10, AC-11, AC-23, AC-25)', async ({
  page,
}) => {
  const nachname = testNachname('anlegen')

  // AC-7: without a last name nothing is saved and the field says why.
  await page.goto('/mieter/neu')
  await bereit(page)
  await expect(page).toHaveTitle('WohnWerk – Mieter')
  await feld(page, 'Vorname').fill('Ayşe')
  await speichernKnopf(page).click()
  await expect(page.getByText('Bitte gib den Nachnamen ein.')).toBeVisible()
  await expect(page).toHaveURL(/\/mieter\/neu$/)

  // AC-6: with the last name it is saved and its own detail opens.
  await feld(page, 'Nachname').fill(nachname)
  await speichernKnopf(page).click()
  await expect(page).toHaveURL(MIETER_ID_IN_ADRESSE)
  await expect(statustext(page)).toHaveText('Mieter gespeichert.')
  const id = MIETER_ID_IN_ADRESSE.exec(new URL(page.url()).pathname)![1]
  angelegt.push(id)

  // AC-9 / AC-25: header "Nachname, Vorname"; address and tab title carry no name.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(`${nachname}, Ayşe`)
  await expect(page).toHaveTitle('WohnWerk – Mieter')
  expect(page.url()).not.toContain(nachname)

  // AC-10 / AC-11: complete all fields, save.
  await page.getByRole('radio', { name: 'Frau' }).click()
  await feld(page, 'Telefon').fill('+49 (0)89 123456')
  await feld(page, 'E-Mail').fill('ayse@example.de')
  await feld(page, 'Straße und Hausnummer').fill('Neue Straße 5')
  await feld(page, 'PLZ').fill('SW1A 1AA')
  await feld(page, 'Ort').fill('London')
  await feld(page, 'Notiz').fill('Kaution zurück an neue Anschrift')
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Mieter gespeichert.')

  // AC-23: clearing an optional field and saving removes the old value.
  await feld(page, 'E-Mail').fill('')
  await speichernKnopf(page).click()
  await expect(statustext(page)).toHaveText('Mieter gespeichert.')

  // After a reload exactly the saved state is there.
  await page.reload()
  await bereit(page)
  await expect(page.getByRole('radio', { name: 'Frau' })).toBeChecked()
  await expect(feld(page, 'Vorname')).toHaveValue('Ayşe')
  await expect(feld(page, 'Nachname')).toHaveValue(nachname)
  await expect(feld(page, 'Telefon')).toHaveValue('+49 (0)89 123456')
  await expect(feld(page, 'E-Mail')).toHaveValue('')
  await expect(feld(page, 'Straße und Hausnummer')).toHaveValue('Neue Straße 5')
  await expect(feld(page, 'PLZ')).toHaveValue('SW1A 1AA')
  await expect(feld(page, 'Ort')).toHaveValue('London')
  await expect(feld(page, 'Notiz')).toHaveValue('Kaution zurück an neue Anschrift')

  // AC-11: "Abbrechen" discards an unsaved change.
  await feld(page, 'Ort').fill('Paris')
  await page.getByRole('button', { name: 'Abbrechen', exact: true }).click()
  await expect(feld(page, 'Ort')).toHaveValue('London')

  // The list shows the tenant with phone and an empty e-mail column (AC-2, EC-4).
  await page.goto('/mieter')
  await bereit(page)
  await expect(mieterZeile(page, nachname)).toHaveText(new RegExp(`${nachname}, Ayşe.*\\+49 \\(0\\)89 123456.*–`))
})
