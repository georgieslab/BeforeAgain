import type { CSSProperties } from 'react'
import type { Language, Motif } from '../shared/story'
import { copy } from './copy'
import { deriveSeedTint } from './echo'

const atmosphereHint: Record<Language, Record<Motif, string>> = {
  en: {
    thread: 'Golden thread · wider harmonic listening',
    shell: 'Listening shell · deeper acoustic resonance',
    ember: 'Last ember · sharper seam tension',
    leaf: 'Wandering leaf · gentler collapse wind'
  },
  de: {
    thread: 'Goldener Faden · weiter harmonischer Klang',
    shell: 'Lauschende Schale · tiefere akustische Resonanz',
    ember: 'Letzte Glut · schärfere Nahtspannung',
    leaf: 'Wanderndes Blatt · sanfterer Rücklauf'
  }
}

export function StartPage({
  eyebrow,
  title,
  lead,
  playLabel,
  onPlay,
  language,
  wokeSignature = null,
  selectedMotif
}: {
  eyebrow: string
  title: [string, string] | string[]
  lead: string
  playLabel: string
  onPlay: () => void
  language: Language
  wokeSignature?: string | null
  selectedMotif: Motif | null
}) {
  const style = wokeSignature
    ? { '--wake-hue': `${deriveSeedTint(wokeSignature)}deg` } as CSSProperties
    : undefined
  return (
    <section className="start-page" aria-label={playLabel} style={style}>
      <div className="eyebrow">
        <span className="signal-line" aria-hidden="true" />
        {eyebrow}
      </div>
      <h1 className="start-title">
        {title[0]}
        <br />
        <em>{title[1]}</em>
      </h1>
      <p className="intro start-lead">{lead}</p>
      <div className="start-actions">
        {wokeSignature && <p className="woke-here" aria-label={copy[language].wokeHereAria}>{copy[language].wokeHere}</p>}
        {selectedMotif && (
          <p className="motif-palette-hint" role="status">
            {atmosphereHint[language][selectedMotif]}
          </p>
        )}
        <button type="button" className="primary play-trigger" onClick={onPlay}>
          <span className="play-trigger-head">
            <span className="play-junction" aria-hidden="true" />
            <span className="play-trigger-label">{playLabel}</span>
          </span>
          <svg className="button-weave" viewBox="0 0 132 52" preserveAspectRatio="none" aria-hidden="true">
            <path d="m0 52 29-16 22 7 25-16 20 1 36-20M9 52l24-9 18 0 26-7 19-8 36-10M26 52l13-4 12-5 22-3 27-3 32-11M51 52l22-12 15 4 12-7 32-4M29 36l4 7 6 5m12-5 5-13 20-3 1 9 11 8m8-16 6-11 30-14m-30 14-26 10-7-12 33 2m-46 13 13-15 19-9 14 11 16-17M0 48l29-12 27-6 13-15"/>
          </svg>
          <svg className="play-sigil" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect className="sigil-frame" x="6" y="6" width="12" height="12" rx="1.4" transform="rotate(45 12 12)" />
            <path className="sigil-arrow" d="M8.5 12h6.5m-2.6-2.6L15 12l-2.6 2.6" />
          </svg>
        </button>
      </div>
    </section>
  )
}
