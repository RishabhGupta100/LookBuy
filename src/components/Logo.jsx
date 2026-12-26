/** The two o's of "Look" are eyes. `look` moves the pupils: -1 left, 0 rest, 1 right. */
export default function Logo({ look = 0.35, className = 'text-[1.625rem]' }) {
  const eye = (cx) => (
    <g key={cx}>
      <circle cx={cx} cy="12" r="10.4" fill="var(--eye, var(--color-sun))" />
      <circle cx={cx} cy="12" r="5" fill="currentColor" style={{ transform: `translateX(${look * 4}px)`, transition: 'transform 0.5s var(--ease-spring)' }} />
    </g>
  )
  return (
    <span className={`inline-flex items-baseline font-bold leading-none tracking-[-0.03em] ${className}`} role="img" aria-label="LookBuy">
      <span aria-hidden>L</span>
      <svg aria-hidden viewBox="0 0 45 24" className="mx-[0.05em] h-[0.6em] w-auto translate-y-[0.03em] overflow-visible">{[11, 34].map(eye)}</svg>
      <span aria-hidden>kBuy</span>
    </span>
  )
}
