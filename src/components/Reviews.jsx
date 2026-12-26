import { useState } from 'react'
import { Star } from 'lucide-react'
import { api } from '../api/endpoints'
import { plural, shortDate } from '../lib/format'
import { useMore } from '../lib/hooks'
import { useAct } from '../lib/useAct'
import { useMe } from '../store'
import { Button, cx, Sheet, ShowMore, Textarea } from './ui'

/** "4.8 (12)" with one star. Shows nothing until there is a review. */
export const Rating = ({ value, count, className }) => count > 0 && (
  <span className={cx('inline-flex items-center gap-1 whitespace-nowrap tabular-nums', className)} aria-label={`Rated ${value.toFixed(1)} out of 5 from ${plural(count, 'review')}`}>
    <Star size={15} className="fill-sun text-sun-deep" aria-hidden /><span className="font-semibold">{value.toFixed(1)}</span><span className="text-ink-2">({count})</span>
  </span>
)

const Stars = ({ n }) => <span className="inline-flex gap-0.5" role="img" aria-label={plural(n, 'star')}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={15} className={i <= n ? 'fill-sun text-sun-deep' : 'text-line'} aria-hidden />)}</span>

export default function Reviews({ space }) {
  const [limit, more] = useMore(space.id, 5)
  const { data, isFetching } = api.useSpaceReviewsQuery({ id: space.id, limit }, { skip: !space.reviewCount })
  const [remove] = api.useDeleteReviewMutation()
  const { me } = useMe()
  const act = useAct()
  if (!space.reviewCount) return <section className="mt-10"><h2 className="text-lg">Reviews</h2><p className="mt-2 text-ink-2">No ratings yet. Guests can rate it after their booking ends.</p></section>
  return (
    <section className="mt-10">
      <h2 className="mb-2 flex items-center gap-3 text-lg">Reviews<Rating value={space.rating} count={space.reviewCount} className="text-base" /></h2>
      <ul className="divide-y divide-line">
        {data?.items.map((r) => (
          <li key={r.id} className="py-5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-semibold">{r.by}</span><Stars n={r.stars} /><span className="text-sm text-ink-2">{shortDate(r.at)}</span></p>
            {r.text && <p className="mt-2 max-w-[62ch] whitespace-pre-line break-words">{r.text}</p>}
            {me && me.role !== 'user' && <button type="button" onClick={() => act(remove(r.id), 'Review removed.')} className="mt-2 min-h-9 text-sm font-medium text-bad underline underline-offset-4">Remove review</button>}
          </li>
        ))}
      </ul>
      <ShowMore data={data} busy={isFetching} onClick={more} />
    </section>
  )
}

const WORDS = ['', 'Poor', 'Not great', 'Fine', 'Good', 'Excellent']
export function ReviewButton({ booking }) {
  const [open, setOpen] = useState(false)
  const [stars, setStars] = useState(0)
  const [text, setText] = useState('')
  const [send, { isLoading }] = api.useReviewBookingMutation()
  const act = useAct()
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>Write a review</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="How was it?" footer={<Button className="flex-1" disabled={!stars} busy={isLoading} onClick={async () => { if (await act(send({ id: booking.id, stars, text }), 'Thanks, your review is up.')) setOpen(false) }}>Post review</Button>}>
        <p className="text-ink-2">{booking.space.title}</p>
        <div role="radiogroup" aria-label="Stars" className="-ml-2 mt-3 flex items-center">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${plural(n, 'star')}, ${WORDS[n]}`} onClick={() => setStars(n)} className="grid size-12 place-items-center rounded-full transition-transform active:scale-90">
              <Star key={n <= stars} size={30} className={cx(n <= stars ? 'pop fill-sun text-sun-deep' : 'text-ink-3')} aria-hidden />
            </button>
          ))}
          <span className="ml-2 text-ink-2">{WORDS[stars]}</span>
        </div>
        <Textarea className="mt-4" label="What should others know? (optional)" value={text} onChange={(e) => setText(e.target.value)} maxLength={600} />
        <p className="mt-2 text-sm text-ink-2">Your name is shown with the review.</p>
      </Sheet>
    </>
  )
}
