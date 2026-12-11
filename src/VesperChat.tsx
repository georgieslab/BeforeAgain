import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  demoOracleCompanion,
  isOracleCompanion,
  type CompanionTurn,
  type Language,
  type Motif
} from '../shared/story'
import type { Phase } from './membraneSurface'
import { Icon } from './Icons'

type VesperCopy = {
  name: string
  role: string
  listening: string
  thinking: string
  placeholder: string
  send: string
  close: string
  greeting: string
  prompts: Record<Phase, [string, string]>
}

const vesperCopy: Record<Language, VesperCopy> = {
  en: {
    name: 'Vesper',
    role: 'Keeper of the Seam',
    listening: 'Listening',
    thinking: 'Vesper is listening…',
    placeholder: 'Speak to Vesper…',
    send: 'Send',
    close: 'Close',
    greeting: 'I listen from the far side of the seam. Ask what lingers here, or tell me what you are carrying.',
    prompts: {
      birth: ['Who are you, Vesper?', 'What is the seam?'],
      death: ['What should I carry?', 'Why choose only one detail?'],
      rewind: ['Why is time unwinding?', 'How do I hold the core?'],
      question: ['What word survives?', 'Does a single word matter?'],
      waiting: ['What am I tuning?', 'How do anchors work?'],
      rebirth: ['What stays in the next life?', 'Who are you, Vesper?']
    }
  },
  de: {
    name: 'Vesper',
    role: 'Hüter der Naht',
    listening: 'Lauscht',
    thinking: 'Vesper lauscht…',
    placeholder: 'Sprich mit Vesper…',
    send: 'Senden',
    close: 'Schließen',
    greeting: 'Ich lausche von der anderen Seite der Naht. Frag, was hier verweilt, oder erzähl mir, was du trägst.',
    prompts: {
      birth: ['Wer bist du, Vesper?', 'Was ist diese Naht?'],
      death: ['Was soll ich mitnehmen?', 'Warum nur ein Detail?'],
      rewind: ['Warum läuft die Zeit zurück?', 'Wie halte ich den Kern?'],
      question: ['Welches Wort bleibt?', 'Zählt ein einziges Wort?'],
      waiting: ['Was stimme ich hier?', 'Wozu dienen die Anker?'],
      rebirth: ['Was bleibt im nächsten Leben?', 'Wer bist du, Vesper?']
    }
  }
}

export function VesperChat({
  open,
  language,
  phase,
  daysLived,
  stance,
  word,
  anchorsRemaining,
  motif,
  onClose
}: {
  open: boolean
  language: Language
  phase: Phase
  daysLived?: number
  stance?: string
  word?: string
  anchorsRemaining?: number
  motif?: Motif
  onClose: () => void
}) {
  const vc = vesperCopy[language]
  const [turns, setTurns] = useState<CompanionTurn[]>(() => [
    { role: 'vesper', text: vc.greeting }
  ])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTurns(prev => (prev.length === 1 && prev[0].role === 'vesper'
      ? [{ role: 'vesper', text: vesperCopy[language].greeting }]
      : prev))
  }, [language])

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [turns, sending, open])

  async function sendText(raw: string) {
    const clean = raw.trim().slice(0, 280)
    if (!clean || sending) return
    const nextTurns: CompanionTurn[] = [...turns, { role: 'player', text: clean }]
    setTurns(nextTurns)
    setDraft('')
    setSending(true)

    const input = {
      stage: 'companion' as const,
      language,
      message: clean,
      history: nextTurns.slice(-6),
      phase,
      daysLived,
      stance: stance || undefined,
      word: word || undefined,
      anchorsRemaining,
      motif
    }

    let reply = demoOracleCompanion(input).reply
    try {
      const res = await fetch('/api/oracle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(18000)
      })
      if (res.ok) {
        const body = await res.json()
        if (isOracleCompanion(body)) reply = body.reply
      }
    } catch {
      // Offline fallback already populated
    }

    setTurns(prev => [...prev, { role: 'vesper', text: reply }])
    setSending(false)
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void sendText(draft)
  }

  if (!open) return null

  const quickPrompts = vc.prompts[phase]

  return (
    <aside className="vesper-drawer" role="dialog" aria-label={`${vc.name} — ${vc.role}`}>
      <header className="vesper-header">
        <div className="vesper-identity">
          <span className="vesper-avatar" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="24" height="24" fill="none">
              <path d="M14 3L23 14L14 25L5 14Z" stroke="#a2eaf4" strokeWidth="1.3" fill="rgba(162,234,244,0.08)" />
              <circle cx="14" cy="14" r="2.8" fill="#f4de9c" />
            </svg>
          </span>
          <div className="vesper-meta">
            <span className="vesper-name">{vc.name}</span>
            <span className="vesper-role">
              <span className="vesper-dot" aria-hidden="true" />
              {vc.role}
            </span>
          </div>
        </div>
        <button type="button" className="vesper-close" onClick={onClose} aria-label={vc.close} title={vc.close}>
          <Icon name="cross" size={14} />
        </button>
      </header>

      <div className="vesper-messages" ref={listRef} aria-live="polite">
        {turns.map((turn, idx) => (
          <div key={idx} className={'vesper-msg msg-' + turn.role}>
            {turn.role === 'vesper' && <span className="msg-sender">{vc.name}</span>}
            <p>{turn.text}</p>
          </div>
        ))}
        {sending && (
          <div className="vesper-msg msg-vesper msg-thinking">
            <span className="msg-sender">{vc.name}</span>
            <p>{vc.thinking}</p>
          </div>
        )}
      </div>

      {turns.length <= 2 && !sending && (
        <div className="vesper-prompts">
          {quickPrompts.map((prompt, i) => (
            <button key={i} type="button" className="vesper-chip" onClick={() => void sendText(prompt)}>
              {prompt}
            </button>
          ))}
        </div>
      )}

      <form className="vesper-form" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          className="vesper-input"
          value={draft}
          maxLength={280}
          placeholder={vc.placeholder}
          aria-label={vc.placeholder}
          onChange={e => setDraft(e.target.value)}
        />
        <button type="submit" className="vesper-send" disabled={sending || !draft.trim()}>
          {vc.send}
        </button>
      </form>
    </aside>
  )
}
