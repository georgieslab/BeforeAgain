import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createOracleEngine, validOracleInput } from '../server/oracle.mjs'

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

test('Interactive Oracle — input validation and demo fallback', async () => {
  assert.equal(validOracleInput(null), null)
  assert.equal(validOracleInput({ stage: 'crossing', language: 'fr', daysLived: 100, anchorsRemaining: 3, slips: 0 }), null)
  assert.equal(validOracleInput({ stage: 'question', language: 'en', daysLived: 100, anchorsRemaining: 2, slips: 1, stance: '', collapseStability: 0.8 }), null)

  const engine = createOracleEngine()
  const crossing = await engine(validOracleInput({ stage: 'crossing', language: 'en', daysLived: 9000, anchorsRemaining: 3, slips: 0 }))
  assert.equal(crossing.source, 'demo')
  assert.equal(crossing.choices.length, 3)

  const question = await engine(validOracleInput({
    stage: 'question',
    language: 'de',
    daysLived: 9000,
    anchorsRemaining: 2,
    slips: 1,
    stance: 'Ein leiser Name',
    collapseStability: 0.85
  }))
  assert.equal(question.source, 'demo')
  assert.ok(question.prompt.includes('Ein leiser Name'))
  assert.ok(question.riddle.length > 0)

  // Reject leaked English Claude output when DE is requested and fall back to German
  const leakedEngine = createOracleEngine({
    apiKey: 'fake-key',
    fetchImpl: async () => new Response(JSON.stringify({
      stop_reason: 'end_turn',
      content: [{
        type: 'text',
        text: JSON.stringify({
          prompt: 'The membrane parted before your time collapsed.',
          choices: ['A shadow in the hallway', 'The key in my coat pocket', 'A name before sleep']
        })
      }]
    }), { status: 200 })
  })
  const fixedDe = await leakedEngine(validOracleInput({ stage: 'crossing', language: 'de', daysLived: 9000, anchorsRemaining: 3, slips: 0 }))
  assert.equal(fixedDe.source, 'demo')
  assert.ok(/Membran|Schwelle/.test(fixedDe.prompt))

  // Expanded AI gameplay stages & SemanticPhysics validation
  const birth = await engine(validOracleInput({ stage: 'birth', language: 'en', daysLived: 9500 }))
  assert.equal(birth.source, 'demo')
  assert.ok(birth.reflection.length > 10)

  const collapse = await engine(validOracleInput({ stage: 'collapse', language: 'en', daysLived: 9500, stance: 'The unlit hallway', anchorsRemaining: 3 }))
  assert.equal(collapse.memories.length, 3)
  assert.ok(collapse.physics.driftScale >= 0.6 && collapse.physics.driftScale <= 1.5)

  const evalDeep = await engine(validOracleInput({ stage: 'evaluate', language: 'en', daysLived: 9500, stance: 'Hallway', riddle: 'What remains?', word: 'Resonance', anchorsRemaining: 3, slips: 0 }))
  assert.equal(evalDeep.resonance, 'deep')
  assert.ok(evalDeep.physics.resonanceWindow > 0.24)

  const evalNoise = await engine(validOracleInput({ stage: 'evaluate', language: 'en', daysLived: 9500, stance: 'Hallway', riddle: 'What remains?', word: 'xyz', anchorsRemaining: 3, slips: 0 }))
  assert.equal(evalNoise.resonance, 'dissonant')
  assert.ok(evalNoise.physics.resonanceWindow < 0.2)

  const slip = await engine(validOracleInput({ stage: 'slip', language: 'de', puzzle: 'seam', anchorsRemaining: 2, slips: 1 }))
  assert.ok(/Anker|Naht/.test(slip.whisper))

  const bargain = await engine(validOracleInput({ stage: 'bargain', language: 'en', daysLived: 9500, puzzle: 'seam' }))
  assert.ok(bargain.question.length > 10)

  const spared = await engine(validOracleInput({ stage: 'bargain_judge', language: 'en', daysLived: 9500, question: bargain.question, answer: 'Because even forgotten tenderness alters what comes next' }))
  assert.equal(spared.spared, true)
  const refused = await engine(validOracleInput({ stage: 'bargain_judge', language: 'en', daysLived: 9500, question: bargain.question, answer: 'no' }))
  assert.equal(refused.spared, false)

  const synth = await engine(validOracleInput({ stage: 'synthesize', language: 'en', nodeALabel: 'Origin', nodeAValue: '9,500', nodeBLabel: 'The Echo', nodeBValue: 'Resonance', word: 'Resonance' }))
  assert.ok(synth.synthesis.includes('Origin') && synth.synthesis.includes('The Echo'))

  // Reject leaked English Claude output on evaluate when DE is requested
  const leakedEval = await leakedEngine(validOracleInput({ stage: 'evaluate', language: 'de', daysLived: 9500, stance: 'Schlüssel', riddle: 'Was bleibt?', word: 'Hoffnung', anchorsRemaining: 3, slips: 0 }))
  assert.equal(leakedEval.source, 'demo')

  // Verify tuple-schema normalization (choice1..choice3) & physics clamping for live Claude responses
  const liveEngine = createOracleEngine({
    apiKey: 'fake-key',
    fetchImpl: async () => new Response(JSON.stringify({
      stop_reason: 'end_turn',
      content: [{
        type: 'text',
        text: JSON.stringify({
          prompt: 'The seam holds the warmth of your hand.',
          choice1: 'An unfinished violin lesson.',
          choice2: 'Salt along an autumn coat sleeve.',
          choice3: 'The hum of a late kitchen fridge.',
          physics: { mode: 'tidal', tension: 0.35, driftScale: 0.6, resonanceWindow: 2.5, toneInterval: 4.0 }
        })
      }]
    }), { status: 200 })
  })
  const normalized = await liveEngine(validOracleInput({ stage: 'crossing', language: 'en', daysLived: 9500, anchorsRemaining: 3, slips: 0 }))
  assert.equal(normalized.source, 'claude')
  assert.equal(normalized.choices.length, 3)
  assert.ok(normalized.physics.resonanceWindow <= 0.36 && normalized.physics.toneInterval <= 1.85)

  // What Remains passage portrait dossier validation & demo fallback
  const remainsDemo = await engine(validOracleInput({
    stage: 'remains',
    language: 'en',
    daysLived: 9500,
    stance: 'An unfinished letter',
    memories: ['Cedar wood', 'Soft envelope', 'Fading clock'],
    word: 'Resonance',
    resonance: 'deep',
    slips: 0,
    anchorsRemaining: 3,
    collapseStability: 0.9,
    motif: 'thread'
  }))
  assert.equal(remainsDemo.source, 'demo')
  assert.ok(remainsDemo.title.includes('Resonance'))
  assert.ok(remainsDemo.epilogue.includes('unfinished letter'))
  assert.ok(remainsDemo.nodeInsights.singularity.includes('Cedar wood'))
})

