export const motifs = ['thread', 'shell', 'ember', 'leaf'] as const
export const motions = ['drift', 'ripple', 'orbit'] as const
export const MAX_TRACE_LENGTH = 120
export type Language = 'en' | 'de'
export type Motif = typeof motifs[number]
export type Motion = typeof motions[number]
export type Story = { narrative: string; motif: Motif; animation: Motion; seed: string }
export type Reading = { source: 'demo' | 'claude'; story: Story }
export type OracleContext = {
  stance?: string
  anchorsRemaining?: number
  slips?: number
  collapseStability?: number
}
export type StoryInput = {
  language: Language
  birthdate: string
  localDate: string
  daysLived: number
  word: string
  trace?: string
  oracle?: OracleContext
  coherency?: 'clear' | 'plain' | 'strained'
}

export const physicsModes = ['calm', 'tidal', 'tremor', 'crystalline'] as const
export type PhysicsMode = typeof physicsModes[number]
export type SemanticPhysics = {
  mode: PhysicsMode
  tension: number
  driftScale: number
  resonanceWindow: number
  toneInterval: number
}

export const defaultPhysics: SemanticPhysics = {
  mode: 'calm',
  tension: 0.75,
  driftScale: 1.0,
  resonanceWindow: 0.24,
  toneInterval: 1.45
}

export function motifDelta(motif: Motif | null, base: SemanticPhysics): SemanticPhysics {
  const deltas: Record<Motif | 'none', Pick<SemanticPhysics, 'tension' | 'driftScale' | 'resonanceWindow' | 'toneInterval'>> = {
    none: { tension: 0, driftScale: 0, resonanceWindow: 0, toneInterval: 0 },
    thread: { tension: 0.05, driftScale: 0, resonanceWindow: -0.02, toneInterval: 0 },
    shell: { tension: -0.05, driftScale: -0.08, resonanceWindow: 0, toneInterval: 0 },
    ember: { tension: 0, driftScale: 0.10, resonanceWindow: 0.02, toneInterval: 0 },
    leaf: { tension: -0.03, driftScale: 0, resonanceWindow: 0, toneInterval: 0.15 }
  }
  const delta = deltas[motif ?? 'none']
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
  const apply = (value: number, min: number, max: number) => Number(clamp(value, min, max).toFixed(2))
  return {
    mode: base.mode,
    tension: apply(base.tension + delta.tension, 0.35, 1.35),
    driftScale: apply(base.driftScale + delta.driftScale, 0.7, 1.35),
    resonanceWindow: apply(base.resonanceWindow + delta.resonanceWindow, 0.14, 0.34),
    toneInterval: apply(base.toneInterval + delta.toneInterval, 1.15, 1.75)
  }
}

export type WordResonance = 'deep' | 'partial' | 'dissonant'
export type EvaluateGrade = {
  resonance: WordResonance
  physics: SemanticPhysics
}

export function computeCoherency({
  holdTheLine,
  anchors,
  slips,
  density
}: {
  holdTheLine: boolean
  anchors: number
  slips: number
  density: number
}): 'clear' | 'plain' | 'strained' {
  if (holdTheLine && anchors === 3 && slips === 0) return 'clear'
  if (density >= 0.82) return 'clear'
  if (density >= 0.58) return 'plain'
  return 'strained'
}

export function seamAxisValue(seamClean: boolean | undefined, slips: number): number {
  if (seamClean === true) return 1
  if (slips === 0) return 0.7
  return 0.4
}

const EVALUATE_STOPWORDS = new Set(['the', 'der', 'die', 'das', 'a', 'an', 'und', 'and'])

const EVALUATE_PHYSICS: Record<WordResonance, SemanticPhysics> = {
  deep:      { mode: 'crystalline', tension: 0.62, driftScale: 0.85, resonanceWindow: 0.31, toneInterval: 1.50 },
  partial:   { mode: 'tidal',       tension: 0.80, driftScale: 1.00, resonanceWindow: 0.24, toneInterval: 1.45 },
  dissonant: { mode: 'tremor',      tension: 1.15, driftScale: 1.20, resonanceWindow: 0.16, toneInterval: 1.30 }
}

export function fnvHash(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0
  }
  return h
}

export function gradeWord(word: string, _riddle = '', _stance = ''): EvaluateGrade {
  const norm = word.trim().normalize('NFC').toLowerCase()
  let resonance: WordResonance
  if (norm.length < 3 || /^\d+$/.test(norm) || EVALUATE_STOPWORDS.has(norm)) {
    resonance = 'dissonant'
  } else {
    const harmonicRatio = 1.0 + ((fnvHash(norm, 0x165667b1) % 15) - 7) * 0.01
    const topTercileStart = 0.90 + (2 / 3) * (1.10 - 0.90)
    resonance = harmonicRatio >= topTercileStart && norm.length >= 4 ? 'deep' : 'partial'
  }
  return { resonance, physics: { ...EVALUATE_PHYSICS[resonance] } }
}

export type OracleBirthInput = {
  stage: 'birth'
  language: Language
  daysLived: number
}

export type OracleCrossingInput = {
  stage: 'crossing'
  language: Language
  daysLived: number
  anchorsRemaining: number
  slips: number
  signal?: 'louder'
}

export type OracleCollapseInput = {
  stage: 'collapse'
  language: Language
  daysLived: number
  stance: string
  anchorsRemaining: number
}

export type OracleQuestionInput = {
  stage: 'question'
  language: Language
  daysLived: number
  anchorsRemaining: number
  slips: number
  stance: string
  collapseStability?: number
}

export type OracleEvaluateInput = {
  stage: 'evaluate'
  language: Language
  daysLived: number
  stance: string
  riddle: string
  word: string
  anchorsRemaining: number
  slips: number
}

