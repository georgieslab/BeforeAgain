import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react'
import { Icon } from './Icons'
import { copy } from './copy'
import type { Language, Motif, SemanticPhysics } from '../shared/story'
import { createSoundscape, type MusicNote, type SoundScene } from './soundscape'

export type AmbienceHandle = { startFromGesture: () => void; playMoodChime: (mood: Motif | null) => void }

export const Ambience = forwardRef<AmbienceHandle, SoundScene & {
  language: Language
  started?: boolean
  days: number
  stage: RefObject<HTMLElement | null>
  rewindStartedAt?: number | null
  slips?: number
  tuning?: { consonance: number; staticLoad: number } | null
  physics?: SemanticPhysics | null
  tense?: boolean
  onMusicState?: (state: { active: boolean; note: MusicNote | null }) => void
}>(function Ambience({ language, phase, started = true, entered, gathered, closing = false, days, stage, rewindStartedAt, slips = 0, tuning, physics, tense = false, onMusicState }, ref) {
  const [on, setOn] = useState(false)
  const sound = useRef<ReturnType<typeof createSoundscape> | null>(null)
  const userMuted = useRef(false)
  const busy = useRef(false)
  const awakened = useRef(false)
  const lastSlips = useRef(slips)
  const onMusicRef = useRef(onMusicState)
  onMusicRef.current = onMusicState
  useEffect(() => () => {
    const engine = sound.current
    sound.current = null
    void engine?.close(true)
  }, [])

  useEffect(() => {
    onMusicRef.current?.({ active: on && phase !== 'question' && !closing, note: null })
  }, [on, phase, closing])

  async function enable() {
    if (sound.current || busy.current) return
    busy.current = true
    try {
      const engine = createSoundscape(new AudioContext(), note => {
        onMusicRef.current?.({ active: true, note })
      })
      sound.current = engine
      await engine.ctx.resume()
      if (sound.current === engine) {
        engine.enter({ phase, entered, gathered, closing, tense })
        if (physics) engine.setPhysics(physics)
        setOn(true)
      }
    } catch {
      const engine = sound.current
      sound.current = null; setOn(false)
      await engine?.close(true)
    } finally { busy.current = false }
  }

  useImperativeHandle(ref, () => ({
    startFromGesture() {
      if (!userMuted.current && !sound.current) {
        void enable()
      }
    },
    playMoodChime(mood: Motif | null) {
      sound.current?.moodChime(mood)
    }
  }))

  useEffect(() => {
    if (!started) { awakened.current = false; return }
    if (on && !awakened.current) {
      awakened.current = true
      sound.current?.awaken()
    }
  }, [started, on])

  useEffect(() => {
    if (on && sound.current) sound.current.setPhysics(physics ?? null)
  }, [on, physics])

  useEffect(() => {
    if (slips > lastSlips.current && on) sound.current?.fracture()
    lastSlips.current = slips
  }, [slips, on])

  useEffect(() => {
    if (on && tuning && phase === 'waiting') sound.current?.tune(tuning.consonance, tuning.staticLoad, physics?.toneInterval ?? 1.45)
  }, [on, tuning, phase, physics])

  useEffect(() => {
    const engine = sound.current
    if (!on || !engine) return
    engine.enter({ phase, entered, gathered, closing, tense })
    if (phase !== 'rewind') return
    if (rewindStartedAt == null) { engine.count(0, days); return }
    const number = stage.current?.querySelector('.counter-number')
    if (!number) { engine.count(0, days); return }
    const followCount = () => engine.count(Number(number.textContent?.replace(/\D/g, '')), days)
    followCount()
    const observer = new MutationObserver(followCount)
    observer.observe(number, { childList: true, characterData: true, subtree: true })
    return () => observer.disconnect()
  }, [on, phase, entered, gathered, closing, tense, days, stage, rewindStartedAt])

  useEffect(() => {
    if (!on) return
    const visibility = () => {
      const ctx = sound.current?.ctx
      if (!ctx || ctx.state === 'closed') return
      void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {})
    }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [on])

  async function toggle() {
    if (busy.current) return
    busy.current = true
    try {
      if (sound.current) {
        userMuted.current = true
        const engine = sound.current
        sound.current = null; setOn(false)
        await engine.close()
      } else {
        userMuted.current = false
        const engine = createSoundscape(new AudioContext(), note => {
          onMusicRef.current?.({ active: true, note })
        })
        sound.current = engine
        await engine.ctx.resume()
        if (sound.current === engine) {
          engine.enter({ phase, entered, gathered, closing, tense })
          if (physics) engine.setPhysics(physics)
          setOn(true)
        }
      }
    } catch {
      const engine = sound.current
      sound.current = null; setOn(false)
      await engine?.close(true)
    } finally { busy.current = false }
  }
  const label = copy[language][on ? 'audioOn' : 'audioOff']
  return <button className="audio" aria-label={label} title={label} aria-pressed={on} onClick={toggle}>
    <Icon name={on ? 'sound' : 'muted'} size={19}/>
    <span className="audio-switch" aria-hidden="true">
      <span className="audio-thumb">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.5 2.5v8.2" />
          <path d="M10.5 2.5c1.8.3 3 1.4 3 3" />
          <circle cx="7.8" cy="11.4" r="2.3" fill="currentColor" stroke="none" />
        </svg>
      </span>
    </span>
  </button>
})
