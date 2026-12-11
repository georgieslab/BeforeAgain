import type { WordEcho } from './echo'
import type { Motif, SemanticPhysics } from '../shared/story'
import type { MusicNote } from './soundscape'

// Material coordinates stay fixed. Neighbouring filaments always meet at the
// same moving vertex, including along the two matching edges of the seam.
type Vertex = {
  x: number; y: number; z: number; u: number; v: number; side: number
  bend: number; twist: number; distance: number; radius: number; light: number; weaveArrival: number
  sinLatitude: number; cosLatitude: number
}

export const AWAKENING_DURATION_MS = 2550
export const SCENE_ONE_REVEAL_MS = 510
const closingDuration = 3800
export const rewindTiming = { finalDigits: 5.2, zero: 7.2, darkness: 7.4, complete: 8.1 }

export function finalRewindStepDuration(days: number) {
  return (rewindTiming.zero - rewindTiming.finalDigits) / Math.max(1, Math.min(days, 10))
}

function smoothBetween(value: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

const fieldCenter = { x: 0.51, y: 0.49 }
const fitScale = (width: number, height: number) => Math.min(width * 0.308, height * 0.392)
const reframingDuration = 650
type Framing = { x: number; y: number; scale: number }

// Three travelling threads share the surface's longitude/latitude grid.
// The fabric closes first along each thread, then across the space between them.
const anchorCount = 3
const longitudeTurns = (latitude: number) => 0.82 * latitude + 0.08 * Math.sin(latitude * 2 * Math.PI)

export function makeSurface(compact: boolean) {
  const columns = compact ? 32 : 54
  const rows = compact ? 30 : 48
  const points: Vertex[] = [], edges: number[] = [], junctions: number[] = []
  for (const side of [-1, 1]) {
    const start = points.length
    for (let i = 0; i <= columns / 2; i++) {
      for (let j = 0; j <= rows; j++) {
        const column = i + (side === 1 ? columns / 2 : 0)
        const interior = j > 0 && j < rows && i > 0 && i < columns / 2
        const skew = interior ? .36 * Math.sin(j * 1.58 + column * .83) : 0
        const u = 2 * (column + skew) / columns - 1
        const v = 2 * (j + (interior ? .31 * Math.sin(column * 1.24 - j * .97) : 0)) / rows - 1
        const s = u * Math.sqrt(1 - .59 * v * v)
        const t = v * Math.sqrt(1 - .47 * u * u)
        const angle = 2.65 * t + 1.38 * s + .55 * Math.sin(3.7 * s)
        const x = 1.22 * s + .16 * t + .12 * Math.sin(2.6 * t) * (1 - s * s)
        const y = .56 * t + .37 * Math.sin(angle) - .22 * Math.cos(3.9 * s - .7 * t) - .27 * s
        const z = .58 * Math.cos(angle) + .40 * Math.sin(3.4 * s + 1.1 * t) + .11 * Math.cos(5.2 * t - 2.2 * s)
        const distance = Math.hypot(s + .69, t - .25)
        const radius = Math.hypot(s, 0.95 * t)
        const id = points.length
        const latitude = (v + 1) / 2
        const sinLatitude = Math.sin(v * Math.PI / 2)
        const cosLatitude = Math.cos(v * Math.PI / 2)
        const threadPhase = ((u + 1) / 2 - longitudeTurns(latitude)) * anchorCount
        const betweenThreads = 2 * Math.abs(threadPhase - Math.round(threadPhase))
        const weaveArrival = 0.72 * latitude + 0.17 * betweenThreads * cosLatitude
        points.push({ x, y, z, u, v, side, distance, radius, weaveArrival, sinLatitude, cosLatitude,
          bend: Math.cos(s * 2.2) * Math.sin(t * 1.8 + .4),
          twist: Math.sin(s * 2.6 + t * .7) * Math.cos(t * 2.7),
          light: 2.9 * s - 2.3 * t + .8 * Math.sin(angle) })
        if (j && !(side === 1 && i === 0)) edges.push(id - 1, id)
        if (i) edges.push(id - rows - 1, id)
        if (i && j) {
          // Change the triangulation with the local curvature.
          if (Math.sin(3.1 * u - 2.2 * v) > 0) edges.push(id - rows - 2, id)
          else edges.push(id - rows - 1, id - 1)
        }
        if ((id - start) % 83 === 15 && interior) junctions.push(id)
      }
    }
  }
  const threads = Array.from({ length: anchorCount }, (_, strand) =>
    Array.from({ length: rows + 1 }, (_, row) => {
      const column = ((longitudeTurns(row / rows) + strand / anchorCount) % 1) * columns
      const left = Math.floor(column)
      // Each half of the membrane owns its own copy of the seam column.
      const first = (left + Number(left >= columns / 2)) * (rows + 1) + row
      return { first: first * 4, next: (first + rows + 1) * 4, mix: column - left }
    }))
  const rims = [0, points.length - rows - 1].map(first =>
    Array.from({ length: rows + 1 }, (_, row) => first + row))
  return { points, edges: Uint16Array.from(edges), junctions, threads, rims }
}

const threadColors = ['166,241,247', '191,170,255', '255,219,207']

function drawTravellingThreads(ctx: CanvasRenderingContext2D, mesh: ReturnType<typeof makeSurface>,
  projected: Float32Array, progress: number, compact: boolean) {
  const opacity = Math.min(1, (1 - progress) / 0.2)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  mesh.threads.forEach((thread, strand) => {
    const color = threadColors[strand]
    const head = Math.min(1, progress / 0.72) * (thread.length - 1)
    const path = new Path2D()
    const tail = new Path2D()
    let x = 0, y = 0
    for (let row = 0; row <= Math.ceil(head); row++) {
      const { first, next, mix } = thread[row]
      const step = Math.min(1, head - row + 1)
      const tx = projected[first] + mix * (projected[next] - projected[first])
      const ty = projected[first + 1] + mix * (projected[next + 1] - projected[first + 1])
      x += (tx - x) * step
      y += (ty - y) * step
      if (row === 0) path.moveTo(x, y)
      else path.lineTo(x, y)
      if (row <= head - 4 || row === 0) tail.moveTo(x, y)
      else tail.lineTo(x, y)
    }
    ctx.strokeStyle = 'rgb(' + color + ')'
    ctx.globalAlpha = opacity * 0.64
    ctx.lineWidth = compact ? 0.8 : 1.15
    ctx.stroke(path)
    ctx.globalAlpha = opacity * 0.14
    ctx.lineWidth = compact ? 3 : 5
    ctx.stroke(tail)
    const radius = compact ? 9 : 15
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
    glow.addColorStop(0, '#fff')
    glow.addColorStop(0.09, 'rgb(' + color + ')')
    glow.addColorStop(0.29, 'rgba(' + color + ',.38)')
    glow.addColorStop(1, 'rgba(' + color + ',0)')
    ctx.globalAlpha = opacity
    ctx.fillStyle = glow
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  })
  ctx.restore()
}

function drawOpeningSeam(ctx: CanvasRenderingContext2D, mesh: ReturnType<typeof makeSurface>,
  projected: Float32Array, progress: number, buildProgress: number) {
  const strength = smoothBetween(progress, .015, .20) * (1 - smoothBetween(progress, .43, .78))
  if (strength <= 0) return

  ctx.save()
  ctx.lineCap = 'round'
  const reach = .055 + .445 * smoothBetween(progress, .035, .43)
  for (let side = 0; side < mesh.rims.length; side++) {
    const rim = mesh.rims[side]
    const first = (.5 - reach) * (rim.length - 1)
    const last = (.5 + reach) * (rim.length - 1)
    ctx.beginPath()
    for (let row = Math.floor(first); row < last; row++) {
      const a = rim[row], b = rim[row + 1]
      if ((mesh.points[a].weaveArrival + mesh.points[b].weaveArrival) * .5 > buildProgress) continue
      const from = Math.max(0, first - row)
      const to = Math.min(1, last - row)
      const ax = projected[a * 4], ay = projected[a * 4 + 1]
      const dx = projected[b * 4] - ax, dy = projected[b * 4 + 1] - ay
      ctx.moveTo(ax + dx * from, ay + dy * from)
      ctx.lineTo(ax + dx * to, ay + dy * to)
    }
    ctx.strokeStyle = side === 0 ? '#94e9f5' : '#c0a6fb'
    ctx.globalAlpha = .12 * strength
    ctx.lineWidth = 9
    ctx.stroke()
    ctx.globalAlpha = .32 * strength
    ctx.lineWidth = 3.2
    ctx.stroke()
    ctx.strokeStyle = '#e1f5fc'
    ctx.globalAlpha = .82 * strength
    ctx.lineWidth = 1.25
    ctx.stroke()
  }
  ctx.restore()
}

function drawClosingTrace(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, progress: number) {
  const appear = smoothBetween(progress, .22, .69)
  if (appear === 0) return
  const settle = smoothBetween(progress, .61, 1)
  const reach = scale * (.77 - .39 * settle)
  const glowRadius = scale * (.86 - .29 * settle)
  ctx.save()
  ctx.translate(x, y)

  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, glowRadius)
  halo.addColorStop(0, '#fae2af37')
  halo.addColorStop(.24, '#e3afd324')
  halo.addColorStop(.58, '#a08cf416')
  halo.addColorStop(1, '#a08cf400')
  ctx.fillStyle = halo
  ctx.globalAlpha = appear * (.84 - .24 * settle)
  ctx.fillRect(-glowRadius, -glowRadius, 2 * glowRadius, 2 * glowRadius)

  const filament = ctx.createLinearGradient(-reach, 0, reach, 0)
  filament.addColorStop(0, '#9e91ef00')
  filament.addColorStop(.21, '#aeabf2a0')
  filament.addColorStop(.5, '#fff0cf')
  filament.addColorStop(.77, '#afe0eb')
  filament.addColorStop(1, '#afe0eb00')
  ctx.strokeStyle = filament
  for (let strand = -3; strand <= 3; strand++) {
    const bend = (strand * .10 + .03) * scale * (1 - .69 * settle)
    ctx.globalAlpha = appear * (strand === 0 ? .8 : (.42 - .24 * settle))
    ctx.lineWidth = strand === 0 ? 1.15 : .64
    ctx.beginPath()
    ctx.moveTo(-reach, 0)
    ctx.bezierCurveTo(-reach * .56, bend, -reach * .21, -bend * .31, 0, 0)
    ctx.bezierCurveTo(reach * .21, bend * .31, reach * .56, -bend, reach, 0)
    ctx.stroke()
  }

  const dust = appear * (1 - settle)
  if (dust > 0) {
    ctx.fillStyle = '#f3daf2'
    for (let i = 0; i < 28; i++) {
      const angle = i * 2.39996
      const radius = scale * (.12 + .76 * ((i * 13 % 29) / 28)) * (.56 + progress * .62)
      ctx.globalAlpha = dust * (.12 + .52 * ((i * 7 % 11) / 10))
      ctx.beginPath()
      ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius * .57, i % 7 === 0 ? 1.32 : .68, 0, 2 * Math.PI)
      ctx.fill()
    }
  }

  const emberRadius = 12 + 6 * (1 - settle)
  const ember = ctx.createRadialGradient(0, 0, 0, 0, 0, emberRadius)
  ember.addColorStop(0, '#fff9e9')
  ember.addColorStop(.14, '#fff0c9')
  ember.addColorStop(.24, '#efbca66d')
  ember.addColorStop(1, '#efbca600')
  ctx.globalAlpha = appear
  ctx.fillStyle = ember
  ctx.fillRect(-emberRadius, -emberRadius, emberRadius * 2, emberRadius * 2)
  ctx.restore()
}

