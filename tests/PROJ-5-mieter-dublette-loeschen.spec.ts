import { expect, test } from '@playwright/test'
import { statustext, werkzeugleiste } from './rahmen.hilfen'
import {
  MIETER_ID_IN_ADRESSE,
  bereit,
  feld,
  mieterAnlegen,
  mieterAufraeumen,
  mieterZeile,
  speichernKnopf,
  testNachname,
} from './mieter.hilfen'

// Critical journey 2 (PROJ-5): the same name asks before saving a second tenant; deleting is
// final and only happens after the question.

const angelegt: string[] = []
test.afterEach(async ({ page }) => mieterAufraeumen(page, angelegt.splice(0)))

test('Gleicher Name und Löschen: Rückfrage vor dem zweiten Mieter, Löschen erst nach Bestätigung (AC-2, AC-8, AC-17)', async ({
  page,
}) => {
  const nachname = testNachname('dublette')
  angelegt.push(await mieterAnlegen(page, { Vorname: 'Thomas', Nachname: nachname }))

  // AC-8: same name, other case and spaces at the edges → question; "Abbrechen" keeps the inputs.
  await page.goto('/mieter/neu')
  await bereit(page)
  await feld(page, 'Vorname').fill(' THOMAS ')
  await feld(page, 'Nachname').fill(nachname.toLowerCase())
  await speichernKnopf(page).click()
  const frage = page.getByRole('alertdialog', { name: 'Gleicher Name' })
  await expect(frage).toContainText(`Es gibt bereits einen Mieter „${nachname}, Thomas“. Trotzdem speichern?`)
  await frage.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(frage).toBeHidden()
  await expect(page).toHaveURL(/\/mieter\/neu$/)
  await expect(feld(page, 'Nachname')).toHaveValue(nachname.toLowerCase())

  // "Speichern" in the question saves the second tenant.
  await speichernKnopf(page).click()
  await frage.getByRole('button', { name: 'Speichern' }).click()
  await expect(page).toHaveURL(MIETER_ID_IN_ADRESSE)
  await expect(statustext(page)).toHaveText('Mieter gespeichert.')
  angelegt.push(MIETER_ID_IN_ADRESSE.exec(new URL(page.url()).pathname)![1])

  // AC-2: both appear in the list, each as it was typed (case-sensitive match).
  const erster = new RegExp(`^${nachname}, Thomas`)
  const zweiter = new RegExp(`^${nachname.toLowerCase()}, THOMAS`)
  await page.goto('/mieter')
  await bereit(page)
  await expect(mieterZeile(page, erster)).toHaveCount(1)
  await expect(mieterZeile(page, zweiter)).toHaveCount(1)

  // AC-17: "Löschen" asks first; cancelling keeps the tenant.
  await mieterZeile(page, erster).click()
  const loeschen = werkzeugleiste(page).getByRole('button', { name: 'Löschen' })
  await loeschen.click()
  const loeschFrage = page.getByRole('alertdialog', { name: 'Mieter löschen' })
  await expect(loeschFrage).toContainText(`Mieter ${nachname}, Thomas endgültig löschen?`)
  await loeschFrage.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(loeschFrage).toBeHidden()
  await expect(mieterZeile(page, erster)).toHaveCount(1)

  // Confirmed → gone from the list, and its address shows "Diese Seite gibt es nicht."
  await loeschen.click()
  await loeschFrage.getByRole('button', { name: 'Löschen' }).click()
  await expect(statustext(page)).toHaveText('Mieter gelöscht.')
  await expect(mieterZeile(page, erster)).toHaveCount(0)
  await expect(mieterZeile(page, zweiter)).toHaveCount(1)
  await page.goto(`/mieter/${angelegt[0]}`)
  await expect(page.getByText('Diese Seite gibt es nicht.')).toBeVisible()
})
