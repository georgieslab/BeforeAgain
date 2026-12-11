// Deterministic, aesthetically restrained visual signature derived from the player's chosen word.
// Influences membrane oscillation, subtle geometric deformation, accent light distribution,
// and the final constellation afterimage.
// Does NOT categorize, diagnose, or interpret personality.

import { fnvHash, type Motif } from '../shared/story.ts'

export const MOTIF_PATHS: Record<Motif, string> = {
  thread: 'M9 45C38 45 0 19 26 18S23 39 16 25 34 5 38 6',
  shell: 'M24 43C14 36 4 25 6 17Q8 8 15 11Q20 2 24 9Q30 1 34 11Q43 8 43 18Q44 27 24 43ZM24 39 14 15m10 24 1-27m0 26 10-23',
  ember: 'M25 44Q3 39 15 21Q22 27 25 4Q48 26 33 40ZM25 38Q20 33 27 24Q34 34 25 38Z',
  leaf: 'M10 39Q3 10 42 6Q40 37 10 39ZM8 43 34 15m-15 16 1-10m5 5 8-2'
}

export type WordEcho = {
  raw: string
  hue: number               // -18 to +18 degrees
  oscillationRate: number   // ~0.90 to 1.10
  eccentricity: number      // ~ -0.04 to +0.04
  dispersion: number        // ~0.88 to 1.12
  harmonicRatio: number     // ~0.93 to 1.07
  geometrySeed: number[]    // 8 normalized factors in [0.35, 0.65]
}

export function deriveEcho(word: string): WordEcho {
  const raw = word.trim()
  const norm = raw.normalize('NFC').toLowerCase()
  if (!norm) {
    return {
      raw: '',
      hue: 0,
      oscillationRate: 1.0,
      eccentricity: 0,
      dispersion: 1.0,
      harmonicRatio: 1.0,
      geometrySeed: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
    }
  }

  const h1 = fnvHash(norm, 0x811c9dc5)
  const h2 = fnvHash(norm, 0x9e3779b9)
  const h3 = fnvHash(norm, 0x045d9f3b)
  const h4 = fnvHash(norm, 0x27d4eb2d)
  const h5 = fnvHash(norm, 0x165667b1)

  // Subtle hue adjustment matching existing wordTint range (-18 to +18 deg)
  const hue = (h1 % 37) - 18
  // Restrained oscillation multiplier (0.90 to 1.10)
  const oscillationRate = 1.0 + ((h2 % 25) - 12) * 0.008
  // Subtle geometric eccentricity / curvature skew (-0.04 to +0.04)
  const eccentricity = ((h3 % 17) - 8) * 0.005
  // Accent light grazing distribution (0.88 to 1.12)
  const dispersion = 1.0 + ((h4 % 21) - 10) * 0.012
  // Harmonic balance for wave interference (0.93 to 1.07)
  const harmonicRatio = 1.0 + ((h5 % 15) - 7) * 0.01

  const geometrySeed: number[] = []
  for (let i = 0; i < 8; i++) {
    const hs = fnvHash(norm + '#' + i, 0xa5a5a5a5)
    geometrySeed.push(0.35 + (hs % 1000) * 0.0003)
  }

  return {
    raw,
    hue,
    oscillationRate,
    eccentricity,
    dispersion,
    harmonicRatio,
    geometrySeed
  }
}

export function deriveSeedSignature(seed: string): string {
  const normalized = seed.trim().normalize('NFC')
  const first = fnvHash(normalized).toString(16).padStart(8, '0')
  const second = fnvHash(normalized, 0x9e3779b9).toString(16).padStart(8, '0')
  return (first + second.slice(0, 4)).toLowerCase()
}

export function deriveSeedTint(signature: string): number {
  return (fnvHash(signature) % 37) - 18
}

export function deriveMotifTint(motif: Motif | null): number {
  return motif === 'thread' ? 8
    : motif === 'shell' ? -12
      : motif === 'ember' ? 18
        : motif === 'leaf' ? 4
          : 0
}

export function wordHashShort(word: string): string {
  const normalized = word.normalize('NFC').trim().toLowerCase()
  if (!normalized) return ''
  return (fnvHash(normalized) >>> 0).toString(16).padStart(8, '0').slice(0, 8)
}
