import { useMemo, useState } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import { toast } from '@ui-sdk/react/toast';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BedDouble,
  Car,
  ChevronDown,
  ChevronUp,
  CloudRain,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  formatIsoDateShort,
  formatRange,
  getLegStyle,
  googleMapsUrl,
  uid,
} from '../utils/format.js';

export function ItineraryView({ trip, currencyMode, onUpdateTrip }) {
  const [selectedLeg, setSelectedLeg] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedBackups, setExpandedBackups] = useState({});

  // Day edit modal state
  const [editingDay, setEditingDay] = useState(null);
  const [isNewDay, setIsNewDay] = useState(false);

  // Activity add/edit modal state
  const [activityModal, setActivityModal] = useState(null); // { dayId, activity, isNew }

  // Backup add modal state
  const [backupModal, setBackupModal] = useState(null); // { dayId, option }

  const legs = trip.meta.legs || [];
  const diningById = useMemo(() => {
    const map = new Map();
    for (const d of trip.dining || []) map.set(d.id, d);
    return map;
  }, [trip.dining]);

  const filteredDays = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (trip.days || []).filter((day) => {
      if (selectedLeg !== 'all' && day.legId !== selectedLeg) return false;
      if (!q) return true;
      const haystack = [
        day.shortDate,
        day.dayOfWeek,
        day.title,
        day.base,
        day.accommodation,
        day.transportMode,
        day.travelTimes,
        ...(day.notes || []),
        ...(day.activities || []).flatMap((a) => [a.title, a.details, a.time]),
        ...(day.bonusOptions || []).flatMap((b) => [b.title, b.whyItWorks, b.baseArea]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [trip.days, selectedLeg, search]);

  function mutateDay(dayId, updater) {
    onUpdateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) => (d.id === dayId ? updater(d) : d)),
    }));
  }

  function handlePromoteBackup(dayId, option) {
    mutateDay(dayId, (day) => ({
      ...day,
      activities: [
        ...(day.activities || []),
        {
          id: uid('act'),
          time: 'Swapped In',
          title: option.title,
          details: [option.travelTime, option.whyItWorks].filter(Boolean).join(' · '),
          isBackupSwapped: true,
        },
      ],
      bonusOptions: (day.bonusOptions || []).filter((b) => b.id !== option.id),
    }));
    toast.success('Moved into main plan', {
      description: option.title,
    });
  }

  function handleDemoteActivityToBackup(dayId, activity) {
    mutateDay(dayId, (day) => ({
      ...day,
      activities: (day.activities || []).filter((a) => a.id !== activity.id),
      bonusOptions: [
        ...(day.bonusOptions || []),
        {
          id: uid('bon'),
          title: activity.title,
          baseArea: day.base || '',
          travelTime: activity.time || 'Flexible',
          costMin: 0,
          costMax: 0,
          costDisplay: '',
          whyItWorks: activity.details || 'Moved from main itinerary.',
        },
      ],
    }));
    setExpandedBackups((prev) => ({ ...prev, [dayId]: true }));
    toast('Moved to rain backups', { description: activity.title });
  }

  function handleMoveActivity(dayId, index, delta) {
    mutateDay(dayId, (day) => {
      const next = [...(day.activities || [])];
      const target = index + delta;
      if (target < 0 || target >= next.length) return day;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...day, activities: next };
    });
  }

  function handleDeleteActivity(dayId, actId) {
    mutateDay(dayId, (day) => ({
      ...day,
      activities: (day.activities || []).filter((a) => a.id !== actId),
    }));
    toast('Activity removed');
  }

  function handleUnpinMeal(dayId, mealId) {
    mutateDay(dayId, (day) => ({
      ...day,
      pinnedMealIds: (day.pinnedMealIds || []).filter((id) => id !== mealId),
    }));
  }

  function handleSaveDay(e) {
    e.preventDefault();
    if (!editingDay) return;
    const { shortDate, dayOfWeek } = editingDay.date
      ? formatIsoDateShort(editingDay.date)
      : { shortDate: editingDay.shortDate || 'Day', dayOfWeek: editingDay.dayOfWeek || '' };

    const cleanedDay = {
      ...editingDay,
      shortDate: editingDay.date ? shortDate : editingDay.shortDate || 'TBD',
      dayOfWeek: editingDay.date ? dayOfWeek : editingDay.dayOfWeek || '',
      notes: (editingDay.notesText || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    delete cleanedDay.notesText;

    if (isNewDay) {
      onUpdateTrip((prev) => ({
        ...prev,
        days: [...prev.days, cleanedDay],
      }));
      toast.success('Day added to itinerary');
    } else {
      onUpdateTrip((prev) => ({
        ...prev,
        days: prev.days.map((d) => (d.id === cleanedDay.id ? cleanedDay : d)),
      }));
      toast.success('Day updated');
    }
    setEditingDay(null);
  }

  function handleDeleteDay(dayId) {
    onUpdateTrip((prev) => ({
      ...prev,
      days: prev.days.filter((d) => d.id !== dayId),
    }));
    setEditingDay(null);
    toast('Day removed from itinerary');
  }

  function handleSaveActivity(e) {
    e.preventDefault();
    if (!activityModal?.activity?.title?.trim()) return;
    const { dayId, activity, isNew } = activityModal;
    mutateDay(dayId, (day) => ({
      ...day,
      activities: isNew
        ? [...(day.activities || []), { ...activity, id: uid('act') }]
        : (day.activities || []).map((a) => (a.id === activity.id ? activity : a)),
    }));
    setActivityModal(null);
    toast.success(isNew ? 'Activity added' : 'Activity updated');
  }

  function handleSaveBackup(e) {
    e.preventDefault();
    if (!backupModal?.option?.title?.trim()) return;
    const { dayId, option } = backupModal;
    mutateDay(dayId, (day) => ({
      ...day,
      bonusOptions: [
        ...(day.bonusOptions || []),
        {
          ...option,
          id: uid('bon'),
          costMin: Number(option.costMin) || 0,
          costMax: Number(option.costMax) || 0,
        },
      ],
    }));
    setExpandedBackups((prev) => ({ ...prev, [dayId]: true }));
    setBackupModal(null);
    toast.success('Backup option added');
  }

  function openAddDay() {
    const lastDay = trip.days[trip.days.length - 1];
    let nextDate = '';
    if (lastDay?.date) {
      const dt = new Date(`${lastDay.date}T00:00:00Z`);
      if (!Number.isNaN(dt.getTime())) {
        dt.setUTCDate(dt.getUTCDate() + 1);
        nextDate = dt.toISOString().slice(0, 10);
      }
    }
    setIsNewDay(true);
    setEditingDay({
      id: uid('day'),
      date: nextDate,
      shortDate: `Day ${trip.days.length + 1}`,
      dayOfWeek: '',
      legId: lastDay?.legId || legs[0]?.id || 'travel',
      title: '',
      base: lastDay?.base || '',
      accommodation: lastDay?.accommodation || '',
      transportMode: '',
      travelTimes: '',
      activities: [],
      notes: [],
      notesText: '',
      bonusOptions: [],
      pinnedMealIds: [],
    });
  }

  return (
    <div className="space-y-6">
      {/* Leg Summary Strip */}
      {legs.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
          <button
            type="button"
            onClick={() => setSelectedLeg('all')}
            className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
              selectedLeg === 'all'
                ? 'border-[#1E4D3B] bg-[#1E4D3B] text-white shadow-sm'
                : 'border-[#E7E2D8] bg-white hover:border-[#C8C1B2]'
            }`}
          >
            <div className={`text-[11px] font-semibold uppercase tracking-wider ${selectedLeg === 'all' ? 'text-emerald-100' : 'text-[#5C6660]'}`}>
              Full Schedule
            </div>
            <div className="mt-0.5 font-display text-base font-semibold">
              All {trip.days.length} Days
            </div>
            <div className={`mt-0.5 text-xs truncate ${selectedLeg === 'all' ? 'text-emerald-100/90' : 'text-[#5C6660]'}`}>
              {trip.meta.dateRange}
            </div>
          </button>

          {legs.map((leg) => {
            const style = getLegStyle(leg.id, legs);
            const isSelected = selectedLeg === leg.id;
            const count = trip.days.filter((d) => d.legId === leg.id).length;
            return (
              <button
                key={leg.id}
                type="button"
                onClick={() => setSelectedLeg(isSelected ? 'all' : leg.id)}
                className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-[#1E4D3B] bg-[#F4F8F6] ring-1 ring-[#1E4D3B]/25'
                    : 'border-[#E7E2D8] bg-white hover:border-[#C8C1B2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5C6660]">
                    <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                    {leg.dates || `${count} days`}
                  </span>
                  <span className="text-[11px] font-medium text-[#5C6660]">{count}d</span>
                </div>
                <div className="mt-0.5 font-display text-base font-semibold text-[#1C2420] truncate">
                  {leg.title}
                </div>
                <div className="mt-0.5 text-xs text-[#5C6660] truncate">{leg.subtitle}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Search & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A827D]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activities, parks, notes, backups..."
            className="w-full rounded-xl border border-[#E2DDD2] bg-white py-2 pl-9 pr-3 text-sm placeholder:text-[#8E9590] focus:border-[#1E4D3B] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openAddDay}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#143629] transition cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Day
        </button>
      </div>

      {/* Day Cards */}
      <div className="space-y-4">
        {filteredDays.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#D5CEC0] bg-white/70 p-10 text-center">
            <p className="font-display text-lg text-[#1C2420]">No days match that filter.</p>
            <p className="mt-1 text-sm text-[#5C6660]">Try clearing the search or adding a new day.</p>
          </div>
        )}

        {filteredDays.map((day, idx) => {
          const legStyle = getLegStyle(day.legId, legs);
          const backupCount = (day.bonusOptions || []).length;
          const isBackupsOpen = !!expandedBackups[day.id];
          const pinnedMeals = (day.pinnedMealIds || [])
            .map((id) => diningById.get(id))
            .filter(Boolean);

          return (
            <article
              key={day.id}
              className={`rounded-2xl border border-[#E7E2D8] border-l-4 ${legStyle.accentBorder} bg-white shadow-[0_2px_10px_rgba(28,36,32,0.03)] overflow-hidden`}
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F0ECE3] bg-[#FCFBF8] px-5 py-4">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5DFD3] bg-white px-3 py-1.5 text-center shrink-0 min-w-[4.5rem]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#B85233]">
                      {day.dayOfWeek || `Day ${idx + 1}`}
                    </span>
                    <span className="font-display text-base font-bold text-[#1C2420] leading-tight">
                      {day.shortDate}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${legStyle.badge}`}>
                        {day.base || legStyle.shortLabel}
                      </span>
                      {day.accommodation && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#5C6660]">
                          <BedDouble className="h-3.5 w-3.5 text-[#7A827D]" />
                          {day.accommodation}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-display text-lg font-semibold text-[#1C2420] leading-snug">
                      {day.title || `Day ${idx + 1}`}
                    </h3>
                    {(day.transportMode || day.travelTimes) && (
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C6660]">
                        {day.transportMode && (
                          <span className="inline-flex items-center gap-1 font-medium text-[#2C4A63]">
                            <Car className="h-3.5 w-3.5" />
                            {day.transportMode}
                          </span>
                        )}
                        {day.travelTimes && <span>{day.travelTimes}</span>}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 no-print">
                  <button
                    type="button"
                    onClick={() =>
                      setActivityModal({
                        dayId: day.id,
                        isNew: true,
                        activity: { id: '', time: '', title: '', details: '' },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1E4D3B] hover:bg-[#F4F8F6] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Activity
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNewDay(false);
                      setEditingDay({
                        ...day,
                        notesText: (day.notes || []).join('\n'),
                      });
                    }}
                    title="Edit day details"
                    className="rounded-lg border border-[#DCD6C8] bg-white p-1.5 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#F4F0E8] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <div className="px-5 py-4 space-y-4">
                {/* Activities Timeline */}
                {(day.activities || []).length > 0 ? (
                  <div className="space-y-2.5">
                    {day.activities.map((act, actIdx) => (
                      <div
                        key={act.id}
                        className="group flex items-start justify-between gap-3 rounded-xl border border-[#EFECE4] bg-[#FDFCFA] p-3 hover:border-[#DCD6C8] transition"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="mt-0.5 shrink-0 rounded-md bg-[#EFECE4] px-2 py-0.5 text-[11px] font-semibold text-[#3C4640] min-w-[4.5rem] text-center">
                            {act.time || 'Flexible'}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#1C2420]">
                                {act.title}
                              </span>
                              {act.isBackupSwapped && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                  Swapped from Backup
                                </span>
                              )}
                            </div>
                            {act.details && (
                              <p className="mt-0.5 text-xs text-[#5C6660] leading-relaxed">
                                {act.details}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition no-print">
                          <a
                            href={googleMapsUrl(act.title, day.base || trip.meta.locations)}
                            target="_blank"
                            rel="noreferrer"
                            title="Open in Google Maps"
                            className="rounded p-1 text-[#5C6660] hover:bg-[#EFECE4] hover:text-[#1E4D3B]"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleMoveActivity(day.id, actIdx, -1)}
                            disabled={actIdx === 0}
                            title="Move up"
                            className="rounded p-1 text-[#5C6660] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveActivity(day.id, actIdx, 1)}
                            disabled={actIdx === day.activities.length - 1}
                            title="Move down"
                            className="rounded p-1 text-[#5C6660] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDemoteActivityToBackup(day.id, act)}
                            title="Move to rain backups"
                            className="rounded p-1 text-[#5C6660] hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                          >
                            <CloudRain className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActivityModal({ dayId: day.id, isNew: false, activity: { ...act } })
                            }
                            title="Edit activity"
                            className="rounded p-1 text-[#5C6660] hover:bg-[#EFECE4] hover:text-[#1C2420] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteActivity(day.id, act.id)}
                            title="Delete activity"
                            className="rounded p-1 text-[#5C6660] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-[#7A827D]">
                    No planned activities yet — click "+ Activity" to build this day.
                  </p>
                )}

                {/* Pinned Meals from Dining Guide */}
                {pinnedMeals.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#5C6660]">
                      <Utensils className="h-3 w-3 text-[#B85233]" /> Pinned Meals:
                    </span>
                    {pinnedMeals.map((meal) => (
                      <span
                        key={meal.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E7D8CC] bg-[#FDF6F2] px-2.5 py-1 text-xs font-medium text-[#7C341D]"
                      >
                        <a
                          href={googleMapsUrl(meal.name, meal.area)}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline inline-flex items-center gap-1"
                        >
                          {meal.name}
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleUnpinMeal(day.id, meal.id)}
                          aria-label={`Unpin ${meal.name}`}
                          className="ml-0.5 rounded-full p-0.5 hover:bg-[#B85233]/15 cursor-pointer no-print"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Logistics & Family Notes */}
                {(day.notes || []).length > 0 && (
                  <div className="rounded-xl bg-[#F6F3EC] px-3.5 py-2.5">
                    <div className="flex items-start gap-2">
                      <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A6D3B]" />
                      <ul className="space-y-1 text-xs text-[#454E49]">
                        {day.notes.map((note, nIdx) => (
                          <li key={nIdx}>• {note}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Bonus & Rain-Backup Options Section */}
                <div className="border-t border-[#F0ECE3] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedBackups((prev) => ({ ...prev, [day.id]: !prev[day.id] }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4D3B] hover:underline cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#B85233]" />
                      Bonus & Rain-Backup Options ({backupCount})
                      {isBackupsOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBackupModal({
                          dayId: day.id,
                          option: {
                            title: '',
                            baseArea: day.base || '',
                            travelTime: '',
                            costMin: 0,
                            costMax: 0,
                            whyItWorks: '',
                          },
                        })
                      }
                      className="text-[11px] font-semibold text-[#5C6660] hover:text-[#1E4D3B] cursor-pointer no-print"
                    >
                      + Add Backup
                    </button>
                  </div>

                  {isBackupsOpen && (
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {backupCount === 0 && (
                        <p className="text-xs italic text-[#7A827D]">
                          No backup options saved for this day yet.
                        </p>
                      )}
                      {(day.bonusOptions || []).map((opt) => (
                        <div
                          key={opt.id}
                          className="flex flex-col justify-between gap-2 rounded-xl border border-[#E7E2D8] bg-[#FAF8F4] p-3"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-[#1C2420]">
                                {opt.title}
                              </span>
                              <span className="shrink-0 rounded-md bg-white border border-[#E5DFD3] px-2 py-0.5 text-[11px] font-semibold text-[#1E4D3B]">
                                {opt.costMin || opt.costMax
                                  ? formatRange(opt.costMin, opt.costMax, currencyMode, trip.meta)
                                  : opt.costDisplay || 'Free'}
                              </span>
                            </div>
                            {opt.travelTime && (
                              <div className="mt-1 text-[11px] text-[#5C6660]">{opt.travelTime}</div>
                            )}
                            {opt.whyItWorks && (
                              <p className="mt-1 text-[11px] text-[#454E49] leading-relaxed">
                                {opt.whyItWorks}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-[#EAE5DA] no-print">
                            <a
                              href={googleMapsUrl(opt.title, opt.baseArea || day.base)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C6660] hover:text-[#1E4D3B]"
                            >
                              <MapPin className="h-3 w-3" /> Maps
                            </a>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  mutateDay(day.id, (d) => ({
                                    ...d,
                                    bonusOptions: d.bonusOptions.filter((b) => b.id !== opt.id),
                                  }))
                                }
                                className="rounded p-1 text-[#7A827D] hover:text-red-600 cursor-pointer"
                                title="Remove backup"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePromoteBackup(day.id, opt)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#1E4D3B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#143629] cursor-pointer"
                              >
                                <ArrowUpRight className="h-3 w-3" /> Promote to Plan
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Edit Day Dialog */}
      <Dialog open={!!editingDay} onOpenChange={(open) => !open && setEditingDay(null)}>
        <DialogBackdrop />
        <DialogContent className="w-[min(94vw,36rem)] p-0 overflow-hidden">
          {editingDay && (
            <form onSubmit={handleSaveDay}>
              <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
                <DialogTitle className="font-display text-lg font-semibold">
                  {isNewDay ? 'Add New Day' : `Edit ${editingDay.shortDate}`}
                </DialogTitle>
                <DialogClose aria-label="Close" className="rounded-lg p-1 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer">
                  <X className="h-5 w-5" />
                </DialogClose>
              </div>
              <div className="p-6 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Date</label>
                    <input
                      type="date"
                      value={editingDay.date || ''}
                      onChange={(e) => setEditingDay({ ...editingDay, date: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Trip Leg</label>
                    <select
                      value={editingDay.legId}
                      onChange={(e) => setEditingDay({ ...editingDay, legId: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-2.5 py-2 text-sm bg-white"
                    >
                      <option value="travel">Travel Day</option>
                      {legs.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Day Headline *</label>
                  <input
                    required
                    type="text"
                    value={editingDay.title}
                    onChange={(e) => setEditingDay({ ...editingDay, title: e.target.value })}
                    placeholder="e.g., Natural History Museum & South Kensington"
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Base / Area</label>
                    <input
                      type="text"
                      value={editingDay.base}
                      onChange={(e) => setEditingDay({ ...editingDay, base: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Accommodation</label>
                    <input
                      type="text"
                      value={editingDay.accommodation}
                      onChange={(e) => setEditingDay({ ...editingDay, accommodation: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Transport Mode</label>
                    <input
                      type="text"
                      value={editingDay.transportMode}
                      onChange={(e) => setEditingDay({ ...editingDay, transportMode: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Travel Times</label>
                    <input
                      type="text"
                      value={editingDay.travelTimes}
                      onChange={(e) => setEditingDay({ ...editingDay, travelTimes: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Notes & Logistics (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={editingDay.notesText}
                    onChange={(e) => setEditingDay({ ...editingDay, notesText: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  {!isNewDay ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteDay(editingDay.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete Day
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingDay(null)}
                      className="rounded-lg border border-[#DCD6C8] px-4 py-2 text-sm font-medium text-[#5C6660] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                    >
                      Save Day
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Add/Edit Activity Dialog */}
      <Dialog open={!!activityModal} onOpenChange={(open) => !open && setActivityModal(null)}>
        <DialogBackdrop />
        <DialogContent className="w-[min(92vw,30rem)] p-0 overflow-hidden">
          {activityModal && (
            <form onSubmit={handleSaveActivity}>
              <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
                <DialogTitle className="font-display text-lg font-semibold">
                  {activityModal.isNew ? 'Add Activity' : 'Edit Activity'}
                </DialogTitle>
                <DialogClose aria-label="Close" className="rounded-lg p-1 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer">
                  <X className="h-5 w-5" />
                </DialogClose>
              </div>
              <div className="p-6 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Time / Window
                  </label>
                  <input
                    type="text"
                    value={activityModal.activity.time}
                    onChange={(e) =>
                      setActivityModal({
                        ...activityModal,
                        activity: { ...activityModal.activity, time: e.target.value },
                      })
                    }
                    placeholder="e.g., 10:00 AM, Morning, Afternoon"
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Activity Title *
                  </label>
                  <input
                    required
                    type="text"
                    value={activityModal.activity.title}
                    onChange={(e) =>
                      setActivityModal({
                        ...activityModal,
                        activity: { ...activityModal.activity, title: e.target.value },
                      })
                    }
                    placeholder="e.g., Visit Science Museum — The Garden"
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Details / Stroller & Nap Notes
                  </label>
                  <textarea
                    rows={3}
                    value={activityModal.activity.details}
                    onChange={(e) =>
                      setActivityModal({
                        ...activityModal,
                        activity: { ...activityModal.activity, details: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActivityModal(null)}
                    className="rounded-lg border border-[#DCD6C8] px-4 py-2 text-sm font-medium text-[#5C6660] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Backup Option Dialog */}
      <Dialog open={!!backupModal} onOpenChange={(open) => !open && setBackupModal(null)}>
        <DialogBackdrop />
        <DialogContent className="w-[min(92vw,30rem)] p-0 overflow-hidden">
          {backupModal && (
            <form onSubmit={handleSaveBackup}>
              <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
                <DialogTitle className="font-display text-lg font-semibold">
                  Add Bonus / Rain-Backup Option
                </DialogTitle>
                <DialogClose aria-label="Close" className="rounded-lg p-1 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer">
                  <X className="h-5 w-5" />
                </DialogClose>
              </div>
              <div className="p-6 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Place / Activity *</label>
                  <input
                    required
                    type="text"
                    value={backupModal.option.title}
                    onChange={(e) =>
                      setBackupModal({
                        ...backupModal,
                        option: { ...backupModal.option, title: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Travel Time</label>
                    <input
                      type="text"
                      value={backupModal.option.travelTime}
                      onChange={(e) =>
                        setBackupModal({
                          ...backupModal,
                          option: { ...backupModal.option, travelTime: e.target.value },
                        })
                      }
                      placeholder="~10 min walk"
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                        Min ({trip.meta.localCurrency || 'GBP'})
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={backupModal.option.costMin}
                        onChange={(e) =>
                          setBackupModal({
                            ...backupModal,
                            option: { ...backupModal.option, costMin: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-[#DCD6C8] px-2 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                        Max ({trip.meta.localCurrency || 'GBP'})
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={backupModal.option.costMax}
                        onChange={(e) =>
                          setBackupModal({
                            ...backupModal,
                            option: { ...backupModal.option, costMax: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-[#DCD6C8] px-2 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Why It Works</label>
                  <textarea
                    rows={2}
                    value={backupModal.option.whyItWorks}
                    onChange={(e) =>
                      setBackupModal({
                        ...backupModal,
                        option: { ...backupModal.option, whyItWorks: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setBackupModal(null)}
                    className="rounded-lg border border-[#DCD6C8] px-4 py-2 text-sm font-medium text-[#5C6660] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                  >
                    Add Backup
                  </button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
