import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultStore } from './shared/defaultTripData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DATA_FILE = path.join(DATA_DIR, 'trips-data.json');
const DIST_DIR = path.join(__dirname, 'dist');

const app = express();
app.use(express.json({ limit: '10mb' }));

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readStoredEnvelope() {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && parsed.store && Array.isArray(parsed.store.trips)) {
      return parsed;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Error reading trips-data.json, falling back to default:', err);
    }
  }

  const envelope = {
    version: 1,
    updatedAt: new Date().toISOString(),
    store: createDefaultStore(),
  };
  await writeStoredEnvelope(envelope);
  return envelope;
}

async function writeStoredEnvelope(envelope) {
  await ensureDataDir();
  const tempFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(envelope, null, 2), 'utf8');
  await fs.rename(tempFile, DATA_FILE);
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/trips', async (_req, res) => {
  try {
    const envelope = await readStoredEnvelope();
    res.json(envelope);
  } catch (err) {
    console.error('GET /api/trips error:', err);
    res.status(500).json({ error: 'Failed to load trips' });
  }
});

app.put('/api/trips', async (req, res) => {
  try {
    const { store } = req.body || {};
    if (!store || !Array.isArray(store.trips)) {
      return res.status(400).json({ error: 'Invalid trips payload' });
    }
    const existing = await readStoredEnvelope();
    const nextEnvelope = {
      version: (existing.version || 0) + 1,
      updatedAt: new Date().toISOString(),
      store,
    };
    await writeStoredEnvelope(nextEnvelope);
    res.json({
      ok: true,
      version: nextEnvelope.version,
      updatedAt: nextEnvelope.updatedAt,
    });
  } catch (err) {
    console.error('PUT /api/trips error:', err);
    res.status(500).json({ error: 'Failed to save trips' });
  }
});

app.post('/api/trips/reset', async (_req, res) => {
  try {
    await ensureDataDir();
    try {
      const prev = await fs.readFile(DATA_FILE, 'utf8');
      await fs.writeFile(path.join(DATA_DIR, 'trips-data.backup.json'), prev, 'utf8');
    } catch {
      // No existing file to back up
    }
    const fresh = {
      version: 1,
      updatedAt: new Date().toISOString(),
      store: createDefaultStore(),
    };
    await writeStoredEnvelope(fresh);
    res.json(fresh);
  } catch (err) {
    console.error('POST /api/trips/reset error:', err);
    res.status(500).json({ error: 'Failed to reset trips' });
  }
});

app.use(express.static(DIST_DIR));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(DIST_DIR, 'index.html'), (err) => {
    if (err) {
      res.status(404).send('App bundle not built yet. Run npm run build.');
    }
  });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Wayfarer Trip Planner listening on http://127.0.0.1:${PORT}`);
  console.log(`Persisting trip library to ${DATA_FILE}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
  setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 8000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
