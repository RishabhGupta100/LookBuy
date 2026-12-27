// In-browser stand-in for the Express API. Loaded only when VITE_API_URL is empty.
// Its routes, payloads and status codes are the contract the real backend has to meet.
import { AxiosError } from 'axios'
import { AMENITIES, PRODUCT_CATEGORIES, SPACE_CATEGORIES } from '../../lib/constants'
import { buildSeed } from './seed'

const KEY = 'lookbuy-demo-v3'
const OTP_MINUTES = 5
const RESEND_SECONDS = 30
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const uid = (p) => p + crypto.randomUUID().slice(0, 8)
const now = () => new Date().toISOString()

let db
try { db = JSON.parse(localStorage.getItem(KEY)) } catch { /* rebuilt below */ }
if (!db?.users) db = buildSeed()
const choices = (list) => list.map(({ value, label }) => ({ value, label, active: true }))
db.settings ??= { announcement: { text: '', on: false }, support: { email: '', phone: '' }, signupsOpen: true, productCategories: choices(PRODUCT_CATEGORIES), spaceCategories: choices(SPACE_CATEGORIES), amenities: AMENITIES }
db.settings.approval ??= { products: false, spaces: false }
db.logs ??= []
const log = (me, text) => db.logs.unshift({ id: uid('l'), by: me.name, text, at: now() })
const persist = () => {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* storage full: this session still works from memory */ }
}
const otps = new Map()

class Fail extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.body = { message, ...extra } }
}
const need = (cond, status, message, extra) => { if (!cond) throw new Fail(status, message, extra) }

