# Agent Instructions

## UI Components (`ui-sdk`)

Before using or modifying `ui-sdk` components in this project:
1. Follow the `ui-sdk` skill if it is installed.
2. Read `node_modules/@ui-sdk/react/docs/llms.txt` and the specific component documentation under `node_modules/@ui-sdk/react/docs/components/`.
3. Always import each primitive from its subpath entry (e.g., `@ui-sdk/react/dialog`, `@ui-sdk/react/tabs`, `@ui-sdk/react/checkbox`, `@ui-sdk/react/progress`, `@ui-sdk/react/segmented-control`, `@ui-sdk/react/toggle`, `@ui-sdk/react/toast`).
4. To build a new custom primitive, also consult `node_modules/@ui-sdk/react/docs/core.md` and `node_modules/@ui-sdk/react/docs/rendering.md`.

## Architecture

- **Frontend:** React 19 + Vite 6 + Tailwind CSS v4 + `@ui-sdk/react` + `lucide-react`
- **Backend:** Express (`server.js`) serving `dist/` and persisting the multi-trip JSON store atomically to `$DATA_DIR/trips-data.json` (defaults to `./data/trips-data.json`).
- **Seed Data & Templates:** `shared/defaultTripData.js`, `shared/seedDining.js`, `shared/seedPacking.js`, and `shared/tripTemplates.js`.
