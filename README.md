# Wayfarer — Multi-Trip Planner

A self-hostable, offline-resilient multi-trip planner built with React 19, Vite 6, Tailwind CSS v4, `ui-sdk`, and an Express JSON persistence backend. Comes pre-seeded with the **England 2027 Family Trip** and supports creating, duplicating, and managing unlimited trips.

## Features

- **Multi-Trip Workspace:** Switch between trips, create new trips with auto-generated date schedules, duplicate trips (reusing itineraries & resetting packing checkboxes), customize currencies & exchange rates, and manage custom trip legs.
- **Interactive Itinerary:** Day-by-day schedule with inline activity editing, reordering, Google Maps links, pinned meals, and one-click promotion/swapping between main activities and rain-backup options.
- **Chronological Dining Guide:** Filter by day, category (Cafes, Pubs, Sit-Down), search, favorite, open in Google Maps, and pin spots directly to an itinerary day.
- **Family Packing Checklist:** Per-person/category progress bars, hide-packed toggle, custom categories, inline quick-add, and one-click uncheck-all for trip reuse.
- **Pre-Trip Booking Tracker:** One-click status cycling (`To Book` → `In Progress` → `Booked`), deadlines, click-to-copy confirmation codes, and booking links.
- **Dual-Currency Budget Estimator:** Live local & home currency totals, category breakdown bars, inline editing, paid checkboxes, and live exchange rate adjustment.

## 4-Layer Home Server Backup & Offline Safety

Designed so your itinerary stays accessible and safe even if your home server randomly shuts down while you're traveling:

1. **Offline Phone Mode (PWA + Offline Edit Queue):** Open Wayfarer on your phone and tap **Share → Add to Home Screen**. The Service Worker caches the full app and latest trips locally; if your home server goes offline, you can still view and edit everything, and pending changes automatically sync back when your server returns.
2. **Automatic Off-Site Cloud Backup (Private GitHub Gist):** Set `BACKUP_GIST_TOKEN` (a GitHub token with only `Gists: Read & Write` permission) in `docker-compose.yml`. Every save automatically syncs to a secret GitHub Gist in the background. If your home server dies or you rebuild on a new box, set both `BACKUP_GIST_TOKEN` and `BACKUP_GIST_ID` and the container **auto-restores all trips on startup**.
3. **Automatic Rolling Server Snapshots:** Stored in `data/backups/` (keeps the latest 30 snapshots) with one-click restore in the **Backups & Offline** modal.
4. **One-Click Standalone Offline HTML Binder:** Export a single self-contained `.html` file of any trip (save to iCloud Drive / Apple Files / email) that opens on any phone with zero internet and zero server.

## Quick Start

```bash
npm install
npm run build
npm start
```

Open `http://127.0.0.1:3000`.

### Development (hot reload)

```bash
npm run dev:server
npm run dev
```

## Home Server Deployment (Docker Compose)

```bash
docker compose up -d
```

See [`docker-compose.yml`](./docker-compose.yml) to enable `BACKUP_GIST_TOKEN` / `BACKUP_GIST_ID` for automatic off-site GitHub Gist backups.

Published multi-arch images (`linux/amd64`, `linux/arm64`) are pushed to `ghcr.io/d-wierdsma/trip-planner` via `.github/workflows/docker-publish.yml`.
