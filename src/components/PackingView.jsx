import { useMemo, useState } from 'react';
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/react/dialog';
import { Progress, ProgressIndicator, ProgressTrack } from '@ui-sdk/react/progress';
import { Toggle } from '@ui-sdk/react/toggle';
import { toast } from '@ui-sdk/react/toast';
import {
  Baby,
  Briefcase,
  Check,
  CloudSun,
  EyeOff,
  Heart,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { uid } from '../utils/format.js';

const ICONS = {
  passport: Briefcase,
  users: Users,
  sparkles: Sparkles,
  baby: Baby,
  heart: Heart,
};

export function PackingView({ trip, onUpdateTrip }) {
  const [selectedCat, setSelectedCat] = useState('all');
  const [hidePacked, setHidePacked] = useState(false);
  const [search, setSearch] = useState('');
  const [draftItems, setDraftItems] = useState({});
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [newCatTitle, setNewCatTitle] = useState('');
  const [newCatGroup, setNewCatGroup] = useState('General Items');

  const categories = trip.packingCategories || [];

  const stats = useMemo(() => {
    let total = 0;
    let packed = 0;
    const perCat = {};
    for (const cat of categories) {
      let ct = 0;
      let cp = 0;
      for (const grp of cat.groups || []) {
        for (const item of grp.items || []) {
          ct += 1;
          total += 1;
          if (item.packed) {
            cp += 1;
            packed += 1;
          }
        }
      }
      perCat[cat.id] = { total: ct, packed: cp, pct: ct ? Math.round((cp / ct) * 100) : 0 };
    }
    return {
      total,
      packed,
      pct: total ? Math.round((packed / total) * 100) : 0,
      perCat,
    };
  }, [categories]);

  function toggleItem(catId, groupId, itemId, nextChecked) {
    onUpdateTrip((prev) => ({
      ...prev,
      packingCategories: prev.packingCategories.map((cat) => {
        if (cat.id !== catId) return cat;
        return {
          ...cat,
          groups: cat.groups.map((grp) => {
            if (grp.id !== groupId) return grp;
            return {
              ...grp,
              items: grp.items.map((item) =>
                item.id === itemId ? { ...item, packed: Boolean(nextChecked) } : item
              ),
            };
          }),
        };
      }),
    }));
  }

  function addItem(catId, groupId) {
    const key = `${catId}::${groupId}`;
    const text = (draftItems[key] || '').trim();
    if (!text) return;
    onUpdateTrip((prev) => ({
      ...prev,
      packingCategories: prev.packingCategories.map((cat) => {
        if (cat.id !== catId) return cat;
        return {
          ...cat,
          groups: cat.groups.map((grp) =>
            grp.id === groupId
              ? { ...grp, items: [...grp.items, { id: uid('pack'), text, packed: false }] }
              : grp
          ),
        };
      }),
    }));
    setDraftItems((prev) => ({ ...prev, [key]: '' }));
  }

  function deleteItem(catId, groupId, itemId) {
    onUpdateTrip((prev) => ({
      ...prev,
      packingCategories: prev.packingCategories.map((cat) => {
        if (cat.id !== catId) return cat;
        return {
          ...cat,
          groups: cat.groups.map((grp) =>
            grp.id === groupId
              ? { ...grp, items: grp.items.filter((i) => i.id !== itemId) }
              : grp
          ),
        };
      }),
    }));
  }

  function uncheckAll() {
    onUpdateTrip((prev) => ({
      ...prev,
      packingCategories: prev.packingCategories.map((cat) => ({
        ...cat,
        groups: cat.groups.map((grp) => ({
          ...grp,
          items: grp.items.map((i) => ({ ...i, packed: false })),
        })),
      })),
    }));
    toast('All packing checkboxes cleared');
  }

  function handleAddCategory(e) {
    e.preventDefault();
    if (!newCatTitle.trim()) return;
    const catId = uid('cat');
    onUpdateTrip((prev) => ({
      ...prev,
      packingCategories: [
        ...(prev.packingCategories || []),
        {
          id: catId,
          title: newCatTitle.trim(),
          shortTitle: newCatTitle.trim().slice(0, 18),
          icon: 'users',
          subtitle: 'Custom packing list',
          groups: [{ id: uid('grp'), title: newCatGroup.trim() || 'Items', items: [] }],
        },
      ],
    }));
    setNewCatTitle('');
    setNewCatGroup('General Items');
    setAddCatOpen(false);
    setSelectedCat(catId);
    toast.success('Packing category added');
  }

  const visibleCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories
      .filter((c) => selectedCat === 'all' || c.id === selectedCat)
      .map((cat) => ({
        ...cat,
        groups: (cat.groups || []).map((grp) => ({
          ...grp,
          items: (grp.items || []).filter((item) => {
            if (hidePacked && item.packed) return false;
            if (q && !item.text.toLowerCase().includes(q)) return false;
            return true;
          }),
        })),
      }));
  }, [categories, selectedCat, hidePacked, search]);

  return (
    <div className="space-y-5">
      {/* Weather & Laundry Banner */}
      {trip.meta.weatherNote && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#DFD7C8] bg-[#F5F1E7] px-4 py-3.5 text-xs text-[#3C4640]">
          <CloudSun className="mt-0.5 h-4 w-4 shrink-0 text-[#B85233]" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-[#1C2420]">Weather & Packing Note: </strong>
            {trip.meta.weatherNote}
          </p>
        </div>
      )}

      {/* Overall + Per-Person Progress Strip */}
      <div className="rounded-2xl border border-[#E7E2D8] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C2420]">
              Packing Progress
            </h2>
            <p className="text-xs text-[#5C6660]">
              {stats.packed} of {stats.total} items packed ({stats.pct}%)
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={uncheckAll}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6C8] px-2.5 py-1.5 text-xs font-semibold text-[#5C6660] hover:bg-[#FAF8F4] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Uncheck All
            </button>
            <button
              type="button"
              onClick={() => setAddCatOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#1E4D3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#143629] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Category
            </button>
          </div>
        </div>

        <Progress value={stats.pct} aria-label="Overall packing progress">
          <ProgressTrack>
            <ProgressIndicator />
          </ProgressTrack>
        </Progress>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1 no-print">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`rounded-xl border p-3 text-left transition cursor-pointer ${
              selectedCat === 'all'
                ? 'border-[#1E4D3B] bg-[#F4F8F6]'
                : 'border-[#EAE5DA] bg-[#FAF8F4] hover:border-[#CFC8B9]'
            }`}
          >
            <div className="text-xs font-semibold text-[#1C2420]">All Lists</div>
            <div className="mt-1 text-[11px] font-medium text-[#5C6660]">
              {stats.packed}/{stats.total} ({stats.pct}%)
            </div>
          </button>

          {categories.map((cat) => {
            const cStat = stats.perCat[cat.id] || { total: 0, packed: 0, pct: 0 };
            const Icon = ICONS[cat.icon] || Briefcase;
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(active ? 'all' : cat.id)}
                className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                  active
                    ? 'border-[#1E4D3B] bg-[#F4F8F6] ring-1 ring-[#1E4D3B]/20'
                    : 'border-[#EAE5DA] bg-white hover:border-[#CFC8B9]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1C2420] truncate">
                    <Icon className="h-3.5 w-3.5 text-[#1E4D3B] shrink-0" />
                    {cat.shortTitle}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5C6660]">
                  <span>{cStat.packed}/{cStat.total}</span>
                  <span className="font-semibold text-[#1E4D3B]">{cStat.pct}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-[#EAE5DA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E4D3B] transition-all"
                    style={{ width: `${cStat.pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A827D]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find an item (e.g. inhaler, stroller, adapters)..."
            className="w-full rounded-xl border border-[#E2DDD2] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#1E4D3B] focus:outline-none"
          />
        </div>
        <Toggle
          pressed={hidePacked}
          onPressedChange={setHidePacked}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD6C8] bg-white px-3 py-2 text-xs font-semibold text-[#5C6660] hover:bg-[#FAF8F4] data-pressed:border-[#1E4D3B] data-pressed:bg-[#1E4D3B] data-pressed:text-white cursor-pointer"
        >
          <EyeOff className="h-3.5 w-3.5" />
          Hide Packed Items
        </Toggle>
      </div>

      {/* Packing Category Cards */}
      <div className="space-y-5">
        {visibleCategories.map((cat) => {
          const cStat = stats.perCat[cat.id] || { total: 0, packed: 0, pct: 0 };
          return (
            <section
              key={cat.id}
              className="rounded-2xl border border-[#E7E2D8] bg-white overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0ECE3] bg-[#FCFBF8] px-5 py-3.5">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#1C2420]">{cat.title}</h3>
                  {cat.subtitle && <p className="text-xs text-[#5C6660]">{cat.subtitle}</p>}
                </div>
                <span className="rounded-full bg-[#EFECE4] px-3 py-1 text-xs font-semibold text-[#1E4D3B]">
                  {cStat.packed} / {cStat.total} packed
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#F0ECE3]">
                {cat.groups.map((grp) => {
                  const draftKey = `${cat.id}::${grp.id}`;
                  return (
                    <div key={grp.id} className="p-5 flex flex-col justify-between gap-4">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#B85233] mb-3">
                          {grp.title}
                        </h4>
                        <ul className="space-y-2">
                          {grp.items.length === 0 && (
                            <li className="text-xs italic text-[#7A827D]">
                              {hidePacked ? 'Everything in this section is packed!' : 'No matching items.'}
                            </li>
                          )}
                          {grp.items.map((item) => (
                            <li
                              key={item.id}
                              className="group flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[#FAF8F4] transition"
                            >
                              <label className="flex items-start gap-2.5 cursor-pointer flex-1 select-none">
                                <Checkbox
                                  checked={item.packed}
                                  onCheckedChange={(checked) =>
                                    toggleItem(cat.id, grp.id, item.id, checked)
                                  }
                                  className="mt-0.5"
                                >
                                  <CheckboxIndicator>
                                    <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                                  </CheckboxIndicator>
                                </Checkbox>
                                <span
                                  className={`text-sm leading-snug ${
                                    item.packed
                                      ? 'line-through text-[#949B96]'
                                      : 'text-[#1C2420]'
                                  }`}
                                >
                                  {item.text}
                                </span>
                              </label>
                              <button
                                type="button"
                                onClick={() => deleteItem(cat.id, grp.id, item.id)}
                                aria-label="Delete item"
                                className="opacity-0 group-hover:opacity-100 rounded p-1 text-[#8E9590] hover:text-red-600 transition cursor-pointer no-print"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Quick inline add */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addItem(cat.id, grp.id);
                        }}
                        className="flex items-center gap-2 pt-2 border-t border-[#F0ECE3] no-print"
                      >
                        <input
                          type="text"
                          value={draftItems[draftKey] || ''}
                          onChange={(e) =>
                            setDraftItems((prev) => ({ ...prev, [draftKey]: e.target.value }))
                          }
                          placeholder={`Add item to ${grp.title}...`}
                          className="flex-1 rounded-lg border border-[#E2DDD2] bg-[#FAF8F4] px-3 py-1.5 text-xs focus:bg-white focus:border-[#1E4D3B] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#EFECE4] px-2.5 py-1.5 text-xs font-semibold text-[#1C2420] hover:bg-[#1E4D3B] hover:text-white transition cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </form>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Add Category Dialog */}
      <Dialog open={addCatOpen} onOpenChange={setAddCatOpen}>
        <DialogBackdrop />
        <DialogContent className="w-[min(92vw,28rem)] p-0 overflow-hidden">
          <form onSubmit={handleAddCategory}>
            <div className="flex items-center justify-between border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-4">
              <DialogTitle className="font-display text-lg font-semibold">
                Add Packing Category
              </DialogTitle>
              <DialogClose aria-label="Close" className="rounded-lg p-1 text-[#5C6660] hover:bg-[#EAE5DA] cursor-pointer">
                <X className="h-5 w-5" />
              </DialogClose>
            </div>
            <div className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                  Category Name (e.g., Person or Bag) *
                </label>
                <input
                  required
                  type="text"
                  value={newCatTitle}
                  onChange={(e) => setNewCatTitle(e.target.value)}
                  placeholder="e.g., Camping Gear, Beach Bag, Kids Activities"
                  className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5C6660] mb-1">
                  First Section Title
                </label>
                <input
                  type="text"
                  value={newCatGroup}
                  onChange={(e) => setNewCatGroup(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD6C8] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddCatOpen(false)}
                  className="rounded-lg border border-[#DCD6C8] px-4 py-2 text-sm font-medium text-[#5C6660] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1E4D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143629] cursor-pointer"
                >
                  Create Category
                </button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
