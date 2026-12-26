import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { api } from '../api/endpoints'
import { errorText } from '../api/client'
import { useGate } from './Detail'
import { Button, Chip, Sheet, Textarea } from './ui'

const STARTERS = {
  products: ['Is this still available?', 'Can you lower the price a little?', 'When can I collect it?'],
  spaces: ['Can I visit before I book?', 'What is included in the price?', 'Can I bring my own equipment?'],
  host: ['Your booking request looks good.', 'What are you planning to use it for?'],
}

/** Opens a short composer, then continues in Messages. `guest` is set when a host writes to someone who booked. */
export default function MessageButton({ kind, listing, title, to, guest, children, ...button }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [problem, setProblem] = useState('')
  const [start, { isLoading }] = api.useStartChatMutation()
  const nav = useNavigate()
  const gate = useGate()
  const send = async (e) => {
    e?.preventDefault()
    if (!text.trim()) return
    setProblem('')
    try {
      const { id } = await start({ kind, listing, text, guest }).unwrap()
      setOpen(false)
      nav(`/messages/${id}`)
    } catch (x) { setProblem(errorText(x)) }
  }
  return (
    <>
      <Button {...button} onClick={gate(() => { setProblem(''); setOpen(true) })}>{children ?? <><MessageCircle size={18} aria-hidden />Message {to}</>}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Message ${to}`} footer={<Button className="flex-1" busy={isLoading} disabled={!text.trim()} onClick={send}>Send message</Button>}>
        <form onSubmit={send}>
          <p className="truncate text-ink-2">About "{title}"</p>
          <div className="mt-4 flex flex-wrap gap-2">{STARTERS[guest ? 'host' : kind].map((s) => <Chip key={s} on={text === s} onClick={() => setText(s)}>{s}</Chip>)}</div>
          <Textarea className="mt-4" style={{ minHeight: 104 }} label="Your message" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
          {problem && <p role="alert" className="mt-3 text-sm text-bad">{problem}</p>}
          <p className="mt-3 text-sm text-ink-2">{kind === 'products' ? "Meet somewhere public and check the item before you pay. Don't send money in advance outside LookBuy." : 'Agree the details here. Pay only after the owner confirms your booking.'}</p>
        </form>
      </Sheet>
    </>
  )
}
