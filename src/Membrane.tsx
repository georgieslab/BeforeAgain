import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { motifs, type Language, type Motif, type Motion } from '../shared/story'
import { copy } from './copy'
import { MOTIF_PATHS } from './echo'
import { mountSurface, type MembraneState } from './membraneSurface'

export type AttunementSigil = {
  axes: number[]
  density: number
  coherency: 'clear' | 'plain' | 'strained'
}

const shortMoodLabel: Record<Language, Record<Motif, string>> = {
  en: { thread: 'Thread', shell: 'Shell', ember: 'Ember', leaf: 'Leaf' },
  de: { thread: 'Faden', shell: 'Schale', ember: 'Glut', leaf: 'Blatt' }
}

function Membrane({ phase, booting, started, awakeningAt, rewindStartedAt, closingAt, entered, gathered, edits, previewDays, dateProgress, stroke, days, echo, quiescent, seamAperture, tuning, physics, claudePulse, musicOn, musicNote, mood = null, motion = 'drift', attunementSigil = null, wakeHue, motifHue, language = 'en', onSelectMood, children }: MembraneState & {
  motion?: Motion; attunementSigil?: AttunementSigil | null; wakeHue?: number; motifHue?: number; language?: Language; onSelectMood?: (mood: Motif | null) => void; children?: ReactNode
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof mountSurface>>(undefined)
  useEffect(() => {
    renderer.current = mountSurface(canvas.current!)
    return () => { renderer.current?.dispose(); renderer.current = undefined }
  }, [])
  useEffect(() => {
    renderer.current?.update({ phase, booting, started, awakeningAt, rewindStartedAt, closingAt, entered, gathered, edits, previewDays, dateProgress, stroke, days, echo, quiescent, seamAperture, tuning, physics, claudePulse, musicOn, musicNote, mood })
  }, [phase, booting, started, awakeningAt, rewindStartedAt, closingAt, entered, gathered, edits, previewDays, dateProgress, stroke, days, echo, quiescent, seamAperture, tuning, physics, claudePulse, musicOn, musicNote, mood])

  const density = Math.max(0, Math.min(1, attunementSigil?.density ?? 0))
  const points = attunementSigil?.axes.map((axis, index) => {
    const angle = (index * 60 - 90) * Math.PI / 180
    const radius = Math.max(0, Math.min(1, axis)) * 40
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, angle }
  })
  const wakeActive = wakeHue != null && wakeHue !== 0 && !started
  const motifActive = motifHue != null && motifHue !== 0
  const fieldStyle: CSSProperties = {
    ...(wakeActive ? { '--wake-hue': `${wakeHue}deg` } : {}),
    ...(motifActive ? { '--motif-hue': `${motifHue}deg` } : {})
  } as CSSProperties
  return <div
    className={'membrane-field motion-' + motion + (quiescent ? ' quiescent' : '')}
    data-wake={wakeActive ? 'true' : undefined}
    data-motif={motifActive ? 'true' : undefined}
    data-started={started ? 'true' : undefined}
    style={Object.keys(fieldStyle).length > 0 ? fieldStyle : undefined}
  >
    <canvas ref={canvas} className="membrane-surface" aria-hidden="true"/>
    {!started && !booting && onSelectMood && (
      <div className="mood-orbs" role="radiogroup" aria-label={copy[language].motifPalette}>
        <span className="mood-orbit-guide" aria-hidden="true" />
        {motifs.map(m => {
          const selected = mood === m
          return (
            <div key={m} className={'mood-orb-track mood-track-' + m}>
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                aria-pressed={selected}
                className={'mood-orb mood-orb-' + m + (selected ? ' mood-orb-active' : '')}
                aria-label={copy[language].motif[m]}
                title={copy[language].motif[m]}
                onClick={() => onSelectMood(selected ? null : m)}
              >
                <span className="mood-orb-sphere" aria-hidden="true">
                  <svg viewBox="0 0 50 50" fill="none"><path d={MOTIF_PATHS[m]} /></svg>
                </span>
                <span className="mood-orb-tag">{shortMoodLabel[language][m]}</span>
              </button>
            </div>
          )
        })}
      </div>
    )}
    {phase === 'rebirth' && (!gathered || attunementSigil) && <div className="encounter">
      {gathered && attunementSigil && points && (
        <svg
          viewBox="-50 -50 100 100"
          className="attunement-sigil"
          aria-hidden="true"
          style={{ opacity: Math.max(0.14, Math.min(0.42, 0.42 * density ** 3)) }}
        >
          <polygon
            points={points.map(point => `${point.x.toFixed(3)},${point.y.toFixed(3)}`).join(' ')}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="0.4"
          />
          <circle r="2.2" fill="currentColor" />
          {points.map((point, index) => (
            <line
              key={index}
              className="attunement-axis-tick"
              x1={Math.cos(point.angle) * 44}
              y1={Math.sin(point.angle) * 44}
              x2={Math.cos(point.angle) * 48}
              y2={Math.sin(point.angle) * 48}
              stroke="currentColor"
              strokeWidth="0.35"
            />
          ))}
        </svg>
      )}
      {!gathered && children}
    </div>}
  </div>
}

export default memo(Membrane)
