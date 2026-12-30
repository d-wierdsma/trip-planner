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
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const CLOUD_META_FILE = path.join(DATA_DIR, 'cloud-backup.json');
const DIST_DIR = path.join(__dirname, 'dist');

const MAX_SNAPSHOTS = Math.max(5, Number(process.env.BACKUP_MAX_SNAPSHOTS || 30));
const SNAPSHOT_MIN_INTERVAL_MS = 5 * 60 * 1000; // 5 min between auto-snapshots
const GIST_TOKEN = (process.env.BACKUP_GIST_TOKEN || '').trim();
const ENV_GIST_ID = (process.env.BACKUP_GIST_ID || '').trim();
const GIST_FILENAME = 'wayfarer-trips-backup.json';

let lastSnapshotAt = 0;
let cloudSyncTimer = null;
let cloudStatus = {
  enabled: Boolean(GIST_TOKEN),
  gistId: ENV_GIST_ID || '',
  gistUrl: ENV_GIST_ID ? `https://gist.github.com/${ENV_GIST_ID}` : '',
  lastSuccessAt: null,
  lastError: null,
  syncing: false,
};

const app = express();
app.use(express.json({ limit: '10mb' }));

async function ensureDirs() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(BACKUPS_DIR, { recursive: true });
}

async function loadCloudMeta() {
  if (!GIST_TOKEN) return;
  try {
    const raw = await fs.readFile(CLOUD_META_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!cloudStatus.gistId && parsed.gistId) {
      cloudStatus.gistId = parsed.gistId;
      cloudStatus.gistUrl = parsed.gistUrl || `https://gist.github.com/${parsed.gistId}`;
    }
    if (parsed.lastSuccessAt) {
      cloudStatus.lastSuccessAt = parsed.lastSuccessAt;
    }
  } catch {
    // No saved cloud meta yet
  }
}

async function saveCloudMeta() {
  await ensureDirs();
  await fs.writeFile(
    CLOUD_META_FILE,
    JSON.stringify(
      {
        gistId: cloudStatus.gistId,
        gistUrl: cloudStatus.gistUrl,
        lastSuccessAt: cloudStatus.lastSuccessAt,
      },
      null,
      2
    ),
    'utf8'
  );
}

async function pushToGitHubGist(envelope) {
  if (!GIST_TOKEN) {
    return { ok: false, error: 'BACKUP_GIST_TOKEN not configured' };
  }
  cloudStatus.syncing = true;
  cloudStatus.lastError = null;
  try {
    const payload = {
      description: `Wayfarer Trip Planner Backup (${envelope.store.trips.length} trips) — ${envelope.updatedAt}`,
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(envelope, null, 2),
        },
      },
    };

    const isUpdate = Boolean(cloudStatus.gistId);
    const url = isUpdate
      ? `https://api.github.com/gists/${encodeURIComponent(cloudStatus.gistId)}`
      : 'https://api.github.com/gists';

    const res = await fetch(url, {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${GIST_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'wayfarer-trip-planner',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`GitHub Gist API ${res.status}: ${errText.slice(0, 160)}`);
    }

    const data = await res.json();
    cloudStatus.gistId = data.id;
    cloudStatus.gistUrl = data.html_url || `https://gist.github.com/${data.id}`;
    cloudStatus.lastSuccessAt = new Date().toISOString();
    cloudStatus.lastError = null;
    await saveCloudMeta();
    console.log(
      `[cloud-backup] Synced to private GitHub Gist ${cloudStatus.gistId} (${cloudStatus.gistUrl})`
    );
    return { ok: true, status: { ...cloudStatus } };
  } catch (err) {
    cloudStatus.lastError = err.message || String(err);
    console.error('[cloud-backup] GitHub Gist sync failed:', cloudStatus.lastError);
    return { ok: false, error: cloudStatus.lastError };
  } finally {
    cloudStatus.syncing = false;
  }
}

