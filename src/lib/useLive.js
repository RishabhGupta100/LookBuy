import { useEffect, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { api } from '../api/endpoints'
import { http, IS_DEMO, token } from '../api/client'
import { setSaved } from '../store'

/**
 * Keeps one connection to the server open while signed in and refreshes whatever it says has changed.
 * A tab left in the background lets go of it after a minute, so many open tabs don't use up the browser's
 * connections, and catches up when you come back.
 * It uses fetch, not EventSource, because EventSource can't send the login token in a header.
 */
export function useLive(userId) {
  const dispatch = useDispatch()
  useEffect(() => {
    if (!userId || IS_DEMO) return
    let stop
    let idle
    let wait = 1000
    let first = true
    const refresh = (...tags) => dispatch(api.util.invalidateTags(tags))
    const handle = (e) => {
      if (e.type === 'hello') { wait = 1000; if (!first) refresh('Chats', 'Chat', 'Counts', 'News', 'Wallet'); first = false }
      if (e.type === 'message' || e.type === 'read') refresh('Chats', { type: 'Chat', id: e.chat }, 'Counts')
      if (e.type === 'notification') refresh('News', 'Counts', 'Bookings', 'Products', 'Spaces', 'Wallet')
    }
    const run = async ({ signal }) => {
      while (!signal.aborted) {
        try {
          const res = await fetch(`${http.defaults.baseURL}/me/events`, { headers: { Authorization: `Bearer ${token.get()}` }, signal })
          if (res.status === 401) return
          if (!res.ok) throw new Error('stream')
          const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
          let text = ''
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            text += value
            const parts = text.split('\n\n')
            text = parts.pop()
            parts.filter((p) => p.startsWith('data: ')).forEach((p) => handle(JSON.parse(p.slice(6))))
          }
        } catch { /* offline or restarting: try again below */ }
        if (signal.aborted) return
        await new Promise((r) => setTimeout(r, wait))
        wait = Math.min(wait * 2, 30000)
      }
    }
    const leave = () => { clearTimeout(idle); stop?.abort(); stop = null }
    const follow = () => {
      clearTimeout(idle)
      if (document.hidden) idle = setTimeout(leave, 60000)
      else if (!stop) { stop = new AbortController(); run(stop) }
    }
    follow()
    document.addEventListener('visibilitychange', follow)
    // Browsers keep a left page ready for the Back button, connection included. Six of those would block the site.
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', follow)
    return () => {
      document.removeEventListener('visibilitychange', follow)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', follow)
      leave()
    }
  }, [userId, dispatch])
}

const OWNER = 'lookbuy-saved-owner'
/** Hearts live in the browser until you sign in; then they join your account and follow you to other devices. */
export function useSavedSync(userId) {
  const dispatch = useDispatch()
  const saved = useSelector((s) => s.saved)
  const latest = useRef(saved)
  const synced = useRef(null)
  latest.current = saved
  useEffect(() => {
    synced.current = null
    if (!userId) return
    let on = true
    http.get('/me/saved').then(({ data }) => {
      if (!on) return
      const known = localStorage.getItem(OWNER) === userId
      const join = (k) => (known ? data[k] : [...new Set([...latest.current[k], ...data[k]])])
      const next = { products: join('products'), spaces: join('spaces') }
      localStorage.setItem(OWNER, userId)
      synced.current = JSON.stringify(known ? next : data)
      dispatch(setSaved(next))
    }).catch(() => { /* keeps the local copy; tried again on the next visit */ })
    return () => { on = false }
  }, [userId, dispatch])
  useEffect(() => {
    if (!userId || synced.current === null || JSON.stringify(saved) === synced.current) return
    const t = setTimeout(() => http.put('/me/saved', saved).then(() => { synced.current = JSON.stringify(saved) }).catch(() => {}), 500)
    return () => clearTimeout(t)
  }, [saved, userId])
}
