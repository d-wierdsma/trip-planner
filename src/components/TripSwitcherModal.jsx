import { useState } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import { Progress, ProgressIndicator, ProgressTrack } from '@ui-sdk/react/progress';
import {
  Calendar,
  Check,
  Copy,
  Globe2,
  MapPin,
  Plus,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CURRENCIES, LEG_PALETTE, formatDateRangeLabel, uid } from '../utils/format.js';
import { createNewTrip } from '../../shared/tripTemplates.js';

function getPackingStats(trip) {
  let total = 0;
  let packed = 0;
  for (const cat of trip.packingCategories || []) {
    for (const grp of cat.groups || []) {
      for (const item of grp.items || []) {
        total += 1;
        if (item.packed) packed += 1;
      }
    }
  }
  return { total, packed, pct: total ? Math.round((packed / total) * 100) : 0 };
}

export function TripSwitcherModal({
  open,
  onOpenChange,
  initialMode = 'list',
  trips,
  activeTrip,
  onSelectTrip,
  onCreateTrip,
  onDuplicateTrip,
  onDeleteTrip,
  onUpdateTripMeta,
}) {
  const [mode, setMode] = useState(initialMode);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Create form state
  const [newTitle, setNewTitle] = useState('');
  const [newLocations, setNewLocations] = useState('');
  const [newTravelers, setNewTravelers] = useState(activeTrip?.meta?.travelers || '2 Adults');
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [newLocalCurrency, setNewLocalCurrency] = useState('EUR');
  const [newHomeCurrency, setNewHomeCurrency] = useState('CAD');
  const [newRate, setNewRate] = useState('1.55');
  const [newTemplate, setNewTemplate] = useState('family');

  // Edit settings form state (initialized from activeTrip so opening directly in settings mode works)
  const [editMeta, setEditMeta] = useState(() =>
    activeTrip?.meta
      ? {
          ...activeTrip.meta,
          legs: (activeTrip.meta.legs || []).map((l) => ({ ...l })),
        }
      : null
  );

  function openSettings() {
    setEditMeta({
      ...activeTrip.meta,
      legs: (activeTrip.meta.legs || []).map((l) => ({ ...l })),
    });
    setMode('settings');
  }

  function handleCurrencySelect(code) {
    setNewLocalCurrency(code);
    if (code === newHomeCurrency) {
      setNewRate('1');
    } else if (CURRENCIES[code]) {
      setNewRate(String(CURRENCIES[code].defaultToCad));
    }
  }

  function handleCreateSubmit(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    if (newTemplate === 'clone' && activeTrip) {
      onDuplicateTrip(activeTrip.id, newTitle.trim());
    } else {
      const trip = createNewTrip({
        title: newTitle.trim(),
        locations: newLocations.trim(),
        travelers: newTravelers.trim(),
        startDate: newStart,
        endDate: newEnd,
        localCurrency: newLocalCurrency,
        homeCurrency: newHomeCurrency,
        exchangeRate: Number(newRate) || 1,
        template: newTemplate,
      });
      onCreateTrip(trip);
    }
    setNewTitle('');
    setNewLocations('');
    setNewStart('');
    setNewEnd('');
    setMode('list');
    onOpenChange(false);
  }

  function handleSaveSettings(e) {
    e.preventDefault();
    if (!editMeta) return;
    const computedDateRange =
      editMeta.startDate && editMeta.endDate
        ? formatDateRangeLabel(editMeta.startDate, editMeta.endDate)
        : editMeta.dateRange;
    onUpdateTripMeta({
      ...editMeta,
      dateRange: editMeta.dateRange?.trim() || computedDateRange,
      exchangeRate: Number(editMeta.exchangeRate) || 1,
    });
    setMode('list');
    onOpenChange(false);
  }

  function handleOpenChange(nextOpen) {
    if (!nextOpen) {
      setConfirmDeleteId(null);
      setMode('list');
    }
    onOpenChange(nextOpen);
  }

  const activeView = mode;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogBackdrop />
      <DialogContent className="w-[min(94vw,44rem)] p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
          <div>
            <DialogTitle className="font-display text-xl font-semibold text-[#1C2420]">
              {activeView === 'list' && 'Your Trips'}
              {activeView === 'create' && 'Plan a New Trip'}
              {activeView === 'settings' && `Trip Settings — ${activeTrip?.meta?.title}`}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5C6660] mt-0.5">
              {activeView === 'list' && 'Switch between trips, duplicate a template, or start a new adventure.'}
              {activeView === 'create' && 'Auto-generates your day cards, currency settings, and starter checklists.'}
              {activeView === 'settings' && 'Customize trip metadata, currencies, weather tips, and trip legs.'}
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close"
            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-[#EAE5DA] hover:text-[#1C2420] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </DialogClose>
        </div>

        {/* Sub-navigation tabs inside modal */}
        <div className="flex items-center gap-2 border-b border-[#EAE5DA] bg-white px-6 py-2.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode('list')}
            className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
              activeView === 'list'
                ? 'bg-[#1E4D3B] text-white'
                : 'text-[#5C6660] hover:bg-[#F3EFE6]'
            }`}
          >
            All Trips ({trips.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition cursor-pointer ${
              activeView === 'create'
                ? 'bg-[#1E4D3B] text-white'
                : 'text-[#5C6660] hover:bg-[#F3EFE6]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" /> New Trip
          </button>
          {activeTrip && (
            <button
              type="button"
              onClick={openSettings}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition cursor-pointer ${
                activeView === 'settings'
                  ? 'bg-[#1E4D3B] text-white'
                  : 'text-[#5C6660] hover:bg-[#F3EFE6]'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" /> Current Trip Settings
            </button>
          )}
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {activeView === 'list' && (
            <div className="space-y-3">
              {trips.map((trip) => {
                const isActive = trip.id === activeTrip?.id;
                const pack = getPackingStats(trip);
                const bookedCount = (trip.bookings || []).filter((b) => b.status === 'booked').length;
                const totalBookings = (trip.bookings || []).length;

                return (
                  <div
                    key={trip.id}
                    className={`rounded-xl border p-4 transition ${
                      isActive
                        ? 'border-[#1E4D3B] bg-[#F4F8F6] ring-1 ring-[#1E4D3B]/20'
                        : 'border-[#E7E2D8] bg-white hover:border-[#C8C1B2]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTrip(trip.id);
                          onOpenChange(false);
                        }}
                        className="text-left flex-1 min-w-[200px] cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-display text-lg font-semibold text-[#1C2420]">
                            {trip.meta.title}
                          </span>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#1E4D3B] px-2 py-0.5 text-[11px] font-semibold text-white">
                              <Check className="h-3 w-3" /> Active
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C6660]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {trip.meta.dateRange} ({trip.days.length} days)
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {trip.meta.locations}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {trip.meta.travelers}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5">
                        {isActive && (
                          <button
                            type="button"
                            onClick={openSettings}
                            title="Trip settings"
                            className="rounded-lg border border-[#DCD6C8] bg-white p-2 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
                          >
                            <Settings2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDuplicateTrip(trip.id)}
                          title="Duplicate trip (reuses itinerary & resets packing checks)"
                          className="rounded-lg border border-[#DCD6C8] bg-white p-2 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        {trips.length > 1 && (
                          confirmDeleteId === trip.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTrip(trip.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(trip.id)}
                              title="Delete trip"
                              className="rounded-lg border border-[#DCD6C8] bg-white p-2 text-[#5C6660] hover:text-red-600 hover:border-red-200 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-[#E7E2D8]/80 pt-3 text-xs">
                      <div>
                        <div className="flex justify-between text-[#5C6660] mb-1">
                          <span>Packing</span>
                          <span className="font-semibold text-[#1C2420]">{pack.packed}/{pack.total}</span>
                        </div>
                        <Progress value={pack.pct} aria-label="Packing progress">
                          <ProgressTrack>
                            <ProgressIndicator />
                          </ProgressTrack>
                        </Progress>
                      </div>
                      <div className="flex flex-col justify-center">
                        <span className="text-[#5C6660]">Bookings</span>
                        <span className="font-semibold text-[#1C2420]">
                          {bookedCount} of {totalBookings} booked
                        </span>
                      </div>
                      <div className="flex flex-col justify-center">
                        <span className="text-[#5C6660]">Currency</span>
                        <span className="font-semibold text-[#1C2420]">
                          {trip.meta.localCurrency || 'GBP'} → {trip.meta.homeCurrency || 'CAD'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setMode('create')}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D5CEC0] bg-[#FAF8F4] py-4 text-sm font-semibold text-[#1E4D3B] hover:border-[#1E4D3B] hover:bg-[#F4F8F6] transition cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Create Another Trip
              </button>
            </div>
          )}

          {activeView === 'create' && (
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Trip Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Japan Autumn 2027, Banff Summer Road Trip"
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Destinations / Bases
                  </label>
                  <input
                    type="text"
                    value={newLocations}
                    onChange={(e) => setNewLocations(e.target.value)}
                    placeholder="e.g., Tokyo, Kyoto & Osaka"
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Travelers
                  </label>
                  <input
                    type="text"
                    value={newTravelers}
                    onChange={(e) => setNewTravelers(e.target.value)}
                    placeholder="e.g., 2 Adults, Aletta & Lucy"
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Start Date (auto-builds days)
                  </label>
                  <input
                    type="date"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={newEnd}
                    min={newStart || undefined}
                    onChange={(e) => setNewEnd(e.target.value)}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Destination Currency
                  </label>
                  <select
                    value={newLocalCurrency}
                    onChange={(e) => handleCurrencySelect(e.target.value)}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-sm"
                  >
                    {Object.values(CURRENCIES).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol.trim()})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Home Currency
                  </label>
                  <select
                    value={newHomeCurrency}
                    onChange={(e) => setNewHomeCurrency(e.target.value)}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-sm"
                  >
                    {Object.values(CURRENCIES).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol.trim()})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    1 {newLocalCurrency} = ? {newHomeCurrency}
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    value={newRate}
                    onChange={(e) => setNewRate(e.target.value)}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5C6660] mb-1.5">
                  Starter Template
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'family', title: 'Family Trip Starter', desc: 'Kids + adults packing list & starter bookings' },
                    { id: 'blank', title: 'Clean Blank Slate', desc: 'Minimal checklist ready to build from scratch' },
                    { id: 'clone', title: 'Clone Current Trip', desc: `Copy "${activeTrip?.meta?.title}" structure` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewTemplate(opt.id)}
                      className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                        newTemplate === opt.id
                          ? 'border-[#1E4D3B] bg-[#F4F8F6]'
                          : 'border-[#E7E2D8] bg-white hover:border-[#C8C1B2]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#1C2420]">{opt.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#5C6660]">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="rounded-lg border border-[#DCD6C8] px-4 py-2 text-sm font-medium text-[#5C6660] hover:bg-[#F3EFE6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Create Trip
                </button>
              </div>
            </form>
          )}

          {activeView === 'settings' && editMeta && (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Trip Name</label>
                  <input
                    required
                    type="text"
                    value={editMeta.title}
                    onChange={(e) => setEditMeta({ ...editMeta, title: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Display Date Range</label>
                  <input
                    type="text"
                    value={editMeta.dateRange}
                    onChange={(e) => setEditMeta({ ...editMeta, dateRange: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Locations</label>
                  <input
                    type="text"
                    value={editMeta.locations}
                    onChange={(e) => setEditMeta({ ...editMeta, locations: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Travelers</label>
                  <input
                    type="text"
                    value={editMeta.travelers}
                    onChange={(e) => setEditMeta({ ...editMeta, travelers: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Destination Currency</label>
                  <select
                    value={editMeta.localCurrency || 'GBP'}
                    onChange={(e) => setEditMeta({ ...editMeta, localCurrency: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-sm"
                  >
                    {Object.values(CURRENCIES).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Exchange Rate (1 {editMeta.localCurrency || 'GBP'} → {editMeta.homeCurrency || 'CAD'})
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={editMeta.exchangeRate}
                    onChange={(e) => setEditMeta({ ...editMeta, exchangeRate: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Weather, Laundry & Trip Notes
                  </label>
                  <textarea
                    rows={3}
                    value={editMeta.weatherNote || ''}
                    onChange={(e) => setEditMeta({ ...editMeta, weatherNote: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Manage Trip Legs / Bases */}
              <div className="rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C2420]">
                    <Globe2 className="h-4 w-4 text-[#1E4D3B]" /> Trip Legs / Bases
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditMeta({
                        ...editMeta,
                        legs: [
                          ...(editMeta.legs || []),
                          {
                            id: `leg-${uid('l')}`,
                            dates: '',
                            title: 'New Base',
                            subtitle: '',
                            color: 'navy',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#DCD6C8] px-2.5 py-1 text-xs font-semibold text-[#1E4D3B] hover:bg-[#F4F8F6] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Leg
                  </button>
                </div>

                {(editMeta.legs || []).map((leg, idx) => (
                  <div key={leg.id} className="grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-lg border border-[#EAE5DA]">
                    <input
                      type="text"
                      placeholder="Dates"
                      value={leg.dates}
                      onChange={(e) => {
                        const legs = [...editMeta.legs];
                        legs[idx] = { ...leg, dates: e.target.value };
                        setEditMeta({ ...editMeta, legs });
                      }}
                      className="col-span-3 rounded border border-[#DCD6C8] px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Base Title"
                      value={leg.title}
                      onChange={(e) => {
                        const legs = [...editMeta.legs];
                        legs[idx] = { ...leg, title: e.target.value };
                        setEditMeta({ ...editMeta, legs });
                      }}
                      className="col-span-4 rounded border border-[#DCD6C8] px-2 py-1 text-xs font-medium"
                    />
                    <input
                      type="text"
                      placeholder="Subtitle (hotel / transit)"
                      value={leg.subtitle}
                      onChange={(e) => {
                        const legs = [...editMeta.legs];
                        legs[idx] = { ...leg, subtitle: e.target.value };
                        setEditMeta({ ...editMeta, legs });
                      }}
                      className="col-span-3 rounded border border-[#DCD6C8] px-2 py-1 text-xs"
                    />
                    <select
                      value={leg.color || 'forest'}
                      onChange={(e) => {
                        const legs = [...editMeta.legs];
                        legs[idx] = { ...leg, color: e.target.value };
                        setEditMeta({ ...editMeta, legs });
                      }}
                      className="col-span-1 rounded border border-[#DCD6C8] px-1 py-1 text-xs"
                      aria-label="Leg color"
                    >
                      {Object.keys(LEG_PALETTE)
                        .filter((c) => c !== 'slate')
                        .map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setEditMeta({
                          ...editMeta,
                          legs: editMeta.legs.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove leg"
                      className="col-span-1 flex justify-center text-[#5C6660] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="sticky bottom-0 -mx-6 -mb-6 mt-4 flex justify-end gap-2 border-t border-[#EAE5DA] bg-[#FAF8F4] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="rounded-lg border border-[#DCD6C8] bg-white px-4 py-2 text-sm font-medium text-[#5C6660] hover:bg-[#F3EFE6] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                >
                  Save Settings
                </button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
