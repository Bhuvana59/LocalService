# LocalFix Local Setup Guide

## Requirements

- Node.js 18 or newer
- npm
- A Supabase project

## 1. Set up the database

In the Supabase Dashboard, open **SQL Editor** and run `database/schema.sql`, `database/customer_provider_reviews.sql`, `database/bookings.sql`, and then `database/seed.sql`. The review and booking SQL are idempotent and can also be run on an existing Supabase project.

Customers can open **My Bookings** to cancel or reschedule eligible bookings and raise a complaint. A customer can submit one 1–5-star review for each completed booking. LocalFix does not collect payments in the app; customers arrange payment directly with their provider.

## 2. Configure and start the API

Copy `server/.env.example` to `server/.env`, then set `SUPABASE_API_URL`, `SUPABASE_SECRET_KEY`, and a unique `JWT_SECRET`. Keep these values server-side.

```powershell
Set-Location .\server
npm install
npm run dev
```

The API listens at `http://localhost:5000` by default.

## 3. Create an admin account

There is no default admin account, and public signup cannot create one. With the API environment configured, open another terminal:

```powershell
Set-Location .\server
npm run create-admin
```

Follow the prompts. Password input is hidden. To grant admin access to an existing account, enter its email and confirm the same email when prompted. This changes only the role; the account's password remains unchanged.

If an active admin account exists but its password is unknown, reset it from `server/`:

```powershell
npm run reset-admin-password
```

The command only resets the password of an active admin account matching the email entered.

## 4. Configure and start the client

```powershell
Set-Location .\client
npm install
npm run dev
```

Vite serves the client at `http://localhost:5173` by default. If the API uses a different URL, set `VITE_API_URL` in `client/.env.local`.

## Deploy as one Render web service

Leave Render's root directory blank so commands run from the repository root.

- Build command: `npm run build`
- Start command: `npm start`

Set `SUPABASE_API_URL`, `SUPABASE_SECRET_KEY`, `JWT_SECRET`, and `CLIENT_URL` in the Render environment. In production, the client uses the same service origin for `/api` by default.
