import { useLocation } from 'react-router-dom'
import { useMeta } from '../lib/hooks'
import { useSite } from '../lib/useSite'

const pages = (paid) => ({
  '/safety': ['Staying safe', 'How to buy, sell and rent without trouble.', [
    ['Before you pay', ['See the item or the space first. Test electronics, ride the cycle, open every drawer.', paid ? 'Pay with Buy now, or when you collect. Never send an advance or a "booking token" outside LookBuy: we can\'t get that back for you.' : "Pay when you collect. Don't send an advance, a deposit or a \"booking token\" for an item.", ...(paid ? ['Press "I received it" only once you have the item and it works. After that the money belongs to the seller.'] : []), 'You never need to scan a QR code or enter a UPI PIN to receive money. Anyone who asks you to is trying to take it.']],
    ['Meeting up', ['Choose a busy place on campus, in daylight if you can.', 'Take a friend along for anything expensive or heavy.', 'Remove your accounts and data from a phone or laptop before you hand it over.']],
    ['Messages', ['Keep the conversation on LookBuy, so there is a record if something goes wrong.', 'Never share a login code, password or card number. LookBuy will not ask for them.', 'Use the menu in a conversation to block or report someone.']],
    ['Renting a space', ['Ask to visit before a long or expensive booking.', paid ? 'Read the rules on the listing before you pay.' : 'Read the rules on the listing and agree any refund before you pay.', 'Take a few photos when you arrive and when you leave.']],
  ]],
  '/terms': ['Terms of use', 'The rules for using LookBuy.', [
    ['What LookBuy does', ['LookBuy lets people list things to sell and spaces to rent, and lets others find and contact them. The sale or rental itself is an agreement between the two of you.', `We may check or remove listings, but we do not inspect items or spaces${paid ? '' : ', hold money'} or guarantee what a seller or owner says.`]],
    ['Your account', ['You must be 18 or older, or have permission from a parent or guardian.', 'Give your real name and contact details, and keep your password to yourself.', 'You are responsible for what happens through your account.']],
    ['What you may list', ['Only list things you own and spaces you are allowed to rent out. Describe them honestly, with your own photos.', 'Not allowed: stolen or fake goods, weapons, drugs, alcohol, tobacco, medicines, animals, exam papers or finished assignments, adult content, and anything else that is against Indian law.']],
    ['Bookings', paid ? ['A request becomes a booking once the owner confirms it. Then you can pay.', 'A guest can cancel until the booking starts and an owner at any time. What was paid through LookBuy goes back to the guest\'s wallet.']
      : ['A request becomes a booking once the owner confirms it. You pay the owner directly.', 'Both sides can cancel. Agree any refund with each other before paying.']],
    ...(paid ? [['Payments and wallet', ['Money you pay for an item is held until you confirm you received it, or for 3 days. For a space it is held until a day after the booking ends.', 'If you report a problem in that time, it stays on hold until you both agree or an admin decides.', 'Refunds go to your LookBuy wallet. You can withdraw your balance to your own UPI ID or bank account.']]] : []),
    ['If something goes wrong', ['We may remove a listing or suspend an account that breaks these rules.', 'To the extent the law allows, LookBuy is not liable for losses from a sale or rental between users.']],
  ]],
  '/privacy': ['Privacy', 'What we keep, why, and what you can do about it.', [
    ['What we keep', ['Your name, email, mobile number and, if you use Campus, your university.', 'Your listings, bookings, reviews, saved items and messages.', ...(paid ? ['Your payments and wallet history. Card and UPI details for paying are entered at Razorpay and never reach us. Bank details for a withdrawal are stored encrypted and removed once it is done.'] : []), 'Your password is stored only in scrambled form. We cannot read it.']],
    ['Who can see it', ['Everyone: your name, university, joining date, listings and reviews.', 'Signed-in people who open one of your items: your phone number and email, so they can arrange pickup.', "For spaces, a guest's phone number and the exact address are shown only after a booking is confirmed.", 'Messages: only the two of you. Admins can read a conversation only after one of you reports it.']],
    ['Services we use', [`A database host, a file host for photos and videos, an email service for codes and alerts${paid ? ', and Razorpay for payments' : ''}. They handle data only to run LookBuy.`, 'We do not sell your data or show advertising trackers.']],
    ['Your choices', ['Change your details or turn off emails in your profile.', 'Delete your account there at any time. Your details, listings and photos are removed. Past bookings, reviews and messages stay for the other person, without your name.']],
  ]],
})

export default function Info() {
  const { pathname } = useLocation()
  const { support, payments } = useSite()
  const [title, note, parts] = pages(payments.on)[pathname]
  useMeta(title, note)
  return (
    <article className="mx-auto max-w-2xl px-4 pt-8 md:pt-14">
      <h1 className="text-2xl md:text-3xl">{title}</h1>
      <p className="mt-2 text-ink-2">{note}</p>
      {parts.map(([h, lines]) => (
        <section key={h} className="mt-10"><h2 className="text-lg">{h}</h2><ul className="mt-3 list-disc space-y-2 pl-5 marker:text-ink-3">{lines.map((l) => <li key={l}>{l}</li>)}</ul></section>
      ))}
      {support.email && <p className="mt-10 border-t border-line pt-6 text-ink-2">Questions or complaints: <a href={`mailto:${support.email}`} className="font-medium text-ink underline underline-offset-4">{support.email}</a></p>}
    </article>
  )
}