async function fetchFromGitHubGist() {
  if (!GIST_TOKEN || !cloudStatus.gistId) {
    return null;
  }
  const res = await fetch(
    `https://api.github.com/gists/${encodeURIComponent(cloudStatus.gistId)}`,
    {
      headers: {
        Authorization: `Bearer ${GIST_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'wayfarer-trip-planner',
      },
    }
  );
  if (!res.ok) {
    throw new Error(`GitHub Gist fetch failed (${res.status})`);
  }
  const gist = await res.json();
  const file = gist.files?.[GIST_FILENAME] || Object.values(gist.files || {})[0];
  if (!file) throw new Error('Backup file not found in Gist');

  let content = file.content;
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, {
      headers: { Authorization: `Bearer ${GIST_TOKEN}`, 'User-Agent': 'wayfarer-trip-planner' },
    });
    content = await rawRes.text();
  }
  const parsed = JSON.parse(content);
  if (!parsed?.store || !Array.isArray(parsed.store.trips)) {
    throw new Error('Gist JSON does not contain a valid Wayfarer trip store');
  }
  return parsed;
}

function scheduleCloudBackup(envelope) {
  if (!GIST_TOKEN) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    pushToGitHubGist(envelope).catch(() => {});
  }, 10000);
}

async function createLocalSnapshot(envelope, force = false) {
  const now = Date.now();
  if (!force && now - lastSnapshotAt < SNAPSHOT_MIN_INTERVAL_MS) {
    return;
  }
  await ensureDirs();
  const stamp = new Date(now).toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const snapFile = path.join(BACKUPS_DIR, `trips-${stamp}.json`);
  await fs.writeFile(snapFile, JSON.stringify(envelope, null, 2), 'utf8');
  lastSnapshotAt = now;

  // Prune old snapshots beyond MAX_SNAPSHOTS
  const files = (await fs.readdir(BACKUPS_DIR))
    .filter((f) => f.startsWith('trips-') && f.endsWith('.json'))
    .sort()
    .reverse();

  for (const old of files.slice(MAX_SNAPSHOTS)) {
    await fs.unlink(path.join(BACKUPS_DIR, old)).catch(() => {});
  }
}

async function listLocalSnapshots() {
  await ensureDirs();
  const names = (await fs.readdir(BACKUPS_DIR))
    .filter((f) => f.startsWith('trips-') && f.endsWith('.json'))
    .sort()
    .reverse();

  const list = [];
  for (const filename of names.slice(0, 20)) {
    try {
      const fullPath = path.join(BACKUPS_DIR, filename);
      const stat = await fs.stat(fullPath);
      const raw = await fs.readFile(fullPath, 'utf8');
      const parsed = JSON.parse(raw);
      list.push({
        filename,
        createdAt: parsed.updatedAt || stat.mtime.toISOString(),
        sizeBytes: stat.size,
        tripCount: parsed.store?.trips?.length || 0,
        version: parsed.version || 0,
      });
    } catch {
      // skip unreadable snapshot
    }
  }
  return list;
}

async function writeStoredEnvelope(envelope) {
  await ensureDirs();
  const tempFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(envelope, null, 2), 'utf8');
  await fs.rename(tempFile, DATA_FILE);
}

async function readStoredEnvelope() {
  await ensureDirs();
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && parsed.store && Array.isArray(parsed.store.trips)) {
      return parsed;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Error reading trips-data.json, checking cloud backup / default:', err);
    }
  }

  // Auto-restore from private GitHub Gist if local file doesn't exist yet (e.g. fresh server rebuild)
  if (GIST_TOKEN && cloudStatus.gistId) {
    try {
      console.log(`[cloud-backup] Local data missing — auto-restoring from Gist ${cloudStatus.gistId}...`);
      const restored = await fetchFromGitHubGist();
      if (restored) {
        await writeStoredEnvelope(restored);
        await createLocalSnapshot(restored, true);
        cloudStatus.lastSuccessAt = new Date().toISOString();
        console.log(`[cloud-backup] Restored ${restored.store.trips.length} trip(s) from GitHub Gist.`);
        return restored;
      }
    } catch (err) {
      console.error('[cloud-backup] Auto-restore failed, using default seed:', err.message);
    }
  }

  const envelope = {
    version: 1,
    updatedAt: new Date().toISOString(),
    store: createDefaultStore(),
  };
  await writeStoredEnvelope(envelope);
  await createLocalSnapshot(envelope, true);
  return envelope;
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    cloudBackupEnabled: cloudStatus.enabled,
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
    const tripCountChanged = existing.store?.trips?.length !== store.trips.length;
    const nextEnvelope = {
      version: (existing.version || 0) + 1,
      updatedAt: new Date().toISOString(),
      store,
    };
    await writeStoredEnvelope(nextEnvelope);
    await createLocalSnapshot(nextEnvelope, tripCountChanged);
    scheduleCloudBackup(nextEnvelope);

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
    const existing = await readStoredEnvelope().catch(() => null);
    if (existing) {
      await createLocalSnapshot(existing, true);
    }
    const fresh = {
      version: 1,
      updatedAt: new Date().toISOString(),
      store: createDefaultStore(),
    };
    await writeStoredEnvelope(fresh);
    await createLocalSnapshot(fresh, true);
    res.json(fresh);
  } catch (err) {
    console.error('POST /api/trips/reset error:', err);
    res.status(500).json({ error: 'Failed to reset trips' });
  }
});

app.get('/api/backups', async (_req, res) => {
  try {
    const snapshots = await listLocalSnapshots();
    res.json({
      cloud: { ...cloudStatus },
      snapshots,
    });
  } catch (err) {
    console.error('GET /api/backups error:', err);
    res.status(500).json({ error: 'Failed to list backups' });
  }
});

app.post('/api/backups/snapshot', async (_req, res) => {
  try {
    const envelope = await readStoredEnvelope();
    await createLocalSnapshot(envelope, true);
    const snapshots = await listLocalSnapshots();
    res.json({ ok: true, snapshots });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/backups/restore-snapshot', async (req, res) => {
  try {
    const { filename } = req.body || {};
    if (!filename || !/^trips-[0-9T-]+\.json$/.test(filename)) {
      return res.status(400).json({ error: 'Invalid snapshot filename' });
    }
    const current = await readStoredEnvelope().catch(() => null);
    if (current) await createLocalSnapshot(current, true);

    const raw = await fs.readFile(path.join(BACKUPS_DIR, filename), 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed?.store || !Array.isArray(parsed.store.trips)) {
      return res.status(400).json({ error: 'Snapshot file is invalid' });
    }
    const restored = {
      version: (current?.version || 0) + 1,
      updatedAt: new Date().toISOString(),
      store: parsed.store,
    };
    await writeStoredEnvelope(restored);
    scheduleCloudBackup(restored);
    res.json(restored);
  } catch (err) {
    console.error('restore-snapshot error:', err);
    res.status(500).json({ error: 'Failed to restore snapshot' });
  }
});

app.post('/api/backups/cloud-push', async (_req, res) => {
  if (!GIST_TOKEN) {
    return res.status(400).json({
      error: 'Cloud backup not configured. Set BACKUP_GIST_TOKEN on your server container.',
    });
  }
  const envelope = await readStoredEnvelope();
  const result = await pushToGitHubGist(envelope);
  if (!result.ok) {
    return res.status(502).json({ error: result.error, cloud: { ...cloudStatus } });
  }
  res.json({ ok: true, cloud: { ...cloudStatus } });
});

app.post('/api/backups/cloud-restore', async (_req, res) => {
  if (!GIST_TOKEN || !cloudStatus.gistId) {
    return res.status(400).json({
      error: 'Set BACKUP_GIST_TOKEN and BACKUP_GIST_ID to restore from GitHub Gist.',
    });
  }
  try {
    const current = await readStoredEnvelope().catch(() => null);
    if (current) await createLocalSnapshot(current, true);
    const parsed = await fetchFromGitHubGist();
    const restored = {
      version: (current?.version || 0) + 1,
      updatedAt: new Date().toISOString(),
      store: parsed.store,
    };
    await writeStoredEnvelope(restored);
    await createLocalSnapshot(restored, true);
    res.json(restored);
  } catch (err) {
    res.status(502).json({ error: err.message || 'Cloud restore failed' });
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

await loadCloudMeta();
await readStoredEnvelope();

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Wayfarer Trip Planner listening on http://127.0.0.1:${PORT}`);
  console.log(`Persisting trip library to ${DATA_FILE}`);
  if (cloudStatus.enabled) {
    console.log(
      `Private GitHub Gist backup enabled (${cloudStatus.gistId || 'will create secret Gist on first save'})`
    );
  }
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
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
