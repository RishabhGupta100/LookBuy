/** Questions people ask first. `in` limits one to a section; without it, it applies to both. Some answers depend on the site's settings. */
export const faq = ({ payments, approval }) => [
  { in: 'campus', title: 'Who can sell on Campus?', body: 'Anyone with a verified email who picks a university. Your items show only to people browsing that university, so pickups stay close to home.' },
  { title: 'Why does my listing say "Waiting"?', body: approval.products || approval.spaces ? 'An admin checks it before it goes live. If something needs fixing you get a reason, and you can edit and send it again.' : 'Listings go live at once. One waits only when several people reported it, or when an admin took it down and you changed it.' },
  { in: 'campus', title: 'How do I pay for an item?', body: payments.on ? 'Press Buy now and pay by UPI, card or from your wallet. We hold the money until you say you received the item, or for 3 days. You can also meet and pay the seller yourself.' : 'You message the seller, meet on campus, check the item and pay them directly. LookBuy does not hold any money.' },
  ...(payments.on ? [
    { in: 'spaces', title: 'When do I pay for a space?', body: 'After the owner confirms, from your bookings. Cancel before it starts and you get everything back in your wallet.' },
    { title: 'How do I get my money out?', body: 'Open Wallet in your account and choose Withdraw. Enter a UPI ID or bank account. We send it by hand, usually within 2 working days.' },
  ] : []),
  { in: 'spaces', title: 'How does booking a space work?', body: 'Pick a date and time slots, or whole days, and send a request. The owner confirms or declines. You see the exact address once it is confirmed.' },
  { in: 'spaces', title: 'Who can review a space?', body: 'Only people who booked it, after their booking has ended. One booking, one review.' },
  { title: 'Who can read my messages?', body: 'Only you and the person you are writing to. An admin can read a conversation only after one of you reports it.' },
  { title: 'Do I need two accounts?', body: 'No. One account works for both Campus and Spaces. Campus asks for your university the first time you need it.' },
]
