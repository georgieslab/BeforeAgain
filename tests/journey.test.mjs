import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, access } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { passSeam, tuneEcho } from './playthrough.mjs'
import { copy } from '../src/copy.ts'
import { daysBetween } from '../shared/story.ts'

let browser, server, url
before(async () => {
  await access('dist/index.html')
  server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: '0', ANTHROPIC_API_KEY: '' }, stdio: ['ignore', 'pipe', 'inherit']
  })
  const [data] = await once(server.stdout, 'data')
  url = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
  browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' })
})
after(async () => { await browser?.close(); server?.kill() })

for (const lang of ['en', 'de']) {
  test('full six-scene journey in ' + lang, async () => {
    const t = copy[lang], mobile = lang === 'de'
    const ctx = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      timezoneId: mobile ? 'Pacific/Kiritimati' : 'America/Los_Angeles',
      hasTouch: mobile, isMobile: mobile, reducedMotion: mobile ? 'reduce' : 'no-preference'
    })
    try {
      const page = await ctx.newPage()
      const errors = [], requests = []
      page.on('pageerror', e => errors.push(e.message))
      page.on('request', req => { if (req.url().endsWith('/api/narrative')) requests.push(req.postDataJSON()) })
      await page.goto(url)
      assert.equal(await page.title(), 'BEFORE AGAIN')
      assert.equal(await page.locator('.wordmark').innerText(), 'BEFORE AGAIN')
      assert.equal(await page.locator('.motif-palette').count(), 0)
      await page.getByRole('button', { name: t[lang], exact: true }).click()
      assert.equal(await page.locator('html').getAttribute('lang'), lang)
      await page.getByRole('button', { name: t.play, exact: true }).click()
      await page.getByRole('textbox', { name: t.day, exact: true }).waitFor()
      async function shot(name) {
        if (!process.env.QA_SCREENSHOTS) return
        await mkdir(process.env.QA_SCREENSHOTS, { recursive: true })
        await page.screenshot({ path: process.env.QA_SCREENSHOTS + '/' + lang + '-' + name + '.png', fullPage: true, animations: 'disabled' })
      }
      await shot('birth')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), true)
      const field = page.locator('canvas.membrane-surface')
      const first = await field.evaluate(el => el.toDataURL())
      if (mobile) {
        await page.waitForTimeout(150)
        assert.equal(await field.evaluate(el => el.toDataURL()), first)
      } else {
        await page.waitForFunction(pixels => document.querySelector('canvas.membrane-surface').toDataURL() !== pixels, first)
      }
      await page.getByRole('button', { name: t.begin }).click()
      await page.getByRole('alert').waitFor()
      for (const [label, value] of [[t.day,'29'],[t.month,'02'],[t.year,'2000']]) await page.getByRole('textbox', { name: label, exact: true }).fill(value)
      if (mobile) assert.notEqual(await field.evaluate(el => el.toDataURL()), first)
      await page.getByRole('button', { name: t.begin }).click()
      const localDate = await page.evaluate(() => {
        const d = new Date()
        return [d.getFullYear(), String(d.getMonth() + 1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
      })
      const days = daysBetween('2000-02-29', localDate)
      await page.waitForFunction(value => document.querySelector('.counter [aria-hidden]')?.textContent === value, new Intl.NumberFormat(lang).format(days))
      const tensionDial = page.getByRole('switch', { name: t.holdTheLineAria })
      assert.equal(await tensionDial.getAttribute('aria-checked'), 'false')
      if (!mobile) {
        await tensionDial.focus()
        await page.keyboard.press('Space')
        assert.equal(await tensionDial.getAttribute('aria-checked'), 'true')
        await page.keyboard.press('Space')
        assert.equal(await tensionDial.getAttribute('aria-checked'), 'false')
        await page.keyboard.press('Space')
      } else {
        await tensionDial.tap()
      }
      const dialEnabled = (await tensionDial.getAttribute('aria-checked')) === 'true'
      await page.getByRole('button', { name: t.onward }).click()
      const lockedDial = page.getByRole('switch', { name: t.holdTheLineAria })
      assert.equal(await lockedDial.isDisabled(), true)
      assert.equal(await lockedDial.getAttribute('aria-disabled'), 'true')
      await passSeam(page)
      const choice = page.locator('.oracle-choice').first()
      const trace = await choice.locator('span').last().innerText()
      await choice.click()
      await page.getByRole('button', { name: t.watchRewind }).click()
      await page.locator('[data-phase="rewind"] .memory-lines').waitFor()
      await page.waitForFunction(() => document.querySelector('.counter [aria-hidden]')?.textContent === '0')
      await page.getByRole('heading', { name: t.question }).waitFor()
      const word = page.getByRole('textbox', { name: t.word })
      await word.fill('two words')
      await page.getByRole('button', { name: t.send }).click()
      await page.getByRole('alert').waitFor()
      assert.equal(requests.length, 0)
      await word.fill(mobile ? 'Fährte' : 'Stillness')
      await page.getByRole('button', { name: t.send }).click()
      await page.locator('[data-phase="waiting"]').waitFor()
      await tuneEcho(page)
      const fragment = page.getByRole('button', { name: t.fragment })
      await fragment.waitFor()
      assert.equal(requests.length, 1)
      assert.deepEqual(requests[0], { language: lang, birthdate: '2000-02-29', daysLived: days, localDate, word: mobile ? 'Fährte' : 'Stillness', trace, coherency: dialEnabled ? 'clear' : 'plain' })
      await shot('shore')
      if (mobile) await fragment.tap(); else { await fragment.focus(); await page.keyboard.press('Enter') }
      await page.getByText(t.demo, { exact: true }).waitFor()
      assert.ok((await page.locator('.seed p').innerText()).length > 0)
      assert.equal(await page.locator('.attunement-sigil .attunement-axis-tick').count(), 6)
      assert.equal(await page.locator('.attunement-sigil').getAttribute('aria-hidden'), 'true')
      await page.getByRole('button', { name: t.wakeHere }).click()
      await page.getByText(t.wakeHereConfirm, { exact: true }).waitFor()
      assert.equal(await page.locator('[data-phase="rebirth"]').count(), 1)
      const stored = await page.evaluate(() => ({ ...localStorage }))
      assert.match(stored['before-again.seed'], /^[0-9a-f]{12}$/)
      const unlocked = JSON.parse(stored['before-again.motifs'])
      assert.equal(unlocked.length, 1)
      assert.ok(['thread', 'shell', 'ember', 'leaf'].includes(unlocked[0]))
      await page.reload()
      assert.equal(await page.locator('html').getAttribute('lang'), lang)
      await page.getByText(t.wokeHere, { exact: true }).waitFor()
      const wakeField = page.locator('.membrane-field')
      const wakeHue = await wakeField.evaluate(el => el.style.getPropertyValue('--wake-hue'))
      assert.match(wakeHue, /^-?\d+deg$/)
      assert.equal(await wakeField.getAttribute('data-wake'), wakeHue === '0deg' ? null : 'true')
      const palette = page.getByRole('radiogroup', { name: t.motifPalette })
      await palette.waitFor()
      assert.equal(await palette.locator('[role="radio"]').count(), 4)
      assert.equal(await palette.locator('[role="radio"]:not(:disabled)').count(), 1)
      await palette.locator('[role="radio"]:not(:disabled)').focus()
      await page.keyboard.press('Space')
      await page.getByRole('button', { name: t.play, exact: true }).click()
      assert.equal(await wakeField.getAttribute('data-wake'), null)
      await page.locator('.membrane-field[data-started="true"][data-motif="true"]').waitFor()
      assert.equal(await wakeField.getAttribute('data-motif'), 'true')
      assert.match(await wakeField.evaluate(el => el.style.getPropertyValue('--motif-hue')), /^-?\d+deg$/)
      assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), {
        'before-again.language': lang,
        'before-again.fragments': '1',
        'before-again.seed': stored['before-again.seed'],
        'before-again.motifs': stored['before-again.motifs']
      })
      assert.deepEqual(errors, [])
    } finally { await ctx.close() }
  })
}

test('returning players keep language and gathered fragments across the rename', async () => {
  const ctx = await browser.newContext()
  try {
    const page = await ctx.newPage()
    await page.goto(url)
    await page.evaluate(() => {
      localStorage.clear()
      localStorage.setItem('between-lives.language', 'de')
      localStorage.setItem('between-lives.fragments', '3')
    })
    await page.reload()
    await page.locator('html[lang=de]').waitFor()
    assert.equal(await page.locator('.gathered').innerText(), '3')
    assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), { 'before-again.language': 'de', 'before-again.fragments': '3' })
  } finally { await ctx.close() }
})

test('HTTP validation, burst limit, and private-file isolation', async () => {
  const day = new Date().toISOString().slice(0, 10)
  const input = { language: 'en', word: 'reed', birthdate: day, localDate: day, daysLived: 0 }
  const post = body => fetch(url + '/api/narrative', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  assert.equal((await post({ ...input, word: 'too many' })).status, 400)
  let last
  for (let i = 0; i < 7; i++) last = await post(input)
  assert.equal(last.status, 429)
  assert.ok(Number(last.headers.get('retry-after')) > 0)
  for (const path of ['/.env', '/server/narrative.mjs']) assert.equal((await fetch(url + path)).status, 404)
})