export type OracleSlipInput = {
  stage: 'slip'
  language: Language
  puzzle: 'seam' | 'collapse' | 'harmonic'
  anchorsRemaining: number
  slips: number
  stance?: string
  word?: string
}

export type OracleBargainInput = {
  stage: 'bargain'
  language: Language
  daysLived: number
  puzzle: 'seam' | 'collapse' | 'harmonic'
  stance?: string
  word?: string
}

export type OracleBargainJudgeInput = {
  stage: 'bargain_judge'
  language: Language
  daysLived: number
  question: string
  answer: string
  stance?: string
  word?: string
}

export type OracleSynthesizeInput = {
  stage: 'synthesize'
  language: Language
  nodeALabel: string
  nodeAValue: string
  nodeBLabel: string
  nodeBValue: string
  word?: string
}

export type OracleRemainsInput = {
  stage: 'remains'
  language: Language
  daysLived: number
  stance?: string
  memories?: string[]
  word: string
  resonance?: WordResonance
  slips: number
  anchorsRemaining: number
  collapseStability?: number
  motif?: Motif
  narrative?: string
  seed?: string
  bargainAnswer?: string
}

export type OraclePreludeInput = {
  stage: 'prelude'
  language: Language
  hasSeed: boolean
  seedFlavor: number
  bestAttunement: number
  motif: Motif | null
}

export type OraclePreludeResponse = {
  line1: string
  line2: string
  line3?: string
}

export type MutationField = 'tension' | 'driftScale' | 'resonanceWindow' | 'toneInterval'

export type MutationPreset = {
  field: MutationField
  delta: number
  whisperEn: string
  whisperDe: string
}

export type OracleMutateInput = {
  stage: 'mutate'
  language: Language
  hasSeed: boolean
  seedFlavor: number
  bestAttunement: number
  motif: Motif | null
  field: MutationField
  delta: number
  demoWhisper: string
}

export type OracleMutateResponse = {
  whisper: string
}

export type CompanionTurn = {
  role: 'player' | 'vesper'
  text: string
}

export type OracleCompanionInput = {
  stage: 'companion'
  language: Language
  message: string
  history?: CompanionTurn[]
  phase?: 'birth' | 'death' | 'rewind' | 'question' | 'waiting' | 'rebirth'
  daysLived?: number
  stance?: string
  word?: string
  anchorsRemaining?: number
  motif?: Motif
}

export type OracleCompanionResponse = {
  reply: string
}

export type OracleBirthResponse = { source: 'demo' | 'claude'; reflection: string; physics?: SemanticPhysics }
export type OracleCrossingResponse = { source: 'demo' | 'claude'; prompt: string; choices: [string, string, string] | [string, string, string, string]; physics?: SemanticPhysics }
export type OracleCollapseResponse = { source: 'demo' | 'claude'; memories: [string, string, string]; physics: SemanticPhysics }
export type OracleQuestionResponse = { source: 'demo' | 'claude'; prompt: string; riddle: string; physics?: SemanticPhysics }
export type OracleEvaluateResponse = { source: 'demo' | 'claude'; resonance: WordResonance; verdict: string; physics: SemanticPhysics }
export type OracleSlipResponse = { source: 'demo' | 'claude'; whisper: string }
export type OracleBargainResponse = { source: 'demo' | 'claude'; question: string }
export type OracleBargainJudgeResponse = { source: 'demo' | 'claude'; spared: boolean; reply: string }
export type OracleSynthesizeResponse = { source: 'demo' | 'claude'; synthesis: string }
export type OracleRemainsResponse = {
  source: 'demo' | 'claude'
  title: string
  epilogue: string
  nodeInsights: {
    origin: string
    crossing: string
    singularity: string
    echo: string
    listening: string
  }
}

export function localDateString(now = new Date()) {
  return [String(now.getFullYear()).padStart(4, '0'), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
}

// UTC midnight represents a calendar label here, never the instant of birth.
export function calendarDay(date: string) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) return NaN
  const instant = new Date(date + 'T00:00:00.000Z')
  if (!Number.isFinite(+instant) || instant.toISOString().slice(0, 10) !== date) return NaN
  return +instant / 86400000
}

export function daysBetween(birthdate: string, today: string) {
  return calendarDay(today) - calendarDay(birthdate)
}

