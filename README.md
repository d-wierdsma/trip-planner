# Wayfarer — Multi-Trip Planner

A self-hostable, collaborative multi-trip planner built with React 19, Vite 6, Tailwind CSS v4, `ui-sdk`, and an Express JSON persistence backend. Comes pre-seeded with the **England 2027 Family Trip** and supports creating, duplicating, and managing unlimited trips.

## Features

- **Multi-Trip Workspace:** Switch between trips, create new trips with auto-generated date schedules, duplicate trips (reusing itineraries & resetting packing checkboxes), customize currencies & exchange rates, and manage custom trip legs.
- **Interactive Itinerary:** Day-by-day schedule with inline activity editing, reordering, Google Maps links, pinned meals, and one-click promotion/swapping between main activities and rain-backup options.
- **Chronological Dining Guide:** Filter by day, category (Cafes, Pubs, Sit-Down), search, favorite, open in Google Maps, and pin spots directly to an itinerary day.
- **Family Packing Checklist:** Per-person/category progress bars, hide-packed toggle, custom categories, inline quick-add, and one-click uncheck-all for trip reuse.
- **Pre-Trip Booking Tracker:** One-click status cycling (`To Book` → `In Progress` → `Booked`), deadlines, click-to-copy confirmation codes, and booking links.
- **Dual-Currency Budget Estimator:** Live local & home currency totals, category breakdown bars, inline editing, paid checkboxes, and live exchange rate adjustment.
- **Server-Side Persistence & JSON Backups:** Automatically saves edits atomically to `DATA_DIR/trips-data.json` so edits sync across devices when self-hosted, plus single-trip and full-library JSON export/import.

## Quick Start

```bash
npm install
npm run build
npm start
```

Open `http://127.0.0.1:3000`.

### Development (hot reload)

Run the API server and Vite dev server in separate terminals:

```bash
npm run dev:server
npm run dev
```

## Docker

```bash
docker build -t trip-planner .
docker run -d \
  -p 3000:3000 \
  -v trip-planner-data:/app/data \
  --name trip-planner \
  trip-planner
```

Published multi-arch images (`linux/amd64`, `linux/arm64`) are pushed to `ghcr.io/d-wierdsma/trip-planner` via `.github/workflows/docker-publish.yml`.
