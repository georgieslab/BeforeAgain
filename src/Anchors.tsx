export function Anchors({
  count,
  max = 3,
  label,
  fractured = false
}: {
  count: number
  max?: number
  label: string
  fractured?: boolean
}) {
  return (
    <div
      className={'anchors-hud' + (fractured ? ' anchors-fractured' : '')}
      role="status"
      aria-label={`${label}: ${count} / ${max}`}
      title={`${label}: ${count} / ${max}`}
    >
      {Array.from({ length: max }, (_, i) => {
        const active = i < count
        return (
          <span
            key={i}
            className={'anchor-glyph ' + (active ? 'anchor-active' : 'anchor-lost')}
            aria-hidden="true"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L20 12L12 22L4 12Z"
                stroke="currentColor"
                strokeWidth="1.6"
                fill={active ? 'currentColor' : 'none'}
                fillOpacity={active ? 0.28 : 0}
              />
              {active && <circle cx="12" cy="12" r="2.2" fill="currentColor" />}
            </svg>
          </span>
        )
      })}
    </div>
  )
}
