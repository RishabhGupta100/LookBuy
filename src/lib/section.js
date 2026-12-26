import { useSelector } from 'react-redux'
import { useLocation } from 'react-router-dom'
import { useMe } from '../store'

/** LookBuy is two sites with one account. These describe each one. */
export const SECTIONS = {
  campus: { name: 'Campus', kind: 'products', add: '/sell', addLabel: 'Sell an item', addShort: 'Sell', mine: '/account/items', other: 'spaces' },
  spaces: { name: 'Spaces', kind: 'spaces', add: '/spaces/new', addLabel: 'List a space', addShort: 'List', mine: '/account/spaces', other: 'campus' },
}
/** Pages that belong to one section. Everything else (account, messages, saved) follows the section you are in. */
export const sectionOfPath = (path) => (/^\/(campus|sell)(\/|$)/.test(path) || path === '/account/items' ? 'campus' : /^\/spaces(\/|$)/.test(path) || /^\/account\/(bookings|requests|spaces)$/.test(path) ? 'spaces' : null)

export function useSection() {
  const { pathname } = useLocation()
  const stored = useSelector((s) => s.session.section)
  return sectionOfPath(pathname) ?? stored
}
/** Where each section starts. Campus opens at your own university once you have one. */
export function useSectionHome() {
  const picked = useSelector((s) => s.session.university)
  const { me } = useMe()
  const uni = picked ?? me?.university
  return (section) => (section === 'spaces' ? '/spaces' : uni ? `/campus/${uni}` : '/campus')
}
