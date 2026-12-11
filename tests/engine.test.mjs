import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMutation, calendarDay, computeCoherency, daysBetween, defaultPhysics, demoOracleMutate, motifDelta, MUTATION_PRESETS, pickMutation, seamAxisValue, singleWord, demoReading, demoOracleCrossing, demoOraclePrelude, demoOracleQuestion, demoOracleSynthesize, isOracleMutate, isOraclePrelude, isStory } from '../shared/story.ts'
import { createEngine, validInput } from '../server/narrative.mjs'
import { createOracleEngine, validOracleInput } from '../server/oracle.mjs'
import { deriveMotifTint, deriveSeedSignature, deriveSeedTint, wordHashShort } from '../src/echo.ts'
import { parsePairKey, shouldShowEpigram, sortedPairKey, STATION_IDS } from '../src/constellation.ts'

const now = Date.parse('2024-03-31T23:30:00Z')
const input = { language: 'de', birthdate: '2000-02-29', localDate: '2024-04-01', daysLived: daysBetween('2000-02-29', '2024-04-01'), word: 'Fährte' }
const sample = { narrative: 'Ein Blatt liegt auf der Schwelle.', motif: 'leaf', animation: 'drift', seed: 'Hinter der Tür knarrt eine Diele.' }
const reply = (story = sample) => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(story) }] })

