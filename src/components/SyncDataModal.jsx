import { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import { toast } from '@ui-sdk/react/toast';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  History,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { buildOfflineTripHtml } from '../utils/exportHtml.js';

function formatStamp(iso) {
  if (!iso) return 'Never';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function SyncDataModal({
  open,
  onOpenChange,
  store,
  activeTrip,
  onImportTrip,
  onImportLibrary,
  onRestoreEnvelope,
  onResetWorkspace,
}) {
  const fileInputRef = useRef(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState('');
  const [backupInfo, setBackupInfo] = useState(null);
  const [busyAction, setBusyAction] = useState('');

  async function refreshBackupStatus() {
    try {
      const res = await fetch('/api/backups');
      if (res.ok) {
        const data = await res.json();
        setBackupInfo(data);
      }
    } catch {
      setBackupInfo(null);
    }
  }

  useEffect(() => {
    if (open) {
      refreshBackupStatus();
    }
  }, [open]);

  function downloadBlob(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportActiveTrip() {
    const slug = (activeTrip.meta.title || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadBlob(
      JSON.stringify({ kind: 'wayfarer-trip', trip: activeTrip }, null, 2),
      'application/json',
      `${slug}-trip.json`
    );
    toast.success('Exported current trip JSON');
  }

  function handleExportLibrary() {
    downloadBlob(
      JSON.stringify({ kind: 'wayfarer-library', store }, null, 2),
      'application/json',
      `wayfarer-all-trips-${new Date().toISOString().slice(0, 10)}.json`
    );
    toast.success('Exported full trip library JSON');
  }

  function handleExportOfflineHtml() {
    const slug = (activeTrip.meta.title || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const html = buildOfflineTripHtml(activeTrip);
    downloadBlob(html, 'text/html;charset=utf-8', `${slug}-offline-binder.html`);
    toast.success('Downloaded Offline HTML Travel Binder', {
      description: 'Save to Files / iCloud / Google Drive to read anywhere without your server.',
    });
  }

  async function handleTakeSnapshot() {
    setBusyAction('snapshot');
    try {
      const res = await fetch('/api/backups/snapshot', { method: 'POST' });
      if (!res.ok) throw new Error('Snapshot failed');
      const data = await res.json();
      setBackupInfo((prev) => ({ ...(prev || {}), snapshots: data.snapshots }));
      toast.success('Server snapshot saved');
    } catch {
      toast.error('Could not reach server for snapshot');
    } finally {
      setBusyAction('');
    }
  }

  async function handleRestoreSnapshot(filename) {
    setBusyAction(`restore-${filename}`);
    try {
      const res = await fetch('/api/backups/restore-snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename }),
      });
      if (!res.ok) throw new Error('Restore failed');
      const envelope = await res.json();
      onRestoreEnvelope(envelope);
      toast.success('Restored snapshot', { description: filename });
      onOpenChange(false);
    } catch {
      toast.error('Failed to restore snapshot');
    } finally {
      setBusyAction('');
    }
  }

  async function handleCloudPush() {
    setBusyAction('cloud-push');
    try {
      const res = await fetch('/api/backups/cloud-push', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cloud backup failed');
      setBackupInfo((prev) => ({ ...(prev || {}), cloud: data.cloud }));
      toast.success('Backed up to private GitHub Gist');
    } catch (err) {
      toast.error('Cloud backup failed', { description: err.message });
    } finally {
      setBusyAction('');
    }
  }

  async function handleCloudRestore() {
    setBusyAction('cloud-restore');
    try {
      const res = await fetch('/api/backups/cloud-restore', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cloud restore failed');
      onRestoreEnvelope(data);
      toast.success('Restored trips from private GitHub Gist');
      onOpenChange(false);
    } catch (err) {
      toast.error('Cloud restore failed', { description: err.message });
    } finally {
      setBusyAction('');
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.kind === 'wayfarer-library' && Array.isArray(parsed?.store?.trips)) {
        onImportLibrary(parsed.store);
        onOpenChange(false);
      } else if (parsed?.kind === 'wayfarer-trip' && parsed?.trip?.days) {
        onImportTrip(parsed.trip);
        onOpenChange(false);
      } else if (Array.isArray(parsed?.store?.trips)) {
        onImportLibrary(parsed.store);
        onOpenChange(false);
      } else if (Array.isArray(parsed?.trips)) {
        onImportLibrary(parsed);
        onOpenChange(false);
      } else if (Array.isArray(parsed?.days)) {
        onImportTrip(parsed);
        onOpenChange(false);
      } else {
        setImportError('Unrecognized JSON format. Export a trip or library file from Wayfarer first.');
      }
    } catch {
      setImportError('Could not parse JSON file. Please verify the file is valid JSON.');
    } finally {
      e.target.value = '';
    }
  }

  const cloud = backupInfo?.cloud;
  const snapshots = backupInfo?.snapshots || [];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setConfirmReset(false);
          setImportError('');
        }
        onOpenChange(next);
      }}
    >
      <DialogBackdrop />
      <DialogContent className="w-[min(94vw,38rem)] p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
          <div>
            <DialogTitle className="font-display text-lg font-semibold text-[#1C2420]">
              Backups, Offline Safety & Export
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5C6660] mt-0.5">
              Keep your trips safe even if your home server goes offline mid-trip.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close"
            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </DialogClose>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Layer 1: Phone Offline PWA */}
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#1E4D3B]" />
            <div>
              <div className="font-semibold">Offline Phone Mode Enabled (PWA)</div>
              <p className="mt-0.5 text-emerald-900/85 leading-relaxed">
                Your phone caches the entire app and your latest trips locally. Tap{' '}
                <strong>Share → Add to Home Screen</strong> before flying — even if your home server shuts
                down, you can still view and edit offline, and changes auto-sync when it comes back online.
              </p>
            </div>
          </div>

          {/* Layer 2: Emergency Standalone HTML + JSON Export */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#5C6660]">
              Offline Emergency Copy & JSON Export
            </div>
            <button
              type="button"
              onClick={handleExportOfflineHtml}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#1E4D3B]/30 bg-[#F4F8F6] px-4 py-3 text-left hover:bg-[#EAF2EE] transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 shrink-0 text-[#1E4D3B]" />
                <div>
                  <div className="text-sm font-semibold text-[#1C2420]">
                    Download Standalone Offline HTML Binder
                  </div>
                  <div className="text-[11px] text-[#5C6660]">
                    Single readable file of "{activeTrip.meta.title}" — save to iCloud / Files / email as a zero-server backup.
                  </div>
                </div>
              </div>
              <Download className="h-4 w-4 shrink-0 text-[#1E4D3B]" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportActiveTrip}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#DCD6C8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#1E4D3B]" /> Export Current Trip JSON
              </button>
              <button
                type="button"
                onClick={handleExportLibrary}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#DCD6C8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#1E4D3B]" /> Export All Trips ({store.trips.length})
              </button>
            </div>
          </div>

          {/* Layer 3: Automatic Off-Site Cloud Backup (Private GitHub Gist) */}
          <div className="space-y-2.5 border-t border-[#EAE5DA] pt-4">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#5C6660]">
                <Cloud className="h-3.5 w-3.5 text-[#1E4D3B]" /> Off-Site Cloud Backup (Private GitHub Gist)
              </div>
              {cloud?.enabled ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                  <ShieldCheck className="h-3 w-3" /> Active
                </span>
              ) : (
                <span className="rounded-full bg-[#EFECE4] px-2 py-0.5 text-[10px] font-semibold text-[#5C6660]">
                  Optional Setup
                </span>
              )}
            </div>

            {cloud?.enabled ? (
              <div className="rounded-xl border border-[#E5DFD3] bg-[#FAF8F4] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#5C6660]">
                    Last cloud sync: <strong className="text-[#1C2420]">{formatStamp(cloud.lastSuccessAt)}</strong>
                  </span>
                  {cloud.gistUrl && (
                    <a
                      href={cloud.gistUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1E4D3B] hover:underline"
                    >
                      Open Secret Gist <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                {cloud.gistId && (
                  <div className="text-[11px] text-[#5C6660]">
                    Gist ID: <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[#1C2420]">{cloud.gistId}</code>
                  </div>
                )}
                {cloud.lastError && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] text-red-700">
                    Last error: {cloud.lastError}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!!busyAction}
                    onClick={handleCloudPush}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#143629] disabled:opacity-50 cursor-pointer"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    {busyAction === 'cloud-push' ? 'Backing up…' : 'Backup to Cloud Now'}
                  </button>
                  {cloud.gistId && (
                    <button
                      type="button"
                      disabled={!!busyAction}
                      onClick={handleCloudRestore}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD6C8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2420] hover:bg-[#F3EFE6] disabled:opacity-50 cursor-pointer"
                    >
                      <CloudDownload className="h-3.5 w-3.5" />
                      {busyAction === 'cloud-restore' ? 'Restoring…' : 'Restore from Cloud'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-3.5 text-xs text-[#4A544F] space-y-1.5">
                <p>
                  To automatically mirror every edit to a <strong>private GitHub Gist</strong> (and auto-restore
                  if your home server drive ever dies), add <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">BACKUP_GIST_TOKEN</code>{' '}
                  in your <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">docker-compose.yml</code>.
                </p>
                <p className="text-[11px] text-[#5C6660]">
                  See the README for the 2-minute GitHub fine-grained token setup (only needs <em>Gists: Read &amp; Write</em>).
                </p>
              </div>
            )}
          </div>

          {/* Layer 4: Server Rolling Snapshots */}
          <div className="space-y-2.5 border-t border-[#EAE5DA] pt-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#5C6660]">
                <History className="h-3.5 w-3.5 text-[#1E4D3B]" /> Server Rolling Snapshots ({snapshots.length})
              </span>
              <button
                type="button"
                disabled={!!busyAction}
                onClick={handleTakeSnapshot}
                className="rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E4D3B] hover:bg-[#F4F8F6] cursor-pointer"
              >
                {busyAction === 'snapshot' ? 'Saving…' : '+ Snapshot Now'}
              </button>
            </div>

            {snapshots.length > 0 ? (
              <div className="max-h-36 overflow-y-auto rounded-xl border border-[#EAE5DA] divide-y divide-[#F0ECE3]">
                {snapshots.slice(0, 8).map((snap) => (
                  <div
                    key={snap.filename}
                    className="flex items-center justify-between gap-2 bg-white px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#1C2420]">{formatStamp(snap.createdAt)}</span>
                      <span className="ml-2 text-[11px] text-[#5C6660]">
                        v{snap.version} · {snap.tripCount} {snap.tripCount === 1 ? 'trip' : 'trips'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={!!busyAction}
                      onClick={() => handleRestoreSnapshot(snap.filename)}
                      className="rounded-md border border-[#DCD6C8] px-2 py-0.5 text-[11px] font-semibold text-[#2C4A63] hover:bg-[#FAF8F4] cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#5C6660]">
                Snapshots appear here automatically as edits are saved on the server.
              </p>
            )}
          </div>

          {/* Import JSON */}
          <div className="space-y-2 border-t border-[#EAE5DA] pt-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#5C6660]">Import JSON</div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D5CEC0] bg-[#FAF8F4] px-4 py-2.5 text-xs font-semibold text-[#1E4D3B] hover:border-[#1E4D3B] cursor-pointer"
            >
              <Upload className="h-4 w-4" /> Import Trip or Library JSON
            </button>
            {importError && (
              <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {importError}
              </p>
            )}
          </div>

          {/* Reset */}
          <div className="space-y-2 border-t border-[#EAE5DA] pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Workspace to Default Seed
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                <span className="text-xs text-red-800">
                  Reset all trips to the original England 2027 seed? (A snapshot is saved first.)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetWorkspace();
                    setConfirmReset(false);
                    onOpenChange(false);
                  }}
                  className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  Yes, Reset
                </button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
