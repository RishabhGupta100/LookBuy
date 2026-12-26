import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { useDebounced } from '../../lib/hooks'


export function SearchBox({ label, onSearch }) {
  const [v, setV] = useState('')
  const term = useDebounced(v.trim())
  useEffect(() => { onSearch(term) }, [term]) // eslint-disable-line
  return (
    <div className="relative w-full sm:w-72">
      <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2" aria-hidden />
      <input type="search" value={v} onChange={(e) => setV(e.target.value)} placeholder={label} aria-label={label} className="h-11 w-full rounded-control bg-soft pl-10 pr-3 transition-shadow placeholder:text-ink-2 focus:bg-white focus:shadow-[0_0_0_2px_var(--color-ink)] focus:outline-none" />
    </div>
  )
}
