import { createApi } from '@reduxjs/toolkit/query/react'
import { http } from './client'

const axiosBaseQuery = async (arg) => {
  const { url, method = 'GET', body, params } = typeof arg === 'string' ? { url: arg } : arg
  try {
    const res = await http({ url, method, data: body, params })
    return { data: res.data }
  } catch (e) {
    return { error: { status: e.response?.status, data: e.response?.data } }
  }
}

const post = (url) => (body) => ({ url, method: 'POST', body })
const patch = (base) => ({ id, ...body }) => ({ url: `${base}/${id}`, method: 'PATCH', body })
const remove = (base) => (id) => ({ url: `${base}/${id}`, method: 'DELETE' })
const list = (url) => (params) => ({ url, params: params || undefined })

const PAID = ['Wallet', 'Products', 'Bookings', 'Chats', 'Counts']

export const api = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery,
  tagTypes: ['Me', 'Products', 'Spaces', 'Bookings', 'Universities', 'Users', 'Settings', 'Chats', 'Chat', 'Counts', 'News', 'Reviews', 'Reports', 'System', 'Wallet'],
  endpoints: (b) => ({
    // Auth
    me: b.query({ query: () => '/auth/me', providesTags: ['Me'] }),
    register: b.mutation({ query: post('/auth/register') }),
    login: b.mutation({ query: post('/auth/login') }),
    demoLogin: b.mutation({ query: post('/auth/demo') }),
    verifyOtp: b.mutation({ query: post('/auth/verify-otp') }),
    resendOtp: b.mutation({ query: post('/auth/resend-otp') }),
    forgot: b.mutation({ query: post('/auth/forgot') }),
    resetPassword: b.mutation({ query: post('/auth/reset') }),
    updateMe: b.mutation({ query: (body) => ({ url: '/auth/me', method: 'PATCH', body }), invalidatesTags: ['Me'] }),

    // Universities
    universities: b.query({ query: list('/universities'), providesTags: ['Universities', 'Products'] }),
    university: b.query({ query: (id) => `/universities/${id}`, providesTags: ['Universities'] }),
    nearbyUniversities: b.query({ query: (id) => `/universities/${id}/nearby`, providesTags: ['Universities', 'Products'] }),
    subscribeCampusAlert: b.mutation({ query: ({ id, email }) => ({ url: `/universities/${id}/alerts`, method: 'POST', body: email ? { email } : {} }) }),

    // Campus marketplace
    products: b.query({ query: list('/products'), providesTags: ['Products'] }),
    product: b.query({ query: (id) => `/products/${id}`, providesTags: ['Products'] }),
    productContact: b.query({ query: (id) => `/products/${id}/contact` }),
    createProduct: b.mutation({ query: post('/products'), invalidatesTags: ['Products'] }),
    updateProduct: b.mutation({ query: patch('/products'), invalidatesTags: ['Products'] }),
    deleteProduct: b.mutation({ query: remove('/products'), invalidatesTags: ['Products'] }),
    reportListing: b.mutation({
      query: ({ kind, id, reason }) => ({ url: `/${kind}/${id}/report`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Products', 'Spaces'],
    }),

    // Spaces
    spaces: b.query({ query: list('/spaces'), providesTags: ['Spaces'] }),
    spaceCities: b.query({ query: () => '/spaces/cities', providesTags: ['Spaces'] }),
    space: b.query({ query: (id) => `/spaces/${id}`, providesTags: ['Spaces'] }),
    availability: b.query({ query: (id) => `/spaces/${id}/availability`, providesTags: ['Bookings'] }),
    createSpace: b.mutation({ query: post('/spaces'), invalidatesTags: ['Spaces'] }),
    updateSpace: b.mutation({ query: patch('/spaces'), invalidatesTags: ['Spaces'] }),
    deleteSpace: b.mutation({ query: remove('/spaces'), invalidatesTags: ['Spaces'] }),

    // Bookings
    createBooking: b.mutation({ query: post('/bookings'), invalidatesTags: ['Bookings'] }),
    myBookings: b.query({ query: () => '/bookings/mine', providesTags: ['Bookings'] }),
    bookingRequests: b.query({ query: () => '/bookings/requests', providesTags: ['Bookings'] }),
    updateBooking: b.mutation({ query: patch('/bookings'), invalidatesTags: ['Bookings'] }),

    // Payments. Buying changes listings, bookings and conversations too.
    startPayment: b.mutation({ query: ({ purpose, ...body }) => (purpose === 'topup' ? { url: '/payments/topup', method: 'POST', body } : { url: '/payments', method: 'POST', body: { purpose, ...body } }), invalidatesTags: (r) => (r?.done ? PAID : []) }),
    verifyPayment: b.mutation({ query: ({ id, ...body }) => ({ url: `/payments/${id}/verify`, method: 'POST', body }), invalidatesTags: (r) => (r ? PAID : []) }),
    paymentAction: b.mutation({ query: ({ id, action, ...body }) => ({ url: `/payments/${id}/${action}`, method: 'POST', body }), invalidatesTags: PAID }),
    wallet: b.query({ query: list('/payments/wallet'), providesTags: ['Wallet'] }),
    withdraw: b.mutation({ query: post('/payments/wallet/withdraw'), invalidatesTags: (r) => (r ? ['Wallet'] : []) }),

    spaceReviews: b.query({ query: ({ id, limit }) => ({ url: `/spaces/${id}/reviews`, params: { limit } }), providesTags: ['Reviews'] }),
    reviewBooking: b.mutation({ query: ({ id, ...body }) => ({ url: `/bookings/${id}/review`, method: 'POST', body }), invalidatesTags: ['Bookings', 'Spaces', 'Reviews'] }),

    // Messages and notifications. `section` is campus or spaces.
    counts: b.query({ query: () => '/me/counts', providesTags: ['Counts', 'Bookings'] }),
    notifications: b.query({ query: list('/me/notifications'), providesTags: ['News'] }),
    readNotifications: b.mutation({ query: (section) => ({ url: '/me/notifications/read', method: 'POST', body: { section } }), invalidatesTags: ['Counts'] }),
    chats: b.query({ query: list('/chats'), providesTags: ['Chats'] }),
    chat: b.query({ query: (id) => `/chats/${id}`, providesTags: (_r, _e, id) => [{ type: 'Chat', id }] }),
    olderMessages: b.query({ query: ({ id, before }) => ({ url: `/chats/${id}`, params: { before } }), keepUnusedDataFor: 0 }),
    startChat: b.mutation({ query: post('/chats'), invalidatesTags: (r) => (r ? ['Chats', { type: 'Chat', id: r.id }] : []) }),
    sendMessage: b.mutation({
      query: ({ id, text }) => ({ url: `/chats/${id}/messages`, method: 'POST', body: { text } }),
      // The line appears at once, then is swapped for the stored one or taken back.
      async onQueryStarted({ id, text, me }, { dispatch, queryFulfilled }) {
        const temp = `sending-${crypto.randomUUID()}`
        const edit = (fn) => dispatch(api.util.updateQueryData('chat', id, (c) => { fn(c.messages) }))
        const drop = (list) => { const i = list.findIndex((m) => m.id === temp); if (i >= 0) list.splice(i, 1) }
        edit((list) => { list.push({ id: temp, by: me, text, at: new Date().toISOString(), sending: true }) })
        try {
          const { data } = await queryFulfilled
          edit((list) => { drop(list); if (!list.some((m) => m.id === data.id)) list.push(data) })
          dispatch(api.util.updateQueryData('chat', id, (c) => { c.seen = false }))
        } catch { edit(drop) }
      },
      invalidatesTags: (r) => (r ? ['Chats'] : []),
    }),
    readChat: b.mutation({
      query: (id) => ({ url: `/chats/${id}/read`, method: 'POST' }),
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        try { await queryFulfilled; dispatch(api.util.updateQueryData('chat', id, (c) => { c.unread = 0 })) } catch { /* tried again on the next message */ }
      },
      invalidatesTags: ['Chats', 'Counts'],
    }),
    blockChat: b.mutation({ query: ({ id, blocked }) => ({ url: `/chats/${id}/block`, method: 'POST', body: { blocked } }), invalidatesTags: ['Chats', 'Chat'] }),
    reportChat: b.mutation({ query: ({ id, reason }) => ({ url: `/chats/${id}/report`, method: 'POST', body: { reason } }), invalidatesTags: ['Reports'] }),

    person: b.query({ query: (id) => `/people/${id}`, providesTags: ['Products', 'Spaces'] }),
    changePassword: b.mutation({ query: post('/me/password') }),
    deleteAccount: b.mutation({ query: post('/me/delete') }),

    myListings: b.query({ query: () => '/me/listings', providesTags: ['Products', 'Spaces'] }),

    settings: b.query({ query: () => '/settings', providesTags: ['Settings'], keepUnusedDataFor: 3600 }),

    // Admin
    adminSettings: b.query({ query: () => '/admin/settings', providesTags: ['Settings'] }),
    saveSettings: b.mutation({ query: (body) => ({ url: '/admin/settings', method: 'PATCH', body }), invalidatesTags: (r) => (r ? ['Settings'] : []) }),
    team: b.query({ query: () => '/admin/team', providesTags: ['Users'] }),
    addTeam: b.mutation({ query: post('/admin/team'), invalidatesTags: (r) => (r ? ['Users'] : []) }),
    adminLogs: b.query({ query: list('/admin/logs') }),
    system: b.query({ query: () => '/admin/system', providesTags: ['System'] }),
    saveService: b.mutation({ query: ({ id, ...body }) => ({ url: `/admin/services/${id}`, method: 'POST', body }), invalidatesTags: (r) => (r ? ['System', 'Settings', 'Wallet', 'Counts', 'Bookings'] : []) }),
    removeService: b.mutation({ query: ({ id, ...body }) => ({ url: `/admin/services/${id}/remove`, method: 'POST', body }), invalidatesTags: (r) => (r ? ['System', 'Settings', 'Wallet', 'Counts', 'Bookings'] : []) }),
    testEmail: b.mutation({ query: () => ({ url: '/admin/system/test-email', method: 'POST' }) }),
    testStorage: b.mutation({ query: () => ({ url: '/admin/system/test-storage', method: 'POST' }) }),
    adminStats: b.query({ query: () => '/admin/stats', providesTags: ['Products', 'Spaces', 'Users', 'Bookings', 'Universities', 'Reports', 'Wallet'] }),
    adminListings: b.query({
      query: ({ kind, ...params }) => ({ url: `/admin/${kind}`, params }),
      providesTags: ['Products', 'Spaces'],
    }),
    reviewListing: b.mutation({
      query: ({ kind, id, ...body }) => ({ url: `/admin/${kind}/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Products', 'Spaces'],
    }),
    adminPayments: b.query({ query: () => '/admin/payments', providesTags: ['Wallet'] }),
    dealWithdrawal: b.mutation({ query: ({ id, ...body }) => ({ url: `/admin/withdrawals/${id}`, method: 'POST', body }), invalidatesTags: ['Wallet'] }),
    decidePayment: b.mutation({ query: ({ id, ...body }) => ({ url: `/admin/payments/${id}`, method: 'POST', body }), invalidatesTags: ['Wallet', 'Products', 'Bookings'] }),
    adminUsers: b.query({ query: list('/admin/users'), providesTags: ['Users'] }),
    adminUser: b.query({ query: (id) => `/admin/users/${id}`, providesTags: ['Users'] }),
    // Suspending someone also hides their listings.
    updateUser: b.mutation({ query: patch('/admin/users'), invalidatesTags: ['Users', 'Products', 'Spaces'] }),
    saveUniversity: b.mutation({
      query: ({ id, ...body }) => (id ? { url: `/admin/universities/${id}`, method: 'PATCH', body } : { url: '/admin/universities', method: 'POST', body }),
      invalidatesTags: ['Universities'],
    }),
    deleteUniversity: b.mutation({ query: remove('/admin/universities'), invalidatesTags: ['Universities'] }),
    adminUniversities: b.query({ query: list('/admin/universities'), providesTags: ['Universities', 'Users', 'Products'] }),
    adminChats: b.query({ query: list('/admin/chats'), providesTags: ['Reports'] }),
    adminChat: b.query({ query: (id) => `/admin/chats/${id}`, providesTags: ['Reports'] }),
    clearChatReport: b.mutation({ query: (id) => ({ url: `/admin/chats/${id}/clear`, method: 'POST' }), invalidatesTags: ['Reports'] }),
    deleteReview: b.mutation({ query: remove('/admin/reviews'), invalidatesTags: ['Reviews', 'Spaces'] }),
    adminBookings: b.query({ query: list('/admin/bookings'), providesTags: ['Bookings'] }),
  }),
})