test('Start Page — experience overview, responsive fit, localization, and Play entry', async () => {
  for (const vp of [{ width: 1280, height: 820 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp })
    try {
      const page = await ctx.newPage()
      await page.goto(url)

      // Initial boot loader runs before Start Page membrane begins constructing
      const field = page.locator('canvas.membrane-surface')
      if (vp.width === 1280) {
        await page.locator('.boot-loader-screen .threshold-loader').waitFor()
      }

      // After loader completes, Start Page appears and closed Membrane constructs progressively across frames
      await page.locator('.start-page').waitFor()
      if (vp.width === 1280) {
        const snap1 = await field.evaluate(el => el.toDataURL())
        await page.waitForTimeout(450)
        const snap2 = await field.evaluate(el => el.toDataURL())
        assert.notEqual(snap2, snap1, 'Membrane must visibly construct after boot loader completes')
      }
      assert.equal(await page.locator('.start-pillar').count(), 0)
      assert.equal(await page.locator('.anchors-hud').count(), 0)
      assert.equal(await page.locator('nav.journey').count(), 0)

      // Zero unwanted scroll on both desktop and mobile
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight),
        true,
        `Unexpected scrolling at ${vp.width}x${vp.height}`
      )

      // Language toggle translates start page cleanly
      await page.getByRole('button', { name: 'Deutsch', exact: true }).click()
      await page.getByRole('button', { name: 'Spielen', exact: true }).waitFor()
      await page.getByRole('button', { name: 'English', exact: true }).click()

      // Play reveals Scene 1 during the membrane opening and unlocks music.
      const playBtn = page.getByRole('button', { name: 'Play', exact: true })
      const playCls = await playBtn.getAttribute('class')
      assert.ok(playCls?.includes('primary') && playCls?.includes('play-trigger'), 'Expected Play control to share native Before Again primary Membrane button architecture')
      assert.equal(await playBtn.locator('svg.button-weave').count(), 1)
      assert.equal(await playBtn.locator('svg.play-sigil').count(), 1)
      await playBtn.click()
      await page.locator('[data-awakening="true"]').waitFor()
      if (vp.width === 1280) {
        const awSnap1 = await field.evaluate(el => el.toDataURL())
        await page.waitForTimeout(350)
        assert.equal(await page.locator('[data-awakening="true"]').count(), 1, 'Expected gradual Scene 0 -> Scene 1 morph to still be in progress during awakening window')
        const awSnap2 = await field.evaluate(el => el.toDataURL())
        assert.notEqual(awSnap2, awSnap1, 'Expected Membrane shape to change gradually across frames')
      }
      assert.equal(await page.locator('.stage-loader-overlay').count(), 0)
      await page.getByRole('textbox', { name: 'Day' }).waitFor()
      await page.locator('.audio[aria-pressed="true"]').waitFor()
      await page.locator('.stage[data-music="true"]').waitFor()
      assert.equal(await page.locator('.start-page').count(), 0)
      assert.equal(await page.locator('.anchors-hud').getAttribute('aria-label'), 'Resonance anchors: 3 / 3')
    } finally {
      await ctx.close()
    }
  }
})

