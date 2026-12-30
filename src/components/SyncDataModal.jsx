import { useRef, useState } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import { Download, RotateCcw, Upload, X } from 'lucide-react';

export function SyncDataModal({
  open,
  onOpenChange,
  store,
  activeTrip,
  onImportTrip,
  onImportLibrary,
  onResetWorkspace,
}) {
  const fileInputRef = useRef(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState('');

  function downloadJson(payload, filename) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportActiveTrip() {
    const slug = (activeTrip.meta.title || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadJson({ kind: 'wayfarer-trip', trip: activeTrip }, `${slug}-trip.json`);
  }

  function handleExportLibrary() {
    downloadJson({ kind: 'wayfarer-library', store }, `wayfarer-all-trips-${new Date().toISOString().slice(0, 10)}.json`);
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
      <DialogContent className="w-[min(92vw,32rem)] p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
          <div>
            <DialogTitle className="font-display text-lg font-semibold text-[#1C2420]">
              Backup, Export & Import
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5C6660] mt-0.5">
              Changes save automatically to the server. Export JSON anytime for offline backups.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close"
            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </DialogClose>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#5C6660]">Export</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportActiveTrip}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#DCD6C8] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#1E4D3B]" /> Current Trip JSON
              </button>
              <button
                type="button"
                onClick={handleExportLibrary}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#DCD6C8] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#1E4D3B]" /> All Trips ({store.trips.length})
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#EAE5DA] pt-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#5C6660]">Import</div>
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
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D5CEC0] bg-[#FAF8F4] px-4 py-3 text-sm font-semibold text-[#1E4D3B] hover:border-[#1E4D3B] cursor-pointer"
            >
              <Upload className="h-4 w-4" /> Import Trip or Library JSON
            </button>
            <p className="text-[11px] text-[#5C6660]">
              Importing a single trip adds it alongside your existing trips. Importing a full library replaces all trips.
            </p>
            {importError && (
              <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {importError}
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-[#EAE5DA] pt-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#5C6660]">Reset</div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Workspace to Default Seed
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                <span className="text-xs text-red-800">
                  Reset all trips to the original England 2027 seed? (A server backup is saved automatically.)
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
