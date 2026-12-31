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
import { toast } from '@ui-sdk/react/toast';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney, uid } from '../utils/format.js';

const STATUS_CYCLE = ['todo', 'planned', 'booked'];
const STATUS_META = {
  todo: {
    label: 'To Book',
    icon: Circle,
    badge: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100',
  },
  planned: {
    label: 'In Progress',
    icon: Clock,
    badge: 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100',
  },
  booked: {
    label: 'Booked',
    icon: CheckCircle2,
    badge: 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100',
  },
};

const BOOKING_CATEGORIES = ['Transport', 'Lodging', 'Activity', 'Dining', 'Wedding', 'Documents', 'Other'];

export function BookingsView({ trip, currencyMode, onUpdateTrip }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [isNew, setIsNew] = useState(false);

  const bookings = trip.bookings || [];
  const dayById = useMemo(() => {
    const map = new Map();
    for (const d of trip.days || []) map.set(d.id, d);
    return map;
  }, [trip.days]);

  const counts = useMemo(() => {
    return {
      total: bookings.length,
      todo: bookings.filter((b) => b.status === 'todo').length,
      planned: bookings.filter((b) => b.status === 'planned').length,
      booked: bookings.filter((b) => b.status === 'booked').length,
      totalCostLocal: bookings.reduce((sum, b) => sum + (Number(b.costLocal) || 0), 0),
    };
  }, [bookings]);

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      return true;
    });
  }, [bookings, statusFilter, categoryFilter]);

  function cycleStatus(booking) {
    const idx = STATUS_CYCLE.indexOf(booking.status);
    const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    onUpdateTrip((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === booking.id ? { ...b, status: nextStatus } : b)),
    }));
    toast.success(`Marked as ${STATUS_META[nextStatus].label}`, { description: booking.title });
  }

  function handleSave(e) {
    e.preventDefault();
    if (!editing?.title?.trim()) return;
    const cleaned = {
      ...editing,
      costLocal: Number(editing.costLocal) || 0,
    };
    onUpdateTrip((prev) => ({
      ...prev,
      bookings: isNew
        ? [...(prev.bookings || []), cleaned]
        : (prev.bookings || []).map((b) => (b.id === cleaned.id ? cleaned : b)),
    }));
    setEditing(null);
    toast.success(isNew ? 'Booking added' : 'Booking updated');
  }

  function handleDelete(id) {
    onUpdateTrip((prev) => ({
      ...prev,
      bookings: (prev.bookings || []).filter((b) => b.id !== id),
    }));
    setEditing(null);
    toast('Booking removed');
  }

  function copyCode(code) {
    navigator.clipboard?.writeText(code);
    toast.success('Confirmation code copied', { description: code });
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4">
          <div className="text-xs font-semibold text-[#5C6660]">Booked & Confirmed</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#1E4D3B]">
            {counts.booked} <span className="text-sm font-sans font-normal text-[#5C6660]">/ {counts.total}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4">
          <div className="text-xs font-semibold text-[#5C6660]">Still To Book</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#B85233]">
            {counts.todo}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4">
          <div className="text-xs font-semibold text-[#5C6660]">In Progress / Planned</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#2C4A63]">
            {counts.planned}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4">
          <div className="text-xs font-semibold text-[#5C6660]">Tracked Booking Costs</div>
          <div className="mt-1 font-display text-lg font-bold text-[#1C2420]">
            {formatMoney(counts.totalCostLocal, currencyMode, trip.meta)}
          </div>
        </div>
      </div>

      {/* Filters & Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5 max-w-full">
          <div className="max-w-full overflow-x-auto no-scrollbar">
            <SegmentedControl
              aria-label="Booking status filter"
              value={statusFilter}
              onValueChange={(v) => v && setStatusFilter(v)}
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="all">All ({counts.total})</SegmentedControlItem>
              <SegmentedControlItem value="todo">To Book ({counts.todo})</SegmentedControlItem>
              <SegmentedControlItem value="planned">Active ({counts.planned})</SegmentedControlItem>
              <SegmentedControlItem value="booked">Booked ({counts.booked})</SegmentedControlItem>
            </SegmentedControl>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-[#E2DDD2] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2420]"
          >
            <option value="all">All Categories</option>
            {BOOKING_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setEditing({
              id: uid('bk'),
              title: '',
              category: 'Activity',
              dayId: trip.days[0]?.id || '',
              dueBy: '',
              status: 'todo',
              confirmationCode: '',
              costLocal: 0,
              notes: '',
              url: '',
            });
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E4D3B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Booking
        </button>
      </div>

      {/* Booking Cards */}
      <div className="space-y-2.5">
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#D5CEC0] bg-white/70 p-10 text-center">
            <p className="font-display text-lg text-[#1C2420]">No bookings in this view.</p>
          </div>
        )}

        {filtered.map((bk) => {
          const st = STATUS_META[bk.status] || STATUS_META.todo;
          const Icon = st.icon;
          const day = dayById.get(bk.dayId);

          return (
            <div
              key={bk.id}
              className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-2xl border border-[#E7E2D8] bg-white p-4 hover:border-[#CFC8B9] transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 sm:block">
                  <button
                    type="button"
                    onClick={() => cycleStatus(bk)}
                    title="Click to cycle status (To Book → In Progress → Booked)"
                    className={`sm:mt-0.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shrink-0 transition cursor-pointer ${st.badge}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {st.label}
                  </button>

                  {/* Mobile action buttons sit right across from Status Pill */}
                  <div className="flex sm:hidden items-center gap-1.5 shrink-0 no-print">
                    {bk.url && (
                      <a
                        href={bk.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2C4A63] hover:bg-[#FAF8F4]"
                      >
                        Site <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsNew(false);
                        setEditing({ ...bk });
                      }}
                      aria-label="Edit booking"
                      className="rounded-lg border border-[#DCD6C8] bg-white p-1.5 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <h3
                      className={`font-display text-base font-semibold leading-snug ${
                        bk.status === 'booked' ? 'text-[#1E4D3B]' : 'text-[#1C2420]'
                      }`}
                    >
                      {bk.title}
                    </h3>
                    <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-[10px] font-semibold text-[#5C6660]">
                      {bk.category}
                    </span>
                    {day && (
                      <span className="rounded-md bg-[#EAF2EF] px-2 py-0.5 text-[10px] font-semibold text-[#1E4D3B]">
                        {day.shortDate} ({day.dayOfWeek})
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C6660]">
                    {bk.dueBy && (
                      <span className="inline-flex items-center gap-1 text-[#B85233] font-medium">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                        Book by: {bk.dueBy}
                      </span>
                    )}
                    {bk.confirmationCode && (
                      <button
                        type="button"
                        onClick={() => copyCode(bk.confirmationCode)}
                        className="inline-flex items-center gap-1 rounded bg-[#F3EFE6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1C2420] hover:bg-[#E7E2D8] cursor-pointer"
                      >
                        Ref: {bk.confirmationCode}
                        <Copy className="h-3 w-3 opacity-70" />
                      </button>
                    )}
                    {Number(bk.costLocal) > 0 && (
                      <span className="font-semibold text-[#1C2420]">
                        {formatMoney(bk.costLocal, currencyMode, trip.meta)}
                      </span>
                    )}
                  </div>

                  {bk.notes && (
                    <p className="mt-1.5 text-xs text-[#4A544F] leading-relaxed">{bk.notes}</p>
                  )}
                </div>
              </div>

              {/* Desktop action buttons */}
              <div className="hidden sm:flex items-center gap-1.5 shrink-0 no-print">
                {bk.url && (
                  <a
                    href={bk.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2C4A63] hover:bg-[#FAF8F4]"
                  >
                    Website <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsNew(false);
                    setEditing({ ...bk });
                  }}
                  aria-label="Edit booking"
                  className="rounded-lg border border-[#DCD6C8] bg-white p-1.5 text-[#5C6660] hover:text-[#1C2420] hover:bg-[#FAF8F4] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Booking Dialog */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogBackdrop />
        <DialogContent className="w-[min(94vw,34rem)] p-0 overflow-hidden">
          {editing && (
            <form onSubmit={handleSave}>
              <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
                <DialogTitle className="font-display text-lg font-semibold">
                  {isNew ? 'Add Booking / Task' : 'Edit Booking'}
                </DialogTitle>
                <DialogClose aria-label="Close" className="rounded-lg p-1 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer">
                  <X className="h-5 w-5" />
                </DialogClose>
              </div>
              <div className="p-6 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Title *</label>
                  <input
                    required
                    type="text"
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Status</label>
                    <select
                      value={editing.status}
                      onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2 py-2 text-sm"
                    >
                      <option value="todo">To Book</option>
                      <option value="planned">In Progress</option>
                      <option value="booked">Booked</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Category</label>
                    <select
                      value={editing.category}
                      onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2 py-2 text-sm"
                    >
                      {BOOKING_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Day</label>
                    <select
                      value={editing.dayId}
                      onChange={(e) => setEditing({ ...editing, dayId: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] bg-white px-2 py-2 text-sm"
                    >
                      <option value="">General</option>
                      {(trip.days || []).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.shortDate}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Book By / Deadline</label>
                    <input
                      type="text"
                      value={editing.dueBy}
                      onChange={(e) => setEditing({ ...editing, dueBy: e.target.value })}
                      placeholder="e.g. 3 weeks ahead"
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">Confirmation #</label>
                    <input
                      type="text"
                      value={editing.confirmationCode}
                      onChange={(e) => setEditing({ ...editing, confirmationCode: e.target.value })}
                      placeholder="ABC123"
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                      Est. Cost ({trip.meta.localCurrency || 'GBP'})
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editing.costLocal}
                      onChange={(e) => setEditing({ ...editing, costLocal: e.target.value })}
                      className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Booking URL</label>
                  <input
                    type="url"
                    value={editing.url}
                    onChange={(e) => setEditing({ ...editing, url: e.target.value })}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5C6660] mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={editing.notes}
                    onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                    className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  {!isNew ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(editing.id)}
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
                      onClick={() => setEditing(null)}
                      className="rounded-lg border border-[#DCD6C8] px-4 py-2 text-sm font-medium text-[#5C6660] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                    >
                      Save Booking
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
