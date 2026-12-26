import { useParams } from 'react-router-dom'
import { api } from '../../api/endpoints'
import { Tabs } from '../../components/ui'
import { useMeta } from '../../lib/hooks'
import { useMe } from '../../store'
import Bookings from './Bookings'
import Logs from './Logs'
import Overview from './Overview'
import Payments from './Payments'
import Reports from './Reports'
import Review from './Review'
import Settings from './Settings'
import Team from './Team'
import Universities from './Universities'
import Users from './Users'

const VIEWS = {
  overview: <Overview />, products: <Review key="products" kind="products" />, spaces: <Review key="spaces" kind="spaces" />,
  users: <Users />, universities: <Universities />, bookings: <Bookings />, reports: <Reports />, log: <Logs />,
}
const BOSS_VIEWS = { payments: <Payments />, team: <Team />, settings: <Settings /> }
export default function Admin() {
  const { tab = 'overview' } = useParams()
  const { me } = useMe()
  const boss = me.role === 'superadmin'
  const { data } = api.useAdminStatsQuery()
  useMeta('Admin')
  const items = [['overview', 'Overview'], ['products', 'Items', data?.products.pending], ['spaces', 'Spaces', data?.spaces.pending], ['users', 'Users'], ['universities', 'Universities'], ['bookings', 'Bookings'], ['reports', 'Reported chats', data?.chats?.reported], ['log', 'Activity log'], ...(boss ? [['payments', 'Payments', (data?.payments?.withdrawals ?? 0) + (data?.payments?.problems ?? 0)], ['team', 'Team'], ['settings', 'Settings']] : [])]
    .map(([value, label, count]) => ({ value, label, count, to: value === 'overview' ? '/admin' : `/admin/${value}` }))
  return (
    <div className="wrap pt-8 md:pt-10">
      <h1 className="text-2xl">Admin</h1>
      <Tabs label="Admin sections" items={items} value={tab} className="mt-3 border-b border-line" />
      {VIEWS[tab] || (boss && BOSS_VIEWS[tab]) || VIEWS.overview}
    </div>
  )
}