export function singleWord(value: string) {
  const word = value.normalize('NFC').trim()
  return word.length <= 48 && /^\p{L}[\p{L}\p{M}]*(?:[-’']\p{L}[\p{L}\p{M}]*)*$/u.test(word) ? word : ''
}

export function isStory(value: unknown): value is Story {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  const prose = (s: unknown, max: number) => typeof s === 'string' && s.trim().length > 0 && s.length <= max
  return Object.keys(item).length === 4 && prose(item.narrative, 440) && prose(item.seed, 180)
    && motifs.includes(item.motif as Motif) && motions.includes(item.animation as Motion)
}

const echoes = {
  en: [
    ['One end of a thread has caught on the sill. When you take it between two fingers, a bell stirs in the room below.', 'Downstairs, someone has set a second place at the table.'],
    ['A shell holds the sound of a spoon striking porcelain. For a moment the whole shore is as small as a kitchen.', 'At low tide, a warm cup waits on the last step.'],
    ['Inside the ember, a little square of window light survives. It warms your palm long after you open your hand.', 'Across the valley, one dark window begins to glow.'],
    ['A leaf turns over in the still air. On its underside, the veins make a map with a single road left unfinished.', 'The first stone on that road is warm from someone’s foot.']
  ],
  de: [
    ['Ein Faden hängt an der Fensterbank. Als du ihn zwischen zwei Finger nimmst, klingt im Zimmer unter dir eine Glocke.', 'Unten hat jemand den Tisch für zwei gedeckt.'],
    ['Eine Muschel bewahrt den Klang eines Löffels auf Porzellan. Für einen Augenblick ist das ganze Ufer so klein wie eine Küche.', 'Bei Ebbe steht auf der letzten Stufe eine warme Tasse.'],
    ['In der Glut hält sich ein kleines Viereck aus Fensterlicht. Selbst als du die Hand öffnest, bleibt die Wärme.', 'Drüben im Tal wird ein einzelnes Fenster hell.'],
    ['Ein Blatt wendet sich in der stillen Luft. Seine Adern bilden eine Karte. Nur ein Weg ist noch nicht zu Ende gezeichnet.', 'Der erste Stein auf diesem Weg ist warm von einem fremden Fuß.']
  ]
}

type CarriedTrace = { choice: string; narrative: string; seeds: [string, string]; motif: Motif }

const carriedTraces: Record<Language, [CarriedTrace, CarriedTrace, CarriedTrace]> = {
  en: [
    {
      choice: 'A name spoken softly in an empty room.',
      narrative: 'With the room nearly empty, someone called her by the name she had used as a child. She set down the last moving box and turned around.',
      seeds: [
        'A pupil notices the new girl’s name on the class list and saves her the chair by the window.',
        'Before sunrise, a nurse takes a moment to learn how to say the name on a patient’s door.'
      ],
      motif: 'shell'
    },
    {
      choice: 'The unlit hallway behind a door I never opened.',
      narrative: 'A thin line of light showed under the door at the end of the hall. He rested his hand on the brass handle and listened until the footsteps were gone.',
      seeds: [
        'When a stranger pauses at the gate, the new tenant crosses the garden to meet them.',
        'In a narrow station café, a young woman pulls out a chair for someone still standing by the door.'
      ],
      motif: 'thread'
    },
    {
      choice: 'The weight of a key whose lock no longer exists.',
      narrative: 'The lock had been gone for years. She kept the key in her coat pocket anyway, where it grew warm against her hand on the walk home.',
      seeds: [
        'At dusk, a child leaves the porch light on for someone who might still come home.',
        'A new caretaker keeps an old gate oiled, just in case someone comes to open it again.'
      ],
      motif: 'ember'
    }
  ],
  de: [
    {
      choice: 'Den Namen, den mir jemand im Flüstern gab.',
      narrative: 'Das Zimmer war fast leer, als jemand sie bei ihrem alten Spitznamen rief. Sie stellte den letzten Umzugskarton ab und drehte sich um.',
      seeds: [
        'Ein Schüler liest den Namen der Neuen auf der Klassenliste und hält ihr den Platz am Fenster frei.',
        'Vor Sonnenaufgang übt eine Pflegerin leise die Aussprache des Namens an einer Zimmertür.'
      ],
      motif: 'shell'
    },
    {
      choice: 'Die ungeöffnete Tür am Ende eines langen Flurs.',
      narrative: 'Unter der Tür am Ende des Flurs lag ein schmaler Lichtstreifen. Er legte die Hand auf die Messingklinke und lauschte, bis die Schritte verklangen.',
      seeds: [
        'Als ein Fremder am Tor zögert, geht die neue Mieterin ihm durch den Garten entgegen.',
        'Im engen Bahnhofscafé rückt eine junge Frau einen Stuhl für jemanden zurecht, der noch an der Tür steht.'
      ],
      motif: 'thread'
    },
    {
      choice: 'Das Gewicht eines Schlüssels, der nirgendwo mehr passt.',
      narrative: 'Das Schloss war seit Jahren ausgebaut. Den Schlüssel trug sie noch immer in der Manteltasche, wo er auf dem Heimweg in ihrer Hand warm wurde.',
      seeds: [
        'In der Dämmerung lässt ein Kind das Licht vor der Tür an. Vielleicht kommt ja noch jemand nach Hause.',
        'Ein neuer Hausmeister ölt das alte Tor für den Fall, dass es eines Tages wieder jemand öffnet.'
      ],
      motif: 'ember'
    }
  ]
}

const strainedSuffixes: Record<Language, [string, string, string]> = {
  en: [
    'Somewhere, the same door is still waiting…',
    'Someone begins a sentence and leaves it in the room…',
    'The light narrows, but does not quite close…'
  ],
  de: [
    'Irgendwo wartet dieselbe Tür noch immer…',
    'Jemand beginnt einen Satz und lässt ihn im Raum zurück…',
    'Das Licht wird schmaler, schließt sich aber nicht ganz…'
  ]
}

function localizedTrace(value: string, language: Language) {
  const english = carriedTraces.en.findIndex(trace => trace.choice === value)
  const index = english >= 0 ? english : carriedTraces.de.findIndex(trace => trace.choice === value)
  return index >= 0 ? carriedTraces[language][index] : undefined
}

function traceLabel(value: string, language: Language) {
  const label = localizedTrace(value, language)?.choice ?? value
  return label.trim().replace(/[.!?…]+$/, '')
}

export function demoReading(input: StoryInput): Reading {
  let hash = 0
  for (const ch of input.word.toLowerCase() + input.birthdate) hash = (Math.imul(hash, 31) + ch.codePointAt(0)!) >>> 0
  const animation = motions[hash % motions.length]
  const trace = input.trace?.trim()
  const withCoherency = (story: Story): Reading => {
    if (input.coherency !== 'strained') return { source: 'demo', story }
    const suffix = strainedSuffixes[input.language][fnvHash(story.seed) % strainedSuffixes[input.language].length]
    return { source: 'demo', story: { ...story, narrative: `${story.narrative} ${suffix}` } }
  }
  if (trace) {
    const carried = localizedTrace(trace, input.language)
    if (carried) {
      const { narrative, seeds, motif } = carried
      return withCoherency({ narrative, seed: seeds[hash % seeds.length], motif, animation })
    }
    for (const ch of trace) hash = (Math.imul(hash, 31) + ch.codePointAt(0)!) >>> 0
  }
  const index = hash % motifs.length
  const [narrative, seed] = echoes[input.language][index]
  const label = trace ? traceLabel(trace, input.language) : ''
  const carriedLine = label
    ? input.language === 'de' ? `„${label}“ ist die Spur, die den Rücklauf überdauert hat. ` : `You carried “${label}” through the rewind. `
    : ''
  return withCoherency({ narrative: carriedLine + narrative, seed, motif: motifs[index], animation })
}

export function isSemanticPhysics(value: unknown): value is SemanticPhysics {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return physicsModes.includes(item.mode as PhysicsMode)
    && typeof item.tension === 'number' && item.tension >= 0.2 && item.tension <= 1.6
    && typeof item.driftScale === 'number' && item.driftScale >= 0.6 && item.driftScale <= 1.5
    && typeof item.resonanceWindow === 'number' && item.resonanceWindow >= 0.12 && item.resonanceWindow <= 0.40
    && typeof item.toneInterval === 'number' && item.toneInterval >= 1.1 && item.toneInterval <= 2.0
}

export function isOracleBirth(value: unknown): value is Omit<OracleBirthResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  if (item.physics !== undefined && !isSemanticPhysics(item.physics)) return false
  return typeof item.reflection === 'string' && item.reflection.trim().length > 0 && item.reflection.length <= 240
}

export function isOraclePrelude(value: unknown): value is OraclePreludeResponse {
  if (!value || typeof value !== 'object') return false
  const response = value as Record<string, unknown>
  if (typeof response.line1 !== 'string' || response.line1.length === 0 || response.line1.length > 140) return false
  if (typeof response.line2 !== 'string' || response.line2.length === 0 || response.line2.length > 140) return false
  if (response.line3 !== undefined && (typeof response.line3 !== 'string' || response.line3.length === 0 || response.line3.length > 140)) return false
  return true
}

export function isOracleMutate(value: unknown): value is OracleMutateResponse {
  if (!value || typeof value !== 'object') return false
  const response = value as Record<string, unknown>
  return typeof response.whisper === 'string' && response.whisper.length > 0 && response.whisper.length <= 160
}

export function isOracleCompanion(value: unknown): value is OracleCompanionResponse {
  if (!value || typeof value !== 'object') return false
  const response = value as Record<string, unknown>
  return typeof response.reply === 'string' && response.reply.trim().length > 0 && response.reply.length <= 420
}

export function demoOracleCompanion(input: OracleCompanionInput): OracleCompanionResponse & { source: 'demo' } {
  const q = input.message.toLowerCase()
  const isDe = input.language === 'de'
  if (/who are you|your name|vesper|wer bist du|dein name/.test(q)) {
    return {
      source: 'demo',
      reply: isDe
        ? 'Ich bin Vesper. Ich hüte die schmale Naht zwischen den Tagen, die du gelebt hast, und dem, was danach noch klingt.'
        : 'I am Vesper. I keep the narrow seam between the days you have lived and whatever still echoes afterward.'
    }
  }
  if (/seam|part|naht|teilen|border|grenze/.test(q)) {
    return {
      source: 'demo',
      reply: isDe
        ? 'Die Naht lässt sich nicht erzwingen. Folge ihrer ruhigen Bewegung, dann öffnet sich der Durchgang von selbst.'
        : 'The seam will not yield to haste. Follow its quiet sway and the boundary parts without breaking.'
    }
  }
  if (/day|time|rewind|tage|zeit|rücklauf|count/.test(q)) {
    return {
      source: 'demo',
      reply: isDe
        ? (input.daysLived != null
          ? `${new Intl.NumberFormat('de').format(input.daysLived)} Tage tragen ihr eigenes Gewicht. Erst wenn sie auf Null zurückfallen, zeigt sich, was bleibt.`
          : 'Jeder gelebte Tag gibt diesem Durchgang seine Länge. Wenn die Zeit zurückläuft, bleibt nur ein einziges Detail.')
        : (input.daysLived != null
          ? `${new Intl.NumberFormat('en').format(input.daysLived)} days carry their own gravity. Only when they unwind to zero do you see what stays.`
          : 'Every lived day gives this passage its measure. When time unwinds, only one chosen detail survives.')
    }
  }
  if (/word|echo|wort|tune|ring|stimmen/.test(q)) {
    return {
      source: 'demo',
      reply: isDe
        ? (input.word
          ? `„${input.word}“ klingt noch im Gitter nach. Ein einziges ehrliches Wort reicht, um den nächsten Morgen zu färben.`
          : 'Wähle ein Wort ohne Eile — kein Urteil, nur eine Spur, die im Dunkeln weiterleuchtet.')
        : (input.word
          ? `“${input.word}” is still ringing across the lattice. One honest word is enough to tint the next dawn.`
          : 'Choose a word without hurrying—not a verdict, just a trace bright enough to cross the dark.')
    }
  }
  if (/anchor|anker|fail|slip|bargain|feilschen/.test(q)) {
    return {
      source: 'demo',
      reply: isDe
        ? `Du trägst noch ${input.anchorsRemaining ?? 3} von 3 Ankern. Solange ein einziger glimmt, bleibt die Schwelle offen.`
        : `You still hold ${input.anchorsRemaining ?? 3} of 3 anchors. As long as even one ember holds, the threshold stays open.`
    }
  }
  if (input.stance) {
    return {
      source: 'demo',
      reply: isDe
        ? `Ich höre dich. Mit „${input.stance}“ in der Hand bist du hier nicht leer angekommen — geh weiter, wenn du bereit bist.`
        : `I hear you. Carrying “${input.stance}”, you did not arrive empty-handed—step onward whenever you are ready.`
    }
  }
  return {
    source: 'demo',
    reply: isDe
      ? 'Die Schwelle ist ruhig heute Nacht. Nimm dir einen Moment — ich bleibe hier, während du deinen Weg wählst.'
      : 'The threshold is quiet tonight. Take your time—I will stay right here while you choose your way through.'
  }
}

export function isOracleCrossing(value: unknown): value is Omit<OracleCrossingResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  if (typeof item.prompt !== 'string' || !item.prompt.trim() || item.prompt.length > 260) return false
  if (!Array.isArray(item.choices) || item.choices.length !== 3) return false
  if (item.physics !== undefined && !isSemanticPhysics(item.physics)) return false
  return item.choices.every(c => typeof c === 'string' && c.trim().length > 0 && c.length <= MAX_TRACE_LENGTH)
}

