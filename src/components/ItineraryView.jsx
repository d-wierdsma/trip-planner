import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { toast } from '@ui-sdk/react/toast';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BedDouble,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudRain,
  Compass,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Landmark,
  LayoutList,
  MapPin,
  Pencil,
  Plane,
  Plus,
  Search,
  Sparkles,
  Square,
  StickyNote,
  Trash2,
  Trees,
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
import { COVER_PRESETS, inferActivityCategory } from '../utils/covers.js';
import { RouteMap } from './RouteMap.jsx';

const ACTIVITY_ICONS = {
  flight: Plane,
  celebration: Heart,
  nature: Trees,
  landmark: Sparkles,
  culture: Landmark,
  food: Utensils,
  stay: BedDouble,
  transit: Car,
  explore: Compass,
};

export function ItineraryView({ trip, currencyMode, onUpdateTrip }) {
  const [viewMode, setViewMode] = useState('single'); // 'single' (default Day by Day) | 'all'
  const [selectedLeg, setSelectedLeg] = useState('all');
  const [activeDayId, setActiveDayId] = useState(() => trip.days?.[0]?.id || null);
  const [search, setSearch] = useState('');
  const [expandedBackups, setExpandedBackups] = useState({});
  const [highlightedDayId, setHighlightedDayId] = useState(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const scrubberPillRefs = useRef({});
  const touchStartRef = useRef(null);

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

  const diningCountByDay = useMemo(() => {
    const map = new Map();
    for (const d of trip.dining || []) {
      if (!d.dayId) continue;
      map.set(d.dayId, (map.get(d.dayId) || 0) + 1);
    }
    return map;
  }, [trip.dining]);

  const dayNumberById = useMemo(() => {
    const map = new Map();
    (trip.days || []).forEach((d, i) => map.set(d.id, i + 1));
    return map;
  }, [trip.days]);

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

  // Keep activeDayId valid whenever trip, leg filter, or search changes
  const activeIndex = useMemo(() => {
    if (filteredDays.length === 0) return -1;
    const found = filteredDays.findIndex((d) => d.id === activeDayId);
    return found >= 0 ? found : 0;
  }, [filteredDays, activeDayId]);

  const currentDay = activeIndex >= 0 ? filteredDays[activeIndex] : null;
  const prevDay = activeIndex > 0 ? filteredDays[activeIndex - 1] : null;
  const nextDay = activeIndex >= 0 && activeIndex < filteredDays.length - 1 ? filteredDays[activeIndex + 1] : null;

  const goToIndex = useCallback(
    (idx) => {
      if (idx < 0 || idx >= filteredDays.length) return;
      setActiveDayId(filteredDays[idx].id);
    },
    [filteredDays]
  );

  // Touch swipe left/right between days in Day-by-Day mode
  function handleDayTouchStart(e) {
    if (viewMode !== 'single' || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, locked: null };
  }

  function handleDayTouchMove(e) {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        start.locked = 'vertical';
        return;
      }
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        start.locked = 'horizontal';
      }
    }

    if (start.locked === 'horizontal') {
      const clamped = Math.max(-72, Math.min(72, dx * 0.45));
      setSwipeOffset(clamped);
    }
  }

  function handleDayTouchEnd(e) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setSwipeOffset(0);
    if (!start || start.locked !== 'horizontal') return;
    const endX = e.changedTouches?.[0]?.clientX ?? start.x;
    const dx = endX - start.x;
    if (dx < -55 && activeIndex < filteredDays.length - 1) {
      goToIndex(activeIndex + 1);
    } else if (dx > 55 && activeIndex > 0) {
      goToIndex(activeIndex - 1);
    }
  }

  // Auto-center active day pill in horizontal scrubber when navigating
  useEffect(() => {
    if (viewMode !== 'single' || !currentDay?.id) return;
    const pill = scrubberPillRefs.current[currentDay.id];
    if (pill && typeof pill.scrollIntoView === 'function') {
      pill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [viewMode, currentDay?.id]);

  // Keyboard ← / → stepping in Day-by-Day mode when no modal or input is focused
  useEffect(() => {
    if (viewMode !== 'single' || editingDay || activityModal || backupModal) return;
    function onKeyDown(e) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
        e.preventDefault();
        goToIndex(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && activeIndex >= 0 && activeIndex < filteredDays.length - 1) {
        e.preventDefault();
        goToIndex(activeIndex + 1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, activeIndex, filteredDays.length, goToIndex, editingDay, activityModal, backupModal]);

  const handleSelectLeg = useCallback(
    (nextLeg) => {
      setSelectedLeg(nextLeg);
      const matching = (trip.days || []).filter((d) => nextLeg === 'all' || d.legId === nextLeg);
      if (matching.length > 0) {
        setActiveDayId(matching[0].id);
      }
    },
    [trip.days]
  );

  const handleJumpToDay = useCallback(
    (dayId) => {
      setActiveDayId(dayId);
      setTimeout(() => {
        const el = document.getElementById(`day-card-${dayId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setHighlightedDayId(dayId);
          setTimeout(() => setHighlightedDayId((cur) => (cur === dayId ? null : cur)), 1800);
        }
      }, 40);
    },
    []
  );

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

    const lat = Number(editingDay.latText);
    const lng = Number(editingDay.lngText);
    const hasCoords =
      editingDay.latText !== '' &&
      editingDay.lngText !== '' &&
      Number.isFinite(lat) &&
      Number.isFinite(lng);

    const cleanedDay = {
      ...editingDay,
      shortDate: editingDay.date ? shortDate : editingDay.shortDate || 'TBD',
      dayOfWeek: editingDay.date ? dayOfWeek : editingDay.dayOfWeek || '',
      coords: hasCoords ? [lat, lng] : undefined,
      notes: (editingDay.notesText || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    delete cleanedDay.notesText;
    delete cleanedDay.latText;
    delete cleanedDay.lngText;

    if (isNewDay) {
      onUpdateTrip((prev) => ({
        ...prev,
        days: [...prev.days, cleanedDay],
      }));
      setActiveDayId(cleanedDay.id);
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
      coverImage: trip.meta.coverImage || '/covers/england-hero.jpg',
      activities: [],
      notes: [],
      notesText: '',
      latText: '',
      lngText: '',
      bonusOptions: [],
      pinnedMealIds: [],
    });
  }

  function renderVisualDayCard(day, isSingleMode) {
    const dayNum = dayNumberById.get(day.id) || 1;
    const legStyle = getLegStyle(day.legId, legs);
    const backupCount = (day.bonusOptions || []).length;
    const isBackupsOpen = isSingleMode ? true : !!expandedBackups[day.id];
    const isHighlighted = highlightedDayId === day.id;
    const pinnedMeals = (day.pinnedMealIds || [])
      .map((id) => diningById.get(id))
      .filter(Boolean);
    const localDiningCount = diningCountByDay.get(day.id) || 0;
    const dayCover = day.coverImage || trip.meta.coverImage || '/covers/england-hero.jpg';

    return (
      <article
        id={`day-card-${day.id}`}
        className={`flex-1 min-w-0 rounded-3xl border bg-white shadow-[0_6px_28px_-10px_rgba(28,36,32,0.1)] overflow-hidden transition-all duration-300 scroll-mt-24 ${
          isHighlighted
            ? 'border-[#1E4D3B] ring-2 ring-[#1E4D3B]/40'
            : 'border-[#E5DFD3]'
        }`}
      >
        {/* Full Photographic Visual Day Header Banner */}
        <div
          className={`relative w-full overflow-hidden bg-[#143629] text-white ${
            isSingleMode ? 'min-h-[220px] sm:min-h-[250px]' : 'min-h-[168px] sm:min-h-[184px]'
          }`}
        >
          <img
            src={dayCover}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1F18]/95 via-[#10281F]/55 to-[#0D1F18]/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D1F18]/70 via-transparent to-transparent" />

          <div className="relative z-10 flex h-full min-h-[inherit] flex-col justify-between p-5 sm:p-6 gap-4">
            {/* Top Row: Day Pill, Date, Leg, and Action Buttons */}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#1C2420] px-3 py-1 text-xs font-extrabold shadow-sm">
                  Day {dayNum}
                  <span className="text-[#B85233]">·</span>
                  <span>
                    {day.dayOfWeek} {day.shortDate}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 border border-white/20 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  <span className={`h-2 w-2 rounded-full ${legStyle.dot} ring-1 ring-white/80`} />
                  {day.base || legStyle.shortLabel}
                </span>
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
                  className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-black/35 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/55 transition cursor-pointer"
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
                      latText: day.coords?.[0] ?? '',
                      lngText: day.coords?.[1] ?? '',
                    });
                  }}
                  title="Edit day details & cover photo"
                  className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-black/35 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/55 transition cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Edit</span>
                </button>
              </div>
            </div>

            {/* Bottom Row: Headline + Frosted Stay & Transport Chips */}
            <div className="space-y-2.5">
              <h3
                className={`font-display font-bold text-white leading-tight drop-shadow-sm ${
                  isSingleMode ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                }`}
              >
                {day.title || `Day ${dayNum}`}
              </h3>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {day.accommodation && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/35 border border-white/15 px-3 py-1.5 text-emerald-50 backdrop-blur-md">
                    <BedDouble className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span>{day.accommodation}</span>
                  </span>
                )}
                {(day.transportMode || day.travelTimes) && (
                  <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-black/35 border border-white/15 px-3 py-1.5 text-sky-50 backdrop-blur-md">
                    <Car className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                    <span className="font-semibold whitespace-nowrap">{day.transportMode}</span>
                    {day.travelTimes && <span className="opacity-90">· {day.travelTimes}</span>}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Card Body — Full-width readable paragraphs on mobile, 2-Column Spread on Desktop */}
        <div
          className={`p-3.5 sm:p-6 ${
            isSingleMode ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6' : 'space-y-4'
          }`}
        >
          {/* Main Column: Planned Activities & Notes */}
          <div className={isSingleMode ? 'lg:col-span-7 space-y-4 sm:space-y-5' : 'space-y-4'}>
            <div>
              <div className="mb-2.5 sm:mb-3 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C6660]">
                  Planned Schedule ({(day.activities || []).length})
                </h4>
              </div>

              {(day.activities || []).length > 0 ? (
                <div className="space-y-3">
                  {day.activities.map((act, actIdx) => {
                    const cat = inferActivityCategory(act.title, act.details);
                    const ActIcon = ACTIVITY_ICONS[cat.key] || Compass;

                    return (
                      <div
                        key={act.id}
                        className="group flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 rounded-2xl border border-[#ECE7DD] bg-[#FCFBF8] p-3.5 hover:border-[#D5CEC0] hover:bg-white hover:shadow-xs transition"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {/* Desktop left icon column; hidden on mobile so paragraphs span full width */}
                          <div
                            className={`hidden sm:flex mt-0.5 h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${cat.bg} ${cat.text} ${cat.border}`}
                            title={cat.label}
                          >
                            <ActIcon className="h-4.5 w-4.5" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <span
                                className={`inline-flex sm:hidden h-6 w-6 items-center justify-center rounded-lg border ${cat.bg} ${cat.text} ${cat.border}`}
                              >
                                <ActIcon className="h-3.5 w-3.5" />
                              </span>
                              <span className="rounded-md bg-[#EFECE4] px-2 py-0.5 text-[11px] font-bold text-[#3C4640]">
                                {act.time || 'Flexible'}
                              </span>
                              <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${cat.bg} ${cat.text} ${cat.border}`}>
                                {cat.label}
                              </span>
                              {act.isBackupSwapped && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                  Swapped from Backup
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 font-display text-[17px] sm:text-base font-semibold text-[#1C2420] leading-snug">
                              {act.title}
                            </div>
                            {act.details && (
                              <p className="mt-1.5 text-[13.5px] sm:text-xs text-[#4A544F] leading-relaxed">
                                {act.details}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1 shrink-0 border-t border-[#F0ECE3] pt-2 sm:border-t-0 sm:pt-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition no-print">
                          <a
                            href={googleMapsUrl(act.title, day.base || trip.meta.locations)}
                            target="_blank"
                            rel="noreferrer"
                            title="Open in Google Maps"
                            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-[#EFECE4] hover:text-[#1E4D3B]"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleMoveActivity(day.id, actIdx, -1)}
                            disabled={actIdx === 0}
                            title="Move up"
                            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveActivity(day.id, actIdx, 1)}
                            disabled={actIdx === day.activities.length - 1}
                            title="Move down"
                            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-[#EFECE4] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDemoteActivityToBackup(day.id, act)}
                            title="Move to rain backups"
                            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                          >
                            <CloudRain className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActivityModal({ dayId: day.id, isNew: false, activity: { ...act } })
                            }
                            title="Edit activity"
                            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-[#EFECE4] hover:text-[#1C2420] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteActivity(day.id, act.id)}
                            title="Delete activity"
                            className="rounded-lg p-1.5 text-[#5C6660] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#DCD6C8] bg-[#FAF8F4] p-5 text-center text-xs text-[#5C6660]">
                  No planned activities yet — click <strong>+ Activity</strong> above to build this day.
                </div>
              )}
            </div>

            {/* Logistics & Family Notes */}
            {(day.notes || []).length > 0 && (
              <div className="rounded-2xl border border-[#EAE2D0] bg-[#F7F3E9] px-3.5 py-3.5 sm:px-4 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8A6D3B]">
                  <StickyNote className="h-3.5 w-3.5 shrink-0" />
                  Family Notes &amp; Logistics
                </div>
                <div className="space-y-2 text-[13.5px] sm:text-xs text-[#3C4640] leading-relaxed">
                  {day.notes.map((note, nIdx) => (
                    <p key={nIdx}>{note}</p>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Side Column (Single Mode) or Lower Section (All Days Mode): Pinned Meals & Rain Backups */}
          <div className={isSingleMode ? 'lg:col-span-5 space-y-4' : 'space-y-3'}>
            {/* Pinned Meals Box */}
            {(pinnedMeals.length > 0 || (isSingleMode && localDiningCount > 0)) && (
              <div className="rounded-2xl border border-[#EEDFD4] bg-[#FDF8F4] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#9A4225]">
                    <Utensils className="h-3.5 w-3.5" /> Meals &amp; Dining
                  </span>
                  {localDiningCount > 0 && (
                    <span className="rounded-full bg-white border border-[#EEDFD4] px-2 py-0.5 text-[10px] font-semibold text-[#7C341D]">
                      {localDiningCount} local spots in Dining tab
                    </span>
                  )}
                </div>

                {pinnedMeals.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {pinnedMeals.map((meal) => (
                      <span
                        key={meal.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E7D8CC] bg-white px-3 py-1 text-xs font-medium text-[#7C341D] shadow-2xs"
                      >
                        <a
                          href={googleMapsUrl(meal.name, meal.area)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#7C341D] hover:underline inline-flex items-center gap-1 font-semibold"
                        >
                          {meal.name}
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleUnpinMeal(day.id, meal.id)}
                          aria-label={`Unpin ${meal.name}`}
                          className="ml-0.5 rounded-full p-0.5 text-[#7C341D] hover:bg-[#B85233]/15 cursor-pointer no-print"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#6E493B]">
                    Pin your favorite cafe, pub, or dinner spot from the <strong>Dining</strong> tab to show it here.
                  </p>
                )}
              </div>
            )}

            {/* Bonus & Rain-Backup Options */}
            <div
              className={
                isSingleMode
                  ? 'rounded-2xl border border-[#E7E2D8] bg-[#FAF8F4] p-4 space-y-3'
                  : 'border-t border-[#F0ECE3] pt-3'
              }
            >
              <div className="flex items-center justify-between gap-2">
                {isSingleMode ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E4D3B]">
                    <Sparkles className="h-3.5 w-3.5 text-[#B85233]" />
                    Bonus &amp; Rain Backups ({backupCount})
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedBackups((prev) => ({ ...prev, [day.id]: !prev[day.id] }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4D3B] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#B85233]" />
                    Bonus &amp; Rain-Backup Options ({backupCount})
                    {isBackupsOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}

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
                <div
                  className={
                    isSingleMode
                      ? 'space-y-2.5'
                      : 'mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5'
                  }
                >
                  {backupCount === 0 && (
                    <p className="text-xs italic text-[#7A827D]">
                      No backup options saved for this day yet.
                    </p>
                  )}
                  {(day.bonusOptions || []).map((opt) => (
                    <div
                      key={opt.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-[#E5DFD3] bg-white p-3.5 shadow-2xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1C2420] leading-snug">
                            {opt.title}
                          </span>
                          <span className="shrink-0 rounded-md bg-[#F4F8F6] border border-[#D4E3DC] px-2 py-0.5 text-[11px] font-semibold text-[#1E4D3B]">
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
                      <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE3] no-print">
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
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      {/* Visual Photo Leg Cards — Swipeable Carousel on Mobile, 4-Col Grid on Desktop */}
      {legs.length > 0 && (
        <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 -mx-3.5 px-3.5 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 no-print">
          <button
            type="button"
            onClick={() => handleSelectLeg('all')}
            className={`group relative w-[66vw] max-w-[230px] sm:w-auto sm:max-w-none shrink-0 snap-start h-28 sm:h-32 rounded-2xl overflow-hidden text-left transition cursor-pointer ${
              selectedLeg === 'all'
                ? 'ring-2 ring-[#1E4D3B] ring-offset-2 ring-offset-[#F9F7F2] shadow-md'
                : 'border border-[#E5DFD3] hover:shadow-md'
            }`}
          >
            {trip.meta.coverImage && (
              <img
                src={trip.meta.coverImage}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            )}
            <div
              className={`absolute inset-0 transition ${
                selectedLeg === 'all'
                  ? 'bg-gradient-to-t from-[#0F2A20]/95 via-[#1E4D3B]/65 to-[#1E4D3B]/35'
                  : 'bg-gradient-to-t from-black/85 via-black/45 to-black/20'
              }`}
            />
            <div className="relative z-10 flex h-full flex-col justify-between p-4 text-white">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
                  Full Journey
                </span>
                <span className="rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-bold">
                  {trip.days.length}d
                </span>
              </div>
              <div>
                <div className="font-display text-lg font-bold leading-tight">
                  All {trip.days.length} Days
                </div>
                <div className="mt-0.5 text-[11px] text-white/85 truncate">
                  {trip.meta.dateRange}
                </div>
              </div>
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
                onClick={() => handleSelectLeg(isSelected ? 'all' : leg.id)}
                className={`group relative w-[66vw] max-w-[230px] sm:w-auto sm:max-w-none shrink-0 snap-start h-28 sm:h-32 rounded-2xl overflow-hidden text-left transition cursor-pointer ${
                  isSelected
                    ? 'ring-2 ring-[#1E4D3B] ring-offset-2 ring-offset-[#F9F7F2] shadow-md'
                    : 'border border-[#E5DFD3] hover:shadow-md'
                }`}
              >
                {leg.coverImage ? (
                  <img
                    src={leg.coverImage}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#2C4A63] to-[#143629]" />
                )}
                <div
                  className={`absolute inset-0 transition ${
                    isSelected
                      ? 'bg-gradient-to-t from-[#0F2A20]/95 via-[#143629]/55 to-black/20'
                      : 'bg-gradient-to-t from-black/85 via-black/40 to-black/15'
                  }`}
                />
                <div className="relative z-10 flex h-full flex-col justify-between p-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
                      <span className={`h-2 w-2 rounded-full ${style.dot} ring-1 ring-white/70`} />
                      {leg.dates || `${count} days`}
                    </span>
                    <span className="rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-bold">
                      {count}d
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-base font-bold leading-tight truncate">
                      {leg.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/85 truncate">{leg.subtitle}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive Journey Map */}
      <RouteMap
        days={trip.days}
        legs={legs}
        selectedLeg={selectedLeg}
        activeDayId={viewMode === 'single' ? currentDay?.id : null}
        onSelectDay={handleJumpToDay}
      />

      {/* View Mode Switcher + Search + Add Day Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <SegmentedControl
            aria-label="Itinerary layout"
            value={viewMode}
            onValueChange={(v) => v && setViewMode(v)}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="single">
              <span className="inline-flex items-center gap-1.5">
                <Square className="h-3.5 w-3.5" /> Day by Day
              </span>
            </SegmentedControlItem>
            <SegmentedControlItem value="all">
              <span className="inline-flex items-center gap-1.5">
                <LayoutList className="h-3.5 w-3.5" /> All Days ({filteredDays.length})
              </span>
            </SegmentedControlItem>
          </SegmentedControl>

          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A827D]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities, parks, notes..."
              className="w-full rounded-xl border border-[#E2DDD2] bg-white py-2 pl-9 pr-3 text-sm placeholder:text-[#8E9590] focus:border-[#1E4D3B] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={openAddDay}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#143629] transition cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Day
        </button>
      </div>

      {/* Empty Filter State */}
      {filteredDays.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D5CEC0] bg-white/70 p-10 text-center">
          <p className="font-display text-lg text-[#1C2420]">No days match that filter.</p>
          <p className="mt-1 text-sm text-[#5C6660]">Try clearing the search or adding a new day.</p>
        </div>
      ) : viewMode === 'single' && currentDay ? (
        /* ==================== DAY BY DAY VIEW (DEFAULT) ==================== */
        <div className="space-y-4">
          {/* Top Prev / Scrubber / Next Navigation Card */}
          <div className="rounded-2xl border border-[#E5DFD3] bg-white p-3 sm:p-4 shadow-2xs space-y-3 no-print">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!prevDay}
                onClick={() => goToIndex(activeIndex - 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD6C8] bg-[#FAF8F4] px-3 py-2 text-xs sm:text-sm font-semibold text-[#1C2420] hover:bg-[#EFECE4] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {prevDay ? `${prevDay.shortDate}` : 'Start'}
                </span>
                <span className="sm:hidden">Prev</span>
              </button>

              <div className="text-center min-w-0 px-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#B85233]">
                  Day {dayNumberById.get(currentDay.id)} of {trip.days.length}
                  {selectedLeg !== 'all' ? ` · ${activeIndex + 1}/${filteredDays.length} in base` : ''}
                </div>
                <div className="font-display text-base sm:text-lg font-bold text-[#1C2420] truncate">
                  {currentDay.dayOfWeek}, {currentDay.shortDate} — {currentDay.base}
                </div>
              </div>

              <button
                type="button"
                disabled={!nextDay}
                onClick={() => goToIndex(activeIndex + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-3 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#143629] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <span className="hidden sm:inline">
                  {nextDay ? `${nextDay.shortDate}` : 'End'}
                </span>
                <span className="sm:hidden">Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Horizontal Day Pill Scrubber with subtle right-edge fade hint */}
            <div className="relative">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 pr-6">
                {filteredDays.map((day, idx) => {
                  const isSelected = idx === activeIndex;
                  const lStyle = getLegStyle(day.legId, legs);
                  const num = dayNumberById.get(day.id) || idx + 1;
                  return (
                    <button
                      key={day.id}
                      ref={(el) => {
                        scrubberPillRefs.current[day.id] = el;
                      }}
                      type="button"
                      onClick={() => goToIndex(idx)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        isSelected
                          ? 'border-[#1E4D3B] bg-[#1E4D3B] text-white shadow-xs'
                          : 'border-[#E7E2D8] bg-[#FAF8F4] text-[#454E49] hover:border-[#C8C1B2] hover:bg-white'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isSelected ? 'bg-amber-300' : lStyle.dot
                        }`}
                      />
                      <span>D{num}</span>
                      <span className={isSelected ? 'text-emerald-100' : 'text-[#7A827D]'}>
                        {day.shortDate}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 bottom-1 w-8 bg-gradient-to-l from-white to-transparent"
              />
            </div>
          </div>

          {/* Focused Visual Day Spread — Swipe Left / Right on Touch Devices */}
          <div
            key={currentDay.id}
            onTouchStart={handleDayTouchStart}
            onTouchMove={handleDayTouchMove}
            onTouchEnd={handleDayTouchEnd}
            style={{
              transform: swipeOffset ? `translateX(${swipeOffset}px)` : undefined,
              transition: swipeOffset ? 'none' : 'transform 180ms ease-out',
            }}
            className="animate-day-enter touch-pan-y"
          >
            {renderVisualDayCard(currentDay, true)}
            <p className="mt-2 text-center text-[11px] text-[#7A827D] sm:hidden no-print">
              Tip: Swipe left or right on the day card to switch days
            </p>
          </div>

          {/* Bottom Next/Prev Day Footer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 no-print">
            {prevDay ? (
              <button
                type="button"
                onClick={() => {
                  goToIndex(activeIndex - 1);
                  window.scrollTo({ top: 320, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 rounded-2xl border border-[#DCD6C8] bg-white px-4 py-3 text-left hover:border-[#1E4D3B] hover:bg-[#FAF8F4] transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4 text-[#5C6660] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#5C6660]">
                    Previous Day
                  </div>
                  <div className="text-xs font-semibold text-[#1C2420] truncate">
                    {prevDay.shortDate} · {prevDay.title}
                  </div>
                </div>
              </button>
            ) : (
              <span className="hidden sm:block" />
            )}

            {nextDay && (
              <button
                type="button"
                onClick={() => {
                  goToIndex(activeIndex + 1);
                  window.scrollTo({ top: 320, behavior: 'smooth' });
                }}
                className="inline-flex items-center justify-between sm:justify-end gap-2 rounded-2xl border border-[#1E4D3B]/30 bg-[#F4F8F6] px-4 py-3 text-left sm:text-right hover:bg-[#E7F1EC] transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D3B]">
                    Up Next
                  </div>
                  <div className="text-xs font-semibold text-[#1C2420] truncate">
                    {nextDay.shortDate} · {nextDay.title}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#1E4D3B] shrink-0" />
              </button>
            )}
          </div>
        </div>
      ) : (
        /* ==================== ALL DAYS TIMELINE VIEW ==================== */
        <div className="relative space-y-5">
          {filteredDays.map((day, idx) => {
            const dayNum = dayNumberById.get(day.id) || idx + 1;
            const legStyle = getLegStyle(day.legId, legs);

            return (
              <div key={day.id} className="relative flex gap-3 sm:gap-5">
                <div className="hidden sm:flex flex-col items-center shrink-0 pt-5">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ring-4 ring-[#F9F7F2] ${legStyle.dot}`}
                  >
                    {dayNum}
                  </div>
                  {idx < filteredDays.length - 1 && (
                    <div className="mt-1 w-0.5 flex-1 bg-gradient-to-b from-[#D5CEC0] to-[#E9E4DA]" />
                  )}
                </div>

                {renderVisualDayCard(day, false)}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Day Dialog (includes Day Cover Artwork picker!) */}
      <Dialog open={!!editingDay} onOpenChange={(open) => !open && setEditingDay(null)}>
        <DialogBackdrop />
        <DialogContent className="w-[min(94vw,38rem)] p-0 overflow-hidden">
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
              <div className="p-6 space-y-3.5 max-h-[75vh] overflow-y-auto">
                {/* Per-Day Cover Artwork Picker */}
                <div className="space-y-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6660]">
                    <ImageIcon className="h-3.5 w-3.5 text-[#1E4D3B]" /> Day Cover Photo
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {COVER_PRESETS.map((preset) => {
                      const active = editingDay.coverImage === preset.url;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setEditingDay({ ...editingDay, coverImage: preset.url })}
                          title={preset.label}
                          className={`relative h-12 rounded-lg overflow-hidden border transition cursor-pointer ${
                            active
                              ? 'border-[#1E4D3B] ring-2 ring-[#1E4D3B]'
                              : 'border-[#DCD6C8] hover:border-[#8E9590]'
                          }`}
                        >
                          <img src={preset.url} alt={preset.label} className="h-full w-full object-cover" />
                          {active && (
                            <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#1E4D3B] text-white">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={editingDay.coverImage || ''}
                    onChange={(e) => setEditingDay({ ...editingDay, coverImage: e.target.value })}
                    placeholder="Or paste custom image URL (/covers/... or https://...)"
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-1.5 text-xs"
                  />
                </div>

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
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C6660] mb-1">
                      Map Latitude (optional)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={editingDay.latText}
                      onChange={(e) => setEditingDay({ ...editingDay, latText: e.target.value })}
                      placeholder="e.g., 51.5033"
                      className="w-full rounded-lg border border-[#DCD6C8] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C6660] mb-1">
                      Map Longitude (optional)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={editingDay.lngText}
                      onChange={(e) => setEditingDay({ ...editingDay, lngText: e.target.value })}
                      placeholder="e.g., -0.1195"
                      className="w-full rounded-lg border border-[#DCD6C8] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                    Notes &amp; Logistics (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={editingDay.notesText}
                    onChange={(e) => setEditingDay({ ...editingDay, notesText: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>

                <div className="sticky bottom-0 -mx-6 -mb-6 mt-4 flex items-center justify-between border-t border-[#EAE5DA] bg-[#FAF8F4] px-6 py-3.5">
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
                      className="rounded-lg border border-[#DCD6C8] bg-white px-4 py-2 text-sm font-medium text-[#5C6660] cursor-pointer"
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
                    Details / Stroller &amp; Nap Notes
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
