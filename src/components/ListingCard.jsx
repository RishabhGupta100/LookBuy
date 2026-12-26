import { memo } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { Heart } from 'lucide-react'
import { ago, money, spacePrice } from '../lib/format'
import { CONDITIONS, iconOf, labelOf, PRODUCT_CATEGORIES, SPACE_CATEGORIES } from '../lib/constants'
import { toggleSaved } from '../store'
import { Rating } from './Reviews'
import { cx, Photo } from './ui'

export function SaveButton({ kind, id, title, className }) {
  const on = useSelector((s) => s.saved[kind].includes(id))
  const dispatch = useDispatch()
  return (
    <button type="button" aria-pressed={on} aria-label={`${on ? 'Remove' : 'Save'} ${title}`} title={on ? 'Remove from saved' : 'Save'}
      onClick={() => dispatch(toggleSaved({ kind, id }))}
      className={cx('grid size-11 place-items-center rounded-full transition-transform active:scale-90', className)}>
      <span className="grid size-9 place-items-center rounded-full bg-white shadow-[0_1px_3px_rgb(27_27_24/0.18)]">
        <Heart key={on} size={18} className={cx(on && 'pop fill-sun')} aria-hidden />
      </span>
    </button>
  )
}

export const listingPath = (l) => (l.kind === 'spaces' ? `/spaces/${l.id}` : `/campus/${l.university}/${l.id}`)

/** One card for both services. The whole card is the link; save sits on top of it. */
export default memo(function ListingCard({ item, eager }) {
  const space = item.kind === 'spaces'
  const price = space ? spacePrice(item) : { amount: money(item.price) }
  return (
    <article className="group relative">
      <div className={cx('overflow-hidden rounded-card', space ? 'aspect-[4/3]' : 'aspect-square')}>
        <Photo src={item.photos[0]} alt={item.title} eager={eager} width={space ? 480 : 360} sizes={space ? '(min-width: 1024px) 380px, (min-width: 640px) 46vw, 92vw' : '(min-width: 1024px) 290px, (min-width: 640px) 30vw, 46vw'}
          icon={iconOf(space ? SPACE_CATEGORIES : PRODUCT_CATEGORIES, item.category)} className="size-full transition-transform duration-500 ease-glide group-hover:scale-[1.03]" />
      </div>
      <SaveButton kind={item.kind} id={item.id} title={item.title} className="absolute right-1.5 top-1.5 z-10" />
      <div className="pt-3">
        <h3 className={cx('font-medium tracking-normal', space ? 'truncate' : 'line-clamp-2 text-sm sm:text-base')}>
          <Link to={listingPath(item)} className="after:absolute after:inset-0 after:rounded-card">{item.title}</Link>
        </h3>
        <p className="mt-1 text-lg font-bold tabular-nums">{price.amount}{price.unit && <span className="text-sm font-normal text-ink-2"> / {price.unit}</span>}{space && <Rating value={item.rating} count={item.reviewCount} className="float-right text-sm font-normal" />}</p>
        <p className="mt-0.5 truncate text-sm text-ink-2">
          {space ? `${item.area}, ${item.city} · up to ${item.capacity}` : `${labelOf(CONDITIONS, item.condition)} · ${ago(item.createdAt)}`}
        </p>
      </div>
    </article>
  )
})

export function CardSkeletons({ space, n = 8 }) {
  return [...Array(n)].map((_, i) => (
    <div key={i} aria-hidden>
      <div className={cx('skeleton !rounded-card', space ? 'aspect-[4/3]' : 'aspect-square')} />
      <div className="skeleton mt-3 h-5 w-4/5" /><div className="skeleton mt-2 h-6 w-2/5" />
    </div>
  ))
}
export const GRID = {
  products: 'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10',
  spaces: 'grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3',
}
