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
  Image as ImageIcon,
  MapPin,
  Plus,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CURRENCIES, formatDateRangeLabel, uid } from '../utils/format.js';
import { COVER_PRESETS, enrichTripVisuals, getTripCountdown } from '../utils/covers.js';
import { createNewTrip } from '../../shared/tripTemplates.js';

const LEG_COLOR_SWATCHES = [
  { id: 'forest', label: 'Forest Green', hex: '#1E4D3B' },
  { id: 'terracotta', label: 'Terracotta', hex: '#B85233' },
  { id: 'navy', label: 'Slate Navy', hex: '#2C4A63' },
  { id: 'plum', label: 'Plum', hex: '#7E22CE' },
  { id: 'ochre', label: 'Ochre Gold', hex: '#D97706' },
];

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

function CoverPicker({ value, onChange }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6660]">
          <ImageIcon className="h-3.5 w-3.5 text-[#1E4D3B]" /> Cover Artwork
        </label>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {COVER_PRESETS.map((preset) => {
          const active = value === preset.url;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.url)}
              className={`group relative h-14 rounded-lg overflow-hidden border transition cursor-pointer ${
                active
                  ? 'border-[#1E4D3B] ring-2 ring-[#1E4D3B] ring-offset-1'
                  : 'border-[#DCD6C8] hover:border-[#8E9590]'
              }`}
              title={preset.label}
            >
              <img
                src={preset.url}
                alt={preset.label}
                className="h-full w-full object-cover group-hover:scale-105 transition"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1 py-0.5 text-[9px] font-semibold text-white truncate">
                {preset.label}
              </div>
              {active && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#1E4D3B] text-white shadow">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Or paste any image URL (/covers/... or https://...)"
        className="w-full rounded-lg border border-[#DCD6C8] bg-white px-3 py-1.5 text-xs"
      />
    </div>
  );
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
  const [newCover, setNewCover] = useState('/covers/mountains-alpine.jpg');
  const [newTemplate, setNewTemplate] = useState('family');

  // Edit settings form state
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
        coverImage: newCover,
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
      <DialogContent className="w-[min(94vw,46rem)] p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
          <div>
            <DialogTitle className="font-display text-xl font-semibold text-[#1C2420]">
              {activeView === 'list' && 'Your Trips'}
              {activeView === 'create' && 'Plan a New Trip'}
              {activeView === 'settings' && `Trip Settings — ${activeTrip?.meta?.title}`}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5C6660] mt-0.5">
              {activeView === 'list' && 'Switch between trips, duplicate a template, or start a new adventure.'}
              {activeView === 'create' && 'Auto-generates your day cards, cover artwork, currency settings, and starter checklists.'}
              {activeView === 'settings' && 'Customize cover art, dates, currencies, weather notes, and trip legs.'}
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

        <div className="p-6 max-h-[72vh] overflow-y-auto">
          {activeView === 'list' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {trips.map((rawTrip) => {
                  const trip = enrichTripVisuals(rawTrip);
                  const isActive = trip.id === activeTrip?.id;
                  const pack = getPackingStats(trip);
                  const bookedCount = (trip.bookings || []).filter((b) => b.status === 'booked').length;
                  const totalBookings = (trip.bookings || []).length;
                  const countdown = getTripCountdown(trip.meta.startDate, trip.meta.endDate);

                  return (
                    <div
                      key={trip.id}
                      className={`group rounded-2xl border overflow-hidden transition flex flex-col ${
                        isActive
                          ? 'border-[#1E4D3B] ring-2 ring-[#1E4D3B]/25 shadow-md bg-white'
                          : 'border-[#E7E2D8] bg-white hover:border-[#C8C1B2] hover:shadow-sm'
                      }`}
                    >
                      {/* Visual Photographic Cover Top */}
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTrip(trip.id);
                          onOpenChange(false);
                        }}
                        className="relative h-36 w-full text-left overflow-hidden cursor-pointer"
                      >
                        <img
                          src={trip.meta.coverImage || '/covers/mountains-alpine.jpg'}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15" />

                        <div className="relative z-10 flex h-full flex-col justify-between p-3.5 text-white">
                          <div className="flex items-center justify-between gap-2">
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#1E4D3B] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                                <Check className="h-3 w-3" /> Active Trip
                              </span>
                            ) : (
                              <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
                                {trip.days.length} Days
                              </span>
                            )}
                            {countdown && (
                              <span className="rounded-full bg-amber-400/25 border border-amber-200/40 px-2 py-0.5 text-[10px] font-bold text-amber-100 backdrop-blur-sm">
                                {countdown.label}
                              </span>
                            )}
                          </div>

                          <div>
                            <div className="font-display text-lg font-bold leading-snug">
                              {trip.meta.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/90">
                              <Calendar className="h-3 w-3 shrink-0" />
                              <span className="truncate">{trip.meta.dateRange}</span>
                            </div>
                          </div>
                        </div>
                      </button>

                      {/* Card Body */}
                      <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-1 text-xs text-[#5C6660]">
                          <div className="flex items-center gap-1.5 truncate">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E4D3B]" />
                            <span className="truncate">{trip.meta.locations}</span>
                          </div>
                          <div className="flex items-center gap-1.5 truncate">
                            <Users className="h-3.5 w-3.5 shrink-0 text-[#B85233]" />
                            <span className="truncate">{trip.meta.travelers}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 border-t border-[#F0ECE3] pt-2.5 text-[11px]">
                          <div>
                            <div className="flex justify-between text-[#5C6660] mb-1">
                              <span>Packing</span>
                              <span className="font-semibold text-[#1C2420]">{pack.pct}%</span>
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
                              {bookedCount}/{totalBookings} confirmed
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-[#F0ECE3] pt-2.5">
                          <span className="text-[11px] font-semibold text-[#5C6660]">
                            {trip.meta.localCurrency || 'GBP'} → {trip.meta.homeCurrency || 'CAD'}
                          </span>
                          <div className="flex items-center gap-1">
                            {isActive && (
                              <button
                                type="button"
                                onClick={openSettings}
                                title="Trip settings"
                                className="rounded-lg border border-[#DCD6C8] bg-white p-1.5 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
                              >
                                <Settings2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDuplicateTrip(trip.id)}
                              title="Duplicate trip"
                              className="rounded-lg border border-[#DCD6C8] bg-white p-1.5 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            {trips.length > 1 &&
                              (confirmDeleteId === trip.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteTrip(trip.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 cursor-pointer"
                                >
                                  Delete
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(trip.id)}
                                  title="Delete trip"
                                  className="rounded-lg border border-[#DCD6C8] bg-white p-1.5 text-[#5C6660] hover:text-red-600 hover:border-red-200 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Add New Trip Visual Card */}
                <button
                  type="button"
                  onClick={() => setMode('create')}
                  className="flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#D5CEC0] bg-[#FAF8F4] p-6 text-center text-[#1E4D3B] hover:border-[#1E4D3B] hover:bg-[#F4F8F6] transition cursor-pointer"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E4D3B]/10 text-[#1E4D3B]">
                    <Plus className="h-5 w-5" />
                  </span>
                  <span className="font-display text-base font-semibold">Plan Another Trip</span>
                  <span className="text-xs text-[#5C6660] max-w-[200px]">
                    Start fresh or clone an existing family packing list.
                  </span>
                </button>
              </div>
            </div>
          )}

          {activeView === 'create' && (
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <CoverPicker value={newCover} onChange={setNewCover} />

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

              <div className="sticky bottom-0 -mx-6 -mb-6 mt-4 flex justify-end gap-2 border-t border-[#EAE5DA] bg-[#FAF8F4] px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="rounded-lg border border-[#DCD6C8] bg-white px-4 py-2 text-sm font-medium text-[#5C6660] hover:bg-[#F3EFE6] cursor-pointer"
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
              <CoverPicker
                value={editMeta.coverImage || ''}
                onChange={(url) => setEditMeta({ ...editMeta, coverImage: url })}
              />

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
                    Weather, Laundry &amp; Trip Notes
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
                            coverImage: '',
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
                  <div key={leg.id} className="space-y-2 bg-white p-3 rounded-xl border border-[#EAE5DA]">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Dates (e.g. Feb 23–26)"
                        value={leg.dates}
                        onChange={(e) => {
                          const legs = [...editMeta.legs];
                          legs[idx] = { ...leg, dates: e.target.value };
                          setEditMeta({ ...editMeta, legs });
                        }}
                        className="sm:col-span-3 rounded-lg border border-[#DCD6C8] px-2.5 py-1.5 text-xs"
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
                        className="sm:col-span-4 rounded-lg border border-[#DCD6C8] px-2.5 py-1.5 text-xs font-medium"
                      />
                      <input
                        type="text"
                        placeholder="Subtitle (hotel / transport)"
                        value={leg.subtitle}
                        onChange={(e) => {
                          const legs = [...editMeta.legs];
                          legs[idx] = { ...leg, subtitle: e.target.value };
                          setEditMeta({ ...editMeta, legs });
                        }}
                        className="sm:col-span-5 rounded-lg border border-[#DCD6C8] px-2.5 py-1.5 text-xs"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Leg color">
                        {LEG_COLOR_SWATCHES.map((swatch) => {
                          const selected = (leg.color || 'forest') === swatch.id;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              aria-label={swatch.label}
                              title={swatch.label}
                              onClick={() => {
                                const legs = [...editMeta.legs];
                                legs[idx] = { ...leg, color: swatch.id };
                                setEditMeta({ ...editMeta, legs });
                              }}
                              style={{ backgroundColor: swatch.hex }}
                              className={`flex h-6 w-6 items-center justify-center rounded-md transition cursor-pointer ${
                                selected
                                  ? 'ring-2 ring-offset-2 ring-[#1C2420] scale-105'
                                  : 'opacity-80 hover:opacity-100 hover:scale-105'
                              }`}
                            >
                              {selected && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setEditMeta({
                            ...editMeta,
                            legs: editMeta.legs.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label="Remove leg"
                        title="Remove leg"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#5C6660] hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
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
