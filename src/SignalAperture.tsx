import { useEffect, useRef } from 'react'

const turn = Math.PI * 2
const samples = 144
const strands = 52
const angles = Array.from({ length: samples + 1 }, (_, i) => i / samples * turn)
const smooth = (n: number) => {
  const t = Math.max(0, Math.min(1, n))
  return t * t * (3 - 2 * t)
}

// A pleated ribbon winds around the aperture. Each contour follows the same
// folds at a different distance from the edge, like threads in a single cloth.
export function SignalAperture({ duration }: { duration: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const start = performance.now()
    let frame = 0
    let width = 0
    let height = 0
    let scale = 1
    let pixelRatio = 1
    let silk: CanvasGradient
    const x = new Float32Array(samples + 1)
    const y = new Float32Array(samples + 1)
    const acrossX = new Float32Array(samples + 1)
    const acrossY = new Float32Array(samples + 1)
    const curl = new Float32Array(samples + 1)

    function measure() {
      const rect = canvas!.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      if (width === rect.width && height === rect.height && pixelRatio === ratio) return
      width = rect.width
      height = rect.height
      pixelRatio = ratio
      canvas!.width = Math.max(1, Math.round(width * pixelRatio))
      canvas!.height = Math.max(1, Math.round(height * pixelRatio))
      scale = Math.min(width / 445, height / 335)
      silk = ctx!.createLinearGradient(-160, 65, 150, -60)
      silk.addColorStop(0, '#86a5f2')
      silk.addColorStop(0.22, '#acf5f5')
      silk.addColorStop(0.44, '#598db1')
      silk.addColorStop(0.58, '#958ccf')
      silk.addColorStop(0.8, '#eacde6')
      silk.addColorStop(1, '#9f95e0')
    }

    function paint(now: number) {
      const context = ctx!
      const p = Math.min(1, (now - start) / duration)
      const gathered = smooth(p / 0.61)
      const release = smooth((p - 0.82) / 0.18)
      const drift = p * 0.56 + gathered * 0.32
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.clearRect(0, 0, width, height)
      context.translate(width / 2, height / 2)
      context.scale(scale, scale)
      context.rotate(-0.24)

      for (let i = 0; i <= samples; i++) {
        const a = angles[i]
        const folding = 2 * a - drift
        const radius = 118 + 15 * Math.sin(3 * a + drift) + 8 * Math.cos(folding)
        const twist = 1.25 * Math.sin(folding) + 0.58 * Math.cos(3 * a + drift)
        const spread = 40 + 26 * (1 - gathered) + 14 * release
        const cosine = Math.cos(a)
        const sine = Math.sin(a)
        x[i] = radius * cosine
        y[i] = radius * sine * 0.74 + 19 * Math.sin(folding + 0.7)
        acrossX[i] = spread * Math.cos(twist) * cosine
        acrossY[i] = spread * (Math.cos(twist) * sine * 0.74 + Math.sin(twist) * 0.88)
        curl[i] = 9 * Math.sin(a * 3 - drift)
      }

      context.strokeStyle = silk
      for (let s = 0; s < strands; s++) {
        const v = s / (strands - 1) * 2 - 1
        const bow = 1 - v * v
        const edge = s === 0 || s === strands - 1
        const length = Math.round(samples * (0.44 + 0.56 * smooth((p + 0.12 - 0.08 * v) / 0.52)))
        const offset = Math.round((v + 1) * 11)
        context.beginPath()
        for (let j = 0; j <= length; j++) {
          const i = (j + offset) % samples
          const px = x[i] + v * acrossX[i]
          const py = y[i] + v * acrossY[i] + bow * curl[i]
          if (j === 0) context.moveTo(px, py)
          else context.lineTo(px, py)
        }
        context.globalAlpha = edge ? 0.86 : 0.27 + 0.23 * v * v + 0.09 * Math.cos(s * 0.57)
        context.lineWidth = edge ? 1.25 : 0.64
        context.stroke()
      }

      // While the ribbon is still open, loose grains trace its unfinished edge.
      const loose = 1 - smooth(p / 0.67)
      if (loose > 0) {
        context.fillStyle = '#d7e3fd'
        for (let grain = 0; grain < 62; grain++) {
          const i = (grain * 47) % samples
          const offset = Math.sin(grain * 19.3)
          const spread = 1 + loose * (0.18 + 0.38 * Math.abs(offset))
          context.globalAlpha = loose * (0.28 + 0.38 * Math.abs(offset))
          context.beginPath()
          context.arc((x[i] + acrossX[i] * offset) * spread,
            (y[i] + acrossY[i] * offset) * spread, 0.55 + 0.45 * Math.abs(offset), 0, turn)
          context.fill()
        }
      }

      // Three lights follow the woven surface and settle into anchor points.
      context.globalAlpha = 1
      for (let n = 0; n < 3; n++) {
        const a = (n / 3 + 0.1 + gathered * 0.16 + p * 0.055) * samples
        const i = Math.floor(a) % samples
        const f = a - Math.floor(a)
        const j = (i + 1) % samples
        const edge = n === 1 ? -1 : 1
        const px = (1 - f) * (x[i] + edge * acrossX[i]) + f * (x[j] + edge * acrossX[j])
        const py = (1 - f) * (y[i] + edge * acrossY[i]) + f * (y[j] + edge * acrossY[j])
        const glow = context.createRadialGradient(px, py, 0, px, py, 12)
        glow.addColorStop(0, '#eaf9ff')
        glow.addColorStop(0.14, n === 1 ? '#ffe1d8' : '#b9f9ff')
        glow.addColorStop(0.35, '#96c9ef55')
        glow.addColorStop(1, '#96c9ef00')
        context.fillStyle = glow
        context.fillRect(px - 12, py - 12, 24, 24)
      }

      // A fine beam marks the instant the three anchors come into alignment.
      const align = smooth((p - 0.42) / 0.25) * (1 - release)
      context.rotate(0.24)
      context.globalAlpha = 0.32 + 0.68 * align
      const beam = context.createLinearGradient(-80, 0, 80, 0)
      beam.addColorStop(0, 'transparent')
      beam.addColorStop(0.5, '#e1f9ff')
      beam.addColorStop(1, 'transparent')
      context.fillStyle = beam
      context.fillRect(-80, -0.35, 160, 0.7)
      const core = context.createRadialGradient(0, 0, 0, 0, 0, 22)
      core.addColorStop(0, '#ffffff')
      core.addColorStop(0.08, '#d8ffff')
      core.addColorStop(0.24, '#a6eaff62')
      core.addColorStop(1, '#8dbcf200')
      context.fillStyle = core
      context.fillRect(-22, -22, 44, 44)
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
