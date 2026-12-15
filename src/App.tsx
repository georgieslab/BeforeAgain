import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  demoOracleBargain,
  demoOracleBargainJudge,
  demoOracleBirth,
  demoOracleCollapse,
  demoOracleCrossing,
  demoOracleEvaluate,
  demoOracleQuestion,
  demoOracleSlip,
  demoOraclePrelude,
  demoOracleMutate,
  demoReading,
  computeCoherency,
  seamAxisValue,
  defaultPhysics,
  daysBetween,
  gradeWord,
  motifDelta,
  motifs,
  isOracleBargain,
  isOracleBargainJudge,
  isOracleBirth,
  isOracleCollapse,
  isOracleCrossing,
  isOracleEvaluate,
  isOracleQuestion,
  isOracleSlip,
  isOraclePrelude,
  isOracleMutate,
  applyMutation,
  pickMutation,
  isStory,
  localDateString,
  singleWord,
  type Language,
  type Motif,
  type MutationPreset,
  type OracleMutateInput,
  type OracleBargainJudgeResponse,
  type OracleCrossingResponse,
  type OracleRemainsResponse,
  type Reading,
  type SemanticPhysics
} from '../shared/story'
import Membrane, { type AttunementSigil } from './Membrane'
import { AWAKENING_DURATION_MS, SCENE_ONE_REVEAL_MS, type ClaudeMood, type ClaudePulse, type MembraneStroke, type Phase } from './membraneSurface'
import { DateEntry } from './DateEntry'
import { CollapseOfTime } from './CollapseOfTime'
import { Ambience, type AmbienceHandle } from './Ambience'
import type { MusicNote } from './soundscape'
import { Icon } from './Icons'
import { ActionButton } from './ActionButton'
import { Anchors } from './Anchors'
import { SeamPuzzle } from './SeamPuzzle'
import { HarmonicLockPuzzle } from './HarmonicLockPuzzle'
import { copy } from './copy'
import { StartPage } from './StartPage'
import { ClosingPage } from './ClosingPage'
import { BOOT_DURATION_MS, Loader } from './Loader'
import { deriveEcho, deriveMotifTint, deriveSeedSignature, deriveSeedTint, MOTIF_PATHS, wordHashShort } from './echo'
import { ConstellationView } from './ConstellationView'
import { VesperChat } from './VesperChat'
import { parsePairKey, type JourneyState } from './constellation'
import './passage.css'

const phases = ['birth', 'death', 'rewind', 'question', 'waiting', 'rebirth'] as const
function wordTint(word: string) {
  let hash = 17
  for (const char of word.trim().normalize('NFC').toLowerCase()) hash = (Math.imul(hash, 31) + char.codePointAt(0)!) >>> 0
  return word.trim() ? (hash % 37) - 18 : 0
}
function read(key: string) {
  try {
    const current = localStorage.getItem('before-again.' + key)
    if (current !== null) return key === 'seed' && !/^[0-9a-f]{12}$/.test(current) ? null : current
    // Carry first-prototype saves across the rename.
    const legacyKey = 'between-lives.' + key
    const saved = localStorage.getItem(legacyKey)
    if (key === 'seed' && (saved === null || !/^[0-9a-f]{12}$/.test(saved))) return null
    if (saved !== null) {
      localStorage.setItem('before-again.' + key, saved)
      localStorage.removeItem(legacyKey)
    }
    return saved
  } catch { return null }
}
function save(key: string, value: string) { try { localStorage.setItem('before-again.' + key, value) } catch { /* Private browsing can disable storage. */ } }
const MOTIF_IDS = motifs
function readMotifs(): Motif[] {
  try {
    const raw = read('motifs')
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((m): m is Motif => MOTIF_IDS.includes(m as Motif))
      .filter((m, i, all) => all.indexOf(m) === i)
      .slice(0, 4)
  } catch { return [] }
}
function saveMotifs(motifIds: Motif[]) {
  save('motifs', JSON.stringify(motifIds.slice(0, 4)))
}
function readWeaves(): string[] {
  try {
    const raw = read('weaves')
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((key): key is string => typeof key === 'string' && parsePairKey(key) !== null)
      .filter((key, index, all) => all.indexOf(key) === index)
      .slice(0, 24)
  } catch { return [] }
}
function saveWeaves(weaves: string[]) {
  save('weaves', JSON.stringify(weaves.slice(0, 24)))
}
function readWords(): string[] {
  try {
    const raw = read('words')
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((hash): hash is string =>
      typeof hash === 'string' && /^[0-9a-f]{8}$/.test(hash)
    ).slice(0, 32)
  } catch { return [] }
}
function saveWords(words: string[]) {
  save('words', JSON.stringify(words.slice(0, 32)))
}
const wokeSignature = read('seed')
const wokeHue = wokeSignature ? deriveSeedTint(wokeSignature) : 0

function formatSpanMeta(birthDate: string, days: number, language: Language) {
  const t = copy[language]
  if (days <= 0) return `${t.today} · ${t.dayZero}`
  const [y, m, d] = birthDate.split('-').map(Number)
  const parsed = y && m && d ? new Date(y, m - 1, d) : null
  const formattedDate = parsed
    ? new Intl.DateTimeFormat(language, { day: '2-digit', month: 'short', year: 'numeric' }).format(parsed)
    : birthDate
  const yrs = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(days / 365.2425)
  return `${formattedDate} → ${t.today} · ${yrs} ${t.yearsUnit}`
}

function DayCount({ days, birthDate, reverse, language, title }: { days: number; birthDate?: string; reverse: boolean; language: Language; title: string }) {
  const [value, setValue] = useState(reverse ? days : 0)
  const [speed, setSpeed] = useState(0)
  const [growth, setGrowth] = useState(0)
  const [barProgress, setBarProgress] = useState(0)
  const [landedPulse, setLandedPulse] = useState(0)
  const [landed, setLanded] = useState(false)

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const duration = reverse ? 3900 : 2550
    const start = performance.now()
    let frame = 0

    function draw(now: number) {
      if (media.matches) {
        setValue(reverse ? 0 : days)
        setSpeed(0)
        setGrowth(1)
        setBarProgress(1)
        setLandedPulse(0)
        setLanded(true)
        return
      }
      const elapsed = now - start
      if (reverse) {
        const p = Math.min(1, elapsed / duration)
        setValue(Math.round(days * (1 - p) ** 2))
        if (p < 1) frame = requestAnimationFrame(draw)
        return
      }

      const p = Math.min(1, elapsed / duration)
      // Asymmetric S-curve surge: deliberate start -> rapid middle accumulation -> dramatic slow settle into exact days
      const ease = p < 0.22
        ? (p / 0.22) ** 2 * 0.03
        : 0.03 + 0.97 * (1 - (1 - (p - 0.22) / 0.78) ** 4.2)
      setValue(p >= 1 ? days : Math.round(days * ease))
      setGrowth(p)
      setBarProgress(ease)

      // Normalized kinetic speed peaks during the middle surge (~0.35 -> 0.55)
      const velocity = p < 0.22 ? (p / 0.22) * 0.25 : Math.sin(Math.PI * Math.min(1, (p - 0.22) / 0.68)) ** 1.4
      setSpeed(p >= 0.96 ? 0 : velocity)

      // Arrival flare upon locking onto exact days total (2.55s -> 3.3s)
      if (elapsed >= duration) {
        setLanded(true)
        const post = (elapsed - duration) / 750
        if (post < 1) {
          const flare = Math.exp(-3.6 * post) * Math.sin(Math.PI * Math.min(1, post * 2.2))
          setLandedPulse(Math.max(0, flare))
          frame = requestAnimationFrame(draw)
          return
        }
        setLandedPulse(0)
        return
      }
      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [reverse, days])

  const format = new Intl.NumberFormat(language)
  const scale = landedPulse > 0.01
    ? 1 + 0.085 * landedPulse
    : 0.84 + 0.16 * (1 - (1 - growth) ** 2.4)

  return (
    <>
      <h1 className="counter">
        <span className="counter-name">{title}</span>
        <span
          aria-hidden="true"
          className={'counter-number counter-grow' + (speed > 0.25 ? ' counter-blur' : '') + (landedPulse > 0.05 ? ' counter-pulse' : '') + (landed ? ' counter-landed' : '')}
          style={{
            display: 'inline-block',
            transform: `scale(${scale.toFixed(3)})`,
            filter: speed > 0.18 ? `blur(${(speed * 0.65).toFixed(2)}px)` : undefined,
            textShadow: landedPulse > 0.02
              ? `0 0 ${(landedPulse * 28).toFixed(1)}px rgba(162,234,244,${(landedPulse * 0.95).toFixed(2)}), 0 0 ${(landedPulse * 46).toFixed(1)}px rgba(154,125,243,${(landedPulse * 0.65).toFixed(2)})`
              : speed > 0.12
              ? `0 -3px 10px rgba(162,234,244,${(speed * 0.45).toFixed(2)}), 0 3px 10px rgba(154,125,243,${(speed * 0.4).toFixed(2)})`
              : undefined,
            opacity: 0.55 + 0.45 * Math.min(1, growth * 2.2)
          }}
        >
          {format.format(value)}
        </span>
        <span className="sr">{format.format(reverse ? 0 : days)}</span>
      </h1>
      {!reverse && (
        <div className="day-horizon" data-landed={landed ? 'true' : undefined}>
          <div className="day-horizon-track" aria-hidden="true">
            <span className="day-horizon-fill" style={{ transform: `scaleX(${Math.max(0.01, barProgress).toFixed(4)})` }} />
            <span
              className="day-horizon-head"
              style={{
                left: `${(barProgress * 100).toFixed(2)}%`,
                opacity: landed ? 0.22 + landedPulse * 0.78 : 0.92,
                transform: `translate(-50%, -50%) scale(${(1 + landedPulse * 0.9).toFixed(2)})`
              }}
            />
          </div>
          {birthDate && <p className="day-span-meta">{formatSpanMeta(birthDate, days, language)}</p>}
        </div>
      )}
    </>
  )
}

