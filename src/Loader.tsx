import type { CSSProperties } from 'react'
import { SignalAperture } from './SignalAperture'

export const BOOT_DURATION_MS = 7400

export function Loader({ label, compact = false }: { label: string; compact?: boolean }) {
  if (!compact) {
    return (
      <div className="threshold-loader boot-signal" role="status" style={{ '--boot-duration': BOOT_DURATION_MS + 'ms' } as CSSProperties}>
        <SignalAperture duration={BOOT_DURATION_MS} />
        <div className="boot-readout">
          <span>{label}</span>
          <span className="boot-trace" aria-hidden="true" />
        </div>
      </div>
    )
  }
  return (
    <div className="threshold-loader loader-compact" role="status" aria-live="polite" aria-label={label}>
      <svg className="loader-sigil" viewBox="0 0 64 64" width="42" height="42" aria-hidden="true">
        <circle className="loader-ring-outer" cx="32" cy="32" r="27" fill="none" stroke="rgba(162, 234, 244, 0.38)" strokeWidth="1.2" strokeDasharray="18 10 6 10" />
        <circle className="loader-ring-inner" cx="32" cy="32" r="19" fill="none" stroke="rgba(154, 125, 243, 0.55)" strokeWidth="1.1" strokeDasharray="12 8" />
        <path className="loader-diamond" d="M32 18L42 32L32 46L22 32Z" fill="rgba(162, 234, 244, 0.08)" stroke="#a2eaf4" strokeWidth="1.2" />
        <circle className="loader-core" cx="32" cy="32" r="2.6" fill="#e6fcff" />
      </svg>
      <span className="loader-text">{label}</span>
    </div>
  )
}
