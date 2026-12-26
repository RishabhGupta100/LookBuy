import { api } from '../../api/endpoints'
import { Empty, LoadError, Rows, ShowMore } from '../../components/ui'
import { dateTime } from '../../lib/format'
import { useMore } from '../../lib/hooks'

export default function Logs() {
  const [limit, more] = useMore('logs', 40)
  const { data, isError, error, refetch, isFetching } = api.useAdminLogsQuery({ limit }, { refetchOnMountOrArgChange: true })
  if (isError) return <LoadError error={error} retry={refetch} />
  if (!data) return <Rows />
  if (!data.items.length) return <Empty title="Nothing yet">Approvals, blocks, setting changes and other admin actions are recorded here.</Empty>
  return (
    <div className="pt-4">
      <ul className="divide-y divide-line">
        {data.items.map((l) => (
          <li key={l.id} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-3.5">
            <span className="min-w-0 break-words">{l.text}</span>
            <span className="text-sm text-ink-2">{l.by}, {dateTime(l.at)}</span>
          </li>
        ))}
      </ul>
      <ShowMore data={data} busy={isFetching} onClick={more} />
    </div>
  )
}
