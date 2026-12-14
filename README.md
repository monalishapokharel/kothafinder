# KothaFinder

A room and flat finder for Kathmandu Valley. Owners post rooms with photos and a map pin, renters search by rent, area and facilities, save places and message owners, and an admin approves every listing before it goes public.

**Live demo: https://kothafinder.vercel.app**

| Demo account | Email | Password |
| --- | --- | --- |
| Renter | `renter@demo.kothafinder.app` | `demo1234` |
| Owner | `owner@demo.kothafinder.app` | `demo1234` |

Or use the **Demo renter** and **Demo owner** buttons on the login page. The demo uses 20 sample listings with made-up details and illustrated photos; they are marked "Sample" in the app. There is no public admin login, so the admin page is shown in the screenshots below.

> The API runs on Render's free plan, which sleeps when idle. The first request after a quiet spell can take up to a minute.

![Home page](docs/screenshots/home.jpg)

## Features

- **Accounts and roles:** renter, owner and admin. Passwords are hashed with bcrypt; the session is a JWT in an httpOnly cookie. Admins can't self-register.
- **Listings:** owners post rooms, flats or houses with up to 8 photos (uploaded straight from the browser to Cloudinary with a server-signed request), facilities and a map pin. Owners can edit, mark as rented or delete.
- **Admin review:** new and edited listings stay hidden until an admin approves them. Rejections carry a reason the owner can see.
- **Search:** filter by area, type, rent range and must-have facilities, sort by newest or rent, page through results, and switch between list and map. Filters live in the URL, so searches can be shared.
- **Saved places and messages:** renters save listings and message owners. Owners can only reply to people who wrote first, which prevents spam. The header shows unread messages.
- **Mobile friendly:** every page works on a phone, with a menu button for the header.

| Search | Listing |
| --- | --- |
| ![Search page](docs/screenshots/search.jpg) | ![Listing page](docs/screenshots/listing.jpg) |
| **Messages** | **Admin review** |
| ![Messages](docs/screenshots/messages.jpg) | ![Admin page](docs/screenshots/admin.jpg) |

<p align="center"><img src="docs/screenshots/phone.jpg" alt="Search and listing pages on a phone" width="520"></p>

## How it fits together

```mermaid
flowchart LR
  B[Browser<br/>React app] -- "/api/*" --> V[Vercel<br/>static site + rewrite]
  V --> R[Render<br/>Express API]
  R --> N[(Neon<br/>PostgreSQL)]
  B -- signed upload --> C[Cloudinary<br/>photos]
  B -- map tiles --> O[OpenStreetMap]
```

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

Unit and route tests run with a mocked database. `tests/e2e.flow.test.js` walks the whole renter, owner and admin flow against a real PostgreSQL database; it runs when `E2E_DATABASE_URL` points to an empty database with the migrations applied:

```bash
E2E_DATABASE_URL=postgresql://postgres@localhost:5432/kf_e2e npm test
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
| POST / DELETE | `/api/admin/demo` | Load (or reset) and remove demo data (admin) |
| GET | `/api/admin/stats` | Users, listings and message counts (admin) |
| GET | `/api/admin/listings?status=` | Review queue (admin) |
| PATCH | `/api/admin/listings/:id` | Approve, or reject with a note (admin) |

## Demo data

Admins can load or reset the sample data from the Admin page (**Load demo data** / **Reset demo data** / **Remove**). It creates 4 demo users (`is_demo = true`) and 20 listings with illustrated photos from `client/public/demo/`. Removing the demo users removes their listings, photos, favourites and messages through cascading deletes.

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
