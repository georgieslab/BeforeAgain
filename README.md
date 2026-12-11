# BEFORE AGAIN

**BEFORE AGAIN** is a bilingual (**English / German**) interactive sci-fi literary experience and 3D Canvas micro-game about memory, temporal inversion, and what survives when a life disappears. Inside a responsive, viewport-locked stage beside a live 3D wireframe membrane, the player chooses an orbiting mood sphere, enters a birthdate to measure days lived, steers through a 3D seam canyon, chooses one fictional detail to carry into the rewind, stabilizes a 3D singularity vortex down to zero, leaves a single word in the dark, tunes its 3D harmonic echo chamber, uncovers a morphing sculptural rebirth reading, forges star-to-star weaves in *What Remains*, and can converse at any time with **Vesper**, Keeper of the Seam.

---

## Table of Contents

1. [Experience & Complete 6-Scene Loop](#experience--complete-6-scene-loop)
2. [Gameplay Mechanics, Gamification & Failure System](#gameplay-mechanics-gamification--failure-system)
3. [Visual, 3D Canvas & Audio Architecture](#visual-3d-canvas--audio-architecture)
4. [Claude AI Integration, Vesper Companion & Fallbacks](#claude-ai-integration-vesper-companion--fallbacks)
5. [Play Locally & Configure Claude](#play-locally--configure-claude)
6. [Testing & Verification](#testing--verification)
7. [Accessibility, Privacy & Persistence](#accessibility-privacy--persistence)
8. [Project Layout](#project-layout)

---

## Experience & Complete 6-Scene Loop

Every playthrough follows an atmospheric, non-scrolling viewport-locked passage rendered inside `.stage`:

| Beat | Scene / Overlay | Core Action & System Behavior |
| --- | --- | --- |
| **Boot** | Opening Signal (`Loader`, `SignalAperture`) | 7.4s animated geometric aperture locks the signal (`BOOT_DURATION_MS = 7400`, skipped immediately when `prefers-reduced-motion: reduce` is active). |
| **00** | **Start Page & Mood Spheres** (`StartPage`, `Membrane`) | Displays a closed 3D Membrane sphere orbited by **4 matte 3D Mood Spheres** (*Thread*, *Shell*, *Ember*, *Leaf*) revolving on a `28s` elliptical orbit. Clicking any sphere physically glides, tilts, pulses, and re-tints the 3D Membrane and stage aura while tuning the passage's physics. Clicking **Play** unlocks Web Audio and triggers a `2.55s` Membrane unfurling (`AWAKENING_DURATION_MS`) into Scene 01. |
| **Prelude** | **Authored Prelude** (`App`) | A brief atmospheric 2–3 line threshold overlay (`prelude` stage) reacting to carried seed, motif, and best attunement before entering Scene 01a. |
| **01a** | **Birth — Date Entry** (`DateEntry`) | Enter Day / Month / Year (or use the native date picker). Keystrokes send directional waves (`insert` / `delete`) into the Membrane, update `.date-horizon`, and draw a soft preview meridian arc once a valid date resolves (`previewDays`). |
| **01b** | **Birth — Days Lived & Run Mutation** (`DayCount`) | Pressing **Measure the days** calculates calendar days lived in the browser's timezone. An S-curve counter sweeps `0 → days` over `2.55s` in sync with a Membrane chrono-arc and year-scale telemetry. The `birth` Oracle reflects on the span, a deterministic per-run **mutation** (`mutate` stage) subtly shifts run physics with a single `.mutation-whisper`, and an optional **Hold the line** toggle lets players opt into tighter crystalline tension. |
| **01c** | **Puzzle 1: 3D Seam Canyon** (`SeamPuzzle`) | HiDPI 3D perspective Canvas canyon with parting wireframe walls, volumetric spinning sphere, comet trail, wall-strain arcs, and a rotating 3D portal. Steer smoothly through **3 floating 3D diamond resonance gates** (spark bursts + strain relief) via pointer drag or keyboard (`Up`/`Down`/`Left`/`Right`). Crossing with low strain earns a **clean crossing** (`seamClean`), widening Scene 03's safe horizon. |
| **02** | **Passing — Oracle Choice** (`App`) | The Membrane dims (`retreat-light`). The `crossing` Oracle reacts to your crossing (`anchorsRemaining`, `slips`, `daysLived`) and offers 3 concise fictional details (plus an extra choice on louder signals) to carry into the rewind. Choosing one locks in `oracleStance` and prepares `collapse`. |
| **03** | **Rewind — Puzzle 2: 3D Singularity Vortex** (`CollapseOfTime`) | Choose **Start the rewind** (active 3D skill run) or **Watch the rewind** (passive narrative run). Over an `8.1s` countdown (`rewindTiming`) cycling 3 carried flashes (`memories`), keep a volumetric gyroscopic core inside a shrinking 3D containment halo over a receding time-vortex funnel. Catch **3 collectible 3D Temporal Memory Shards** for stability boosts (`+18%`) and brief drift calm; live `musicNote` beats also dampen drift. Reaching zero collapses the Membrane to a point of light (`darkness`). |
| **04** | **Question — One Word** (`App`) | Ambient sound pauses into intentional silence. Prompted by a live `question` Oracle riddle referencing your carried detail, enter one single word (Unicode letters + internal hyphens/apostrophes, ≤ 48 chars). Each keystroke injects golden-angle harmonic ripples (`letterWave`) and CSS `--word-tint`. Previously used words trigger a golden **word recall** aura (`recallMatch`). |
| **05** | **Echo — Puzzle 3: 3D Harmonic Echo Chamber** (`HarmonicLockPuzzle`) | While `POST /api/narrative` generates your ending fragment, `gradeWord()` deterministically sets your tuning window (`deep` / `partial` / `dissonant`) and `evaluate` supplies an italic `verdictWhisper`. Inside a HiDPI 3D acoustic chamber with a rippling standing-wave floor mesh and dual phase-locking oscilloscope ribbons, steer the player orb onto the floating 3D crystalline beacon — optionally sweeping through **3 orbiting 3D Harmonic Overtones** for static bleed (`-25%`), `+22%` lock charge, and faster lock speed. |
| **06** | **Rebirth — Morphing Sculpture & Fragment** (`Membrane`, `Fragment`) | The 3D Membrane continuously morphs through **4 sculptural forms** (*Celestial Torus Knot* → *Lotus/Nautilus Bloom* → *Hyperbolic Double Helix* → *Faceted Star Nebula*). A single centered glowing crystal fragment reveals the literary reading (`narrative`), **In the next life** (`seed`), **Attunement Sigil**, and actions for **Closing credits**, **Wake here** (persists seed hue carryover), **What remains**, or **Begin again**. |
| **Epilogue** | **What Remains — Constellation Forge** (`ConstellationView`) | Responsive non-overlapping dossier mapping 7 trajectory stations (*Origin*, *The Crossing*, *The Singularity*, *The Echo*, *The Silence*, *The Memory*, *The Horizon*) around a radial `signaturePath` waveform. Players can **drag directly from star to star** (or click two stations) to forge **Weave traces** (`synthesize` stage), charging the constellation (`0/3 → 3/3`) to awaken it, with clickable archive chips and an AI portrait epilogue (`remains` stage). |
| **Companion** | **Vesper — Keeper of the Seam** (`VesperChat`) | Accessible anytime from the topbar **Vesper** button. A nocturnal glass drawer backed by `POST /api/oracle` (`stage: 'companion'`) where Vesper converses in character about your current scene, days lived, carried detail, word, and anchors — strictly masking Claude/AI/demo terminology and falling back cleanly offline. |
| **Failure** | **Last Anchor Bargain & Void Dissolution** | Reaching `0 / 3` anchors pauses puzzles and opens the one-time **Last Anchor Bargain** (`bargain` + `bargain_judge`), letting the player write a free-text plea (≤ 240 chars) to restore 1 anchor. Failing the plea or slipping again at `0` enters **Void Dissolution**, resetting back to Scene 01. |
| **Credits** | **Closing Page** (`ClosingPage`) | Folded golden-ember trace animation (`drawClosingTrace`) with project credits and return/restart controls. |

---

## Gameplay Mechanics, Gamification & Failure System

### Resonance Anchors (`Anchors.tsx`)
- Players start every passage with **3 Resonance Anchors** in the top bar.
- Failing any of the 3 skill puzzles (**3D Seam Canyon**, **3D Singularity Vortex**, **3D Harmonic Echo Chamber**) costs **1 anchor**, increments `slips`, triggers an audio fracture cue, pulses the Membrane (`fireClaudePulse('slip')`), and shows a terse `slip` whisper.
- At `0 / 3` anchors, an unused one-per-run **Last Anchor Bargain** pauses the run and lets a sincere plea restore **1 anchor** (`crystalline` physics); otherwise **Void Dissolution** resets the passage.

### Deterministic Mechanical Depth
- **Mood Spheres & Physics:** Selecting *Thread*, *Shell*, *Ember*, or *Leaf* tints the Membrane, steers its 3D pose, and applies bounded `motifDelta` physics shifts.
- **Run Mutations (`pickMutation`, `applyMutation`):** Each passage deterministically applies one of 5 subtle physical mutations (`tension`, `driftScale`, `resonanceWindow`, `toneInterval`) at Scene 01b while the AI authors only the whisper text.
- **Word Grading (`gradeWord`):** Deterministic FNV-32 hash + `deriveEcho` grading maps every word to `deep` (`0.31` window), `partial` (`0.24`), or `dissonant` (`0.16`); Claude supplies the literary verdict whisper without overriding puzzle mechanics.
- **Cross-Run Continuity:** Attunement score, carried seed hue (**Wake here**), unlocked motifs, forged constellation weaves, epigram state, and hashed recalled words persist locally across passages.

### Controls
- **Mouse / Touch:** Click orbiting Mood Spheres; drag in all three 3D Canvas puzzles; drag star-to-star in *What Remains*; tap choices, fragment, and Vesper drawer.
- **Keyboard:** `Up`/`Down`/`Left`/`Right` in `SeamPuzzle`; Arrow keys + `Space` assist in `CollapseOfTime`; Arrow keys + `Space` lock hold in `HarmonicLockPuzzle`; `Tab`/`Enter`/`Space`/`Escape` across all forms, overlays, Vesper chat, and constellation stations.

---

## Visual, 3D Canvas & Audio Architecture

- **3D Wireframe Membrane (`src/membraneSurface.ts` & `src/Membrane.tsx`):**
  - Custom Canvas 2D software projection (`54×48` desktop mesh, `32×30` compact mesh) driven by interpolated scene parameters, pointer parallax, mood-sphere steering & kick impulses, golden-angle keystroke ripples (`letterWave`), birth chrono-arcs (`drawBirthHorizon`), seam splitting, singularity collapse (`rewindTiming`), and **4-form continuous sculptural morphing** in Rebirth.
  - **Direct Physics Injection (`SemanticPhysics`):** `mode` (`calm`, `tidal`, `tremor`, `crystalline`), `tension`, `driftScale`, `resonanceWindow`, and `toneInterval` sculpt mesh waves, lighting, and stage mood.
- **Three Unified HiDPI 3D Canvas Puzzles (`SeamPuzzle.tsx`, `CollapseOfTime.tsx`, `HarmonicLockPuzzle.tsx`):**
  - Shared perspective projection style, DPR scaling (up to `2×`), volumetric shaded 3D spheres, comet trails, 3D spark bursts, shockwave rings, and matching top-right **3-diamond collectible pip HUDs**.
- **Audio-Visual Synesthesia (`src/soundscape.ts` & `src/Ambience.tsx`):**
  - Web Audio procedural chord pads (`Am9` → `G6/9` → `Fmaj9` → Silence in `question` → `Am7` → `Cmaj9`), velvet glass-piano modal chimes, and lowpass tape echo.
  - Each emitted `MusicNote` triggers concentric ripples on the Membrane, shifts the wireframe into a **Warm Nocturnal Velvet** palette, modulates `--music-energy`, and briefly dampens Rewind vortex drift.

---

## Claude AI Integration, Vesper Companion & Fallbacks

BEFORE AGAIN keeps all Anthropic credentials strictly server-side (`server/index.mjs`) and works cleanly without an API key via deterministic bilingual fallbacks (`shared/story.ts`).

### 1. Final Narrative Generator — `POST /api/narrative` ([`server/narrative.mjs`](server/narrative.mjs))
- **Model & Config:** Uses `ANTHROPIC_API_KEY` and `CLAUDE_MODEL` (defaults to `claude-haiku-4-5`), `thinking: { type: 'disabled' }`, `max_tokens: 400`, structured JSON schema (`output_config.format`), `15s` timeout, and 1 retry on HTTP `429` or `5xx`.
- **Limits & Caching:** `2 KB` body limit, `6` req/min per IP, max `4` concurrent calls, request coalescing, and a `15-minute` SHA-256 cache (`128` max entries).
- **Structured Output (`Reading`):** `narrative` (`<= 440` chars), `motif` (`thread` | `shell` | `ember` | `leaf`), `animation` (`drift` | `ripple` | `orbit`), and `seed` (`<= 180` chars).

### 2. Interactive Oracle & Vesper Engine — `POST /api/oracle` ([`server/oracle.mjs`](server/oracle.mjs))
- **13 Structured Stages:**
  1. `prelude` — 2–3 spare observational threshold lines before Scene 01
  2. `birth` — brief reaction to `daysLived` + initial `SemanticPhysics`
  3. `mutate` — spare <60-char whisper describing the client-chosen run physics mutation
  4. `crossing` — post-seam prompt + 3 bespoke fictional details (`choices`) + physics
  5. `collapse` — 3 short sensory flashes tied to `stance` + `driftScale` physics
  6. `question` — acknowledgment + riddle tied to `stance` & stability + physics
  7. `evaluate` — literary verdict sentence for the player's word (mechanical grade stays local in `gradeWord`)
  8. `slip` — terse whisper on fracturing an anchor
  9. `bargain` — final-chance question at `0 / 3` anchors
  10. `bargain_judge` — evaluates player plea (`spared: boolean`, `reply`)
  11. `synthesize` — weaves any two *What Remains* stations into one connective insight (with 1-hour reversed-pair cache)
  12. `remains` — custom title, passage epilogue, and per-node insights for *What Remains*
  13. `companion` — live in-character dialogue for **Vesper, Keeper of the Seam** (`VesperChat.tsx`), passing recent chat turns and live scene context while enforcing strict character masking
- **Reliability & Safeguards:** `16 KB` body limit, `45` req/min per IP, `max_tokens: 650` (`950` for `remains`), `14s` timeout, max `8` in-flight calls, `8s` SHA-256 cache, physics clamping, and German English-leak guard (`anyEnglishLeak`).

---

## Play Locally & Configure Claude

Requires **Node.js 24+** and npm.

```sh
npm ci
npm run dev
```

Open **`http://127.0.0.1:5173`**. The Node + Express server (`server/index.mjs`) serves both the Vite dev middleware (`--dev`) and `/api/narrative` + `/api/oracle` endpoints. Set `PORT` to override the port. On Windows systems configured to install Linux packages globally, run `npm ci --os=win32 --include=optional`.

For a production build served locally:

```sh
npm run build
npm start
```

### Environment Variables (`.env`)

Copy `.env.example` to `.env` and restart the server (`npm run dev` loads `.env` via `--env-file-if-exists=.env`):

```env
ANTHROPIC_API_KEY=your-key-here
CLAUDE_MODEL=claude-haiku-4-5
PORT=5173
```

Leave `ANTHROPIC_API_KEY` empty to run completely offline/free using deterministic demo content.

---

## Testing & Verification

| Command | Coverage |
| --- | --- |
| `npm test` | `tests/engine.test.mjs` — **25 unit tests** covering calendar math, Unicode word validation, word recall hashes, seed signatures, Hold the Line, motif physics, seam grading, constellation weave keys, prelude/mutate validators & clamping, synthesis pair caching, backend validation, and Claude schema/coalescing/retry mocks. |
| `npm run build` | `tsc --noEmit && vite build` — TypeScript check + production Vite bundle to `dist/`. |
| `npm run test:journey` | `tests/journey.test.mjs` — end-to-end Playwright journeys in EN/DE, rate limit, and private file isolation (requires built `dist/`). |
| `node --test tests/game.test.mjs` | Full interactive gameplay Playwright suite: Oracle fallbacks, 3-puzzle flow, *What Remains*, Slip/Bargain/Void Dissolution, and EN/DE swaps. |
| `node --test tests/membrane.test.mjs tests/collapse.test.mjs tests/passage.test.mjs tests/return.test.mjs tests/traces.test.mjs` | Targeted Playwright & unit specs for Membrane ripples, `CollapseOfTime`, audio sync, awakening choreography, and `WordEcho` bounds. |

Automated suites force `ANTHROPIC_API_KEY=''` on a temporary loopback server and launch installed Chrome (override via `BROWSER_PATH`), incurring zero API spend.

---

## Accessibility, Privacy & Persistence

- **Reduced Motion (`prefers-reduced-motion: reduce`):** Disables CSS keyframes and Mood Sphere orbits (falling back to static corner positions), renders static Membrane poses, settles `DayCount` immediately, and runs a shortened countdown sequence.
- **High Contrast & Assistive Tech:** Resets gradient clip text in `forced-colors: active`; provides live regions, keyboard controls across every 3D puzzle, focus management (`decisionFocus`, `sceneFocus`), and responsive desktop/laptop/mobile layouts.
- **Privacy by Design:** Only 8 compact client-side keys are stored in `localStorage` (`before-again.language`, `fragments`, `seed`, `motifs`, `weaves`, `epigramSeen`, `words` [short hashes], `attunement`). Birthdates, raw words, chat messages, bargain pleas, and generated stories are never persisted on disk or logged on the server.

---

## Project Layout

```text
BeforeAgain/
├── index.html                  # App shell entry
├── server/
│   ├── index.mjs               # Express 5 server, rate limiters, /api/narrative, /api/oracle, Vite/static serving
│   ├── narrative.mjs           # Claude Messages API client for final fragments + 15m cache
│   └── oracle.mjs              # 13-stage Oracle & Vesper prompt builder, JSON schemas, physics clamping, DE leak guard
├── shared/
│   └── story.ts                # Shared TS types, fnvHash, gradeWord, mutation presets, validators, bilingual demo content
├── src/
│   ├── App.tsx                 # Top-level state machine across 6 scenes, anchors, overlays, Vesper & Oracle requests
│   ├── StartPage.tsx           # Scene 00 opening premise, active mood hint & Play trigger
│   ├── DateEntry.tsx           # Scene 01a birthdate fields, date picker & live horizon preview
│   ├── SeamPuzzle.tsx          # Puzzle 1: 3D Seam Canyon Canvas game with 3 resonance gates
│   ├── CollapseOfTime.tsx      # Puzzle 2: 3D Singularity Vortex Canvas game + 8.1s countdown & 3 memory shards
│   ├── HarmonicLockPuzzle.tsx  # Puzzle 3: 3D Harmonic Echo Chamber Canvas game + wave floor & 3 overtone chimes
│   ├── Membrane.tsx            # React canvas mount, 4 orbiting 3D Mood Spheres & Rebirth fragment encounter
│   ├── membraneSurface.ts      # 3D wireframe surface math, ripples, mood steering, 4-form Rebirth morphing
│   ├── VesperChat.tsx          # Masked in-character companion drawer (Vesper, Keeper of the Seam)
│   ├── Ambience.tsx            # Audio lifecycle manager, visibility pause, mutation-driven countdown audio
│   ├── soundscape.ts           # Web Audio procedural chord pads, felt glass-piano chimes, echo delay
│   ├── ConstellationView.tsx   # What Remains non-overlapping dossier & star-to-star drag-to-weave forge
│   ├── constellation.ts        # Polar coordinates, radial signature waveform & trajectory builder
│   ├── echo.ts                 # Deterministic WordEcho, motif/seed tint, SVG motif paths & word recall hashing
│   ├── ClosingPage.tsx         # Closing credits screen
│   ├── Anchors.tsx             # 3-diamond resonance HUD
│   ├── ActionButton.tsx        # Shared textured wireframe CTA button variants
│   ├── Icons.tsx               # Custom hairline SVG iconography
│   ├── Loader.tsx              # Signal aperture (7.4s boot) & compact loaders
│   ├── SignalAperture.tsx      # Animated SVG boot aperture
│   ├── copy.ts                 # Complete EN / DE UI copy dictionary
│   ├── style.css               # Core layout grid, palette, typography, journey footer, responsive rules
│   ├── passage.css             # Scene animations, 3D puzzles, Mood Spheres, Vesper drawer & Constellation styles
│   └── closing.css             # Closing credits styles
├── tests/                      # Engine unit tests (25) + Playwright browser verification suites
├── .env.example                # Optional API/port template
├── package.json                # Node >= 24, Express 5, React 19, TypeScript 5.9, Vite 7, Playwright
└── vite.config.ts              # Vite configuration (with Windows awaitWriteFinish watcher stability)
```
#   B e f o r e A g a i n  
 