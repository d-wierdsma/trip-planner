import { useMemo, useState } from 'react';
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox';
import { Progress, ProgressIndicator, ProgressTrack } from '@ui-sdk/react/progress';
import { toast } from '@ui-sdk/react/toast';
import { Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { formatMoney, getCurrencyMeta, uid } from '../utils/format.js';

const BUDGET_CATEGORIES = ['Lodging', 'Transport', 'Activities', 'Dining', 'Flights', 'Misc & Prep'];

export function BudgetView({ trip, currencyMode, onUpdateTrip }) {
  const [newLabel, setNewLabel] = useState('');
  const [newCat, setNewCat] = useState('Activities');
  const [newAmount, setNewAmount] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const items = trip.budgetItems || [];
  const localCode = trip.meta.localCurrency || 'GBP';
  const homeCode = trip.meta.homeCurrency || 'CAD';
  const localSym = getCurrencyMeta(localCode).symbol;
  const dayCount = Math.max(1, (trip.days || []).length);

  const totals = useMemo(() => {
    let total = 0;
    let paid = 0;
    const byCat = new Map();
    for (const item of items) {
      const amt = Number(item.amountLocal) || 0;
      total += amt;
      if (item.paid) paid += amt;
      byCat.set(item.category, (byCat.get(item.category) || 0) + amt);
    }
    return {
      total,
      paid,
      remaining: Math.max(0, total - paid),
      perDay: Math.round(total / dayCount),
      byCat: [...byCat.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [items, dayCount]);

  function updateItem(id, patch) {
    onUpdateTrip((prev) => ({
      ...prev,
      budgetItems: prev.budgetItems.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  }

  function deleteItem(id) {
    onUpdateTrip((prev) => ({
      ...prev,
      budgetItems: prev.budgetItems.filter((i) => i.id !== id),
    }));
    toast('Expense item removed');
  }

  function handleAdd(e) {
    e.preventDefault();
    if (!newLabel.trim()) return;
    onUpdateTrip((prev) => ({
      ...prev,
      budgetItems: [
        ...(prev.budgetItems || []),
        {
          id: uid('bud'),
          category: newCat,
          label: newLabel.trim(),
          amountLocal: Number(newAmount) || 0,
          paid: false,
          notes: newNotes.trim(),
        },
      ],
    }));
    setNewLabel('');
    setNewAmount('');
    setNewNotes('');
    toast.success('Budget item added');
  }

  function handleRateChange(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return;
    onUpdateTrip((prev) => ({
      ...prev,
      meta: { ...prev.meta, exchangeRate: num },
    }));
  }

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4">
          <div className="text-xs font-semibold text-[#5C6660]">Total Trip Estimate</div>
          <div className="mt-1 font-display text-xl font-bold text-[#1C2420]">
            {formatMoney(totals.total, currencyMode, trip.meta)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5C6660]">
            ~{formatMoney(totals.perDay, currencyMode, trip.meta)} / day ({dayCount} days)
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4">
          <div className="text-xs font-semibold text-[#5C6660]">Paid / Settled</div>
          <div className="mt-1 font-display text-xl font-bold text-[#1E4D3B]">
            {formatMoney(totals.paid, currencyMode, trip.meta)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-4">
          <div className="text-xs font-semibold text-[#5C6660]">Remaining to Pay</div>
          <div className="mt-1 font-display text-xl font-bold text-[#B85233]">
            {formatMoney(totals.remaining, currencyMode, trip.meta)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E2D8] bg-[#FAF8F4] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C6660]">
            <RefreshCw className="h-3.5 w-3.5 text-[#1E4D3B]" />
            Exchange Rate
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-[#1C2420]">
            <span>1 {localCode} =</span>
            <input
              type="number"
              step="0.01"
              min="0.0001"
              value={trip.meta.exchangeRate ?? 1}
              onChange={(e) => handleRateChange(e.target.value)}
              className="w-20 rounded-lg border border-[#DCD6C8] bg-white px-2 py-1 text-sm font-bold text-[#1E4D3B]"
            />
            <span>{homeCode}</span>
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      {totals.byCat.length > 0 && (
        <div className="rounded-2xl border border-[#E7E2D8] bg-white p-5 space-y-3.5">
          <h3 className="font-display text-lg font-semibold text-[#1C2420]">
            Breakdown by Category
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
            {totals.byCat.map(([cat, amount]) => {
              const pct = totals.total ? Math.round((amount / totals.total) * 100) : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1C2420]">{cat}</span>
                    <span className="text-[#5C6660]">
                      <strong className="text-[#1C2420]">
                        {formatMoney(amount, currencyMode, trip.meta)}
                      </strong>{' '}
                      ({pct}%)
                    </span>
                  </div>
                  <Progress value={pct} aria-label={`${cat} budget share`}>
                    <ProgressTrack>
                      <ProgressIndicator />
                    </ProgressTrack>
                  </Progress>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Editable Budget Line Items */}
      <div className="rounded-2xl border border-[#E7E2D8] bg-white overflow-hidden">
        <div className="border-b border-[#F0ECE3] bg-[#FCFBF8] px-5 py-3.5">
          <h3 className="font-display text-lg font-semibold text-[#1C2420]">
            Line-Item Budget ({localCode} & {homeCode})
          </h3>
          <p className="text-xs text-[#5C6660]">
            Edit any amount inline or check off items as you pay deposits and bookings.
          </p>
        </div>

        <div className="divide-y divide-[#F0ECE3]">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-4 sm:px-5 py-3 hover:bg-[#FAF8F4] transition"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <Checkbox
                  checked={!!item.paid}
                  onCheckedChange={(checked) => updateItem(item.id, { paid: Boolean(checked) })}
                  className="mt-0.5"
                  aria-label={`Mark ${item.label} paid`}
                >
                  <CheckboxIndicator>
                    <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                  </CheckboxIndicator>
                </Checkbox>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span
                      className={`text-sm font-semibold leading-snug ${
                        item.paid ? 'line-through text-[#8E9590]' : 'text-[#1C2420]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="rounded-md bg-[#F3EFE6] px-2 py-0.5 text-[10px] font-semibold text-[#5C6660]">
                      {item.category}
                    </span>
                  </div>
                  {item.notes && <p className="text-xs text-[#5C6660] mt-0.5">{item.notes}</p>}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 sm:gap-3 pl-7 sm:pl-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-[#5C6660]">{localSym.trim()}</span>
                  <input
                    type="number"
                    min="0"
                    value={item.amountLocal}
                    onChange={(e) =>
                      updateItem(item.id, { amountLocal: Number(e.target.value) || 0 })
                    }
                    className="w-24 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-1 text-right text-sm font-semibold text-[#1C2420]"
                  />
                </div>
                {localCode !== homeCode && (
                  <span className="w-24 text-right text-xs font-medium text-[#5C6660]">
                    {formatMoney(item.amountLocal, 'home', trip.meta)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => deleteItem(item.id)}
                  aria-label="Delete expense"
                  className="rounded p-1.5 text-[#8E9590] hover:text-red-600 cursor-pointer no-print"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Inline Add Expense Form */}
        <form
          onSubmit={handleAdd}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 border-t border-[#EAE5DA] bg-[#FAF8F4] p-4 no-print"
        >
          <select
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            className="sm:col-span-2 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-xs font-semibold"
          >
            {BUDGET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="New expense (e.g., Travel insurance, Souvenirs)"
            className="sm:col-span-4 rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="sm:col-span-3 rounded-lg border border-[#DCD6C8] bg-white px-3 py-2 text-xs"
          />
          <input
            type="number"
            min="0"
            value={newAmount}
            onChange={(e) => setNewAmount(e.target.value)}
            placeholder={`Amount (${localCode})`}
            className="sm:col-span-2 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-2 text-xs"
          />
          <button
            type="submit"
            className="sm:col-span-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#1E4D3B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#143629] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      </div>
    </div>
  );
}
