# LookBuy frontend

The website of LookBuy: a campus marketplace and space rental with one account. The API is a separate repository, lookbuy-backend.
React 19, Vite, Tailwind CSS 4, Redux Toolkit (RTK Query), Axios. Deploys to Vercel.

## Run it

```
npm install
npm run dev       # http://localhost:5173, passes /api and /uploads on to the API on port 4000
npm run build     # production build in dist/
```

Start the backend too, in a second terminal. Settings are listed in `.env.example`; copy it to `.env`.

**Demo mode.** With `VITE_API_URL` empty, the website answers its own requests from `src/api/mock`, so it can be
shown without a server. Its rules run in the visitor's browser and protect nothing.

**Share it with ngrok.** Add your token once (`ngrok config add-authtoken ...`, from dashboard.ngrok.com), keep the website and the
API running, then run `ngrok http 5173`. Visitors can browse and log in. Until Brevo is set up, sign-up and password reset
only work on this computer, because the codes are shown on screen and a stranger could use them to take over an account.
The owner in `SUPER_ADMIN_EMAIL` can use the link too: their code is printed in the terminal.

## Go live

On Vercel, import this repository. Set `VITE_API_URL` to `https://YOUR-API.onrender.com/api` and `VITE_SITE_URL` to the site's address.
On Render, set `CLIENT_URL` to the same site address.

**Before launch**, have the Terms and Privacy pages (`src/pages/Info.jsx`) checked by a lawyer. They are a plain first draft.

## How it works

| Path | What |
| --- | --- |
| `src/pages` | Screens, grouped by area: campus, spaces, messages, account, auth, admin |
| `src/components` | Shared parts; the basic controls are in `ui/` |
| `src/api` | Calls to the backend. `mock/` stands in for it in demo mode |
| `src/store` | Redux store |
| `src/lib` | Hooks, constants and formatting |
| `src/api/endpoints.js` | Every API call the website makes |
| `src/lib/section.js` | The two sections, Campus and Spaces: which pages belong to which |
| `src/index.css` | Design tokens and motion |

**Two sections.** Campus and Spaces behave like separate sites with one account. A visitor stays in the one they picked; the
footer and profile lead to the other. Spaces never asks for a university, Campus asks the first time it is needed.
