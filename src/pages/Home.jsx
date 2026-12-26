import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { ArrowRight } from 'lucide-react'
import Logo from '../components/Logo'
import { Accordion, Button, cx, Photo, Reveal } from '../components/ui'
import { useSite } from '../lib/useSite'
import { faq } from '../lib/faq'
import { trackSpotlight, useMeta } from '../lib/hooks'
import { useSectionHome } from '../lib/section'
import { useMe } from '../store'

const u = (id) => `https://images.unsplash.com/photo-${id}`

function Choice({ to, side, title, line, cta, photos, onLook, dark }) {
  return (
    <Link to={to} onPointerEnter={() => onLook(side)} onPointerLeave={() => onLook(0)} onFocus={() => onLook(side)} onBlur={() => onLook(0)} onPointerMove={trackSpotlight}
      style={{ '--spot': dark ? 'var(--color-sun)' : 'var(--color-ink)' }}
      className={cx('spotlight group flex min-h-72 flex-col gap-6 md:gap-8 rounded-sheet p-6 md:p-8 lg:p-10', dark ? 'bg-ink text-white' : 'bg-sun text-ink')}>
      <div>
        <h2 className="text-3xl font-bold md:text-[3.5rem] md:leading-none">{title}</h2>
        <p className={cx('mt-3 max-w-[30ch] text-base md:text-lg', dark ? 'text-white/75' : 'text-ink/80')}>{line}</p>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2 md:gap-3">
        {photos.map(([src, price, what], i) => (
          <figure key={src} className={cx('min-w-0 transition-transform duration-500 ease-spring group-hover:-translate-y-1.5')} style={{ transitionDelay: `${i * 45}ms` }}>
            <Photo src={u(src)} alt="" eager width={240} sizes="(min-width: 768px) 190px, 28vw" className="aspect-square w-full rounded-control md:aspect-[4/5] lg:aspect-[2/3]" />
            <figcaption className="mt-2 text-sm leading-snug"><span className="block font-bold tabular-nums">{price}</span><span className={cx('block truncate', dark ? 'text-white/70' : 'text-ink/75')}>{what}</span></figcaption>
          </figure>
        ))}
      </div>
      <span className="inline-flex items-center gap-2 font-semibold md:text-lg">{cta}<ArrowRight size={20} className="transition-transform duration-300 ease-glide group-hover:translate-x-1.5" aria-hidden /></span>
    </Link>
  )
}

export default function Home() {
  const [look, setLook] = useState(0)
  const site = useSite()
  const uni = useSelector((s) => s.session.university)
  const section = useSelector((s) => s.session.section)
  const home = useSectionHome()
  const { me } = useMe()
  useMeta('LookBuy | Buy and sell on campus, rent spaces by the hour', 'Buy and sell second-hand things with students at your university, or rent studios, rooftops, pools and meeting rooms by the hour or day.')
  // Once someone has chosen, LookBuy opens there. The footer has the way to the other section.
  if (section) return <Navigate to={home(section)} replace />
  return (
    <main>
      <div className="mx-auto flex min-h-svh max-w-[1600px] flex-col px-4 pb-4 md:px-6 md:pb-6">
        <header className="flex h-18 shrink-0 items-center justify-between">
          <h1><Logo look={look} className="text-3xl" /></h1>
          {me ? <Button look="quiet" size="sm" to="/account">{me.name.split(' ')[0]}'s account</Button> : <Button look="quiet" size="sm" to="/login">Log in</Button>}
        </header>
        <div className="grid flex-1 gap-3 md:grid-cols-2 md:gap-4">
          <Choice to={home('campus')} side={-1} onLook={setLook} title="Campus" line="Buy and sell used things with students at your university."
            cta={uni ? 'Continue to your campus' : 'Pick your university'}
            photos={[['1485965120184-e220f721d03e', '₹4,800', 'Cycle, 21 gears'], ['1580480055273-228ff5388ef8', '₹1,800', 'Study chair'], ['1497633762265-9d179a990aa6', '₹950', 'Semester 3 books']]} />
          <Choice dark to="/spaces" side={1} onLook={setLook} title="Spaces" line="Rent studios, rooftops, pools and rooms by the hour or day." cta="Find a space"
            photos={[['1471341971476-ae15ff5dd4ea', '₹1,500 / hour', 'Photo studio'], ['1576013551627-0cc20b96c2a7', '₹2,200 / hour', 'Garden pool'], ['1590602847861-f357a9332bbc', '₹900 / hour', 'Podcast room']]} />
        </div>
      </div>
      <section className="wrap grid gap-8 py-16 md:grid-cols-[1fr_2fr] md:py-24">
        <Reveal><h2 className="text-2xl">Before you start</h2></Reveal>
        <Reveal><Accordion items={faq(site)} /></Reveal>
      </section>
    </main>
  )
}
