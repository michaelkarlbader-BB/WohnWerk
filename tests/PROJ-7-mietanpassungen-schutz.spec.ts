import { expect, test } from '@playwright/test'
import { bereit } from './wohnungen.hilfen'
import {
  anpassungSpeichern,
  anpassungenOeffnen,
  neueAnpassung,
  register,
  speichernKnopf,
  testvertragAufraeumen,
  verlaufZeile,
  vertragAnlegen,
  type Testvertrag,
} from './mietanpassungen.hilfen'

// Critical journey 3 (PROJ-7): no adjustment ever falls out of the rental period or loses the
// rent item it changes. A date outside the period and a second adjustment on the same day are
// refused in the dialog; changing the lease so that an adjustment would fall out, or removing
// an item an adjustment changes, refuses to save the lease - and nothing is changed.

test.setTimeout(120_000) // one journey through several saves on the dev server

let t: Partial<Testvertrag> = {}
test.afterEach(async ({ page }) => {
  await testvertragAufraeumen(page, t)
  t = {}
})

test('Schutz vor Datenverlust: Datum außerhalb und doppeltes Datum abgelehnt, Vertrag lässt keine Anpassung herausfallen (AC-19, AC-20, AC-25, AC-26)', async ({
  page,
}) => {
  const v = await vertragAnlegen(
    page,
    'schutz',
    {
      mietbeginn: '2024-01-01',
      mietende: '2026-12-31',
      kaltmiete: '650,00',
      zuschlag: { bezeichnung: 'Garten', betrag: '20,00' },
    },
    t
  )
  await anpassungenOeffnen(page, v.vertragId)

  // AC-19: Gültig ab on the start of the rental is refused at the field; the dialog stays open.
  const dialog = await neueAnpassung(page, '2024-01-01', 'Gartenpauschale angepasst')
  await dialog.getByRole('textbox', { name: 'Garten neu' }).fill('25,00')
  await dialog.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(
    dialog.getByText(
      'Gültig ab muss nach dem Vermietungsbeginn (01.01.2024) und spätestens am Vermietungsende (31.12.2026) liegen.'
    )
  ).toBeVisible()
  await expect(dialog).toBeVisible()

  // A date inside the period saves.
  await dialog.getByLabel('Gültig ab').fill('2025-03-01')
  await anpassungSpeichern(page, dialog)
  await expect(verlaufZeile(page, '01.03.2025')).toContainText('Garten 20,00 → 25,00 €')

  // AC-20: a second adjustment on the same day is refused.
  const doppelt = await neueAnpassung(page, '2025-03-01', 'Zweite am selben Tag')
  await doppelt.getByRole('textbox', { name: 'Kaltmiete neu' }).fill('700,00')
  await doppelt.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(doppelt.getByText('Für dieses Datum gibt es schon eine Anpassung – bitte diese bearbeiten.')).toBeVisible()
  await doppelt.getByRole('button', { name: 'Abbrechen', exact: true }).click()
  await expect(doppelt).toBeHidden()
  await expect(page.getByRole('table', { name: 'Mietverlauf' }).getByRole('row')).toHaveCount(3) // header, 1 adjustment, start

  // AC-25: ending the rental before the adjustment refuses to save the lease.
  await register(page, 'Allgemein').click()
  await page.getByLabel('Mietende').fill('2025-02-28')
  await speichernKnopf(page).click()
  const ausserhalb = page.getByRole('alertdialog', { name: 'Mietanpassungen außerhalb' })
  await expect(ausserhalb).toContainText(
    'Es gibt Mietanpassungen außerhalb des Vermietungszeitraums (ab 01.03.2025). Bitte diese zuerst ändern oder löschen.'
  )
  await ausserhalb.getByRole('button', { name: 'OK' }).click()
  await page.getByRole('button', { name: 'Abbrechen', exact: true }).click()

  // AC-26: removing the surcharge an adjustment changes refuses to save the lease.
  await register(page, 'Miete').click()
  await page.getByRole('button', { name: 'Zuschlag 1 entfernen' }).click()
  await speichernKnopf(page).click()
  await expect(
    page.getByText('Wird in Mietanpassungen verwendet (ab 01.03.2025). Bitte diese zuerst ändern oder löschen.')
  ).toBeVisible()
  await page.getByRole('button', { name: 'Abbrechen', exact: true }).click()

  // Nothing was changed: the stored lease still ends on 31.12.2026 and keeps its garden.
  await page.goto(`/mietvertraege/${v.vertragId}`)
  await bereit(page)
  await expect(page.getByLabel('Mietende')).toHaveValue('2026-12-31')
  await register(page, 'Miete').click()
  await expect(page.getByRole('textbox', { name: 'Zuschlag 1 – Bezeichnung' })).toHaveValue('Garten')
  await register(page, 'Anpassungen').click()
  await expect(verlaufZeile(page, '01.03.2025')).toContainText('Garten 20,00 → 25,00 €')
})
