# FINDIT NEXUS

A complete local lost-and-found web application with matching workflows, JWT authentication, image uploads, notifications, and admin management.

## Requirements

- Node.js 20 or newer
- MongoDB optional (the server falls back to an in-memory store when MongoDB is unavailable)

## Quick start

```powershell
cd C:\Users\Gunathray\Downloads\hackathon
npm install
npm run install:all
npm run dev
```

Open `http://localhost:5173`.

The API runs at `http://localhost:5000`.

## Demo accounts

- Student: `aisha@demo.com` / `demo123`
- Admin: `admin@findit.com` / `admin123`

Demo data is seeded on startup. MongoDB can be enabled by copying `.env.example` to `server/.env` and setting `MONGODB_URI`.

## Production build

```powershell
npm run build
```
