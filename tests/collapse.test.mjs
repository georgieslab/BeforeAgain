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

async function reachRewind(page, daysAgo = 13_000) {
  const time = new Date('2026-11-28T12:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  await page.goto(url)
  await page.clock.runFor(7500)
  await page.getByRole('button', { name: 'Play', exact: true }).evaluate(button => button.click())
  await page.clock.runFor(650)
  const birthday = new Date(time.getTime() - daysAgo * 86400_000)
  await page.getByRole('textbox', { name: 'Day', exact: true }).fill(String(birthday.getUTCDate()).padStart(2, '0'))
  await page.getByRole('textbox', { name: 'Month', exact: true }).fill(String(birthday.getUTCMonth() + 1).padStart(2, '0'))
  await page.getByRole('textbox', { name: 'Year', exact: true }).fill(String(birthday.getUTCFullYear()))
  await page.getByRole('button', { name: 'Measure the days' }).evaluate(button => button.click())
  await page.getByRole('button', { name: 'Part the seam' }).evaluate(button => button.click())
  await page.locator('.seam-pad').focus()
  await page.keyboard.down('Space')
  await page.clock.runFor(3700)
  await page.keyboard.up('Space')
  await page.locator('.oracle-choice').first().evaluate(button => button.click())
  await page.clock.runFor(350)
  await page.locator('[data-phase="rewind"]').waitFor({ state: 'attached' })
}

function watchButton(page) {
  return page.getByRole('button', { name: 'Watch the rewind' })
}

function rewindValues(page) {
  return page.locator('.counter-number').evaluate(counter => {
    function current() { return Number(counter.textContent.replace(/\D/g, '')) }
    const values = [current()]
    new MutationObserver(() => values.push(current())).observe(counter, { childList: true, characterData: true, subtree: true })
    window.rewindValues = values
  })
}

test('the Rewind waits for the player, then watch mode reaches the final ten and zero', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC' })
  try {
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await reachRewind(page)
    await page.clock.runFor(9000)
    assert.equal(await page.locator('.counter-number').innerText(), '13,000')
    assert.equal(await page.locator('.singularity-pad').count(), 0)
    assert.match(await page.locator('.anchors-hud').getAttribute('aria-label'), /3 \/ 3/)
    assert.equal(await page.locator('.membrane-surface').evaluate(canvas => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      return pixels.some((value, index) => index % 4 === 3 && value > 0)
    }), true)

    await rewindValues(page)
    await watchButton(page).evaluate(button => button.click())
    await page.clock.runFor(7650)
    const seen = new Set(await page.evaluate(() => window.rewindValues))
    for (let value = 0; value <= 10; value++) assert.ok(seen.has(value), `Countdown displayed ${value}`)
    await page.clock.runFor(600)
    await page.getByRole('heading', { name: 'Who have you been?' }).waitFor({ state: 'attached' })
    assert.deepEqual(errors, [])
  } finally {
    await ctx.close()
  }
})

test('dates within the final ten days never count upward or exceed their starting value', async () => {
  for (const days of [0, 1, 9, 10]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC' })
    try {
      const page = await ctx.newPage()
      await reachRewind(page, days)
      await rewindValues(page)
      await watchButton(page).evaluate(button => button.click())
      await page.clock.runFor(7650)
      const values = await page.evaluate(() => window.rewindValues)
      assert.equal(values[0], days)
      assert.equal(values.at(-1), 0)
      for (let i = 1; i < values.length; i++) {
        assert.ok(values[i] <= values[i - 1], `${days}-day rewind increased from ${values[i - 1]} to ${values[i]}`)
      }
    } finally {
      await ctx.close()
    }
  }
})

test('the Last Anchor Bargain holds Rewind until the player chooses to retry', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC' })
  try {
    const page = await ctx.newPage()
    await reachRewind(page)
    for (let attempt = 0; attempt < 3; attempt++) {
      const label = attempt === 0 ? 'Start the rewind' : 'Retry the rewind'
      await page.getByRole('button', { name: label }).evaluate(button => button.click())
      await page.clock.runFor(7550)
      assert.match(await page.locator('.anchors-hud').getAttribute('aria-label'), new RegExp(`${2 - attempt} / 3`))
    }

    const bargain = page.getByRole('dialog', { name: 'The last bargain.' })
    await bargain.locator('textarea').fill('I remember the warmth in the doorway')
    await page.clock.runFor(9000)
    assert.equal(await bargain.count(), 1)
    assert.equal(await page.getByRole('alertdialog').count(), 0)
    assert.equal(await page.locator('.singularity-pad').count(), 0)
    assert.match(await page.locator('.anchors-hud').getAttribute('aria-label'), /0 \/ 3/)
    await bargain.getByRole('button', { name: 'Offer your answer' }).evaluate(button => button.click())
    const returnButton = bargain.getByRole('button', { name: 'Return to the threshold' })
    await returnButton.evaluate(button => button.click())
    await page.clock.runFor(9000)
    assert.equal(await page.getByRole('button', { name: 'Retry the rewind' }).count(), 1)
    assert.equal(await page.locator('.singularity-pad').count(), 0)
    assert.match(await page.locator('.anchors-hud').getAttribute('aria-label'), /1 \/ 3/)
  } finally {
    await ctx.close()
  }
})

test('reduced-motion watch shows its memory beats, holds zero, and continues', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', reducedMotion: 'reduce' })
  try {
    const page = await ctx.newPage()
    await reachRewind(page, 9)
    assert.equal(await page.getByRole('button', { name: 'Start the rewind' }).count(), 0)
    await watchButton(page).evaluate(button => button.click())
    const memoryLines = page.locator('.memory-lines')
    const firstMemory = await memoryLines.innerText()
    await page.clock.runFor(1200)
    assert.notEqual(await memoryLines.innerText(), firstMemory)
    await page.clock.runFor(1900)
    assert.equal(await page.locator('.counter-number').innerText(), '0')
    await page.clock.runFor(450)
    await page.getByRole('heading', { name: 'Who have you been?' }).waitFor({ state: 'attached' })
    assert.match(await page.locator('.anchors-hud').getAttribute('aria-label'), /3 \/ 3/)
  } finally {
    await ctx.close()
  }
})

