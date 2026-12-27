import { Accordion } from '../components/ui'
import { faq } from '../lib/faq'
import { useMeta } from '../lib/hooks'
import { useSection } from '../lib/section'
import { useSite } from '../lib/useSite'
/**comment for diploy*/
export default function Help() {
  const section = useSection()
  const site = useSite()
  const { support } = site
  useMeta('Help')
  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 md:pt-14">
      <h1 className="text-2xl md:text-3xl">Help</h1>
      <div className="mt-8"><Accordion items={faq(site).filter((q) => !section || !q.in || q.in === section)} /></div>
      {(support.email || support.phone) && <p className="mt-8 flex flex-wrap gap-x-4 text-ink-2">Something else?{support.email && <a href={`mailto:${support.email}`} className="font-medium text-ink underline underline-offset-4">{support.email}</a>}{support.phone && <a href={`tel:${support.phone.replace(/\s/g, '')}`} className="font-medium text-ink underline underline-offset-4">{support.phone}</a>}</p>}
    </div>
  )
}
