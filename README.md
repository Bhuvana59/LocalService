# LocalFix

LocalFix is a React/Vite client and Express API backed by Supabase PostgreSQL for finding home-service providers. It includes customer/provider registration and login, provider profiles and services, provider search, admin user/dashboard/complaint pages, FAQs, and a public contact form.

## Requirements

- Node.js 18 or newer
- npm
- A Supabase project

## Setup

### 1. Create and seed the Supabase database

In the Supabase Dashboard, open **SQL Editor** and run `database/schema.sql`, `database/customer_provider_reviews.sql`, and then `database/seed.sql`. The schema and review migration are PostgreSQL-compatible; the review migration can also be run on an existing project.

### 2. Configure and start the API

```powershell
Copy-Item .\server\.env.example .\server\.env
Set-Location .\server
npm install
npm run dev
```

Set `SUPABASE_API_URL` and `SUPABASE_SECRET_KEY` in `server/.env` from **Project Settings → API**. The API URL can include `/rest/v1/`; the server normalizes it to the project URL. The secret key is used only by the Express server and must never be exposed in the client or committed. Set `JWT_SECRET` to a long, unique random value. The API listens on `http://localhost:5000` by default.

### 3. Configure and start the client

In a second terminal:

```powershell
Set-Location .\client
npm install
npm run dev
```

Vite serves the client at `http://localhost:5173` by default. To use a different API URL, create `client/.env.local`:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

The API's `CLIENT_URL` must match the browser origin (default `http://localhost:5173`) for CORS.

### Environment variables

| Variable | Location | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | `server/.env` | `5000` | Express listening port |
| `NODE_ENV` | `server/.env` | unset | Runtime environment |
| `CLIENT_URL` | `server/.env` | `http://localhost:5173` | Allowed client origin for CORS |
| `SUPABASE_API_URL` | `server/.env` | none | Supabase project REST API URL |
| `SUPABASE_PUBLISHABLE_KEY` | `server/.env` | none | Public Supabase key; not used by the server API |
| `SUPABASE_SECRET_KEY` | `server/.env` | none | Server-only Supabase key with privileged database access |
| `JWT_SECRET` | `server/.env` | none | Required to sign and verify login tokens; replace the example value |
| `JWT_EXPIRES_IN` | `server/.env` | `7d` | Token lifetime |
| `VITE_API_URL` | `client/.env.local` | `http://localhost:5000/api` | Client API base URL |

### Useful commands

- API development: `cd server; npm run dev`
- API start: `cd server; npm start`
- Client development: `cd client; npm run dev`
- Client production build: `cd client; npm run build`

There is no default admin account in `seed.sql`; public registration only accepts customer and provider roles. Provision an admin account securely in your local database before using the admin pages.

## Project structure

```text
client/
  public/                 Static client assets
  src/
    components/           Shared navigation, sidebars, and footer
    context/              Authentication state
    pages/                Public, provider, and admin pages
    routes/               Client-side role route guard
    services/             Shared Axios API client
  package.json
server/
  config/                 Supabase PostgreSQL connection pool
  controllers/            API handlers and SQL
  middleware/             Authentication, role checks, uploads, errors
  routes/                 Express route definitions
  utils/                  Input validators
  uploads/                Created automatically for uploaded files
  .env.example
  server.js
database/
  schema.sql
  seed.sql
  *_migration.sql
stitch_localfix_design_system_ui/
                          Stitch HTML design references
```

## API endpoints