export function isOracleCollapse(value: unknown): value is Omit<OracleCollapseResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  if (!Array.isArray(item.memories) || item.memories.length !== 3) return false
  if (!isSemanticPhysics(item.physics)) return false
  return item.memories.every(m => typeof m === 'string' && m.trim().length > 0 && m.length <= 110)
}

export function isOracleQuestion(value: unknown): value is Omit<OracleQuestionResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  if (item.physics !== undefined && !isSemanticPhysics(item.physics)) return false
  return typeof item.prompt === 'string' && item.prompt.trim().length > 0 && item.prompt.length <= 260
    && typeof item.riddle === 'string' && item.riddle.trim().length > 0 && item.riddle.length <= 220
}

export function isOracleEvaluate(value: unknown): value is Omit<OracleEvaluateResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return ['deep', 'partial', 'dissonant'].includes(item.resonance as string)
    && typeof item.verdict === 'string' && item.verdict.trim().length > 0 && item.verdict.length <= 240
    && isSemanticPhysics(item.physics)
}

export function isOracleSlip(value: unknown): value is Omit<OracleSlipResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.whisper === 'string' && item.whisper.trim().length > 0 && item.whisper.length <= 220
}

export function isOracleBargain(value: unknown): value is Omit<OracleBargainResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.question === 'string' && item.question.trim().length > 0 && item.question.length <= 260
}

