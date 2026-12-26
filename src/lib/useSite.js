import { useMemo } from 'react'
import { api } from '../api/endpoints'
import { AMENITIES, PRODUCT_CATEGORIES, SPACE_CATEGORIES } from './constants'

const on = (list) => list.map((c) => ({ ...c, active: true }))
const DEFAULTS = { announcement: null, support: { email: '', phone: '' }, signupsOpen: true, approval: { products: false, spaces: false }, payments: { on: false, test: false }, productCategories: on(PRODUCT_CATEGORIES), spaceCategories: on(SPACE_CATEGORIES), amenities: AMENITIES }

/** Site settings chosen in the admin panel. Uses the built-in defaults until they load, so nothing waits on them. */
export function useSite() {
  const { data } = api.useSettingsQuery()
  return data ?? DEFAULTS
}
/** `all` is for naming existing listings, `shown` for menus. Hidden categories are only in `all`. */
export function useCategories(kind) {
  const all = useSite()[kind === 'spaces' ? 'spaceCategories' : 'productCategories']
  return useMemo(() => ({ all, shown: all.filter((c) => c.active) }), [all])
}
