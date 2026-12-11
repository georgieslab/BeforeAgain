import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access } from 'node:fs/promises'
import { chromium } from 'playwright-core'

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

test('membrane interactive ripples on digit entry, backspace, and rapid typing', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  try {
    const page = await ctx.newPage()
    await page.goto(url)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    const field = page.locator('canvas.membrane-surface')
    await field.waitFor()

    // 1. Single digit entry produces ripple
    const dayInput = page.getByRole('textbox', { name: 'Day', exact: true })
    await dayInput.click()
    const snapBefore = await field.evaluate(el => el.toDataURL())
    await dayInput.type('2', { delay: 50 })
    await page.waitForTimeout(80)
    const snapAfterDigit = await field.evaluate(el => el.toDataURL())
    assert.notEqual(snapAfterDigit, snapBefore, 'Entering a digit should deform the canvas')

    // 2. Deletion/backspace triggers reverse pulse
    await dayInput.press('Backspace')
    await page.waitForTimeout(80)
    const snapAfterDelete = await field.evaluate(el => el.toDataURL())
    assert.notEqual(snapAfterDelete, snapAfterDigit, 'Deleting a digit should trigger a reverse deformation')

    // 3. Rapid typing produces smoothly overlapping ripples without throwing or erroring
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await dayInput.pressSequentially('29', { delay: 30 })
    const monthInput = page.getByRole('textbox', { name: 'Month', exact: true })
    await monthInput.pressSequentially('02', { delay: 30 })
    const yearInput = page.getByRole('textbox', { name: 'Year', exact: true })
    await yearInput.pressSequentially('2000', { delay: 30 })
    await page.waitForTimeout(200)
    assert.equal(errors.length, 0, 'No errors during rapid sequential typing')

    // 4. Ready preview signal & Crossing the membrane into Days Lived
    await page.locator('.birth-form[data-ready="true"] .field-ready-pill').waitFor()
    const snapBeforeCross = await field.evaluate(el => el.toDataURL())
    const beginButton = page.getByRole('button', { name: 'Measure the days' })
    await beginButton.click()
    // Counter and temporal horizon appear cleanly while Membrane blooms
    await page.locator('.counter').waitFor()
    await page.locator('.day-horizon').waitFor()
    await page.waitForTimeout(180)
    const snapDuringCrossing = await field.evaluate(el => el.toDataURL())
    assert.ok(snapDuringCrossing.length > 100, 'Canvas rendered during crossing transition')
    assert.notEqual(snapDuringCrossing, snapBeforeCross, 'Membrane geometry and temporal horizon evolve during crossing into days lived')

    assert.equal(errors.length, 0)
  } finally {
    await ctx.close()
  }
})

test('reduced motion maintains still pose and respects stress updates on input', async () => {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce'
  })
  try {
    const page = await ctx.newPage()
    await page.goto(url)
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    const field = page.locator('canvas.membrane-surface')
    await field.waitFor()

    // In reduced motion, canvas should remain unchanged after idle time
    const initial = await field.evaluate(el => el.toDataURL())
    await page.waitForTimeout(150)
    const stillCheck = await field.evaluate(el => el.toDataURL())
    assert.equal(stillCheck, initial, 'Reduced motion should not continuously re-render')

    // Inputting a digit updates still pose via stress
    const dayInput = page.getByRole('textbox', { name: 'Day', exact: true })
    await dayInput.fill('15')
    const stressed = await field.evaluate(el => el.toDataURL())
    assert.notEqual(stressed, initial, 'Input in reduced motion should update static stress pose')
  } finally {
    await ctx.close()
  }
})
