import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { defaultPhysics, type SemanticPhysics } from '../shared/story'
import type { WordEcho } from './echo'

const PAD_W = 310
const PAD_H = 232

type Overtone = {
  id: number
  baseAngle: number
  orbitRadius: number
  orbitSpeed: number
  caught: boolean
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

type Ripple = {
  x: number
  y: number
  life: number
  maxLife: number
  color: string
}

function makeOvertones(seed: number[]): Overtone[] {
  const s0 = seed[0] ?? 0.45
  const s1 = seed[1] ?? 0.55
  return [
    { id: 0, baseAngle: s0 * Math.PI * 2, orbitRadius: 0.24, orbitSpeed: 0.52, caught: false },
    { id: 1, baseAngle: s1 * Math.PI * 2 + 2.1, orbitRadius: 0.30, orbitSpeed: -0.44, caught: false },
    { id: 2, baseAngle: (s0 + s1) * Math.PI + 4.2, orbitRadius: 0.22, orbitSpeed: 0.60, caught: false }
  ]
}

export function HarmonicLockPuzzle({
  echo,
  physics = defaultPhysics,
  recallMatch = false,
  verdictWhisper,
  title,
  guide,
  resonanceLabel,
  staticLabel,
  failMessage,
  onTune,
  onFail,
  onComplete
}: {
  echo: WordEcho
  physics?: SemanticPhysics
  recallMatch?: boolean
  verdictWhisper?: string
  title: string
  guide: string
  resonanceLabel: string
  staticLabel: string
  failMessage: string
  onTune: (state: { consonance: number; staticLoad: number }) => void
  onFail: () => void
  onComplete: () => void
}) {
  const target = useMemo(() => {
    const nx = ((echo.geometrySeed[0] ?? 0.5) - 0.35) / 0.30
    const ny = ((echo.geometrySeed[1] ?? 0.5) - 0.35) / 0.30
    return {
      x: Math.max(0.24, Math.min(0.76, 0.24 + nx * 0.52)),
      y: Math.max(0.24, Math.min(0.76, 0.24 + ny * 0.52))
    }
  }, [echo])

  // Start intentionally detuned from the target
  const startPos = useMemo(() => ({
    x: target.x > 0.5 ? 0.18 : 0.82,
    y: target.y > 0.5 ? 0.20 : 0.80
  }), [target])

  const [consonance, setConsonance] = useState(0)
  const [staticLoad, setStaticLoad] = useState(0)
  const [holding, setHolding] = useState(false)
  const [justFailed, setJustFailed] = useState(false)

  const padRef = useRef<HTMLCanvasElement>(null)
  const posRef = useRef(startPos)
  const holdingRef = useRef(false)
  const staticRef = useRef(0)
  const lockRef = useRef(0)
  const consonanceRef = useRef(0)
  const overtonesRef = useRef<Overtone[]>(makeOvertones(echo.geometrySeed))
  const sparksRef = useRef<Spark[]>([])
  const ripplesRef = useRef<Ripple[]>([])
  const trailRef = useRef<Array<{ x: number; y: number }>>([])
  const keysRef = useRef({ left: false, right: false, up: false, down: false, space: false })
  const completedRef = useRef(false)
  const failedRef = useRef(false)
  const callbacksRef = useRef({ onTune, onFail, onComplete })
  callbacksRef.current = { onTune, onFail, onComplete }
  const physicsRef = useRef(physics)
  physicsRef.current = physics

  useEffect(() => {
    posRef.current = startPos
    staticRef.current = 0
    lockRef.current = 0
    consonanceRef.current = 0
    overtonesRef.current = makeOvertones(echo.geometrySeed)
    sparksRef.current = []
    ripplesRef.current = []
    trailRef.current = []
    setStaticLoad(0)
    setConsonance(0)
  }, [startPos, echo.geometrySeed])

  useEffect(() => {
    let frame = 0
    let prev = performance.now()
    const startedAt = prev
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

    function spawnBurst(nx: number, ny: number, count: number, gold: boolean) {
      const wx = (nx - 0.5) * 1.95
      const wy = (ny - 0.5) * 1.55
      ripplesRef.current.push({
        x: nx,
        y: ny,
        life: 0,
        maxLife: 0.62,
        color: gold ? 'rgba(248, 224, 154, ALPHA)' : 'rgba(162, 234, 244, ALPHA)'
      })
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.35
        const spd = 0.55 + Math.random() * 0.95
        sparksRef.current.push({
          x: wx,
          y: wy,
          z: 0,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          vz: (Math.random() - 0.5) * 0.85,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.3,
          color: gold
            ? (i % 3 === 0 ? 'rgba(182, 244, 255, ALPHA)' : 'rgba(250, 226, 154, ALPHA)')
            : (i % 2 === 0 ? 'rgba(176, 242, 255, ALPHA)' : 'rgba(172, 152, 250, ALPHA)')
        })
      }
    }

    function drawChamber(elapsed: number, dt: number, c: number, sLoad: number, lockP: number, active: boolean) {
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
      const cy = PAD_H / 2 + 6
      const p = posRef.current
      const pWx = (p.x - 0.5) * 1.95
      const pWy = (p.y - 0.5) * 1.55
      const tWx = (target.x - 0.5) * 1.95
      const tWy = (target.y - 0.5) * 1.55
      const aligned = c >= 0.72
      const danger = sLoad > 0.58

      // Subtle 3D camera parallax & static tremor
      const jitterX = !reduced && danger ? Math.sin(elapsed * 46) * (sLoad - 0.55) * 0.04 : 0
      const jitterY = !reduced && danger ? Math.cos(elapsed * 41) * (sLoad - 0.55) * 0.04 : 0
      const camX = pWx * 0.08 + jitterX
      const camY = pWy * 0.08 + jitterY
      const camZ = -1.95
      const fov = 248

      const project = (wx: number, wy: number, wz: number) => {
        const dz = Math.max(0.3, wz - camZ)
        const s = fov / dz
        return {
          x: cx + (wx - camX) * s,
          y: cy + (wy - camY) * s,
          s
        }
      }

      // 1. Deep Nocturnal Acoustic Chamber Backdrop
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, PAD_W * 0.68)
      if (danger) {
        bg.addColorStop(0, 'rgba(56, 24, 34, 0.96)')
        bg.addColorStop(0.55, 'rgba(20, 16, 30, 0.96)')
        bg.addColorStop(1, 'rgba(8, 10, 18, 0.98)')
      } else if (aligned) {
        bg.addColorStop(0, 'rgba(26, 58, 76, 0.96)')
        bg.addColorStop(0.55, 'rgba(15, 25, 42, 0.96)')
        bg.addColorStop(1, 'rgba(7, 11, 19, 0.98)')
      } else {
        bg.addColorStop(0, 'rgba(24, 34, 56, 0.95)')
        bg.addColorStop(0.55, 'rgba(14, 19, 34, 0.96)')
        bg.addColorStop(1, 'rgba(7, 10, 18, 0.98)')
      }
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, PAD_W, PAD_H)

      // 2. 3D Acoustic Standing-Wave Floor Mesh (ripples with consonance & static)
      const cols = 12
      const rows = 9
      const wavePhase = reduced ? 0 : elapsed * (2.2 + c * 2.0)
      const meshZ = (wx: number, wy: number) => {
        const dTarget = Math.hypot(wx - tWx, wy - tWy)
        const dPlayer = Math.hypot(wx - pWx, wy - pWy)
        const harmonic = Math.sin(dTarget * 9.5 - wavePhase) * (0.04 + c * 0.065)
        const interference = Math.sin(dPlayer * 12 + wavePhase * 1.4) * (0.045 * (1 - c * 0.7) + sLoad * 0.07)
        return 0.42 + harmonic + interference
      }

      ctx.lineWidth = 0.75
      const meshColor = danger
        ? 'rgba(255, 152, 144, 0.16)'
        : aligned
          ? 'rgba(162, 234, 244, 0.22)'
          : 'rgba(148, 168, 224, 0.14)'
      ctx.strokeStyle = meshColor

      for (let r = 0; r <= rows; r++) {
        const wy = -0.95 + (r / rows) * 1.9
        ctx.beginPath()
        for (let col = 0; col <= cols; col++) {
          const wx = -1.2 + (col / cols) * 2.4
          const pt = project(wx, wy, meshZ(wx, wy))
          if (col === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        }
        ctx.stroke()
      }
      for (let col = 0; col <= cols; col++) {
        const wx = -1.2 + (col / cols) * 2.4
        ctx.beginPath()
        for (let r = 0; r <= rows; r++) {
          const wy = -0.95 + (r / rows) * 1.9
          const pt = project(wx, wy, meshZ(wx, wy))
          if (r === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        }
        ctx.stroke()
      }

      // 3. Dual 3D Oscilloscope Harmonic Ribbons (Target Carrier vs Player Wave)
      const drawWave = (freq: number, phaseOff: number, amp: number, zDepth: number, stroke: string, width: number) => {
        ctx.beginPath()
        const steps = 48
        for (let i = 0; i <= steps; i++) {
          const u = i / steps
          const wx = -1.12 + u * 2.24
          const env = Math.sin(u * Math.PI)
          const wy = Math.sin(u * Math.PI * freq + phaseOff) * amp * env
          const pt = project(wx, wy, zDepth)
          if (i === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        }
        ctx.strokeStyle = stroke
        ctx.lineWidth = width
        ctx.stroke()
      }

      const baseFreq = 2.6 + (echo.harmonicRatio - 0.9) * 5
      const detuneFreq = baseFreq + (1 - c) * 2.4
      const tPhase = reduced ? 0 : elapsed * 3.1
      const pPhase = reduced ? 0 : elapsed * (3.1 + (1 - c) * 2.6)
      drawWave(baseFreq, tPhase, 0.16, 0.24, aligned ? 'rgba(216, 195, 138, 0.42)' : 'rgba(164, 140, 246, 0.32)', 1.25)
      drawWave(detuneFreq, pPhase, 0.14 + sLoad * 0.09, 0.14, danger ? 'rgba(255, 158, 150, 0.55)' : aligned ? 'rgba(190, 248, 255, 0.65)' : 'rgba(154, 228, 244, 0.36)', aligned ? 1.7 : 1.15)

      // 4. Target 3D Harmonic Beacon & Tolerance Halo
      const recallBonus = recallMatch ? 1.08 : 1
      const targetNormR = 0.22 * (physicsRef.current.resonanceWindow / defaultPhysics.resonanceWindow) * recallBonus
      const tP = project(tWx, tWy, 0)
      const tBase = project(tWx, tWy, 0.42)

      // Vertical resonance pillar from acoustic floor to target
      ctx.strokeStyle = aligned ? 'rgba(162, 234, 244, 0.45)' : 'rgba(154, 125, 243, 0.28)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(tBase.x, tBase.y)
      ctx.lineTo(tP.x, tP.y)
      ctx.stroke()

      // 3D Target Tolerance Ring
      const drawRing3D = (wx: number, wy: number, wz: number, r: number, stroke: string, width: number, dash?: number[]) => {
        ctx.save()
        if (dash) ctx.setLineDash(dash)
        ctx.beginPath()
        const segs = 44
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2 + (dash && !reduced ? elapsed * 0.5 : 0)
          const pt = project(wx + Math.cos(a) * r, wy + Math.sin(a) * r, wz)
          if (i === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        }
        ctx.strokeStyle = stroke
        ctx.lineWidth = width
        ctx.stroke()
        ctx.restore()
      }

      drawRing3D(tWx, tWy, 0.12, targetNormR * 0.94, aligned ? 'rgba(162, 234, 244, 0.26)' : 'rgba(154, 125, 243, 0.20)', 1)
      drawRing3D(
        tWx,
        tWy,
        0,
        targetNormR,
        aligned ? '#a2eaf4' : 'rgba(166, 142, 248, 0.64)',
        aligned ? 1.9 : 1.3,
        aligned ? undefined : [4, 4]
      )

      if (recallMatch) {
        drawRing3D(tWx, tWy, -0.05, targetNormR + 0.055, 'rgba(216, 195, 138, 0.65)', 1.05, [3, 5])
      }

      // 3D Lock Progress Arc around Target
      if (lockP > 0) {
        const edge = project(tWx + targetNormR + 0.045, tWy, -0.04)
        const lockPx = Math.max(16, Math.abs(edge.x - tP.x))
        ctx.strokeStyle = '#e2fbff'
        ctx.lineWidth = 2.6
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.arc(tP.x, tP.y, lockPx, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lockP)
        ctx.stroke()
      }

      // Floating 3D Crystalline Beacon Prism at Target Center
      const spin = reduced ? 0.5 : elapsed * (aligned ? 3.2 : 1.5)
      const prismW = 6 + Math.abs(Math.cos(spin)) * 2.5
      const prismH = 9.5 + c * 2.5
      const beaconGlow = ctx.createRadialGradient(tP.x, tP.y, 1, tP.x, tP.y, 24)
      beaconGlow.addColorStop(0, aligned ? 'rgba(212, 250, 255, 0.72)' : 'rgba(164, 138, 248, 0.45)')
      beaconGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = beaconGlow
      ctx.beginPath()
      ctx.arc(tP.x, tP.y, 24, 0, Math.PI * 2)
      ctx.fill()

      ctx.save()
      ctx.translate(tP.x, tP.y)
      ctx.fillStyle = aligned ? 'rgba(210, 250, 255, 0.88)' : 'rgba(176, 152, 248, 0.68)'
      ctx.strokeStyle = aligned ? '#ffffff' : 'rgba(214, 202, 255, 0.9)'
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(0, -prismH)
      ctx.lineTo(prismW, 0)
      ctx.lineTo(0, prismH)
      ctx.lineTo(-prismW, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      // 5. Collectible 3D Harmonic Overtones (orbiting golden chime diamonds)
      for (const ov of overtonesRef.current) {
        if (ov.caught) continue
        const a = ov.baseAngle + (reduced ? 0 : elapsed * ov.orbitSpeed)
        const ovNx = Math.max(0.10, Math.min(0.90, target.x + Math.cos(a) * ov.orbitRadius))
        const ovNy = Math.max(0.12, Math.min(0.88, target.y + Math.sin(a) * ov.orbitRadius))
        const ovWx = (ovNx - 0.5) * 1.95
        const ovWy = (ovNy - 0.5) * 1.55
        const ovWz = reduced ? 0 : Math.sin(elapsed * 3.4 + ov.id * 2.1) * 0.07
        const op = project(ovWx, ovWy, ovWz)
        const ob = project(ovWx, ovWy, 0.36)

        ctx.strokeStyle = 'rgba(244, 218, 148, 0.25)'
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.moveTo(ob.x, ob.y)
        ctx.lineTo(op.x, op.y)
        ctx.stroke()

        const pulseR = 9 + (reduced ? 0 : Math.sin(elapsed * 5 + ov.id) * 1.8)
        ctx.strokeStyle = 'rgba(245, 220, 152, 0.44)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(op.x, op.y, pulseR, 0, Math.PI * 2)
        ctx.stroke()

        const oSpin = reduced ? 0.6 : elapsed * 2.8 + ov.id
        const ow = 4.6 + Math.abs(Math.cos(oSpin)) * 1.8
        const oh = 7.2
        ctx.save()
        ctx.translate(op.x, op.y)
        ctx.fillStyle = 'rgba(250, 224, 152, 0.92)'
        ctx.strokeStyle = '#fff6da'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, -oh)
        ctx.lineTo(ow, 0)
        ctx.lineTo(0, oh)
        ctx.lineTo(-ow, 0)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }

      // 6. Expanding Acoustic Ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i]
        rp.life += dt
        if (rp.life >= rp.maxLife) {
          ripplesRef.current.splice(i, 1)
          continue
        }
        const t = rp.life / rp.maxLife
        const pt = project((rp.x - 0.5) * 1.95, (rp.y - 0.5) * 1.55, 0)
        ctx.strokeStyle = rp.color.replace('ALPHA', (1 - t).toFixed(2))
        ctx.lineWidth = 2 * (1 - t)
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, 10 + t * 44, 0, Math.PI * 2)
        ctx.stroke()
      }

      // 7. Harmonic Bridge / Static Arc between Player Orb & Target Beacon
      const pZ = reduced ? -0.05 : -0.06 + Math.sin(elapsed * 4.5) * 0.025
      const pP = project(pWx, pWy, pZ)

      ctx.beginPath()
      ctx.moveTo(pP.x, pP.y)
      if (danger && !reduced) {
        const mx = (pP.x + tP.x) / 2 + Math.sin(elapsed * 38) * 7
        const my = (pP.y + tP.y) / 2 + Math.cos(elapsed * 35) * 7
        ctx.quadraticCurveTo(mx, my, tP.x, tP.y)
        ctx.strokeStyle = 'rgba(255, 150, 142, 0.72)'
        ctx.lineWidth = 1.6
      } else {
        ctx.lineTo(tP.x, tP.y)
        ctx.strokeStyle = aligned
          ? 'rgba(184, 248, 255, 0.65)'
          : `rgba(162, 234, 244, ${(0.14 + c * 0.35).toFixed(2)})`
        ctx.lineWidth = aligned ? 1.8 : 1
      }
      ctx.stroke()

      // Comet Trail behind Player Orb
      const trail = trailRef.current
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const frac = i / trail.length
          const a = project((trail[i - 1].x - 0.5) * 1.95, (trail[i - 1].y - 0.5) * 1.55, pZ + (1 - frac) * 0.22)
          const b = project((trail[i].x - 0.5) * 1.95, (trail[i].y - 0.5) * 1.55, pZ + (1 - frac) * 0.18)
          ctx.strokeStyle = danger
            ? `rgba(255, 162, 154, ${(frac * 0.42).toFixed(2)})`
            : `rgba(162, 234, 244, ${(frac * 0.46).toFixed(2)})`
          ctx.lineWidth = frac * 4
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }

      // 8. 3D Volumetric Player Tuning Orb + Phase-Lock Halo
      const phaseR = 16 + (1 - c) * 18
      ctx.strokeStyle = danger
        ? 'rgba(255, 158, 150, 0.75)'
        : aligned
          ? 'rgba(214, 252, 255, 0.85)'
          : 'rgba(162, 234, 244, 0.55)'
      ctx.lineWidth = aligned ? 1.7 : 1.25
      ctx.beginPath()
      ctx.arc(pP.x, pP.y, phaseR, 0, Math.PI * 2)
      ctx.stroke()

      const orbR = 10.5 + (active ? 1.2 : 0)
      const orbBloom = ctx.createRadialGradient(pP.x, pP.y, 1.5, pP.x, pP.y, orbR * 2.2)
      orbBloom.addColorStop(0, danger ? 'rgba(255, 174, 166, 0.55)' : 'rgba(176, 244, 255, 0.62)')
      orbBloom.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = orbBloom
      ctx.beginPath()
      ctx.arc(pP.x, pP.y, orbR * 2.2, 0, Math.PI * 2)
      ctx.fill()

      const orbGrad = ctx.createRadialGradient(
        pP.x - orbR * 0.34,
        pP.y - orbR * 0.34,
        orbR * 0.14,
        pP.x,
        pP.y,
        orbR
      )
      if (danger) {
        orbGrad.addColorStop(0, '#fff5f4')
        orbGrad.addColorStop(0.45, '#ffaba3')
        orbGrad.addColorStop(1, '#7a2b32')
      } else {
        orbGrad.addColorStop(0, '#ffffff')
        orbGrad.addColorStop(0.45, aligned ? '#b6f4ff' : '#8ae0f2')
        orbGrad.addColorStop(1, '#1d4c68')
      }
      ctx.fillStyle = orbGrad
      ctx.beginPath()
      ctx.arc(pP.x, pP.y, orbR, 0, Math.PI * 2)
      ctx.fill()

      // Rotating 3D Equatorial Wireframe Ring on Player Orb
      ctx.save()
      ctx.translate(pP.x, pP.y)
      ctx.rotate(reduced ? 0.4 : elapsed * (aligned ? 3.0 : 1.6))
      ctx.strokeStyle = aligned ? 'rgba(240, 253, 255, 0.85)' : 'rgba(190, 242, 255, 0.62)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(0, 0, orbR * 1.38, orbR * 0.46, 0, 0, Math.PI * 2)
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
        const pt = project(sp.x, sp.y, sp.z)
        ctx.fillStyle = sp.color.replace('ALPHA', alpha.toFixed(2))
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, 1.7 + alpha * 1.5, 0, Math.PI * 2)
        ctx.fill()
      }

      // 10. Top-Right 3-Overtone Diamond Pips HUD (matches SeamPuzzle & Rewind)
      for (let i = 0; i < overtonesRef.current.length; i++) {
        const caught = overtonesRef.current[i].caught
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

      ctx.restore()
    }

    function tick(now: number) {
      const dt = Math.min(0.05, (now - prev) / 1000)
      const elapsed = (now - startedAt) / 1000
      prev = now

      if (!completedRef.current && !failedRef.current) {
        const k = keysRef.current
        const speed = 0.48 * dt
        if (k.left) posRef.current = { ...posRef.current, x: Math.max(0.06, posRef.current.x - speed) }
        if (k.right) posRef.current = { ...posRef.current, x: Math.min(0.94, posRef.current.x + speed) }
        if (k.up) posRef.current = { ...posRef.current, y: Math.max(0.06, posRef.current.y - speed) }
        if (k.down) posRef.current = { ...posRef.current, y: Math.min(0.94, posRef.current.y + speed) }

        const active = holdingRef.current || k.space || k.left || k.right || k.up || k.down
        if (active) {
          trailRef.current.push({ x: posRef.current.x, y: posRef.current.y })
          if (trailRef.current.length > 14) trailRef.current.shift()
        } else if (trailRef.current.length > 0) {
          trailRef.current.shift()
        }

        // Check Overtone chime captures when actively steering
        let caughtCount = 0
        for (const ov of overtonesRef.current) {
          if (ov.caught) {
            caughtCount++
            continue
          }
          if (active) {
            const a = ov.baseAngle + (reduced ? 0 : elapsed * ov.orbitSpeed)
            const ovNx = Math.max(0.10, Math.min(0.90, target.x + Math.cos(a) * ov.orbitRadius))
            const ovNy = Math.max(0.12, Math.min(0.88, target.y + Math.sin(a) * ov.orbitRadius))
            if (Math.hypot(posRef.current.x - ovNx, posRef.current.y - ovNy) < 0.085) {
              ov.caught = true
              caughtCount++
              staticRef.current = Math.max(0, staticRef.current - 0.25)
              lockRef.current = Math.min(0.95, lockRef.current + 0.22)
              spawnBurst(ovNx, ovNy, 14, true)
            }
          }
        }

        const dist = Math.hypot(posRef.current.x - target.x, posRef.current.y - target.y)
        const recallBonus = recallMatch ? 1.08 : 1
        const tolerance = physicsRef.current.resonanceWindow * 2 * recallBonus
        const c = Math.max(0, Math.min(1, 1 - dist / tolerance))
        consonanceRef.current = c
        setConsonance(c)

        const comboMult = 1 + caughtCount * 0.28
        if (active) {
          if (c >= 0.72) {
            // Inside resonance window: charge lock (boosted by overtones) and bleed off static
            staticRef.current = Math.max(0, staticRef.current - dt * 0.48)
            lockRef.current = Math.min(1, lockRef.current + dt * (reduced ? 0.95 : 0.65) * comboMult)
          } else if (c < 0.36) {
            staticRef.current = Math.min(1, staticRef.current + dt * 0.42 * physicsRef.current.tension)
            lockRef.current = Math.max(0, lockRef.current - dt * 0.3)
          } else {
            staticRef.current = Math.max(0, staticRef.current - dt * 0.15)
            lockRef.current = Math.max(0, lockRef.current - dt * 0.15)
          }
        } else {
          staticRef.current = Math.max(0, staticRef.current - dt * 0.35)
        }

        setStaticLoad(staticRef.current)
        callbacksRef.current.onTune({ consonance: c, staticLoad: staticRef.current })

        drawChamber(elapsed, dt, c, staticRef.current, lockRef.current, active)

        if (staticRef.current >= 1) {
          holdingRef.current = false
          failedRef.current = true
          setHolding(false)
          setJustFailed(true)
          staticRef.current = 0
          lockRef.current = 0
          posRef.current = startPos
          overtonesRef.current = makeOvertones(echo.geometrySeed)
          trailRef.current = []
          setStaticLoad(0)
          callbacksRef.current.onFail()
          setTimeout(() => {
            failedRef.current = false
            setJustFailed(false)
          }, 1100)
        } else if (lockRef.current >= 1) {
          completedRef.current = true
          spawnBurst(target.x, target.y, 24, false)
          drawChamber(elapsed, dt, 1, 0, 1, true)
          callbacksRef.current.onComplete()
          return
        }
      } else {
        drawChamber(elapsed, dt, consonanceRef.current, staticRef.current, lockRef.current, false)
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [startPos, target, recallMatch, echo.geometrySeed, echo.harmonicRatio])

  function updateFromPointer(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = padRef.current
    if (!canvas || completedRef.current || justFailed) return
    const rect = canvas.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * PAD_W
    const py = ((e.clientY - rect.top) / rect.height) * PAD_H
    // Inverse projection on z = 0 plane (scale = 248 / 1.95 ≈ 127.18)
    const cx = PAD_W / 2
    const cy = PAD_H / 2 + 6
    const scale = 248 / 1.95
    const wx = (px - cx) / scale
    const wy = (py - cy) / scale
    posRef.current = {
      x: Math.max(0.06, Math.min(0.94, 0.5 + wx / 1.95)),
      y: Math.max(0.06, Math.min(0.94, 0.5 + wy / 1.55))
    }
  }

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    if (completedRef.current || justFailed) return
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    holdingRef.current = true
    setHolding(true)
    updateFromPointer(e)
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (!holdingRef.current) return
    updateFromPointer(e)
  }

  function onPointerUp() {
    holdingRef.current = false
    setHolding(false)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === ' ') { e.preventDefault(); keysRef.current.space = true }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); keysRef.current.left = true }
    else if (e.key === 'ArrowRight') { e.preventDefault(); keysRef.current.right = true }
    else if (e.key === 'ArrowUp') { e.preventDefault(); keysRef.current.up = true }
    else if (e.key === 'ArrowDown') { e.preventDefault(); keysRef.current.down = true }
  }

  function onKeyUp(e: KeyboardEvent) {
    if (e.key === ' ') keysRef.current.space = false
    else if (e.key === 'ArrowLeft') keysRef.current.left = false
    else if (e.key === 'ArrowRight') keysRef.current.right = false
    else if (e.key === 'ArrowUp') keysRef.current.up = false
    else if (e.key === 'ArrowDown') keysRef.current.down = false
  }

  const aligned = consonance >= 0.72

  return (
    <div className="puzzle-panel harmonic-puzzle" role="region" aria-label={title}>
      <h2 className="puzzle-heading">{title}</h2>
      <p className="puzzle-guide">{justFailed ? failMessage : guide}</p>
      {verdictWhisper && (
        <p className="puzzle-guide verdict-whisper" style={{ color: '#9ec5d6', fontStyle: 'italic' }}>
          {verdictWhisper}
        </p>
      )}

      <div className="harmonic-meters">
        <div className="puzzle-meter" aria-label={`${resonanceLabel}: ${Math.round(consonance * 100)}%`}>
          <span className="meter-label">{resonanceLabel}</span>
          <div className="meter-bar">
            <div className="meter-fill meter-safe" style={{ width: `${Math.round(consonance * 100)}%` }} />
          </div>
        </div>
        <div className="puzzle-meter" aria-label={`${staticLabel}: ${Math.round(staticLoad * 100)}%`}>
          <span className="meter-label">{staticLabel}</span>
          <div className="meter-bar">
            <div className={'meter-fill ' + (staticLoad > 0.6 ? 'meter-danger' : '')} style={{ width: `${Math.round(staticLoad * 100)}%` }} />
          </div>
        </div>
      </div>

      <canvas
        ref={padRef}
        className={'harmonic-pad ' + (holding ? 'pad-active' : '') + (aligned ? ' pad-aligned' : '')}
        width={PAD_W}
        height={PAD_H}
        tabIndex={0}
        role="application"
        aria-label={title}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={onPointerUp}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={() => { keysRef.current = { left: false, right: false, up: false, down: false, space: false } }}
      />
    </div>
  )
}
