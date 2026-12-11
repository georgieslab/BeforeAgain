import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  demoOracleRemains,
  demoOracleSynthesize,
  isOracleRemains,
  isOracleSynthesize,
  type Language,
  type Motif,
  type OracleRemainsResponse,
  type OracleSynthesizeResponse
} from '../shared/story'
import { copy } from './copy'
import { ActionButton } from './ActionButton'
import { Icon } from './Icons'
import { Loader } from './Loader'
import {
  buildConstellation,
  parsePairKey,
  shouldShowEpigram,
  sortedPairKey,
  type ConstellationNode,
  type JourneyPointId,
  type JourneyState
} from './constellation'

const motifSvgPath: Record<Motif, string> = {
  thread: 'M9 45C38 45 0 19 26 18S23 39 16 25 34 5 38 6',
  shell: 'M24 43C14 36 4 25 6 17Q8 8 15 11Q20 2 24 9Q30 1 34 11Q43 8 43 18Q44 27 24 43ZM24 39 14 15m10 24 1-27m0 26 10-23',
  ember: 'M25 44Q3 39 15 21Q22 27 25 4Q48 26 33 40ZM25 38Q20 33 27 24Q34 34 25 38Z',
  leaf: 'M10 39Q3 10 42 6Q40 37 10 39ZM8 43 34 15m-15 16 1-10m5 5 8-2'
}

