import type { SemanticPhysics } from '../shared/story'
import type { Phase } from './membraneSurface'

export type SoundScene = { phase: Phase; entered: boolean; gathered: boolean; closing?: boolean; tense?: boolean }
export type MusicNote = { id: number; freq: number; intensity: number; tint: number }

// Lush, open cinema voicings: [root, fifth, colorTone(9th/7th), airyOctave, masterLevel]
// Chosen in resonant warm registers (no muddy low-end hum, no clashing parallel fourths).
type PadChord = [number, number, number, number, number]

const CHORDS_DEFAULT: Record<Phase, PadChord> = {
  birth:    [130.81, 196.00, 293.66, 329.63, 0.24], // Cmaj9 (luminous, open threshold)
  death:    [110.00, 164.81, 246.94, 261.63, 0.20], // Am9 (tender, reflective)
  rewind:   [174.61, 261.63, 329.63, 392.00, 0.22], // Fmaj9 (warm floating suspension)
  question: [110.00, 164.81, 246.94, 329.63, 0.00], // Intentional silence
  waiting:  [146.83, 220.00, 293.66, 329.63, 0.21], // Dsus2 / D9 (expectant resonance)
  rebirth:  [130.81, 196.00, 246.94, 329.63, 0.26]  // Cmaj7/9 (radiant arrival)
}

const CHORDS_TENSE: Record<Phase, PadChord> = {
  ...CHORDS_DEFAULT,
  birth: [110.00, 164.81, 246.94, 329.63, 0.23], // Am9 (poised)
  death: [123.47, 185.00, 220.00, 293.66, 0.20]  // Bm7add11 (crystalline bittersweet)
}

// Per-phase harmonic note palettes (always 100% consonant with the active pad chord)
const SCENE_SCALES: Record<Phase, number[]> = {
  birth:    [261.63, 293.66, 329.63, 392.00, 493.88, 523.25, 587.33, 659.25], // C Lydian / Maj9
  death:    [220.00, 246.94, 261.63, 329.63, 392.00, 440.00, 493.88, 523.25], // A Aeolian / Am9
  rewind:   [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 523.25, 587.33], // F Maj9
  question: [220.00, 261.63, 329.63, 392.00, 493.88],
  waiting:  [220.00, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25], // D Dorian/Sus2
  rebirth:  [261.63, 329.63, 392.00, 493.88, 523.25, 587.33, 659.25, 783.99]  // Radiant Cmaj9
}

// Musical arpeggio contour indices (feels composed rather than random)
const PHRASE_PATTERNS = [
  [0, 2, 4, 3, 5, 4, 2, 1],
  [2, 4, 6, 5, 3, 4, 2, 0],
  [0, 3, 4, 7, 5, 4, 2, 3]
]

function glide(param: AudioParam, value: number, now: number, duration: number) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now)
  else {
    const current = param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(current, now)
  }
  param.linearRampToValueAtTime(value, now + duration)
}

// Synthesizes a lush, warm 3.2-second true-stereo cathedral/hall impulse response
function createHallImpulse(ctx: AudioContext, seconds = 3.2, decay = 2.9): AudioBuffer {
  const rate = ctx.sampleRate
  const length = Math.max(1, Math.floor(rate * seconds))
  const buffer = ctx.createBuffer(2, length, rate)
  const attackSamples = Math.floor(rate * 0.032) // 32ms soft bloom pre-delay

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      const attack = i < attackSamples ? i / attackSamples : 1
      const env = attack * Math.pow(1 - t, decay)
      // Gently lowpass-filtered white noise so reverb tail is velvety, never hissy
      const white = Math.random() * 2 - 1
      const damp = 0.24 + (1 - t) * 0.36
      lp = lp + damp * (white - lp)
      data[i] = lp * env * 0.65
    }
  }
  return buffer
}