async function hash(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const find = (list, id, what) => { const x = db[list].find((i) => i.id === id); need(x, 404, `We can't find that ${what}.`); return x }
const person = (id) => { const u = db.users.find((x) => x.id === id); return u && { id: u.id, name: u.name, university: u.university, createdAt: u.createdAt } }
const uniName = (id) => db.universities.find((u) => u.id === id)?.name ?? null
const isAdmin = (u) => u?.role === 'admin' || u?.role === 'superadmin'
// The address, the rejection reason and reports are for the owner and admins only.
const view = (l, me) => {
  const inside = isAdmin(me) || l.owner === me?.id
  return { ...l, address: inside ? l.address : undefined, reason: inside ? l.reason : undefined, reports: isAdmin(me) ? l.reports : undefined, ...(l.kind === 'spaces' && rating(l.id)), seller: person(l.owner), universityName: uniName(l.university) }
}
const other = (c, me) => (c.owner === me.id ? 'guest' : 'owner')
const notify = (user, section, text, link) => db.notifications.unshift({ id: uid('n'), user, section, text, link, read: false, at: now() })
const chatView = (c, me, admin) => {
  const u = db.users.find((x) => x.id === c[other(c, me)])
  const side = c.owner === me.id ? 'owner' : 'guest'
  const last = c.messages.at(-1)
  return {
    ...pick(c, ['id', 'kind', 'listing', 'title', 'photo']), university: db.products.find((p) => p.id === c.listing)?.university ?? null, role: side, other: person(u?.id), gone: u?.status !== 'active',
    blocked: !!me.blocked?.includes(u?.id), unread: c.unread[side], seen: c.unread[side === 'owner' ? 'guest' : 'owner'] === 0, last: last ? { text: last.text, mine: last.by === me.id, at: last.at } : null,
    ...(admin && { owner: person(c.owner), guest: person(c.guest), reports: c.reports }),
  }
}
const myChat = (c) => { U(c); const x = db.chats.find((k) => k.id === c.p[0] && [k.owner, k.guest].includes(c.me.id)); need(x, 404, "We can't find that conversation."); return x }
const mustTalk = (me, id) => {
  const u = db.users.find((x) => x.id === id)
  need(u?.status === 'active', 403, "This person isn't on LookBuy right now.")
  need(!me.blocked?.includes(id), 403, 'You blocked this person. Unblock them to write.')
  need(!u.blocked?.includes(me.id), 403, "You can't message this person.")
}
const say = (c, me, text) => {
  need(text?.trim(), 422, 'Write a message first.')
  mustTalk(me, c[other(c, me)])
  const m = { id: uid('m'), by: me.id, text: text.trim(), at: now() }
  c.messages.push(m)
  c.unread[other(c, me)] += 1
  return m
}
const rating = (id) => { const r = db.reviews.filter((x) => x.space === id); return { rating: r.length ? Math.round((r.reduce((n, x) => n + x.stars, 0) / r.length) * 10) / 10 : 0, reviewCount: r.length } }
const isOver = (b) => new Date(`${b.date}T00:00:00`).getTime() + (b.mode === 'daily' ? b.days * 24 : b.endHour) * 3600e3 <= Date.now()
const plainText = (s) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`
const uniSearch = (q, all) => {
  const words = plainText(q.q ?? '').trim().split(' ').filter(Boolean)
  const rows = db.universities.filter((u) => (all || u.active) && words.every((w) => plainText(`${u.name} ${u.alias ?? ''} ${u.city} ${u.state ?? ''}`).includes(` ${w}`))).map(uniView)
  return paged(rows.sort((a, b) => b.listings - a.listings || a.name.localeCompare(b.name)), q, (u) => u)
}
const paged = (rows, q, show) => ({ items: rows.slice(0, +(q.limit || 24)).map(show), total: rows.length })
const profile = (u) => ({ ...u, universityName: uniName(u.university) })

function sendOtp(email, purpose) {
  const prev = otps.get(email)
  const left = prev ? Math.ceil((prev.sentAt + RESEND_SECONDS * 1000 - Date.now()) / 1000) : 0
  need(left <= 0, 429, `Wait ${left} seconds before asking for another code.`)
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0')
  otps.set(email, { code, purpose, sentAt: Date.now(), expires: Date.now() + OTP_MINUTES * 60e3, tries: 0 })
  return { email, resendIn: RESEND_SECONDS, devCode: code }
}
function checkOtp(email, code, purpose) {
  const o = otps.get(email)
  need(o && o.purpose === purpose && o.expires > Date.now(), 400, 'This code has expired. Ask for a new one.')
  need(o.tries < 5, 429, 'Too many wrong tries. Ask for a new code.')
  o.tries += 1
  need(o.code === code, 400, "That code doesn't match. Check the email and try again.")
  otps.delete(email)
}
const session = (u) => {
  need(u.status === 'active', 403, `This account is ${u.status}. Write to support to get it reviewed.`)
  u.lastLogin = now()
  return { token: `demo.${u.id}`, user: profile(u) }
}

const has = (text, q) => text.toLowerCase().includes(q.trim().toLowerCase())
const SORTS = {
  new: (a, b) => b.createdAt.localeCompare(a.createdAt),
  low: (a, b) => cost(a) - cost(b),
  high: (a, b) => cost(b) - cost(a),
}
const cost = (l) => l.price ?? l.hourlyPrice ?? l.dailyPrice

function browse(kind, q, me) {
  const off = new Set(db.users.filter((u) => u.status !== 'active').map((u) => u.id))
  let r = db[kind].filter((l) => l.status === 'approved' && !l.sold && !off.has(l.owner))
  if (q.ids !== undefined) { const ids = String(q.ids).split(','); r = r.filter((l) => ids.includes(l.id)) }
  if (q.university) r = r.filter((l) => l.university === q.university)
  if (q.city) r = r.filter((l) => l.city === q.city)
  if (q.near) {
    const terms = String(q.near).split(',').map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2)
    if (terms.length) r = r.filter((l) => terms.some((t) => has(`${l.city ?? ''} ${l.area ?? ''}`, t)))
  }
  if (q.category) r = r.filter((l) => l.category === q.category)
  if (q.condition) r = r.filter((l) => q.condition.split(',').includes(l.condition))
  if (q.amenities) r = r.filter((l) => q.amenities.split(',').every((a) => l.amenities.includes(a)))
  if (q.capacity) r = r.filter((l) => l.capacity >= +q.capacity)
  if (q.mode === 'hourly') r = r.filter((l) => l.hourlyPrice)
  if (q.mode === 'daily') r = r.filter((l) => l.dailyPrice)
  const price = q.mode === 'daily' ? (l) => l.dailyPrice : cost
  if (q.min) r = r.filter((l) => price(l) >= +q.min)
  if (q.max) r = r.filter((l) => price(l) <= +q.max)
  if (q.q) r = r.filter((l) => has(`${l.title} ${l.description} ${l.area ?? ''} ${l.city ?? ''}`, q.q))
  return paged(r.sort(SORTS[q.sort] ?? SORTS.new), q, (l) => view(l, me))
}

const FIELDS = {
  products: ['title', 'category', 'condition', 'price', 'originalPrice', 'negotiable', 'description', 'pickup', 'photos', 'video', 'university'],
  spaces: ['title', 'category', 'city', 'area', 'address', 'hourlyPrice', 'dailyPrice', 'capacity', 'amenities', 'rules', 'openDays', 'openHour', 'closeHour', 'description', 'photos', 'video'],
}
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]))

function createListing(kind, me, b) {
  need(b.title?.trim() && b.category && b.photos?.length, 422, 'Add a title, a category and at least one photo.')
  const l = { id: uid(kind[0]), kind, ...pick(b, FIELDS[kind]), owner: me.id, status: db.settings.approval[kind] ? 'pending' : 'approved', reason: null, reports: [], createdAt: now(), ...(kind === 'products' && { sold: false }) }
  db[kind].push(l)
  return view(l, me)
}
function editListing(kind, me, id, b) {
  const l = find(kind, id, 'listing')
  need(l.owner === me.id || isAdmin(me), 403, "You can't edit this listing.")
  const changes = pick(b, FIELDS[kind])
  Object.assign(l, changes)
  if ('sold' in b) l.sold = b.sold
  if (Object.keys(changes).length && !isAdmin(me) && (l.status !== 'approved' || db.settings.approval[kind])) Object.assign(l, { status: 'pending', reason: null })
  return view(l, me)
}
function removeListing(kind, me, id) {
  const l = find(kind, id, 'listing')
  need(l.owner === me.id || isAdmin(me), 403, "You can't delete this listing.")
  db[kind] = db[kind].filter((x) => x !== l)
  if (kind === 'spaces') db.bookings.forEach((b) => { if (b.space === id && b.status !== 'declined') b.status = 'cancelled' })
  return { ok: true }
}

const overlaps = (a, b) => {
  const last = (x) => { const d = new Date(`${x.date}T12:00:00`); d.setDate(d.getDate() + Math.max(0, x.days - 1)); return d }
  const first = (x) => new Date(`${x.date}T12:00:00`)
  if (last(a) < first(b) || last(b) < first(a)) return false
  if (a.mode === 'daily' || b.mode === 'daily') return true
  return a.startHour < b.endHour && b.startHour < a.endHour
}
const bookingView = (b) => {
  const s = db.spaces.find((x) => x.id === b.space)
  const host = db.spaces.find((x) => x.id === b.space)?.owner
  return { ...b, host: person(host), over: isOver(b), canReview: b.status === 'confirmed' && isOver(b) && !!s && !db.reviews.some((r) => r.booking === b.id), space: s ? { id: s.id, title: s.title, photos: s.photos, city: s.city, area: s.area, address: b.status === 'confirmed' ? s.address : undefined } : { title: 'Removed space', photos: [] }, guestInfo: b.status === 'confirmed' ? { ...person(b.guest), phone: db.users.find((u) => u.id === b.guest)?.phone } : person(b.guest) }
}

const uniView = (u) => ({
  ...u,
  users: db.users.filter((x) => x.university === u.id).length,
  listings: db.products.filter((p) => p.university === u.id && p.status === 'approved' && !p.sold).length,
})

function stats() {
  const count = (l, s) => l.filter((x) => x.status === s).length
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d })
  const activity = [
    ...db.users.filter((u) => !isAdmin(u)).map((u) => ({ id: u.id, type: 'user', text: `${u.name} joined`, at: u.createdAt })),
    ...db.products.map((p) => ({ id: p.id, type: 'product', text: `${p.title} listed`, at: p.createdAt })),
    ...db.spaces.map((s) => ({ id: s.id, type: 'space', text: `${s.title} listed`, at: s.createdAt })),
    ...db.bookings.map((b) => ({ id: b.id, type: 'booking', text: `${person(b.guest)?.name} asked for ${db.spaces.find((s) => s.id === b.space)?.title ?? 'a space'}`, at: b.createdAt })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 7)
  return {
    users: db.users.length, activeUsers: count(db.users, 'active'), universities: db.universities.filter((u) => u.active).length,
    products: { total: db.products.length, pending: count(db.products, 'pending'), approved: count(db.products, 'approved'), rejected: count(db.products, 'rejected'), reported: db.products.filter((p) => p.reports.length).length },
    spaces: { total: db.spaces.length, pending: count(db.spaces, 'pending'), approved: count(db.spaces, 'approved'), rejected: count(db.spaces, 'rejected'), reported: db.spaces.filter((p) => p.reports.length).length },
    payments: { withdrawals: 0, problems: 0 },
    chats: { reported: db.chats.filter((c) => c.reports.length).length },
    bookings: { total: db.bookings.length, pending: count(db.bookings, 'pending'), confirmed: count(db.bookings, 'confirmed') },
    signups: days.map((d) => ({ date: d.toISOString(), count: db.users.filter((u) => new Date(u.createdAt).toDateString() === d.toDateString()).length })),
    activity,
  }
}

const U = (c) => need(c.me, 401, 'Log in to continue.')
const A = (c) => { U(c); need(isAdmin(c.me), 403, 'Only admins can do this.') }
const S = (c) => { A(c); need(c.me.role === 'superadmin', 403, 'Only a super admin can do this.') }
const KIND = '(products|spaces)'

const routes = [
  ['POST', '/auth/register', async ({ body: b }) => {
    need(db.settings.signupsOpen, 403, 'New sign-ups are paused right now. Please try again later.')
    const email = b.email.trim().toLowerCase()
    const old = db.users.find((u) => u.email === email)
    need(!old?.verified, 409, 'This email already has an account. Log in instead.')
    if (old) db.users = db.users.filter((u) => u !== old)
    const u = { id: uid('u'), name: b.name.trim(), email, phone: b.phone, university: b.university || null, role: 'user', status: 'active', verified: false, createdAt: now(), lastLogin: null }
    db.users.push(u)
    db.passwords[u.id] = await hash(b.password)
    return sendOtp(email, 'verify')
  }],
  ['POST', '/auth/login', async ({ body: b }) => {
    const u = db.users.find((x) => x.email === b.email.trim().toLowerCase())
    need(u && db.passwords[u.id] === (await hash(b.password)), 401, "Wrong email or password. Check both and try again.")
    if (!u.verified) return { needsOtp: true, ...sendOtp(u.email, 'verify') }
    return session(u)
  }],
  ['POST', '/auth/demo', ({ body: b }) => session(find('users', b.role === 'admin' ? 'admin' : 'demo', 'account'))],
  ['POST', '/auth/verify-otp', ({ body: b }) => {
    checkOtp(b.email, b.code, 'verify')
    const u = db.users.find((x) => x.email === b.email)
    u.verified = true
    return session(u)
  }],
  ['POST', '/auth/resend-otp', ({ body: b }) => sendOtp(b.email, b.purpose)],
  ['POST', '/auth/forgot', ({ body: b }) => {
    const email = b.email.trim().toLowerCase()
    const sent = sendOtp(email, 'reset')
    // Same answer whether or not the account exists, so emails can't be probed.
    return db.users.some((u) => u.email === email) ? sent : { ...sent, devCode: undefined }
  }],
  ['POST', '/auth/reset', async ({ body: b }) => {
    checkOtp(b.email, b.code, 'reset')
    const u = db.users.find((x) => x.email === b.email)
    need(u, 400, 'This code has expired. Ask for a new one.')
    db.passwords[u.id] = await hash(b.password)
    u.verified = true
    return session(u)
  }],
  ['GET', '/auth/me', (c) => { U(c); return profile(c.me) }],
  ['PATCH', '/auth/me', (c) => { U(c); Object.assign(c.me, pick(c.body, ['name', 'phone', 'university', 'emails'])); return profile(c.me) }],

  ['GET', '/settings', () => ({ ...db.settings, payments: { on: false, test: false }, announcement: db.settings.announcement.on ? { text: db.settings.announcement.text } : null })],
  ['GET', '/admin/settings', (c) => { S(c); return db.settings }],
  ['PATCH', '/admin/settings', (c) => {
    S(c)
    const next = { ...c.body }
    for (const [key, list] of [['productCategories', db.products], ['spaceCategories', db.spaces]]) {
      if (!next[key]) continue
      need(next[key].some((x) => x.active), 422, 'Keep at least one category visible.')
      const lost = db.settings[key].find((x) => !next[key].some((n) => n.value === x.value) && list.some((l) => l.category === x.value))
      need(!lost, 409, `"${lost?.label}" still has listings. Hide it instead of removing it.`)
      next[key] = next[key].map((x) => (x.value ? x : { ...x, value: uid('c') }))
    }
    need(!next.announcement?.on || next.announcement.text.trim(), 422, 'Write the notice before you switch it on.')
    Object.assign(db.settings, next)
    log(c.me, 'Changed settings')
    return db.settings
  }],
  ['GET', '/admin/team', (c) => { S(c); return db.users.filter(isAdmin).map(profile) }],
  ['POST', '/admin/team', (c) => {
    S(c)
    const u = db.users.find((x) => x.email === c.body.email.trim().toLowerCase() && x.verified)
    need(u, 404, 'No verified account uses that email. Ask them to sign up first.')
    need(u.id !== c.me.id, 400, "You can't change your own access.")
    u.role = c.body.role
    log(c.me, `Added ${u.name} to the team`)
    return profile(u)
  }],
  ['GET', '/admin/logs', (c) => { A(c); return paged(db.logs, c.q, (l) => l) }],
  ['GET', '/admin/system', (c) => { S(c); return { database: { ok: true, local: true }, email: { ok: false, source: null, from: null, name: 'LookBuy', keyEnd: null }, storage: { ok: false, source: null, account: '', bucket: '', publicUrl: '', keyEnd: null, secretEnd: null }, payments: { ok: false, source: null, test: false, key: '', secretEnd: null, webhookEnd: null, topups: false, webhookUrl: 'https://your-api.example.com/api/payments/webhook' } } }],
  // Demo data lives in the visitor's browser, which is no place for real keys.
  ['POST', '/admin/services/(email|storage|payments)', (c) => { S(c); need(false, 409, "This is demo mode without a server, so keys can't be saved.") }],

  // Paying needs a server, so demo mode only shows prices.
  ['GET', '/payments/wallet', (c) => { U(c); return { balance: 0, held: 0, on: false, test: false, canAdd: false, open: [], withdrawals: [], items: [], total: 0 } }],
  ['GET', '/admin/payments', (c) => { S(c); return { test: false, balance: 0, held: 0, withdrawals: [], problems: [], recent: [] } }],

  ['GET', '/universities', (c) => uniSearch(c.q)],
  ['GET', '/universities/([^/]+)/nearby', (c) => {
    const u = db.universities.find((x) => x.id === c.p[0] && x.active)
    need(u, 404, "We can't find that university.")
    const city = (u.city ?? '').toLowerCase()
    const state = (u.state ?? '').toLowerCase()
    const rows = db.universities.filter((x) => x.active && x.id !== u.id).map((x) => {
      const n = uniView(x).listings
      if (!n) return null
      const scope = city && (x.city ?? '').toLowerCase() === city ? 'city' : state && (x.state ?? '').toLowerCase() === state ? 'state' : 'popular'
      const rank = scope === 'city' ? 2 : scope === 'state' ? 1 : 0
      return { ...uniView(x), scope, rank }
    }).filter(Boolean).sort((a, b) => b.rank - a.rank || b.listings - a.listings || a.name.localeCompare(b.name)).slice(0, 6)
    return { items: rows.map(({ rank, ...item }) => item) }
  }],
  ['POST', '/universities/([^/]+)/alerts', (c) => {
    const u = db.universities.find((x) => x.id === c.p[0] && x.active)
    need(u, 404, "We can't find that university.")
    const email = (c.me?.email ?? c.body?.email ?? '').trim().toLowerCase()
    need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 422, 'Enter a valid email address.')
    db.alerts ??= []
    if (!db.alerts.some((a) => a.university === u.id && a.email === email)) db.alerts.push({ university: u.id, email, user: c.me?.id ?? null })
    return { ok: true, email }
  }],
  ['GET', '/universities/([^/]+)', (c) => { const u = db.universities.find((x) => x.id === c.p[0] && x.active); need(u, 404, "We can't find that university."); return uniView(u) }],

  ['GET', '/me/counts', (c) => {
    U(c)
    const unread = (kind) => db.chats.filter((x) => x.kind === kind && ((x.owner === c.me.id && x.unread.owner) || (x.guest === c.me.id && x.unread.guest))).length
    const news = (section) => db.notifications.filter((n) => n.user === c.me.id && n.section === section && !n.read).length
    const mine = db.spaces.filter((s) => s.owner === c.me.id).map((s) => s.id)
    return { campus: { messages: unread('products'), notifications: news('campus') }, spaces: { messages: unread('spaces'), notifications: news('spaces'), requests: db.bookings.filter((b) => mine.includes(b.space) && b.status === 'pending').length }, wallet: false }
  }],
  ['GET', '/me/notifications', (c) => { U(c); return paged(db.notifications.filter((n) => n.user === c.me.id && n.section === c.q.section), c.q, (n) => pick(n, ['id', 'text', 'link', 'read', 'at'])) }],
  ['POST', '/me/notifications/read', (c) => { U(c); db.notifications.forEach((n) => { if (n.user === c.me.id && n.section === c.body.section) n.read = true }); return { ok: true } }],
  ['GET', '/me/saved', (c) => { U(c); return c.me.saved ?? { products: [], spaces: [] } }],
  ['PUT', '/me/saved', (c) => { U(c); c.me.saved = pick(c.body, ['products', 'spaces']); return c.me.saved }],
  ['POST', '/me/password', async (c) => {
    U(c)
    // The two demo people have no password, so any current one is accepted for them.
    need(!db.passwords[c.me.id] || db.passwords[c.me.id] === (await hash(c.body.current)), 403, "Your current password isn't right.")
    need(c.body.password?.length >= 8, 422, 'Use at least 8 characters.')
    db.passwords[c.me.id] = await hash(c.body.password)
    return { token: `demo.${c.me.id}` }
  }],
  ['POST', '/me/delete', async (c) => {
    U(c)
    need(db.passwords[c.me.id] === (await hash(c.body.password)), 403, "That password isn't right.")
    const id = c.me.id
    db.products = db.products.filter((p) => p.owner !== id)
    const mine = db.spaces.filter((s) => s.owner === id).map((s) => s.id)
    db.spaces = db.spaces.filter((s) => s.owner !== id)
    db.bookings.forEach((b) => { if ((b.guest === id || mine.includes(b.space)) && ['pending', 'confirmed'].includes(b.status) && !isOver(b)) b.status = 'cancelled' })
    Object.assign(c.me, { name: 'Deleted user', email: `deleted-${id}`, phone: '-', status: 'deleted', university: null })
    return { ok: true }
  }],
  ['GET', '/people/([^/]+)', (c) => {
    const u = db.users.find((x) => x.id === c.p[0] && x.status === 'active')
    need(u, 404, "This person isn't on LookBuy any more.")
    const live = (k) => db[k].filter((l) => l.owner === u.id && l.status === 'approved' && !l.sold).sort(SORTS.new).map((l) => view(l, c.me))
    const spaces = live('spaces')
    const r = db.reviews.filter((x) => spaces.some((s) => s.id === x.space))
    return { id: u.id, name: u.name, createdAt: u.createdAt, universityName: uniName(u.university), rating: r.length ? r.reduce((n, x) => n + x.stars, 0) / r.length : null, reviewCount: r.length, products: live('products'), spaces }
  }],

  ['GET', '/chats', (c) => {
    U(c)
    const kind = c.q.section === 'spaces' ? 'spaces' : 'products'
    return paged(db.chats.filter((x) => x.kind === kind && [x.owner, x.guest].includes(c.me.id)).sort((a, b) => b.messages.at(-1).at.localeCompare(a.messages.at(-1).at)), c.q, (x) => chatView(x, c.me))
  }],
  ['POST', '/chats', (c) => {
    U(c)
    const { kind, listing, text, guest } = c.body
    const l = find(kind, listing, 'listing')
    const owns = l.owner === c.me.id
    need(!owns || (guest && db.bookings.some((b) => b.space === l.id && b.guest === guest)), 400, 'This is your own listing.')
    const who = owns ? guest : c.me.id
    let x = db.chats.find((k) => k.listing === l.id && k.guest === who)
    const made = !x
    x ??= { id: uid('c'), kind, listing: l.id, title: l.title, photo: l.photos[0] ?? null, owner: l.owner, guest: who, reports: [], unread: { owner: 0, guest: 0 }, messages: [] }
    say(x, c.me, text)
    if (made) db.chats.push(x)
    return { id: x.id }
  }],
  ['GET', '/chats/([^/]+)', (c) => {
    const x = myChat(c)
    const end = c.q.before ? x.messages.findIndex((m) => m.id === c.q.before) : x.messages.length
    return { ...chatView(x, c.me), messages: x.messages.slice(Math.max(0, end - 40), end), more: end > 40 }
  }],
  ['POST', '/chats/([^/]+)/messages', (c) => say(myChat(c), c.me, c.body.text)],
  ['POST', '/chats/([^/]+)/read', (c) => { const x = myChat(c); x.unread[x.owner === c.me.id ? 'owner' : 'guest'] = 0; return { ok: true } }],
  ['POST', '/chats/([^/]+)/block', (c) => { const id = ((x) => x[other(x, c.me)])(myChat(c)); c.me.blocked = (c.me.blocked ?? []).filter((x) => x !== id).concat(c.body.blocked ? id : []); return { ok: true } }],
  ['POST', '/chats/([^/]+)/report', (c) => { const x = myChat(c); if (!x.reports.some((r) => r.by === c.me.id)) x.reports.push({ reason: c.body.reason, by: c.me.id, at: now() }); return { ok: true } }],
  ['GET', '/admin/chats', (c) => { A(c); return paged(db.chats.filter((x) => x.reports.length), c.q, (x) => chatView(x, c.me, true)) }],
  ['GET', '/admin/chats/([^/]+)', (c) => { A(c); const x = db.chats.find((k) => k.id === c.p[0] && k.reports.length); need(x, 404, 'There is no open report for that conversation.'); log(c.me, `Read a reported conversation about "${x.title}"`); return { ...chatView(x, c.me, true), messages: x.messages } }],
  ['POST', '/admin/chats/([^/]+)/clear', (c) => { A(c); const x = find('chats', c.p[0], 'conversation'); x.reports = []; log(c.me, `Closed the report on a conversation about "${x.title}"`); return { ok: true } }],
  ['DELETE', '/admin/reviews/([^/]+)', (c) => { A(c); db.reviews = db.reviews.filter((x) => x.id !== c.p[0]); log(c.me, 'Removed a review'); return { ok: true } }],
  ['GET', '/spaces/([^/]+)/reviews', (c) => paged(db.reviews.filter((x) => x.space === c.p[0]).sort((a, b) => b.at.localeCompare(a.at)), c.q, (x) => ({ ...pick(x, ['id', 'stars', 'text', 'at']), by: person(x.by)?.name ?? 'Deleted user' }))],
  ['POST', '/bookings/([^/]+)/review', (c) => {
    U(c)
    const b = find('bookings', c.p[0], 'booking')
    need(b.guest === c.me.id, 404, "We can't find that booking.")
    need(b.status === 'confirmed' && isOver(b), 409, 'You can review a space after your booking has ended.')
    need(!db.reviews.some((x) => x.booking === b.id), 409, 'You already reviewed this booking.')
    const s = find('spaces', b.space, 'space')
    db.reviews.push({ id: uid('r'), booking: b.id, space: b.space, by: c.me.id, stars: c.body.stars, text: c.body.text ?? '', at: now() })
    notify(s.owner, 'spaces', `${c.me.name} reviewed "${s.title}".`, `/spaces/${s.id}`)
    return bookingView(b)
  }],
  ['GET', '/me/listings', (c) => { U(c); const mine = (k) => db[k].filter((l) => l.owner === c.me.id).sort(SORTS.new).map((l) => view(l, c.me)); return { products: mine('products'), spaces: mine('spaces') } }],

  ['GET', '/products/([^/]+)/contact', (c) => {
    U(c)
    const p = find('products', c.p[0], 'item')
    const u = db.users.find((x) => x.id === p.owner)
    return { name: u.name, phone: u.phone, email: u.email }
  }],
  ['GET', '/spaces/([^/]+)/availability', (c) => db.bookings.filter((b) => b.space === c.p[0] && b.status === 'confirmed').map((b) => pick(b, ['mode', 'date', 'days', 'startHour', 'endHour']))],
  ['POST', `/${KIND}/([^/]+)/report`, (c) => {
    U(c)
    const l = find(c.p[0], c.p[1], 'listing')
    if (l.reports.some((x) => x.by === c.me.id)) return { ok: true }
    l.reports.push({ reason: c.body.reason, at: now(), by: c.me.id })
    if (l.reports.length % 3 === 0 && l.status === 'approved') {
      l.status = 'pending'
      notify(l.owner, l.kind === 'spaces' ? 'spaces' : 'campus', `"${l.title}" is hidden while we check reports about it.`, l.kind === 'spaces' ? '/account/spaces' : '/account/items')
    }
    return { ok: true }
  }],
  ['GET', `/${KIND}`, (c) => browse(c.p[0], c.q, c.me)],
  ['GET', '/spaces/cities', () => [...new Set(db.spaces.filter((s) => s.status === 'approved').map((s) => s.city))].sort()],
  ['GET', `/${KIND}/([^/]+)`, (c) => {
    const l = find(c.p[0], c.p[1], 'listing')
    need(l.status === 'approved' || l.owner === c.me?.id || isAdmin(c.me), 404, "This listing isn't available.")
    return view(l, c.me)
  }],
  ['POST', `/${KIND}`, (c) => { U(c); return createListing(c.p[0], c.me, c.body) }],
  ['PATCH', `/${KIND}/([^/]+)`, (c) => { U(c); return editListing(c.p[0], c.me, c.p[1], c.body) }],
  ['DELETE', `/${KIND}/([^/]+)`, (c) => { U(c); return removeListing(c.p[0], c.me, c.p[1]) }],

  ['POST', '/bookings', (c) => {
    U(c)
    const s = find('spaces', c.body.space, 'space')
    const b = { ...pick(c.body, ['space', 'mode', 'date', 'startHour', 'endHour', 'guests', 'note']), days: c.body.mode === 'daily' ? c.body.days : 0 }
    need(s.owner !== c.me.id, 400, 'This is your own space.')
    need(b.guests >= 1 && b.guests <= s.capacity, 422, `This space fits up to ${s.capacity} people.`)
    need(!db.bookings.some((x) => x.space === s.id && x.status === 'confirmed' && overlaps(x, b)), 409, 'Someone just booked that time. Pick another slot.')
    const total = b.mode === 'daily' ? s.dailyPrice * b.days : s.hourlyPrice * (b.endHour - b.startHour)
    const row = { id: uid('b'), ...b, guest: c.me.id, total, status: 'pending', createdAt: now() }
    db.bookings.push(row)
    notify(s.owner, 'spaces', `${c.me.name} asked to book "${s.title}".`, '/account/requests')
    return bookingView(row)
  }],
  ['GET', '/bookings/mine', (c) => { U(c); return db.bookings.filter((b) => b.guest === c.me.id).sort(SORTS.new).map(bookingView) }],
  ['GET', '/bookings/requests', (c) => { U(c); const mine = db.spaces.filter((s) => s.owner === c.me.id).map((s) => s.id); return db.bookings.filter((b) => mine.includes(b.space)).sort(SORTS.new).map(bookingView) }],
  ['PATCH', '/bookings/([^/]+)', (c) => {
    U(c)
    const b = find('bookings', c.p[0], 'booking')
    const host = db.spaces.find((s) => s.id === b.space)?.owner === c.me.id
    const { status } = c.body
    need(status === 'cancelled' ? b.guest === c.me.id || host || isAdmin(c.me) : host && b.status === 'pending', 403, "You can't change this booking.")
    if (status === 'confirmed') need(!db.bookings.some((x) => x !== b && x.space === b.space && x.status === 'confirmed' && overlaps(x, b)), 409, 'This overlaps a booking you already confirmed.')
    b.status = status
    const title = find('spaces', b.space, 'space').title
    if (host) notify(b.guest, 'spaces', status === 'confirmed' ? `Your booking for "${title}" is confirmed. The address is in your bookings.` : status === 'declined' ? `The owner declined your request for "${title}".` : `Your booking for "${title}" was cancelled.`, '/account/bookings')
    return bookingView(b)
  }],

  ['GET', '/admin/stats', (c) => { A(c); return stats() }],
  ['GET', `/admin/${KIND}`, (c) => {
    A(c)
    let r = db[c.p[0]]
    if (c.q.status === 'reported') r = r.filter((l) => l.reports.length)
    else if (c.q.status) r = r.filter((l) => l.status === c.q.status)
    if (c.q.q) r = r.filter((l) => has(`${l.title} ${person(l.owner)?.name}`, c.q.q))
    return paged([...r].sort(SORTS.new), c.q, (l) => view(l, c.me))
  }],
  ['PATCH', `/admin/${KIND}/([^/]+)`, (c) => {
    A(c)
    const l = find(c.p[0], c.p[1], 'listing')
    if (c.body.clearReports) l.reports = []
    if (c.body.status) {
      need(c.body.status !== 'rejected' || c.body.reason?.trim(), 422, 'Tell the owner why you are rejecting this.')
      Object.assign(l, { status: c.body.status, reason: c.body.reason ?? null })
      if (l.owner !== c.me.id) { const s = l.kind === 'spaces'; notify(l.owner, s ? 'spaces' : 'campus', l.status === 'approved' ? `"${l.title}" is live.` : `"${l.title}" needs a change: ${l.reason}`, l.status !== 'approved' ? (s ? '/account/spaces' : '/account/items') : s ? `/spaces/${l.id}` : `/campus/${l.university}/${l.id}`) }
      log(c.me, `${c.body.status === 'approved' ? 'Approved' : 'Rejected'} "${l.title}"`)
    }
    return view(l, c.me)
  }],
  ['GET', '/admin/users', (c) => {
    A(c)
    const rows = db.users
      .filter((u) => u.status !== 'deleted' && (!c.q.status || u.status === c.q.status) && (!c.q.university || u.university === c.q.university) && (!c.q.q || has(`${u.name} ${u.email} ${u.phone}`, c.q.q)))
      .sort(SORTS.new)
    return paged(rows, c.q, profile)
  }],
  ['GET', '/admin/users/([^/]+)', (c) => {
    A(c)
    const u = find('users', c.p[0], 'user')
    const own = (k) => db[k].filter((l) => l.owner === u.id).sort(SORTS.new).map((l) => view(l, c.me))
    return { ...profile(u), products: own('products'), spaces: own('spaces'), bookings: db.bookings.filter((b) => b.guest === u.id).length }
  }],
  ['PATCH', '/admin/users/([^/]+)', (c) => {
    A(c)
    const u = find('users', c.p[0], 'user')
    need(u.id !== c.me.id, 400, "You can't change your own access.")
    need(c.me.role === 'superadmin' || (!isAdmin(u) && !c.body.role), 403, 'Only a super admin can do this.')
    Object.assign(u, pick(c.body, ['status', 'role']))
    log(c.me, `Changed ${u.name} to ${c.body.status ?? c.body.role}`)
    return profile(u)
  }],
  ['GET', '/admin/universities', (c) => { A(c); return uniSearch(c.q, true) }],
  ['POST', '/admin/universities', (c) => { A(c); need(c.body.name?.trim() && c.body.city?.trim(), 422, 'Add a name and a city.'); const u = { id: uid('uni'), name: c.body.name.trim(), city: c.body.city.trim(), state: c.body.state ?? '', active: true }; db.universities.push(u); return uniView(u) }],
  ['PATCH', '/admin/universities/([^/]+)', (c) => { A(c); const u = find('universities', c.p[0], 'university'); Object.assign(u, pick(c.body, ['name', 'city', 'state', 'active'])); return uniView(u) }],
  ['DELETE', '/admin/universities/([^/]+)', (c) => {
    A(c)
    const u = uniView(find('universities', c.p[0], 'university'))
    need(!u.users && !db.products.some((p) => p.university === u.id), 409, 'This university has users or listings. Deactivate it instead.')
    db.universities = db.universities.filter((x) => x.id !== u.id)
    return { ok: true }
  }],
  ['GET', '/admin/bookings', (c) => { A(c); return paged(db.bookings.filter((b) => !c.q.status || b.status === c.q.status).sort(SORTS.new), c.q, bookingView) }],
].map(([m, path, run]) => [m, new RegExp(`^${path}$`), run])

export async function mockAdapter(config) {
  await wait(90)
  const method = (config.method || 'get').toUpperCase()
  const path = config.url.replace(/^\/api/, '')
  const auth = String(config.headers.get?.('Authorization') ?? config.headers.Authorization ?? '')
  const me = db.users.find((u) => auth === `Bearer demo.${u.id}` && u.status === 'active')
  const reply = (status, data) => ({ data, status, statusText: '', headers: {}, config, request: null })
  try {
    for (const [m, re, run] of routes) {
      const hit = m === method && path.match(re)
      if (!hit) continue
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data ?? {}
      const out = await run({ me, body, q: config.params ?? {}, p: hit.slice(1) })
      if (method !== 'GET') persist()
      return reply(200, structuredClone(out))
    }
    throw new Fail(404, 'Not found')
  } catch (e) {
    if (!(e instanceof Fail)) throw e
    throw new AxiosError(e.message, 'ERR_BAD_REQUEST', config, null, reply(e.status, e.body))
  }
}