export function isOracleBargainJudge(value: unknown): value is Omit<OracleBargainJudgeResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.spared === 'boolean'
    && typeof item.reply === 'string' && item.reply.trim().length > 0 && item.reply.length <= 260
}

export function isOracleSynthesize(value: unknown): value is Omit<OracleSynthesizeResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.synthesis === 'string' && item.synthesis.trim().length > 0 && item.synthesis.length <= 360
}

export function isOracleRemains(value: unknown): value is Omit<OracleRemainsResponse, 'source'> {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 90) return false
  if (typeof item.epilogue !== 'string' || !item.epilogue.trim() || item.epilogue.length > 440) return false
  const ni = item.nodeInsights as Record<string, unknown> | undefined
  if (typeof ni !== 'object' || ni === null) return false
  return ['origin', 'crossing', 'singularity', 'echo', 'listening'].every(
    k => typeof ni[k] === 'string' && (ni[k] as string).trim().length > 0 && (ni[k] as string).length <= 240
  )
}

export function demoOracleBirth(input: OracleBirthInput): OracleBirthResponse {
  const years = Math.floor(input.daysLived / 365.25)
  const physics: SemanticPhysics = {
    mode: years >= 35 ? 'tidal' : years >= 15 ? 'calm' : 'crystalline',
    tension: years >= 35 ? 0.92 : years >= 15 ? 0.74 : 0.62,
    driftScale: 1.0,
    resonanceWindow: 0.24,
    toneInterval: years >= 35 ? 1.5 : 1.38
  }
  if (input.language === 'de') {
    return {
      source: 'demo',
      reflection: years >= 40
        ? `${years} Jahre hinterlassen dichte Schichten in der Geometrie. Die Membran spürt dieses Gewicht.`
        : years >= 15
        ? `${years} Jahre – lang genug, um Dinge zu verlieren und sich an das zu erinnern, was fehlt.`
        : 'Ein junges Signal, nah an seinem ersten Atemzug. Wenig Ballast, doch zerbrechlich an der Schwelle.',
      physics
    }
  }
  return {
    source: 'demo',
    reflection: years >= 40
      ? `${years} orbits weave dense strata across the surface. The boundary recognizes that weight.`
      : years >= 15
      ? `${years} years—long enough to misplace small things and still hear them answer.`
      : 'A brief span, still close to its first breath. Light to carry, yet fragile at the edge.',
    physics
  }
}