function drawBirthHorizon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  opts: {
    previewFrac: number
    previewReady: boolean
    isCrossing: boolean
    crossProgress: number
    entered: boolean
    days: number
    alpha: number
  }
) {
  const { previewFrac, previewReady, isCrossing, crossProgress, entered, days, alpha } = opts
  if (alpha <= 0.01 || scale < 20) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.22)

  if (!entered && (previewFrac > 0 || previewReady)) {
    const rx = scale * (previewReady ? 1.04 : 0.92 + 0.10 * previewFrac)
    const ry = rx * 0.44
    const arcSpan = Math.PI * (previewReady ? 1.05 : 0.32 + 0.56 * previewFrac)
    ctx.strokeStyle = previewReady ? '#a2eaf4' : '#8cb8de'
    ctx.lineCap = 'round'
    ctx.lineWidth = previewReady ? 1.25 : 0.9
    ctx.globalAlpha = alpha * (previewReady ? 0.34 : 0.16 * previewFrac)
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, -arcSpan, arcSpan)
    ctx.stroke()

    if (previewReady) {
      ctx.strokeStyle = '#b49df6'
      ctx.lineWidth = 0.85
      ctx.globalAlpha = alpha * 0.24
      ctx.beginPath()
      ctx.ellipse(0, 0, rx * 1.12, ry * 1.12, 0.12, Math.PI * 0.18, Math.PI * 0.88)
      ctx.stroke()
    }
    ctx.restore()
    return
  }

  if (entered) {
    const crossEase = !isCrossing
      ? 1
      : crossProgress < 0.22
        ? (crossProgress / 0.22) ** 2 * 0.03
        : 0.03 + 0.97 * (1 - (1 - (crossProgress - 0.22) / 0.78) ** 4.2)
    const arrive = isCrossing && crossProgress >= 0.88
      ? Math.sin(Math.PI * Math.min(1, (crossProgress - 0.88) / 0.12))
      : 0
    const fadeOut = isCrossing ? 1 : 0.44
    const rx = scale * (1.03 + 0.08 * arrive)
    const ry = rx * 0.43

    const grad = ctx.createLinearGradient(-rx, 0, rx, 0)
    grad.addColorStop(0, 'rgba(138, 178, 245, .35)')
    grad.addColorStop(0.5, 'rgba(162, 234, 244, .92)')
    grad.addColorStop(1, 'rgba(176, 148, 250, .45)')

    const sweepEnd = -Math.PI * 0.85 + Math.PI * 1.9 * crossEase
    ctx.strokeStyle = grad
    ctx.lineCap = 'round'
    ctx.lineWidth = isCrossing ? 1.25 + arrive * 0.9 : 0.85
    ctx.globalAlpha = alpha * (0.36 + 0.32 * arrive) * fadeOut
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, -Math.PI * 0.85, sweepEnd)
    ctx.stroke()

    // Fine temporal epoch ticks distributed proportionally around the orbital ring
    const tickCount = Math.max(6, Math.min(26, Math.round(Math.log2(Math.max(2, days)) * 1.9)))
    const litTicks = Math.floor(tickCount * crossEase)
    ctx.strokeStyle = '#bceeff'
    ctx.lineWidth = 0.85
    ctx.globalAlpha = alpha * 0.30 * fadeOut
    for (let i = 0; i < litTicks; i++) {
      const a = -Math.PI * 0.85 + (i / tickCount) * Math.PI * 1.9
      const ca = Math.cos(a), sa = Math.sin(a)
      const inner = 0.96, outer = i % 5 === 0 ? 1.07 : 1.025
      ctx.beginPath()
      ctx.moveTo(ca * rx * inner, sa * ry * inner)
      ctx.lineTo(ca * rx * outer, sa * ry * outer)
      ctx.stroke()
    }

    // Leading light traveler while counting up, blooming cleanly on arrival
    if (isCrossing && crossProgress < 0.99) {
      const hx = Math.cos(sweepEnd) * rx
      const hy = Math.sin(sweepEnd) * ry
      const hr = 11 + arrive * 14
      const headGlow = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr)
      headGlow.addColorStop(0, '#ffffff')
      headGlow.addColorStop(0.18, 'rgba(162, 234, 244, .9)')
      headGlow.addColorStop(0.55, 'rgba(154, 125, 243, .32)')
      headGlow.addColorStop(1, 'rgba(154, 125, 243, 0)')
      ctx.globalAlpha = alpha * (0.88 - crossProgress * 0.2)
      ctx.fillStyle = headGlow
      ctx.fillRect(hx - hr, hy - hr, hr * 2, hr * 2)
    }
  }
  ctx.restore()
}