test('calendar labels handle leap days, short years, same-day births and DST', () => {
  assert.equal(daysBetween('2024-02-28', '2024-03-01'), 2)
  assert.equal(daysBetween('1900-02-28', '1900-03-01'), 1)
  assert.equal(daysBetween('0099-12-31', '0100-01-01'), 1)
  assert.equal(daysBetween('2024-03-31', '2024-03-31'), 0)
  assert.equal(daysBetween('2024-03-30', '2024-04-01'), 2)
  assert.equal(daysBetween('2024-10-26', '2024-10-28'), 2)
  for (const value of ['2023-02-29', '2024-02-31', '0000-01-01', '', null]) assert.ok(Number.isNaN(calendarDay(value)))
})
test('one word accepts Unicode and compounds, rejects phrases and punctuation', () => {
  assert.equal(singleWord(' Fa\u0308hrte '), 'Fährte')
  assert.equal(singleWord('mother-of-pearl'), 'mother-of-pearl')
  for (const word of ['two words', '123', '', '<script>', 'a'.repeat(49)]) assert.equal(singleWord(word), '')
})
test('word recall hashes are normalized, lowercase and deterministic', () => {
  assert.equal(wordHashShort(''), '')
  assert.match(wordHashShort('Lantern'), /^[0-9a-f]{8}$/)
  assert.equal(wordHashShort('Lantern'), wordHashShort('lantern'))
  assert.equal(wordHashShort(' Lantern '), wordHashShort('lantern'))
  assert.equal(wordHashShort('lantern'), wordHashShort('lantern'))
})
test('seed signatures are stable, normalized and bounded', () => {
  const seed = '  Un matin, la fenêtre reste ouverte.  '
  const signature = deriveSeedSignature(seed)
  assert.match(signature, /^[0-9a-f]{12}$/)
  assert.equal(signature, deriveSeedSignature('Un matin, la fenêtre reste ouverte.'))
  assert.equal(signature, deriveSeedSignature(seed.normalize('NFC')))
  for (const value of ['', seed, 'Ein später Anfang', 'A door left waiting']) {
    const tint = deriveSeedTint(deriveSeedSignature(value))
    assert.ok(Number.isInteger(tint))
    assert.ok(tint >= -18 && tint <= 18)
  }
})
test('hold the line overrides plain coherency only while the run remains clean', () => {
  assert.equal(computeCoherency({ holdTheLine: true, anchors: 3, slips: 0, density: 0.6 }), 'clear')
  assert.equal(computeCoherency({ holdTheLine: false, anchors: 3, slips: 0, density: 0.6 }), 'plain')
  assert.equal(computeCoherency({ holdTheLine: true, anchors: 2, slips: 1, density: 0.4 }), 'strained')
})
test('motif palette hues and physics deltas are exact and bounded', () => {
  assert.deepEqual(
    [null, 'thread', 'shell', 'ember', 'leaf'].map(motif => deriveMotifTint(motif)),
    [0, 8, -12, 18, 4]
  )
  assert.deepEqual(motifDelta(null, defaultPhysics), defaultPhysics)
  assert.notEqual(motifDelta(null, defaultPhysics), defaultPhysics)
  assert.equal(motifDelta('thread', defaultPhysics).tension, 0.8)
  assert.equal(motifDelta('thread', defaultPhysics).resonanceWindow, 0.22)
  assert.equal(motifDelta('shell', defaultPhysics).driftScale, 0.92)
  assert.equal(motifDelta('ember', defaultPhysics).driftScale, 1.1)
  assert.equal(motifDelta('leaf', defaultPhysics).toneInterval, 1.6)
  for (const motif of [null, 'thread', 'shell', 'ember', 'leaf']) {
    const physics = motifDelta(motif, {
      ...defaultPhysics,
      tension: 1.35,
      driftScale: 1.35,
      resonanceWindow: 0.34,
      toneInterval: 1.75
    })
    assert.ok(physics.tension >= 0.35 && physics.tension <= 1.35)
    assert.ok(physics.driftScale >= 0.7 && physics.driftScale <= 1.35)
    assert.ok(physics.resonanceWindow >= 0.14 && physics.resonanceWindow <= 0.34)
    assert.ok(physics.toneInterval >= 1.15 && physics.toneInterval <= 1.75)
    assert.equal(physics.mode, defaultPhysics.mode)
  }
})
test('seam axis grades clean, jagged and fractured crossings', () => {
  assert.equal(seamAxisValue(true, 0), 1)
  assert.equal(seamAxisValue(false, 0), 0.7)
  assert.equal(seamAxisValue(undefined, 0), 0.7)
  assert.equal(seamAxisValue(false, 1), 0.4)
  assert.equal(seamAxisValue(undefined, 2), 0.4)
})
test('constellation weave keys are canonical, symmetric and bounded to 21 pairs', () => {
  assert.equal(sortedPairKey('origin', 'crossing'), 'crossing:origin')
  assert.equal(sortedPairKey('crossing', 'origin'), 'crossing:origin')
  assert.equal(parsePairKey('origin:origin'), null)
  assert.equal(parsePairKey('garbage:x'), null)
  assert.deepEqual(parsePairKey('echo:silence'), ['echo', 'silence'])
  const keys = new Set()
  for (let i = 0; i < STATION_IDS.length; i++) {
    for (let j = i + 1; j < STATION_IDS.length; j++) keys.add(sortedPairKey(STATION_IDS[i], STATION_IDS[j]))
  }
  assert.equal(keys.size, 21)
  assert.equal(shouldShowEpigram([], false), false)
  assert.equal(shouldShowEpigram(['a'], false), false)
  assert.equal(shouldShowEpigram(['a', 'b', 'c', 'd', 'e'], false), true)
  assert.equal(shouldShowEpigram(['a', 'b', 'c', 'd', 'e'], true), false)
})
test('louder crossing signal appends one stable localized choice', () => {
  const base = { stage: 'crossing', language: 'en', daysLived: 12000, anchorsRemaining: 3, slips: 0 }
  assert.equal(demoOracleCrossing(base).choices.length, 3)
  const first = demoOracleCrossing({ ...base, signal: 'louder' })
  assert.equal(first.choices.length, 4)
  assert.equal(first.choices[3], demoOracleCrossing({ ...base, signal: 'louder' }).choices[3])
  assert.ok([
    'a held breath at the door',
    'the weight of an unread letter',
    'a room you never entered again'
  ].includes(first.choices[3]))
  const german = demoOracleCrossing({ ...base, language: 'de', signal: 'louder' })
  assert.ok([
    'ein angehaltener Atem an der Tür',
    'das Gewicht eines ungelesenen Briefs',
    'ein Raum, den du nie wieder betratst'
  ].includes(german.choices[3]))
  assert.doesNotMatch(german.choices[3], /held breath|unread letter|room you/)
})
test('demo prelude is deterministic, localized and bounded', () => {
  const input = {
    stage: 'prelude',
    language: 'en',
    hasSeed: false,
    seedFlavor: 0,
    bestAttunement: 0,
    motif: null
  }
  const first = demoOraclePrelude(input)
  assert.equal(first.source, 'demo')
  assert.ok(first.line1.length > 0 && first.line1.length <= 70)
  assert.ok(first.line2.length > 0 && first.line2.length <= 70)
  assert.deepEqual(first, demoOraclePrelude(input))
  const bucketPairs = [0, 50, 80].map(bestAttunement => {
    const prelude = demoOraclePrelude({ ...input, bestAttunement })
    return prelude.line1 + prelude.line2
  })
  assert.ok(new Set(bucketPairs).size >= 2)
  const german = demoOraclePrelude({ ...input, language: 'de' })
  assert.doesNotMatch(german.line1 + ' ' + german.line2, /\b(the|your|this|with)\b/i)
})
test('prelude validator enforces required bounded line shapes', () => {
  assert.equal(isOraclePrelude({ line1: 'x' }), false)
  assert.equal(isOraclePrelude({ line1: '', line2: 'x' }), false)
  assert.equal(isOraclePrelude({ line1: 'x', line2: 'y', line3: 42 }), false)
  assert.equal(isOraclePrelude({ line1: 'x', line2: 'y' }), true)
  assert.equal(isOraclePrelude({ line1: 'x', line2: 'y', line3: 'z' }), true)
})
test('server accepts and clamps prelude signatures without requiring history details', () => {
  assert.deepEqual(validOracleInput({
    stage: 'prelude',
    language: 'en',
    hasSeed: true,
    seedFlavor: 12,
    bestAttunement: 150,
    motif: 'thread'
  }), {
    stage: 'prelude',
    language: 'en',
    hasSeed: true,
    seedFlavor: 12,
    bestAttunement: 100,
    motif: 'thread'
  })
  assert.equal(validOracleInput({ stage: 'prelude' }), null)
})
test('mutation presets are deterministic, diverse, and valid across carried states', () => {
  const base = { hasSeed: false, seedFlavor: 0, bestAttunement: 0, motif: null }
  assert.deepEqual(pickMutation(base), pickMutation(base))
  const selected = new Set()
  const fields = new Set()
  for (const hasSeed of [false, true]) {
    for (const seedFlavor of [-18, 0, 18]) {
      for (const bestAttunement of [0, 50, 80]) {
        for (const motif of [null, 'thread', 'shell', 'ember', 'leaf']) {
          const preset = pickMutation({ hasSeed, seedFlavor, bestAttunement, motif })
          selected.add(preset)
          fields.add(preset.field)
        }
      }
    }
  }
  assert.ok(selected.size >= 4)
  assert.equal(fields.size, 4)
  assert.ok(MUTATION_PRESETS.every(preset => preset.whisperEn.length <= 60 && preset.whisperDe.length <= 60))
})
test('demo mutation and mutation validator are deterministic and bounded', () => {
  const picked = pickMutation({ hasSeed: true, seedFlavor: 4, bestAttunement: 75, motif: 'thread' })
  const input = {
    stage: 'mutate',
    language: 'en',
    hasSeed: true,
    seedFlavor: 4,
    bestAttunement: 75,
    motif: 'thread',
    field: picked.field,
    delta: picked.delta,
    demoWhisper: picked.whisperEn
  }
  assert.equal(demoOracleMutate(input).whisper, picked.whisperEn)
  assert.equal(demoOracleMutate({ ...input, language: 'de' }).whisper, picked.whisperDe)
  assert.equal(demoOracleMutate(input).whisper, demoOracleMutate(input).whisper)
  assert.equal(isOracleMutate({}), false)
  assert.equal(isOracleMutate({ whisper: '' }), false)
  assert.equal(isOracleMutate({ whisper: 'x'.repeat(200) }), false)
  assert.equal(isOracleMutate({ whisper: 'Tonight the seam breathes slower.' }), true)
})
test('applyMutation is additive, clamped, pure and leaves mode unchanged', () => {
  const base = { mode: 'calm', tension: 0.75, driftScale: 1.0, resonanceWindow: 0.24, toneInterval: 1.45 }
  const preset = MUTATION_PRESETS.find(item => item.field === 'tension' && item.delta < 0)
  const next = applyMutation(base, preset)
  assert.equal(next.tension, 0.69)
  assert.equal(next.driftScale, base.driftScale)
  assert.equal(next.mode, base.mode)
  assert.notEqual(next, base)
  assert.equal(base.tension, 0.75)
  assert.equal(applyMutation({ ...base, tension: 0.35 }, preset).tension, 0.35)
  assert.equal(applyMutation({ ...base, tension: 1.35 }, { ...preset, delta: 0.05 }).tension, 1.35)
  assert.equal(applyMutation({ ...base, driftScale: 0.7 }, { ...preset, field: 'driftScale', delta: -0.1 }).driftScale, 0.7)
  assert.equal(applyMutation({ ...base, driftScale: 1.35 }, { ...preset, field: 'driftScale', delta: 0.1 }).driftScale, 1.35)
  assert.equal(applyMutation({ ...base, resonanceWindow: 0.14 }, { ...preset, field: 'resonanceWindow', delta: -0.05 }).resonanceWindow, 0.14)
  assert.equal(applyMutation({ ...base, resonanceWindow: 0.34 }, { ...preset, field: 'resonanceWindow', delta: 0.05 }).resonanceWindow, 0.34)
  assert.equal(applyMutation({ ...base, toneInterval: 1.15 }, { ...preset, field: 'toneInterval', delta: -0.1 }).toneInterval, 1.15)
  assert.equal(applyMutation({ ...base, toneInterval: 1.75 }, { ...preset, field: 'toneInterval', delta: 0.1 }).toneInterval, 1.75)
})
test('server validates mutate signatures and bounds', () => {
  const valid = {
    stage: 'mutate',
    language: 'en',
    hasSeed: false,
    seedFlavor: 0,
    bestAttunement: 20,
    motif: null,
    field: 'tension',
    delta: -0.06,
    demoWhisper: 'Tonight the seam breathes slower.'
  }
  assert.deepEqual(validOracleInput(valid), valid)
  assert.equal(validOracleInput({ ...valid, field: undefined }), null)
  assert.equal(validOracleInput({ ...valid, delta: Number.POSITIVE_INFINITY }), null)
  assert.equal(validOracleInput({ ...valid, delta: 0.21 }), null)
  assert.equal(validOracleInput({ ...valid, demoWhisper: 'x'.repeat(121) }), null)
})
test('demo synthesis is pair-abstract and stable for reversed station values', () => {
  const a = { stage: 'synthesize', language: 'en', nodeALabel: 'Origin', nodeAValue: 'private-a', nodeBLabel: 'The Silence', nodeBValue: 'private-b' }
  const b = { ...a, nodeALabel: a.nodeBLabel, nodeAValue: 'different-b', nodeBLabel: a.nodeALabel, nodeBValue: 'different-a' }
  assert.equal(demoOracleSynthesize(a).synthesis, demoOracleSynthesize(b).synthesis)
  assert.doesNotMatch(demoOracleSynthesize(a).synthesis, /private-a|private-b|different-a|different-b/)
})
test('Claude synthesis cache is shared by reversed label pairs', async () => {
  let calls = 0
  const engine = createOracleEngine({
    apiKey: 'fixture',
    fetchImpl: async () => {
      calls++
      return Response.json({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: JSON.stringify({ synthesis: 'Origin meets The Silence in one quiet line.' }) }]
      })
    }
  })
  const first = {
    stage: 'synthesize',
    language: 'en',
    nodeALabel: 'Origin',
    nodeAValue: '9,000 lived days',
    nodeBLabel: 'The Silence',
    nodeBValue: 'A held breath'
  }
  const second = {
    ...first,
    nodeALabel: 'The Silence',
    nodeAValue: 'Another held breath',
    nodeBLabel: 'Origin',
    nodeBValue: '12,000 lived days'
  }
  assert.deepEqual(await engine(first), await engine(second))
  assert.equal(calls, 1)
})
test('backend validates local dates, language, word and recalculated days', () => {
  assert.deepEqual(validInput(input, now), input)
  assert.deepEqual(validInput({ ...input, trace: '  An old\n key  ' }, now), { ...input, trace: 'An old key' })
  for (const change of [
    { language: 'fr' }, { daysLived: -1 }, { birthdate: '2025-01-01' }, { localDate: '2001-01-01', daysLived: 307 }, { word: {} },
    { trace: {} }, { trace: '  ' }, { trace: 'x'.repeat(121) }, { trace: 'Key\u0000' }
  ])
    assert.equal(validInput({ ...input, ...change }, now), null)
})
test('the authored reading is deterministic and localized without network access', async () => {
  const engine = createEngine({ fetchImpl: () => assert.fail('unexpected API call') })
  assert.deepEqual(await engine(input), demoReading(input))
  const en = await engine({ ...input, language: 'en' })
  assert.equal(en.source, 'demo')
  assert.notEqual(en.story.narrative, demoReading(input).story.narrative)
  assert.ok(isStory(en.story))
})
test('a Passing choice returns in the localized question and changes the fragment', async () => {
  const engine = createEngine()
  for (const language of ['en', 'de']) {
    const context = { language, daysLived: input.daysLived, anchorsRemaining: 3, slips: 0 }
    const { choices } = demoOracleCrossing({ ...context, stage: 'crossing' })
    const stories = []
    for (const trace of choices) {
      const question = demoOracleQuestion({ ...context, stage: 'question', stance: trace })
      assert.ok(question.riddle.includes(trace.replace(/\.$/, '')))
      const reading = await engine(validInput({ ...input, language, trace }, now))
      assert.deepEqual(reading, demoReading({ ...input, language, trace }))
      assert.ok(isStory(reading.story))
      stories.push(reading.story)
    }
    assert.equal(new Set(stories.map(story => story.narrative)).size, choices.length)
    assert.equal(new Set(stories.map(story => story.seed)).size, choices.length)
  }
  const switched = await engine({ ...input, trace: 'The weight of a key whose lock no longer exists.' })
  assert.match(switched.story.narrative, /Schlüssel/)
  const unfamiliar = await engine({ ...input, trace: 'Das Licht im verlassenen Bahnhof.' })
  assert.match(unfamiliar.story.narrative, /Das Licht im verlassenen Bahnhof/)
})
test('configured engine sends a bounded native schema and coalesces identical requests', async () => {
  let calls = 0
  const engine = createEngine({ apiKey: 'fixture', model: 'test-model', fetchImpl: async (url, options) => {
    calls++
    assert.equal(url, 'https://api.anthropic.com/v1/messages')
    assert.equal(options.headers['x-api-key'], 'fixture')
    const body = JSON.parse(options.body)
    assert.equal(body.model, 'test-model')
    assert.equal(body.max_tokens, 400)
    assert.equal(body.output_config.format.type, 'json_schema')
    assert.deepEqual(JSON.parse(body.messages[0].content), { language: 'German', word: 'Fährte' })
    return reply()
  } })
  for (const result of await Promise.all([engine(input), engine(input)])) assert.deepEqual(result, { source: 'claude', story: sample })
  await engine(input); assert.equal(calls, 1)
})
test('configured engine forwards the trace alongside the word and keeps each route distinct', async () => {
  const payloads = []
  const engine = createEngine({ apiKey: 'fixture', fetchImpl: async (_url, options) => {
    payloads.push(JSON.parse(JSON.parse(options.body).messages[0].content))
    return reply()
  } })
  const traces = ['Die ungeöffnete Tür', 'Ein alter Schlüssel']
  for (const trace of traces) {
    const result = await engine(validInput({ ...input, trace }, now))
    assert.equal(result.source, 'claude')
  }
  assert.deepEqual(payloads, traces.map(trace => ({ language: 'German', word: 'Fährte', trace })))
})
test('malformed, refused, oversized and unapproved stories fall back', async () => {
  for (const fetchImpl of [
    () => reply({ ...sample, animation: 'explode' }), () => reply({ ...sample, motif: 'invalid' }),
    () => reply({ ...sample, seed: ' ' }), () => reply({ ...sample, extra: true }), () => reply({ ...sample, narrative: 'x'.repeat(441) }),
    () => Response.json({ stop_reason: 'refusal' }), () => Response.json({ stop_reason: 'max_tokens' }),
    () => new Response('{'), () => new Response('', { status: 401 }), () => { throw new Error('offline') }
  ]) assert.deepEqual(await createEngine({ apiKey: 'fixture', fetchImpl })(input), demoReading(input))
})
test('transient failures are retried once and bound the number of attempts', async () => {
  for (const recover of [true, false]) {
    let calls = 0
    const engine = createEngine({ apiKey: 'fixture', fetchImpl: () => ++calls === 2 && recover ? reply() : new Response('', { status: 503 }) })
    assert.equal((await engine(input)).source, recover ? 'claude' : 'demo')
    assert.equal(calls, 2)
  }
})