test('Full 3-puzzle game loop with Interactive Oracle and What Remains', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, reducedMotion: 'reduce' })
  try {
    const page = await ctx.newPage()
    await page.goto(url)

    const field = page.locator('canvas.membrane-surface')
    await field.waitFor()
    const startSnap = await field.evaluate(el => el.toDataURL())

    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await page.getByRole('textbox', { name: 'Day' }).waitFor()

    // Even in reduced motion, Start Page Membrane shape differs cleanly from Scene 1 Membrane
    const birthSnap = await field.evaluate(el => el.toDataURL())
    assert.notEqual(birthSnap, startSnap, 'Start Page membrane must have a distinct geometric shape from Scene 1')

    // Verify 3 Resonance Anchors at start
    const anchorsHud = page.locator('.anchors-hud')
    await anchorsHud.waitFor()
    assert.equal(await anchorsHud.getAttribute('aria-label'), 'Resonance anchors: 3 / 3')

    // Birthdate entry + live readiness signal
    await page.getByRole('textbox', { name: 'Day' }).fill('15')
    await page.getByRole('textbox', { name: 'Month' }).fill('06')
    await page.getByRole('textbox', { name: 'Year' }).fill('1996')
    await page.locator('.birth-form[data-ready="true"] .field-ready-pill').waitFor()
    await page.locator('.date-horizon').waitFor()
    await page.getByRole('button', { name: 'Measure the days' }).click()
    await page.locator('.counter-grow').waitFor()
    await page.locator('.day-horizon[data-landed="true"] .day-span-meta').waitFor()
    await page.locator('.birth-reflection').waitFor()
    assert.match(await page.locator('.day-span-meta').innerText(), /Today.*yrs/i)
    assert.match(await page.locator('.field-caption').innerText(), /Oracle:\s*(Calm swell|Tidal wave|Crystalline lattice|Taut tremor)/i)
    // Verify Days Lived counter renders cleanly and grows toward full days count
    const firstCounterVal = parseInt((await page.locator('.counter-grow').innerText()).replace(/\D/g, ''), 10)
    await page.waitForTimeout(450)
    const midCounterVal = parseInt((await page.locator('.counter-grow').innerText()).replace(/\D/g, ''), 10)
    assert.ok(midCounterVal >= firstCounterVal, `Expected counter to grow cleanly: ${firstCounterVal} -> ${midCounterVal}`)
    const passingBtn = page.getByRole('button', { name: 'Part the seam' })
    assert.ok((await passingBtn.getAttribute('class'))?.includes('passing-cta'), 'Expected the seam action to have passing-cta treatment')
    for (const vp of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
      { width: 1280, height: 820 },
    ]) {
      await page.setViewportSize(vp)
      const stageBox = await page.locator('.stage').boundingBox()
      const copyBox = await page.locator('.scene-copy').boundingBox()
      assert.ok(
        copyBox.y >= stageBox.y && copyBox.y + copyBox.height <= stageBox.y + stageBox.height,
        `Days Lived content (${copyBox.y + copyBox.height}) clipped stage bottom (${stageBox.y + stageBox.height}) at ${vp.width}x${vp.height}`
      )
    }
    await passingBtn.click()

    // Puzzle 1: Parting the Seam
    const seamPad = page.locator('.seam-pad')
    await seamPad.waitFor()
    await seamPad.focus()
    await page.keyboard.down('Space')
    // Wait until Oracle Beat 1 appears in Scene 2
    const choiceBtn = page.locator('.oracle-choice').first()
    await choiceBtn.waitFor({ timeout: 10000 })
    await page.keyboard.up('Space')

    const chosenText = await choiceBtn.locator('span').nth(1).innerText()
    await choiceBtn.click()

    // The reduced-motion watch path reaches zero before asking for the word.
    await page.getByRole('button', { name: 'Watch the rewind' }).click()

    // Oracle Beat 2 in Scene 4: compact copy, bespoke release CTA, and per-letter feedback
    await page.locator('.oracle-riddle').waitFor()
    assert.ok((await page.locator('.oracle-riddle').innerText()).includes(chosenText.replace(/[.!?…]+$/, '')))
    const releaseBtn = page.getByRole('button', { name: 'Release the word' })
    assert.ok((await releaseBtn.getAttribute('class'))?.includes('release-cta'), 'Expected Release the word button to use bespoke release-cta style')
    const wordInput = page.getByRole('textbox', { name: 'Your word' })
    await wordInput.fill('a')
    const snapLetterA = await field.evaluate(el => el.toDataURL())
    await wordInput.fill('k')
    const snapLetterK = await field.evaluate(el => el.toDataURL())
    assert.notEqual(snapLetterK, snapLetterA, 'Expected distinct keyboard letters to alter Membrane geometry uniquely')
    await wordInput.fill('Resonance')
    assert.equal(await page.locator('.question-form').getAttribute('data-word-ready'), 'true')
    let allowReading
    const readingReady = new Promise(resolve => { allowReading = resolve })
    await page.route('**/api/narrative', async route => {
      await readingReady
      await route.continue()
    })
    const narrative = page.waitForRequest(req => req.url().endsWith('/api/narrative'))
    await releaseBtn.click()

    // Tuning starts while the narrative is still pending and receives the selected trace.
    const harmPad = page.locator('.harmonic-pad')
    try {
      await harmPad.waitFor({ timeout: 4000 })
      assert.equal((await narrative).postDataJSON().trace, chosenText)
    } finally {
      allowReading()
    }
    // Ensure Scene 5 harmonic pad fits inside .stage without bottom clipping on laptop, mobile, and desktop
    for (const vp of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
      { width: 1280, height: 820 },
    ]) {
      await page.setViewportSize(vp)
      const stageBox = await page.locator('.stage').boundingBox()
      const copyBox = await page.locator('.scene-copy').boundingBox()
      const padBox = await harmPad.boundingBox()
      assert.ok(padBox.y >= stageBox.y, `Harmonic pad top (${padBox.y}) clipped at ${vp.width}x${vp.height}`)
      assert.ok(
        padBox.y + padBox.height <= stageBox.y + stageBox.height &&
        copyBox.y + copyBox.height <= stageBox.y + stageBox.height,
        `Scene 5 content (${copyBox.y + copyBox.height}) / harmonic pad (${padBox.y + padBox.height}) clipped stage bottom (${stageBox.y + stageBox.height}) at ${vp.width}x${vp.height}`
      )
      if (vp.width <= 660) {
        const memBox = await page.locator('.membrane-field').boundingBox()
        assert.ok(memBox.height >= 70, `Membrane field compressed (${memBox.height}px) on mobile Scene 5`)
      }
    }
    // Click directly on the target beacon inside the harmonic pad and hold Space to lock
    const box = await harmPad.boundingBox()
    const targetCircle = harmPad.locator('circle').nth(0)
    const tx = Number(await targetCircle.getAttribute('cx'))
    const ty = Number(await targetCircle.getAttribute('cy'))
    await page.mouse.move(box.x + (tx / 260) * box.width, box.y + (ty / 200) * box.height)
    await page.mouse.down()
    await page.getByRole('button', { name: 'Touch the memory fragment' }).waitFor({ timeout: 10000 })
    await page.mouse.up()

    // Scene 6 Rebirth + What Remains Dossier + Waveform + Highlights + Dual-Node Synthesis
    await page.getByRole('button', { name: 'Touch the memory fragment' }).click()
    await page.getByRole('button', { name: 'What remains' }).click()
    const dialog = page.getByRole('dialog', { name: 'What remains' })
    await dialog.waitFor()
    await dialog.locator('.portrait-epilogue').waitFor()
    assert.ok((await dialog.locator('.portrait-epilogue').innerText()).includes('Resonance'))
    assert.equal(await dialog.locator('.constellation-wave').count(), 1)
    await dialog.locator('.station-pill', { hasText: 'The Crossing' }).click()
    assert.ok((await page.locator('.remains-card .card-value').innerText()).includes(chosenText))
    assert.ok(await page.locator('.remains-card .highlight-chip').count() >= 1)

    await dialog.getByRole('button', { name: 'Weave traces' }).click()
    await dialog.locator('.station-pill', { hasText: 'The Echo' }).click()
    await dialog.locator('.remains-synthesis-box .synthesis-text').waitFor({ timeout: 8000 })
    const synthText = await dialog.locator('.remains-synthesis-box .synthesis-text').innerText()
    assert.ok(synthText.includes('The Crossing') && synthText.includes('The Echo'))
  } finally {
    await ctx.close()
  }
})

