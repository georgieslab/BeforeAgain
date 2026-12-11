import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { passSeam, tuneEcho } from './playthrough.mjs'
import { deriveEcho } from '../src/echo.ts'
import { buildConstellation } from '../src/constellation.ts'
import { copy } from '../src/copy.ts'

test('The Echo — deterministic mathematical signature and aesthetic bounds', () => {
  const empty = deriveEcho('')
  assert.equal(empty.hue, 0)
  assert.equal(empty.oscillationRate, 1.0)
  assert.equal(empty.eccentricity, 0)
  assert.equal(empty.dispersion, 1.0)

  const words = ['Stillness', 'Fährte', 'River', 'Silt', 'Echo', 'Horizon']
  for (const w of words) {
    const e1 = deriveEcho(w)
    const e2 = deriveEcho(w)
    // Deterministic
    assert.deepEqual(e1, e2)

    // Bounds check: subtle and restrained
    assert.ok(e1.hue >= -18 && e1.hue <= 18, `Hue out of range: ${e1.hue}`)
    assert.ok(e1.oscillationRate >= 0.88 && e1.oscillationRate <= 1.12, `Oscillation out of range: ${e1.oscillationRate}`)
    assert.ok(e1.eccentricity >= -0.05 && e1.eccentricity <= 0.05, `Eccentricity out of range: ${e1.eccentricity}`)
    assert.ok(e1.dispersion >= 0.85 && e1.dispersion <= 1.15, `Dispersion out of range: ${e1.dispersion}`)
    assert.ok(e1.harmonicRatio >= 0.90 && e1.harmonicRatio <= 1.10, `Harmonic ratio out of range: ${e1.harmonicRatio}`)
    assert.equal(e1.geometrySeed.length, 8)
    for (const factor of e1.geometrySeed) {
      assert.ok(factor >= 0.35 && factor <= 0.65)
    }
  }

  // Different words produce distinct signatures
  const a = deriveEcho('Silence')
  const b = deriveEcho('Thunder')
  assert.notEqual(a.hue, b.hue)
})

test('The Memory Constellation — builds from real data and strictly separates origin from fiction', () => {
  for (const lang of ['en', 'de']) {
    const t = copy[lang]
    const state = {
      daysLived: 9140,
      crossed: true,
      singular: true,
      word: 'Stillness',
      echo: deriveEcho('Stillness'),
      listened: true,
      motif: 'shell',
      narrative: 'A quiet shore where the tide recedes.',
      seed: 'An archivist of forgotten sounds.',
      readingSource: 'demo',
      opened: true
    }

    const texts = {
      sourcePlayer: t.sourcePlayer,
      sourceMilestone: t.sourceMilestone,
      readingSources: { demo: t.demo, claude: t.claude },
      nodes: t.constellationNodes,
      motifNames: t.motif
    }
    const { nodes, filaments } = buildConstellation(state, lang, texts)

    assert.equal(nodes.length, 7)
    assert.ok(filaments.length >= 6)

    // Player inputs
    const origin = nodes.find(n => n.id === 'origin')
    assert.equal(origin?.kind, 'player')
    assert.equal(origin?.subtitle, t.sourcePlayer)
    assert.ok(origin?.value.includes('9.140') || origin?.value.includes('9,140'))

    const echo = nodes.find(n => n.id === 'echo')
    assert.equal(echo?.kind, 'player')
    assert.equal(echo?.subtitle, t.sourcePlayer)
    assert.equal(echo?.value, '“Stillness”')

    // Milestones
    const singularity = nodes.find(n => n.id === 'singularity')
    assert.equal(singularity?.kind, 'milestone')
    assert.equal(singularity?.subtitle, t.sourceMilestone)

    // Fictional reading provenance follows the reading's recorded source.
    const memory = nodes.find(n => n.id === 'memory')
    assert.equal(memory?.kind, 'fictional')
    assert.equal(memory?.subtitle, t.demo)
    assert.doesNotMatch(memory?.provenance, /Claude/)
    assert.equal(memory?.detail, 'A quiet shore where the tide recedes.')

    const seed = nodes.find(n => n.id === 'seed')
    assert.equal(seed?.kind, 'fictional')
    assert.equal(seed?.subtitle, t.demo)
    assert.doesNotMatch(seed?.provenance, /Claude/)
    assert.equal(seed?.detail, 'An archivist of forgotten sounds.')

    const generated = buildConstellation({ ...state, readingSource: 'claude' }, lang, texts)
    for (const node of generated.nodes.filter(n => n.kind === 'fictional')) {
      assert.equal(node.subtitle, t.claude)
      assert.match(node.provenance, /Claude/)
    }
    const unknown = buildConstellation({ ...state, readingSource: undefined }, lang, texts)
    for (const node of unknown.nodes.filter(n => n.kind === 'fictional')) {
      assert.notEqual(node.subtitle, t.claude)
      assert.notEqual(node.subtitle, t.demo)
    }
  }
})

