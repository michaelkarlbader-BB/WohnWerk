import { expect, test } from '@playwright/test'
import { statustext } from './rahmen.hilfen'
import { bereit } from './wohnungen.hilfen'
import {
  anpassungSpeichern,
  anpassungenOeffnen,
  mietverlauf,
  neueAnpassung,
  register,
  testvertragAufraeumen,
  verlaufZeile,
  vertragAnlegen,
  type Testvertrag,
} from './mietanpassungen.hilfen'

// Critical journey 1 (PROJ-7): a rent increase is recorded, edited and deleted. From its date
// the app computes with the new rent - in the history, on the tab "Miete" and in the lease list -
// and after deleting it the previous rent applies again.

test.setTimeout(120_000) // one journey through three pages and two dialogs on the dev server

let t: Partial<Testvertrag> = {}
test.afterEach(async ({ page }) => {
  await testvertragAufraeumen(page, t)
  t = {}
})

test('Mieterhöhung erfassen, bearbeiten und löschen: Mietverlauf, aktuelle Miete und Vertragsliste rechnen mit (AC-2, AC-3, AC-6, AC-9, AC-10, AC-11, AC-23, AC-27, AC-28)', async ({
  page,
}) => {
  const v = await vertragAnlegen(
    page,
    'erhoehung',
    { mietbeginn: '2024-01-01', kaltmiete: '650,00', bk: '120,00', zuschlag: { bezeichnung: 'Garten', betrag: '20,00' } },
    t
  )

  // AC-2: no adjustment yet → hint, the row "Miete bei Vermietungsbeginn" and the button.
  await anpassungenOeffnen(page, v.vertragId)
  await expect(page.getByText('Noch keine Mietanpassungen erfasst')).toBeVisible()
  await expect(verlaufZeile(page, 'Miete bei Vermietungsbeginn')).toContainText('01.01.2024')
  await expect(verlaufZeile(page, 'Miete bei Vermietungsbeginn')).toContainText('790,00 €')

  // AC-6: the dialog lists every item valid the day before with its previous amount.
  const dialog = await neueAnpassung(page, '2025-01-01', 'Staffelstufe 1')
  await expect(dialog.getByRole('group', { name: 'Kaltmiete' })).toContainText('650,00 €')
  await expect(dialog.getByRole('group', { name: 'BK-Vorauszahlung' })).toContainText('120,00 €')
  await expect(dialog.getByRole('group', { name: 'Garten' })).toContainText('20,00 €')

  // Raise the base rent, drop the garden, add a parking space; AC-9: the total follows live.
  await dialog.getByRole('textbox', { name: 'Kaltmiete neu' }).fill('680,00')
  await dialog.getByRole('switch', { name: 'Garten entfällt' }).click()
  await dialog.getByRole('button', { name: 'Zuschlag hinzufügen' }).click()
  const stellplatz = dialog.getByRole('group', { name: 'Zuschlag (neu)' })
  await stellplatz.getByRole('textbox', { name: 'Bezeichnung' }).fill('Stellplatz')
  await stellplatz.getByRole('textbox', { name: 'Betrag' }).fill('50,00')
  await expect(dialog.getByText(/Gesamtmiete bisher/)).toHaveText('Gesamtmiete bisher 790,00 € → neu 850,00 €')

  // AC-10: "OK" saves at once; AC-3: the history shows the row with its changes.
  await anpassungSpeichern(page, dialog)
  const zeile = verlaufZeile(page, '01.01.2025')
  await expect(zeile).toContainText('Staffelstufe 1')
  await expect(zeile).toContainText('Kaltmiete 650,00 → 680,00 €')
  await expect(zeile).toContainText('Garten entfällt')
  await expect(zeile).toContainText('Stellplatz neu 50,00 €')
  await expect(zeile).toContainText('850,00 €')
  await expect(zeile).toContainText('wirksam')
  await expect(page.getByText('Noch keine Mietanpassungen erfasst')).toHaveCount(0)

  // AC-27: the tab "Miete" shows the rent valid today below the rent from the start.
  await register(page, 'Miete').click()
  const aktuell = page.getByRole('group', { name: 'Aktuelle Miete (ab 01.01.2025)' })
  await expect(aktuell).toContainText('Kaltmiete')
  await expect(aktuell).toContainText('680,00 €')
  await expect(aktuell).toContainText('Stellplatz')
  await expect(aktuell).not.toContainText('Garten')
  await expect(aktuell).toContainText('850,00 €')

  // AC-28: the lease list shows the rent valid today, not the starting rent.
  await page.goto('/mietvertraege')
  await bereit(page)
  const listenZeile = page.getByRole('table', { name: 'Mietverträge' }).getByRole('row').filter({ hasText: v.wohnung })
  await expect(listenZeile).toContainText('680,00 €')
  await expect(listenZeile).toContainText('850,00 €')

  // AC-11: double-click opens the same dialog with its values; "OK" stores the change.
  await anpassungenOeffnen(page, v.vertragId)
  await verlaufZeile(page, '01.01.2025').dblclick()
  const bearbeiten = page.getByRole('dialog', { name: 'Mietanpassung bearbeiten' })
  await expect(bearbeiten.getByRole('textbox', { name: 'Grund', exact: true })).toHaveValue('Staffelstufe 1')
  await expect(bearbeiten.getByRole('textbox', { name: 'Kaltmiete neu' })).toHaveValue('680,00')
  await bearbeiten.getByRole('textbox', { name: 'Kaltmiete neu' }).fill('690,00')
  await anpassungSpeichern(page, bearbeiten)
  await expect(verlaufZeile(page, '01.01.2025')).toContainText('Kaltmiete 650,00 → 690,00 €')
  await expect(verlaufZeile(page, '01.01.2025')).toContainText('860,00 €')

  // AC-23: delete only after the question; "Abbrechen" keeps it, "Löschen" removes it.
  await verlaufZeile(page, '01.01.2025').click()
  await page.getByRole('tabpanel', { name: 'Anpassungen' }).getByRole('button', { name: 'Löschen', exact: true }).click()
  const frage = page.getByRole('alertdialog', { name: 'Mietanpassung löschen' })
  await expect(frage).toContainText(
    'Mietanpassung ab 01.01.2025 endgültig löschen? Ab diesem Datum gilt dann wieder die vorherige Miete.'
  )
  await frage.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(frage).toBeHidden()
  await expect(verlaufZeile(page, '01.01.2025')).toHaveCount(1)

  await page.getByRole('tabpanel', { name: 'Anpassungen' }).getByRole('button', { name: 'Löschen', exact: true }).click()
  await frage.getByRole('button', { name: 'Löschen' }).click()
  await expect(statustext(page)).toHaveText('Mietanpassung gelöscht.')
  await expect(verlaufZeile(page, '01.01.2025')).toHaveCount(0)
  await expect(page.getByText('Noch keine Mietanpassungen erfasst')).toBeVisible()
  await expect(mietverlauf(page)).toContainText('790,00 €')

  // The previous rent applies again in the list.
  await page.goto('/mietvertraege')
  await bereit(page)
  const wieder = page.getByRole('table', { name: 'Mietverträge' }).getByRole('row').filter({ hasText: v.wohnung })
  await expect(wieder).toContainText('650,00 €')
  await expect(wieder).toContainText('790,00 €')
})
