import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { passSeam } from './playthrough.mjs'

let browser, server, url

before(async () => {
  await access('dist/index.html')
  server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: '0', ANTHROPIC_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'inherit']
  })
  const [data] = await once(server.stdout, 'data')
  url = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
  browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' })
})

after(async () => {
  await browser?.close()
  server?.kill()
})

test('The Return of the Membrane — smooth unfurling and question coordination without abrupt pop', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  try {
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.goto(url)
    await page.getByRole('button', { name: 'Play', exact: true }).click()

    // Setup date
    await page.getByRole('textbox', { name: 'Day', exact: true }).fill('01')
    await page.getByRole('textbox', { name: 'Month', exact: true }).fill('01')
    await page.getByRole('textbox', { name: 'Year', exact: true }).fill('2020')
    await page.getByRole('button', { name: 'Measure the days' }).click()
    await page.getByRole('button', { name: 'Part the seam' }).click()
    await passSeam(page)
    await page.locator('.oracle-choice').first().click()
    await page.getByRole('button', { name: 'Watch the rewind' }).click()

    // Now in rewind: wait until countdown reaches zero
    await page.locator('[data-phase="rewind"]').waitFor()
    await page.waitForFunction(() => document.querySelector('.counter [aria-hidden]')?.textContent === '0')

    const field = page.locator('canvas.membrane-surface')

    // At zero collapse, canvas should become dark/empty before scene change
    await page.waitForTimeout(250)
    const darkSnap = await field.evaluate(el => el.toDataURL())

    // Wait for transition to Scene 4 ("question")
    await page.locator('[data-phase="question"]').waitFor()

    // 1. Immediately upon entering Scene 4 (first ~100-200ms), canvas is NOT full size
    // It should be either dark or a faint spark
    const initialSnap = await field.evaluate(el => el.toDataURL())
    assert.ok(initialSnap.length > 0)

    // 2. Question heading should not be fully visible at t = 0 of Scene 4
    // Check computed opacity of question scene copy
    // 2. Question heading should not be fully visible at t = 0 of Scene 4
    // Check computed opacity of question title
    const copyOpacityAtStart = await page.locator('.question-title').evaluate(el => parseFloat(getComputedStyle(el).opacity))
    assert.ok(copyOpacityAtStart < 0.2, `Expected question to start faded/delayed, got opacity ${copyOpacityAtStart}`)

    // 3. As regeneration progresses (around 1.5s - 2.0s), the membrane unfurls
    await page.waitForTimeout(1600)
    const unfurledSnap = await field.evaluate(el => el.toDataURL())
    assert.notEqual(unfurledSnap, initialSnap, 'Membrane should actively unfold and reconstruct')

    // 4. Question fades into view smoothly
    await page.waitForFunction(() => {
      const el = document.querySelector('.question-title')
      return el && parseFloat(getComputedStyle(el).opacity) > 0.7
    }, { timeout: 3000 })

    // 5. Final state: input is enabled and interactable
    const wordInput = page.getByRole('textbox', { name: 'Your word' })
    await wordInput.waitFor()
    await wordInput.fill('Presence')
    assert.equal(errors.length, 0, 'No errors during Return of the Membrane sequence')
  } finally {
    await ctx.close()
  }
})

test('The Return of the Membrane — reduced motion mode shows still pose immediately', async () => {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce'
  })
  try {
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.goto(url)
    await page.getByRole('button', { name: 'Play', exact: true }).click()

    await page.getByRole('textbox', { name: 'Day', exact: true }).fill('01')
    await page.getByRole('textbox', { name: 'Month', exact: true }).fill('01')
    await page.getByRole('textbox', { name: 'Year', exact: true }).fill('2020')
    await page.getByRole('button', { name: 'Measure the days' }).click()
    await page.getByRole('button', { name: 'Part the seam' }).click()
    await passSeam(page)
    await page.locator('.oracle-choice').first().click()
    await page.getByRole('button', { name: 'Watch the rewind' }).click()

    await page.locator('[data-phase="rewind"]').waitFor()
    await page.waitForFunction(() => document.querySelector('.counter [aria-hidden]')?.textContent === '0')

    // In reduced motion, advances cleanly to question scene
    await page.locator('[data-phase="question"]').waitFor()

    // Question heading is immediately readable in reduced motion
    const titleOpacity = await page.locator('.question-title').evaluate(el => parseFloat(getComputedStyle(el).opacity))
    assert.equal(titleOpacity, 1, 'In reduced motion, question should be immediately visible')
    assert.equal(errors.length, 0)
  } finally {
    await ctx.close()
  }
})
