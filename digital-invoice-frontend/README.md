# Digital Invoice — Frontend

Next.js frontend for the digital invoice app. Talks to the separate
`digital-invoice-backend` (Node.js/Express) over a REST API — it has
**no direct database access** of its own.

## Features
- Business & client details form, unlimited item rows, auto qty × rate calc
- Tax % / Discount % with live total (PKR/Rs formatting)
- Download PDF (jsPDF + html2canvas) and Print
- "Save to database" → posts to the backend API
- `/invoices` — table of everything saved, fetched from the backend
- Login required for every page (`middleware.js`); `/signup` is admin-only
  after the first account (see backend README for the full auth flow)

## Setup

```bash
npm install
cp .env.local.example .env.local   # set NEXT_PUBLIC_API_URL + JWT_SECRET
npm run dev
```

Open http://localhost:3000 — **the backend must be running first**
(see `../digital-invoice-backend/README.md`).

`JWT_SECRET` here must be the exact same value as the backend's — the
frontend only *verifies* the login cookie, it never issues one; the
backend signs it.

## Structure

```
app/
  layout.js, page.js         -> home (invoice builder)
  login/page.js               -> login screen
  signup/page.js               -> server-checks bootstrap/admin status via
                                   the backend, then renders the signup form
  invoices/page.js             -> fetches saved invoices from the backend
components/
  InvoiceGenerator.jsx         -> form + live preview + PDF export + save
  LoginForm.jsx / SignupForm.jsx / LogoutButton.jsx
  Navbar.jsx                   -> current user, role badge, nav links
lib/
  api.js                       -> NEXT_PUBLIC_API_URL constant
  auth.js                      -> verifies the backend's JWT cookie (Server Components)
middleware.js                  -> blocks every page except /login, /signup
                                   until a valid session cookie is present
```

## Deploying
Deploy this like any Next.js app (e.g. Vercel). Set `NEXT_PUBLIC_API_URL`
to your deployed backend's URL and `JWT_SECRET` to match the backend.
If frontend and backend live on different subdomains in production, also
set `COOKIE_DOMAIN` on the backend (see its `.env.example`) so the login
cookie is shared between them.
