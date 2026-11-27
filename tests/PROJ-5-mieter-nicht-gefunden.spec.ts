import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Critical journey 4 (PROJ-5): a tenant that is not the user's own (missing, someone else's or
// a malformed address) reveals nothing - Row Level Security simply does not return it.

test('Unbekannter oder fremder Mieter: „Diese Seite gibt es nicht.“, Titel ohne Daten, kein Formular (AC-20)', async ({
  page,
}) => {
  for (const pfad of [`/mieter/${randomUUID()}`, '/mieter/gibt-es-nicht']) {
    await page.goto(pfad)
    await expect(page.getByText('Diese Seite gibt es nicht.')).toBeVisible()
    await expect(page).toHaveTitle('WohnWerk – Seite nicht gefunden')
    await expect(page.getByRole('button', { name: 'Speichern', exact: true })).toHaveCount(0)
    await expect(page.getByRole('textbox')).toHaveCount(0)
  }
})