export function ConstellationView({
  journey,
  language,
  cachedRemains,
  onRemainsLoaded,
  knownWeaves,
  onWeaveDiscovered,
  epigramSeen,
  onEpigramShown,
  ghosts = false,
  onClose,
  onRestart
}: {
  journey: JourneyState
  language: Language
  cachedRemains?: (OracleRemainsResponse & { lang: Language }) | null
  onRemainsLoaded?: (report: OracleRemainsResponse & { lang: Language }) => void
  knownWeaves: string[]
  onWeaveDiscovered: (pairKey: string) => void
  epigramSeen: boolean
  onEpigramShown: () => void
  ghosts?: boolean
  onClose: () => void
  onRestart: () => void
}) {
  const t = copy[language]
  const [remains, setRemains] = useState<(OracleRemainsResponse & { lang: Language }) | null>(() =>
    cachedRemains && cachedRemains.lang === language ? cachedRemains : null
  )
  const [loadingRemains, setLoadingRemains] = useState(!cachedRemains || cachedRemains.lang !== language)

  useEffect(() => {
    if (cachedRemains && cachedRemains.lang === language) {
      setRemains(cachedRemains)
      setLoadingRemains(false)
      return
    }
    if (journey.daysLived === null) {
      setLoadingRemains(false)
      return
    }
    let cancelled = false
    setLoadingRemains(true)
    const input = {
      stage: 'remains' as const,
      language,
      daysLived: journey.daysLived,
      stance: journey.oracleStance || undefined,
      memories: journey.collapseMemories || undefined,
      word: journey.word || 'quiet',
      resonance: journey.wordResonance || undefined,
      slips: journey.slips ?? 0,
      anchorsRemaining: journey.anchorsRemaining ?? 3,
      collapseStability: journey.collapseStability,
      motif: journey.motif || undefined,
      narrative: journey.narrative || undefined,
      seed: journey.seed || undefined,
      bargainAnswer: journey.bargainRecord?.answer
    }
    ;(async () => {
      let out = demoOracleRemains(input)
      try {
        const res = await fetch('/api/oracle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          signal: AbortSignal.timeout(22000)
        })
        if (!res.ok) throw Error()
        const body = await res.json()
        if (['demo', 'claude'].includes(body.source) && isOracleRemains(body)) {
          out = body as OracleRemainsResponse
        }
      } catch {
        // Fallback already set
      }
      if (cancelled) return
      const boxed = { ...out, lang: language }
      setRemains(boxed)
      setLoadingRemains(false)
      onRemainsLoaded?.(boxed)
    })()
    return () => { cancelled = true }
  }, [cachedRemains, journey, language, onRemainsLoaded])

  const data = buildConstellation(
    journey,
    language,
    {
      sourcePlayer: t.sourcePlayer,
      sourceMilestone: t.sourceMilestone,
      readingSources: { demo: t.demo, claude: t.claude },
      nodes: t.constellationNodes,
      motifNames: t.motif
    },
    remains && remains.lang === language ? remains : null
  )

  const [selectedId, setSelectedId] = useState<JourneyPointId>(() => {
    // Default to origin or memory if available
    if (data.nodes.some(n => n.id === 'origin')) return 'origin'
    return data.nodes[0]?.id || 'origin'
  })
  const [weaveMode, setWeaveMode] = useState(false)
  const [secondId, setSecondId] = useState<JourneyPointId | null>(null)
  const [synthesizing, setSynthesizing] = useState(false)
  const [synthesis, setSynthesis] = useState<{
    pairLabel: string
    lang: Language
    text: string
    source: 'demo' | 'claude'
  } | null>(null)
  const [showEpigram, setShowEpigram] = useState(() => shouldShowEpigram(knownWeaves, epigramSeen))
  const epigramMarkedRef = useRef(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const suppressClickRef = useRef(false)
  const [drag, setDrag] = useState<{
    fromId: JourneyPointId
    startX: number
    startY: number
    curX: number
    curY: number
    moved: boolean
    hoverId: JourneyPointId | null
  } | null>(null)
  const dragRef = useRef<typeof drag>(null)
  dragRef.current = drag
  const [burst, setBurst] = useState<{ id: number; x: number; y: number } | null>(null)

  const wovenCount = knownWeaves.length
  const weaveCharge = Math.min(1, wovenCount / 3)
  const awakened = wovenCount >= 3

  useEffect(() => {
    if (!showEpigram && shouldShowEpigram(knownWeaves, epigramSeen)) setShowEpigram(true)
    if (showEpigram && !epigramMarkedRef.current) {
      epigramMarkedRef.current = true
      onEpigramShown()
    }
  }, [knownWeaves, epigramSeen, showEpigram, onEpigramShown])

  const selectedNode: ConstellationNode | undefined =
    data.nodes.find(n => n.id === selectedId) || data.nodes[0]
  const secondNode: ConstellationNode | undefined =
    secondId ? data.nodes.find(n => n.id === secondId) : undefined

  async function triggerSynthesize(a: ConstellationNode, b: ConstellationNode) {
    setSynthesizing(true)
    const input = {
      stage: 'synthesize' as const,
      language,
      nodeALabel: a.label,
      nodeAValue: a.value,
      nodeBLabel: b.label,
      nodeBValue: b.value,
      word: journey.word || undefined
    }
    let out = demoOracleSynthesize(input)
    try {
      const res = await fetch('/api/oracle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(20000)
      })
      if (!res.ok) throw Error()
      const body = await res.json()
      if (['demo', 'claude'].includes(body.source) && isOracleSynthesize(body)) {
        out = body as OracleSynthesizeResponse
      }
    } catch {
      // Fallback already populated
    }
    setSynthesis({
      pairLabel: `${a.label} × ${b.label}`,
      lang: language,
      text: out.synthesis,
      source: out.source
    })
    onWeaveDiscovered(sortedPairKey(a.id, b.id))
    setSynthesizing(false)
  }

  function selectNode(id: JourneyPointId) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (weaveMode && id !== selectedId) {
      const nodeA = data.nodes.find(n => n.id === selectedId)
      const nodeB = data.nodes.find(n => n.id === id)
      if (nodeA && nodeB) {
        setSecondId(id)
        setWeaveMode(false)
        setBurst({ id: performance.now(), x: (nodeA.x + nodeB.x) / 2, y: (nodeA.y + nodeB.y) / 2 })
        void triggerSynthesize(nodeA, nodeB)
        return
      }
    }
    setSelectedId(id)
  }

  function toSvgPoint(clientX: number, clientY: number) {
    const svg = svgRef.current
    if (!svg) return { x: 500, y: 500 }
    const ctm = svg.getScreenCTM()
    if (ctm) {
      const pt = svg.createSVGPoint()
      pt.x = clientX
      pt.y = clientY
      const local = pt.matrixTransform(ctm.inverse())
      return { x: local.x, y: local.y }
    }
    const rect = svg.getBoundingClientRect()
    const size = Math.min(rect.width, rect.height)
    const offsetX = rect.left + (rect.width - size) / 2
    const offsetY = rect.top + (rect.height - size) / 2
    return {
      x: ((clientX - offsetX) / Math.max(1, size)) * 1000,
      y: ((clientY - offsetY) / Math.max(1, size)) * 1000
    }
  }

  function startNodeDrag(e: PointerEvent<SVGGElement>, node: ConstellationNode) {
    if (!e.isPrimary) return
    e.stopPropagation()
    const initial = {
      fromId: node.id,
      startX: node.x,
      startY: node.y,
      curX: node.x,
      curY: node.y,
      moved: false,
      hoverId: null as JourneyPointId | null
    }
    dragRef.current = initial
    setDrag(initial)

    const onMove = (ev: globalThis.PointerEvent) => {
      const cur = dragRef.current
      if (!cur) return
      const pt = toSvgPoint(ev.clientX, ev.clientY)
      const moved = cur.moved || Math.hypot(pt.x - cur.startX, pt.y - cur.startY) > 22
      let hoverId: JourneyPointId | null = null
      if (moved) {
        let bestDist = 110
        for (const candidate of data.nodes) {
          if (candidate.id === cur.fromId) continue
          const d = Math.hypot(pt.x - candidate.x, pt.y - candidate.y)
          if (d < bestDist) {
            bestDist = d
            hoverId = candidate.id
          }
        }
      }
      const next = { ...cur, curX: pt.x, curY: pt.y, moved, hoverId }
      dragRef.current = next
      setDrag(next)
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      const finished = dragRef.current
      dragRef.current = null
      setDrag(null)
      if (!finished) return
      if (finished.moved && finished.hoverId && finished.hoverId !== finished.fromId) {
        const nodeA = data.nodes.find(n => n.id === finished.fromId)
        const nodeB = data.nodes.find(n => n.id === finished.hoverId)
        if (nodeA && nodeB) {
          suppressClickRef.current = true
          setSelectedId(nodeA.id)
          setSecondId(nodeB.id)
          setWeaveMode(false)
          setBurst({ id: performance.now(), x: (nodeA.x + nodeB.x) / 2, y: (nodeA.y + nodeB.y) / 2 })
          void triggerSynthesize(nodeA, nodeB)
        }
      } else if (finished.moved) {
        suppressClickRef.current = true
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  function moveSvgDrag() { /* handled via window pointer listeners */ }
  function endSvgDrag() { /* handled via window pointer listeners */ }

  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    overlayRef.current?.focus({ preventScroll: true })
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  function handleKeyDown(e: KeyboardEvent) {
    const list = data.nodes
    const idx = list.findIndex(n => n.id === selectedId)
    if (idx === -1) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      const next = list[(idx + 1) % list.length]
      setSelectedId(next.id)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      const prev = list[(idx - 1 + list.length) % list.length]
      setSelectedId(prev.id)
    }
  }

  return (
    <div
      className="what-remains-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t.whatRemains}
      ref={overlayRef}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <header className="remains-header">
        <div className="remains-title-group">
          <div className="remains-eyebrow">
            <span className="signal-line" aria-hidden="true" />
            <span className="remains-subtitle">
              {remains?.title || t.whatRemainsSubtitle}
            </span>
            {remains && (
              <span className={'portrait-source-badge ' + (remains.source === 'claude' ? 'badge-claude' : 'badge-player')}>
                {remains.source === 'claude' ? 'Claude' : 'Demo'}
              </span>
            )}
          </div>
          <h2 className="remains-title">{t.whatRemains}</h2>
        </div>
        <button
          className="remains-close"
          onClick={onClose}
          aria-label={t.closeRemains}
          title={t.closeRemains}
        >
          <Icon name="cross" size={15} />
          <span>{t.closeRemains}</span>
        </button>
      </header>

      <section className="remains-portrait-banner" aria-label={t.remainsPortraitLabel} aria-live="polite">
        {loadingRemains && !remains ? (
          <Loader compact label={t.remainsComposing} />
        ) : remains ? (
          <>
            <p className="portrait-epilogue">{remains.epilogue}</p>
            <div className="portrait-meta">
              {journey.daysLived !== null && (
                <span className="portrait-pill">{new Intl.NumberFormat(language).format(journey.daysLived)} {language === 'de' ? 'Tage' : 'days'}</span>
              )}
              {journey.word && (
                <span className="portrait-pill">“{journey.word}”</span>
              )}
              <span className="portrait-pill">
                {journey.anchorsRemaining ?? 3}/3 {language === 'de' ? 'Anker' : 'anchors'}
              </span>
              {journey.physics?.mode && (
                <span className="portrait-pill">{journey.physics.mode}</span>
              )}
            </div>
          </>
        ) : null}
      </section>

      <div className="remains-body">
        {/* Left Column: Interactive Constellation Forge & Sequential Station Track */}
        <div className="remains-visual-column">
          <div className={'constellation-forge-bar' + (awakened ? ' forge-awakened' : '')} role="status" aria-live="polite">
            <span className="forge-instruction">
              {awakened ? t.constellationAwakened : t.constellationGoal}
            </span>
            <div className="forge-charge" aria-label={`${Math.min(3, wovenCount)} / 3 ${t.constellationWovenLabel}`}>
              {[0, 1, 2].map(idx => (
                <span key={idx} className={'forge-pip' + (idx < wovenCount ? ' pip-lit' : '')} aria-hidden="true" />
              ))}
              <span className="forge-count">{Math.min(3, wovenCount)}/3 {t.constellationWovenLabel}</span>
            </div>
          </div>
          <div className="constellation-viewport">
            <svg
              ref={svgRef}
              className={'constellation-diagram' + (drag?.moved ? ' diagram-dragging' : '') + (awakened ? ' diagram-awakened' : '')}
              viewBox="0 0 1000 1000"
              role="region"
              aria-label={t.whatRemainsSubtitle}
              onPointerMove={moveSvgDrag}
              onPointerUp={endSvgDrag}
              onPointerCancel={endSvgDrag}
            >
              <defs>
                <radialGradient id="ringGlow" cx="50%" cy="47%" r="50%">
                  <stop offset="0%" stopColor="#7a9dee" stopOpacity="0.09" />
                  <stop offset="65%" stopColor="#9a7df3" stopOpacity="0.02" />
                  <stop offset="100%" stopColor="#000" stopOpacity="0" />
                </radialGradient>
                <filter id="nodeGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur in="SourceGraphic" stdDeviation="4" />
                  <feMerge>
                    <feMergeNode />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Ambient radial coordinate background */}
              <circle cx="500" cy="470" r="440" fill="url(#ringGlow)" pointerEvents="none" />

              {/* Range rings */}
              {data.rings.map((ring, idx) => (
                <circle
                  key={idx}
                  cx={ring.cx}
                  cy={ring.cy}
                  r={ring.r}
                  className="telemetry-ring"
                  pointerEvents="none"
                />
              ))}

              {/* Telemetry crosshair axes */}
              {data.axes.map((axis, idx) => (
                <line
                  key={idx}
                  x1={axis.x1}
                  y1={axis.y1}
                  x2={axis.x2}
                  y2={axis.y2}
                  className="telemetry-axis"
                  pointerEvents="none"
                />
              ))}

              {/* Radial harmonic afterimage waveform unique to player word + physics */}
              <path
                d={data.signaturePath}
                className={'constellation-wave' + (awakened ? ' wave-awakened' : '')}
                style={{
                  strokeOpacity: (0.38 + weaveCharge * 0.62).toFixed(2),
                  transformOrigin: '500px 470px',
                  transform: `scale(${(0.92 + weaveCharge * 0.20).toFixed(3)})`
                }}
                pointerEvents="none"
              />

              {/* Filaments along the perimeter */}
              {data.filaments.map((f, idx) => {
                const isConnected = f.fromId === selectedId || f.toId === selectedId
                const isResonance = !!f.isResonance
                return (
                  <path
                    key={idx}
                    d={f.d}
                    pointerEvents="none"
                    className={`constellation-filament ${
                      isConnected ? 'filament-active' : ''
                    } ${isResonance ? 'filament-resonance' : ''}`}
                    style={{
                      opacity: isConnected ? 1 : isResonance ? 0.35 : f.tension * 0.55
                    }}
                  />
                )
              })}

              {/* Synthesis weave connection */}
              {ghosts && [0, 1, 2].map(index => {
                const outer = data.rings[data.rings.length - 1]
                const angle = (-Math.PI / 2) + (index * 2 * Math.PI / 3) + Math.PI / 6
                const radius = outer.r * 1.18
                return (
                  <circle
                    key={`ghost-${index}`}
                    className="ghost-station"
                    cx={outer.cx + Math.cos(angle) * radius}
                    cy={outer.cy + Math.sin(angle) * radius}
                    r="2.2"
                    fill="none"
                    stroke="rgba(216,195,138,0.35)"
                    strokeWidth="0.6"
                    opacity="0.15"
                    aria-hidden="true"
                    pointerEvents="none"
                  />
                )
              })}
              {knownWeaves.map(key => {
                const pair = parsePairKey(key)
                if (!pair) return null
                const a = data.nodes.find(node => node.id === pair[0])
                const b = data.nodes.find(node => node.id === pair[1])
                if (!a || !b) return null
                return (
                  <line
                    key={key}
                    className="known-weave-arc"
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    aria-hidden="true"
                  />
                )
              })}

              {selectedNode && secondNode && (
                <line
                  x1={selectedNode.x}
                  y1={selectedNode.y}
                  x2={secondNode.x}
                  y2={secondNode.y}
                  className="constellation-synthesis-link"
                  pointerEvents="none"
                />
              )}

              {/* Live drag-to-weave plasma thread */}
              {drag?.moved && (() => {
                const target = drag.hoverId ? data.nodes.find(n => n.id === drag.hoverId) : null
                const tx = target ? target.x : drag.curX
                const ty = target ? target.y : drag.curY
                return (
                  <g pointerEvents="none">
                    <line
                      x1={drag.startX}
                      y1={drag.startY}
                      x2={tx}
                      y2={ty}
                      className={'drag-weave-line' + (target ? ' drag-snapped' : '')}
                    />
                    {target && (
                      <circle cx={target.x} cy={target.y} r="32" className="drag-snap-ring" />
                    )}
                  </g>
                )
              })()}

              {/* Celebration burst when two memories weave together */}
              {burst && (
                <g key={burst.id} transform={`translate(${burst.x}, ${burst.y})`} className="weave-burst" pointerEvents="none">
                  <circle r="18" className="weave-burst-ring" />
                  {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
                    <line
                      key={deg}
                      x1="0"
                      y1="-14"
                      x2="0"
                      y2="-42"
                      transform={`rotate(${deg})`}
                      className="weave-burst-ray"
                    />
                  ))}
                </g>
              )}

              {/* Interactive Journey Nodes */}
              {data.nodes.map(node => {
                const isSelected = node.id === selectedId
                const isWeaveTarget = node.id === secondId
                const isDragSnap = drag?.moved && drag.hoverId === node.id
                const isInvite = (weaveMode && node.id !== selectedId) || (drag?.moved && node.id !== drag.fromId)
                return (
                  <g
                    key={node.id}
                    className={`constellation-node-group kind-${node.kind} ${
                      isSelected ? 'node-selected' : ''
                    } ${isWeaveTarget ? 'node-weave-target' : ''} ${isDragSnap ? 'node-drag-snap' : ''} ${isInvite ? 'node-invite' : ''}`}
                    transform={`translate(${node.x}, ${node.y})`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${node.label}: ${node.value} (${node.subtitle})`}
                    onPointerDown={e => startNodeDrag(e, node)}
                    onClick={() => selectNode(node.id)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        selectNode(node.id)
                      }
                    }}
                  >
                    {/* Generous touch/mouse hit target */}
                    <circle r="44" fill="transparent" pointerEvents="auto" />

                    {/* Concentric radar pulse when active */}
                    {isSelected && (
                      <circle
                        r="38"
                        className="node-pulse"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    )}

                    {/* Outer telemetry station ring */}
                    <circle
                      r="25"
                      className="node-ring"
                      fill="#0b0f17"
                      stroke="currentColor"
                      strokeWidth={isSelected ? '3' : '2'}
                    />

                    {/* Station order number */}
                    <text
                      x="0"
                      y="6"
                      className="node-number"
                      textAnchor="middle"
                      pointerEvents="none"
                    >
                      0{node.stepNumber}
                    </text>

                    {/* Station Label cleanly positioned away from lines */}
                    <text
                      x={node.labelX}
                      y={node.labelY}
                      className="node-label-text"
                      textAnchor={node.textAnchor}
                      pointerEvents="none"
                    >
                      {node.label}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>

          {/* Sequential Station Track Bar for intuitive moment jumping */}
          <nav className="station-track" aria-label={t.whatRemainsSubtitle}>
            {data.nodes.map(node => {
              const isSelected = node.id === selectedId
              const isWeaveTarget = node.id === secondId
              return (
                <button
                  key={node.id}
                  className={`station-pill kind-${node.kind} ${
                    isSelected ? 'pill-active' : ''
                  } ${isWeaveTarget ? 'pill-weave-target' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => selectNode(node.id)}
                  title={`${node.label} — ${node.subtitle}`}
                >
                  <span className="pill-step">0{node.stepNumber}</span>
                  <span className="pill-label">{node.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Right Column: Refined Detail Inspection Card */}
        <aside
          className={`remains-card kind-${selectedNode?.kind || 'player'}`}
          aria-live="polite"
        >
          <div className="card-topline">
            <span className={`source-badge badge-${selectedNode?.kind}`}>
              {selectedNode?.subtitle}
            </span>
            <span className="card-step-badge">
              0{selectedNode?.stepNumber} / 0{data.nodes.length}
            </span>
          </div>

          <div className="card-header-block">
            <h3 className="card-title">{selectedNode?.label}</h3>
            <div className="card-value">{selectedNode?.value}</div>
          </div>

          {selectedNode?.motif && (
            <div className="card-motif-banner" aria-hidden="true">
              <svg viewBox="0 0 48 48" width="36" height="36">
                <path
                  d={motifSvgPath[selectedNode.motif]}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
              </svg>
              <span>{t.motif[selectedNode.motif]}</span>
            </div>
          )}

          <div className="card-prose-block">
            <p className="card-detail">{selectedNode?.detail}</p>
          </div>

          {selectedNode?.highlights && selectedNode.highlights.length > 0 && (
            <div className="card-highlights" aria-label={t.remainsHighlightsLabel}>
              {selectedNode.highlights.map((item, idx) => (
                <span key={idx} className="highlight-chip">{item}</span>
              ))}
            </div>
          )}

          <div className="remains-weave-bar">
            <button
              type="button"
              className={'weave-button' + (weaveMode ? ' weave-active' : '')}
              onClick={() => {
                if (weaveMode) {
                  setWeaveMode(false)
                } else {
                  setSecondId(null)
                  setSynthesis(null)
                  setWeaveMode(true)
                }
              }}
            >
              {weaveMode ? t.weaveClear : t.weaveStart}
            </button>
            {weaveMode && <span className="weave-hint">{t.weavePickSecond}</span>}
          </div>

          {knownWeaves.length > 0 && (
            <div className="known-weave-chips" aria-label={t.synthesisHeading}>
              {knownWeaves.map(key => {
                const pair = parsePairKey(key)
                if (!pair) return null
                const a = data.nodes.find(n => n.id === pair[0])
                const b = data.nodes.find(n => n.id === pair[1])
                if (!a || !b) return null
                const active = (selectedId === a.id && secondId === b.id) || (selectedId === b.id && secondId === a.id)
                return (
                  <button
                    key={key}
                    type="button"
                    className={'weave-chip' + (active ? ' weave-chip-active' : '')}
                    onClick={() => {
                      setSelectedId(a.id)
                      setSecondId(b.id)
                      setWeaveMode(false)
                      void triggerSynthesize(a, b)
                    }}
                  >
                    {a.label} × {b.label}
                  </button>
                )
              })}
            </div>
          )}

          {synthesizing && (
            <div className="remains-synthesis-box">
              <Loader compact label={t.synthesizingTraces} />
            </div>
          )}

          {!synthesizing && synthesis && (
            <div className="remains-synthesis-box" role="region" aria-label={t.synthesisHeading}>
              <div className="synthesis-header">
                <span>{t.synthesisHeading} · {synthesis.pairLabel}</span>
                <span>{synthesis.source === 'claude' ? 'Claude' : 'Demo'}</span>
              </div>
              <p className="synthesis-text">{synthesis.text}</p>
            </div>
          )}
          {showEpigram && <p className="weave-epigram" role="status">{t.weaveEpigram}</p>}

          <div className="card-provenance-box">
            <span className="provenance-tag">
              {selectedNode?.kind === 'player'
                ? (language === 'de' ? 'Dein realer Beitrag' : 'Your authentic input')
                : selectedNode?.kind === 'milestone'
                ? (language === 'de' ? 'Erlebte Schwelle' : 'Experiential milestone')
                : (language === 'de' ? 'Claude Erzählung' : 'Claude fiction')}
            </span>
            <span className="provenance-text">{selectedNode?.provenance}</span>
          </div>
        </aside>
      </div>

      <footer className="remains-footer">
        <ActionButton onClick={onClose}>{t.closeRemains}</ActionButton>
        <ActionButton onClick={onRestart}>{t.again}</ActionButton>
      </footer>
    </div>
  )
}
