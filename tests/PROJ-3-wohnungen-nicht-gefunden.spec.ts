import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Critical journey 5 (PROJ-3): an apartment that is not the user's own (missing, someone
// else's or a malformed address) reveals nothing - RLS simply does not return it.

test('Unbekannte oder fremde Wohnung: „Diese Seite gibt es nicht.“, Titel ohne Datensatzdaten (AC-32, AC-35)', async ({
  page,
}) => {
  for (const pfad of [`/wohnungen/${randomUUID()}`, '/wohnungen/gibt-es-nicht']) {
    await page.goto(pfad)
    await expect(page.getByText('Diese Seite gibt es nicht.')).toBeVisible()
    await expect(page).toHaveTitle('WohnWerk – Seite nicht gefunden')
    await expect(page.getByRole('button', { name: 'Speichern', exact: true })).toHaveCount(0)
  }
})
