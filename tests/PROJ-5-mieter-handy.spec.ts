import { expect, test } from '@playwright/test'
import { HANDY } from './rahmen.hilfen'
import { bereit, mieterAnlegen, mieterAufraeumen, testNachname } from './mieter.hilfen'

// Critical journey 3 (PROJ-5): on the phone the list is a card list - the number calls, the
// e-mail address writes, the rest of the card opens the tenant.

test.use({ viewport: HANDY })

const angelegt: string[] = []
test.afterEach(async ({ page }) => mieterAufraeumen(page, angelegt.splice(0)))

test('Mieterliste am Handy: Karten statt Tabelle, Anruf- und Mail-Link, Tippen öffnet das Detail (AC-4, AC-5)', async ({
  page,
}) => {
  const nachname = testNachname('handy')
  const id = await mieterAnlegen(page, {
    Vorname: 'Lena',
    Nachname: nachname,
    Telefon: '+49 (0)89 123456',
    'E-Mail': 'lena@example.de',
  })
  angelegt.push(id)

  await page.goto('/mieter')
  await bereit(page)
  await expect(page.getByRole('table', { name: 'Mieter' })).toBeHidden()
  const karte = page.getByRole('list', { name: 'Mieter' }).getByRole('listitem').filter({ hasText: nachname })
  await expect(karte).toHaveCount(1)

  // AC-4: the number dials without the "(0)" after the country code (BUG-1), the address mails.
  await expect(karte.getByRole('link', { name: /Anrufen: \+49 \(0\)89 123456/ })).toHaveAttribute('href', 'tel:+4989123456')
  await expect(karte.getByRole('link', { name: /E-Mail schreiben: lena@example\.de/ })).toHaveAttribute(
    'href',
    'mailto:lena@example.de',
  )

  // AC-5: tapping the rest of the card opens the detail.
  await karte.getByRole('button', { name: `${nachname}, Lena` }).click()
  await expect(page).toHaveURL(new RegExp(`/mieter/${id}$`))
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(`${nachname}, Lena`)
})
