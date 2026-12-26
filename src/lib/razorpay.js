let loading
/** Razorpay's own payment window. Its script is only fetched when someone is about to pay. */
function load() {
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise((ok, fail) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = ok
    s.onerror = () => { loading = undefined; s.remove(); fail(new Error("The payment window didn't load. Check your connection and try again.")) }
    document.head.append(s)
  })
  return loading
}

/** Resolves with what Razorpay reports, or null if the person closed the window. */
export async function checkout(p) {
  await load()
  return new Promise((ok) => {
    new window.Razorpay({
      key: p.key, order_id: p.order, amount: p.amount * 100, currency: 'INR', name: 'LookBuy', description: p.title,
      prefill: p.buyer, theme: { color: '#1a1a17' },
      handler: (r) => ok({ payment: r.razorpay_payment_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => ok(null) },
    }).open()
  })
}
