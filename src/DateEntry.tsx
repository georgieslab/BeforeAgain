import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { daysBetween, localDateString, type Language } from '../shared/story'
import { copy } from './copy'
import { Icon } from './Icons'
import { ActionButton } from './ActionButton'

export function DateEntry({
  language,
  onEdit,
  onPreview,
  onBegin
}: {
  language: Language
  onEdit?: (kind?: 'insert' | 'delete') => void
  onPreview?: (previewDays: number | null, filledParts: number) => void
  onBegin: (date: string, days: number) => void
}) {
  const t = copy[language]
  const [parts, setParts] = useState(['', '', ''])
  const [invalid, setInvalid] = useState(false)
  const fields = useRef<(HTMLInputElement | null)[]>([])
  const picker = useRef<HTMLInputElement>(null)
  const date = [parts[2], parts[1].padStart(2, '0'), parts[0].padStart(2, '0')].join('-')
  const daysPreview = daysBetween(date, localDateString())
  const ready = Number.isInteger(daysPreview) && daysPreview >= 0
  const filledParts = parts.filter(part => part.length > 0).length
  useEffect(() => {
    onPreview?.(ready ? daysPreview : null, filledParts)
  }, [ready, daysPreview, filledParts, onPreview])
  function submit(e: FormEvent) {
    e.preventDefault()
    if (ready) onBegin(date, daysPreview)
    else { setInvalid(true); fields.current[0]?.focus() }
  }
  return <form onSubmit={submit} className="birth-form" data-ready={ready ? 'true' : 'false'} noValidate>
    <label className="field-label" htmlFor="dob-0">
      <span>{t.date}</span>
      {ready && <span className="field-ready-pill">{t.dateReadyHint}</span>}
    </label>
    <div className={'date-input' + (invalid ? ' invalid' : '')} role="group" aria-label={t.date}>
      {parts.map((value, i) => <label key={i} className="date-part" data-filled={value.length > 0}>
        <span className="part-label">{[t.day, t.month, t.year][i]}</span>
        <input id={'dob-' + i} ref={el => { fields.current[i] = el }} aria-label={[t.day, t.month, t.year][i]} aria-invalid={invalid}
          aria-describedby={invalid ? 'date-error' : undefined} autoComplete={['bday-day', 'bday-month', 'bday-year'][i]}
          inputMode="numeric" maxLength={i === 2 ? 4 : 2} placeholder={t.placeholders[i]} value={value}
          onFocus={e => e.currentTarget.select()}
          onChange={e => {
            const prev = parts[i]
            const val = e.target.value.replace(/\D/g, '')
            const isDelete = val.length < prev.length || (e.nativeEvent as InputEvent)?.inputType?.startsWith('delete')
            setParts(parts.map((p, j) => j === i ? val : p)); setInvalid(false)
            onEdit?.(isDelete ? 'delete' : 'insert')
            if (i < 2 && val.length === 2) fields.current[i + 1]?.focus()
          }}/>
      </label>)}
      <span className="picker"><button type="button" title={t.openCalendar} aria-label={t.openCalendar} onClick={() => {
        try {
          if (!picker.current?.showPicker) { fields.current[0]?.focus(); return }
          picker.current.value = Number.isFinite(daysBetween(date, localDateString())) ? date : ''
          picker.current.showPicker()
        } catch { fields.current[0]?.focus() }
      }}><Icon name="calendar" size={17}/></button>
      <input type="date" ref={picker} aria-hidden="true" tabIndex={-1} max={localDateString()} onChange={e => {
        if (e.target.value) {
          setParts(e.target.value.split('-').reverse()); setInvalid(false)
          onEdit?.('insert')
        }
      }}/></span>
    </div>
    <div className="date-horizon" aria-hidden="true" style={{ '--date-progress': String(ready ? 1 : filledParts / 3) } as CSSProperties}>
      <span className="date-horizon-fill" />
    </div>
    {invalid && <p id="date-error" className="error" role="alert">{t.invalidDate}</p>}
    <ActionButton>{t.begin}</ActionButton>
  </form>
}