test('What Remains — interactive overlay, node selection, distinction, and restart reset', async t => {
  const server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: '0', ANTHROPIC_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'inherit']
  })
  t.after(() => server.kill())
  const [line] = await once(server.stdout, 'data')
  const url = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]

  const browser = await chromium.launch(
    process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' }
  )
  t.after(() => browser.close())

  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await page.goto(url)
  await page.getByRole('button', { name: 'Play', exact: true }).click()

  // Complete passage to scene 6
  await page.getByRole('textbox', { name: 'Day' }).fill('15')
  await page.getByRole('textbox', { name: 'Month' }).fill('06')
  await page.getByRole('textbox', { name: 'Year' }).fill('1995')
  await page.getByRole('button', { name: 'Measure the days' }).click()

  await page.getByRole('button', { name: 'Part the seam' }).click()
  await passSeam(page)
  await page.locator('.oracle-choice').first().click()
  await page.getByRole('button', { name: 'Watch the rewind' }).click()

  await page.getByRole('heading', { name: 'Who have you been?' }).waitFor()
  await page.getByRole('textbox', { name: 'Your word' }).fill('Resonance')
  await page.getByRole('button', { name: 'Release the word' }).click()
  await tuneEcho(page)

  const fragment = page.getByRole('button', { name: 'Touch the memory fragment' })
  await fragment.waitFor()
  await fragment.click()

  // Scene 6 opened: "What remains" action button appears
  const whatRemainsBtn = page.getByRole('button', { name: 'What remains' })
  await whatRemainsBtn.waitFor()

  // Click "What remains" to reveal the overlay
  await whatRemainsBtn.click()

  const overlay = page.getByRole('dialog', { name: 'What remains' })
  await overlay.waitFor()
  assert.equal(await overlay.isVisible(), true)

  // Membrane field receives quiescent state
  await page.waitForSelector('.membrane-field.quiescent')

  // Constellation diagram renders nodes
  const nodeGroups = page.locator('.constellation-node-group')
  const count = await nodeGroups.count()
  assert.equal(count, 7)

  // Card distinguishes player input from the demo fiction.
  const cardBadge = page.locator('.remains-card .source-badge')
  await cardBadge.waitFor()

  // Select origin node (player trajectory)
  const originNode = page.locator('.constellation-node-group').first()
  await originNode.click()
  assert.equal(await cardBadge.innerText(), 'PLAYER TRAJECTORY')
  assert.ok((await page.locator('.remains-card .card-value').innerText()).includes('days measured'))

  // Select memory node (demo fictional narrative).
  const memoryNode = page.locator('.constellation-node-group.kind-fictional').first()
  await memoryNode.click()
  assert.equal(await cardBadge.innerText(), 'DEMO NARRATIVE')

  // Keyboard navigation: step to next node using ArrowRight
  await page.keyboard.press('ArrowRight')
  assert.ok(await page.locator('.constellation-node-group.node-selected').count() > 0)

  // At phone width, each station stays tappable above the details card.
  await page.setViewportSize({ width: 390, height: 844 })
  const stations = await overlay.locator('.station-pill').all()
  for (const station of stations) {
    await station.click()
    assert.equal(await station.getAttribute('aria-pressed'), 'true')
  }

  // Return to ending using close button
  await page.locator('.remains-close').click()
  await overlay.waitFor({ state: 'detached' })
  assert.equal(await page.locator('.what-remains-overlay').count(), 0)

  // Re-open and click "Begin again" to reset
  await whatRemainsBtn.click()
  await overlay.waitFor()
  await overlay.getByRole('button', { name: 'Begin again' }).click()

  // Verifies clean reset back to Scene 1
  await page.getByRole('textbox', { name: 'Day' }).waitFor()
  assert.equal(await page.locator('.what-remains-overlay').count(), 0)
  assert.equal(await page.locator('.stage').getAttribute('data-phase'), 'birth')
})