export function createSoundscape(ctx: AudioContext, onNote?: (note: MusicNote) => void) {
  // Master gain connects directly to destination (preserves audio probes & instant silence)
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  // Warm studio bus compressor right before master so overlapping notes stay silky & clip-free
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -16
  comp.knee.value = 18
  comp.ratio.value = 3.2
  comp.attack.value = 0.015
  comp.release.value = 0.24
  comp.connect(master)

  // Subtle high-shelf warmth filter on the dry/wet mix
  const masterTone = ctx.createBiquadFilter()
  masterTone.type = 'lowpass'
  masterTone.frequency.value = 7400
  masterTone.Q.value = 0.5
  masterTone.connect(comp)

  // 1. Lush Stereo Hall Convolution Reverb
  const reverbSend = ctx.createGain()
  reverbSend.gain.value = 0.56
  const reverb = ctx.createConvolver()
  reverb.buffer = createHallImpulse(ctx, 3.2, 2.8)
  const reverbFilter = ctx.createBiquadFilter()
  reverbFilter.type = 'lowpass'
  reverbFilter.frequency.value = 2600
  const reverbReturn = ctx.createGain()
  reverbReturn.gain.value = 0.72
  reverbSend.connect(reverb).connect(reverbFilter).connect(reverbReturn).connect(masterTone)

  // 2. Stereo Ping-Pong Shimmer Delay (dotted-8th / quarter stereo echo)
  const delaySend = ctx.createGain()
  delaySend.gain.value = 0.32
  const delayL = ctx.createDelay(1.2)
  const delayR = ctx.createDelay(1.2)
  delayL.delayTime.value = 0.375
  delayR.delayTime.value = 0.50
  const delayFilter = ctx.createBiquadFilter()
  delayFilter.type = 'lowpass'
  delayFilter.frequency.value = 1850
  const delayFb = ctx.createGain()
  delayFb.gain.value = 0.30
  const panL = ctx.createStereoPanner()
  const panR = ctx.createStereoPanner()
  panL.pan.value = -0.62
  panR.pan.value = 0.62

  delaySend.connect(delayL)
  delayL.connect(delayFilter)
  delayFilter.connect(panL).connect(masterTone)
  delayFilter.connect(delayR)
  delayR.connect(panR).connect(masterTone)
  delayR.connect(delayFb).connect(delayL)
  delayFilter.connect(reverbSend)

  // 3. Whisper-Soft Breathing Stereo Atmospheric Pad (replaces harsh static buzz)
  const padGain = ctx.createGain()
  padGain.gain.value = 0.24 // subtle warm cushion beneath sparkling melodies
  const padFilter = ctx.createBiquadFilter()
  padFilter.type = 'lowpass'
  padFilter.frequency.value = 540
  padFilter.Q.value = 0.7
  padFilter.connect(padGain)
  padGain.connect(masterTone)
  padGain.connect(reverbSend)

  // Slow organic breathing LFO modulating pad filter cutoff (oceanic swell)
  const lfo = ctx.createOscillator()
  const lfoDepth = ctx.createGain()
  lfo.type = 'sine'
  lfo.frequency.value = 0.085 // ~11.8s gentle breath cycle
  lfoDepth.gain.value = 140
  lfo.connect(lfoDepth).connect(padFilter.frequency)
  lfo.start()

  type PadVoice = { a: OscillatorNode; b: OscillatorNode; gain: GainNode }
  const padVoices: PadVoice[] = []

  function makePadVoice(level: number, panAmt: number, detuneCents: number): PadVoice {
    const a = ctx.createOscillator()
    const b = ctx.createOscillator()
    const g = ctx.createGain()
    const panner = ctx.createStereoPanner()
    a.type = 'sine'
    b.type = 'triangle'
    a.detune.value = -detuneCents
    b.detune.value = detuneCents
    const bMix = ctx.createGain()
    bMix.gain.value = 0.16 // just a whisper of warm odd harmonics, never buzzy
    g.gain.value = level
    panner.pan.value = panAmt
    a.connect(g)
    b.connect(bMix).connect(g)
    g.connect(panner).connect(padFilter)
    a.start()
    b.start()
    return { a, b, gain: g }
  }

  // 4-voice wide stereo pad: gentle root, fifth, luminous 9th/7th, airy high shimmer
  padVoices.push(
    makePadVoice(0.16, -0.25, 3.5),
    makePadVoice(0.12, 0.30, 4.5),
    makePadVoice(0.09, -0.48, 5.5),
    makePadVoice(0.07, 0.48, 6.0)
  )

  const activeTails = new Set<OscillatorNode>()
  const timeouts = new Set<ReturnType<typeof setTimeout>>()
  let current: SoundScene | undefined
  let activePhysics: SemanticPhysics | null = null
  let band = -1
  let closed = false
  let stepIndex = 0
  let patternIndex = 0
  let lastNoteTime = 0
  let lastTunePing = 0
  let noteId = 0

  function emitVisualNote(freq: number, intensity: number, tint: number) {
    if (closed || !onNote) return
    onNote({ id: ++noteId, freq, intensity, tint })
  }

  function schedule(fn: () => void, ms: number) {
    const id = setTimeout(() => {
      timeouts.delete(id)
      if (!closed) fn()
    }, ms)
    timeouts.add(id)
  }

  // Expressive Felt Piano + Crystalline Glass Harp voice:
  // pure fundamental + shimmering 2nd harmonic + delicate celesta 3rd partial, stereo panned into hall reverb
  function playFeltNote(hz: number, duration = 3.8, gain = 0.22, pan = 0, tint = 0.2, bright = 0.4) {
    if (closed || current?.closing || ctx.state !== 'running') return
    if (current?.phase === 'question') return
    const now = ctx.currentTime

    const osc1 = ctx.createOscillator() // warm felt fundamental
    const osc2 = ctx.createOscillator() // octave shimmer
    const osc3 = ctx.createOscillator() // delicate glass celesta partial

    const g1 = ctx.createGain()
    const g2 = ctx.createGain()
    const g3 = ctx.createGain()
    const voiceOut = ctx.createGain()
    const voiceFilter = ctx.createBiquadFilter()
    const panner = ctx.createStereoPanner()

    osc1.type = 'sine'
    osc2.type = 'sine'
    osc3.type = 'sine'
    osc1.frequency.setValueAtTime(hz, now)
    osc2.frequency.setValueAtTime(hz * 2, now)
    osc3.frequency.setValueAtTime(hz * 3, now)
    osc2.detune.setValueAtTime(2.5, now) // subtle acoustic string warmth

    // Soft felt hammer onset (16ms) with lush natural acoustic decay
    g1.gain.setValueAtTime(0.0001, now)
    g1.gain.linearRampToValueAtTime(gain, now + 0.018)
    g1.gain.exponentialRampToValueAtTime(gain * 0.42, now + 0.45)
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    // 2nd harmonic blooms briefly on attack then melts into fundamental
    const h2 = gain * (0.14 + bright * 0.16)
    g2.gain.setValueAtTime(0.0001, now)
    g2.gain.linearRampToValueAtTime(h2, now + 0.014)
    g2.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(duration * 0.52, 1.35))

    // 3rd harmonic crystalline sparkle (ultra-short, silky)
    const h3 = gain * (0.04 + bright * 0.08)
    g3.gain.setValueAtTime(0.0001, now)
    g3.gain.linearRampToValueAtTime(h3, now + 0.009)
    g3.gain.exponentialRampToValueAtTime(0.0001, now + 0.36)

    voiceFilter.type = 'lowpass'
    voiceFilter.frequency.setValueAtTime(Math.min(5200, hz * (4.2 + bright * 3.5)), now)
    voiceFilter.frequency.exponentialRampToValueAtTime(Math.max(650, hz * 2.1), now + duration * 0.7)

    panner.pan.setValueAtTime(Math.max(-0.7, Math.min(0.7, pan)), now)
    voiceOut.gain.value = 1

    osc1.connect(g1).connect(voiceFilter)
    osc2.connect(g2).connect(voiceFilter)
    osc3.connect(g3).connect(voiceFilter)
    voiceFilter.connect(panner).connect(voiceOut)
    voiceOut.connect(masterTone)
    voiceOut.connect(reverbSend)
    voiceOut.connect(delaySend)

    activeTails.add(osc1)
    activeTails.add(osc2)
    activeTails.add(osc3)

    const stopAt = now + duration + 0.08
    osc1.onended = () => {
      activeTails.delete(osc1); activeTails.delete(osc2); activeTails.delete(osc3)
      osc1.disconnect(); osc2.disconnect(); osc3.disconnect()
      g1.disconnect(); g2.disconnect(); g3.disconnect()
      voiceFilter.disconnect(); panner.disconnect(); voiceOut.disconnect()
    }
    osc1.start(now); osc2.start(now); osc3.start(now)
    osc1.stop(stopAt); osc2.stop(stopAt); osc3.stop(stopAt)

    emitVisualNote(hz, Math.min(1, gain / 0.24), tint)
  }

  // Luminous staggered arpeggio bloom for scene arrivals & awakening
  function playArpeggio(notes: number[], spacingMs = 115, gain = 0.20, bright = 0.65, tint = 0.25) {
    notes.forEach((hz, idx) => {
      const pan = notes.length > 1 ? -0.45 + (idx / (notes.length - 1)) * 0.9 : 0
      schedule(() => {
        playFeltNote(hz, 3.6 + idx * 0.25, gain * (0.9 + idx * 0.05), pan, idx % 2 === 0 ? tint : -tint, bright)
      }, idx * spacingMs)
    })
  }

  // Soft poetic felt-piano & celesta motif generator synced to scene & physics
  const noteTimer = setInterval(() => {
    if (closed || ctx.state !== 'running' || !current) return
    if (current.phase === 'question' || current.gathered || current.closing) return

    const nowMs = Date.now()
    const mode = activePhysics?.mode ?? 'calm'
    const tension = activePhysics?.tension ?? 0.75
    const baseMs = mode === 'tremor' ? 1380 : mode === 'crystalline' ? 1620 : mode === 'tidal' ? 2050 : 2350
    // Gentle rubato phrasing (slight musical breathing at end of every 4-note phrase)
    const rubato = stepIndex % 4 === 0 ? 420 : 0
    if (nowMs - lastNoteTime < baseMs + rubato) return
    lastNoteTime = nowMs

    const scale = SCENE_SCALES[current.phase]
    const pattern = PHRASE_PATTERNS[patternIndex % PHRASE_PATTERNS.length]
    const scaleIdx = pattern[stepIndex % pattern.length] % scale.length
    stepIndex++
    if (stepIndex % pattern.length === 0) patternIndex++

    // Occasionally add a delicate upper-octave celesta sparkle on strong phrase beats
    const freq = scale[scaleIdx]
    const pan = Math.sin(stepIndex * 1.15) * 0.46
    const bright = mode === 'crystalline' ? 0.78 : mode === 'tremor' ? 0.55 : mode === 'tidal' ? 0.42 : 0.35
    const tint = mode === 'tremor' ? 0.5 : mode === 'crystalline' ? -0.45 : (stepIndex % 2 === 0 ? 0.32 : -0.28)
    const vel = 0.14 + Math.min(0.08, tension * 0.06)

    playFeltNote(freq, mode === 'crystalline' ? 4.0 : 3.4, vel, pan, tint, bright)

    // Delicate fifth/octave echo ornament on every 4th note for extra magic
    if (stepIndex % 4 === 2 && mode !== 'tremor') {
      schedule(() => {
        playFeltNote(freq * 1.5, 2.8, vel * 0.42, -pan * 0.8, -tint, 0.72)
      }, 240)
    }
  }, 320)

  return {
    ctx,
    enter(next: SoundScene) {
      if (closed) return
      const previous = current
      current = next
      band = -1
      const now = ctx.currentTime

      if (next.closing) {
        if (!previous?.closing) glide(master.gain, 0, now, 2.5)
        return
      }

      const table = next.tense && (next.phase === 'birth' || next.phase === 'death') ? CHORDS_TENSE : CHORDS_DEFAULT
      const [f0, f1, f2, f3, volume] = table[next.phase]
      const freqs = [f0, f1, f2, f3]
      padVoices.forEach((v, i) => {
        if (previous) {
          glide(v.a.frequency, freqs[i], now, 1.8 + i * 0.25)
          glide(v.b.frequency, freqs[i], now, 1.8 + i * 0.25)
        } else {
          v.a.frequency.setValueAtTime(freqs[i], now)
          v.b.frequency.setValueAtTime(freqs[i], now)
        }
      })

      if (next.phase !== 'rewind') {
        if (next.phase === 'question') {
          master.gain.cancelScheduledValues(now)
          master.gain.setValueAtTime(0, now)
        } else {
          glide(master.gain, next.gathered ? volume * 0.52 : volume, now, next.gathered ? 1.8 : 0.9)
        }
      }

      // Musical arrival chimes for key story thresholds (zero slide-whistles!)
      if (previous?.phase === 'birth' && !previous.entered && next.entered) {
        playArpeggio([261.63, 329.63, 392.00, 587.33], 110, 0.19, 0.65, 0.35)
      }
      if (previous && previous.phase !== 'rebirth' && next.phase === 'rebirth') {
        playArpeggio([261.63, 329.63, 392.00, 493.88, 659.25], 130, 0.21, 0.80, -0.35)
      }
    },

    setPhysics(physics: SemanticPhysics | null) {
      if (closed) return
      activePhysics = physics
      const now = ctx.currentTime
      const baseCut =
        physics?.mode === 'crystalline' ? 980
        : physics?.mode === 'tremor' ? 760
        : physics?.mode === 'tidal' ? 620
        : 520
      glide(padFilter.frequency, baseCut + (physics ? physics.tension * 120 : 0), now, 1.4)
    },

    count(remaining: number, total: number) {
      if (closed || current?.phase !== 'rewind') return
      const nextBand = Math.ceil(12 * Math.min(1, remaining / Math.max(1, total)) ** 0.5)
      if (nextBand === band) return
      band = nextBand
      const now = ctx.currentTime
      if (band === 0) {
        master.gain.cancelScheduledValues(now)
        master.gain.setValueAtTime(0, now)
      } else {
        glide(master.gain, CHORDS_DEFAULT.rewind[4] * (band / 12), now, 0.14)
        // Subtle descending crystalline tick on final bands
        if (band <= 6 && ctx.state === 'running') {
          const tickFreq = SCENE_SCALES.rewind[Math.min(SCENE_SCALES.rewind.length - 1, band)]
          playFeltNote(tickFreq, 1.4, 0.085, (band % 2 === 0 ? -0.25 : 0.25), 0.2, 0.7)
        }
      }
    },

    // Musical harmonic lock feedback: opens shimmering stereo warmth on alignment,
    // chimes a radiant harmonic bell when locked in resonance — never harsh detuned buzzing!
    tune(consonance: number, staticLoad: number, toneInterval = 1.45) {
      if (closed || current?.phase !== 'waiting') return
      const now = ctx.currentTime
      const targetCut = 380 + consonance * 1350 - staticLoad * 180
      glide(padFilter.frequency, Math.max(260, targetCut), now, 0.16)
      glide(master.gain, CHORDS_DEFAULT.waiting[4] * (0.72 + consonance * 0.48), now, 0.16)

      // Gently lift the airy upper voice into harmonic purity as you align
      const harmonicHz = Math.max(240, Math.min(587.33, 220 * toneInterval * (1 + (1 - consonance) * 0.018)))
      glide(padVoices[3].a.frequency, harmonicHz, now, 0.18)
      glide(padVoices[3].b.frequency, harmonicHz, now, 0.18)

      // Crystalline alignment shimmer pings when inside sweet spot
      const nowMs = Date.now()
      if (consonance >= 0.74 && nowMs - lastTunePing > 620) {
        lastTunePing = nowMs
        const bellHz = consonance > 0.9 ? 659.25 : 587.33
        playFeltNote(bellHz, 2.2, 0.13 + consonance * 0.06, (Math.random() - 0.5) * 0.5, -0.4, 0.85)
      }
    },

    // Cinematic crystalline fracture: warm soft sub-heart thump + delicate glass chime shimmer
    fracture() {
      if (closed || ctx.state !== 'running') return
      const now = ctx.currentTime

      // Soft warm felt sub-pulse (never a harsh buzzer)
      const sub = ctx.createOscillator()
      const subGain = ctx.createGain()
      sub.type = 'sine'
      sub.frequency.setValueAtTime(92, now)
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.28)
      subGain.gain.setValueAtTime(0.0001, now)
      subGain.gain.linearRampToValueAtTime(0.24, now + 0.015)
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42)
      sub.connect(subGain).connect(masterTone)
      subGain.connect(reverbSend)
      activeTails.add(sub)
      sub.onended = () => { activeTails.delete(sub); sub.disconnect(); subGain.disconnect() }
      sub.start(now)
      sub.stop(now + 0.45)

      // Delicate bittersweet crystalline minor-second glass shimmer (Eb5 + E5)
      playFeltNote(622.25, 2.4, 0.14, -0.35, 0.65, 0.9)
      schedule(() => playFeltNote(587.33, 2.6, 0.12, 0.35, 0.55, 0.8), 65)
      emitVisualNote(622.25, 0.85, 0.7)
    },

    // Radiant ascending Lydian glass-harp bloom when clicking Play
    awaken() {
      if (closed) return
      playArpeggio([261.63, 329.63, 392.00, 493.88, 587.33], 105, 0.20, 0.78, 0.32)
    },

    // Delicate signature crystal-harp chord when selecting a Mood Sphere
    moodChime(mood: 'thread' | 'shell' | 'ember' | 'leaf' | null) {
      if (closed || ctx.state !== 'running') return
      const intervals: Record<string, number[]> = {
        thread: [392.00, 587.33, 659.25], // warm golden G-D-E
        shell:  [329.63, 493.88, 659.25], // dreamy lavender E-B-E
        ember:  [293.66, 440.00, 523.25], // glowing amber D-A-C
        leaf:   [349.23, 523.25, 659.25], // airy mint F-C-E
        reset:  [261.63, 392.00]
      }
      playArpeggio(intervals[mood ?? 'reset'], 72, 0.16, 0.82, mood === 'ember' ? 0.45 : -0.35)
    },

    async close(immediate = false) {
      if (closed) return
      closed = true
      clearInterval(noteTimer)
      for (const id of timeouts) clearTimeout(id)
      timeouts.clear()
      if (!immediate && ctx.state === 'running') {
        glide(master.gain, 0, ctx.currentTime, 0.06)
        await new Promise(resolve => setTimeout(resolve, 70))
      }
      lfo.stop()
      for (const v of padVoices) {
        try { v.a.stop(); v.b.stop() } catch { /* already stopped */ }
      }
      for (const osc of activeTails) {
        try { osc.stop() } catch { /* already stopped */ }
      }
      activeTails.clear()
      padFilter.disconnect()
      padGain.disconnect()
      reverbSend.disconnect()
      reverb.disconnect()
      reverbFilter.disconnect()
      reverbReturn.disconnect()
      delaySend.disconnect()
      delayL.disconnect()
      delayR.disconnect()
      delayFilter.disconnect()
      delayFb.disconnect()
      panL.disconnect()
      panR.disconnect()
      masterTone.disconnect()
      comp.disconnect()
      master.disconnect()
      if (ctx.state !== 'closed') await ctx.close()
    }
  }
}
