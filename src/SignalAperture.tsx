import { useEffect, useRef } from 'react'
import { makeSurface } from './membraneSurface'

const turn = Math.PI * 2
const smooth = (n: number) => {
  const t = Math.max(0, Math.min(1, n))
  return t * t * (3 - 2 * t)
}

const bands = 6
const palette = [
  [124, 154, 240], // nocturnal periwinkle
  [148, 228, 246], // luminous cyan
  [164, 134, 246], // deep violet
  [234, 248, 255]  // specular highlight
]
const colors: string[] = []
for (const [r, g, b] of palette) {
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1)
    colors.push(`rgba(${r},${g},${b},${(0.10 + 0.80 * t * t).toFixed(3)})`)
  }
}

// Boot loader renders our exact 3D triangulated wireframe Membrane sphere
// weaving itself into existence before handing off to the Start Page.
export function SignalAperture({ duration }: { duration: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const start = performance.now()
    let frame = 0
    let width = 1
    let height = 1
    let pixelRatio = 1
    let compact = false
    let mesh = makeSurface(false)
    let projected = new Float32Array(mesh.points.length * 4)
    const buckets: number[][] = Array.from({ length: colors.length }, () => [])

    function measure() {
      const rect = canvas!.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      if (width === rect.width && height === rect.height && pixelRatio === ratio) return
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      pixelRatio = ratio
      canvas!.width = Math.max(1, Math.round(width * pixelRatio))
      canvas!.height = Math.max(1, Math.round(height * pixelRatio))
      const small = width < 320 || height < 240
      if (compact !== small) {
        compact = small
        mesh = makeSurface(small)
        projected = new Float32Array(mesh.points.length * 4)
      }
    }

    function paint(now: number) {
      const context = ctx!
      const elapsed = Math.max(0, (now - start) / 1000)
      const p = Math.min(1, (now - start) / duration)
      const buildProgress = smooth(p / 0.80)
      const fullness = smooth(p / 0.72)
      const lockPulse = p > 0.78 ? Math.sin(Math.PI * Math.min(1, (p - 0.78) / 0.22)) : 0

      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.clearRect(0, 0, width, height)

      const centerX = width / 2
      const centerY = height / 2
      const scale = Math.min(width, height) * 0.36 * (0.86 + 0.14 * fullness + 0.045 * lockPulse)

      const time = elapsed * 0.85
      const breath = Math.sin(time * 0.55)
      const yaw = 0.24 + time * 0.24
      const pitch = -0.14 + 0.08 * Math.sin(time * 0.38)
      const cy = Math.cos(yaw), sy = Math.sin(yaw)
      const cp = Math.cos(pitch), sp = Math.sin(pitch)

      // Subtle nocturnal nebula halo behind the weaving 3D Membrane
      const haloR = scale * 1.45
      const halo = context.createRadialGradient(centerX, centerY, scale * 0.12, centerX, centerY, haloR)
      halo.addColorStop(0, `rgba(148, 228, 246, ${(0.08 + 0.08 * lockPulse).toFixed(3)})`)
      halo.addColorStop(0.55, 'rgba(138, 118, 236, 0.05)')
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)')
      context.fillStyle = halo
      context.fillRect(centerX - haloR, centerY - haloR, haloR * 2, haloR * 2)

      // Project the exact Start Page closed 3D Membrane sphere geometry
      for (let i = 0; i < mesh.points.length; i++) {
        const pt = mesh.points[i]
        const { sinLatitude, cosLatitude } = pt
        const longitude = pt.u * Math.PI
        const twist = 0.38 * sinLatitude
        const torsion = twist + time * 0.18 + (1 - fullness) * sinLatitude * 1.1
        const bulge = 1.0
          + 0.13 * Math.cos(3 * (longitude + twist) - time * 0.34) * cosLatitude
          + 0.08 * (1 - 2 * sinLatitude * sinLatitude)
          + 0.045 * breath
        const radial = 0.52 + 0.48 * fullness
        const radius = 0.86 * bulge * radial * cosLatitude
        const px = radius * Math.cos(longitude + torsion)
        const py = 1.12 * bulge * radial * sinLatitude * (0.80 + 0.20 * fullness)
        const pz = radius * Math.sin(longitude + torsion)

        const viewX = px * cy + pz * sy
        const depth = pz * cy - px * sy
        const viewY = py * cp - depth * sp
        const viewZ = depth * cp + py * sp
        const lens = scale / (1 - viewZ * 0.16)
        const k = i * 4
        projected[k] = centerX + viewX * lens
        projected[k + 1] = centerY + viewY * lens
        projected[k + 2] = Math.min(0.999, Math.max(0.05, 0.24 + 0.38 * viewZ + 0.22 * lockPulse))
        projected[k + 3] = pt.v + 0.62 * pt.u + 0.25 * viewZ
      }

      // Bucket and draw triangulated wireframe edges progressively by weaveArrival
      for (const bucket of buckets) bucket.length = 0
      for (let j = 0; j < mesh.edges.length; j += 2) {
        const idxA = mesh.edges[j]
        const idxB = mesh.edges[j + 1]
        const edgeOrder = (mesh.points[idxA].weaveArrival + mesh.points[idxB].weaveArrival) * 0.5
        if (edgeOrder > buildProgress) continue
        const a = idxA * 4
        const b = idxB * 4
        let light = (projected[a + 2] + projected[b + 2]) * 0.5
        const frontier = Math.max(0, 1 - (buildProgress - edgeOrder) / 0.11)
        if (frontier > 0) light = Math.min(0.999, light + frontier * 0.52)
        const tint = projected[a + 3]
        const ink = light > 0.78 ? 3 : tint < -0.31 ? 2 : tint > 0.2 ? 1 : 0
        buckets[ink * bands + Math.floor(light * bands)].push(a, b)
      }

      for (let i = 0; i < buckets.length; i++) {
        const lines = buckets[i]
        if (!lines.length) continue
        context.lineWidth = (compact ? 0.50 : 0.58) + (i % bands) * 0.06
        context.strokeStyle = colors[i]
        context.beginPath()
        for (let j = 0; j < lines.length; j += 2) {
          const a = lines[j], b = lines[j + 1]
          context.moveTo(projected[a], projected[a + 1])
          context.lineTo(projected[b], projected[b + 1])
        }
        context.stroke()
      }

      // Junction node stars along woven vertices
      context.fillStyle = '#c8ecf8'
      for (const idx of mesh.junctions) {
        if (mesh.points[idx].weaveArrival > buildProgress) continue
        const k = idx * 4
        const light = projected[k + 2]
        context.globalAlpha = 0.22 + 0.72 * light
        context.beginPath()
        context.arc(projected[k], projected[k + 1], 0.65 + light * 0.7, 0, turn)
        context.fill()
      }

      // Three luminous anchor sparks tracing the membrane's weaving frontier
      if (buildProgress < 0.995) {
        const sparkColors = ['148,228,246', '214,192,250', '244,218,170']
        for (let t = 0; t < 3; t++) {
          const thread = mesh.threads[t]
          if (!thread || thread.length < 2) continue
          const pos = Math.min(thread.length - 1, buildProgress * (thread.length - 1))
          const i0 = Math.floor(pos)
          const i1 = Math.min(thread.length - 1, i0 + 1)
          const frac = pos - i0
          const s0 = thread[i0]
          const s1 = thread[i1]
          const x0 = projected[s0.first] + s0.mix * (projected[s0.next] - projected[s0.first])
          const y0 = projected[s0.first + 1] + s0.mix * (projected[s0.next + 1] - projected[s0.first + 1])
          const x1 = projected[s1.first] + s1.mix * (projected[s1.next] - projected[s1.first])
          const y1 = projected[s1.first + 1] + s1.mix * (projected[s1.next + 1] - projected[s1.first + 1])
          const sx = x0 + (x1 - x0) * frac
          const sy = y0 + (y1 - y0) * frac
          const r = compact ? 10 : 14
          const glow = context.createRadialGradient(sx, sy, 0, sx, sy, r)
          glow.addColorStop(0, '#ffffff')
          glow.addColorStop(0.18, `rgb(${sparkColors[t]})`)
          glow.addColorStop(0.45, `rgba(${sparkColors[t]}, 0.32)`)
          glow.addColorStop(1, `rgba(${sparkColors[t]}, 0)`)
          context.globalAlpha = 0.92
          context.fillStyle = glow
          context.fillRect(sx - r, sy - r, r * 2, r * 2)
        }
      }

      context.globalAlpha = 1
      if (p < 1) frame = requestAnimationFrame(paint)
    }

    measure()
    paint(start)
    const observer = new ResizeObserver(measure)
    observer.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [duration])

  return <canvas className="signal-aperture" ref={canvasRef} aria-hidden="true" />
}
