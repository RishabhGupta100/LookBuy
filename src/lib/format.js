const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
export const money = (n) => inr.format(n || 0)

export const spacePrice = (s) =>
  s.hourlyPrice ? { amount: money(s.hourlyPrice), unit: 'hour' } : { amount: money(s.dailyPrice), unit: 'day' }

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`

export function ago(date) {
  const mins = Math.max(0, (Date.now() - new Date(date)) / 60000)
  if (mins < 60) return 'Just now'
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`
  const days = Math.floor(mins / 1440)
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days} days ago`
  return shortDate(date)
}

export const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const dayDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Never')

export const hour = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`

/** Local calendar date as YYYY-MM-DD (toISOString would shift the day in IST). */
export function isoDay(d) {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export const fromIso = (s) => new Date(`${s}T00:00:00`)
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

export const initials = (name = '') => name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()

export function bookingWhen(b) {
  if (b.mode === 'daily') {
    const end = addDays(fromIso(b.date), b.days - 1)
    return b.days === 1 ? dayDate(fromIso(b.date)) : `${dayDate(fromIso(b.date))} to ${dayDate(end)}`
  }
  return `${dayDate(fromIso(b.date))}, ${hour(b.startHour)} to ${hour(b.endHour)}`
}

/** Unsplash resizes on the fly; anything else (R2, data URLs) is returned untouched. */
export function sized(url, w) {
  return url?.includes('images.unsplash.com') ? `${url}?w=${w}&q=70&auto=format&fit=crop` : url
}

export const clock = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
/** Today, Yesterday, or the date: used to split a conversation by day. */
export function dayLabel(d) {
  const day = isoDay(d)
  return day === isoDay(new Date()) ? 'Today' : day === isoDay(addDays(new Date(), -1)) ? 'Yesterday' : dayDate(d)
}
export const chatTime = (d) => (dayLabel(d) === 'Today' ? clock(d) : dayLabel(d) === 'Yesterday' ? 'Yesterday' : new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }))