export type Phase = 'birth' | 'death' | 'rewind' | 'question' | 'waiting' | 'rebirth'
export type StrokeType = 'insert' | 'delete'
export type MembraneStroke = {
  id: number
  type: StrokeType
  char?: string
  code?: number
  index?: number
}
export type ClaudeMood = 'calm' | 'tidal' | 'tremor' | 'crystalline' | 'slip' | 'bargain' | 'spared' | 'deep' | 'dissonant' | 'partial' | 'recall'
export type ClaudePulse = { id: number; mood: ClaudeMood }
export type MembraneState = {
  phase: Phase
  booting?: boolean
  started?: boolean
  awakeningAt?: number | null
  rewindStartedAt?: number | null
  closingAt?: number | null
  entered: boolean
  gathered: boolean
  edits: number
  previewDays?: number | null
  dateProgress?: number
  stroke?: MembraneStroke | null
  days?: number
  echo?: WordEcho | null
  quiescent?: boolean
  seamAperture?: number
  tuning?: { consonance: number; staticLoad: number } | null
  physics?: SemanticPhysics | null
  claudePulse?: ClaudePulse | null
  musicOn?: boolean
  musicNote?: MusicNote | null
  mood?: Motif | null
}

const phases = {
  birth:    { size: 1,    brightness: 1,   bend: .04, speed: 1 },
  death:    { size: .83,  brightness: .44, bend: -.18, speed: .5 },
  rewind:   { size: .93,  brightness: .86, bend: -.08, speed: -1.45 },
  question: { size: .76,  brightness: .43, bend: -.22, speed: .26 },
  waiting:  { size: .89,  brightness: .78, bend: .12, speed: .75 },
  rebirth:  { size: .92,  brightness: 1,   bend: .18, speed: .8 }
}
const inks = ['122,157,238', '154,125,243', '168,220,235', '210,205,248']
const velvetInks = ['136,144,228', '184,126,238', '158,224,238', '238,184,208'] // Warm nocturnal velvet: amethyst, rose-gold, moonlit cyan
const bands = 8
const colors = inks.flatMap(ink => Array.from({ length: bands }, (_, i) =>
  'rgba(' + ink + ',' + (.12 + .78 * i / (bands - 1)).toFixed(3) + ')'))
const velvetColors = velvetInks.flatMap(ink => Array.from({ length: bands }, (_, i) =>
  'rgba(' + ink + ',' + (.14 + .80 * i / (bands - 1)).toFixed(3) + ')'))

type ActiveRipple = {
  id: number
  type: StrokeType
  age: number
  speed: number
  maxAge: number
  amplitude: number
  originU: number
  originV: number
  angularM: number
  freq: number
  chirality: number
  hueDelta: number
  isLetter: boolean
}

export function letterWave(char: string, index = 0, type: StrokeType = 'insert', codeOverride?: number) {
  const code = codeOverride ?? (char.codePointAt(0) ?? 65)
  const ch = char.toLowerCase()
  const theta = ((code * 137.508 + index * 43.7) * Math.PI) / 180
  const rad = 0.14 + ((code % 13) / 12) * 0.56
  const originU = Math.cos(theta) * rad
  const originV = Math.sin(theta) * rad
  const isVowel = /[aeiouäöüy]/.test(ch)
  const isHard = /[bcdgkptxz]/.test(ch)
  const dir = (code % 2 === 0 ? 1 : -1)

  const angularM = isVowel ? 2 + (code % 2) : isHard ? 4 + (code % 3) : 3 + (code % 2)
  const freq = isVowel ? 9 : isHard ? 20 : 14
  const chirality = dir * (isVowel ? 0.18 : isHard ? 0.28 : 0.44)
  const speed = isVowel ? 1.15 : isHard ? 1.65 : 1.35
  const maxAge = type === 'delete' ? 1.15 : (isVowel ? 1.65 : isHard ? 1.35 : 1.50)
  const amplitude = type === 'delete' ? -0.095 : (isVowel ? 0.16 : isHard ? 0.145 : 0.14)
  const hueDelta = ((code % 11) - 5) * 0.11
  return {
    originU,
    originV,
    angularM,
    freq,
    chirality: type === 'delete' ? -chirality : chirality,
    speed,
    maxAge,
    amplitude,
    hueDelta
  }
}

