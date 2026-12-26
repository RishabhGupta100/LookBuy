# LookBuy frontend

The website of a marketplace with two sections: **Campus** (students buy and sell used things within a university) and **Spaces** (rent
places by the hour or day). React, Vite, Tailwind, RTK Query. The API is a separate repository, lookbuy-backend. See `README.md` to run it.

## Design: always follow
Read `docs/design-guidelines.md` before creating or changing any UI, and do its section 11 review (desktop and mobile, states,
overflow, console) before saying the work is done. In short:
- It must never look AI-generated or like a template. Minimalist, light and fast. Every decorative choice needs a purpose.
- 8px spacing, a small palette, clear type hierarchy, plain wording, no welcome banners, no sidebar, no repeated information.
- Reuse `src/components/ui` and the tokens in `src/index.css`. Don't add a dependency for something small.
- Motion already in use: filter reflow, spotlight border, bottom sheet spring, floating labels, sticky header shrink, accordion
  glide, badge pop, scroll reveal stagger, OTP auto-advance, underline sweep. Respect reduced motion.
- Never remove a working feature to simplify the interface.

## Product rules
- Campus and Spaces feel like two separate sites with one shared account. Each shows only its own navigation. Never ask for a
  university in Spaces; ask for it the first time someone needs it in Campus.
- Listings go live at once. Admins can switch on approval for items or spaces in Settings; three reports hide a listing until an admin looks. Addresses of spaces, and phone numbers of guests, appear only after a booking is confirmed. On Campus, chat comes first; a seller's phone and email are shown to signed-in people on request.
- Star ratings are for Spaces only, one per booking, after it has ended.
- Pay buttons show only when Razorpay is set up; until then only prices. Money is held until the buyer confirms (3 days for items, 1 day after a booking). Wallets change only through the API, inside a transaction, with a history line. Test and live money never mix.
- Uploads: images up to 2 MB (the browser shrinks larger ones), one video up to 5 MB.
- Secrets live in the backend's `.env` or the host's dashboard, never in code or chat. Brevo, R2 and Razorpay keys can also be saved in Admin > Settings: encrypted, super admins only, password asked, tested first, never sent back to the browser. Without Brevo, codes show only on this computer.
- Everything in `VITE_` settings ends up in the browser. Never put a secret there.

## Working here
- This repository and the API are deployed separately and meet only at the HTTP API. Never import files from the other.
- `src/api/mock` answers the same requests as the server when `VITE_API_URL` is empty. Keep both in step.
