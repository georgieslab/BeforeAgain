import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { passSeam, tuneEcho } from './playthrough.mjs'

test('optional audio follows the displayed collapse, silence, rebirth and mute', async t => {
  const server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: '0', ANTHROPIC_API_KEY: '' }, stdio: ['ignore', 'pipe', 'inherit']
  })
  t.after(() => server.kill())
  const [line] = await once(server.stdout, 'data')
  const url = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
  const browser = await chromium.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
  await page.addInitScript(() => {
    const contexts = []
    window.soundProbe = { contexts, master: null }
    const NativeContext = window.AudioContext
    window.AudioContext = class extends NativeContext {
      constructor(...args) { super(...args); contexts.push(this) }
      createGain() {
        const gain = super.createGain(), connect = gain.connect.bind(gain)
        gain.connect = (...args) => {
          if (args[0] === this.destination) window.soundProbe.master = gain
          return connect(...args)
        }
        return gain
      }
    }
  })
  await page.goto(url)
  const click = name => page.getByRole('button', { name, exact: true }).click()
  assert.equal(await page.evaluate(() => window.soundProbe.contexts.length), 0)
  await click('Enable ambience')
  await page.waitForFunction(() => window.soundProbe.master?.gain.value > .01)
  await click('Play')
  for (const [name, value] of [['Day', '01'], ['Month', '01'], ['Year', '2000']])
    await page.getByRole('textbox', { name, exact: true }).fill(value)
  await click('Measure the days')
  await click('Part the seam')
  await passSeam(page)
  await page.locator('.oracle-choice').first().click()
  await click('Watch the rewind')
  await page.waitForFunction(() => document.querySelector('.counter-number')?.textContent === '0' && window.soundProbe.master.gain.value === 0)
  await page.getByRole('heading', { name: 'Who have you been?' }).waitFor()
  assert.equal(await page.evaluate(() => window.soundProbe.master.gain.value), 0)
  await page.getByRole('textbox', { name: 'Your word' }).fill('Silt')
  await click('Release the word')
  await tuneEcho(page)
  await page.getByRole('button', { name: 'Touch the memory fragment' }).waitFor()
  await page.waitForFunction(() => window.soundProbe.master.gain.value > .01)
  await click('Touch the memory fragment')
  await page.getByText('If everything that made you who you are disappeared, what would remain?', { exact: true }).waitFor()
  await click('Mute ambience')
  await page.waitForFunction(() => window.soundProbe.contexts.every(ctx => ctx.state === 'closed'))
})
