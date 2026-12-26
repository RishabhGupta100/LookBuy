import { useEffect, useRef } from 'react'
import { cx } from './index'

/** Six single-digit boxes. Advances on entry, steps back on delete, accepts a pasted or autofilled code. */
export default function OtpInput({ value, onChange, onComplete, error, disabled }) {
  const refs = useRef([])
  const digits = value.padEnd(6, ' ').slice(0, 6).split('')
  useEffect(() => { refs.current[0]?.focus() }, [])

  const commit = (next, focus) => {
    const joined = next.join('').trimEnd()
    onChange(joined)
    refs.current[Math.max(0, Math.min(5, focus))]?.focus()
    if (/^\d{6}$/.test(joined)) onComplete?.(joined)
  }
  const fill = (text, from) => {
    const nums = text.replace(/\D/g, '').slice(0, 6 - from)
    if (!nums) return
    const next = [...digits]
    ;[...nums].forEach((n, k) => { next[from + k] = n })
    commit(next, from + nums.length)
  }
  const onKey = (e, i) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const next = [...digits]
      const at = digits[i] !== ' ' ? i : Math.max(0, i - 1)
      next[at] = ' '
      commit(next, at)
    } else if (e.key === 'Delete') {
      e.preventDefault()
      const next = [...digits]
      next[i] = ' '
      commit(next, i)
    } else if (e.key === 'ArrowLeft') { e.preventDefault(); refs.current[i - 1]?.focus() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); refs.current[i + 1]?.focus() }
  }
  return (
    <div role="group" aria-label="6-digit code" className="grid grid-cols-6 gap-2 sm:gap-3" style={error ? { animation: 'shake 0.18s 2' } : undefined}>
      {digits.map((d, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el }} value={d.trim()} disabled={disabled} inputMode="numeric" autoComplete={i ? 'off' : 'one-time-code'}
          aria-label={`Digit ${i + 1}`} aria-invalid={!!error}
          onFocus={(e) => e.target.select()} onKeyDown={(e) => onKey(e, i)}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, '')
            // Typing into a filled box yields two digits: keep the new one. More than two is a paste or autofill.
            const old = d.trim()
            fill(raw.length === 2 && old ? raw.replace(old, '') || old : raw, raw.length > 2 ? 0 : i)
          }}
          onPaste={(e) => { e.preventDefault(); const t = e.clipboardData.getData('text').replace(/\D/g, ''); fill(t, t.length >= 6 ? 0 : i) }}
          className={cx('h-14 w-full min-w-0 rounded-control border bg-white text-center text-xl font-semibold tabular-nums transition-[border-color,box-shadow] focus:border-ink focus:shadow-[0_0_0_1px_var(--color-ink)] focus:outline-none disabled:opacity-50', error ? 'border-bad' : d.trim() ? 'border-ink-3' : 'border-line')} />
      ))}
    </div>
  )
}
