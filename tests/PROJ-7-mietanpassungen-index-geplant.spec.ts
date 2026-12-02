import { expect, test } from '@playwright/test'
import { bereit } from './wohnungen.hilfen'
import {
  anpassungSpeichern,
  anpassungenOeffnen,
  neueAnpassung,
  register,
  testvertragAufraeumen,
  verlaufZeile,
  vertragAnlegen,
  type Testvertrag,
} from './mietanpassungen.hilfen'

// Critical journey 2 (PROJ-7): an index rent is raised with the calculation aid, the next level
// is entered in advance. The planned level counts only from its date - the history marks it
// "geplant", the tab "Miete" names it as the next adjustment and the list keeps today's rent.

test.setTimeout(120_000) // one journey through two pages and two dialogs on the dev server

let t: Partial<Testvertrag> = {}
test.afterEach(async ({ page }) => {
  await testvertragAufraeumen(page, t)
  t = {}
})

test('Indexmiete und geplante Stufe: Vorschlag aus dem Indexstand, geplant zählt erst ab seinem Datum (AC-4, AC-14, AC-15, AC-17, AC-27, AC-28)', async ({
  page,
}) => {
  const v = await vertragAnlegen(
    page,
    'index',
    { mietbeginn: '2024-01-01', kaltmiete: '650,00', index: { monat: '01.2024', stand: '117,6' } },
    t
  )
  await anpassungenOeffnen(page, v.vertragId)

  // AC-14, AC-15: new index level → proposal "previous × new ÷ base", with the calculation.
  const erste = await neueAnpassung(page, '2025-01-01', 'Indexanpassung 2025')
  const index = erste.getByRole('textbox', { name: 'Neuer Indexstand' })
  await index.fill('123,4')
  await index.blur()
  await expect(erste.getByText('650,00 € × 123,4 ÷ 117,6 = 682,06 €')).toBeVisible()
  await expect(erste.getByRole('textbox', { name: 'Kaltmiete neu' })).toHaveValue('682,06')
  await anpassungSpeichern(page, erste)

  // AC-17: the index level stands in the changes.
  const wirksam = verlaufZeile(page, '01.01.2025')
  await expect(wirksam).toContainText('Kaltmiete 650,00 → 682,06 €')
  await expect(wirksam).toContainText('Index 123,4')
  await expect(wirksam).toContainText('wirksam')

  // AC-15: the base is now the level of the earlier adjustment; the proposal can be overwritten.
  const zweite = await neueAnpassung(page, '2090-01-01', 'Staffel geplant')
  const index2 = zweite.getByRole('textbox', { name: 'Neuer Indexstand' })
  await index2.fill('130,0')
  await index2.blur()
  await expect(zweite.getByText('682,06 € × 130,0 ÷ 123,4 = 718,54 €')).toBeVisible()
  await zweite.getByRole('textbox', { name: 'Kaltmiete neu' }).fill('700,00')
  await anpassungSpeichern(page, zweite)

  // AC-4: a future date is "geplant" and italic; today's row stands out, newest first.
  const geplant = verlaufZeile(page, '01.01.2090')
  await expect(geplant).toContainText('Kaltmiete 682,06 → 700,00 €')
  await expect(geplant).toContainText('geplant')
  await expect(geplant).toHaveClass(/italic/)
  await expect(verlaufZeile(page, '01.01.2025')).toHaveClass(/font-bold/)
  await expect(verlaufZeile(page, '01.01.2025')).not.toHaveClass(/italic/)
  const zeilen = page.getByRole('table', { name: 'Mietverlauf' }).getByRole('row')
  await expect(zeilen.nth(1)).toContainText('01.01.2090')
  await expect(zeilen.nth(2)).toContainText('01.01.2025')
  await expect(zeilen.nth(3)).toContainText('Miete bei Vermietungsbeginn')

  // AC-27: the tab "Miete" shows today's rent and the next adjustment.
  await register(page, 'Miete').click()
  await expect(page.getByRole('group', { name: 'Aktuelle Miete (ab 01.01.2025)' })).toContainText('682,06 €')
  await expect(page.getByText('Nächste Anpassung ab 01.01.2090: Gesamtmiete 700,00 €')).toBeVisible()

  // AC-28: the list shows the rent valid today - the planned level does not count yet.
  await page.goto('/mietvertraege')
  await bereit(page)
  const listenZeile = page.getByRole('table', { name: 'Mietverträge' }).getByRole('row').filter({ hasText: v.wohnung })
  await expect(listenZeile).toContainText('682,06 €')
  await expect(listenZeile).not.toContainText('700,00 €')
})
