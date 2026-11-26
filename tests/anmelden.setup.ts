import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { loadEnvConfig } from '@next/env'
import { chromium, expect, test as setup, type BrowserContext, type Browser } from '@playwright/test'
import { SITZUNG } from '../playwright.config'

// Stores a signed-in session of the test account (DEV project) for all browser tests.
// Never use a live account here.
//
// Three ways, in this order:
//
// 1. A stored session that the server still accepts is reused.
// 2. Automatic sign-in with the QA account (QA_TEST_EMAIL / QA_TEST_PASSWORT from .env.local) -
//    ONLY when the app uses Cloudflare's Turnstile *test* site key (1x000…), i.e. the Dev
//    project. That key lets automated browsers through by design; Production keeps its real
//    keys and is never touched here (decided by the user 2026-11-26, PROJ-3 /e2e-tests).
//    Credentials are read at run time and never printed.
// 3. Fallback with a real CAPTCHA: a person signs in in an ordinary browser and this setup
//    only takes the session over:
//      a. Start Chrome with its own profile and a debugging port, e.g.
//         chrome.exe --remote-debugging-port=9222 --user-data-dir=<empty folder> http://localhost:3000/anmelden
//      b. Sign in there with the test account (up to five minutes).
//      c. E2E_CDP=http://localhost:9222 npx playwright test --project=anmelden
//
// The stored session stays usable while the tests run within 30 minutes (inactivity limit)
// and until the sign-out test has run.

const FUENF_MINUTEN = 5 * 60_000
const BASIS = 'http://localhost:3000'
// Cloudflare's documented always-pass test site key (visible widget).
const TURNSTILE_TESTSCHLUESSEL = '1x00000000000000000000AA'

/** QA account for the automatic sign-in, or null when it is not allowed or not configured. */
function qaZugang(): { email: string; passwort: string } | null {
  const { combinedEnv: env } = loadEnvConfig(process.cwd(), true, { info: () => {}, error: () => {} })
  if (env.NEXT_PUBLIC_TURNSTILE_SITE_KEY !== TURNSTILE_TESTSCHLUESSEL) return null
  if (!env.QA_TEST_EMAIL || !env.QA_TEST_PASSWORT) return null
  return { email: env.QA_TEST_EMAIL, passwort: env.QA_TEST_PASSWORT }
}

/** Signs the QA account in through the real form (CAPTCHA test key, no 2FA) and stores the session. */
async function automatischAnmelden(browser: Browser, zugang: { email: string; passwort: string }) {
  const kontext = await browser.newContext({ baseURL: BASIS })
  try {
    const seite = await kontext.newPage()
    await seite.goto('/anmelden?weiter=%2Fwohnungen')
    await seite.getByLabel('E-Mail').fill(zugang.email)
    await seite.getByLabel('Passwort').fill(zugang.passwort)
    const anmelden = seite.getByRole('button', { name: 'Anmelden', exact: true })
    await expect(anmelden, 'Die Sicherheitsprüfung (Turnstile-Testschlüssel) wurde nicht bereit.').toBeEnabled({
      timeout: 30_000,
    })
    await anmelden.click()
    await expect(seite, 'Anmeldung mit dem QA-Konto fehlgeschlagen (Zugangsdaten in .env.local prüfen).').toHaveURL(
      /\/wohnungen$/,
      { timeout: 30_000 }
    )
    mkdirSync(dirname(SITZUNG), { recursive: true })
    await kontext.storageState({ path: SITZUNG })
  } finally {
    await kontext.close()
  }
}

/** True while the server still accepts the stored session; refreshes its activity cookie. */
async function gespeicherteSitzungGueltig(neuerKontext: () => Promise<BrowserContext>): Promise<boolean> {
  if (!existsSync(SITZUNG)) return false
  const kontext = await neuerKontext()
  try {
    const probe = await kontext.newPage()
    await probe.goto('/wohnungen')
    const gueltig = new URL(probe.url()).pathname === '/wohnungen'
    if (gueltig) await kontext.storageState({ path: SITZUNG })
    return gueltig
  } finally {
    await kontext.close()
  }
}

setup('Testkonto anmelden', async ({ browser }) => {
  setup.setTimeout(FUENF_MINUTEN + 60_000)

  if (await gespeicherteSitzungGueltig(() => browser.newContext({ storageState: SITZUNG, baseURL: BASIS }))) {
    return
  }

  const cdp = process.env.E2E_CDP
  const zugang = cdp ? null : qaZugang()
  if (zugang) {
    await automatischAnmelden(browser, zugang)
    expect(
      await gespeicherteSitzungGueltig(() => browser.newContext({ storageState: SITZUNG, baseURL: BASIS }))
    ).toBe(true)
    return
  }

  expect(
    cdp,
    'Keine gültige Sitzung gespeichert und keine automatische Anmeldung möglich (nur mit Turnstile-Testschlüssel und QA-Konto). Im normalen Browser anmelden und E2E_CDP setzen (siehe Kopf dieser Datei).'
  ).toBeTruthy()

  // Take the session over from the person's own browser, once it shows the start page.
  const eigenerBrowser = await chromium.connectOverCDP(cdp!)
  try {
    const kontext = eigenerBrowser.contexts()[0]
    await expect
      .poll(() => kontext.pages().some((seite) => new URL(seite.url()).pathname === '/wohnungen'), {
        timeout: FUENF_MINUTEN,
        message: 'Warte auf die Anmeldung im Browserfenster …',
      })
      .toBe(true)

    mkdirSync(dirname(SITZUNG), { recursive: true })
    const zustand = await kontext.storageState()
    // Only this app's cookies and storage belong into the file.
    zustand.cookies = zustand.cookies.filter((cookie) => cookie.domain === 'localhost')
    zustand.origins = zustand.origins.filter((herkunft) => herkunft.origin === BASIS)
    const { writeFileSync } = await import('node:fs')
    writeFileSync(SITZUNG, JSON.stringify(zustand, null, 2))
  } finally {
    await eigenerBrowser.close() // disconnects only; the person's browser stays open
  }

  // The stored session must work in a browser of the tests.
  expect(
    await gespeicherteSitzungGueltig(() => browser.newContext({ storageState: SITZUNG, baseURL: BASIS }))
  ).toBe(true)
})
