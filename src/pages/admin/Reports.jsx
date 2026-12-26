import { useState } from 'react'
import { api } from '../../api/endpoints'
import { Button, Empty, LoadError, Rows, Sheet, ShowMore } from '../../components/ui'
import { dateTime, plural } from '../../lib/format'
import { useMore } from '../../lib/hooks'
import { useAct } from '../../lib/useAct'

function Reported({ id, open, onClose }) {
  const { data: c, isError, error, refetch } = api.useAdminChatQuery(id, { skip: !id || !open })
  const [clear, a] = api.useClearChatReportMutation()
  const [update, b] = api.useUpdateUserMutation()
  const act = useAct()
  const people = c ? [c.owner, c.guest].filter(Boolean) : []
  const name = (x) => people.find((p) => p.id === x)?.name ?? 'Someone'
  return (
    <Sheet open={open} onClose={onClose} title="Reported conversation" width={600} footer={c && <Button className="flex-1" busy={a.isLoading} onClick={async () => { if (await act(clear(id), 'Report closed.')) onClose() }}>Close report</Button>}>
      {isError ? <LoadError error={error} retry={refetch} /> : !c ? <Rows n={3} /> : (
        <div className="space-y-6">
          <ul className="space-y-1">{c.reports.map((r) => <li key={r.by}><strong className="font-semibold">{r.reason}</strong> <span className="text-ink-2">from {name(r.by)}, {dateTime(r.at)}</span></li>)}</ul>
          <ul className="divide-y divide-line border-y border-line">{people.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 py-3"><span>{p.name}<span className="block text-sm text-ink-2">{p.id === c.owner?.id ? 'Listed it' : 'Asked about it'}</span></span><Button size="sm" look="danger" disabled={b.isLoading} onClick={() => act(update({ id: p.id, status: 'suspended' }), `${p.name} is suspended.`)}>Suspend</Button></li>)}</ul>
          <ol className="space-y-3">{c.messages.map((m) => <li key={m.id}><p className="text-xs text-ink-2">{name(m.by)}, {dateTime(m.at)}</p><p className="whitespace-pre-wrap break-words">{m.text}</p></li>)}</ol>
        </div>
      )}
    </Sheet>
  )
}

export default function Reports() {
  const [limit, more] = useMore('reports')
  const { data, isError, error, refetch, isFetching } = api.useAdminChatsQuery({ limit }, { refetchOnMountOrArgChange: true })
  const [id, setId] = useState(null)
  const [open, setOpen] = useState(false)
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <Rows />
  if (!data.items.length) return <Empty title="No reported conversations">Conversations are private. One appears here only when someone in it reports it.</Empty>
  return (
    <div className="pt-4">
      <ul className="divide-y divide-line">
        {data.items.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
            <div className="min-w-0 flex-1 basis-60"><p className="font-semibold">{c.reports.at(-1).reason}</p><p className="text-sm text-ink-2">{c.owner?.name} and {c.guest?.name}, about "{c.title}"</p></div>
            <span className="text-sm text-ink-2">{plural(c.reports.length, 'report')}, {dateTime(c.reports.at(-1).at)}</span>
            <Button size="sm" look="outline" onClick={() => { setId(c.id); setOpen(true) }}>Read</Button>
          </li>
        ))}
      </ul>
      <ShowMore data={data} busy={isFetching} onClick={more} />
      <Reported id={id} open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
