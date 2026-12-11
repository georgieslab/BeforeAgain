import type { ReactNode } from 'react'

const paths: Record<string, ReactNode> = {
  enter: <path d="M4 12h14m-6-6 6 6-6 6"/>,
  calendar: <><rect x="4" y="5.5" width="16" height="15" rx="1.4"/><path d="M8 3v5m8-5v5M4 10.5h16M8 14h2m3 0h2"/></>,
  sound: (
    <g className="sound-eq sound-eq-on">
      <line className="eq-bar eq-1" x1="4" y1="8" x2="4" y2="16" />
      <line className="eq-bar eq-2" x1="8" y1="5" x2="8" y2="19" />
      <line className="eq-bar eq-3" x1="12" y1="3.5" x2="12" y2="20.5" />
      <line className="eq-bar eq-4" x1="16" y1="6" x2="16" y2="18" />
      <line className="eq-bar eq-5" x1="20" y1="9" x2="20" y2="15" />
    </g>
  ),
  muted: (
    <g className="sound-eq sound-eq-off">
      <line className="eq-bar eq-1" x1="4" y1="11" x2="4" y2="13" />
      <line className="eq-bar eq-2" x1="8" y1="10" x2="8" y2="14" />
      <line className="eq-bar eq-3" x1="12" y1="9" x2="12" y2="15" />
      <line className="eq-bar eq-4" x1="16" y1="10" x2="16" y2="14" />
      <line className="eq-bar eq-5" x1="20" y1="11" x2="20" y2="13" />
    </g>
  ),
  headphones: <><path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="12" width="4" height="8" rx="1"/><rect x="17" y="12" width="4" height="8" rx="1"/></>,
  fragment: <path d="m12 2 7 9-7 11-7-11Zm0 0v20"/>,
  cross: <path d="M6 6l12 12M6 18L18 6"/>,
  extinguish: <><circle cx="12" cy="10.5" r="4.2"/><path d="M4 15.5h16" opacity=".55"/></>,
  seam: <><path className="seam-left" d="M9.5 4.5C7.2 8.5 7.2 15.5 9.5 19.5"/><path className="seam-right" d="M14.5 4.5c2.3 4 2.3 11 0 15"/><path className="seam-axis" d="M12 3.5v17" opacity=".72"/></>,
  release: <><circle cx="12" cy="12" r="2.2"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4m8.4 0a6 6 0 0 1 0 8.4"/><path d="M4.6 19.4a10.5 10.5 0 0 1 0-14.8m14.8 0a10.5 10.5 0 0 1 0 14.8" opacity=".52"/></>
}
export function Icon({ name, size = 20 }: { name: 'enter' | 'calendar' | 'sound' | 'muted' | 'headphones' | 'fragment' | 'cross' | 'extinguish' | 'seam' | 'release'; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