test('Slip whispers, Last Anchor Bargain survival, Void Dissolution, and Hard Reset', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } })
  try {
    const page = await ctx.newPage()
    await page.goto(url)
    await page.getByRole('button', { name: 'Play', exact: true }).click()

    await page.getByRole('textbox', { name: 'Day' }).fill('01')
    await page.getByRole('textbox', { name: 'Month' }).fill('01')
    await page.getByRole('textbox', { name: 'Year' }).fill('2000')
    assert.equal(await page.locator('.birth-form').getAttribute('data-ready'), 'true')
    const btnAnim = await page.getByRole('button', { name: 'Measure the days' }).evaluate(el => getComputedStyle(el).animationName)
    assert.ok(btnAnim && btnAnim !== 'none', `Expected Measure the days button to be animated, got ${btnAnim}`)
    await page.getByRole('button', { name: 'Measure the days' }).click()
    await page.locator('.counter-grow').waitFor()
    await page.locator('.birth-reflection').waitFor()
    assert.match(await page.locator('.field-caption').innerText(), /Oracle:\s*(Calm swell|Tidal wave|Crystalline lattice|Taut tremor)/i)
    // Verify Days Lived counter renders cleanly and grows toward full days count
    const firstCounterVal = parseInt((await page.locator('.counter-grow').innerText()).replace(/\D/g, ''), 10)
    await page.waitForTimeout(450)
    const midCounterVal = parseInt((await page.locator('.counter-grow').innerText()).replace(/\D/g, ''), 10)
    assert.ok(midCounterVal >= firstCounterVal, `Expected counter to grow cleanly: ${firstCounterVal} -> ${midCounterVal}`)
    const passingBtn = page.getByRole('button', { name: 'Part the seam' })
    assert.ok((await passingBtn.getAttribute('class'))?.includes('passing-cta'), 'Expected the seam action to have passing-cta treatment')
    for (const vp of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
      { width: 1280, height: 820 },
    ]) {
      await page.setViewportSize(vp)
      const stageBox = await page.locator('.stage').boundingBox()
      const copyBox = await page.locator('.scene-copy').boundingBox()
      assert.ok(
        copyBox.y >= stageBox.y && copyBox.y + copyBox.height <= stageBox.y + stageBox.height,
        `Days Lived content (${copyBox.y + copyBox.height}) clipped stage bottom (${stageBox.y + stageBox.height}) at ${vp.width}x${vp.height}`
      )
    }
    await passingBtn.click()

    const seamPad = page.locator('.seam-pad')
    await seamPad.waitFor()

    // Fracture first 2 anchors and observe live slip whispers
    for (let slip = 0; slip < 2; slip++) {
      const box = await seamPad.boundingBox()
      await page.mouse.move(box.x + 8, box.y + 40)
      await page.mouse.down()
      await page.waitForFunction(
        expected => document.querySelector('.anchors-hud')?.getAttribute('aria-label') === expected,
        `Resonance anchors: ${2 - slip} / 3`
      )
      await page.mouse.up()
      await page.locator('.slip-whisper').waitFor()
      await page.waitForTimeout(1050)
    }

    // Losing the 3rd anchor triggers the Last Anchor Bargain instead of immediate Void
    const box3 = await seamPad.boundingBox()
    await page.mouse.move(box3.x + 8, box3.y + 40)
    await page.mouse.down()
    const bargainDialog = page.locator('.bargain-overlay')
    await bargainDialog.waitFor()
    await page.mouse.up()

    await bargainDialog.locator('.bargain-input').fill('Every small kindness left in that room still matters')
    await bargainDialog.getByRole('button', { name: 'Offer your answer' }).click()
    await bargainDialog.locator('.bargain-reply').waitFor()
    await bargainDialog.getByRole('button', { name: 'Return to the threshold' }).click()
    assert.equal(await page.locator('.anchors-hud').getAttribute('aria-label'), 'Resonance anchors: 1 / 3')

    // Losing the rekindled final anchor triggers Void Dissolution
    await page.waitForTimeout(1050)
    const box4 = await seamPad.boundingBox()
    await page.mouse.move(box4.x + 8, box4.y + 40)
    await page.mouse.down()
    const voidDialog = page.getByRole('alertdialog')
    await voidDialog.waitFor()
    await page.mouse.up()
    assert.equal(await page.locator('.anchors-hud').getAttribute('aria-label'), 'Resonance anchors: 0 / 3')

    // Hard reset restores Scene 1 and 3 / 3 Anchors
    await voidDialog.getByRole('button', { name: 'Begin again' }).click()
    await page.getByRole('textbox', { name: 'Day' }).waitFor()
    assert.equal(await page.locator('.anchors-hud').getAttribute('aria-label'), 'Resonance anchors: 3 / 3')
  } finally {
    await ctx.close()
  }
})

