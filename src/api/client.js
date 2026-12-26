import axios from 'axios'

export const IS_DEMO = !import.meta.env.VITE_API_URL
const TOKEN = 'lookbuy-token'

export const token = {
  get: () => localStorage.getItem(TOKEN),
  set: (t) => (t ? localStorage.setItem(TOKEN, t) : localStorage.removeItem(TOKEN)),
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 70000, // a sleeping Render server can take about a minute to wake up
  // In demo mode requests are answered in the browser. Same URLs, same payloads as the real API.
  ...(IS_DEMO && { adapter: async (config) => (await import('./mock/index.js')).mockAdapter(config) }),
})

http.interceptors.request.use((config) => {
  const t = token.get()
  if (t) config.headers.Authorization = `Bearer ${t}`
  return config
})

export const errorText = (e) =>
  e?.data?.message || (e?.status ? 'Something went wrong on our side. Try again in a minute.' : "Can't reach LookBuy. Check your connection and try again.")
