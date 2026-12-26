import { useEffect, useState } from 'react'
import { money } from '../lib/format'
import { useDebounced } from '../lib/hooks'
import { Input } from './ui'

const digits = (s) => s.replace(/\D/g, '').slice(0, 7)

export function PriceRange({ values, set, title = 'Price' }) {
  const [min, setMin] = useState(values.min ?? '')
  const [max, setMax] = useState(values.max ?? '')
  const next = useDebounced(`${min}|${max}`, 350)
  useEffect(() => {
    const [a, b] = next.split('|')
    if (a !== (values.min ?? '') || b !== (values.max ?? '')) set({ min: a, max: b })
  }, [next]) // eslint-disable-line
  // Follow outside changes (reset button, removed chip).
  useEffect(() => { if (!values.min) setMin('') }, [values.min])
  useEffect(() => { if (!values.max) setMax('') }, [values.max])
  const wrong = min && max && +min > +max
  return (
    <div>
      <h3 className="mb-3">{title}</h3>
      <div className="grid grid-cols-2 gap-3">
        <Input label="From ₹" inputMode="numeric" value={min} onChange={(e) => setMin(digits(e.target.value))} />
        <Input label="To ₹" inputMode="numeric" value={max} onChange={(e) => setMax(digits(e.target.value))} error={wrong ? 'Lower than "From"' : ''} />
      </div>
    </div>
  )
}

export function priceChip({ min, max }, set) {
  if (!min && !max) return []
  const label = min && max ? `${money(+min)} to ${money(+max)}` : min ? `From ${money(+min)}` : `Up to ${money(+max)}`
  return [{ label, clear: () => set({ min: '', max: '' }) }]
}