export function mountSurface(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const field = canvas.parentElement!
  const stage = field.closest('main')!
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  let compact = false, mesh = makeSurface(false)
  let projected = new Float32Array(mesh.points.length * 4)
  const buckets = colors.map(() => [] as number[])
  let state: MembraneState = { phase: 'birth', booting: true, started: false, entered: false, gathered: false, edits: 0 }
  let initialized = false
  let isBuilding = false
  let buildAge = 0
  const buildDuration = 3.5
  let width = 1, height = 1, ratio = 1, frame = 0, previous = 0, visible = true
  let framing: Framing | null = null
  let framingChange: { from: Framing; at: number } | null = null
  let time = 0, phaseAge = 0, size = 1, brightness = 1, bend = .04
  let aimX = 0, aimY = 0, panX = 0, panY = 0

  let ripples: ActiveRipple[] = []
  let rippleIdCounter = 0
  let lastStrokeId = 0
  let interactionGlow = 0
  let isCrossing = false
  let crossingAge = 0
  const crossingDuration = 2.65
  let buildAgeAtPlay = 0
  let lastYaw = 0
  let turnToSeam = 0
  let lastClaudePulseId = 0
  let claudeWave: { age: number; mood: ClaudeMood } | null = null
  let recallWaveAge: number | null = null
  let lastMusicNoteId = 0
  let noteWaves: { age: number; targetR: number; intensity: number; tint: number }[] = []
  const physWeights = { calm: 0, tidal: 0, tremor: 0, crystalline: 0 }
  let physTension = 0.75
  let physWindow = 0.24
  let moodX = 0, moodY = 0, moodYaw = 0, moodPitch = 0, moodKick = 0, moodScale = 1, moodSpin = 0

  function triggerRipple(stroke: StrokeType | Omit<MembraneStroke, 'id'>) {
    if (preference.matches) return
    const id = ++rippleIdCounter
    const type: StrokeType = typeof stroke === 'string' ? stroke : stroke.type
    const char = typeof stroke === 'string' ? undefined : stroke.char

    if (char) {
      const idx = (typeof stroke === 'object' && stroke.index) ? stroke.index : 0
      const code = (typeof stroke === 'object' && stroke.code) ? stroke.code : undefined
      const wave = letterWave(char, idx, type, code)
      ripples.push({ id, type, age: 0, ...wave, isLetter: true })
      interactionGlow = Math.min(0.42, interactionGlow + (type === 'insert' ? 0.17 : 0.09))
    } else if (type === 'insert') {
      ripples.push({
        id, type: 'insert', age: 0, speed: 1.25, maxAge: 1.35, amplitude: 0.125,
        originU: 0, originV: 0, angularM: 0, freq: 12, chirality: 0, hueDelta: 0, isLetter: false
      })
      interactionGlow = Math.min(0.40, interactionGlow + 0.18)
    } else {
      ripples.push({
        id, type: 'delete', age: 0, speed: 1.25, maxAge: 1.15, amplitude: -0.065,
        originU: 0, originV: 0, angularM: 0, freq: 12, chirality: 0, hueDelta: 0, isLetter: false
      })
      interactionGlow = Math.min(0.30, interactionGlow + 0.08)
    }
    if (ripples.length > 10) ripples.shift()
  }

  function triggerCrossing() {
    if (preference.matches) return
    isCrossing = true
    crossingAge = 0
    interactionGlow = Math.min(0.45, interactionGlow + 0.25)
  }

  function currentFraming(now: number, target: Framing) {
    if (!framingChange) return target
    const { from, at } = framingChange
    const t = smoothBetween(now - at, 0, reframingDuration)
    return {
      x: from.x + (target.x - from.x) * t,
      y: from.y + (target.y - from.y) * t,
      scale: from.scale + (target.scale - from.scale) * t
    }
  }

  function applyFraming(now: number, active: boolean) {
    if (!framing || !framingChange) return
    if (!active || now - framingChange.at >= reframingDuration) {
      framingChange = null
      canvas.style.removeProperty('transform')
      return
    }
    const view = currentFraming(now, framing)
    canvas.style.transform = `translate(${view.x - framing.x}px, ${view.y - framing.y}px) scale(${view.scale / framing.scale})`
  }

  function triggerClaudeWave(mood: ClaudeMood) {
    if (mood === 'recall') {
      recallWaveAge = 0
      interactionGlow = Math.min(0.48, interactionGlow + 0.20)
      return
    }
    if (preference.matches) return
    claudeWave = { age: 0, mood }
    interactionGlow = Math.min(0.65, interactionGlow + 0.34)
  }

  function triggerBuild() {
    if (preference.matches) return
    isBuilding = true
    buildAge = 0
  }

  function paint(dt: number, now = performance.now()) {
    const still = preference.matches
    const closingProgress = state.closingAt == null ? 0
      : still ? 1 : Math.max(0, Math.min(1, (now - state.closingAt) / closingDuration))
    if (closingProgress >= 1) {
      ctx!.clearRect(0, 0, width, height)
      drawClosingTrace(ctx!, width * fieldCenter.x, height * fieldCenter.y, fitScale(width, height), 1)
      return
    }
    const closingFold = smoothBetween(closingProgress, .16, .86)
    const lastBreath = smoothBetween(closingProgress, 0, .28) * (1 - smoothBetween(closingProgress, .31, .68))

    if (state.booting === true && !still) {
      ctx!.clearRect(0, 0, width, height)
      return
    }

    if (!still && dt > 0) {
      for (let r = 0; r < ripples.length; r++) ripples[r].age += dt
      ripples = ripples.filter(r => r.age < r.maxAge)
      interactionGlow += (0 - interactionGlow) * (1 - Math.exp(-dt * 3.6))
    }

    let crossProgress = 0
    if (isCrossing && !still) {
      crossingAge += dt
      crossProgress = Math.min(1, crossingAge / crossingDuration)
      if (crossProgress >= 1) isCrossing = false
    }

    if (claudeWave && !still && dt > 0) {
      claudeWave.age += dt
      if (claudeWave.age >= 2.3) claudeWave = null
    }
    if (recallWaveAge !== null && !still && dt > 0) {
      recallWaveAge += dt
      if (recallWaveAge >= 0.9) recallWaveAge = null
    }
    if (noteWaves.length > 0 && !still && dt > 0) {
      for (let w = 0; w < noteWaves.length; w++) noteWaves[w].age += dt
      noteWaves = noteWaves.filter(w => w.age < 2.6)
    }

    const progress = state.awakeningAt == null || still
      ? 1
      : Math.max(0, Math.min(1, (now - state.awakeningAt) / AWAKENING_DURATION_MS))
    const isAwakening = progress < 1
    const onStartPage = state.started === false && state.awakeningAt == null
    applyFraming(now, isAwakening)
    if (still || (!onStartPage && !isAwakening)) isBuilding = false
    if (isBuilding) {
      buildAge = isAwakening
        ? buildAgeAtPlay + (buildDuration - buildAgeAtPlay) * smoothBetween(progress, 0, .34)
        : buildAge + dt
      if (buildAge >= buildDuration) isBuilding = false
    }
    const buildRaw = isBuilding ? buildAge / buildDuration : 1
    const buildProgress = buildRaw * (1.65 - 0.65 * buildRaw)
    const unfurl = Math.min(1, buildProgress / 0.9)
    const fullness = unfurl * unfurl * (3 - 2 * unfurl)

    const startWeight = onStartPage ? 1 : 1 - smoothBetween(progress, .29, .87)
    const seamTurn = smoothBetween(progress, 0, .32) * turnToSeam
    const drawIn = smoothBetween(progress, 0, .17) * (1 - smoothBetween(progress, .17, .46))
    const spread = smoothBetween(progress, .24, .43) * (1 - smoothBetween(progress, .52, .84))
    const wavefront = 1.22 * smoothBetween(progress, .19, .92)
    const waveStrength = smoothBetween(progress, .13, .30) * (1 - smoothBetween(progress, .60, .98))
    const bank = .12 * smoothBetween(progress, .08, .44) * (1 - smoothBetween(progress, .46, .94))
    const bankCos = Math.cos(bank), bankSin = Math.sin(bank)

    const contract = isCrossing ? Math.sin(Math.PI * Math.min(1, crossProgress / 0.44)) ** 1.45 : 0
    const crossEase = !isCrossing ? 0
      : crossProgress < 0.22
        ? (crossProgress / 0.22) ** 2 * 0.03
        : 0.03 + 0.97 * (1 - (1 - (crossProgress - 0.22) / 0.78) ** 4.2)
    const crossArrive = isCrossing && crossProgress >= 0.88
      ? Math.sin(Math.PI * Math.min(1, (crossProgress - 0.88) / 0.12))
      : 0
    const crossScaleMod = (1 - 0.15 * contract + 0.045 * crossArrive) * (1 - .075 * drawIn - .11 * spread)
    const radialPull = -0.14 * contract + 0.05 * crossArrive
    const openAperture = isCrossing ? Math.sin(Math.PI * Math.min(1, crossProgress / 0.62)) ** 2 * 0.86 : 0
    const crossWavefront = crossProgress * 1.95
    const crossWavefront2 = Math.max(0, crossProgress - 0.26) * 1.75
    const crossPulseFade = Math.max(0, 1 - crossProgress * 0.88)
    const datePreviewFrac = state.phase === 'birth' && !state.entered ? Math.max(0, Math.min(1, (state.dateProgress ?? 0) / 3)) : 0
    const datePreviewReady = state.phase === 'birth' && !state.entered && state.previewDays != null
    const moodApproach = still ? 1 : 1 - Math.exp(-dt * 3.2)
    const activeMood = onStartPage ? (state.mood ?? null) : null
    const tMoodX = activeMood === 'thread' || activeMood === 'ember' ? -0.075 : activeMood === 'shell' || activeMood === 'leaf' ? 0.075 : 0
    const tMoodY = activeMood === 'thread' || activeMood === 'shell' ? -0.06 : activeMood === 'ember' || activeMood === 'leaf' ? 0.06 : 0
    const tMoodYaw = activeMood === 'thread' ? -0.62 : activeMood === 'shell' ? 0.65 : activeMood === 'ember' ? -0.52 : activeMood === 'leaf' ? 0.55 : 0
    const tMoodPitch = activeMood === 'thread' ? -0.28 : activeMood === 'shell' ? -0.24 : activeMood === 'ember' ? 0.34 : activeMood === 'leaf' ? 0.30 : 0
    const tMoodScale = activeMood === 'ember' ? 1.09 : activeMood === 'leaf' ? 1.06 : activeMood === 'thread' ? 1.03 : activeMood === 'shell' ? 0.97 : 1
    const tMoodSpin = activeMood === 'ember' ? 0.42 : activeMood === 'thread' ? 0.24 : activeMood === 'shell' ? -0.26 : activeMood === 'leaf' ? 0.14 : 0
    moodX += (tMoodX - moodX) * moodApproach
    moodY += (tMoodY - moodY) * moodApproach
    moodYaw += (tMoodYaw - moodYaw) * moodApproach
    moodPitch += (tMoodPitch - moodPitch) * moodApproach
    moodScale += (tMoodScale - moodScale) * moodApproach
    moodSpin += (tMoodSpin - moodSpin) * moodApproach
    if (!still && moodKick > 0.001) moodKick *= Math.exp(-dt * 2.6)
    else moodKick = 0

    const centerX = width * (fieldCenter.x + moodX), centerY = height * (fieldCenter.y + moodY)

    const target = phases[state.phase]
    const approach = still ? 1 : 1 - Math.exp(-dt * 1.7)
    const physApproach = still ? 1 : 1 - Math.exp(-dt * 2.2)
    const reveal = state.phase === 'birth' && state.entered ? 1 : 0
    const activePhys = state.physics ?? null
    const targetMode = activePhys?.mode
    physWeights.calm += ((targetMode === 'calm' ? 1 : 0) - physWeights.calm) * physApproach
    physWeights.tidal += ((targetMode === 'tidal' ? 1 : 0) - physWeights.tidal) * physApproach
    physWeights.tremor += ((targetMode === 'tremor' ? 1 : 0) - physWeights.tremor) * physApproach
    physWeights.crystalline += ((targetMode === 'crystalline' ? 1 : 0) - physWeights.crystalline) * physApproach
    physTension += ((activePhys?.tension ?? 0.75) - physTension) * physApproach
    physWindow += ((activePhys?.resonanceWindow ?? 0.24) - physWindow) * physApproach

    const wCalm = physWeights.calm
    const wTidal = physWeights.tidal
    const wTremor = physWeights.tremor
    const wCrys = physWeights.crystalline
    const physIntensity = wCalm + wTidal + wTremor + wCrys
    const tScale = 0.65 + physTension * 0.55

    const oscRate = (state.echo?.oscillationRate ?? 1.0) * (activePhys ? 0.60 + physTension * 0.75 : 1.0)
    const harmRatio = state.echo?.harmonicRatio ?? 1.0
    const ecc = state.echo?.eccentricity ?? 0.0
    const disp = state.echo?.dispersion ?? 1.0

    size += (target.size + .075 * reveal - size) * approach
    brightness += (target.brightness + .08 * reveal - brightness) * approach
    bend += (target.bend + .19 * reveal - bend) * approach
    panX += ((still ? 0 : aimX) - panX) * approach
    panY += ((still ? 0 : aimY) - panY) * approach
    time += dt * target.speed * (state.quiescent ? 0.3 : oscRate)
    phaseAge += dt

    const rewindStartedAt = state.phase === 'rewind' && !still ? state.rewindStartedAt : null
    const isRewind = rewindStartedAt != null
    const rewindAge = isRewind ? Math.max(0, (now - rewindStartedAt) / 1000) : 0
    if (isRewind && rewindAge >= rewindTiming.darkness) {
      ctx!.clearRect(0, 0, width, height)
      return
    }

    const isQuestion = state.phase === 'question' && !still
    if (isQuestion && phaseAge < 0.08) {
      ctx!.clearRect(0, 0, width, height)
      return
    }
    if (isQuestion && phaseAge < 0.45) {
      ctx!.clearRect(0, 0, width, height)
      const pSpark = (phaseAge - 0.08) / 0.37
      const sparkRadius = 0.8 + 2.4 * Math.sin(Math.PI * pSpark * 0.5)
      const sparkAlpha = 0.85 * Math.sin(Math.PI * pSpark * 0.5)
      ctx!.fillStyle = '#d5f7ff'
      ctx!.globalAlpha = sparkAlpha
      ctx!.beginPath()
      ctx!.arc(centerX, centerY, sparkRadius, 0, 2 * Math.PI)
      ctx!.fill()
      ctx!.globalAlpha = 1
      return
    }

    const isRegen = isQuestion && phaseAge < 2.65
    let regenU = 0
    let regenLingeringSpark = 0
    if (isRegen) {
      regenU = (phaseAge - 0.45) / 2.20
      if (regenU < 0.55) {
        regenLingeringSpark = Math.max(0, 0.85 * (1 - regenU / 0.55))
      }
    }

    let rewindTension = 0
    let rewindConvergence = 0
    let rewindSpeedWave = 0
    let rewindPulseZ = 0
    let rewindPulseLight = 0
    let rewindSingularityScale = 1
    let rewindFlare = 0

    if (isRewind) {
      const t = rewindAge
      const D = state.days ?? 1000
      if (t < rewindTiming.finalDigits) {
        const u = Math.min(1, t / rewindTiming.finalDigits)
        const vNorm = D <= 10 ? 0 : Math.min(1, ((D - 10) / rewindTiming.finalDigits) * 6 * u * (1 - u * u) ** 2 / 1500)
        rewindTension = Math.sin(t * 85) * 0.0075 * (1 - u * 0.4)
        rewindConvergence = (t / rewindTiming.zero) ** 1.8
        rewindSpeedWave = 0.075 * vNorm
      } else if (t < rewindTiming.zero) {
        const tau = t - rewindTiming.finalDigits
        rewindConvergence = (t / rewindTiming.zero) ** 1.8
        const stepDuration = finalRewindStepDuration(D)
        const stepTime = (tau % stepDuration) / stepDuration
        const p = D === 0 ? 0 : Math.exp(-14 * stepTime) * Math.sin(Math.PI * stepTime)
        rewindPulseZ = p
        rewindPulseLight = p
      } else if (t < rewindTiming.darkness) {
        const mu = (t - rewindTiming.zero) / (rewindTiming.darkness - rewindTiming.zero)
        rewindSingularityScale = (1 - mu) ** 3
        rewindConvergence = 1.0
        rewindFlare = 1 - mu
      }
    }

    const breath = Math.sin(time * 0.40 * oscRate)
    const swell = Math.sin(time * 0.25 * harmRatio + 0.85)
    const startSpin = still ? 0 : time * 0.24
    const physYaw = (still ? 0 : wTidal * 0.16 * Math.sin(time * 0.45))
      + wCrys * 0.20
      - (still ? 0 : wTremor * 0.045 * Math.sin(time * 11))
    const physPitch = wCrys * 0.13 - (still ? 0 : wTidal * 0.10 * Math.cos(time * 0.40))
    const yaw = -0.19 + (still ? 0 : panX * 0.11) + 0.11 * Math.sin(time * 0.16) + startWeight * (0.42 + 0.28 * Math.sin(startSpin * 0.7) + moodYaw + moodKick * 0.55 + (still ? 0 : time * moodSpin)) + physYaw
    lastYaw = yaw
    const pitch = -0.32 + (still ? 0 : panY * 0.075) + 0.08 * swell + startWeight * (0.30 + moodPitch) + physPitch
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch)
    const tensionPull = physIntensity > 0.01 ? 1 - Math.max(-0.08, Math.min(0.11, (physTension - 0.78) * 0.13)) * physIntensity : 1
    const scale = fitScale(width, height) * size * crossScaleMod * tensionPull * (1 + startWeight * (moodScale - 1 + moodKick * 0.09))

    let rebirthOpening = 0
    if (state.phase === 'rebirth') {
      rebirthOpening = Math.sin(Math.PI * Math.min(1, phaseAge / 8)) ** 2
      if (still) rebirthOpening = state.gathered ? 0 : .5
    }
    const claudeAperture = physIntensity > 0.01 ? Math.max(0, (physWindow - 0.19) * 0.75) * physIntensity : 0
    const totalOpening = rebirthOpening + openAperture + (state.seamAperture ?? 0) * 0.92 + claudeAperture
    const tuneStatic = state.phase === 'waiting' && state.tuning ? state.tuning.staticLoad : 0
    const tuneConsonance = state.phase === 'waiting' && state.tuning ? state.tuning.consonance : 0

    const stress = still ? Math.min(state.edits, 8) * .006 : 0
    const sweep = 1.05 * Math.sin(time * .16 + .35)

    for (let i = 0; i < mesh.points.length; i++) {
      const p = mesh.points[i]
      const staticJitter = !still && tuneStatic > 0.05 ? tuneStatic * 0.045 * Math.sin(time * 42 + p.u * 14 - p.v * 11) : 0

      // Direct Claude SemanticPhysics surface sculpting (continuous + legible across calm/tidal/crystalline/tremor)
      const calmWave = wCalm > 0.01
        ? 0.095 * wCalm * tScale * Math.cos(p.radius * 2.7 - (still ? 0.4 : time * 0.55))
        : 0
      const tidalPhi = p.u * 3.7 + p.v * 1.5 - (still ? 0.5 : time * 1.55)
      const tidalWave = wTidal > 0.01 ? wTidal * tScale * Math.sin(tidalPhi) : 0
      const crysWave = wCrys > 0.01
        ? wCrys * tScale * (Math.abs(Math.sin(p.u * 4.6)) * Math.cos(p.v * 4.6 + (still ? 0.3 : time * 0.45)) - 0.32)
        : 0
      const tremWave = wTremor > 0.01
        ? wTremor * tScale * Math.sin((still ? 0.4 : time * 15.5) + p.u * 10.5) * Math.cos(p.v * 8.5 + (still ? 0.2 : time * 6.2))
        : 0

      const modeZ = calmWave + tidalWave * 0.155 + crysWave * 0.145 + tremWave * 0.09
      const modeX = tidalWave * 0.075 + crysWave * 0.048 * Math.sign(p.u) + tremWave * 0.028
      const modeY = tidalWave * 0.048 + crysWave * 0.048 * Math.sign(p.v)
      const physLight = (wTidal > 0.01 ? 0.24 * Math.max(0, tidalWave) : 0)
        + (wCrys > 0.01 ? 0.28 * wCrys * Math.abs(Math.sin(p.u * 4.6)) : 0)
        + (wTremor > 0.01 ? 0.22 * Math.abs(tremWave) : 0)
        + (wCalm > 0.01 ? 0.14 * wCalm * (0.5 + 0.5 * Math.cos(p.radius * 2.4)) : 0)
      const physTint = wCalm * -0.22 + wCrys * 0.26 * Math.sin(p.u * 4.6) + wTremor * 0.42 + wTidal * 0.15 * Math.sin(tidalPhi)

      let cwZ = 0, cwLight = 0, cwTint = 0
      if (claudeWave && !still) {
        const u = claudeWave.age / 2.3
        const fade = Math.sin(Math.PI * Math.min(1, u))
        const inward = claudeWave.mood === 'slip' || claudeWave.mood === 'dissonant' || claudeWave.mood === 'tremor' || claudeWave.mood === 'bargain'
        const front = inward ? 1.45 - u * 1.55 : u * 1.65
        const dist = p.radius - front
        const env = Math.exp(-8.5 * dist * dist) * fade
        cwZ = (inward ? -0.18 : 0.21) * env
        cwLight = 0.68 * env
        cwTint = (inward ? 0.55 : -0.35) * env
      }

      let noteZ = 0, noteLight = 0, noteTint = 0
      if (!still && noteWaves.length > 0) {
        for (let w = 0; w < noteWaves.length; w++) {
          const nw = noteWaves[w]
          const u = nw.age / 2.6
          const fade = Math.sin(Math.PI * Math.min(1, u)) ** 1.1 * Math.exp(-0.9 * nw.age)
          const rCur = nw.targetR + u * 0.72
          const d = p.radius - rCur
          const ring = Math.exp(-10 * d * d) * fade * nw.intensity
          noteZ += 0.085 * ring
          noteLight += 0.34 * ring
          noteTint += nw.tint * 0.75 * ring
        }
      }

      const undulation = (still ? 0 : 0.065 * Math.sin(time * 0.50 + p.u * 2.0 - p.v * 1.5) * (1 - tuneConsonance * 0.4)) + staticJitter + modeZ + cwZ + noteZ
      const seam = Math.exp(-2.7 * p.u * p.u) * (1 - .30 * p.v * p.v)
      const gap = totalOpening * p.side * seam

      let ripDz = 0, ripDx = 0, ripDy = 0, ripLight = 0, ripTint = 0
      if (!still && ripples.length > 0) {
        for (let r = 0; r < ripples.length; r++) {
          const rip = ripples[r]
          if (rip.isLetter) {
            const du = p.u - rip.originU
            const dv = p.v - rip.originV
            const localDist = Math.hypot(du, dv)
            const angle = Math.atan2(dv, du)
            const rf = rip.type === 'insert' ? rip.speed * rip.age : 1.15 - rip.speed * rip.age
            const d = localDist - rf
            const env = Math.exp(-12 * d * d) * Math.exp(-1.25 * rip.age)
            const harm = 0.56 * Math.cos(rip.angularM * angle + rip.chirality * rip.age * 3.2)
              + 0.44 * Math.cos(rip.freq * d * 0.45)
            const disp = rip.amplitude * env * (0.65 + 0.55 * harm)
            ripDz += disp
            const invR = 0.28 / (localDist + 0.14)
            ripDx += disp * (du - dv * rip.chirality) * invR
            ripDy += disp * (dv + du * rip.chirality) * invR
            const halo = Math.exp(-18 * d * d) * Math.exp(-1.15 * rip.age)
            ripLight += 0.48 * halo
            ripTint += rip.hueDelta * halo
          } else if (rip.type === 'insert') {
            const rf = rip.speed * rip.age
            const d = p.radius - rf
            const env = Math.exp(-18 * d * d) * Math.exp(-1.4 * rip.age)
            const disp = rip.amplitude * env
            ripDz += disp
            const invR = 0.32 / (p.radius + 0.1)
            ripDx += disp * p.u * invR
            ripDy += disp * p.v * invR
            ripLight += 0.44 * Math.exp(-38 * d * d) * Math.exp(-1.3 * rip.age)
          } else {
            const rf = 1.3 - rip.speed * rip.age
            const d = p.radius - rf
            const env = Math.exp(-24 * d * d) * Math.exp(-1.6 * rip.age)
            const disp = rip.amplitude * env
            ripDz += disp
            const invR = 0.25 / (p.radius + 0.1)
            ripDx += disp * p.u * invR
            ripDy += disp * p.v * invR
            ripLight += 0.22 * Math.exp(-42 * d * d) * Math.exp(-1.5 * rip.age)
          }
        }
        if (ripples.length > 1) {
          ripDz = Math.tanh(ripDz / 0.28) * 0.28
          ripDx = Math.tanh(ripDx / 0.20) * 0.20
          ripDy = Math.tanh(ripDy / 0.20) * 0.20
          ripLight = Math.min(0.75, ripLight)
        }
      }

      let crossPulseZ = 0, crossPulseLight = 0, crossPulseTint = 0
      if (isCrossing && !still) {
        const cd1 = p.radius - crossWavefront
        const cd2 = p.radius - crossWavefront2
        const cEnv1 = Math.exp(-13 * cd1 * cd1) * crossPulseFade
        const cEnv2 = crossWavefront2 > 0 ? Math.exp(-11 * cd2 * cd2) * Math.max(0, 1 - crossProgress) * (0.45 + 0.55 * crossEase) : 0
        const cFlare = crossArrive * Math.exp(-4.2 * (p.radius - 0.55) ** 2)
        crossPulseZ = 0.12 * cEnv1 + 0.095 * cEnv2 + 0.11 * cFlare
        crossPulseLight = 0.50 * cEnv1 + 0.42 * cEnv2 + 0.48 * cFlare
        crossPulseTint = -0.28 * cEnv1 + 0.34 * cEnv2 - 0.25 * cFlare
      }
      const previewGlow = (datePreviewFrac > 0 || datePreviewReady)
        ? Math.exp(-4.5 * p.u * p.u) * (datePreviewReady ? 0.22 : 0.09 * datePreviewFrac)
        : 0
      const previewBend = datePreviewReady ? 0.035 * Math.cos(p.v * Math.PI * 0.5) : 0

      let rTremor = 0, rPull = 0, rDepth = 0, rSpeedWave = 0, rPulseWave = 0, rPulseLight = 0
      if (isRewind) {
        const r = p.radius
        rTremor = rewindTension * Math.sin(p.u * 16 + p.v * 12)
        rPull = -rewindConvergence * (0.24 + 0.65 * r)
        rDepth = -0.38 * rewindConvergence * (1 - r * r)
        rSpeedWave = rewindSpeedWave * Math.sin(rewindAge * 16 - r * 10)
        rPulseWave = rewindPulseZ * 0.15 * Math.sin(rewindAge * 35 - r * 7)
        rPulseLight = rewindPulseLight * 0.48 * Math.exp(-8 * (r - 0.35) ** 2)
      }

      const pull = (1 + radialPull * (1 - p.radius * 0.4)) * (1 + rPull) * (1 + rTremor)
      const echoDeform = ecc !== 0 ? ecc * Math.sin(p.u * 3.14 + p.v * 2.2) : 0
      let px = ((p.x + echoDeform * 0.12 + modeX) + (0.052 * swell + 0.02 * breath) * p.twist + gap * .32 + ripDx) * pull
      let py = ((p.y - echoDeform * 0.08 + modeY) + (bend + 0.125 * breath + 0.035 * swell + stress) * p.bend - gap * .11 + ripDy) * pull
      let pz = p.z + (0.16 * swell + bend) * p.twist + 0.09 * breath * p.bend + undulation + gap * .16 + ripDz + crossPulseZ + previewBend + rDepth + rSpeedWave + rPulseWave

      let openingLight = 0
      if (onStartPage || isAwakening) {
        const { sinLatitude, cosLatitude } = p
        const longitude = p.u * Math.PI
        const twist = .38 * sinLatitude
        const torsion = twist + (still ? 0 : time * .16) + (1 - fullness) * sinLatitude * 1.2
        const bulge = 1.0
          + 0.13 * Math.cos(3 * (longitude + twist) - (still ? 0 : time * .32)) * cosLatitude
          + 0.08 * (1 - 2 * sinLatitude * sinLatitude)
          + (still ? 0 : 0.045 * breath)
        const radialPulse = (1 + (still ? 0 : ripDz * 0.45)) * (0.42 + 0.58 * fullness)
        const radius = .86 * bulge * radialPulse * cosLatitude
        const shellY = 1.12 * bulge * radialPulse * sinLatitude * (.78 + .22 * fullness)

        if (isAwakening) {
          // Each cross-section starts as a closed circle. Widen the opening
          // at its two ends before blending into the irregular birth surface.
          const delay = .11 * Math.abs(p.v) + .028 * p.u
          const peel = smoothBetween(progress - delay, .16, .68)
          const settle = smoothBetween(progress - delay * .57, .38, .91)
          const arc = Math.PI * (1 - .82 * peel)
          const span = (Math.PI * radius * (1 - .53 * peel) + .27 * peel * sinLatitude * sinLatitude) / arc
          const waveDistance = 1 - Math.abs(p.u) - wavefront
          const wave = waveStrength * Math.exp(-26 * waveDistance * waveDistance)
          const curl = Math.sin(Math.PI * peel) * p.u * p.u
          const unrolledX = span * Math.sin(arc * p.u)
          const unrolledZ = span * (1 - Math.cos(arc * p.u)) - radius * (1 - peel) + .21 * curl * cosLatitude
          const heading = Math.PI / 2 + torsion + seamTurn
          const headingCos = Math.cos(heading), headingSin = Math.sin(heading)
          const rolledX = unrolledX * headingCos - unrolledZ * headingSin
          const rolledY = shellY * (1 - .22 * peel) + .12 * curl * p.u
          const mixedX = rolledX + (px - rolledX) * settle
          const mixedY = rolledY + (py - rolledY) * settle
          px = mixedX * bankCos - mixedY * bankSin
          py = mixedX * bankSin + mixedY * bankCos
          const rolledZ = unrolledX * headingSin + unrolledZ * headingCos
          pz = rolledZ + (pz - rolledZ) * settle + .16 * wave * cosLatitude
          openingLight = .40 * wave
        } else {
          px = radius * Math.cos(longitude + torsion)
          py = shellY
          pz = radius * Math.sin(longitude + torsion)
        }
      }

      if (state.phase === 'rebirth' && !onStartPage && !isAwakening) {
        // Rebirth: continuously drift & morph between 4 distinct 3D sculptural forms
        const rebirthBlend = still ? 1 : smoothBetween(phaseAge, 0, 1.4)
        const t = still ? 0.6 : time
        const uA = p.u * Math.PI
        const vN = p.v

        // Form 0: Celestial Torus Knot
        const R0 = 0.72
        const r0 = 0.27 + 0.055 * Math.sin(3 * uA + t * 0.55)
        const a0 = vN * Math.PI + uA * 1.5
        const f0x = (R0 + r0 * Math.cos(a0)) * Math.cos(uA)
        const f0y = (R0 + r0 * Math.cos(a0)) * Math.sin(uA) * 0.86 + 0.14 * Math.sin(2 * uA)
        const f0z = r0 * Math.sin(a0) + 0.18 * Math.cos(2 * uA)

        // Form 1: Lotus / Nautilus Bloom
        const rad1 = 0.18 + 0.78 * (0.5 + 0.5 * vN)
        const pet1 = 1 + 0.24 * Math.cos(5 * uA + t * 0.45) * (0.4 + 0.6 * rad1)
        const f1x = rad1 * pet1 * Math.cos(uA + vN * 0.75)
        const f1y = vN * 0.52 - 0.28 * rad1 * rad1 + 0.12 * Math.sin(5 * uA)
        const f1z = rad1 * pet1 * Math.sin(uA + vN * 0.75)

        // Form 2: Hyperbolic Double Helix
        const waist2 = 0.25 + 0.68 * vN * vN
        const hel2 = uA + vN * 2.15 + t * 0.35
        const f2x = waist2 * Math.cos(hel2)
        const f2y = vN * 0.96
        const f2z = waist2 * Math.sin(hel2)

        // Form 3: Faceted Star Nebula
        const lat3 = vN * Math.PI * 0.5
        const star3 = 0.76 + 0.24 * Math.sin(4 * uA + t * 0.4) * Math.cos(3 * lat3)
        const f3x = star3 * Math.cos(lat3) * Math.cos(uA)
        const f3y = star3 * Math.sin(lat3) * 1.05
        const f3z = star3 * Math.cos(lat3) * Math.sin(uA)

        const cycle = still ? 0 : (t * 0.14) % 4
        const idx = Math.floor(cycle)
        const frac = smoothBetween(cycle - idx, 0.14, 0.86)
        const xs = [f0x, f1x, f2x, f3x]
        const ys = [f0y, f1y, f2y, f3y]
        const zs = [f0z, f1z, f2z, f3z]
        const nextIdx = (idx + 1) % 4
        const mx = xs[idx] + (xs[nextIdx] - xs[idx]) * frac
        const my = ys[idx] + (ys[nextIdx] - ys[idx]) * frac
        const mz = zs[idx] + (zs[nextIdx] - zs[idx]) * frac

        // Gentle orbital drift in 3D space
        const spin = still ? 0.35 : t * 0.22
        const cosS = Math.cos(spin), sinS = Math.sin(spin)
        const rx = mx * cosS - mz * sinS
        const rz = mx * sinS + mz * cosS
        const ry = my + (still ? 0 : 0.04 * Math.sin(t * 0.65 + uA))

        px = px + (rx - px) * rebirthBlend
        py = py + (ry - py) * rebirthBlend
        pz = pz + (rz - pz) * rebirthBlend
        openingLight += 0.14 * rebirthBlend * (0.5 + 0.5 * Math.sin(uA * 2 + t * 0.8))
      }

      if (isRegen) {
        const r = p.radius
        const localU = Math.min(1, Math.max(0, (regenU - 0.20 * r) / (1 - 0.20 * r)))
        const sUnfurl = localU * localU * (3 - 2 * localU)
        const theta = (1 - sUnfurl) * 0.32 * (1 - r)
        const cosT = Math.cos(theta), sinT = Math.sin(theta)
        const rx = px * cosT - py * sinT
        const ry = px * sinT + py * cosT
        const secondBreath = 0.08 * Math.sin(Math.PI * regenU) * Math.sin(regenU * 6 - r * 4) * sUnfurl
        px = rx * sUnfurl
        py = ry * sUnfurl
        pz = pz * sUnfurl + secondBreath
      }

      const x = px * rewindSingularityScale
      const y = py * rewindSingularityScale
      const z = pz * rewindSingularityScale

      const viewX = x * cy + z * sy, depth = z * cy - x * sy
      const viewY = y * cp - depth * sp, viewZ = depth * cp + y * sp
      const lens = scale / (1 - viewZ * (0.16 + 0.18 * rewindConvergence))
      const k = 4 * i
      projected[k] = centerX + viewX * lens * (1 + .075 * lastBreath - .55 * closingFold)
      projected[k + 1] = centerY + viewY * lens * (1 - .96 * closingFold)
        + scale * .24 * closingFold * (1 - closingFold) * Math.sin(p.u * 4.3)
      const grazing = Math.exp(-2.8 * (p.light - sweep) ** 2) * disp
      projected[k + 2] = Math.min(.999, Math.max(.02,
        0.20 + 0.28 * viewZ + 0.48 * grazing + ripLight + crossPulseLight + previewGlow + rPulseLight + openingLight + physLight + cwLight + noteLight + 0.18 * Math.abs(gap)
      ))
      projected[k + 3] = p.v + .62 * p.u + .25 * viewZ + ripTint + crossPulseTint + physTint + cwTint + noteTint
    }

    ctx!.clearRect(0, 0, width, height)
    for (const bucket of buckets) bucket.length = 0
    for (let j = 0; j < mesh.edges.length; j += 2) {
      const idxA = mesh.edges[j], idxB = mesh.edges[j + 1]
      const a = idxA * 4, b = idxB * 4
      let light = (projected[a + 2] + projected[b + 2]) * .5
      if (isBuilding) {
        const edgeOrder = (mesh.points[idxA].weaveArrival + mesh.points[idxB].weaveArrival) * 0.5
        if (edgeOrder > buildProgress) continue
        const frontier = Math.max(0, 1 - (buildProgress - edgeOrder) / 0.10)
        if (frontier > 0) light = Math.min(0.999, light + frontier * 0.52)
      }
      const tint = projected[a + 3]
      const ink = light > .78 ? 3 : tint < -.31 ? 2 : tint > .2 ? 1 : 0
      buckets[ink * bands + Math.floor(light * bands)].push(a, b)
    }

    const baseWidth = compact ? 0.48 : 0.54
    const bandWidths = [
      baseWidth,
      baseWidth + (compact ? 0.03 : 0.04),
      baseWidth + (compact ? 0.07 : 0.09),
      baseWidth + (compact ? 0.11 : 0.14),
      baseWidth + (compact ? 0.16 : 0.20),
      baseWidth + (compact ? 0.21 : 0.26),
      baseWidth + (compact ? 0.26 : 0.32),
      baseWidth + (compact ? 0.32 : 0.38)
    ]

    const baseBrightness = state.quiescent ? 0.14 : brightness
    const closingLight = state.closingAt != null
      ? (.26 + .48 * lastBreath) * (1 - smoothBetween(closingProgress, .59, .91))
      : 1
    const effectiveBrightness = Math.min(1, (baseBrightness + interactionGlow) * (isRegen ? Math.min(1, 0.25 + 0.75 * regenU) : 1)) * closingLight
    ctx!.globalAlpha = effectiveBrightness
    const activePalette = state.musicOn ? velvetColors : colors
    for (let i = 0; i < buckets.length; i++) {
      const lines = buckets[i]
      if (!lines.length) continue
      const lineScale = isRewind ? Math.max(0.18, rewindSingularityScale) : isRegen ? Math.min(1, 0.45 + 0.55 * regenU) : 1
      ctx!.lineWidth = bandWidths[i % bands] * lineScale
      ctx!.strokeStyle = activePalette[i]
      ctx!.beginPath()
      for (let j = 0; j < lines.length; j += 2) {
        const a = lines[j], b = lines[j + 1]
        ctx!.moveTo(projected[a], projected[a + 1])
        ctx!.lineTo(projected[b], projected[b + 1])
      }
      ctx!.stroke()
    }

    ctx!.fillStyle = '#c3e7f3'
    for (const i of mesh.junctions) {
      if (isBuilding && mesh.points[i].weaveArrival > buildProgress) continue
      const k = 4 * i, light = projected[k + 2]
      const nodeScale = isRewind ? rewindSingularityScale : isRegen ? Math.min(1, 0.2 + 0.8 * regenU) : 1
      ctx!.globalAlpha = effectiveBrightness * (.2 + .75 * light) * nodeScale
      ctx!.beginPath()
      ctx!.arc(projected[k], projected[k + 1], (.65 + light * .75) * nodeScale, 0, 2 * Math.PI)
      ctx!.fill()
    }

    if (isBuilding) drawTravellingThreads(ctx!, mesh, projected, buildProgress, compact)
    if (isAwakening) drawOpeningSeam(ctx!, mesh, projected, progress, buildProgress)
    if (state.phase === 'birth' && !onStartPage && !isAwakening && !state.quiescent) {
      drawBirthHorizon(ctx!, centerX, centerY, scale, {
        previewFrac: datePreviewFrac,
        previewReady: datePreviewReady,
        isCrossing,
        crossProgress: still ? 1 : crossProgress,
        entered: state.entered,
        days: state.days ?? 0,
        alpha: effectiveBrightness
      })
    }

    if (isRewind && rewindFlare > 0) {
      ctx!.fillStyle = '#d8f8ff'
      ctx!.globalAlpha = Math.min(1, rewindFlare * 1.4)
      ctx!.beginPath()
      ctx!.arc(centerX, centerY, rewindFlare * 4.2, 0, 2 * Math.PI)
      ctx!.fill()
    }

    if (isRegen && regenLingeringSpark > 0) {
      ctx!.fillStyle = '#d8f8ff'
      ctx!.globalAlpha = Math.min(1, regenLingeringSpark * 1.2)
      ctx!.beginPath()
      ctx!.arc(centerX, centerY, (1 - regenU) * 2.8, 0, 2 * Math.PI)
      ctx!.fill()
    }
    if (recallWaveAge !== null) {
      const progress = still ? 0.42 : Math.min(1, recallWaveAge / 0.9)
      const fade = still ? 1 : Math.sin(Math.PI * progress)
      ctx!.save()
      ctx!.strokeStyle = '#d8c38a'
      ctx!.lineWidth = 0.8
      for (let ring = 0; ring < 3; ring++) {
        const delay = ring * 0.11
        const radius = (still ? 0.18 : progress - delay) * scale * 0.92
        if (radius <= 0) continue
        ctx!.globalAlpha = 0.48 * fade
        ctx!.beginPath()
        ctx!.arc(centerX, centerY, radius, 0, Math.PI * 2)
        ctx!.stroke()
      }
      ctx!.restore()
    }
    ctx!.globalAlpha = 1
    if (state.closingAt != null) drawClosingTrace(ctx!, centerX, centerY, fitScale(width, height), closingProgress)
  }

  function wantsFrame(now: number) {
    return !preference.matches && (state.closingAt == null || now - state.closingAt < closingDuration)
  }

  function tick(now: number) {
    const animating = wantsFrame(now)
    frame = animating ? requestAnimationFrame(tick) : 0
    const delta = now - previous
    const targetFps = compact ? 50 : 60
    const interval = 1000 / targetFps
    if (animating && delta < interval * 0.90) return
    const dt = Math.min(0.05, delta / 1000)
    previous = now
    paint(dt, now)
  }

  function refresh() {
    cancelAnimationFrame(frame); frame = 0
    if (!visible || document.hidden) return
    paint(0)
    previous = performance.now()
    if (wantsFrame(previous)) frame = requestAnimationFrame(tick)
  }

  function resize() {
    width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight)
    const nextFraming = {
      x: field.offsetLeft + width * fieldCenter.x,
      y: field.offsetTop + height * fieldCenter.y,
      scale: fitScale(width, height)
    }
    if (state.awakeningAt != null && framing && !preference.matches
      && (framing.x !== nextFraming.x || framing.y !== nextFraming.y || framing.scale !== nextFraming.scale)) {
      // Preserve the previous on-screen position when the date form and
      // journey footer resize the field, then ease into the new framing.
      const now = performance.now()
      framingChange = { from: currentFraming(now, framing), at: now }
    }
    framing = nextFraming
    const small = width < 480 || height < 260
    if (compact !== small) {
      compact = small; mesh = makeSurface(small)
      projected = new Float32Array(mesh.points.length * 4)
    }
    ratio = Math.min(devicePixelRatio || 1, compact ? 1.6 : 2)
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio)
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
    refresh()
  }

  function aim(e: PointerEvent) {
    if (preference.matches || e.pointerType !== 'mouse') return
    const rect = stage.getBoundingClientRect()
    aimX = (e.clientX - rect.left) / rect.width * 2 - 1
    aimY = (e.clientY - rect.top) / rect.height * 2 - 1
  }

  const center = () => { aimX = 0; aimY = 0 }
  const observer = new ResizeObserver(resize)
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh() })
  observer.observe(canvas); visibility.observe(canvas)
  preference.addEventListener('change', refresh)
  document.addEventListener('visibilitychange', refresh)
  stage.addEventListener('pointermove', aim)
  stage.addEventListener('pointerleave', center)
  resize()

  return {
    update(next: MembraneState) {
      const closingChanged = state.closingAt !== next.closingAt
      if (state.phase !== next.phase) phaseAge = 0
      if (initialized && state.booting === true && next.booting === false) {
        triggerBuild()
      }
      if (state.awakeningAt == null && next.awakeningAt != null) {
        buildAgeAtPlay = buildAge
        const delta = lastYaw - .13 - (Math.PI / 2 + time * .16)
        turnToSeam = Math.atan2(Math.sin(delta), Math.cos(delta))
      }
      if (!state.entered && next.entered) {
        triggerCrossing()
      }
      if (next.mood !== state.mood && !preference.matches) {
        moodKick = 1
        triggerRipple('insert')
      }
      if (next.claudePulse && next.claudePulse.id !== lastClaudePulseId) {
        lastClaudePulseId = next.claudePulse.id
        triggerClaudeWave(next.claudePulse.mood)
      }
      if (next.musicNote && next.musicNote.id !== lastMusicNoteId && !preference.matches) {
        lastMusicNoteId = next.musicNote.id
        const pitchNorm = Math.max(0, Math.min(1, (next.musicNote.freq - 140) / 520))
        noteWaves.push({ age: 0, targetR: 0.14 + pitchNorm * 0.46, intensity: next.musicNote.intensity, tint: next.musicNote.tint })
        if (noteWaves.length > 6) noteWaves.shift()
        interactionGlow = Math.min(0.55, interactionGlow + next.musicNote.intensity * 0.14)
      }
      if (next.stroke && next.stroke.id !== lastStrokeId) {
        lastStrokeId = next.stroke.id
        triggerRipple(next.stroke)
      } else if (state.edits !== next.edits && !next.stroke) {
        triggerRipple('insert')
      }
      initialized = true
      state = next
      if (closingChanged || preference.matches) refresh()
    },
    dispose() {
      cancelAnimationFrame(frame); observer.disconnect(); visibility.disconnect()
      preference.removeEventListener('change', refresh)
      document.removeEventListener('visibilitychange', refresh)
      stage.removeEventListener('pointermove', aim); stage.removeEventListener('pointerleave', center)
    }
  }
}