test('German localization updates Scene 2 and Scene 4 Oracle texts immediately on DE switch', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, reducedMotion: 'reduce' })
  try {
    const page = await ctx.newPage()
    await page.goto(url)
    await page.getByRole('button', { name: 'Play', exact: true }).click()

    await page.getByRole('textbox', { name: 'Day' }).fill('12')
    await page.getByRole('textbox', { name: 'Month' }).fill('04')
    await page.getByRole('textbox', { name: 'Year' }).fill('1994')
    await page.getByRole('button', { name: 'Measure the days' }).click()
    await page.getByRole('button', { name: 'Part the seam' }).click()

    const seamPad = page.locator('.seam-pad')
    await seamPad.waitFor()
    await seamPad.focus()
    await page.keyboard.down('Space')
    await page.locator('.oracle-choice').first().waitFor({ timeout: 10000 })
    await page.keyboard.up('Space')

    // Currently in Scene 2 (death) in EN: verify English prompt, then switch to DE
    assert.match(await page.locator('.oracle-prompt').innerText(), /membrane/i)
    await page.getByRole('button', { name: 'Deutsch', exact: true }).click()
    await page.waitForFunction(() => /Membran|Schwelle/.test(document.querySelector('.oracle-prompt')?.textContent || ''))
    const deChoice = page.locator('.oracle-choice').first()
    assert.match(await deChoice.innerText(), /Namen|Tür|Schlüssel/)
    await deChoice.click()

    // In Scene 3 (rewind), advance in DE to Scene 4 (question)
    await page.getByRole('button', { name: 'Rücklauf ansehen' }).click()
    await page.locator('.oracle-question-box').waitFor()
    assert.match(await page.locator('.oracle-riddle').innerText(), /Nullpunkt.*in einem Wort/)

    // Switch EN -> DE check on Scene 4 too: back to EN then DE re-translates cleanly
    await page.getByRole('button', { name: 'English', exact: true }).click()
    await page.waitForFunction(() => /in one word/.test(document.querySelector('.oracle-riddle')?.textContent || ''))
    await page.getByRole('button', { name: 'Deutsch', exact: true }).click()
    await page.waitForFunction(() => /in einem Wort/.test(document.querySelector('.oracle-riddle')?.textContent || ''))
  } finally {
    await ctx.close()
  }
})
