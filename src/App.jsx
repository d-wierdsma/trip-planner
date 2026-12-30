import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import { Toast, ToastDescription, ToastRegion, ToastTitle, toast } from '@ui-sdk/react/toast';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Cloud,
  CloudOff,
  Compass,
  Download,
  Luggage,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Settings2,
  TicketCheck,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { createDefaultStore } from '../shared/defaultTripData.js';
import { ItineraryView } from './components/ItineraryView.jsx';
import { DiningView } from './components/DiningView.jsx';
import { PackingView } from './components/PackingView.jsx';
import { BookingsView } from './components/BookingsView.jsx';
import { BudgetView } from './components/BudgetView.jsx';
import { TripSwitcherModal } from './components/TripSwitcherModal.jsx';
import { SyncDataModal } from './components/SyncDataModal.jsx';
import { uid } from './utils/format.js';

const LOCAL_CACHE_KEY = 'wayfarer_trips_store_v1';
const PENDING_SYNC_KEY = 'wayfarer_pending_sync_v1';

function hasPendingOfflineEdits() {
  try {
    return localStorage.getItem(PENDING_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

function setPendingOfflineEdits(flag) {
  try {
    if (flag) localStorage.setItem(PENDING_SYNC_KEY, '1');
    else localStorage.removeItem(PENDING_SYNC_KEY);
  } catch {
    // ignore
  }
}

function loadLocalFallback() {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.trips) && parsed.trips.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultStore();
}

export default function App() {
  const [store, setStore] = useState(() => loadLocalFallback());
  const [syncState, setSyncState] = useState('loading'); // loading | saved | saving | offline
  const [activeTab, setActiveTab] = useState('itinerary');
  const [currencyMode, setCurrencyMode] = useState('both'); // local | home | both
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [tripModalInitialMode, setTripModalInitialMode] = useState('list');
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  const hydratedRef = useRef(false);
  const saveTimerRef = useRef(null);

  const pushStoreToServer = useCallback(async (targetStore, silent = false) => {
    setSyncState('saving');
    try {
      const res = await fetch('/api/trips', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store: targetStore }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setPendingOfflineEdits(false);
      setSyncState('saved');
      if (!silent) toast.success('Synced offline edits to server');
      return true;
    } catch {
      setPendingOfflineEdits(true);
      setSyncState('offline');
      return false;
    }
  }, []);

  const fetchFromServer = useCallback(
    async (showToast = false) => {
      // Never clobber unsynced offline edits when the server comes back online — push them first!
      if (hasPendingOfflineEdits()) {
        const local = loadLocalFallback();
        const pushed = await pushStoreToServer(local, !showToast);
        hydratedRef.current = true;
        if (pushed) return;
      }

      try {
        const res = await fetch('/api/trips');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const envelope = await res.json();
        if (envelope?.store?.trips?.length) {
          setStore(envelope.store);
          try {
            localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(envelope.store));
          } catch {
            // ignore
          }
          setSyncState('saved');
          if (showToast) toast.success('Synced latest trips from server');
        }
      } catch {
        setSyncState('offline');
        if (showToast) toast('Server unreachable — working from offline phone cache');
      } finally {
        hydratedRef.current = true;
      }
    },
    [pushStoreToServer]
  );

  useEffect(() => {
    fetchFromServer(false);
    const onOnline = () => fetchFromServer(true);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('online', onOnline);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [fetchFromServer]);

  const schedulePersist = useCallback(
    (nextStore) => {
      try {
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(nextStore));
      } catch {
        // ignore
      }
      if (!hydratedRef.current) return;
      setSyncState('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        pushStoreToServer(nextStore, true);
      }, 350);
    },
    [pushStoreToServer]
  );

  const updateStore = useCallback(
    (updater) => {
      setStore((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        schedulePersist(next);
        return next;
      });
    },
    [schedulePersist]
  );

  const activeTrip = useMemo(() => {
    return (
      store.trips.find((t) => t.id === store.activeTripId) ||
      store.trips[0] ||
      createDefaultStore().trips[0]
    );
  }, [store]);

  const updateActiveTrip = useCallback(
    (updater) => {
      updateStore((prev) => ({
        ...prev,
        trips: prev.trips.map((t) =>
          t.id === activeTrip.id ? (typeof updater === 'function' ? updater(t) : updater) : t
        ),
      }));
    },
    [activeTrip.id, updateStore]
  );

  function handleSelectTrip(tripId) {
    updateStore((prev) => ({ ...prev, activeTripId: tripId }));
    const found = store.trips.find((t) => t.id === tripId);
    if (found) toast.success(`Switched to ${found.meta.title}`);
  }

  function handleCreateTrip(newTrip) {
    updateStore((prev) => ({
      ...prev,
      activeTripId: newTrip.id,
      trips: [newTrip, ...prev.trips],
    }));
    setActiveTab('itinerary');
    toast.success(`Created "${newTrip.meta.title}"`);
  }

  function handleDuplicateTrip(sourceId, customTitle) {
    const src = store.trips.find((t) => t.id === sourceId);
    if (!src) return;
    const clone = JSON.parse(JSON.stringify(src));
    clone.id = `trip-${uid('t')}`;
    clone.meta.title = customTitle || `${src.meta.title} (Copy)`;
    // Reset packed checkboxes so the packing list is fresh for the new trip
    clone.packingCategories = (clone.packingCategories || []).map((cat) => ({
      ...cat,
      groups: (cat.groups || []).map((grp) => ({
        ...grp,
        items: (grp.items || []).map((item) => ({ ...item, packed: false })),
      })),
    }));
    updateStore((prev) => ({
      ...prev,
      activeTripId: clone.id,
      trips: [clone, ...prev.trips],
    }));
    toast.success(`Duplicated "${clone.meta.title}"`, {
      description: 'Packing checkboxes were reset for a fresh start.',
    });
  }

  function handleDeleteTrip(tripId) {
    if (store.trips.length <= 1) return;
    updateStore((prev) => {
      const remaining = prev.trips.filter((t) => t.id !== tripId);
      const nextActive = prev.activeTripId === tripId ? remaining[0].id : prev.activeTripId;
      return { ...prev, activeTripId: nextActive, trips: remaining };
    });
    toast('Trip deleted');
  }

  function handleImportTrip(importedTrip) {
    const copy = JSON.parse(JSON.stringify(importedTrip));
    copy.id = `trip-${uid('imp')}`;
    updateStore((prev) => ({
      ...prev,
      activeTripId: copy.id,
      trips: [copy, ...prev.trips],
    }));
    toast.success(`Imported "${copy.meta?.title || 'Trip'}"`);
  }

  function handleImportLibrary(importedStore) {
    updateStore(importedStore);
    toast.success(`Imported ${importedStore.trips.length} trips`);
  }

  function handleRestoreEnvelope(envelope) {
    if (!envelope?.store?.trips?.length) return;
    setStore(envelope.store);
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(envelope.store));
    } catch {
      // ignore
    }
    setPendingOfflineEdits(false);
    setSyncState('saved');
  }

  async function handleResetWorkspace() {
    try {
      const res = await fetch('/api/trips/reset', { method: 'POST' });
      if (res.ok) {
        const fresh = await res.json();
        setStore(fresh.store);
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(fresh.store));
        setSyncState('saved');
        toast.success('Workspace reset to default seed');
        return;
      }
    } catch {
      // fall through to local reset
    }
    const fresh = createDefaultStore();
    updateStore(fresh);
    toast.success('Workspace reset locally');
  }

  // Summary counters for tab badges
  const packingSummary = useMemo(() => {
    let total = 0;
    let packed = 0;
    for (const cat of activeTrip.packingCategories || []) {
      for (const grp of cat.groups || []) {
        for (const item of grp.items || []) {
          total += 1;
          if (item.packed) packed += 1;
        }
      }
    }
    return { total, packed, pct: total ? Math.round((packed / total) * 100) : 0 };
  }, [activeTrip.packingCategories]);

  const bookingsDone = useMemo(() => {
    const list = activeTrip.bookings || [];
    return {
      booked: list.filter((b) => b.status === 'booked').length,
      total: list.length,
    };
  }, [activeTrip.bookings]);

  const localCurrency = activeTrip.meta.localCurrency || 'GBP';
  const homeCurrency = activeTrip.meta.homeCurrency || 'CAD';
  const showCurrencyToggle = localCurrency !== homeCurrency;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Sticky App Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5DFD3] bg-[#F9F7F2]/92 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand + Trip Switcher */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E4D3B] text-white shadow-sm">
              <Compass className="h-5 w-5" />
            </div>

            <button
              type="button"
              onClick={() => {
                setTripModalInitialMode('list');
                setTripModalOpen(true);
              }}
              className="group flex items-center gap-2 rounded-xl border border-[#DFD8CA] bg-white px-3 py-1.5 text-left hover:border-[#1E4D3B] transition min-w-0 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-sm sm:text-base font-bold text-[#1C2420] truncate max-w-[180px] sm:max-w-[260px]">
                    {activeTrip.meta.title}
                  </span>
                  <span className="hidden sm:inline-block rounded-full bg-[#EFECE4] px-2 py-0.5 text-[10px] font-bold text-[#5C6660]">
                    {store.trips.length} {store.trips.length === 1 ? 'trip' : 'trips'}
                  </span>
                </div>
                <div className="text-[11px] text-[#5C6660] truncate max-w-[220px]">
                  {activeTrip.meta.dateRange}
                </div>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#5C6660] group-hover:text-[#1E4D3B]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setTripModalInitialMode('create');
                setTripModalOpen(true);
              }}
              title="Plan a new trip"
              className="hidden md:inline-flex items-center gap-1 rounded-xl border border-[#DCD6C8] bg-white px-2.5 py-2 text-xs font-semibold text-[#1E4D3B] hover:bg-[#F4F8F6] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> New Trip
            </button>
          </div>

          {/* Right Controls: Sync Status, Currency Toggle, Export, Print */}
          <div className="flex items-center gap-2">
            {showCurrencyToggle && (
              <SegmentedControl
                aria-label="Currency display"
                value={currencyMode}
                onValueChange={(v) => v && setCurrencyMode(v)}
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="both">Both</SegmentedControlItem>
                <SegmentedControlItem value="local">{localCurrency}</SegmentedControlItem>
                <SegmentedControlItem value="home">{homeCurrency}</SegmentedControlItem>
              </SegmentedControl>
            )}

            <button
              type="button"
              onClick={() => fetchFromServer(true)}
              title="Click to pull latest edits from server"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                syncState === 'saved'
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                  : syncState === 'saving'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-[#DCD6C8] bg-white text-[#5C6660]'
              }`}
            >
              {syncState === 'saved' && <Cloud className="h-3.5 w-3.5 text-[#1E4D3B]" />}
              {syncState === 'saving' && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
              {(syncState === 'offline' || syncState === 'loading') && (
                <CloudOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {syncState === 'saved'
                  ? 'Synced'
                  : syncState === 'saving'
                  ? 'Saving…'
                  : syncState === 'loading'
                  ? 'Loading'
                  : 'Local'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              title="Export / Import JSON"
              className="rounded-xl border border-[#DCD6C8] bg-white p-2 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
            >
              <Download className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              title="Print current view"
              className="hidden sm:inline-flex rounded-xl border border-[#DCD6C8] bg-white p-2 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* Trip Editorial Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-[#E3DDD1] bg-gradient-to-br from-[#1E4D3B] via-[#1B4535] to-[#143629] px-6 py-6 text-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-emerald-100 backdrop-blur-sm">
                <CalendarDays className="h-3.5 w-3.5" />
                {activeTrip.meta.dateRange} · {(activeTrip.days || []).length} Days
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {activeTrip.meta.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-sm text-emerald-100/90">
                {activeTrip.meta.locations && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-amber-300" />
                    {activeTrip.meta.locations}
                  </span>
                )}
                {activeTrip.meta.travelers && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-amber-300" />
                    {activeTrip.meta.travelers}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTripModalInitialMode('settings');
                setTripModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer no-print"
            >
              <Settings2 className="h-3.5 w-3.5" /> Edit Trip Details
            </button>
          </div>
        </section>

        {/* Primary View Tabs (ui-sdk Tabs) */}
        <Tabs value={activeTab} onValueChange={(v) => v && setActiveTab(v)} className="space-y-6">
          <TabsList
            aria-label="Trip sections"
            className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[#E5DFD3] bg-white p-1.5 shadow-[0_1px_4px_rgba(28,36,32,0.03)] no-print"
          >
            {[
              {
                value: 'itinerary',
                label: 'Itinerary',
                icon: CalendarDays,
                badge: `${(activeTrip.days || []).length}d`,
              },
              {
                value: 'dining',
                label: 'Dining',
                icon: Utensils,
                badge: `${(activeTrip.dining || []).length}`,
              },
              {
                value: 'packing',
                label: 'Packing',
                icon: Luggage,
                badge: `${packingSummary.pct}%`,
              },
              {
                value: 'bookings',
                label: 'Bookings',
                icon: TicketCheck,
                badge: `${bookingsDone.booked}/${bookingsDone.total}`,
              },
              {
                value: 'budget',
                label: 'Budget',
                icon: Wallet,
                badge: localCurrency,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTab
                  key={tab.value}
                  value={tab.value}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-[#5C6660] transition hover:bg-[#FAF8F4] hover:text-[#1C2420] data-selected:bg-[#1E4D3B] data-selected:text-white cursor-pointer"
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  <span className="rounded-full bg-black/8 px-1.5 py-0.5 text-[11px] font-bold">
                    {tab.badge}
                  </span>
                </TabsTab>
              );
            })}
          </TabsList>

          <TabsPanel value="itinerary">
            <ItineraryView
              trip={activeTrip}
              currencyMode={currencyMode}
              onUpdateTrip={updateActiveTrip}
            />
          </TabsPanel>

          <TabsPanel value="dining">
            <DiningView
              trip={activeTrip}
              currencyMode={currencyMode}
              onUpdateTrip={updateActiveTrip}
            />
          </TabsPanel>

          <TabsPanel value="packing">
            <PackingView trip={activeTrip} onUpdateTrip={updateActiveTrip} />
          </TabsPanel>

          <TabsPanel value="bookings">
            <BookingsView
              trip={activeTrip}
              currencyMode={currencyMode}
              onUpdateTrip={updateActiveTrip}
            />
          </TabsPanel>

          <TabsPanel value="budget">
            <BudgetView
              trip={activeTrip}
              currencyMode={currencyMode}
              onUpdateTrip={updateActiveTrip}
            />
          </TabsPanel>
        </Tabs>
      </main>

      {/* Modals */}
      <TripSwitcherModal
        key={`${tripModalOpen}-${tripModalInitialMode}-${activeTrip.id}`}
        open={tripModalOpen}
        onOpenChange={setTripModalOpen}
        initialMode={tripModalInitialMode}
        trips={store.trips}
        activeTrip={activeTrip}
        onSelectTrip={handleSelectTrip}
        onCreateTrip={handleCreateTrip}
        onDuplicateTrip={handleDuplicateTrip}
        onDeleteTrip={handleDeleteTrip}
        onUpdateTripMeta={(meta) => {
          updateActiveTrip((prev) => ({ ...prev, meta }));
          toast.success('Trip settings updated');
        }}
      />

      <SyncDataModal
        open={syncModalOpen}
        onOpenChange={setSyncModalOpen}
        store={store}
        activeTrip={activeTrip}
        onImportTrip={handleImportTrip}
        onImportLibrary={handleImportLibrary}
        onRestoreEnvelope={handleRestoreEnvelope}
        onResetWorkspace={handleResetWorkspace}
      />

      {/* Global Toast Region */}
      <ToastRegion>
        {() => (
          <Toast>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <ToastTitle className="font-semibold text-sm" />
                <ToastDescription className="text-xs text-neutral-300 mt-0.5" />
              </div>
            </div>
          </Toast>
        )}
      </ToastRegion>
    </div>
  );
}
