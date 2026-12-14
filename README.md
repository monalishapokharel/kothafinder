# KothaFinder

A room and flat finder for Kathmandu Valley. Owners post rooms, renters search and filter them on a map, and an admin approves listings before they go public.

> Work in progress. Done: setup and deployment, accounts (sign up, log in, roles), listings with photos, search with filters and a map, favourites, messages and admin approval. Next: polish, seed data and screenshots.

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Leaflet + OpenStreetMap |
| Backend | Node.js 22, Express 5, Helmet |
| Database | PostgreSQL (Neon) with Prisma 7 |
| Images | Cloudinary (signed direct uploads) |
| Validation | Zod |
| Tests | Vitest, Supertest |
| Hosting | Vercel (client), Render (API), Neon (database) |

```
kothafinder/
  client/   React app (Vite)
  server/   Express API, Prisma schema, tests
```

The client calls the API at `/api/...` on its own domain. In development Vite forwards these calls to `localhost:4000`. In production a Vercel rewrite forwards them to the Render API. Because of this the API needs no CORS setup, and the login cookie (added in week 2) stays first-party.

## Run it locally

Requirements: Node.js 22.18 or newer, and a Neon database (the free plan is enough).

```bash
# 1. API
cd server
cp .env.example .env        # paste your two Neon connection strings
npm install                 # also generates the Prisma client
npm run db:migrate -- --name init
npm run dev                 # http://localhost:4000/api/health

# 2. Client (in a second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

When everything is connected, the home page shows **API: ok** and **Database: ok**.

## Tests

```bash
cd server
npm test
```

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | API is running (does not touch the database) |
| GET | `/api/health/db` | API can reach PostgreSQL |
| POST | `/api/auth/signup` | Create a renter or owner account, sets login cookie |
| POST | `/api/auth/login` | Log in, sets login cookie |
| POST | `/api/auth/logout` | Clear login cookie |
| GET | `/api/auth/me` | Current user, or `null` |
| GET | `/api/listings` | Search approved listings: `area`, `type`, `minRent`, `maxRent`, `facilities=1,3`, `sort` (`newest`, `price_asc`, `price_desc`), `page` |
| GET | `/api/facilities` | Facility options (water, parking, wifi...) |
| POST | `/api/listings` | Owner creates a listing (starts as `pending`) |
| GET | `/api/listings/mine` | Owner's own listings, any status |
| GET | `/api/listings/:id` | Approved or rented listings are public; pending only for owner or admin |
| PATCH | `/api/listings/:id` | Edit (goes back to `pending`), or `{ "rented": true/false }` |
| DELETE | `/api/listings/:id` | Owner or admin deletes |
| POST | `/api/uploads/sign` | Signature for a direct browser upload to Cloudinary |
| GET / PUT / DELETE | `/api/favourites[/:listingId]` | List, save or remove saved listings |
| POST | `/api/messages` | Renter writes to an owner; owner replies to someone who wrote first |
| GET | `/api/messages/threads` | Conversations, newest first, with unread counts |
| GET | `/api/messages/thread?listingId=&with=` | One conversation (marks it read) |
| GET | `/api/messages/unread-count` | Unread messages for the header badge |
| GET | `/api/admin/stats` | Users, listings and message counts (admin) |
| GET | `/api/admin/listings?status=` | Review queue (admin) |
| PATCH | `/api/admin/listings/:id` | Approve, or reject with a note (admin) |

## Making an admin

Admins can't sign up through the app. Create a normal account, then run this in the Neon SQL editor:

```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

Log out and in again so the new role is in your login cookie.

## Deployment

1. **Neon**: create a project and a database called `kothafinder`. Copy the pooled connection string into `DATABASE_URL` and the direct one into `DIRECT_URL`.
2. **Render**: create a Web Service from this repo with these settings:
   - Root directory: `server`
   - Build command: `npm ci && npm run build` (this generates the Prisma client and runs migrations)
   - Start command: `npm start`
   - Health check path: `/api/health`
   - Environment: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `NODE_ENV=production`, `NODE_VERSION=22`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
3. **Vercel**: import the repo and set the root directory to `client`. If your Render URL is not `kothafinder-api.onrender.com`, change it in `client/vercel.json`.

Render's free plan puts the API to sleep when it's idle, so the first request after a quiet spell can take up to a minute.
