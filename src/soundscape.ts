import type { SemanticPhysics } from '../shared/story'
import type { Phase } from './membraneSurface'

export type SoundScene = { phase: Phase; entered: boolean; gathered: boolean; closing?: boolean; tense?: boolean }
export type MusicNote = { id: number; freq: number; intensity: number; tint: number }

type Triad = [number, number, number, number]
const TRIADS_DEFAULT: Triad[] = [
  [110.0, 164.81, 246.94, .19],
  [98.0, 146.83, 220.00, .15],
  [87.31, 130.81, 196.00, .15],
  [110.0, 164.81, 220.00, 0],
  [110.0, 164.81, 261.63, .16],
  [130.81, 196.0, 293.70, .20]
]
const TRIADS_TENSE: Triad[] = [
  [110.0, 164.81, 246.94, .19],
  [92.50, 110.00, 164.81, .15],
  [87.31, 130.81, 196.00, .15],
  [110.0, 164.81, 220.00, 0],
  [110.0, 164.81, 261.63, .16],
  [130.81, 196.0, 293.70, .20]
]
const phaseIndex: Record<Phase, number> = { birth: 0, death: 1, rewind: 2, question: 3, waiting: 4, rebirth: 5 }

// Velvet felt glass-piano modal voicings
const scales: Record<'calm' | 'tidal' | 'crystalline' | 'tremor', number[]> = {
  calm:        [220.0, 261.63, 329.63, 392.0, 493.88, 523.25],
  tidal:       [196.0, 246.94, 293.66, 369.99, 440.0, 493.88],
  crystalline: [261.63, 329.63, 392.0, 493.88, 587.33, 659.25],
  tremor:      [220.0, 246.94, 293.66, 349.23, 440.0, 466.16]
}

function glide(param: AudioParam, value: number, now: number, duration: number) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now)
  else {
    const current = param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(current, now)
  }
  param.linearRampToValueAtTime(value, now + duration)
}

