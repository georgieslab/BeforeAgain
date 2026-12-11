import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Language, SemanticPhysics } from '../shared/story'
import { ActionButton } from './ActionButton'
import { finalRewindStepDuration, rewindTiming } from './membraneSurface'
import type { MusicNote } from './soundscape'

const blankKeys = { up: false, down: false, left: false, right: false, space: false }

const PAD_W = 280
const PAD_H = 236

type Shard = {
  id: number
  spawnAt: number
  angle: number
  orbitSpeed: number
  radiusFrac: number
  caught: boolean
  caughtAt: number
}

type Spark = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
  color: string
}

type Shockwave = {
  x: number
  y: number
  life: number
  maxLife: number
  color: string
}

function makeShards(): Shard[] {
  return [
    { id: 0, spawnAt: 0.45, angle: 0.85, orbitSpeed: 0.62, radiusFrac: 0.58, caught: false, caughtAt: 0 },
    { id: 1, spawnAt: 2.25, angle: 3.10, orbitSpeed: -0.74, radiusFrac: 0.64, caught: false, caughtAt: 0 },
    { id: 2, spawnAt: 4.15, angle: 5.05, orbitSpeed: 0.82, radiusFrac: 0.56, caught: false, caughtAt: 0 }
  ]
}

export function CollapseOfTime({
  days,
  language,
  title,
  note,
  memories,
  activeStartText,
  watchText,
  guideText,
  stabilityLabel,
  physics,
  seamClean = false,
  musicNote = null,
  paused = false,
  onStart,
  onFail,
  onComplete
}: {
  days: number
  language: Language
  title: string
  note: string
  memories: string[]
  activeStartText: string
  watchText: string
  guideText?: string
  stabilityLabel?: string
  physics?: SemanticPhysics | null
  seamClean?: boolean
  musicNote?: MusicNote | null
  paused?: boolean
  onStart?: (startedAt: number) => void
  onFail?: () => void
  onComplete: (stability: number | null) => void
}) {
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [run, setRun] = useState<{ mode: 'active' | 'watch'; startedAt: number; reduced: boolean; drift: number } | null>(null)
  const [value, setValue] = useState(days)
  const [speed, setSpeed] = useState(0)
  const [pulse, setPulse] = useState(0)
  const [collapseProgress, setCollapseProgress] = useState(0)
  const [darkness, setDarkness] = useState(false)
  const [fadeOut, setFadeOut] = useState(false)
  const [memoryIndex, setMemoryIndex] = useState(0)

  // Puzzle 2: Holding the 3D Singularity Vortex
  const [stability, setStability] = useState(1)
  const initialSafeR = 68 * (seamClean ? 1.12 : 1)
  const [holding, setHolding] = useState(false)
  const counterRef = useRef<HTMLHeadingElement>(null)
  const padRef = useRef<HTMLCanvasElement>(null)
  const coreRef = useRef({ x: 100, y: 100 })
  const pointerTargetRef = useRef<{ x: number; y: number } | null>(null)
  const holdingRef = useRef(false)
  const hasInteractedRef = useRef(false)
  const stabilityRef = useRef(1)
  const minStabilityRef = useRef(1)
  const keysRef = useRef({ ...blankKeys })
  const lastNoteIdRef = useRef<string | null>(null)
  const holdUntilRef = useRef(0)
  const calmUntilRef = useRef(0)
  const notePulseRef = useRef(0)
  const shardsRef = useRef<Shard[]>(makeShards())
  const sparksRef = useRef<Spark[]>([])
  const shockwavesRef = useRef<Shockwave[]>([])
  const trailRef = useRef<Array<{ x: number; y: number }>>([])
  const runRef = useRef(run)
  runRef.current = run
  const reducedMotionRef = useRef(reducedMotion)
  reducedMotionRef.current = reducedMotion

  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const callbacksRef = useRef({ onFail, onComplete })
  callbacksRef.current = { onFail, onComplete }
  const format = new Intl.NumberFormat(language)

  function start(mode: 'active' | 'watch') {
    if (paused || run) return
    const startedAt = performance.now()
    coreRef.current = { x: 100, y: 100 }
    stabilityRef.current = 1
    minStabilityRef.current = 1
    keysRef.current = { ...blankKeys }
    pointerTargetRef.current = null
    holdingRef.current = false
    hasInteractedRef.current = false
    calmUntilRef.current = 0
    notePulseRef.current = 0
    shardsRef.current = makeShards()
    sparksRef.current = []
    shockwavesRef.current = []
    trailRef.current = []
    setStability(1)
    setHolding(false)
    setValue(days)
    setMemoryIndex(0)
    setSpeed(0)
    setPulse(0)
    setCollapseProgress(0)
    setDarkness(false)
    setFadeOut(false)
    setRun({ mode, startedAt, reduced: reducedMotion, drift: physics?.driftScale ?? 1 })
    onStart?.(startedAt)
  }

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches)
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    if (!musicNote) return
    const noteId = String(musicNote.id)
    if (lastNoteIdRef.current === noteId) return
    lastNoteIdRef.current = noteId
    if (reducedMotionRef.current || pausedRef.current || runRef.current?.mode !== 'active') return
    holdUntilRef.current = performance.now() + 150
    notePulseRef.current = 1
  }, [musicNote])

  useEffect(() => {
    if (paused) {
      setRun(null)
      setValue(days)
      setFadeOut(false)
      setCollapseProgress(0)
      setDarkness(false)
      return
    }
    if (!run) return

    const { mode, startedAt, reduced, drift } = run
    const active = mode === 'active'
    if (active) padRef.current?.focus({ preventScroll: true })
    else counterRef.current?.focus({ preventScroll: true })
    const finalDays = Math.min(days, 10)
    const finalStepDuration = finalRewindStepDuration(days)
    let prev = startedAt
    let frame = 0

    function finish() {
      callbacksRef.current.onComplete(active ? minStabilityRef.current : null)
    }

    function drawVortex(
      elapsed: number,
      u: number,
      currentSafeR: number,
      outside: boolean,
      activeHold: boolean,
      stab: number,
      dt: number
    ) {
      const canvas = padRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const targetW = Math.round(PAD_W * dpr)
      const targetH = Math.round(PAD_H * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }

      ctx.save()
      ctx.scale(dpr, dpr)

      const cx = PAD_W / 2
      const cy = PAD_H / 2 + 4
      const core = coreRef.current
      const coreNx = (core.x - 100) / 88
      const coreNy = (core.y - 100) / 88
      const safeNorm = currentSafeR / 88

      // Subtle 3D parallax camera sway tracking the player's core
      const camX = coreNx * 0.13
      const camY = coreNy * 0.13
      const camZ = -1.78
      const fov = 178

      const project = (wx: number, wy: number, wz: number) => {
        const dz = Math.max(0.25, wz - camZ)
        const s = fov / dz
        return {
          x: cx + (wx - camX) * s,
          y: cy + (wy - camY) * s,
          s
        }
      }

      // Decay beat pulse
      notePulseRef.current = Math.max(0, notePulseRef.current - dt * 2.8)
      const beatGlow = notePulseRef.current

      // 1. Deep cosmic vortex backdrop
      const bgGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, PAD_W * 0.68)
      if (outside) {
        bgGrad.addColorStop(0, 'rgba(54, 24, 34, 0.96)')
        bgGrad.addColorStop(0.5, 'rgba(20, 16, 29, 0.96)')
        bgGrad.addColorStop(1, 'rgba(8, 10, 18, 0.98)')
      } else {
        bgGrad.addColorStop(0, `rgba(24, 48, 66, ${0.9 + beatGlow * 0.08})`)
        bgGrad.addColorStop(0.52, 'rgba(14, 21, 35, 0.96)')
        bgGrad.addColorStop(1, 'rgba(7, 10, 17, 0.98)')
      }
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, PAD_W, PAD_H)

      // 2. Receding 3D Time-Vortex Funnel (radial temporal ribs + streaming rings)
      const vortexDepth = 4.4
      const swirlBase = elapsed * (0.55 + u * 0.85)
      const ribCount = 12
      ctx.lineWidth = 0.85
      for (let i = 0; i < ribCount; i++) {
        const baseA = (i / ribCount) * Math.PI * 2 + swirlBase * 0.35
        ctx.beginPath()
        for (let step = 0; step <= 14; step++) {
          const frac = step / 14
          const z = frac * vortexDepth
          const r = 1.24 * Math.pow(1 - frac * 0.82, 1.15)
          const twist = baseA + frac * (1.2 + u * 1.1)
          const p = project(Math.cos(twist) * r, Math.sin(twist) * r, z)
          if (step === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        }
        const ribAlpha = outside ? 0.14 : 0.13 + beatGlow * 0.08
        ctx.strokeStyle = outside
          ? `rgba(255, 158, 150, ${ribAlpha})`
          : `rgba(146, 224, 244, ${ribAlpha})`
        ctx.stroke()
      }

      // Concentric 3D rings streaming inward into the singularity
      const ringCount = 9
      const flowSpeed = 0.85 + u * 1.35
      for (let i = 0; i < ringCount; i++) {
        const phase = ((i / ringCount) + elapsed * flowSpeed * 0.24) % 1
        const z = phase * vortexDepth
        const r = 1.24 * Math.pow(1 - phase * 0.82, 1.15)
        const fade = Math.sin(phase * Math.PI) * (0.28 + beatGlow * 0.14)
        ctx.beginPath()
        const segs = 36
        for (let s = 0; s <= segs; s++) {
          const a = (s / segs) * Math.PI * 2
          const p = project(Math.cos(a) * r, Math.sin(a) * r, z)
          if (s === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        }
        ctx.strokeStyle = outside
          ? `rgba(255, 160, 152, ${fade * 0.9})`
          : i % 3 === 0
            ? `rgba(176, 158, 250, ${fade * 0.85})`
            : `rgba(154, 232, 246, ${fade})`
        ctx.lineWidth = phase < 0.25 ? 1.15 : 0.75
        ctx.stroke()
      }

      // 3. Vanishing Singularity Eye at the bottom of the well
      const eye = project(0, 0, vortexDepth * 0.96)
      const eyeR = Math.max(4, 13 * (1 - u * 0.25) + beatGlow * 3)
      const eyeGlow = ctx.createRadialGradient(eye.x, eye.y, 0.5, eye.x, eye.y, eyeR * 2.6)
      eyeGlow.addColorStop(0, outside ? 'rgba(255, 198, 192, 0.85)' : 'rgba(232, 251, 255, 0.88)')
      eyeGlow.addColorStop(0.4, outside ? 'rgba(255, 136, 128, 0.35)' : 'rgba(154, 125, 243, 0.38)')
      eyeGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = eyeGlow
      ctx.beginPath()
      ctx.arc(eye.x, eye.y, eyeR * 2.6, 0, Math.PI * 2)
      ctx.fill()

      // 4. 3D Containment Horizon Ring (Safe Boundary at z = 0 + depth echo rings)
      const drawSafeRing = (zOff: number, rScale: number, stroke: string, width: number, dash?: number[]) => {
        ctx.save()
        if (dash) ctx.setLineDash(dash)
        ctx.beginPath()
        const segs = 56
        for (let s = 0; s <= segs; s++) {
          const a = (s / segs) * Math.PI * 2 + (dash ? elapsed * 0.45 : 0)
          const p = project(Math.cos(a) * safeNorm * rScale, Math.sin(a) * safeNorm * rScale, zOff)
          if (s === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        }
        ctx.strokeStyle = stroke
        ctx.lineWidth = width
        ctx.stroke()
        ctx.restore()
      }

      // Subtle containment fill plane
      const centerP = project(0, 0, 0)
      const edgeP = project(safeNorm, 0, 0)
      const safePx = Math.abs(edgeP.x - centerP.x)
      const domeGrad = ctx.createRadialGradient(centerP.x, centerP.y, safePx * 0.12, centerP.x, centerP.y, safePx)
      domeGrad.addColorStop(0, outside ? 'rgba(255, 138, 130, 0.03)' : 'rgba(162, 234, 244, 0.05)')
      domeGrad.addColorStop(0.85, outside ? 'rgba(255, 138, 130, 0.10)' : 'rgba(162, 234, 244, 0.11)')
      domeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = domeGrad
      ctx.beginPath()
      ctx.arc(centerP.x, centerP.y, safePx, 0, Math.PI * 2)
      ctx.fill()

      drawSafeRing(0.16, 0.96, outside ? 'rgba(255, 158, 150, 0.22)' : 'rgba(162, 234, 244, 0.22)', 1)
      drawSafeRing(0, 1.0, outside ? 'rgba(255, 158, 150, 0.82)' : 'rgba(162, 234, 244, 0.68)', 1.7)
      drawSafeRing(-0.07, 1.04, outside ? 'rgba(255, 196, 190, 0.45)' : 'rgba(162, 234, 244, 0.34)', 1.1, [5, 6])

      // Center anchor crosshair
      ctx.strokeStyle = 'rgba(162, 234, 244, 0.32)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(centerP.x - 5, centerP.y)
      ctx.lineTo(centerP.x + 5, centerP.y)
      ctx.moveTo(centerP.x, centerP.y - 5)
      ctx.lineTo(centerP.x, centerP.y + 5)
      ctx.stroke()

      // 5. Collectible 3D Temporal Shards (floating golden octahedrons)
      for (const sh of shardsRef.current) {
        if (sh.caught || elapsed < sh.spawnAt) continue
        const age = elapsed - sh.spawnAt
        const intro = Math.min(1, age / 0.35)
        const orbA = sh.angle + elapsed * sh.orbitSpeed
        const orbR = safeNorm * sh.radiusFrac
        const sx3 = Math.cos(orbA) * orbR
        const sy3 = Math.sin(orbA) * orbR
        const sz3 = Math.sin(elapsed * 3.1 + sh.id * 2) * 0.08
        const sp = project(sx3, sy3, sz3)
        const baseP = project(sx3, sy3, 0.26)

        // Subtle vertical depth tether
        ctx.strokeStyle = `rgba(240, 214, 148, ${0.24 * intro})`
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.moveTo(baseP.x, baseP.y)
        ctx.lineTo(sp.x, sp.y)
        ctx.stroke()

        // Outer beacon ring
        const pulseR = (10 + Math.sin(elapsed * 5 + sh.id) * 2.2) * intro
        ctx.strokeStyle = `rgba(242, 216, 148, ${0.42 * intro})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, pulseR, 0, Math.PI * 2)
        ctx.stroke()

        // Spinning 3D diamond
        const spin = elapsed * 2.6 + sh.id * 1.3
        const w = (5.5 + Math.abs(Math.cos(spin)) * 2.2) * intro
        const h = 8.5 * intro
        ctx.save()
        ctx.translate(sp.x, sp.y)
        ctx.fillStyle = `rgba(250, 224, 152, ${0.9 * intro})`
        ctx.strokeStyle = `rgba(255, 246, 214, ${0.95 * intro})`
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.moveTo(0, -h)
        ctx.lineTo(w, 0)
        ctx.lineTo(0, h)
        ctx.lineTo(-w, 0)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        // Inner facet line
        ctx.beginPath()
        ctx.moveTo(0, -h)
        ctx.lineTo(Math.sin(spin) * w * 0.65, 0)
        ctx.lineTo(0, h)
        ctx.strokeStyle = `rgba(176, 134, 62, ${0.55 * intro})`
        ctx.stroke()
        ctx.restore()
      }

      // 6. Expanding shockwaves on shard capture
      for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
        const sw = shockwavesRef.current[i]
        sw.life += dt
        if (sw.life >= sw.maxLife) {
          shockwavesRef.current.splice(i, 1)
          continue
        }
        const t = sw.life / sw.maxLife
        const p = project((sw.x - 100) / 88, (sw.y - 100) / 88, 0)
        ctx.strokeStyle = sw.color.replace('ALPHA', (1 - t).toFixed(2))
        ctx.lineWidth = 2 * (1 - t)
        ctx.beginPath()
        ctx.arc(p.x, p.y, 10 + t * 38, 0, Math.PI * 2)
        ctx.stroke()
      }

      // 7. 3D Core Tether & Comet Trail
      const coreZ = -0.05 + Math.sin(elapsed * 4.2) * 0.025
      const coreP = project(coreNx, coreNy, coreZ)

      // Tether from center to core
      ctx.beginPath()
      ctx.moveTo(centerP.x, centerP.y)
      if (outside) {
        const midX = (centerP.x + coreP.x) / 2 + Math.sin(elapsed * 32) * 4
        const midY = (centerP.y + coreP.y) / 2 + Math.cos(elapsed * 29) * 4
        ctx.quadraticCurveTo(midX, midY, coreP.x, coreP.y)
        ctx.strokeStyle = 'rgba(255, 146, 138, 0.72)'
        ctx.lineWidth = 1.6
      } else {
        ctx.lineTo(coreP.x, coreP.y)
        ctx.strokeStyle = 'rgba(162, 234, 244, 0.28)'
        ctx.lineWidth = 1
      }
      ctx.stroke()

      // Comet trail receding slightly in Z
      const trail = trailRef.current
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const frac = i / trail.length
          const p0 = project((trail[i - 1].x - 100) / 88, (trail[i - 1].y - 100) / 88, coreZ + (1 - frac) * 0.24)
          const p1 = project((trail[i].x - 100) / 88, (trail[i].y - 100) / 88, coreZ + (1 - frac) * 0.2)
          ctx.strokeStyle = outside
            ? `rgba(255, 166, 158, ${frac * 0.42})`
            : `rgba(162, 234, 244, ${frac * 0.45})`
          ctx.lineWidth = frac * 4.2
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(p0.x, p0.y)
          ctx.lineTo(p1.x, p1.y)
          ctx.stroke()
        }
      }

      // 8. 3D Volumetric Singularity Core Sphere
      const sphereR = 12.5 + (activeHold ? 1.2 : 0)

      // Outer thruster / stabilizer aura when actively holding
      if (activeHold) {
        const auraR = sphereR + 7 + Math.sin(elapsed * 10) * 1.5
        ctx.strokeStyle = outside ? 'rgba(255, 194, 188, 0.65)' : 'rgba(162, 234, 244, 0.62)'
        ctx.lineWidth = 1.3
        ctx.beginPath()
        ctx.arc(coreP.x, coreP.y, auraR, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Soft bloom behind sphere
      const bloom = ctx.createRadialGradient(coreP.x, coreP.y, 2, coreP.x, coreP.y, sphereR * 2.2)
      bloom.addColorStop(0, outside ? 'rgba(255, 178, 170, 0.55)' : 'rgba(176, 242, 255, 0.55)')
      bloom.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = bloom
      ctx.beginPath()
      ctx.arc(coreP.x, coreP.y, sphereR * 2.2, 0, Math.PI * 2)
      ctx.fill()

      // Shaded 3D sphere body
      const bodyGrad = ctx.createRadialGradient(
        coreP.x - sphereR * 0.34,
        coreP.y - sphereR * 0.34,
        sphereR * 0.14,
        coreP.x,
        coreP.y,
        sphereR
      )
      if (outside) {
        bodyGrad.addColorStop(0, '#fff5f4')
        bodyGrad.addColorStop(0.45, '#ffaba3')
        bodyGrad.addColorStop(1, '#7a2c32')
      } else {
        bodyGrad.addColorStop(0, '#f4fdff')
        bodyGrad.addColorStop(0.45, '#8ee4f4')
        bodyGrad.addColorStop(1, '#1c4a66')
      }
      ctx.fillStyle = bodyGrad
      ctx.beginPath()
      ctx.arc(coreP.x, coreP.y, sphereR, 0, Math.PI * 2)
      ctx.fill()

      // Twin rotating 3D gyroscope rings around the sphere
      ctx.save()
      ctx.translate(coreP.x, coreP.y)
      ctx.rotate(elapsed * 1.45)
      ctx.strokeStyle = outside ? 'rgba(255, 226, 222, 0.72)' : 'rgba(220, 250, 255, 0.72)'
      ctx.lineWidth = 1.05
      ctx.beginPath()
      ctx.ellipse(0, 0, sphereR * 1.32, sphereR * 0.48, 0, 0, Math.PI * 2)
      ctx.stroke()

      ctx.rotate(-elapsed * 2.3 + Math.PI / 2.4)
      ctx.strokeStyle = outside ? 'rgba(255, 176, 170, 0.55)' : 'rgba(164, 148, 248, 0.65)'
      ctx.beginPath()
      ctx.ellipse(0, 0, sphereR * 1.24, sphereR * 0.42, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // 9. 3D Spark Particles
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i]
        sp.life += dt
        if (sp.life >= sp.maxLife) {
          sparksRef.current.splice(i, 1)
          continue
        }
        sp.x += sp.vx * dt
        sp.y += sp.vy * dt
        sp.z += sp.vz * dt
        const alpha = 1 - sp.life / sp.maxLife
        const p = project(sp.x, sp.y, sp.z)
        ctx.fillStyle = sp.color.replace('ALPHA', alpha.toFixed(2))
        ctx.beginPath()
        ctx.arc(p.x, p.y, 1.8 + alpha * 1.6, 0, Math.PI * 2)
        ctx.fill()
      }

      // 10. Subtle Top-Right 3-Shard Diamond Pips HUD (matches SeamPuzzle)
      for (let i = 0; i < shardsRef.current.length; i++) {
        const caught = shardsRef.current[i].caught
        const px = PAD_W - 16 - (2 - i) * 14
        const py = 15
        ctx.save()
        ctx.translate(px, py)
        ctx.beginPath()
        ctx.moveTo(0, -4.5)
        ctx.lineTo(4, 0)
        ctx.lineTo(0, 4.5)
        ctx.lineTo(-4, 0)
        ctx.closePath()
        ctx.fillStyle = caught ? '#f5dc9c' : 'rgba(162, 234, 244, 0.14)'
        ctx.strokeStyle = caught ? '#fff4d2' : 'rgba(162, 234, 244, 0.42)'
        ctx.lineWidth = 1
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }

      // Subtle low-stability vignette
      if (stab < 0.35) {
        const warn = (0.35 - stab) / 0.35
        ctx.strokeStyle = `rgba(255, 146, 138, ${(warn * 0.55).toFixed(2)})`
        ctx.lineWidth = 3
        ctx.strokeRect(1.5, 1.5, PAD_W - 3, PAD_H - 3)
      }

      ctx.restore()
    }

    function tick(now: number) {
      if (pausedRef.current) return
      const elapsed = (now - startedAt) / 1000
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now

      setMemoryIndex(Math.floor(elapsed / (reduced ? 1 : 2)))
      if (reduced) {
        const progress = Math.min(1, elapsed / 3)
        setValue(Math.round(days * (1 - progress)))
        if (elapsed >= 3) setFadeOut(true)
        if (elapsed >= 3.5) {
          finish()
          return
        }
        frame = requestAnimationFrame(tick)
        return
      }

      // Update Singularity Core physics while countdown is active (t < 7.2s)
      if (active && elapsed < rewindTiming.zero) {
        const u = Math.min(1, elapsed / rewindTiming.zero)
        const currentSafeR = initialSafeR - 30 * u

        // Harmonic drift grows stronger as collapse accelerates, shaped by AI SemanticPhysics
        const noteCalm = now < holdUntilRef.current ? 0.85 : 1
        const shardCalm = now < calmUntilRef.current ? 0.72 : 1
        const tickDrift = drift * noteCalm * shardCalm
        const driftAmp = (18 + 38 * u) * tickDrift
        const dx = Math.sin(elapsed * 2.15) * driftAmp + Math.cos(elapsed * 4.1) * 10 * u * tickDrift
        const dy = Math.cos(elapsed * 1.85) * driftAmp + Math.sin(elapsed * 3.6) * 10 * u * tickDrift

        const c = coreRef.current
        c.x += dx * dt
        c.y += dy * dt

        // Player counter-steering via Pointer/Touch or Keyboard
        const k = keysRef.current
        const keyHold = k.space || k.up || k.down || k.left || k.right
        if (keyHold) hasInteractedRef.current = true
        if (k.left) c.x -= 135 * dt
        if (k.right) c.x += 135 * dt
        if (k.up) c.y -= 135 * dt
        if (k.down) c.y += 135 * dt
        if (k.space && !k.left && !k.right && !k.up && !k.down) {
          // Gentle centering assist when holding Space
          c.x += (100 - c.x) * Math.min(1, dt * 4.8)
          c.y += (100 - c.y) * Math.min(1, dt * 4.8)
        }

        if (holdingRef.current && pointerTargetRef.current) {
          const pt = pointerTargetRef.current
          c.x += (pt.x - c.x) * Math.min(1, dt * 10)
          c.y += (pt.y - c.y) * Math.min(1, dt * 10)
        }

        c.x = Math.max(12, Math.min(188, c.x))
        c.y = Math.max(12, Math.min(188, c.y))

        trailRef.current.push({ x: c.x, y: c.y })
        if (trailRef.current.length > 14) trailRef.current.shift()

        // Check Temporal Shard captures (only when player has actively engaged)
        if (hasInteractedRef.current) {
          for (const sh of shardsRef.current) {
            if (sh.caught || elapsed < sh.spawnAt) continue
            const orbA = sh.angle + elapsed * sh.orbitSpeed
            const orbR = currentSafeR * sh.radiusFrac
            const shX = 100 + Math.cos(orbA) * orbR
            const shY = 100 + Math.sin(orbA) * orbR
            if (Math.hypot(c.x - shX, c.y - shY) < 22) {
              sh.caught = true
              sh.caughtAt = elapsed
              stabilityRef.current = Math.min(1, stabilityRef.current + 0.18)
              calmUntilRef.current = now + 650
              shockwavesRef.current.push({
                x: shX,
                y: shY,
                life: 0,
                maxLife: 0.55,
                color: 'rgba(248, 224, 154, ALPHA)'
              })
              const wx = (shX - 100) / 88
              const wy = (shY - 100) / 88
              for (let s = 0; s < 14; s++) {
                const a = (s / 14) * Math.PI * 2 + Math.random() * 0.3
                const spd = 0.65 + Math.random() * 0.9
                sparksRef.current.push({
                  x: wx,
                  y: wy,
                  z: 0,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd,
                  vz: (Math.random() - 0.5) * 0.7,
                  life: 0,
                  maxLife: 0.45 + Math.random() * 0.25,
                  color: s % 3 === 0 ? 'rgba(176, 242, 255, ALPHA)' : 'rgba(252, 226, 152, ALPHA)'
                })
              }
            }
          }
        }

        const dist = Math.hypot(c.x - 100, c.y - 100)
        const activeHold = holdingRef.current || keyHold
        const outside = dist > currentSafeR

        if (outside) {
          stabilityRef.current = Math.max(0, stabilityRef.current - dt * 0.42)
        } else if (!activeHold && elapsed > 1.6) {
          stabilityRef.current = Math.max(0, stabilityRef.current - dt * 0.20)
        } else if (activeHold && !outside) {
          stabilityRef.current = Math.min(1, stabilityRef.current + dt * 0.24)
        }
        minStabilityRef.current = Math.min(minStabilityRef.current, stabilityRef.current)
        setStability(stabilityRef.current)

        drawVortex(elapsed, u, currentSafeR, outside, activeHold, stabilityRef.current, dt)

        if (stabilityRef.current <= 0) {
          setRun(null)
          setValue(days)
          callbacksRef.current.onFail?.()
          return
        }
      }

      // The Collapse of Time — Synchronized 8.1s choreography
      if (elapsed < rewindTiming.finalDigits) {
        const u = Math.min(1, elapsed / rewindTiming.finalDigits)
        const f = 1 - (1 - u * u) ** 3
        const current = Math.round(finalDays + (days - finalDays) * (1 - f))
        setValue(current)

        const v = days <= 10 ? 0 : ((days - 10) / rewindTiming.finalDigits) * 6 * u * (1 - u * u) ** 2
        const s = Math.min(1, v / 1500)
        setSpeed(s)
        setPulse(0)
        setCollapseProgress(0)
      } else if (elapsed < rewindTiming.zero) {
        const tau = elapsed - rewindTiming.finalDigits
        const step = Math.floor(tau / finalStepDuration)
        const current = Math.max(0, finalDays - step)
        setValue(current)

        const stepTime = (tau % finalStepDuration) / finalStepDuration
        const p = finalDays === 0 ? 0 : Math.exp(-14 * stepTime) * Math.sin(Math.PI * stepTime)
        setSpeed(0)
        setPulse(p)
        setCollapseProgress(0)

        if (elapsed > 6.6) setFadeOut(true)
      } else if (elapsed < rewindTiming.darkness) {
        setValue(0)
        setSpeed(0)
        setPulse(0)
        setFadeOut(true)
        const mu = (elapsed - rewindTiming.zero) / (rewindTiming.darkness - rewindTiming.zero)
        setCollapseProgress(mu)
      } else if (elapsed < rewindTiming.complete) {
        setValue(0)
        setDarkness(true)
        setCollapseProgress(1)
      } else {
        finish()
        return
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [days, paused, run, initialSafeR])

  function updatePointer(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = padRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * PAD_W
    const py = ((e.clientY - rect.top) / rect.height) * PAD_H
    // Inverse projection on z = 0 plane (scale = 178 / 1.78 = 100)
    const cx = PAD_W / 2
    const cy = PAD_H / 2 + 4
    const wx = (px - cx) / 100
    const wy = (py - cy) / 100
    pointerTargetRef.current = {
      x: Math.max(12, Math.min(188, 100 + wx * 88)),
      y: Math.max(12, Math.min(188, 100 + wy * 88))
    }
  }

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary) return
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    holdingRef.current = true
    hasInteractedRef.current = true
    setHolding(true)
    updatePointer(e)
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (!holdingRef.current) return
    updatePointer(e)
  }

  function onPointerUp() {
    holdingRef.current = false
    setHolding(false)
    pointerTargetRef.current = null
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === ' ') { e.preventDefault(); keysRef.current.space = true; hasInteractedRef.current = true }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); keysRef.current.left = true; hasInteractedRef.current = true }
    else if (e.key === 'ArrowRight') { e.preventDefault(); keysRef.current.right = true; hasInteractedRef.current = true }
    else if (e.key === 'ArrowUp') { e.preventDefault(); keysRef.current.up = true; hasInteractedRef.current = true }
    else if (e.key === 'ArrowDown') { e.preventDefault(); keysRef.current.down = true; hasInteractedRef.current = true }
  }

  function onKeyUp(e: KeyboardEvent) {
    if (e.key === ' ') keysRef.current.space = false
    else if (e.key === 'ArrowLeft') keysRef.current.left = false
    else if (e.key === 'ArrowRight') keysRef.current.right = false
    else if (e.key === 'ArrowUp') keysRef.current.up = false
    else if (e.key === 'ArrowDown') keysRef.current.down = false
  }

  const currentMemory = memories[Math.min(memoryIndex, memories.length - 1)]

  return (
    <>
      <h1 className="counter" ref={counterRef} tabIndex={-1}>
        <span
          className="counter-name"
          style={{ opacity: fadeOut ? 0 : 1, transition: 'opacity .35s ease-out' }}
        >
          {title}
        </span>
        <span
          aria-hidden="true"
          className={'counter-number' + (speed > 0.18 ? ' counter-blur' : '') + (pulse > 0.05 ? ' counter-pulse' : '')}
          style={{
            filter: speed > 0.15 ? `blur(${+(speed * 0.55).toFixed(2)}px)` : undefined,
            textShadow: speed > 0.15
              ? `0 -2px 6px rgba(162,234,244,${+(speed * 0.45).toFixed(2)}), 0 2px 6px rgba(154,125,243,${+(speed * 0.38).toFixed(2)})`
              : pulse > 0.05
              ? `0 0 ${+(pulse * 14).toFixed(1)}px rgba(162,234,244,${+(pulse * 0.85).toFixed(2)})`
              : undefined,
            transform: pulse > 0.05
              ? `scale(${+(1 + 0.07 * pulse).toFixed(3)})`
              : collapseProgress > 0
              ? `scale(${Math.max(0.01, +(1 - collapseProgress).toFixed(3))})`
              : undefined,
            opacity: darkness ? 0 : collapseProgress > 0 ? +(1 - collapseProgress).toFixed(3) : 1,
            transition: darkness ? 'none' : undefined
          }}
        >
          {format.format(value)}
        </span>
        <span className="sr">{format.format(value)}</span>
      </h1>

      {run?.mode === 'active' && !paused && <div className="singularity-puzzle" style={{ opacity: collapseProgress > 0 ? 0 : 1, transition: 'opacity .35s ease-out' }}>
        {guideText && <p className="puzzle-guide">{guideText}</p>}
        {stabilityLabel && (
          <div className="puzzle-meter" aria-label={`${stabilityLabel}: ${Math.round(stability * 100)}%`}>
            <span className="meter-label">{stabilityLabel}</span>
            <div className="meter-bar">
              <div
                className={'meter-fill ' + (stability < 0.35 ? 'meter-danger' : 'meter-safe')}
                style={{ width: `${Math.round(stability * 100)}%` }}
              />
            </div>
          </div>
        )}
        <canvas
          ref={padRef}
          className={'singularity-pad ' + (holding ? 'pad-active' : '')}
          width={PAD_W}
          height={PAD_H}
          tabIndex={0}
          role="application"
          aria-label={guideText || title}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={() => { keysRef.current = { ...blankKeys } }}
        />
      </div>}

      <p className="intro" style={{ opacity: fadeOut ? 0 : 1, transition: 'opacity .4s ease-out' }}>
        {note}
      </p>
      {run && <div className="memory-lines" style={{ opacity: fadeOut ? 0 : 1, transition: 'opacity .4s ease-out' }}>
        <i key={currentMemory}>{currentMemory}</i>
      </div>}
      {!run && !paused && <>
        {guideText && !reducedMotion && <p className="puzzle-guide">{guideText}</p>}
        <div className="passage-ending-actions">
          {!reducedMotion && <ActionButton onClick={() => start('active')}>{activeStartText}</ActionButton>}
          <ActionButton onClick={() => start('watch')}>{watchText}</ActionButton>
        </div>
      </>}
    </>
  )
}