export function demoOracleCrossing(input: OracleCrossingInput): OracleCrossingResponse {
  const clean = input.slips === 0
  const [name, hallway, key] = carriedTraces[input.language]
  const choices = [name.choice, hallway.choice, key.choice] as string[]
  if (input.signal === 'louder') {
    const louder = input.language === 'de'
      ? ['ein angehaltener Atem an der Tür', 'das Gewicht eines ungelesenen Briefs', 'ein Raum, den du nie wieder betratst']
      : ['a held breath at the door', 'the weight of an unread letter', 'a room you never entered again']
    choices.push(louder[fnvHash(`louder:${input.daysLived}`) % louder.length])
  }
  if (input.language === 'de') {
    return {
      source: 'demo',
      prompt: clean
        ? 'Die Membran hat sich ohne Zittern geteilt. Welches Detail aus diesem erdachten Leben nimmst du mit in den Rücklauf?'
        : 'Die Membran hat an deinen Ankern gezerrt. Welches Detail aus diesem erdachten Leben nimmst du mit in den Rücklauf?',
      choices: choices as OracleCrossingResponse['choices'],
      physics: { ...defaultPhysics, mode: clean ? 'calm' : 'tremor', tension: clean ? 0.72 : 1.05 }
    }
  }
  return {
    source: 'demo',
    prompt: clean
      ? 'The membrane parted without a tremor. Which detail from this imagined life will you carry through the rewind?'
      : 'The membrane strained your anchors. Which detail from this imagined life will you carry through the rewind?',
    choices: choices as OracleCrossingResponse['choices'],
    physics: { ...defaultPhysics, mode: clean ? 'calm' : 'tremor', tension: clean ? 0.72 : 1.05 }
  }
}

export function demoOracleCollapse(input: OracleCollapseInput): OracleCollapseResponse {
  const key = input.stance.toLowerCase()
  const isDoor = /door|tür|flur|hallway/.test(key)
  const isKey = /key|schlüssel|gewicht|weight/.test(key)
  if (input.language === 'de') {
    return {
      source: 'demo',
      memories: isDoor
        ? ['Kalte Klinke unter einer fremden Hand.', 'Ein Lichtspalt unter der verschlossenen Tür.', 'Schritte, die auf dem Flur verstummen.']
        : isKey
        ? ['Metall, das in einer Jackentasche wärmt.', 'Ein Schloss, das vor Jahren ausgebaut wurde.', 'Das leise Klirren auf einem leeren Tisch.']
        : ['Ein Fensterbrett kurz vor der Dämmerung.', 'Atem, der einen kalten Spiegel trübt.', 'Dein eigener Name, leise aus einem anderen Zimmer.'],
      physics: {
        mode: isDoor ? 'tidal' : isKey ? 'crystalline' : 'calm',
        tension: isKey ? 1.05 : 0.85,
        driftScale: isDoor ? 1.08 : isKey ? 0.95 : 1.0,
        resonanceWindow: 0.24,
        toneInterval: isKey ? 1.5 : 1.38
      }
    }
  }
  return {
    source: 'demo',
    memories: isDoor
      ? ['A cold brass handle warming under an unhurried palm.', 'A thin thread of light beneath an unentered door.', 'Footsteps pausing outside an empty room.']
      : isKey
      ? ['Metal lingering warm inside a coat pocket.', 'An iron lock removed from its oak frame years ago.', 'A faint metallic chime on a quiet wooden table.']
      : ['A windowsill pale in the late afternoon.', 'Breath clouding a mirror before anyone speaks.', 'Your own name drifting softly from another room.'],
    physics: {
      mode: isDoor ? 'tidal' : isKey ? 'crystalline' : 'calm',
      tension: isKey ? 1.05 : 0.85,
      driftScale: isDoor ? 1.08 : isKey ? 0.95 : 1.0,
      resonanceWindow: 0.24,
      toneInterval: isKey ? 1.5 : 1.38
    }
  }
}

export function demoOracleQuestion(input: OracleQuestionInput): OracleQuestionResponse {
  const detail = traceLabel(input.stance, input.language)
  const steady = (input.collapseStability ?? 1) >= 0.6
  const physics: SemanticPhysics = input.collapseStability === undefined ? defaultPhysics : {
    mode: steady ? 'crystalline' : 'tremor',
    tension: steady ? 0.68 : 1.08,
    driftScale: steady ? 0.92 : 1.15,
    resonanceWindow: steady ? 0.26 : 0.21,
    toneInterval: steady ? 1.5 : 1.35
  }
  if (input.language === 'de') {
    return {
      source: 'demo',
      prompt: detail ? `Die Spur „${detail}“ hat den Rücklauf überdauert.` : 'Der Rücklauf ist bei Null angekommen.',
      riddle: detail
        ? `Du hast „${detail}“ bis zum Nullpunkt mitgenommen. Was bleibt dir davon, in einem Wort?`
        : 'Was bleibt dir von diesem Leben, in einem Wort?',
      physics
    }
  }
  return {
    source: 'demo',
    prompt: detail ? `“${detail}” made it through the rewind.` : 'The rewind has reached zero.',
    riddle: detail
      ? `You carried “${detail}” to zero. What remains of it, in one word?`
      : 'What remains of this life, in one word?',
    physics
  }
}