function Fragment({ motif, label, onTouch }: { motif: Motif; label: string; onTouch: () => void }) {
  return <button type="button" className={'fragment fragment-' + motif} aria-label={label} title={label} onClick={onTouch}>
    <span className="fragment-glyph" aria-hidden="true">
      <svg viewBox="0 0 48 48"><path d={MOTIF_PATHS[motif]} fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
    </span>
    <span className="fragment-cue">{label}</span>
  </button>
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => read('language') === 'de' ? 'de' : 'en')
  const [phase, setPhase] = useState<Phase>('birth')
  const [departing, setDeparting] = useState<Phase | null>(null)
  const crossing = useRef<ReturnType<typeof setTimeout> | null>(null)
  const passTo = useCallback((next: Phase) => {
    const finish = () => { crossing.current = null; setDeparting(null); setPhase(next) }
    // A second activation advances immediately. Rewind itself owns both
    // its clock and its completion callback.
    if (crossing.current !== null) {
      clearTimeout(crossing.current); finish(); return
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return }
    setDeparting(next)
    crossing.current = setTimeout(finish, 300)
  }, [])
  useEffect(() => () => { if (crossing.current !== null) clearTimeout(crossing.current) }, [])
  const [booted, setBooted] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [started, setStarted] = useState(false)
  const [awakeningAt, setAwakeningAt] = useState<number | null>(null)
  const [prelude, setPrelude] = useState<{ lines: string[]; source: 'demo' | 'claude'; lang: Language } | null>(null)
  const [preludeDismissed, setPreludeDismissed] = useState(false)
  const [mutation, setMutation] = useState<{
    whisper: string
    preset: MutationPreset
    source: 'demo' | 'claude'
    lang: Language
  } | null>(null)
  const mutationAppliedRef = useRef(false)
  const mutationRequestRef = useRef('')
  const birthPhysicsRef = useRef<SemanticPhysics | null>(null)
  const holdTheLineRef = useRef(false)
  const [bestAttunement, setBestAttunement] = useState<number>(() => {
    const value = parseInt(read('attunement') || '0', 10)
    return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0
  })
  const awakening = awakeningAt !== null
  const [birth, setBirth] = useState<{ date: string; days: number } | null>(null)
  const [datePreview, setDatePreview] = useState<{ days: number | null; parts: number }>({ days: null, parts: 0 })
  const [dateEdits, setDateEdits] = useState(0)
  const [dateStroke, setDateStroke] = useState<MembraneStroke | null>(null)
  const [wordStroke, setWordStroke] = useState<MembraneStroke | null>(null)
  const [word, setWord] = useState('')
  const [knownWords, setKnownWords] = useState<string[]>(() => readWords())
  const [error, setError] = useState(false)
  const [reading, setReading] = useState<Reading | null>(null)
  const [unlockedMotifs, setUnlockedMotifs] = useState<Motif[]>(() => readMotifs())
  const [selectedMotif, setSelectedMotif] = useState<Motif | null>(null)
  const [knownWeaves, setKnownWeaves] = useState<string[]>(() => readWeaves())
  const [epigramSeen, setEpigramSeen] = useState(() => read('epigramSeen') === '1')
  const [opened, setOpened] = useState(false)
  const [showRemains, setShowRemains] = useState(false)
  const [vesperOpen, setVesperOpen] = useState(false)
  const [closingAt, setClosingAt] = useState<number | null>(null)
  const showClosing = closingAt !== null
  const [collected, setCollected] = useState(() => Math.max(0, parseInt(read('fragments') || '0', 10) || 0))

  // Game state: 3 Resonance Anchors, 3 Puzzles, Interactive Oracle
  const [anchors, setAnchors] = useState(3)
  const [slips, setSlips] = useState(0)
  const [justFractured, setJustFractured] = useState(false)
  const [voidDissolved, setVoidDissolved] = useState(false)

  const [seamActive, setSeamActive] = useState(false)
  const [seamAperture, setSeamAperture] = useState(0)
  const [seamClean, setSeamClean] = useState<boolean | undefined>(undefined)
  const [holdTheLine, setHoldTheLine] = useState(false)
  holdTheLineRef.current = holdTheLine

  const [birthReflection, setBirthReflection] = useState<{ text: string; source: 'demo' | 'claude'; lang: Language } | null>(null)
  const [oracleCrossing, setOracleCrossing] = useState<(OracleCrossingResponse & { lang: Language }) | null>(null)
  const [oracleStance, setOracleStance] = useState<string | null>(null)
  const [collapseData, setCollapseData] = useState<{ memories: string[]; physics: SemanticPhysics; lang: Language } | null>(null)
  const [semanticPhysics, setSemanticPhysics] = useState<SemanticPhysics | null>(null)
  const [claudePulse, setClaudePulse] = useState<ClaudePulse | null>(null)
  const [musicState, setMusicState] = useState<{ active: boolean; note: MusicNote | null }>({ active: false, note: null })
  const [slipWhisper, setSlipWhisper] = useState<{ text: string; lang: Language } | null>(null)
  const [bargainUsed, setBargainUsed] = useState(false)
  const [bargainRecord, setBargainRecord] = useState<{ question: string; answer: string; reply: string; spared: boolean } | null>(null)
  const [remainsReport, setRemainsReport] = useState<(OracleRemainsResponse & { lang: Language }) | null>(null)
  const [bargain, setBargain] = useState<{
    puzzle: 'seam' | 'collapse' | 'harmonic'
    question: string | null
    lang: Language
    answer: string
    error: boolean
    judging: boolean
    result: OracleBargainJudgeResponse | null
  } | null>(null)

  const [collapseAttempt, setCollapseAttempt] = useState(0)
  const [collapseStability, setCollapseStability] = useState<number>()
  const [rewindStartedAt, setRewindStartedAt] = useState<number | null>(null)

  const [tuneState, setTuneState] = useState<{ consonance: number; staticLoad: number } | null>(null)
  const [tunePeak, setTunePeak] = useState(0)
  const [tuneAttempt, setTuneAttempt] = useState(0)
  const [tuneComplete, setTuneComplete] = useState(false)
  const [riddle, setRiddle] = useState<string>(() => copy[language].questionNote)
  const [riddleLang, setRiddleLang] = useState<Language>(language)
  const [evaluateVerdict, setEvaluateVerdict] = useState<string | null>(null)
  const [wokeHere, setWokeHere] = useState(false)

  const anchorsRef = useRef(anchors)
  anchorsRef.current = anchors
  const slipsRef = useRef(slips)
  slipsRef.current = slips
  const bargainUsedRef = useRef(bargainUsed)
  bargainUsedRef.current = bargainUsed
  const busy = useRef(false)
  const storyRequest = useRef<AbortController | null>(null)
  const passage = useRef(0)
  const activePhase = useRef(phase)
  activePhase.current = phase
  const langRef = useRef(language)
  langRef.current = language
  const rewindRunning = useRef(false)
  const collapseRequest = useRef(0)
  const questionRequest = useRef(0)
  const evaluateRequest = useRef(0)
  const ambienceRef = useRef<AmbienceHandle>(null)
  const sceneFocus = useRef<HTMLElement>(null)
  const decisionFocus = useRef<HTMLDivElement>(null)
  const preludeDismissedRef = useRef(false)
  const preludeAutoDismissRef = useRef<number | null>(null)
  const preludeOverlayRef = useRef<HTMLDivElement>(null)
  const initial = useRef(true)
  const t = copy[language]
  const step = phases.indexOf(phase)

  const echo = useMemo(() => deriveEcho(word), [word])
  const motifHue = deriveMotifTint(selectedMotif)
  const currentWordHash = singleWord(word) ? wordHashShort(word) : ''
  const recallMatch = currentWordHash !== '' && knownWords.includes(currentWordHash)
  const sigil = useMemo<AttunementSigil>(() => {
    const clamp = (value: number) => Math.max(0, Math.min(1, value))
    const axes = [
      clamp(anchors / 3),
      clamp(1 - slips / 5),
      seamAxisValue(seamClean, slips),
      clamp(collapseStability ?? 0.5),
      clamp(tuneState?.consonance ?? (phase === 'rebirth' ? tunePeak : 0.5)),
      opened && reading ? 1 : 0.5
    ]
    const density = axes.reduce((sum, value) => sum + value, 0) / axes.length
    const coherency = computeCoherency({ holdTheLine, anchors, slips, density })
    return { axes, density, coherency }
  }, [holdTheLine, anchors, slips, seamClean, collapseStability, tuneState, tunePeak, opened, reading, phase])
  const journey = useMemo<JourneyState>(() => ({
    daysLived: birth?.days ?? null,
    crossed: phase !== 'birth' || !!birth,
    singular: phase === 'question' || phase === 'waiting' || phase === 'rebirth',
    word: singleWord(word) || (phase === 'waiting' || phase === 'rebirth' ? word.trim() : null),
    echo,
    listened: phase === 'rebirth',
    motif: reading?.story.motif ?? null,
    narrative: reading?.story.narrative ?? null,
    seed: reading?.story.seed ?? null,
    readingSource: reading?.source,
    opened,
    anchorsRemaining: anchors,
    slips,
    oracleStance,
    collapseStability,
    birthReflection: birthReflection?.lang === language ? birthReflection.text : null,
    crossingPrompt: oracleCrossing?.lang === language ? oracleCrossing.prompt : null,
    collapseMemories: collapseData?.lang === language ? collapseData.memories : null,
    wordRiddle: riddle,
    bargainRecord,
    physics: semanticPhysics
  }), [birth, phase, word, echo, reading, opened, anchors, slips, oracleStance, collapseStability, birthReflection, oracleCrossing, collapseData, riddle, bargainRecord, semanticPhysics, language])

  useEffect(() => {
    const motif = reading?.story.motif
    if (!motif) return
    setUnlockedMotifs(prev => {
      if (prev.includes(motif)) return prev
      const next = [...prev, motif].slice(0, 4)
      saveMotifs(next)
      return next
    })
  }, [reading?.story.motif])

  function recordWeave(pairKey: string) {
    if (parsePairKey(pairKey) === null) return
    setKnownWeaves(prev => {
      if (prev.includes(pairKey)) return prev
      const next = [...prev, pairKey].slice(-24)
      saveWeaves(next)
      return next
    })
  }

  function markEpigramSeen() {
    setEpigramSeen(true)
    save('epigramSeen', '1')
  }

  async function postOracle<T>(
    payload: Record<string, unknown>,
    validate: (raw: unknown) => raw is T,
    fallback: () => T & { source: 'demo' | 'claude' },
    timeoutMs = 20000
  ): Promise<T & { source: 'demo' | 'claude' }> {
    try {
      const res = await fetch('/api/oracle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs)
      })
      if (!res.ok) throw Error()
      const body = await res.json()
      if (!['demo', 'claude'].includes(body.source) || !validate(body)) throw Error()
      return body as T & { source: 'demo' | 'claude' }
    } catch {
      return fallback()
    }
  }

  const fireClaudePulse = useCallback((mood: ClaudeMood) => {
    setClaudePulse({ id: performance.now(), mood })
  }, [])
  const lastRecallHash = useRef('')

  useEffect(() => {
    if (!recallMatch || currentWordHash === lastRecallHash.current) return
    lastRecallHash.current = currentWordHash
    fireClaudePulse('recall')
  }, [recallMatch, currentWordHash, fireClaudePulse])

  useEffect(() => {
    if (!opened || !reading) return
    const current = Math.round(sigil.density * 100)
    if (current > bestAttunement) {
      setBestAttunement(current)
      save('attunement', String(current))
    }
  }, [opened, reading, sigil.density, bestAttunement])

  const fetchMutateOracle = useCallback(async (targetLang: Language = language) => {
    const currentPassage = passage.current
    const requestKey = `${currentPassage}:${targetLang}`
    if (mutationRequestRef.current === requestKey) return
    mutationRequestRef.current = requestKey
    const preset = pickMutation({
      hasSeed: !!wokeSignature,
      seedFlavor: wokeSignature ? deriveSeedTint(wokeSignature) : 0,
      bestAttunement,
      motif: selectedMotif
    })
    const demoWhisper = targetLang === 'de' ? preset.whisperDe : preset.whisperEn
    if (!mutationAppliedRef.current) {
      setSemanticPhysics(previous => applyMutation(previous ?? defaultPhysics, preset))
      mutationAppliedRef.current = true
    }
    setMutation({ whisper: demoWhisper, preset, source: 'demo', lang: targetLang })
    const input: OracleMutateInput = {
      stage: 'mutate',
      language: targetLang,
      hasSeed: !!wokeSignature,
      seedFlavor: wokeSignature ? deriveSeedTint(wokeSignature) : 0,
      bestAttunement,
      motif: selectedMotif,
      field: preset.field,
      delta: preset.delta,
      demoWhisper
    }
    const response = await postOracle(input, isOracleMutate, () => demoOracleMutate(input), 8000)
    if (passage.current !== currentPassage || activePhase.current !== 'birth' || response.source !== 'claude') return
    setMutation(previous => previous && previous.lang === targetLang
      ? { ...previous, whisper: response.whisper, source: 'claude' }
      : previous
    )
  }, [language, bestAttunement, selectedMotif])

  const fetchBirthOracle = useCallback(async (days: number, targetLang: Language = language) => {
    const currentPassage = passage.current
    const input = { stage: 'birth' as const, language: targetLang, daysLived: days }
    const res = await postOracle(input, isOracleBirth, () => demoOracleBirth(input))
    if (passage.current !== currentPassage || activePhase.current !== 'birth') return
    setBirthReflection({ text: res.reflection, source: res.source === 'claude' ? 'claude' : 'demo', lang: targetLang })
    if (res.physics) {
      if (!birthPhysicsRef.current) birthPhysicsRef.current = res.physics
      if (!mutationAppliedRef.current && !holdTheLineRef.current) {
        setSemanticPhysics(res.physics)
      }
      fireClaudePulse(res.physics.mode)
    } else {
      fireClaudePulse('calm')
    }
    void fetchMutateOracle(targetLang)
  }, [language, fireClaudePulse, fetchMutateOracle])

  const fetchSlipOracle = useCallback(async (
    puzzle: 'seam' | 'collapse' | 'harmonic',
    currentAnchors: number,
    currentSlips: number,
    targetLang: Language = language
  ) => {
    const currentPassage = passage.current
    const input = {
      stage: 'slip' as const,
      language: targetLang,
      puzzle,
      anchorsRemaining: currentAnchors,
      slips: currentSlips,
      stance: oracleStance || undefined,
      word: singleWord(word) || undefined
    }
    const res = await postOracle(input, isOracleSlip, () => demoOracleSlip(input), 15000)
    if (passage.current !== currentPassage || activePhase.current !==
      (puzzle === 'seam' ? 'birth' : puzzle === 'collapse' ? 'rewind' : 'waiting') ||
      anchorsRef.current !== currentAnchors || slipsRef.current !== currentSlips) return
    setSlipWhisper({ text: res.whisper, lang: targetLang })
    setSemanticPhysics(prev => ({
      mode: 'tremor',
      tension: Math.min(1.4, (prev?.tension ?? 0.9) + 0.25),
      driftScale: prev?.driftScale ?? 1.15,
      resonanceWindow: prev?.resonanceWindow ?? 0.22,
      toneInterval: prev?.toneInterval ?? 1.35
    }))
    fireClaudePulse('slip')
  }, [language, oracleStance, word, fireClaudePulse])

  const fetchBargainOracle = useCallback(async (puzzle: 'seam' | 'collapse' | 'harmonic', targetLang: Language = language) => {
    if (!birth) return
    const currentPassage = passage.current
    const input = {
      stage: 'bargain' as const,
      language: targetLang,
      daysLived: birth.days,
      puzzle,
      stance: oracleStance || undefined,
      word: singleWord(word) || undefined
    }
    const res = await postOracle(input, isOracleBargain, () => demoOracleBargain(input), 20000)
    if (passage.current !== currentPassage) return
    setBargain(b => b ? { ...b, question: res.question, lang: targetLang } : null)
    fireClaudePulse('bargain')
  }, [birth, language, oracleStance, word, fireClaudePulse])

  const fractureAnchor = useCallback((puzzle: 'seam' | 'collapse' | 'harmonic') => {
    if (anchorsRef.current <= 0) return
    const nextSlips = slipsRef.current + 1
    slipsRef.current = nextSlips
    setSlips(nextSlips)
    setJustFractured(true)
    setTimeout(() => setJustFractured(false), 900)
    const nextAnchors = Math.max(0, anchorsRef.current - 1)
    anchorsRef.current = nextAnchors
    setAnchors(nextAnchors)
    if (nextAnchors > 0) {
      void fetchSlipOracle(puzzle, nextAnchors, nextSlips, language)
      return
    }
    if (!bargainUsedRef.current) {
      bargainUsedRef.current = true
      setBargainUsed(true)
      setSlipWhisper(null)
      setBargain({
        puzzle,
        question: null,
        lang: language,
        answer: '',
        error: false,
        judging: false,
        result: null
      })
      void fetchBargainOracle(puzzle, language)
      return
    }
    setSlipWhisper(null)
    setVoidDissolved(true)
  }, [fetchSlipOracle, fetchBargainOracle, language])

  const fetchCrossingOracle = useCallback(async (days: number, currentAnchors: number, currentSlips: number, targetLang: Language = language) => {
    const currentPassage = passage.current
    const crossingInput = {
      stage: 'crossing' as const,
      language: targetLang,
      daysLived: days,
      anchorsRemaining: currentAnchors,
      slips: currentSlips,
      ...(collected >= 5 ? { signal: 'louder' as const } : {})
    }
    const res = await postOracle(crossingInput, isOracleCrossing, () => demoOracleCrossing(crossingInput))
    if (passage.current !== currentPassage || (activePhase.current !== 'birth' && activePhase.current !== 'death')) return
    const crossing = crossingInput.signal && res.source === 'demo'
      ? demoOracleCrossing(crossingInput)
      : res
    setOracleCrossing({ ...(crossing as OracleCrossingResponse), lang: targetLang })
    if (res.physics) {
      setSemanticPhysics(res.physics)
      fireClaudePulse(res.physics.mode)
    }
  }, [language, collected, fireClaudePulse])

  const fetchCollapseOracle = useCallback(async (days: number, stance: string, currentAnchors: number, targetLang: Language = language) => {
    const currentPassage = passage.current
    const request = ++collapseRequest.current
    const input = { stage: 'collapse' as const, language: targetLang, daysLived: days, stance, anchorsRemaining: currentAnchors }
    const authored = demoOracleCollapse(input)
    setCollapseData({ memories: authored.memories, physics: authored.physics, lang: targetLang })
    if (rewindRunning.current) return
    const res = await postOracle(input, isOracleCollapse, () => authored)
    if (passage.current !== currentPassage || request !== collapseRequest.current || rewindRunning.current ||
      (activePhase.current !== 'death' && activePhase.current !== 'rewind')) return
    setCollapseData({ memories: res.memories, physics: res.physics, lang: targetLang })
    setSemanticPhysics(res.physics)
    fireClaudePulse(res.physics.mode)
  }, [language, fireClaudePulse])

  const fetchQuestionOracle = useCallback(async (
    days: number,
    stance: string,
    currentAnchors: number,
    currentSlips: number,
    stability: number | undefined,
    targetLang: Language = langRef.current
  ) => {
    const currentPassage = passage.current
    const request = ++questionRequest.current
    const input = {
      stage: 'question' as const,
      language: targetLang,
      daysLived: days,
      anchorsRemaining: currentAnchors,
      slips: currentSlips,
      stance,
      collapseStability: stability
    }
    let failed = false
    const res = await postOracle(input, isOracleQuestion, () => {
      failed = true
      return demoOracleQuestion(input)
    })
    if (passage.current !== currentPassage || request !== questionRequest.current || activePhase.current !== 'question') return
    if (!failed) {
      setRiddle(res.riddle)
      setRiddleLang(targetLang)
      if (res.physics) {
        setSemanticPhysics(res.physics)
        fireClaudePulse(res.physics.mode)
      }
    }
  }, [fireClaudePulse])

  useEffect(() => {
    if (phase !== 'question' || !birth || !oracleStance) return
    void fetchQuestionOracle(birth.days, oracleStance, anchorsRef.current, slipsRef.current, collapseStability, langRef.current)
  }, [phase, birth, oracleStance, collapseStability, fetchQuestionOracle])

  useEffect(() => { document.documentElement.lang = language; save('language', language) }, [language])

  // Re-fetch Interactive Oracle responses if the player switches EN <-> DE mid-scene
  useEffect(() => {
    if (!birth) return
    if (phase === 'birth' && !seamActive && birthReflection && birthReflection.lang !== language) {
      setBirthReflection(null)
      void fetchBirthOracle(birth.days, language)
    }
    if (phase === 'birth' && !seamActive && mutation && mutation.lang !== language) {
      void fetchMutateOracle(language)
    }
    if (phase === 'death' && oracleCrossing && oracleCrossing.lang !== language) {
      setOracleCrossing(null)
      void fetchCrossingOracle(birth.days, anchors, slips, language)
    }
    if (phase === 'rewind' && collapseData && collapseData.lang !== language && oracleStance) {
      void fetchCollapseOracle(birth.days, oracleStance, anchors, language)
    }
    if (phase === 'question' && riddleLang !== language && oracleStance) {
      const authored = demoOracleQuestion({
        stage: 'question',
        language,
        daysLived: birth.days,
        stance: oracleStance,
        anchorsRemaining: anchors,
        slips,
        collapseStability
      })
      setRiddle(authored.riddle)
      setRiddleLang(language)
      void fetchQuestionOracle(birth.days, oracleStance, anchors, slips, collapseStability, language)
    }
    if (bargain && bargain.lang !== language && !bargain.judging && !bargain.result) {
      void fetchBargainOracle(bargain.puzzle, language)
    }
    if (slipWhisper && slipWhisper.lang !== language) {
      setSlipWhisper(null)
    }
  }, [language, phase, birth, seamActive, birthReflection, mutation, oracleCrossing, collapseData, riddleLang, collapseStability, bargain, slipWhisper, anchors, slips, oracleStance, fetchBirthOracle, fetchMutateOracle, fetchCrossingOracle, fetchCollapseOracle, fetchQuestionOracle, fetchBargainOracle])
  useEffect(() => {
    if (!initial.current) sceneFocus.current?.focus({ preventScroll: true })
    initial.current = false
  }, [phase, birth, started, showClosing])
  const bargainOpen = bargain !== null
  useEffect(() => {
    if (bargainOpen || voidDissolved) decisionFocus.current?.focus({ preventScroll: true })
  }, [bargainOpen, voidDissolved])

  // Advance from Scene 5 (Harmonic Lock) to Scene 6 (Rebirth) once BOTH tuning & narrative resolve
  useEffect(() => {
    if (phase === 'waiting' && tuneComplete && reading && !voidDissolved) {
      setTuneState(null)
      passTo('rebirth')
      busy.current = false
    }
  }, [phase, tuneComplete, reading, voidDissolved, passTo])
  useEffect(() => () => storyRequest.current?.abort(), [])

  async function release(e: FormEvent) {
    e.preventDefault()
    if (!birth || busy.current || voidDissolved) return
    const chosen = singleWord(word)
    if (!chosen) { setError(true); return }
    const hash = wordHashShort(chosen)
    if (hash) {
      if (!knownWords.includes(hash)) lastRecallHash.current = hash
      setKnownWords(prev => {
        if (prev.includes(hash)) return prev
        const next = [hash, ...prev].slice(0, 32)
        saveWords(next)
        return next
      })
    }
    busy.current = true
    questionRequest.current += 1
    const currentPassage = passage.current
    const evalReq = ++evaluateRequest.current
    setWord(chosen)
    setTuneComplete(false)
    setReading(null)
    setSlipWhisper(null)
    setEvaluateVerdict(null)
    const localDate = localDateString()
    const days = daysBetween(birth.date, localDate)
    const currentStance = oracleStance || ''
    const currentRiddle = riddle
    const local = gradeWord(chosen, currentRiddle, currentStance)
    setSemanticPhysics(local.physics)
    fireClaudePulse(local.resonance)
    if (currentStance && currentRiddle) {
      const evalInput = {
        stage: 'evaluate' as const,
        language,
        daysLived: days,
        anchorsRemaining: anchorsRef.current,
        slips: slipsRef.current,
        stance: currentStance,
        riddle: currentRiddle,
        word: chosen
      }
      let evalFailed = false
      void postOracle(evalInput, isOracleEvaluate, () => {
        evalFailed = true
        return demoOracleEvaluate(evalInput)
      }).then(res => {
        if (passage.current !== currentPassage || evalReq !== evaluateRequest.current) return
        setSemanticPhysics(local.physics)
        if (!evalFailed && res.verdict) {
          setEvaluateVerdict(res.verdict)
        }
      })
    }
    const input = {
      language,
      birthdate: birth.date,
      daysLived: days,
      localDate,
      word: chosen,
      trace: oracleStance || undefined,
      coherency: sigil.coherency
    }
    passTo('waiting')
    const request = new AbortController()
    storyRequest.current = request
    let result: Reading
    try {
      const response = await fetch('/api/narrative', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)])
      })
      if (!response.ok) throw Error()
      const body = await response.json()
      if (!['demo', 'claude'].includes(body.source) || !isStory(body.story)) throw Error()
      result = body
    } catch { result = demoReading(input) }
    if (storyRequest.current === request) {
      storyRequest.current = null
      if (!request.signal.aborted) setReading(result)
    }
  }

  async function submitBargain(e: FormEvent) {
    e.preventDefault()
    if (!birth || !bargain || bargain.judging || bargain.result) return
    const clean = bargain.answer.trim()
    if (clean.length < 2) {
      setBargain(b => b ? { ...b, error: true } : null)
      return
    }
    setBargain(b => b ? { ...b, judging: true, error: false } : null)
    const input = {
      stage: 'bargain_judge' as const,
      language,
      daysLived: birth.days,
      question: bargain.question || '',
      answer: clean,
      stance: oracleStance || undefined,
      word: singleWord(word) || undefined
    }
    const currentPassage = passage.current
    const res = await postOracle(input, isOracleBargainJudge, () => demoOracleBargainJudge(input), 20000)
    if (passage.current !== currentPassage) return
    setBargainRecord({ question: bargain.question || '', answer: clean, reply: res.reply, spared: res.spared })
    if (res.spared) {
      anchorsRef.current = 1
      setAnchors(1)
      setSemanticPhysics({ mode: 'crystalline', tension: 0.85, driftScale: 0.92, resonanceWindow: 0.25, toneInterval: 1.5 })
      fireClaudePulse('spared')
    } else {
      fireClaudePulse('dissonant')
    }
    setBargain(b => b ? { ...b, judging: false, result: res } : null)
  }
  function gather() {
    if (opened) return
    setOpened(true); setCollected(collected + 1); save('fragments', String(collected + 1))
    requestAnimationFrame(() => sceneFocus.current?.focus({ preventScroll: true }))
  }
  useEffect(() => {
    if (booted) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const finish = () => setBooted(true)
    if (motion.matches) {
      finish()
      return
    }
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) finish()
    }
    motion.addEventListener('change', onMotionChange)
    const timer = setTimeout(finish, BOOT_DURATION_MS)
    return () => {
      clearTimeout(timer)
      motion.removeEventListener('change', onMotionChange)
    }
  }, [booted])

  useEffect(() => {
    if (awakeningAt === null) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const finish = () => {
      setStarted(true)
      setAwakeningAt(null)
    }
    if (motion.matches) {
      finish()
      return
    }
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) finish()
    }
    motion.addEventListener('change', onMotionChange)
    const elapsed = performance.now() - awakeningAt
    const revealTimer = setTimeout(() => setStarted(true), Math.max(0, SCENE_ONE_REVEAL_MS - elapsed))
    const finishTimer = setTimeout(finish, Math.max(0, AWAKENING_DURATION_MS - elapsed))
    return () => {
      clearTimeout(revealTimer)
      clearTimeout(finishTimer)
      motion.removeEventListener('change', onMotionChange)
    }
  }, [awakeningAt])

  const dismissPrelude = useCallback(() => {
    if (preludeDismissedRef.current) return
    preludeDismissedRef.current = true
    setPreludeDismissed(true)
    if (preludeAutoDismissRef.current !== null) {
      clearTimeout(preludeAutoDismissRef.current)
      preludeAutoDismissRef.current = null
    }
    sceneFocus.current?.focus({ preventScroll: true })
  }, [])

  const showPrelude =
    started &&
    phase === 'birth' &&
    !birth &&
    !seamActive &&
    prelude !== null &&
    !preludeDismissed

  useEffect(() => {
    if (!showPrelude) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    preludeAutoDismissRef.current = window.setTimeout(dismissPrelude, 4500)
    return () => {
      if (preludeAutoDismissRef.current !== null) {
        clearTimeout(preludeAutoDismissRef.current)
        preludeAutoDismissRef.current = null
      }
    }
  }, [showPrelude, dismissPrelude])

  useEffect(() => {
    if (showPrelude) preludeOverlayRef.current?.focus({ preventScroll: true })
  }, [showPrelude])

  function beginPlay() {
    if (started || awakening) return
    setSemanticPhysics(prev => motifDelta(selectedMotif, prev ?? defaultPhysics))
    ambienceRef.current?.startFromGesture()
    const lang = language
    const input = {
      stage: 'prelude' as const,
      language: lang,
      hasSeed: !!wokeSignature,
      seedFlavor: wokeSignature ? deriveSeedTint(wokeSignature) : 0,
      bestAttunement,
      motif: selectedMotif
    }
    const demo = demoOraclePrelude(input)
    setPrelude({
      lines: demo.line3 ? [demo.line1, demo.line2, demo.line3] : [demo.line1, demo.line2],
      source: 'demo',
      lang
    })
    void (async () => {
      const res = await postOracle(input, isOraclePrelude, () => demo, 5000)
      if (res.source === 'claude' && !preludeDismissedRef.current) {
        setPrelude({
          lines: res.line3 ? [res.line1, res.line2, res.line3] : [res.line1, res.line2],
          source: 'claude',
          lang
        })
      }
    })()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStarted(true)
      return
    }
    setAwakeningAt(performance.now())
  }
  function restart() {
    passage.current += 1
    storyRequest.current?.abort()
    storyRequest.current = null
    rewindRunning.current = false
    setRewindStartedAt(null)
    setAwakeningAt(null)
    setClosingAt(null)
    setPrelude(null)
    setMutation(null)
    mutationAppliedRef.current = false
    mutationRequestRef.current = ''
    birthPhysicsRef.current = null
    setPreludeDismissed(false)
    preludeDismissedRef.current = false
    if (preludeAutoDismissRef.current !== null) {
      clearTimeout(preludeAutoDismissRef.current)
      preludeAutoDismissRef.current = null
    }
    setStarted(true)
    setDateEdits(0); setDateStroke(null); setDatePreview({ days: null, parts: 0 }); setWordStroke(null); setBirth(null); setWord(''); setReading(null); setOpened(false); setError(false); setShowRemains(false)
    anchorsRef.current = 3; slipsRef.current = 0; bargainUsedRef.current = false
    setAnchors(3); setSlips(0); setJustFractured(false); setVoidDissolved(false)
    setSeamActive(false); setSeamAperture(0); setSeamClean(undefined)
    setHoldTheLine(false)
    setSelectedMotif(null)
    setBirthReflection(null); setOracleCrossing(null); setOracleStance(null); setCollapseData(null)
    setSemanticPhysics(null); setClaudePulse(null); setSlipWhisper(null)
    setBargainUsed(false); setBargainRecord(null); setRemainsReport(null); setBargain(null)
    setCollapseAttempt(0); setCollapseStability(undefined)
    questionRequest.current += 1; evaluateRequest.current += 1
    setRiddle(t.questionNote); setRiddleLang(language); setEvaluateVerdict(null)
    setTuneState(null); setTunePeak(0); setTuneAttempt(0); setTuneComplete(false); setWokeHere(false)
    lastRecallHash.current = ''
    busy.current = false
    setPhase('birth')
  }
  const handleDatePreview = useCallback((days: number | null, parts: number) => {
    setDatePreview(prev => (prev.days === days && prev.parts === parts ? prev : { days, parts }))
  }, [])
  const [isFullscreen, setIsFullscreen] = useState(false)
  const fullscreenSupported = typeof document !== 'undefined' && Boolean(
    document.fullscreenEnabled || (document as unknown as { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled
  )
  useEffect(() => {
    const sync = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null }
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement))
    }
    sync()
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])
  const toggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null
      webkitExitFullscreen?: () => Promise<void> | void
    }
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void
    }
    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen()
        else await doc.webkitExitFullscreen?.()
      } else {
        if (root.requestFullscreen) await root.requestFullscreen()
        else await root.webkitRequestFullscreen?.()
      }
    } catch {
      // Browser denied fullscreen or user exited during transition
    }
  }, [])
  const modalActive = showRemains || voidDissolved || !!bargain
  const title = (lines: string[]) => <h1>{lines[0]}<br/><em>{lines[1]}</em></h1>
  const action = (label: string, f: () => void) => <ActionButton onClick={f}>{label}</ActionButton>
  return <div className={'universe phase-' + phase} data-motif-choice={selectedMotif || undefined}>
    <div className="shell">
      <header className="topbar">
        <div className="wordmark"><img src="/membrane-mark.svg" alt="" width="40" height="36"/><span>{t.brand}</span></div>
        <div className="tools">
          {started && <Anchors count={anchors} max={3} label={t.anchorsLabel} fractured={justFractured} />}
          <a
            href="https://github.com/georgieslab/BeforeAgain"
            target="_blank"
            rel="noopener noreferrer"
            className="github-link"
            aria-label="GitHub repository"
            title="GitHub · georgieslab/BeforeAgain"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.36-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.6.69.49A10.27 10.27 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z" />
            </svg>
            <span>GitHub</span>
          </a>
          {booted && (
            <button
              type="button"
              className={'vesper-toggle' + (vesperOpen ? ' vesper-active' : '')}
              aria-pressed={vesperOpen}
              aria-label={language === 'de' ? 'Mit Vesper sprechen' : 'Speak with Vesper'}
              title={language === 'de' ? 'Vesper — Hüter der Naht' : 'Vesper — Keeper of the Seam'}
              onClick={() => setVesperOpen(open => !open)}
            >
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true">
                <path d="M10 2L17 10L10 18L3 10Z" stroke="currentColor" strokeWidth="1.4" />
                <circle cx="10" cy="10" r="2.2" fill="#f4de9c" />
              </svg>
              <span>Vesper</span>
            </button>
          )}
          <Ambience ref={ambienceRef} language={language} phase={phase} started={started || awakening} entered={!!birth} gathered={opened} closing={showClosing} days={birth?.days ?? 0} stage={sceneFocus} rewindStartedAt={rewindStartedAt} slips={slips} tuning={tuneState} physics={semanticPhysics} tense={holdTheLine} onMusicState={setMusicState} />
          {fullscreenSupported && (
            <button
              type="button"
              className={'fullscreen-toggle' + (isFullscreen ? ' fullscreen-active' : '')}
              aria-pressed={isFullscreen}
              aria-label={language === 'de'
                ? (isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren')
                : (isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen')}
              title={language === 'de'
                ? (isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren')
                : (isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen')}
              onClick={() => void toggleFullscreen()}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {isFullscreen ? (
                  <>
                    <path d="M9 4v5H4" />
                    <path d="M15 4v5h5" />
                    <path d="M9 20v-5H4" />
                    <path d="M15 20v-5h5" />
                  </>
                ) : (
                  <>
                    <path d="M4 9V4h5" />
                    <path d="M20 9V4h-5" />
                    <path d="M4 15v5h5" />
                    <path d="M20 15v5h-5" />
                  </>
                )}
              </svg>
            </button>
          )}
          <div className="languages" role="group" aria-label={t.language}>{(['en', 'de'] as const).map(lang =>
            <button key={lang} lang={lang} title={t[lang]} aria-label={t[lang]} aria-pressed={language === lang}
              disabled={(departing === 'waiting' || phase === 'waiting' || phase === 'rebirth') && language !== lang} onClick={() => setLanguage(lang)}>
              <span className="lang-flag" aria-hidden="true">
                {lang === 'en' ? (
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <clipPath id="flag-en"><circle cx="12" cy="12" r="11" /></clipPath>
                    <g clipPath="url(#flag-en)">
                      <rect width="24" height="24" fill="#1d3b7a" />
                      <path d="M0 0L24 24M24 0L0 24" stroke="#ffffff" strokeWidth="4.4" />
                      <path d="M0 0L24 24M24 0L0 24" stroke="#d93848" strokeWidth="2.1" />
                      <path d="M12 0V24M0 12H24" stroke="#ffffff" strokeWidth="6" />
                      <path d="M12 0V24M0 12H24" stroke="#d93848" strokeWidth="3.4" />
                    </g>
                    <circle cx="12" cy="12" r="10.8" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.9" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <clipPath id="flag-de"><circle cx="12" cy="12" r="11" /></clipPath>
                    <g clipPath="url(#flag-de)">
                      <rect width="24" height="8" y="0" fill="#1b1d24" />
                      <rect width="24" height="8" y="8" fill="#d93842" />
                      <rect width="24" height="8" y="16" fill="#f2c94c" />
                    </g>
                    <circle cx="12" cy="12" r="10.8" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.9" />
                  </svg>
                )}
              </span>
            </button>)}</div>
        </div>
      </header>
      <main className="stage" data-started={started ? 'true' : 'false'} data-awakening={awakening ? 'true' : undefined} data-phase={phase} data-departing={departing || undefined}
        data-claude-mode={semanticPhysics?.mode}
        data-motif-choice={selectedMotif || undefined}
        data-music={musicState.active ? 'true' : undefined}
        data-closing={showClosing ? 'true' : undefined}
        data-long-reading={!showClosing && opened && !!reading && reading.story.narrative.length + reading.story.seed.length > 320}
        data-entered={!!birth} data-gathered={opened && !showClosing} data-remains={modalActive ? 'true' : undefined}
        data-fractured={justFractured ? 'true' : undefined}
        ref={sceneFocus} tabIndex={-1} aria-label={showClosing ? t.closing.entry : started ? t.scenes[step] : t.brand}
        style={{ '--word-tint': echo.hue + 'deg', '--music-energy': String(musicState.note?.intensity ?? 0), '--attunement-hue': `${210 + sigil.density * 40}deg` } as CSSProperties}>
        <Membrane phase={phase} booting={!booted} started={started} awakeningAt={awakeningAt} rewindStartedAt={rewindStartedAt} closingAt={closingAt} entered={!!birth} gathered={opened} edits={dateEdits} previewDays={birth ? null : datePreview.days} dateProgress={birth ? 3 : datePreview.parts} stroke={phase === 'question' ? wordStroke : dateStroke} days={birth?.days} echo={echo} quiescent={modalActive} seamAperture={seamAperture} tuning={tuneState} physics={semanticPhysics} claudePulse={claudePulse} musicOn={musicState.active} musicNote={musicState.note} mood={selectedMotif} motion={reading?.story.animation} attunementSigil={sigil} wakeHue={started || awakening ? undefined : wokeHue} motifHue={motifHue} language={language} onSelectMood={next => {
          setSelectedMotif(next)
          ambienceRef.current?.playMoodChime(next)
          if (next === 'thread') fireClaudePulse('crystalline')
          else if (next === 'shell') fireClaudePulse('tidal')
          else if (next === 'ember') fireClaudePulse('tremor')
          else fireClaudePulse('calm')
        }}>
          {reading && !opened && <Fragment motif={reading.story.motif} label={t.fragment} onTouch={gather}/>}
        </Membrane>
        {!booted ? (
          <div className="boot-loader-screen">
            <Loader label={t.bootLoader} />
          </div>
        ) : !started ? (
          <StartPage
            eyebrow={t.startEyebrow}
            title={t.startTitle}
            lead={t.startLead}
            playLabel={t.play}
            onPlay={beginPlay}
            language={language}
            wokeSignature={wokeSignature}
            selectedMotif={selectedMotif}
          />
        ) : showClosing ? (
          <ClosingPage language={language} onBack={() => setClosingAt(null)} onRestart={restart} />
        ) : (
        <div className="scene-copy" inert={modalActive} key={phase + String(!!birth) + String(opened) + String(seamActive)}>
          <div className="eyebrow"><span className="signal-line"/>{t.scene} 0{step + 1}<span className="separator">/</span>{t.scenes[step]}</div>
          {phase === 'birth' && (!birth ? <>
            {title(t.title)}<p className="intro">{t.intro}</p>
            <div inert={showPrelude ? true : undefined}>
              <DateEntry language={language} onEdit={kind => {
                setDateEdits(n => n + 1)
                setDateStroke({ id: performance.now(), type: kind || 'insert' })
              }} onPreview={handleDatePreview} onBegin={(date, days) => {
                setDatePreview({ days: null, parts: 3 })
                setBirth({ date, days })
                void fetchBirthOracle(days, language)
              }}/>
            </div>
          </> : !seamActive ? (
            <>
              <DayCount days={birth.days} birthDate={birth.date} reverse={false} language={language} title={t.countTitle}/>
              <p className="intro">{t.countNote}</p>
              {birthReflection && birthReflection.lang === language && (
                <div className="birth-reflection">
                  <span className="oracle-tag">{t.oracleLabel} · {birthReflection.source === 'claude' ? 'Claude' : 'Demo'}</span>
                  <p>{birthReflection.text}</p>
                </div>
              )}
              {mutation && mutation.lang === language && (
                <p className="mutation-whisper" role="status">
                  <span className="mutation-tag">{t.mutationTag}</span>
                  {mutation.whisper}
                </p>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={holdTheLine}
                aria-label={t.holdTheLineAria}
                aria-disabled="false"
                className="hold-the-line"
                onClick={() => {
                  const next = !holdTheLine
                  setHoldTheLine(next)
                  setSemanticPhysics(next
                    ? applyMutation({
                        mode: 'crystalline',
                        tension: 1.10,
                        driftScale: 0.95,
                        resonanceWindow: 0.21,
                        toneInterval: 1.55
                      }, mutation?.preset ?? { field: 'tension', delta: 0, whisperEn: '', whisperDe: '' })
                    : (mutation ? applyMutation(birthPhysicsRef.current ?? defaultPhysics, mutation.preset) : birthPhysicsRef.current))
                }}
              >
                <span className="hold-the-line-glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><line x1="4" y1="12" x2="20" y2="12" /></svg></span>
                <span className="hold-the-line-label">{t.holdTheLine}</span>
                <span className="hold-the-line-note">{t.holdTheLineNote}</span>
              </button>
              <ActionButton variant="passing" onClick={() => setSeamActive(true)}>{t.onward}</ActionButton>
            </>
          ) : (
            <>
              <button
                type="button"
                role="switch"
                aria-checked={holdTheLine}
                aria-label={t.holdTheLineAria}
                aria-disabled="true"
                className="hold-the-line"
                disabled
              >
                <span className="hold-the-line-glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><line x1="4" y1="12" x2="20" y2="12" /></svg></span>
                <span className="hold-the-line-label">{t.holdTheLine}</span>
                <span className="hold-the-line-note">{t.holdTheLineNote}</span>
              </button>
              {slipWhisper && slipWhisper.lang === language && <p className="slip-whisper" role="status">{slipWhisper.text}</p>}
              {!bargain && !voidDissolved && <SeamPuzzle
                title={t.seamTitle}
                guide={t.seamGuide}
                strainLabel={t.seamStrain}
                failMessage={slipWhisper?.lang === language ? slipWhisper.text : t.seamFail}
                physics={semanticPhysics}
                onProgress={setSeamAperture}
                onFail={() => fractureAnchor('seam')}
                onComplete={result => {
                  setSeamClean(result?.seamClean)
                  setSeamActive(false)
                  setSeamAperture(0)
                  setSlipWhisper(null)
                  fetchCrossingOracle(birth.days, anchorsRef.current, slipsRef.current)
                  passTo('death')
                }}
              />}
            </>
          ))}
          {phase === 'death' && (
            <>
              {title(t.deathTitle)}
              <p className="intro">{t.deathText}</p>
              {seamClean === true && (
                <p className="clean-whisper" role="status">{t.cleanCrossing}</p>
              )}
              {oracleCrossing && oracleCrossing.lang === language ? (
                <div className="oracle-block">
                  <span className="oracle-tag">{t.oracleLabel} · {oracleCrossing.source === 'claude' ? 'Claude' : 'Demo'}</span>
                  <p className="oracle-prompt">{oracleCrossing.prompt}</p>
                  <div className="oracle-choices" role="group" aria-label={t.oracleLabel}>
                    {oracleCrossing.choices.map((choice, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="oracle-choice"
                        disabled={departing === 'rewind'}
                        onClick={() => {
                          setOracleStance(choice)
                          if (birth) void fetchCollapseOracle(birth.days, choice, anchorsRef.current, language)
                          passTo('rewind')
                        }}
                      >
                        <span className="choice-index">0{idx + 1}</span>
                        <span>{choice}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <Loader compact label={t.oracleThinking} />
              )}
            </>
          )}
          {phase === 'rewind' && birth && (
            <>
              {collapseAttempt > 0 && rewindStartedAt === null && <p className="slip-whisper" role="status">
                {slipWhisper?.lang === language ? slipWhisper.text : t.collapseFail}
              </p>}
              <CollapseOfTime
                key={collapseAttempt}
                days={birth.days}
                language={language}
                title={t.rewindTitle}
                note={t.rewindText}
                memories={collapseData?.lang === language ? collapseData.memories : t.memories}
                physics={collapseData?.lang === language ? collapseData.physics : semanticPhysics}
                seamClean={seamClean}
                musicNote={musicState.note}
                paused={!!bargain || voidDissolved}
                activeStartText={collapseAttempt ? t.retryRewind : t.startRewind}
                watchText={t.watchRewind}
                guideText={t.collapseGuide}
                stabilityLabel={t.collapseStability}
                onStart={startedAt => {
                  rewindRunning.current = true
                  collapseRequest.current += 1
                  setRewindStartedAt(startedAt)
                }}
                onFail={() => {
                  rewindRunning.current = false
                  setRewindStartedAt(null)
                  fractureAnchor('collapse')
                  setCollapseAttempt(a => a + 1)
                }}
                onComplete={stab => {
                  rewindRunning.current = false
                  setRewindStartedAt(null)
                  setCollapseStability(stab ?? undefined)
                  setSlipWhisper(null)
                  setSemanticPhysics(defaultPhysics)
                  setEvaluateVerdict(null)
                  const initialRiddle = oracleStance
                    ? demoOracleQuestion({
                        stage: 'question',
                        language,
                        daysLived: birth.days,
                        stance: oracleStance,
                        anchorsRemaining: anchorsRef.current,
                        slips: slipsRef.current,
                        collapseStability: stab ?? undefined
                      }).riddle
                    : t.questionNote
                  setRiddle(initialRiddle)
                  setRiddleLang(language)
                  setPhase('question')
                }}
              />
            </>
          )}
          {phase === 'question' && (
            <>
              <h1 className="question-title">{t.question}</h1>
              <div className="oracle-question-box">
                <p className="oracle-riddle">{riddle}</p>
              </div>
              <form className="question-form" data-word-ready={singleWord(word) ? 'true' : undefined} data-recall={recallMatch ? 'true' : undefined} onSubmit={release}>
                <input className="word-input" aria-label={t.word} maxLength={49} value={word} readOnly={departing === 'waiting'} autoComplete="off" spellCheck={false}
                  aria-invalid={error} placeholder={t.wordPlaceholder} onChange={e => {
                    const next = e.target.value
                    if (next.length < word.length) {
                      const ch = (word.slice(next.length) || word.slice(-1)).slice(-1)
                      setWordStroke({ id: performance.now(), type: 'delete', char: ch, code: ch.codePointAt(0) ?? 8, index: next.length })
                    } else if (next.length > word.length) {
                      const ch = next.slice(-1)
                      setWordStroke({ id: performance.now(), type: 'insert', char: ch, code: ch.codePointAt(0) ?? 65, index: next.length - 1 })
                    }
                    setWord(next)
                    setError(false)
                  }}/>
                {error && <p className="error" role="alert">{t.invalidWord}</p>}
                <ActionButton variant="release">{t.send}</ActionButton>
              </form>
            </>
          )}
          {phase === 'waiting' && (
            <div>
              {title(t.waitTitle)}
              {slipWhisper && slipWhisper.lang === language && <p className="slip-whisper" role="status">{slipWhisper.text}</p>}
              {tuneComplete ? (
                <Loader compact label={t.generatingMemory} />
              ) : !bargain && !voidDissolved && (
                <HarmonicLockPuzzle
                  key={tuneAttempt}
                  echo={echo}
                  physics={semanticPhysics ?? defaultPhysics}
                  recallMatch={recallMatch}
                  verdictWhisper={evaluateVerdict ?? undefined}
                  title={t.tuneTitle}
                  guide={t.tuneGuide}
                  resonanceLabel={t.tuneResonance}
                  staticLabel={t.tuneStatic}
                  failMessage={slipWhisper?.lang === language ? slipWhisper.text : t.tuneFail}
                  onTune={state => {
                    setTuneState(state)
                    setTunePeak(peak => Math.max(peak, state.consonance))
                  }}
                  onFail={() => {
                    fractureAnchor('harmonic')
                    setTuneAttempt(a => a + 1)
                  }}
                  onComplete={() => {
                    setSlipWhisper(null)
                    setTuneComplete(true)
                  }}
                />
              )}
            </div>
          )}
          {phase === 'rebirth' && reading && (!opened ? <>{title(t.rebirthTitle)}<p className="intro">{t.rebirthText}</p></> :
            <><div className="remembered"><h1 className="motif-title">{t.motif[reading.story.motif]}</h1><p className="narrative">{reading.story.narrative}</p></div>
              <div className="next-reading"><div className="seed"><span className="field-label">{t.nextLife}</span><p>{reading.story.seed}</p></div>
              <span className="source">{t[reading.source]}</span>
              <div className="passage-ending-actions">
                <ActionButton onClick={() => setClosingAt(performance.now())}>{t.closing.entry}</ActionButton>
                <ActionButton onClick={() => {
                  save('seed', deriveSeedSignature(reading.story.seed))
                  setWokeHere(true)
                }}>{t.wakeHere}</ActionButton>
                {wokeHere && <p className="wake-here-confirm" role="status">{t.wakeHereConfirm}</p>}
                <ActionButton onClick={() => setShowRemains(true)}>{t.whatRemains}</ActionButton>
                {action(t.again, restart)}
              </div>
            </div></>)}
        </div>
        )}
        {showPrelude && (
          <div
            className="prelude-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="prelude-label"
            tabIndex={-1}
            ref={preludeOverlayRef}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
                event.preventDefault()
                dismissPrelude()
              }
            }}
          >
            <span id="prelude-label" className="sr">{t.preludeLabel}</span>
            <div className="prelude-lines">
              {prelude!.lines.map((line, index) => (
                <p key={index} className="prelude-line">{line}</p>
              ))}
            </div>
            <ActionButton onClick={dismissPrelude}>{t.preludeContinue}</ActionButton>
          </div>
        )}
        {opened && !showClosing && !showRemains && !voidDissolved && <p className="parting-question">{t.partingQuestion}</p>}
        {showRemains && !voidDissolved && (
          <ConstellationView
            journey={journey}
            language={language}
            cachedRemains={remainsReport}
            onRemainsLoaded={setRemainsReport}
            knownWeaves={knownWeaves}
            onWeaveDiscovered={recordWeave}
            epigramSeen={epigramSeen}
            onEpigramShown={markEpigramSeen}
            ghosts={collected >= 10}
            onClose={() => setShowRemains(false)}
            onRestart={restart}
          />
        )}
        <VesperChat
          open={vesperOpen && booted && !voidDissolved}
          language={language}
          phase={phase}
          daysLived={birth?.days}
          stance={oracleStance || undefined}
          word={singleWord(word) || undefined}
          anchorsRemaining={anchors}
          motif={reading?.story.motif}
          onClose={() => setVesperOpen(false)}
        />
        {bargain && !voidDissolved && (
          <div className="bargain-overlay" ref={decisionFocus} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t.bargainTitle.join(' ')}>
            <div className="bargain-content">
              <span className="oracle-tag">{t.oracleLabel}</span>
              <h1>{t.bargainTitle[0]}<br /><em>{t.bargainTitle[1]}</em></h1>
              {!bargain.question ? (
                <Loader compact label={t.oracleThinking} />
              ) : bargain.judging ? (
                <Loader compact label={t.oracleJudging} />
              ) : bargain.result ? (
                <>
                  <p className={'bargain-reply' + (bargain.result.spared ? '' : ' reply-refused')}>{bargain.result.reply}</p>
                  {bargain.result.spared ? (
                    <ActionButton onClick={() => {
                      setBargain(null)
                      sceneFocus.current?.focus({ preventScroll: true })
                    }}>{t.bargainReturn}</ActionButton>
                  ) : (
                    <ActionButton onClick={() => { setBargain(null); setVoidDissolved(true) }}>{t.bargainToVoid}</ActionButton>
                  )}
                </>
              ) : (
                <form className="bargain-form" onSubmit={submitBargain}>
                  <p className="intro">{t.bargainIntro}</p>
                  <p className="oracle-prompt">{bargain.question}</p>
                  <textarea
                    className="bargain-input"
                    aria-label={t.bargainTitle.join(' ')}
                    maxLength={240}
                    placeholder={t.bargainPlaceholder}
                    value={bargain.answer}
                    aria-invalid={bargain.error}
                    onChange={e => setBargain(b => b ? { ...b, answer: e.target.value, error: false } : null)}
                  />
                  {bargain.error && <p className="error" role="alert">{t.bargainEmpty}</p>}
                  <ActionButton>{t.bargainSubmit}</ActionButton>
                </form>
              )}
            </div>
          </div>
        )}
        {voidDissolved && (
          <div className="void-dissolution-overlay" ref={decisionFocus} tabIndex={-1} role="alertdialog" aria-modal="true" aria-label={t.voidTitle.join(' ')}>
            <div className="void-content">
              <span className="signal-line void-line" aria-hidden="true" />
              <h1>{t.voidTitle[0]}<br /><em>{t.voidTitle[1]}</em></h1>
              <p className="intro">{t.voidText}</p>
              <ActionButton onClick={restart}>{t.voidAction}</ActionButton>
            </div>
          </div>
        )}
        {booted && !showClosing && <div className="field-caption">
          <span className="waveform" aria-hidden="true">
            {[3,7,4,13,19,9,15,5,11,6,3].map((h, i) => (
              <i key={i} style={{ height: semanticPhysics ? Math.max(2, Math.round(h * (0.72 + semanticPhysics.tension * 0.42))) : h }} />
            ))}
          </span>
          {!started
            ? t.startCaption
            : (phase === 'rebirth' && opened ? t.discovered : t.captions[step])
              + (semanticPhysics ? ` · ${t.oracleLabel}: ${t.physicsModes[semanticPhysics.mode]}` : '')}
        </div>}
      </main>
      {!showClosing && <footer>
        {started && <nav className="journey" aria-label={t.progress}><ol>{phases.map((p, i) =>
          <li key={p} className={i === step ? 'active' : i < step ? 'passed' : ''} aria-current={i === step ? 'step' : undefined}>
            {i < phases.length - 1 && <svg className="journey-strand" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 8C23 8 30 3 53 6S79 10 100 8"/>
              <path d="M0 8C20 8 33 13 55 9S82 7 100 8"/>
            </svg>}
            <span className="junction" aria-hidden="true"/>
            <span className="station-label"><span className="station">0{i + 1}</span><span className="station-name">{t.scenes[i]}</span></span>
          </li>)}</ol></nav>}
        <div className="bottom"><span><Icon name="headphones" size={15}/>{t.headphones}</span>
          {collected > 0 && <span className="gathered" aria-label={t.complete} title={t.complete}><Icon name="fragment" size={13}/>{collected}</span>}
          {started && <span className="page-mark">{t.scene} 0{step + 1} <b>/</b> 06</span>}</div>
      </footer>}
    </div>
  </div>
}
