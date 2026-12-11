import type { ReactNode } from 'react'
import { Icon } from './Icons'

export function ActionButton({
  children,
  onClick,
  variant = 'default'
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'default' | 'passing' | 'release'
}) {
  const cls = variant === 'passing' ? 'primary passing-cta' : variant === 'release' ? 'primary release-cta' : 'primary'
  const icon = variant === 'passing' ? 'seam' : variant === 'release' ? 'release' : 'enter'
  return <button type={onClick ? 'button' : 'submit'} className={cls} onClick={onClick}>
    <span>{children}</span>
    <svg className="button-weave" viewBox="0 0 132 52" preserveAspectRatio="none" aria-hidden="true">
      <path d="m0 52 29-16 22 7 25-16 20 1 36-20M9 52l24-9 18 0 26-7 19-8 36-10M26 52l13-4 12-5 22-3 27-3 32-11M51 52l22-12 15 4 12-7 32-4M29 36l4 7 6 5m12-5 5-13 20-3 1 9 11 8m8-16 6-11 30-14m-30 14-26 10-7-12 33 2m-46 13 13-15 19-9 14 11 16-17M0 48l29-12 27-6 13-15"/>
    </svg>
    <Icon name={icon} size={20}/>
  </button>
}