export function demoOracleEvaluate(input: OracleEvaluateInput): OracleEvaluateResponse {
  const w = input.word.toLowerCase()
  const shallow = /^(test|asdf|qwer|none|nothing|idk|xyz|abc|foo|bar|bla|nichts|egal)$/i.test(w) || w.length <= 2
  const resonant: WordResonance = shallow ? 'dissonant' : w.length >= 6 ? 'deep' : 'partial'
  if (input.language === 'de') {
    return {
      source: 'demo',
      resonance: resonant,
      verdict: resonant === 'deep'
        ? `„${input.word}“ sinkt tief in das Gitter. Die Membran öffnet ein ruhiges Resonanzfeld.`
        : resonant === 'partial'
        ? `„${input.word}“ schwingt schwach an der Grenze. Halte das Gleichgewicht sorgfältig.`
        : `„${input.word}“ prallt an der Oberfläche ab. Rauschen verdichtet das Feld.`,
      physics: {
        mode: resonant === 'deep' ? 'calm' : resonant === 'dissonant' ? 'tremor' : 'tidal',
        tension: resonant === 'dissonant' ? 1.25 : 0.72,
        driftScale: resonant === 'dissonant' ? 1.25 : 0.9,
        resonanceWindow: resonant === 'deep' ? 0.31 : resonant === 'dissonant' ? 0.17 : 0.24,
        toneInterval: resonant === 'deep' ? 1.5 : resonant === 'dissonant' ? 1.32 : 1.44
      }
    }
  }
  return {
    source: 'demo',
    resonance: resonant,
    verdict: resonant === 'deep'
      ? `“${input.word}” settles deep into the wireframe. The resonance window widens cleanly.`
      : resonant === 'partial'
      ? `“${input.word}” trembles near the surface. Tune carefully through the interference.`
      : `“${input.word}” strikes dissonant noise against the seam. The static tightens around the core.`,
    physics: {
      mode: resonant === 'deep' ? 'calm' : resonant === 'dissonant' ? 'tremor' : 'tidal',
      tension: resonant === 'dissonant' ? 1.25 : 0.72,
      driftScale: resonant === 'dissonant' ? 1.25 : 0.9,
      resonanceWindow: resonant === 'deep' ? 0.31 : resonant === 'dissonant' ? 0.17 : 0.24,
      toneInterval: resonant === 'deep' ? 1.5 : resonant === 'dissonant' ? 1.32 : 1.44
    }
  }
}

export function demoOracleSlip(input: OracleSlipInput): OracleSlipResponse {
  if (input.language === 'de') {
    const map = {
      seam: `Ein Anker brach (${input.anchorsRemaining} verbleiben). Die Naht duldet keine Eile.`,
      collapse: `Die Fliehkräfte des Rücklaufs haben einen Anker gesprengt (${input.anchorsRemaining} verbleiben).`,
      harmonic: `Zu viel Dissonanz hat den Klang zerrissen (${input.anchorsRemaining} Anker verbleiben).`
    }
    return { source: 'demo', whisper: map[input.puzzle] }
  }
  const map = {
    seam: `An anchor fractured (${input.anchorsRemaining} left). Do not force the seam—trace its sway.`,
    collapse: `The outer current tore an anchor loose (${input.anchorsRemaining} left). Guard the shrinking eye.`,
    harmonic: `Static overwhelmed the signal (${input.anchorsRemaining} left). Leave dissonance swiftly.`
  }
  return { source: 'demo', whisper: map[input.puzzle] }
}

export function demoOracleBargain(input: OracleBargainInput): OracleBargainResponse {
  if (input.language === 'de') {
    return {
      source: 'demo',
      question: `Alle drei Anker sind erloschen. Bevor die Stille dich ganz verschlingt: Was verdient es an diesem ${input.word ? `Echo („${input.word}“)` : 'Durchgang'}, noch einen Atemzug weitergetragen zu werden?`
    }
  }
  return {
    source: 'demo',
    question: `All three anchors have fractured. Before the void seals this passage forever: why does this ${input.word ? `echo (“${input.word}”)` : 'signal'} still deserve one fragile breath?`
  }
}

export function demoOracleBargainJudge(input: OracleBargainJudgeInput): OracleBargainJudgeResponse {
  const clean = input.answer.trim()
  const words = clean.split(/\s+/).filter(Boolean)
  const incoherent = clean.length < 8 || words.length < 2 || /^(no|none|nothing|idk|quit|give up|nein|nichts|egal|test)$/i.test(clean) || /(.)\1{4,}/.test(clean)
  const spared = !incoherent
  if (input.language === 'de') {
    return {
      source: 'demo',
      spared,
      reply: spared
        ? 'Deine Worte halten noch genug Gewicht. Ein einziger zerbrechlicher Anker glimmt wieder auf—verspiele ihn nicht.'
        : 'Ausweichen trägt kein Licht durch die Dunkelheit. Die Schwelle schließt sich jetzt.'
    }
  }
  return {
    source: 'demo',
    spared,
    reply: spared
      ? 'Enough weight remains in those words to bind the edge. One fragile anchor catches fire again—hold it steady.'
      : 'Evasion leaves nothing to anchor in the dark. The membrane closes behind you.'
  }
}

const PRELUDE_EN: [string, string][] = [
  ['A membrane stirs before the hour of its opening.', 'Nothing you have carried yet is yet visible.'],
  ['The light arrives before the question of who wakes.', 'A quiet edge, unmeasured.'],
  ['Something held its breath all through the last life.', 'It releases now, softly.']
]

const PRELUDE_DE: [string, string][] = [
  ['Eine Membran regt sich vor der Stunde ihrer Öffnung.', 'Nichts von dem, was du getragen hast, ist schon sichtbar.'],
  ['Das Licht kommt vor der Frage, wer erwacht.', 'Ein stiller Rand, unvermisst.'],
  ['Etwas hielt den Atem das letzte Leben lang an.', 'Es löst sich nun, leise.']
]

export function demoOraclePrelude(input: OraclePreludeInput): OraclePreludeResponse & { source: 'demo' } {
  const bucket = input.bestAttunement >= 70 ? 'high' : input.bestAttunement >= 40 ? 'mid' : 'low'
  const key = `prelude:${input.language}:${input.hasSeed ? 1 : 0}:${input.motif ?? 'none'}:${bucket}`
  const index = fnvHash(key) % 3
  const [line1, line2] = (input.language === 'de' ? PRELUDE_DE : PRELUDE_EN)[index]
  return { line1, line2, source: 'demo' }
}

