import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { SemanticPhysics } from '../shared/story'

const GOLDEN_VEIN_BASE = 0.06
const GATE_POSITIONS = [0.28, 0.56, 0.82]

type Particle = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
  color: string
  size: number
}

type Shockwave = {
  p: number
  age: number
  color: string
}

export function SeamPuzzle({
  title,
  guide,
  strainLabel,
  failMessage,
  physics,
  onProgress,
  onFail,
  onComplete
}: {
  title: string
  guide: string
  strainLabel: string
  failMessage: string
  physics?: SemanticPhysics | null
  onProgress: (p: number) => void
  onFail: () => void
  onComplete?: (result?: { seamClean: boolean }) => void
}) {
  const tension = Math.max(0.55, Math.min(1.45, physics?.tension ?? 0.75))
  const swayAmp = Math.round(22 + (tension - 0.55) * 14)
  const veinWidth = physics?.mode === 'crystalline'
    ? GOLDEN_VEIN_BASE * 0.75
    : physics?.mode === 'tremor'
      ? GOLDEN_VEIN_BASE * 1.30
      : GOLDEN_VEIN_BASE

  const [progress, setProgress] = useState(0)
  const [strain, setStrain] = useState(0)
  const [holding, setHolding] = useState(false)
  const [justFailed, setJustFailed] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const progressRef = useRef(0)
  const strainRef = useRef(0)
  const handleXRef = useRef(120)
  const renderXRef = useRef(120)
  const renderPRef = useRef(0)
  const holdingRef = useRef(false)
  const alignedRef = useRef(false)
  const justFailedRef = useRef(false)
  const keysRef = useRef({ down: false, left: false, right: false })
  const completedRef = useRef(false)
  const failedRef = useRef(false)
  const offVeinCountRef = useRef(0)
  const lastTimeRef = useRef(0)
  const swayAmpRef = useRef(swayAmp)
  swayAmpRef.current = swayAmp
  const veinWidthRef = useRef(veinWidth)
  veinWidthRef.current = veinWidth
  const tensionRef = useRef(tension)
  tensionRef.current = tension
  const modeRef = useRef(physics?.mode ?? 'calm')
  modeRef.current = physics?.mode ?? 'calm'

  const spinRef = useRef(0)
  const timeRef = useRef(0)
  const gatesClearedRef = useRef<boolean[]>([false, false, false])
  const particlesRef = useRef<Particle[]>([])
  const wavesRef = useRef<Shockwave[]>([])
  const trailRef = useRef<{ x: number; p: number; aligned: boolean }[]>([])

  const callbacksRef = useRef({ onProgress, onFail, onComplete })
  callbacksRef.current = { onProgress, onFail, onComplete }

  function seamCenterX(p: number) {
    return 120 + Math.sin(p * Math.PI * 2.2) * swayAmpRef.current
  }

  function spawnGateBurst(cx: number, p: number, gold: boolean) {
    const color = gold ? '#f4de9c' : '#a2eaf4'
    wavesRef.current.push({ p, age: 0, color })
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.random() * 0.35
      const spd = 0.55 + Math.random() * 0.95
      particlesRef.current.push({
        x: cx,
        y: p,
        z: 0.14,
        vx: Math.cos(a) * spd * 48,
        vy: Math.sin(a) * spd * 0.12,
        vz: 0.35 + Math.random() * 0.65,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        color: i % 3 === 0 ? '#ffffff' : color,
        size: 1.5 + Math.random() * 2.1
      })
    }
  }

  useEffect(() => {
    callbacksRef.current.onProgress(progress)
  }, [progress])

  useEffect(() => {
    let frame = 0
    lastTimeRef.current = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

    function draw3DScene(dt: number) {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.clientWidth || 300
      const h = canvas.clientHeight || 272
      const cw = Math.round(w * dpr)
      const ch = Math.round(h * dpr)
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw
        canvas.height = ch
      }

      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const t = timeRef.current
      const pCur = renderPRef.current
      const hx = renderXRef.current
      const st = strainRef.current
      const isAligned = alignedRef.current
      const isHolding = holdingRef.current
      const veinOffset = veinWidthRef.current * 240

      // Subtle 3D camera bank & strain micro-tremor
      const normSteer = (hx - 120) / 120
      const shakeX = !reduced && st > 0.35 ? (Math.sin(t * 58) * (st - 0.35) * 4.5) : 0
      const shakeY = !reduced && st > 0.35 ? (Math.cos(t * 47) * (st - 0.35) * 3.2) : 0

      // 3D tilted perspective projection:
      // worldX in [0..240] (120 center), p in [0..1] (top/far -> bottom/near), elevZ in [-0.3..1.0] (height above floor)
      const project = (wx: number, p: number, elevZ = 0) => {
        // Foreshortening scale grows smoothly from 0.64 at far top (p=0) to 1.12 at near bottom (p=1)
        const depthScale = 0.64 + p * 0.48
        const relX = (wx - 120) / 120
        const bankedX = relX - normSteer * 0.08 * (1 - p)
        const sx = w * 0.5 + bankedX * (w * 0.46) * depthScale + shakeX
        // Non-linear perspective curve along Y so canyon plunges dramatically toward foreground
        const perspY = 0.11 + (p * 0.72 + p * p * 0.14) * 0.90
        const sy = h * perspY - elevZ * (h * 0.24) * depthScale + shakeY
        return { sx, sy, s: depthScale }
      }

      // 1. Deep nocturnal background nebula glowing through the parted seam
      const bg = ctx.createRadialGradient(
        w * 0.5 + normSteer * 18,
        h * (0.28 + pCur * 0.48),
        6,
        w * 0.5,
        h * 0.55,
        w * 0.78
      )
      bg.addColorStop(0, st > 0.65 ? 'rgba(92, 28, 42, 0.36)' : isAligned ? 'rgba(42, 86, 108, 0.38)' : 'rgba(34, 52, 92, 0.32)')
      bg.addColorStop(0.55, 'rgba(13, 18, 34, 0.85)')
      bg.addColorStop(1, 'rgba(7, 9, 16, 0.96)')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      // Subtle starfield depth particles inside the void
      ctx.fillStyle = 'rgba(186, 224, 248, 0.35)'
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 73.1 + 19) % 100) * 0.01 * w
        const sy = (((i * 41.7 + (reduced ? 0 : t * 4.5)) % 100) * 0.01) * h
        ctx.fillRect(sx, sy, i % 3 === 0 ? 1.5 : 1, i % 3 === 0 ? 1.5 : 1)
      }

      // 2. Sculpted 3D Wireframe Membrane Canyon Walls (Left & Right Halves)
      const rows = 20
      const cols = 5
      const wallPoint = (side: -1 | 1, rIdx: number, cIdx: number) => {
        const p = rIdx / rows
        const center = seamCenterX(p)
        // Seam physically parts open behind and around the sphere
        const passed = Math.max(0, Math.min(1, (pCur + 0.10 - p) / 0.26))
        const splitOpen = passed * passed * (3 - 2 * passed) * 34
        const baseGap = 15 + splitOpen
        const cFrac = cIdx / cols
        const wx = center + side * (baseGap + cFrac * 96)
        const waveFreq = modeRef.current === 'tremor' ? 9.5 : modeRef.current === 'crystalline' ? 5.2 : 3.4
        const waveAmp = reduced ? 0.025 : (0.04 + tensionRef.current * 0.028)
        const wave = Math.sin(p * Math.PI * waveFreq - t * (modeRef.current === 'tremor' ? 5.5 : 1.9) + cFrac * 2.4 * side) * waveAmp
        // Canyon walls rise sharply outward in 3D Z elevation, curling higher when parted
        const ridge = Math.pow(cFrac, 1.35) * 0.42 + splitOpen * 0.0045 * (1 - cFrac * 0.5)
        const elev = ridge + wave
        return project(wx, p, elev)
      }

      for (const side of [-1, 1] as const) {
        // Longitudinal 3D filaments
        for (let c = 0; c <= cols; c++) {
          ctx.beginPath()
          for (let r = 0; r <= rows; r++) {
            const pt = wallPoint(side, r, c)
            if (r === 0) ctx.moveTo(pt.sx, pt.sy)
            else ctx.lineTo(pt.sx, pt.sy)
          }
          const isRim = c === 0
          ctx.strokeStyle = isRim
            ? (st > 0.65 ? 'rgba(255, 158, 150, 0.72)' : 'rgba(162, 234, 244, 0.58)')
            : `rgba(${side === -1 ? '122, 166, 238' : '158, 134, 244'}, ${(0.30 - c * 0.04).toFixed(2)})`
          ctx.lineWidth = isRim ? 1.45 : 0.75
          ctx.stroke()
        }
        // Cross-ribs connecting the 3D canyon contours
        for (let r = 0; r <= rows; r += 2) {
          ctx.beginPath()
          for (let c = 0; c <= cols; c++) {
            const pt = wallPoint(side, r, c)
            if (c === 0) ctx.moveTo(pt.sx, pt.sy)
            else ctx.lineTo(pt.sx, pt.sy)
          }
          const p = r / rows
          const lit = p <= pCur + 0.08
          ctx.strokeStyle = lit ? 'rgba(162, 234, 244, 0.24)' : 'rgba(128, 146, 206, 0.14)'
          ctx.lineWidth = 0.7
          ctx.stroke()
        }
      }

      // 3. Glowing parted rift ribbon along the floor behind the sphere
      if (pCur > 0.01) {
        ctx.beginPath()
        for (let i = 0; i <= 24; i++) {
          const p = (i / 24) * pCur
          const pt = project(seamCenterX(p), p, -0.02)
          if (i === 0) ctx.moveTo(pt.sx, pt.sy)
          else ctx.lineTo(pt.sx, pt.sy)
        }
        ctx.strokeStyle = isAligned ? 'rgba(216, 195, 138, 0.45)' : 'rgba(162, 234, 244, 0.34)'
        ctx.lineWidth = 6
        ctx.lineCap = 'round'
        ctx.stroke()
      }

      // 4. Golden Vein 3D floor rails + centerline guide
      for (const offset of [-veinOffset, veinOffset]) {
        ctx.beginPath()
        for (let i = 0; i <= 28; i++) {
          const p = i / 28
          const pt = project(seamCenterX(p) + offset, p, 0)
          if (i === 0) ctx.moveTo(pt.sx, pt.sy)
          else ctx.lineTo(pt.sx, pt.sy)
        }
        ctx.strokeStyle = isAligned ? 'rgba(232, 210, 146, 0.85)' : 'rgba(216, 195, 138, 0.46)'
        ctx.lineWidth = isAligned ? 1.35 : 0.95
        ctx.stroke()
      }

      // Subtle dashed centerline ahead of the sphere
      ctx.save()
      ctx.setLineDash([4, 5])
      ctx.beginPath()
      for (let i = 0; i <= 24; i++) {
        const p = pCur + (1 - pCur) * (i / 24)
        const pt = project(seamCenterX(p), p, 0)
        if (i === 0) ctx.moveTo(pt.sx, pt.sy)
        else ctx.lineTo(pt.sx, pt.sy)
      }
      ctx.strokeStyle = 'rgba(162, 234, 244, 0.38)'
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.restore()

      // 5. Three 3D Diamond Resonance Gates floating perpendicular to the seam
      GATE_POSITIONS.forEach((gp, idx) => {
        const cleared = gatesClearedRef.current[idx]
        const gx = seamCenterX(gp)
        const top = project(gx, gp, 0.30)
        const bot = project(gx, gp, -0.02)
        const left = project(gx - 22, gp, 0.14)
        const right = project(gx + 22, gp, 0.14)
        ctx.beginPath()
        ctx.moveTo(top.sx, top.sy)
        ctx.lineTo(right.sx, right.sy)
        ctx.lineTo(bot.sx, bot.sy)
        ctx.lineTo(left.sx, left.sy)
        ctx.closePath()
        ctx.strokeStyle = cleared ? 'rgba(244, 222, 156, 0.92)' : 'rgba(162, 234, 244, 0.52)'
        ctx.fillStyle = cleared ? 'rgba(244, 222, 156, 0.12)' : 'rgba(162, 234, 244, 0.05)'
        ctx.lineWidth = cleared ? 1.7 : 1.15
        ctx.fill()
        ctx.stroke()
      })

      // 6. Destination 3D Threshold Portal Vortex at p = 1.0
      const endCenter = project(seamCenterX(1), 1, 0.06)
      const portalR = 20 * endCenter.s
      ctx.save()
      ctx.translate(endCenter.sx, endCenter.sy)
      ctx.rotate(reduced ? 0 : t * 0.9)
      for (let ring = 0; ring < 2; ring++) {
        ctx.beginPath()
        ctx.ellipse(0, 0, portalR * (1 - ring * 0.34), portalR * 0.48 * (1 - ring * 0.34), ring * 0.5, 0, Math.PI * 2)
        ctx.strokeStyle = ring === 0 ? 'rgba(162, 234, 244, 0.75)' : 'rgba(176, 146, 250, 0.65)'
        ctx.lineWidth = ring === 0 ? 1.5 : 1.1
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.arc(0, 0, 3.6 * endCenter.s, 0, Math.PI * 2)
      ctx.fillStyle = '#e6fbff'
      ctx.fill()
      ctx.restore()

      // 7. Expanding 3D Shockwave Rings
      for (let i = wavesRef.current.length - 1; i >= 0; i--) {
        const wave = wavesRef.current[i]
        wave.age += dt
        if (wave.age >= 0.7) {
          wavesRef.current.splice(i, 1)
          continue
        }
        const u = wave.age / 0.7
        const center = project(seamCenterX(wave.p), wave.p, 0.12)
        const rad = (14 + u * 54) * center.s
        ctx.beginPath()
        ctx.ellipse(center.sx, center.sy, rad, rad * 0.46, 0, 0, Math.PI * 2)
        ctx.strokeStyle = wave.color
        ctx.globalAlpha = (1 - u) * 0.72
        ctx.lineWidth = 1.8 * (1 - u * 0.5)
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      // 8. Luminous Comet Trail behind the 3D Sphere
      if (trailRef.current.length > 1) {
        for (let i = 1; i < trailRef.current.length; i++) {
          const a = trailRef.current[i - 1]
          const b = trailRef.current[i]
          const pa = project(a.x, a.p, 0.12)
          const pb = project(b.x, b.p, 0.12)
          const frac = i / trailRef.current.length
          ctx.beginPath()
          ctx.moveTo(pa.sx, pa.sy)
          ctx.lineTo(pb.sx, pb.sy)
          ctx.strokeStyle = b.aligned ? `rgba(244, 222, 156, ${(frac * 0.65).toFixed(2)})` : `rgba(162, 234, 244, ${(frac * 0.55).toFixed(2)})`
          ctx.lineWidth = (1.2 + frac * 4.5) * pb.s
          ctx.lineCap = 'round'
          ctx.stroke()
        }
      }

      // 9. Electric Strain Arcs when drifting close to canyon walls
      const sphereFloor = project(hx, pCur, 0)
      const spherePos = project(hx, pCur, 0.14)
      const targetX = seamCenterX(pCur)
      const drift = Math.abs(hx - targetX)
      if (isHolding && drift > 26 && !reduced) {
        const wallSide = hx < targetX ? -1 : 1
        const wallAnchor = project(targetX + wallSide * 46, pCur, 0.18)
        ctx.beginPath()
        ctx.moveTo(spherePos.sx, spherePos.sy)
        const midX = (spherePos.sx + wallAnchor.sx) * 0.5 + Math.sin(t * 48) * 6
        const midY = (spherePos.sy + wallAnchor.sy) * 0.5 + Math.cos(t * 53) * 5
        ctx.quadraticCurveTo(midX, midY, wallAnchor.sx, wallAnchor.sy)
        ctx.strokeStyle = st > 0.55 ? 'rgba(255, 148, 140, 0.85)' : 'rgba(255, 198, 168, 0.52)'
        ctx.lineWidth = 1.4
        ctx.stroke()
      }

      // 10. Volumetric 3D Shaded Sphere + Rotating Wireframe Meridians + Floor Shadow
      const sphereR = (13.5 + (isHolding ? 1.8 : 0)) * spherePos.s

      // Projected shadow on canyon floor beneath the hovering 3D sphere
      ctx.beginPath()
      ctx.ellipse(sphereFloor.sx, sphereFloor.sy, sphereR * 0.92, sphereR * 0.36, 0, 0, Math.PI * 2)
      ctx.fillStyle = st > 0.65 ? 'rgba(255, 120, 110, 0.25)' : isAligned ? 'rgba(244, 222, 156, 0.26)' : 'rgba(140, 220, 248, 0.22)'
      ctx.fill()

      // Outer atmospheric corona
      const corona = ctx.createRadialGradient(spherePos.sx, spherePos.sy, sphereR * 0.3, spherePos.sx, spherePos.sy, sphereR * 2.15)
      if (st > 0.65 || justFailedRef.current) {
        corona.addColorStop(0, 'rgba(255, 158, 150, 0.52)')
        corona.addColorStop(1, 'rgba(255, 158, 150, 0)')
      } else if (isAligned) {
        corona.addColorStop(0, 'rgba(244, 222, 156, 0.48)')
        corona.addColorStop(1, 'rgba(244, 222, 156, 0)')
      } else {
        corona.addColorStop(0, 'rgba(162, 234, 244, 0.45)')
        corona.addColorStop(1, 'rgba(162, 234, 244, 0)')
      }
      ctx.fillStyle = corona
      ctx.beginPath()
      ctx.arc(spherePos.sx, spherePos.sy, sphereR * 2.15, 0, Math.PI * 2)
      ctx.fill()

      // 3D Sphere body with top-left specular shading
      const bodyGrad = ctx.createRadialGradient(
        spherePos.sx - sphereR * 0.34,
        spherePos.sy - sphereR * 0.36,
        sphereR * 0.08,
        spherePos.sx,
        spherePos.sy,
        sphereR
      )
      if (st > 0.65 || justFailedRef.current) {
        bodyGrad.addColorStop(0, '#fff4f2')
        bodyGrad.addColorStop(0.35, '#ffaba2')
        bodyGrad.addColorStop(0.78, '#7a2534')
        bodyGrad.addColorStop(1, '#260b14')
      } else if (isAligned) {
        bodyGrad.addColorStop(0, '#ffffff')
        bodyGrad.addColorStop(0.32, '#f8e7b0')
        bodyGrad.addColorStop(0.74, '#3d728a')
        bodyGrad.addColorStop(1, '#121b2e')
      } else {
        bodyGrad.addColorStop(0, '#ffffff')
        bodyGrad.addColorStop(0.34, '#a8eef8')
        bodyGrad.addColorStop(0.75, '#305482')
        bodyGrad.addColorStop(1, '#10162a')
      }
      ctx.beginPath()
      ctx.arc(spherePos.sx, spherePos.sy, sphereR, 0, Math.PI * 2)
      ctx.fillStyle = bodyGrad
      ctx.fill()

      // Spinning 3D latitude & longitude wireframe arcs on the sphere surface
      ctx.save()
      ctx.beginPath()
      ctx.arc(spherePos.sx, spherePos.sy, sphereR, 0, Math.PI * 2)
      ctx.clip()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
      ctx.lineWidth = 0.9
      const spin = spinRef.current
      for (let m = 0; m < 2; m++) {
        const phase = spin + m * Math.PI * 0.5
        const rx = Math.abs(Math.cos(phase)) * sphereR
        ctx.beginPath()
        ctx.ellipse(spherePos.sx, spherePos.sy, Math.max(1.2, rx), sphereR, 0.25, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.ellipse(spherePos.sx, spherePos.sy, sphereR, sphereR * 0.34, -0.18, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // Rim highlight
      ctx.beginPath()
      ctx.arc(spherePos.sx, spherePos.sy, sphereR, 0, Math.PI * 2)
      ctx.strokeStyle = st > 0.65 ? 'rgba(255, 196, 190, 0.8)' : isAligned ? 'rgba(248, 232, 178, 0.9)' : 'rgba(186, 244, 255, 0.8)'
      ctx.lineWidth = 1.15
      ctx.stroke()

      // 11. 3D Spark Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i]
        pt.life += dt
        if (pt.life >= pt.maxLife) {
          particlesRef.current.splice(i, 1)
          continue
        }
        pt.x += pt.vx * dt
        pt.y += pt.vy * dt
        pt.z += pt.vz * dt
        pt.vz -= 1.4 * dt
        const proj = project(pt.x, Math.max(0, Math.min(1, pt.y)), Math.max(0, pt.z))
        const alpha = 1 - pt.life / pt.maxLife
        ctx.fillStyle = pt.color
        ctx.globalAlpha = alpha
        ctx.beginPath()
        ctx.arc(proj.sx, proj.sy, pt.size * proj.s, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      // 12. Subtle 3-Gate Resonance Pips in top-right corner of the 3D viewport
      for (let g = 0; g < GATE_POSITIONS.length; g++) {
        const px = w - 16 - (GATE_POSITIONS.length - 1 - g) * 13
        const py = 14
        const cleared = gatesClearedRef.current[g]
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(Math.PI / 4)
        ctx.fillStyle = cleared ? '#f4de9c' : 'rgba(162, 234, 244, 0.14)'
        ctx.strokeStyle = cleared ? '#fff5d4' : 'rgba(162, 234, 244, 0.48)'
        ctx.lineWidth = 1
        ctx.fillRect(-3.2, -3.2, 6.4, 6.4)
        ctx.strokeRect(-3.2, -3.2, 6.4, 6.4)
        ctx.restore()
      }

      ctx.restore()
    }

    function tick(now: number) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000))
      lastTimeRef.current = now
      timeRef.current += dt

      if (!completedRef.current && !failedRef.current) {
        const k = keysRef.current
        if (k.down) {
          holdingRef.current = true
          setHolding(true)
          const step = dt * (reduced ? 0.45 : 0.34)
          progressRef.current = Math.min(1, progressRef.current + step)
          setProgress(progressRef.current)
        }
        if (k.left) {
          handleXRef.current = Math.max(24, handleXRef.current - dt * 115)
        }
        if (k.right) {
          handleXRef.current = Math.min(216, handleXRef.current + dt * 115)
        }

        // Smooth visual follow for tactile 3D weight
        const follow = reduced ? 1 : 1 - Math.exp(-dt * 18)
        renderXRef.current += (handleXRef.current - renderXRef.current) * follow
        renderPRef.current += (progressRef.current - renderPRef.current) * follow
        spinRef.current += dt * (holdingRef.current ? 4.4 : 1.1)

        if (holdingRef.current) {
          const targetX = seamCenterX(progressRef.current)
          const drift = Math.abs(handleXRef.current - targetX)
          const insideVein = Math.abs(handleXRef.current / 240 - targetX / 240) <= veinWidthRef.current
          alignedRef.current = insideVein
          if (!insideVein) offVeinCountRef.current += 1

          // Check 3D Resonance Gates
          for (let g = 0; g < GATE_POSITIONS.length; g++) {
            const gp = GATE_POSITIONS[g]
            if (!gatesClearedRef.current[g] && progressRef.current >= gp && Math.abs(handleXRef.current - seamCenterX(gp)) <= 36) {
              gatesClearedRef.current[g] = true
              strainRef.current = Math.max(0, strainRef.current - 0.22)
              if (!reduced) spawnGateBurst(seamCenterX(gp), gp, insideVein)
            }
          }

          // Trail history
          trailRef.current.push({ x: renderXRef.current, p: renderPRef.current, aligned: insideVein })
          if (trailRef.current.length > 22) trailRef.current.shift()

          const corridor = reduced ? 56 : 42
          if (drift > corridor) {
            strainRef.current = Math.min(1, strainRef.current + dt * ((drift - corridor) / 28) * 0.65)
          } else {
            strainRef.current = Math.max(0, strainRef.current - dt * 0.35)
          }
          setStrain(strainRef.current)

          if (strainRef.current >= 1) {
            holdingRef.current = false
            failedRef.current = true
            justFailedRef.current = true
            setHolding(false)
            setJustFailed(true)
            progressRef.current = 0
            renderPRef.current = 0
            strainRef.current = 0
            offVeinCountRef.current = 0
            handleXRef.current = 120
            renderXRef.current = 120
            alignedRef.current = false
            gatesClearedRef.current = [false, false, false]
            trailRef.current = []
            setProgress(0)
            setStrain(0)
            callbacksRef.current.onFail()
            setTimeout(() => {
              failedRef.current = false
              justFailedRef.current = false
              setJustFailed(false)
            }, 900)
          } else if (progressRef.current >= 0.98) {
            completedRef.current = true
            setProgress(1)
            callbacksRef.current.onProgress(1)
            callbacksRef.current.onComplete?.({ seamClean: offVeinCountRef.current === 0 })
            return
          }
        } else {
          if (strainRef.current > 0) {
            strainRef.current = Math.max(0, strainRef.current - dt * 0.5)
            setStrain(strainRef.current)
          }
          if (trailRef.current.length > 0 && Math.random() < 0.35) trailRef.current.shift()
        }
      }

      draw3DScene(dt)
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  function updateFromPointer(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas || completedRef.current || justFailed) return
    const rect = canvas.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 240
    const ny = (e.clientY - rect.top) / rect.height
    const nextP = Math.max(0, Math.min(1, (ny - 0.11) / 0.78))

    const deltaP = nextP - progressRef.current
    if (deltaP > 0.08) {
      strainRef.current = Math.min(1, strainRef.current + (deltaP - 0.08) * 1.4)
      setStrain(strainRef.current)
    }
    if (nextP > progressRef.current) {
      progressRef.current = Math.min(progressRef.current + 0.06, nextP)
      setProgress(progressRef.current)
    }
    handleXRef.current = Math.max(16, Math.min(224, nx))
  }

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    if (completedRef.current || justFailed) return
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
    if (e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault()
      keysRef.current.down = true
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      keysRef.current.left = true
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      keysRef.current.right = true
    }
  }

  function onKeyUp(e: KeyboardEvent) {
    if (e.key === ' ' || e.key === 'ArrowDown') {
      keysRef.current.down = false
      holdingRef.current = false
      setHolding(false)
    } else if (e.key === 'ArrowLeft') {
      keysRef.current.left = false
    } else if (e.key === 'ArrowRight') {
      keysRef.current.right = false
    }
  }

  return (
    <div className="puzzle-panel seam-puzzle" role="region" aria-label={title}>
      <h2 className="puzzle-heading">{title}</h2>
      <p className="puzzle-guide">{justFailed ? failMessage : guide}</p>

      <div className="puzzle-meter" aria-label={`${strainLabel}: ${Math.round(strain * 100)}%`}>
        <span className="meter-label">{strainLabel}</span>
        <div className="meter-bar">
          <div
            className={'meter-fill ' + (strain > 0.65 ? 'meter-danger' : '')}
            style={{ width: `${Math.round(strain * 100)}%` }}
          />
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className={'seam-pad ' + (holding ? 'seam-active' : '') + (justFailed ? ' seam-failed' : '')}
        tabIndex={0}
        role="slider"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
      />
    </div>
  )
}
