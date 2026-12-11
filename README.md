<div align="center">

<img src="public/membrane-mark.svg" alt="BEFORE AGAIN" width="68" height="62" />

# BEFORE AGAIN

**A bilingual (EN / DE) interactive sci-fi literary experience and 3D Canvas micro-game about memory, temporal inversion, and what survives across lives.**

[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0b0f19)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite 7](https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![Express 5](https://img.shields.io/badge/Express-5-1c2434?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![Claude API](https://img.shields.io/badge/Claude-Oracle_%26_Vesper-d8c38a?style=flat-square)](https://www.anthropic.com)
[![Node 24+](https://img.shields.io/badge/Node-24%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Languages](https://img.shields.io/badge/EN_%2F_DE-Bilingual-9de8f5?style=flat-square)](#)

<br />

[Experience](#-the-6-scene-passage) · [3D Micro-Games](#-three-3d-canvas-puzzles) · [Vesper Companion](#-vesper--claude-oracle) · [Quick Start](#-quick-start) · [Architecture](#-project-layout)

<br />

<img src="docs/preview-main.png" alt="BEFORE AGAIN Start Page with live 3D wireframe membrane and orbiting pastel mood spheres" width="900" />

</div>

---

## Highlights

- **Live 3D Wireframe Membrane** — Custom Canvas 2D software-projected 3D surface (`54×48` mesh) reacting to keystrokes, music notes, Claude physics, mood spheres, and morphing continuously through **4 sculptural forms** in Rebirth.
- **4 Orbiting Pastel Mood Spheres** — *Thread* (champagne), *Shell* (lavender), *Ember* (blush-coral), and *Leaf* (mint) revolve around the Membrane on a 3D elliptical orbit, unifying the entire page theme, border lights, buttons, and run physics.
- **3 Playable 3D Canvas Micro-Games** — *3D Seam Canyon*, *3D Singularity Vortex*, and *3D Harmonic Echo Chamber*, each with collectible diamond gates/shards/overtones, spark bursts, and full pointer + keyboard controls.
- **Vesper, Keeper of the Seam** — Multi-turn in-character companion chat drawer powered by Claude (`POST /api/oracle` `stage: 'companion'`), strictly masked in character with full offline fallback.
- **What Remains — Constellation Forge** — Interactive 7-station trajectory map where you drag directly from star to star to weave bespoke pairwise insights and awaken the constellation.
- **Web Audio Synesthesia** — Procedural modal chord pads and glass-piano chimes whose emitted notes ripple across the 3D Membrane and gently calm vortex drift.

> [!TIP]
> **Works 100% offline without an API key.** Leave `ANTHROPIC_API_KEY` empty to play with full bilingual (EN / DE) deterministic literary fallbacks. Add a key in `.env` to unlock live Claude narratives, 13-stage Oracle reactions, and multi-turn Vesper conversations.

---

## The 6-Scene Passage

| Scene | Title | What Happens |
| :---: | --- | --- |
| **00** | **Start Page & Mood Spheres** | Closed 3D Membrane orbited by 4 translucent pastel Mood Spheres that steer the sphere and tint the full theme. Clicking **Play** unlocks Web Audio and unfurls the Membrane (`2.55s`). |
| **01** | **Birth · Days Lived · Seam** | Authored threshold prelude → birthdate entry with live horizon ripples → S-curve days-lived counter + run mutation whisper + optional *Hold the line* toggle → **Puzzle 1: 3D Seam Canyon**. |
| **02** | **Passing** | The Oracle reacts to your crossing and offers 3 fictional details (objects/gestures) to carry into the dark. |
| **03** | **Rewind** | **Puzzle 2: 3D Singularity Vortex** — hold a gyroscopic core inside a shrinking 3D halo over an `8.1s` countdown to zero (or choose passive *Watch the rewind*). |
| **04** | **Question** | Intentional silence. Leave one single word in answer to a bespoke riddle; every character sends golden-angle ripples across the Membrane. |
| **05** | **Echo** | **Puzzle 3: 3D Harmonic Echo Chamber** — deterministic `gradeWord()` sets your resonance window while Claude streams your ending fragment in the background. |
| **06** | **Rebirth & What Remains** | The Membrane morphs across **4 sculptural 3D forms** (*Torus Knot → Lotus Bloom → Double Helix → Star Nebula*). Touch the centered crystal fragment to reveal your reading, persist your seed (*Wake here*), or enter the *What Remains* Constellation Forge. |

---

## Three 3D Canvas Puzzles

| Puzzle | File | Mechanic & Collectibles | Controls |
| --- | --- | --- | --- |
| **1. 3D Seam Canyon** | [`src/SeamPuzzle.tsx`](src/SeamPuzzle.tsx) | Part wireframe canyon walls while guiding a volumetric sphere through **3 floating diamond resonance gates** for strain relief and a clean-crossing bonus. | Pointer drag or `↑` `↓` `←` `→` |
| **2. 3D Singularity Vortex** | [`src/CollapseOfTime.tsx`](src/CollapseOfTime.tsx) | Steady a gyroscopic core inside a shrinking 3D containment ring over a receding time-vortex funnel; catch **3 Temporal Memory Shards** (`+18%` stability + drift calm). | Pointer drag or Arrow keys + `Space` |
| **3. 3D Harmonic Echo Chamber** | [`src/HarmonicLockPuzzle.tsx`](src/HarmonicLockPuzzle.tsx) | Align dual 3D oscilloscope ribbons on a rippling standing-wave floor mesh to lock the crystalline beacon; sweep **3 orbiting Harmonic Overtones** for faster lock & static bleed. | Pointer drag or Arrow keys + `Space` |

Failing a puzzle fractures one of your **3 Resonance Anchors**. At `0 / 3`, a one-time **Last Anchor Bargain** lets a sincere plea restore 1 anchor before **Void Dissolution** resets the passage.

---

## Vesper & Claude Oracle

All Anthropic API calls stay strictly server-side (`server/index.mjs`) with per-IP rate limiting, request coalescing, schema validation, physics clamping, and German English-leak guards.

<details>
<summary><strong>View all 13 <code>/api/oracle</code> stages + <code>/api/narrative</code> spec</strong></summary>

- **`POST /api/narrative`** ([`server/narrative.mjs`](server/narrative.mjs)) — Generates the final structured `Reading` (`narrative`, `motif`, `animation`, `seed`) with 15-minute SHA-256 caching and retry on `429`/`5xx`.
- **`POST /api/oracle`** ([`server/oracle.mjs`](server/oracle.mjs)):
  1. `prelude` — 2–3 spare observational threshold lines before Scene 01
  2. `birth` — brief reaction to `daysLived` + initial `SemanticPhysics`
  3. `mutate` — `<60`-char whisper describing the client-selected physical run mutation
  4. `crossing` — post-seam prompt + 3 fictional choices + physics
  5. `collapse` — 3 sensory flashes tied to your carried detail + `driftScale`
  6. `question` — acknowledgment + riddle tied to your stance & stability
  7. `evaluate` — literary verdict whisper (mechanical tolerance stays deterministic in `gradeWord`)
  8. `slip` — terse whisper when an anchor fractures
  9. `bargain` — final-chance question at `0 / 3` anchors
  10. `bargain_judge` — evaluates free-text plea (`spared: boolean`, `reply`)
  11. `synthesize` — weaves any two *What Remains* stars into one connective insight (1h pair cache)
  12. `remains` — dossier title, epilogue, and per-station insights
  13. `companion` — live alternating multi-turn chat for **Vesper, Keeper of the Seam** (`VesperChat.tsx`)

</details>

---

## Quick Start

Requires **Node.js 24+** and npm.

```bash
git clone https://github.com/georgieslab/BeforeAgain.git
cd BeforeAgain
npm ci
npm run dev
```

Open **`http://127.0.0.1:5173`**.

### Optional: Enable Live Claude AI

Copy `.env.example` to `.env` and restart `npm run dev`:

```env
ANTHROPIC_API_KEY=your-key-here
CLAUDE_MODEL=claude-haiku-4-5
PORT=5173
```

### Production Build & Tests

```bash
npm run build          # TypeScript check + Vite bundle to dist/
npm start              # Serve production build via Express 5
npm test               # 25 unit tests (tests/engine.test.mjs)
npm run test:journey   # End-to-end Playwright journeys (EN/DE)
```

---

## Accessibility & Privacy

> [!NOTE]
> **Privacy by Design:** Only 8 compact client-side keys are saved in `localStorage` (`language`, `fragments`, `seed`, `motifs`, `weaves`, `epigramSeen`, short hashed `words`, `attunement`). Birthdates, raw words, chat messages, bargain pleas, and generated readings are never persisted on disk or logged on the server.

- Full keyboard playability across all 3D puzzles, forms, Vesper chat, and the Constellation Forge.
- Native `prefers-reduced-motion: reduce` support (static Membrane poses, static corner Mood Spheres, instant counters, shortened rewind) and `forced-colors: active` contrast safety.

---

## Project Layout

<details>
<summary><strong>Expand repository structure</strong></summary>

```text
BeforeAgain/
├── index.html                  # App shell entry
├── docs/preview-main.png       # README hero preview
├── server/
│   ├── index.mjs               # Express 5 server, rate limiters, /api/narrative, /api/oracle, Vite/static serving
│   ├── narrative.mjs           # Claude Messages API client for final fragments + 15m cache
│   └── oracle.mjs              # 13-stage Oracle & multi-turn Vesper engine, JSON schemas, physics clamping
├── shared/
│   └── story.ts                # Shared TS types, fnvHash, gradeWord, mutation presets, validators, bilingual demos
├── src/
│   ├── App.tsx                 # Top-level 6-scene state machine, anchors, overlays, Vesper & Oracle orchestration
│   ├── StartPage.tsx           # Scene 00 hero premise, active mood hint & Play trigger
│   ├── DateEntry.tsx           # Scene 01a birthdate entry, date picker & live horizon preview
│   ├── SeamPuzzle.tsx          # Puzzle 1: 3D Seam Canyon Canvas game
│   ├── CollapseOfTime.tsx      # Puzzle 2: 3D Singularity Vortex Canvas game + 8.1s countdown
│   ├── HarmonicLockPuzzle.tsx  # Puzzle 3: 3D Harmonic Echo Chamber Canvas game
│   ├── Membrane.tsx            # React canvas mount, 4 orbiting pastel Mood Spheres & Rebirth fragment
│   ├── membraneSurface.ts      # 3D wireframe surface math, ripples, mood steering, 4-form Rebirth morphing
│   ├── VesperChat.tsx          # Masked in-character companion drawer (Vesper, Keeper of the Seam)
│   ├── Ambience.tsx            # Audio lifecycle manager & countdown audio sync
│   ├── soundscape.ts           # Web Audio procedural chord pads, glass-piano chimes, echo tail
│   ├── ConstellationView.tsx   # What Remains dossier & star-to-star drag-to-weave forge
│   ├── constellation.ts        # Polar coordinates, radial signature waveform & trajectory builder
│   ├── echo.ts                 # Deterministic WordEcho, motif/seed tint, SVG paths & recall hashing
│   ├── ClosingPage.tsx         # Closing credits screen
│   ├── Anchors.tsx             # 3-diamond resonance HUD
│   ├── ActionButton.tsx        # Wireframe CTA buttons
│   ├── Icons.tsx               # Hairline SVG iconography
│   ├── Loader.tsx              # 7.4s signal aperture & compact loaders
│   ├── SignalAperture.tsx      # Animated SVG boot aperture
│   ├── copy.ts                 # Complete EN / DE UI copy dictionary
│   ├── style.css               # Core layout grid, palette, typography & responsive rules
│   ├── passage.css             # Unified aura themes, border lights, 3D puzzles, Mood Spheres & Vesper styles
│   └── closing.css             # Closing credits styles
├── tests/                      # 25 engine unit tests + Playwright browser verification suites
├── .env.example                # Optional API/port template
├── package.json                # Node >= 24, Express 5, React 19, TypeScript 5.9, Vite 7, Playwright
└── vite.config.ts              # Vite configuration (with Windows awaitWriteFinish watcher stability)
```

</details>
