# Digital Invoice — Backend

Node.js/Express + MongoDB (Mongoose) REST API for the digital invoice app.
Deployed separately from the frontend, same pattern as your other
frontend/backend projects.

## Setup

```bash
npm install
cp .env.example .env    # fill in MONGODB_URI, JWT_SECRET, FRONTEND_URL
npm run dev              # nodemon, http://localhost:5000
```

## Auth & roles

- No public self-registration.
- **First account ever created** (via `POST /api/auth/signup`, or the
  frontend's `/signup` page) automatically becomes `admin` — no login
  needed for that one request only.
- **Every account after that** requires a logged-in `admin` — the
  signup route checks the request's session cookie and rejects with
  403 if the caller isn't an admin.
- Passwords hashed with bcrypt. Sessions are a JWT in an httpOnly
  cookie, set with `sameSite`/`secure` appropriate for dev vs prod.
- All `/api/invoices/*` routes require any logged-in user (`staff` or
  `admin`) — see `middleware/auth.js` → `protect`.

## API

| Method | Route | Auth |
|---|---|---|
| GET | `/api/auth/bootstrap-status` | public |
| POST | `/api/auth/signup` | public once (bootstrap), admin-only after |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/logout` | public |
| GET | `/api/auth/me` | logged in |
| GET | `/api/invoices` | logged in |
| POST | `/api/invoices` | logged in |
| GET/PUT/DELETE | `/api/invoices/:id` | logged in |

## Structure

```
server.js            -> Express app, CORS (credentials-enabled), routes
config/db.js          -> Mongoose connection
models/User.js         -> name, email, hashed password, role (admin/staff)
models/Invoice.js       -> business, client, items[], tax/discount, totals
middleware/auth.js       -> protect (require login), adminOnly
routes/auth.js            -> signup, login, logout, me, bootstrap-status
routes/invoices.js         -> invoice CRUD
utils/jwt.js               -> sign/verify helpers
```

## CORS / cookies

`FRONTEND_URL` in `.env` must match wherever the Next.js frontend runs
(comma-separate multiple origins for local + prod). CORS is configured
with `credentials: true` so the browser will send/receive the auth
cookie across the two origins — the frontend's fetch calls must use
`credentials: "include"` (already done in its components).

In production, if frontend and backend are on different subdomains
(e.g. `app.example.com` and `api.example.com`), also set
`COOKIE_DOMAIN=.example.com` so the cookie is shared between them.

## Deploying
Works on Vercel (serverless) or any Node host (Railway, Render, a VPS).
If deploying to Vercel, note the same 4.5MB payload / cold-start
considerations you've hit before with the Dawraz backend.
