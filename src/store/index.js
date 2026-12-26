import { configureStore, createSlice } from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query'
import { useSelector } from 'react-redux'
import { api } from '../api/endpoints'
import { token } from '../api/client'

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

const session = createSlice({
  name: 'session',
  initialState: { signedIn: !!token.get(), university: read('lookbuy-uni', null), section: read('lookbuy-section', null) },
  reducers: {
    signedIn: (s) => { s.signedIn = true },
    signedOut: (s) => { s.signedIn = false },
    pickUniversity: (s, a) => { s.university = a.payload },
    setSection: (s, a) => { s.section = a.payload },
  },
})

const saved = createSlice({
  name: 'saved',
  initialState: read('lookbuy-saved', { products: [], spaces: [] }),
  reducers: {
    setSaved: (_s, a) => a.payload,
    toggleSaved(s, { payload: { kind, id } }) {
      s[kind] = s[kind].includes(id) ? s[kind].filter((x) => x !== id) : [id, ...s[kind]]
    },
  },
})

let toastId = 0
const toasts = createSlice({
  name: 'toasts',
  initialState: [],
  reducers: {
    toast: {
      prepare: (text, tone = 'ok') => ({ payload: { id: ++toastId, text, tone } }),
      reducer: (s, a) => [...s, a.payload].slice(-3),
    },
    dismissToast: (s, a) => s.filter((t) => t.id !== a.payload),
  },
})

export const store = configureStore({
  reducer: { session: session.reducer, saved: saved.reducer, toasts: toasts.reducer, [api.reducerPath]: api.reducer },
  middleware: (get) => get().concat(api.middleware),
})

setupListeners(store.dispatch)

let last = store.getState()
store.subscribe(() => {
  const s = store.getState()
  if (s.saved !== last.saved) localStorage.setItem('lookbuy-saved', JSON.stringify(s.saved))
  if (s.session.university !== last.session.university) localStorage.setItem('lookbuy-uni', JSON.stringify(s.session.university))
  if (s.session.section !== last.session.section) localStorage.setItem('lookbuy-section', JSON.stringify(s.session.section))
  last = s
})

export const { signedIn, signedOut, pickUniversity, setSection } = session.actions
export const { toggleSaved, setSaved } = saved.actions
export const { toast, dismissToast } = toasts.actions

export const signIn = (t) => (dispatch) => {
  token.set(t)
  dispatch(api.util.resetApiState())
  dispatch(signedIn())
}
export const signOut = () => (dispatch) => {
  token.set(null)
  dispatch(signedOut())
  dispatch(setSaved({ products: [], spaces: [] })) // they are kept with the account
  dispatch(api.util.resetApiState())
}

/** Current user, or null. `loading` is true only while a stored session is being checked. */
export function useMe() {
  const on = useSelector((s) => s.session.signedIn)
  const { data, isLoading, isError } = api.useMeQuery(undefined, { skip: !on })
  return { me: on && data ? data : null, loading: on && isLoading, failed: isError }
}
