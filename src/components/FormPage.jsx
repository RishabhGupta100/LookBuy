import { useMeta } from '../lib/hooks'
import { Button } from './ui'

export const Section = ({ title, children }) => <section className="space-y-4"><h2 className="text-lg">{title}</h2>{children}</section>

export default function FormPage({ title, note, onSubmit, busy, submit, problem, children }) {
  useMeta(title)
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit() }} className="mx-auto max-w-2xl px-4 pt-8 md:pt-14">
      <h1 className="text-2xl md:text-3xl">{title}</h1>
      <p className="mt-2 text-ink-2">{note}</p>
      <div className="mt-10 space-y-12">{children}</div>
      <div className="mt-12 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-end">
        {problem && <p role="alert" className="mr-auto text-sm text-bad">{problem}</p>}
        <Button type="submit" busy={busy} className="max-sm:w-full">{submit}</Button>
      </div>
    </form>
  )
}

/** After a failed check, moves to the first field with an error. */
export const focusFirstError = () => requestAnimationFrame(() => {
  const el = document.querySelector('form [aria-invalid="true"], form [role="alert"]')
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el?.focus?.({ preventScroll: true })
})
