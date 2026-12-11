# MNIGS Store — Inventory

A dashboard for everything in the MNIGS office stores. It's an installable web app (PWA) for phones and desktops.
Built with Next.js 16, MongoDB, and Tailwind CSS, and hosted on Vercel.

## What it does

- **Dashboard**: how many items are recorded, low and out-of-stock items, faulty items, a breakdown by category, estimated stock value, and recent activity.
- **Record items** (CRUD): name, category, size/rating/model, brand, location, quantity, unit, condition, reorder level, unit cost, and notes.
  - **Save & record next** keeps the category, location, condition, and unit, so you can go shelf by shelf quickly.
  - Suggestions come from what's already recorded, so names and locations stay consistent.
  - Warns you when an item looks like it's already been recorded, so you add stock instead of making a duplicate.
- **Inventory list**: search plus filters (category, location, condition, stock level) and sorting. Shows cards on phones and a table on desktop.
- **Item page**: full details, edit, delete, **stock in / take out** with a reason (it never goes below zero), and the item's own history.
- **Activity log**: who recorded, edited, moved, or deleted what, and when.
- **Export CSV** that opens in Excel or Google Sheets.
- **Works with poor signal**: new records save on the phone and sync on their own when the connection comes back. A purple bar shows anything still waiting to sync. Retries never create duplicates.
- **Sign in** with your name and a shared access code. Every record shows who made it.

## Run it locally

1. Create a free MongoDB Atlas cluster at https://www.mongodb.com/atlas (M0 is free).
   - Database Access: create a user and password.
   - Network Access: add `0.0.0.0/0`. Vercel doesn't have fixed IP addresses, so it needs this.
   - Connect → Drivers: copy the connection string.
2. Copy `.env.example` to `.env.local` and fill it in:
   ```bash
   cp .env.example .env.local
   openssl rand -base64 32   # paste the output as AUTH_SECRET
   ```
3. Start it:
   ```bash
   npm install
   npm run dev
   ```
   Open http://localhost:3000 and sign in with your name and the `ACCESS_CODE`.

> The current `.env.local` points at a temporary test database that no longer exists. Replace it with your Atlas details.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On https://vercel.com, choose **Add New → Project** and import the repository. Keep the default settings (Next.js is detected automatically).
3. Under **Environment Variables**, add `MONGODB_URI`, `MONGODB_DB`, `ACCESS_CODE`, and `AUTH_SECRET`. Use a new long random `AUTH_SECRET` for production.
4. Click **Deploy**. Share the `https://….vercel.app` link and the access code with whoever needs it.

To change the access code later, update `ACCESS_CODE` in Vercel and redeploy.
To sign everyone out, change `AUTH_SECRET` and redeploy.

## Install on a phone

- **Android (Chrome)**: open the site, then ⋮ menu → **Install app** (or **Add to Home screen**).
- **iPhone (Safari)**: open the site, then Share → **Add to Home Screen**.

Open the app once while you have signal so it can save itself for offline use.

## Tips for Tuesday's recording session

- Sign in on your phone before you go into the store, and open the Inventory and Record pages once so they work without signal.
- Go one shelf at a time. Set the **Location** once (e.g. `Store A · Shelf 2`), and *Save & record next* keeps it for every item on that shelf.
- Use **Size / rating / model** for the details the technician gives (`2.5mm²`, `32A`, `60W`, `3-phase`) and **Notes** for anything else.
- Mark broken items as **Faulty** so they appear on the dashboard.
- Set a **Reorder level** on consumables (cable, bulbs, fittings) so you get low-stock alerts.
- When you're done, **Export CSV** gives you a spreadsheet copy.

## Project layout

```
src/
  app/
    (app)/            signed-in pages: dashboard, items, items/new, items/[id], activity
    login/            sign-in page
    api/              items CRUD, stock adjust, activity, export, auth
    manifest.ts       PWA manifest
  components/         shell/nav, item form, shared data provider (offline queue), UI bits
  lib/                db connection, auth (signed cookie), types, server helpers
  proxy.ts            redirects signed-out users to /login
public/sw.js          service worker (offline pages and app files)
```