Unless noted otherwise, request and response bodies use JSON. Protected endpoints require `Authorization: Bearer <token>`. Provider and admin endpoints also enforce their role on the API server.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Check API and database connectivity |
| `POST` | `/api/auth/register` | Public | Register a customer or provider |
| `POST` | `/api/auth/login` | Public | Log in and receive a JWT |
| `GET` | `/api/categories` | Public | List active service categories |
| `GET` | `/api/geocode?q=` | Public | Resolve an area or address to coordinates using OpenStreetMap Nominatim |
| `GET` | `/api/providers?category=&lat=&lng=&radius=&area=&sort=&verified_only=` | Public | Search providers by distance or declared service area; approved only by default, optionally include unapproved profiles; sort is `nearest`, `top_rated`, or `lowest_price` |
| `GET` | `/api/providers/top` | Public | List top-rated approved providers |
| `GET` | `/api/providers/:id/reviews` | Public | List a provider's recent reviews |
| `POST` | `/api/providers/:id/reviews` | Customer | Submit one 1–5-star review per provider; optional comment up to 2000 characters |
| `GET` | `/api/services/catalog` | Public | List active categories and sub-services |
| `POST` | `/api/contact` | Public | Validate and save a contact message |
| `GET` | `/api/providers/me` | Provider | Get provider profile and document metadata |
| `PUT` | `/api/providers/me` | Provider | Update provider details and location |
| `POST` | `/api/providers/me/documents` | Provider, multipart field `document` | Upload a verification document |
| `GET` | `/api/providers/me/stats` | Provider | Get provider dashboard statistics and today's jobs |
| `GET` | `/api/provider/services` | Provider | List own services and availability |
| `POST` | `/api/provider/services` | Provider | Add a service and weekly availability |
| `PUT` | `/api/provider/services/:id` | Provider | Update an owned service and availability |
| `DELETE` | `/api/provider/services/:id` | Provider | Delete an owned service |
| `GET` | `/api/users/me` | Provider | Get personal and provider profile details |
| `PUT` | `/api/users/me` | Provider | Update personal/provider profile details |
| `PUT` | `/api/users/me/password` | Provider | Change password after checking the current password |
| `POST` | `/api/users/me/photo` | Provider, multipart field `photo` | Upload profile photo |
| `GET` | `/api/admin/dashboard` | Admin | Get dashboard totals and chart data |
| `GET` | `/api/admin/users` | Admin | List customer and provider accounts |
| `PATCH` | `/api/admin/users/:id` | Admin | Approve/reject provider or block/unblock account; body: `{"action":"approve"}` |
| `GET` | `/api/admin/providers/:id/documents` | Admin | List a provider's verification documents |
| `GET` | `/api/admin/providers/:id/documents/:documentId/file` | Admin | Fetch a provider document through the guarded route |
| `GET` | `/api/admin/complaints` | Admin | List complaints with booking/payment details |
| `PATCH` | `/api/admin/complaints/:id` | Admin | Resolve/reject/refund complaint; body includes `status` and `resolution` |

Area and address searches are sent to the public OpenStreetMap Nominatim service to resolve coordinates. The client displays this disclosure and OpenStreetMap attribution.

## Review summary

- Provider and admin API routers apply JWT authentication and server-side role checks. The matching client routes also use role guards; public routes are intentionally unauthenticated.
- The Express API accesses Supabase through the server-side Supabase JavaScript client. Keep `SUPABASE_SECRET_KEY` and `JWT_SECRET` server-side; never expose them in client-side environment variables.
- The client routes were smoke-checked at 360–375px; no horizontal page overflow was observed. This is not a full device/browser visual test matrix.
- Input validation returns field-specific messages. Unexpected server errors now return a generic message, while details are logged on the API server.

## Current gaps and operational notes

- Booking creation/listing, customer cancel/reschedule, customer complaint creation, and payment APIs are not currently registered. The matching workflow is therefore incomplete; the contact form is not a substitute for those endpoints.
- Blocking an account prevents future login, but an already-issued JWT remains usable until it expires because authentication middleware does not re-check account status on every request.
- Contact messages are stored in Supabase PostgreSQL. Email delivery is not configured; it was optional and requires mail transport credentials and dependency setup.
- Contact submissions have field validation but no rate limiting, CAPTCHA, or abuse controls.
- Verification documents and profile photos share `server/uploads`, which `server.js` serves as a public static directory. Do not store real identity documents there in production until document storage is separated and access-controlled. Upload checks currently validate extension, declared MIME type, and size, but do not inspect file signatures.
- `seed.sql` creates sample categories and services only. It does not create an administrator, providers, bookings, or sample users.
- The `database/*_migration.sql` files are legacy MySQL migrations and should not be run against Supabase. The current Supabase schema is `database/schema.sql`; reapply it only when setting up a new project.
- There is no automated test script in either package manifest. The client production build is available with `npm run build`; API integration against the configured Supabase project still needs to be tested in the target environment.
#   L o c a l S e r v i c e  
 