export function createSoundscape(ctx: AudioContext, onNote?: (note: MusicNote) => void) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  const padFilter = ctx.createBiquadFilter()
  padFilter.type = 'lowpass'
  padFilter.frequency.value = 480
  padFilter.Q.value = 0.45
  padFilter.connect(master)

  // Warm nocturnal velvet tape echo tail routed inside master
  const delay = ctx.createDelay(1.0)
  delay.delayTime.value = 0.38
  const echoFilter = ctx.createBiquadFilter()
  echoFilter.type = 'lowpass'
  echoFilter.frequency.value = 720
  const echoFeedback = ctx.createGain()
  echoFeedback.gain.value = 0.34
  const echoSend = ctx.createGain()
  echoSend.gain.value = 0.32
  delay.connect(echoFilter)
  echoFilter.connect(echoSend).connect(master)
  echoFilter.connect(echoFeedback).connect(delay)

  function carrier(volume: number, type: OscillatorType = 'sine', detune = 0) {
    const voice = ctx.createOscillator(), level = ctx.createGain()
    voice.type = type
    voice.detune.value = detune
    level.gain.value = volume
    voice.connect(level).connect(padFilter)
    voice.start()
    return voice
  }

  const low = carrier(.48, 'sine', -3)
  const mid = carrier(.32, 'sine', 4)
  const upper = carrier(.22, 'triangle', -6)
  const tails = new Map<OscillatorNode, GainNode>()
  let current: SoundScene | undefined
  let activePhysics: SemanticPhysics | null = null
  let band = -1, closed = false, stepIndex = 0, lastNoteTime = 0, noteId = 0

  function emitVisualNote(freq: number, intensity: number, tint: number) {
    if (closed || !onNote) return
    onNote({ id: ++noteId, freq, intensity, tint })
  }

  function resonance(hz: number, end: number, length: number, strength: number, type: OscillatorType = 'sine') {
    if (closed) return
    const now = ctx.currentTime
    const voice = ctx.createOscillator(), envelope = ctx.createGain()
    voice.type = type
    voice.frequency.setValueAtTime(hz, now)
    voice.frequency.exponentialRampToValueAtTime(Math.max(20, end), now + length)
    envelope.gain.setValueAtTime(0, now)
    envelope.gain.linearRampToValueAtTime(strength, now + .14)
    envelope.gain.exponentialRampToValueAtTime(.0001, now + length)
    voice.connect(envelope).connect(master)
    envelope.connect(delay)
    tails.set(voice, envelope)
    voice.onended = () => { tails.delete(voice); voice.disconnect(); envelope.disconnect() }
    voice.start(now); voice.stop(now + length + .04)
  }

  // Velvet felt glass-piano note: rounded onset, warm sub-fifth undertone, echo bloom
  function chimeNote(hz: number, duration = 3.2, gain = 0.21, tint = 0.2) {
    if (closed || current?.closing || ctx.state !== 'running') return
    if (current?.phase === 'question') return
    const now = ctx.currentTime
    const voice = ctx.createOscillator(), warmth = ctx.createOscillator()
    const env = ctx.createGain(), wGain = ctx.createGain()
    voice.type = 'sine'
    warmth.type = 'triangle'
    voice.frequency.setValueAtTime(hz, now)
    warmth.frequency.setValueAtTime(hz * 0.75, now) // gentle fourth below for rounded velvet body
    wGain.gain.value = 0.16
    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(gain, now + 0.068)
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    voice.connect(env)
    warmth.connect(wGain).connect(env)
    env.connect(master)
    env.connect(delay)
    tails.set(voice, env)
    voice.onended = () => {
      tails.delete(voice)
      voice.disconnect(); warmth.disconnect(); wGain.disconnect(); env.disconnect()
    }
    voice.start(now); warmth.start(now)
    voice.stop(now + duration + 0.06); warmth.stop(now + duration + 0.06)
    emitVisualNote(hz, Math.min(1, gain / 0.25), tint)
  }

  // Gentle ambient felt-piano phrase scheduler synchronized to Claude physics
  const noteTimer = setInterval(() => {
    if (closed || ctx.state !== 'running' || !current) return
    if (current.phase === 'question' || current.gathered || current.closing) return
    const nowMs = Date.now()
    const mode = activePhysics?.mode ?? 'calm'
    const tension = activePhysics?.tension ?? 0.75
    const intervalMs = mode === 'tremor' ? 1450 : mode === 'crystalline' ? 1750 : mode === 'tidal' ? 2150 : 2550
    if (nowMs - lastNoteTime < intervalMs) return
    lastNoteTime = nowMs

    const pool = scales[mode]
    const idx = (stepIndex * 3 + (mode === 'tidal' ? 2 : 1)) % pool.length
    stepIndex++
    const freq = pool[idx] * (current.phase === 'death' ? 0.89 : 1)
    const tint = mode === 'tremor' ? 0.55 : mode === 'crystalline' ? -0.45 : ((idx % 2 === 0) ? 0.35 : -0.25)
    chimeNote(freq, mode === 'crystalline' ? 3.4 : 2.9, 0.14 + Math.min(0.10, tension * 0.07), tint)
  }, 450)

  return {
    ctx,
    enter(next: SoundScene) {
      if (closed) return
      const previous = current
      current = next; band = -1
      const now = ctx.currentTime
      if (next.closing) {
        if (!previous?.closing) glide(master.gain, 0, now, 2.5)
        return
      }
      for (const [voice, envelope] of tails) {
        glide(envelope.gain, 0, now, .08); voice.stop(now + .09)
      }
      const triads = next.tense && (next.phase === 'birth' || next.phase === 'death') ? TRIADS_TENSE : TRIADS_DEFAULT
      const [base, fifth, octave, volume] = triads[phaseIndex[next.phase]]
      if (previous) {
        glide(low.frequency, base, now, 1.2)
        glide(mid.frequency, fifth, now, 1.5)
        glide(upper.frequency, octave, now, 1.8)
      } else {
        low.frequency.setValueAtTime(base, now)
        mid.frequency.setValueAtTime(fifth, now)
        upper.frequency.setValueAtTime(octave, now)
      }
      if (next.phase !== 'rewind') {
        if (next.phase === 'question') {
          master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(0, now)
        } else glide(master.gain, next.gathered ? volume * .42 : volume, now, next.gathered ? 1.8 : .75)
      }
      if (previous?.phase === 'birth' && !previous.entered && next.entered) {
        resonance(146.83, 110, 2.0, .42)
        chimeNote(329.63, 3.2, .22, 0.4)
      }
      if (previous && previous.phase !== 'rebirth' && next.phase === 'rebirth') {
        resonance(261.63, 293.66, 3.0, .44)
        chimeNote(523.25, 3.5, .24, -0.3)
      }
    },
    setPhysics(physics: SemanticPhysics | null) {
      if (closed) return
      activePhysics = physics
      const now = ctx.currentTime
      const cutoff = physics?.mode === 'crystalline' ? 880 : physics?.mode === 'tremor' ? 680 : physics?.mode === 'tidal' ? 560 : 460
      glide(padFilter.frequency, cutoff + (physics ? physics.tension * 110 : 0), now, 1.2)
    },
    // Follow the rendered numbers, including skips and the shorter
    // reduced-motion version. The visual choreography owns the timebase.
    count(remaining: number, total: number) {
      if (closed || current?.phase !== 'rewind') return
      const nextBand = Math.ceil(12 * Math.min(1, remaining / Math.max(1, total)) ** .5)
      if (nextBand === band) return
      band = nextBand
      const now = ctx.currentTime
      if (band === 0) {
        master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(0, now)
      } else glide(master.gain, TRIADS_DEFAULT[phaseIndex.rewind][3] * band / 12, now, .13)
    },
    tune(consonance: number, staticLoad: number, toneInterval = 1.45) {
      if (closed || current?.phase !== 'waiting') return
      const now = ctx.currentTime
      const targetBase = 146.83 * toneInterval
      const targetUpper = targetBase + (1 - consonance) * 32 + staticLoad * 22
      glide(upper.frequency, targetUpper, now, .14)
      glide(master.gain, TRIADS_DEFAULT[phaseIndex.waiting][3] * (0.75 + consonance * 0.65), now, .14)
    },
    fracture() {
      if (closed) return
      resonance(164.81, 82.41, 0.9, 0.44, 'triangle')
      emitVisualNote(164.81, 0.85, 0.7)
    },
    awaken() {
      if (closed) return
      resonance(110, 220, 2.6, 0.38)
      chimeNote(329.63, 3.2, 0.24, 0.35)
      setTimeout(() => chimeNote(440.0, 3.4, 0.20, -0.35), 480)
    },
    async close(immediate = false) {
      if (closed) return
      closed = true
      clearInterval(noteTimer)
      if (!immediate && ctx.state === 'running') {
        glide(master.gain, 0, ctx.currentTime, .045)
        await new Promise(resolve => setTimeout(resolve, 55))
      }
      low.stop(); mid.stop(); upper.stop()
      for (const voice of tails.keys()) voice.stop()
      padFilter.disconnect()
      delay.disconnect()
      echoFilter.disconnect()
      echoFeedback.disconnect()
      echoSend.disconnect()
      master.disconnect()
      if (ctx.state !== 'closed') await ctx.close()
    }
  }
}