export const MUTATION_PRESETS: MutationPreset[] = [
  {
    field: 'tension',
    delta: -0.06,
    whisperEn: 'Tonight the seam breathes slower.',
    whisperDe: 'Heute Nacht atmet die Naht langsamer.'
  },
  {
    field: 'resonanceWindow',
    delta: 0.015,
    whisperEn: 'The ring listens a fraction wider.',
    whisperDe: 'Der Ring hört einen Hauch weiter.'
  },
  {
    field: 'driftScale',
    delta: 0.05,
    whisperEn: 'The core drifts with a longer breath.',
    whisperDe: 'Der Kern treibt mit längerem Atem.'
  },
  {
    field: 'toneInterval',
    delta: 0.08,
    whisperEn: 'The chord holds one note longer.',
    whisperDe: 'Der Akkord hält einen Ton länger.'
  },
  {
    field: 'tension',
    delta: 0.05,
    whisperEn: 'The seam pulls a shade tighter.',
    whisperDe: 'Die Naht zieht sich eine Spur enger.'
  }
]

export function pickMutation(
  input: Omit<OracleMutateInput, 'stage' | 'language' | 'field' | 'delta' | 'demoWhisper'>
): MutationPreset {
  const key = `mut:${input.hasSeed ? 1 : 0}:${input.seedFlavor}:${input.motif ?? 'none'}:${input.bestAttunement >= 70 ? 'h' : input.bestAttunement >= 40 ? 'm' : 'l'}`
  return MUTATION_PRESETS[fnvHash(key) % MUTATION_PRESETS.length]
}

export function demoOracleMutate(input: OracleMutateInput): OracleMutateResponse & { source: 'demo' } {
  const preset = pickMutation(input)
  return {
    whisper: input.language === 'de' ? preset.whisperDe : preset.whisperEn,
    source: 'demo'
  }
}

export function applyMutation(physics: SemanticPhysics, preset: MutationPreset): SemanticPhysics {
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
  const next = { ...physics }
  next[preset.field] = clamp(
    physics[preset.field] + preset.delta,
    preset.field === 'tension' ? 0.35 : preset.field === 'driftScale' ? 0.7 : preset.field === 'resonanceWindow' ? 0.14 : 1.15,
    preset.field === 'tension' ? 1.35 : preset.field === 'driftScale' ? 1.35 : preset.field === 'resonanceWindow' ? 0.34 : 1.75
  )
  return next
}

export function demoOracleSynthesize(input: OracleSynthesizeInput): OracleSynthesizeResponse {
  const [first, second] = [input.nodeALabel, input.nodeBLabel].sort()
  const hash = fnvHash(`${first}::${second}`)
  const phrases = input.language === 'de'
    ? [
        `„${first}“ und „${second}“ halten dieselbe unsichtbare Linie über ein Leben hinweg.`,
        `Zwischen „${first}“ und „${second}“ bleibt eine Spannung, die kein Leben allein trägt.`,
        `„${first}“ antwortet auf „${second}“ mit der Erinnerung an einen ungeteilten Weg.`
      ]
    : [
        `${first} and ${second} hold the same invisible line across a life.`,
        `Between ${first} and ${second}, a tension remains that no life carries alone.`,
        `${first} answers ${second} with the memory of one continuous path.`
      ]
  if (input.language === 'de') {
    return {
      source: 'demo',
      synthesis: phrases[hash % phrases.length]
    }
  }
  return {
    source: 'demo',
    synthesis: phrases[hash % phrases.length]
  }
}

export function demoOracleRemains(input: OracleRemainsInput): OracleRemainsResponse {
  const fmt = new Intl.NumberFormat(input.language).format(input.daysLived)
  const stance = input.stance || (input.language === 'de' ? 'ungesagte Schwelle' : 'quiet threshold')
  const mem = input.memories?.filter(Boolean).join(' · ')
  if (input.language === 'de') {
    return {
      source: 'demo',
      title: `Spur von „${input.word}“ nach ${fmt} Tagen`,
      epilogue: `Aus ${fmt} gelebten Tagen nahmst du „${stance}“ mit durch den Rücklauf${input.slips > 0 ? ` (${input.slips} Risse an der Grenze)` : ''}. Das Wort „${input.word}“ blieb als ruhiger Abdruck zurück.`,
      nodeInsights: {
        origin: `${fmt} Umdrehungen der Erde formten das Ausgangsgewicht vor dem ersten Schnitt.`,
        crossing: `Du hast „${stance}“ mit durch die Naht genommen.`,
        singularity: mem ? `Im Rücklauf leuchteten drei Bilder nach: ${mem}.` : `Bei Null waren noch ${input.anchorsRemaining}/3 Anker übrig.`,
        echo: `„${input.word}“ hat eine Spur in der Membran hinterlassen.`,
        listening: input.bargainAnswer
          ? `Nach drei Rissen hielt dein letzter Satz die Schwelle offen: „${input.bargainAnswer}“.`
          : `Mit ${input.anchorsRemaining}/3 verbliebenen Ankern schloss sich die Resonanz ohne Hast.`
      }
    }
  }
  return {
    source: 'demo',
    title: `Residue of “${input.word}” after ${fmt} days`,
    epilogue: `Across ${fmt} days, you carried “${stance}” through the collapse${input.slips > 0 ? ` despite ${input.slips} fracture(s) at the edge` : ' without breaking an anchor'}, leaving “${input.word}” etched into the boundary.`,
    nodeInsights: {
      origin: `${fmt} slow orbits established the density that met the outer boundary.`,
      crossing: `You carried “${stance}” through the seam.`,
      singularity: mem ? `Three splinters hovered as time reversed: ${mem}` : `At zero, ${input.anchorsRemaining} of 3 anchors remained.`,
      echo: `“${input.word}” left a trace in the membrane.`,
      listening: input.bargainAnswer
        ? `When the third anchor broke, your plea bound one ember back: “${input.bargainAnswer}”.`
        : `${input.anchorsRemaining} of 3 anchors endured to witness the fragment return.`
    }
  }
}
