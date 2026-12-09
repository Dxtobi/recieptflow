# BillFlow

Create and share professional receipts in seconds. Free receipt and invoice generator for businesses of every size — solo sellers, freelancers, online vendors, WhatsApp sellers, and growing teams.

## Features

- Generate branded receipts with 4 templates (classic, modern, minimal, thermal)
- Calculate discounts, taxes, and shipping automatically
- Export to PDF/PNG or share via WhatsApp
- Customer & product database
- Dashboard analytics with sales tracking
- Guest mode (no sign-up required)
- Mobile app (Expo / React Native in `mobile/`, Android + iOS)

## Run Locally

**Prerequisites:** Node.js, MongoDB

1. Install dependencies: `npm install`
2. Set `MONGODB_URI` in `.env.local` (e.g. `mongodb://localhost:27017/receiptflow`)
3. Run the app: `npm run dev`

## Mobile App (`mobile/`)

Expo SDK 57 (React Native) app with NativeWind styling. The API is served by the
same server above; set `EXPO_PUBLIC_API_URL` (e.g. `.env` with
`EXPO_PUBLIC_API_URL=http://192.168.x.x:3000`) when testing on a physical device.

- Start dev server: `npm run mobile:start` (from repo root) or `npm start` in `mobile/`
- Run on Android: `npm run mobile:android` (requires Android SDK / emulator)
- Build an APK: `npm run mobile:build:apk`
- Google Sign-In on mobile uses the `receiptflow://auth` deep link; the server
  redirects through the `mobile_redirect` OAuth state parameter.
- Guest data is stored locally via AsyncStorage.

## Deploy

Push to GitHub and deploy on Render as a Web Service:

- **Build Command:** `npm run build`
- **Start Command:** `npm start`
- **Env Vars:** `MONGODB_URI`, `NODE_ENV=production`
