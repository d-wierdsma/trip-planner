import { useMemo, useState } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';
import { Toggle } from '@ui-sdk/react/toggle';
import { toast } from '@ui-sdk/react/toast';
import {
  Coffee,
  ExternalLink,
  Heart,
  MapPin,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  Utensils,
  Wine,
  X,
} from 'lucide-react';
import { formatRange, googleMapsUrl, uid } from '../utils/format.js';

const CATEGORY_META = {
  cafe: { label: 'Cafes & Quick Bites', short: 'Cafe', icon: Coffee, badge: 'bg-amber-50 text-amber-900 border-amber-200' },
  pub: { label: 'Casual Pubs & Lunches', short: 'Pub / Lunch', icon: Utensils, badge: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
  sitdown: { label: 'Sit-Down & Evening', short: 'Sit-Down', icon: Wine, badge: 'bg-rose-50 text-rose-900 border-rose-200' },
};

export function DiningView({ trip, currencyMode, onUpdateTrip }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dayFilter, setDayFilter] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [editingSpot, setEditingSpot] = useState(null);
  const [isNewSpot, setIsNewSpot] = useState(false);

  const dayMap = useMemo(() => {
    const m = new Map();
    for (const d of trip.days || []) m.set(d.id, d);
    return m;
  }, [trip.days]);

  const pinnedLookup = useMemo(() => {
    const set = new Set();
    for (const d of trip.days || []) {
      for (const mealId of d.pinnedMealIds || []) {
        set.add(`${d.id}::${mealId}`);
      }
    }
    return set;
  }, [trip.days]);

  const filteredSpots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (trip.dining || []).filter((spot) => {
      if (categoryFilter !== 'all' && spot.category !== categoryFilter) return false;
      if (dayFilter !== 'all' && spot.dayId !== dayFilter) return false;
      if (onlyFavorites && !spot.favorite && !pinnedLookup.has(`${spot.dayId}::${spot.id}`)) {
        return false;
      }
      if (!q) return true;
      return [spot.name, spot.description, spot.area, spot.distance, ...(spot.tags || []), spot.notes]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [trip.dining, categoryFilter, dayFilter, onlyFavorites, search, pinnedLookup]);

  // Group chronologically by day order
  const groupedByDay = useMemo(() => {
    const groups = [];
    const byDay = new Map();
    for (const spot of filteredSpots) {
      const key = spot.dayId || 'unassigned';
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(spot);
    }
    for (const day of trip.days || []) {
      if (byDay.has(day.id)) {
        groups.push({ day, spots: byDay.get(day.id) });
        byDay.delete(day.id);
      }
    }
    for (const [key, spots] of byDay.entries()) {
      groups.push({ day: { id: key, shortDate: 'Any Day', dayOfWeek: '', title: 'General Dining Ideas' }, spots });
    }
    return groups;
  }, [filteredSpots, trip.days]);

  function handleToggleFavorite(spotId) {
    onUpdateTrip((prev) => ({
      ...prev,
      dining: prev.dining.map((d) => (d.id === spotId ? { ...d, favorite: !d.favorite } : d)),
    }));
  }

  function handleTogglePin(spot) {
    if (!spot.dayId || !dayMap.has(spot.dayId)) {
      toast('Assign a day first to pin this restaurant to your itinerary.');
      return;
    }
    const isPinned = pinnedLookup.has(`${spot.dayId}::${spot.id}`);
    onUpdateTrip((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.id !== spot.dayId) return day;
        const current = day.pinnedMealIds || [];
        return {
          ...day,
          pinnedMealIds: isPinned
            ? current.filter((id) => id !== spot.id)
            : [...current, spot.id],
        };
      }),
    }));
    toast.success(isPinned ? 'Unpinned from day' : 'Pinned to itinerary day', {
      description: `${spot.name} (${dayMap.get(spot.dayId)?.shortDate})`,
    });
  }

  function openAddSpot() {
    setIsNewSpot(true);
    setEditingSpot({
      id: uid('dine'),
      dayId: dayFilter !== 'all' ? dayFilter : trip.days[0]?.id || '',
      category: categoryFilter !== 'all' ? categoryFilter : 'pub',
      name: '',
      area: trip.meta.locations?.split(',')[0]?.trim() || '',
      description: '',
      priceMin: 12,
      priceMax: 22,
      distance: '',
      tagsText: '',
      favorite: false,
      notes: '',
    });
  }

  function handleSaveSpot(e) {
    e.preventDefault();
    if (!editingSpot?.name?.trim()) return;
    const cleaned = {
      ...editingSpot,
      priceMin: Number(editingSpot.priceMin) || 0,
      priceMax: Number(editingSpot.priceMax) || 0,
      tags: (editingSpot.tagsText || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };
    delete cleaned.tagsText;

    onUpdateTrip((prev) => ({
      ...prev,
      dining: isNewSpot
        ? [...(prev.dining || []), cleaned]
        : (prev.dining || []).map((d) => (d.id === cleaned.id ? cleaned : d)),
    }));
    setEditingSpot(null);
    toast.success(isNewSpot ? 'Restaurant added' : 'Restaurant updated');
  }

  function handleDeleteSpot(spotId) {
    onUpdateTrip((prev) => ({
      ...prev,
      dining: (prev.dining || []).filter((d) => d.id !== spotId),
      days: prev.days.map((day) => ({
        ...day,
        pinnedMealIds: (day.pinnedMealIds || []).filter((id) => id !== spotId),
      })),
    }));
    setEditingSpot(null);
    toast('Restaurant removed');
  }

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A827D]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search restaurants, pubs, dishes, tags..."
              className="w-full rounded-xl border border-[#E2DDD2] bg-[#FAF8F4] py-2 pl-9 pr-3 text-sm focus:bg-white focus:border-[#1E4D3B] focus:outline-none"
            />
          </div>

          <select
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value)}
            aria-label="Filter by day"
            className="w-full sm:w-auto rounded-xl border border-[#E2DDD2] bg-white px-3 py-2 text-sm text-[#1C2420]"
          >
            <option value="all">All Days ({(trip.dining || []).length} spots)</option>
            {(trip.days || []).map((day) => (
              <option key={day.id} value={day.id}>
                {day.shortDate} ({day.dayOfWeek}) — {day.base || day.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openAddSpot}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Spot
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="max-w-full overflow-x-auto no-scrollbar">
            <SegmentedControl
              aria-label="Dining category"
              value={categoryFilter}
              onValueChange={(val) => val && setCategoryFilter(val)}
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">All</SegmentedControlItem>
              <SegmentedControlItem value="cafe">Cafes</SegmentedControlItem>
              <SegmentedControlItem value="pub">Pubs</SegmentedControlItem>
              <SegmentedControlItem value="sitdown">Sit-Down</SegmentedControlItem>
            </SegmentedControl>
          </div>

          <Toggle
            pressed={onlyFavorites}
            onPressedChange={setOnlyFavorites}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD6C8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C6660] hover:bg-[#FAF8F4] data-pressed:border-[#B85233] data-pressed:bg-[#FDF6F2] data-pressed:text-[#B85233] cursor-pointer"
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            Favorites & Pinned Only
          </Toggle>
        </div>
      </div>

      {/* Results Grouped Chronologically by Day */}
      {groupedByDay.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D5CEC0] bg-white/70 p-10 text-center">
          <p className="font-display text-lg text-[#1C2420]">No dining spots found.</p>
          <p className="mt-1 text-sm text-[#5C6660]">
            Adjust your filters or add a local restaurant or cafe for this trip.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDay.map(({ day, spots }) => (
            <section key={day.id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5DFD3] pb-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="rounded-lg bg-[#1E4D3B] px-2.5 py-0.5 text-xs font-bold text-white">
                    {day.shortDate} {day.dayOfWeek && `(${day.dayOfWeek})`}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-[#1C2420]">{day.title}</h3>
                </div>
                <span className="text-xs text-[#5C6660]">{spots.length} recommendations</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {spots.map((spot) => {
                  const cat = CATEGORY_META[spot.category] || CATEGORY_META.pub;
                  const isPinned = pinnedLookup.has(`${spot.dayId}::${spot.id}`);

                  return (
                    <div
                      key={spot.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                        isPinned
                          ? 'border-[#B85233]/50 bg-[#FFFDFB] ring-1 ring-[#B85233]/15'
                          : 'border-[#E7E2D8] bg-white hover:border-[#CFC8B9]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cat.badge}`}>
                            {cat.short}
                          </span>
                          <span className="text-xs font-semibold text-[#1E4D3B]">
                            {spot.priceMin === 0 && spot.priceMax === 0
                              ? 'Included / Free'
                              : formatRange(spot.priceMin, spot.priceMax, currencyMode, trip.meta)}
                          </span>
                        </div>

                        <h4 className="mt-2 font-display text-base font-semibold text-[#1C2420] leading-snug">
                          {spot.name}
                        </h4>
                        <p className="mt-1 text-xs text-[#4A544F] leading-relaxed">
                          {spot.description}
                        </p>
                        {spot.distance && (
                          <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#6B746F]">
                            <MapPin className="h-3 w-3 shrink-0" /> {spot.distance}
                          </p>
                        )}
                        {spot.notes && (
                          <p className="mt-1.5 rounded-lg bg-[#F6F3EC] px-2.5 py-1.5 text-[11px] text-[#454E49]">
                            Note: {spot.notes}
                          </p>
                        )}

                        {(spot.tags || []).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {spot.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-[10px] font-semibold text-[#5C6660]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#F0ECE3] pt-2.5 no-print">
                        <a
                          href={googleMapsUrl(spot.name, spot.area || trip.meta.locations)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2C4A63] hover:underline"
                        >
                          Maps <ExternalLink className="h-3 w-3" />
                        </a>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(spot)}
                            title={isPinned ? 'Unpin from itinerary day' : 'Pin onto itinerary day'}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                              isPinned
                                ? 'bg-[#B85233] text-white'
                                : 'bg-[#F3EFE6] text-[#4A544F] hover:bg-[#E7E2D8]'
                            }`}
                          >
                            <Pin className="h-3 w-3" /> {isPinned ? 'Pinned' : 'Pin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(spot.id)}
                            aria-label="Toggle favorite"
                            className={`rounded-lg p-1.5 transition cursor-pointer ${
                              spot.favorite
                                ? 'text-[#B85233] bg-[#FDF6F2]'
                                : 'text-[#7A827D] hover:bg-[#F3EFE6]'
                            }`}
                          >
                            <Heart className={`h-3.5 w-3.5 ${spot.favorite ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewSpot(false);
                              setEditingSpot({
                                ...spot,
                                tagsText: (spot.tags || []).join(', '),
                              });
                            }}
                            aria-label="Edit restaurant"
                            className="rounded-lg p-1.5 text-[#7A827D] hover:bg-[#F3EFE6] hover:text-[#1C2420] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Add / Edit Restaurant Dialog */}
      <Dialog open={!!editingSpot} onOpenChange={(open) => !open && setEditingSpot(null)}>
        <DialogBackdrop />
        <DialogContent className="w-[min(94vw,34rem)] p-0 overflow-hidden">
          {editingSpot && (
            <form onSubmit={handleSaveSpot}>
              <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
                <DialogTitle className="font-display text-lg font-semibold">
                  {isNewSpot ? 'Add Dining Spot' : 'Edit Dining Spot'}
                </DialogTitle>
                <DialogClose aria-label="Close" className="rounded-lg p-1 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer">
                  <X className="h-5 w-5" />
                </DialogClose>
              </div>
              <div className="p-6 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Day</label>
                    <select
                      value={editingSpot.dayId}
                      onChange={(e) => setEditingSpot({ ...editingSpot, dayId: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="">Any Day</option>
                      {(trip.days || []).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.shortDate} — {d.base || d.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Category</label>
                    <select
                      value={editingSpot.category}
                      onChange={(e) => setEditingSpot({ ...editingSpot, category: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-sm"
                    >
                      <option value="cafe">Cafes & Quick Bites</option>
                      <option value="pub">Casual Pubs & Lunches</option>
                      <option value="sitdown">Sit-Down & Evening</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Name *</label>
                  <input
                    required
                    type="text"
                    value={editingSpot.name}
                    onChange={(e) => setEditingSpot({ ...editingSpot, name: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Description</label>
                  <input
                    type="text"
                    value={editingSpot.description}
                    onChange={(e) => setEditingSpot({ ...editingSpot, description: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Area (for Maps)</label>
                    <input
                      type="text"
                      value={editingSpot.area}
                      onChange={(e) => setEditingSpot({ ...editingSpot, area: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                      Min ({trip.meta.localCurrency || 'GBP'})
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editingSpot.priceMin}
                      onChange={(e) => setEditingSpot({ ...editingSpot, priceMin: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-2.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                      Max ({trip.meta.localCurrency || 'GBP'})
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editingSpot.priceMax}
                      onChange={(e) => setEditingSpot({ ...editingSpot, priceMax: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-2.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Distance / Walk Time</label>
                    <input
                      type="text"
                      value={editingSpot.distance}
                      onChange={(e) => setEditingSpot({ ...editingSpot, distance: e.target.value })}
                      placeholder="~5 min walk from hotel"
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Tags (comma-separated)</label>
                    <input
                      type="text"
                      value={editingSpot.tagsText}
                      onChange={(e) => setEditingSpot({ ...editingSpot, tagsText: e.target.value })}
                      placeholder="Kids Menu, High Chairs"
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Personal Notes</label>
                  <textarea
                    rows={2}
                    value={editingSpot.notes || ''}
                    onChange={(e) => setEditingSpot({ ...editingSpot, notes: e.target.value })}
                    placeholder="Reservation time, menu picks, stroller tips..."
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  {!isNewSpot ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteSpot(editingSpot.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingSpot(null)}
                      className="rounded-lg border border-[#DCD6C8] px-4 py-2 text-sm font-medium text-[#5C6660] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                    >
                      Save Spot
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
