import { formatMoney, formatRange, googleMapsUrl } from './format.js';

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildOfflineTripHtml(trip) {
  const meta = trip.meta || {};
  const days = trip.days || [];
  const dining = trip.dining || [];
  const packing = trip.packingCategories || [];
  const bookings = trip.bookings || [];
  const budget = trip.budgetItems || [];

  const diningByDay = new Map();
  for (const spot of dining) {
    const k = spot.dayId || 'general';
    if (!diningByDay.has(k)) diningByDay.set(k, []);
    diningByDay.get(k).push(spot);
  }
  const diningById = new Map(dining.map((d) => [d.id, d]));

  const totalBudget = budget.reduce((s, i) => s + (Number(i.amountLocal) || 0), 0);
  const generated = new Date().toLocaleString();

  const daysHtml = days
    .map((day) => {
      const acts = (day.activities || [])
        .map(
          (a) => `
        <li>
          <strong>${esc(a.time || 'Flexible')}</strong> — ${esc(a.title)}
          ${a.details ? `<div class="muted">${esc(a.details)}</div>` : ''}
        </li>`
        )
        .join('');

      const pinned = (day.pinnedMealIds || [])
        .map((id) => diningById.get(id))
        .filter(Boolean)
        .map(
          (m) =>
            `<a class="pill" href="${esc(googleMapsUrl(m.name, m.area))}" target="_blank">🍽 ${esc(m.name)}</a>`
        )
        .join(' ');

      const notes = (day.notes || []).map((n) => `<li>${esc(n)}</li>`).join('');
      const backups = (day.bonusOptions || [])
        .map(
          (b) => `
        <li>
          <strong>${esc(b.title)}</strong> (${esc(
            b.costMin || b.costMax ? formatRange(b.costMin, b.costMax, 'both', meta) : b.costDisplay || 'Free'
          )})
          ${b.travelTime ? ` · ${esc(b.travelTime)}` : ''}
          ${b.whyItWorks ? `<div class="muted">${esc(b.whyItWorks)}</div>` : ''}
        </li>`
        )
        .join('');

      const dayDining = (diningByDay.get(day.id) || [])
        .map(
          (s) => `
        <li>
          <strong>${esc(s.name)}</strong> [${esc(s.category)}] · ${esc(
            s.priceMin === 0 && s.priceMax === 0
              ? 'Included/Free'
              : formatRange(s.priceMin, s.priceMax, 'both', meta)
          )}
          ${s.distance ? ` · ${esc(s.distance)}` : ''}
          <a href="${esc(googleMapsUrl(s.name, s.area))}" target="_blank">Maps ↗</a>
          <div class="muted">${esc(s.description)}</div>
        </li>`
        )
        .join('');

      return `
      <article class="card">
        <div class="card-head">
          <span class="date-badge">${esc(day.dayOfWeek)} ${esc(day.shortDate)}</span>
          <div>
            <h3>${esc(day.title)}</h3>
            <div class="meta-line">${esc(day.base)}${day.accommodation ? ` · 🛏 ${esc(day.accommodation)}` : ''}${
              day.transportMode ? ` · 🚆 ${esc(day.transportMode)}` : ''
            }${day.travelTimes ? ` (${esc(day.travelTimes)})` : ''}</div>
          </div>
        </div>
        ${acts ? `<ul class="list">${acts}</ul>` : '<p class="muted">No activities scheduled.</p>'}
        ${pinned ? `<div class="section-row"><strong>Pinned Meals:</strong> ${pinned}</div>` : ''}
        ${notes ? `<div class="note-box"><strong>Notes:</strong><ul>${notes}</ul></div>` : ''}
        ${
          backups
            ? `<details><summary>Bonus & Rain-Backup Options (${(day.bonusOptions || []).length})</summary><ul class="list">${backups}</ul></details>`
            : ''
        }
        ${
          dayDining
            ? `<details><summary>Local Dining Recommendations (${(diningByDay.get(day.id) || []).length})</summary><ul class="list">${dayDining}</ul></details>`
            : ''
        }
      </article>`;
    })
    .join('');

  const bookingsHtml = bookings
    .map(
      (b) => `
    <tr>
      <td><span class="status status-${esc(b.status)}">${esc(b.status.toUpperCase())}</span></td>
      <td><strong>${esc(b.title)}</strong>${b.notes ? `<div class="muted">${esc(b.notes)}</div>` : ''}</td>
      <td>${esc(b.dueBy || '—')}</td>
      <td><code>${esc(b.confirmationCode || '—')}</code></td>
      <td>${b.costLocal ? esc(formatMoney(b.costLocal, 'both', meta)) : '—'}</td>
    </tr>`
    )
    .join('');

  const packingHtml = packing
    .map((cat) => {
      const groups = (cat.groups || [])
        .map(
          (g) => `
        <div class="pack-group">
          <h4>${esc(g.title)}</h4>
          <ul>
            ${(g.items || [])
              .map(
                (i) =>
                  `<li class="${i.packed ? 'packed' : ''}">${i.packed ? '☑' : '☐'} ${esc(i.text)}</li>`
              )
              .join('')}
          </ul>
        </div>`
        )
        .join('');
      return `<div class="card"><h3>${esc(cat.title)}</h3><div class="pack-grid">${groups}</div></div>`;
    })
    .join('');

  const budgetHtml = budget
    .map(
      (i) => `
    <tr>
      <td>${i.paid ? '☑ Paid' : '☐ Pending'}</td>
      <td>${esc(i.category)}</td>
      <td><strong>${esc(i.label)}</strong>${i.notes ? `<div class="muted">${esc(i.notes)}</div>` : ''}</td>
      <td>${esc(formatMoney(i.amountLocal, 'both', meta))}</td>
    </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(meta.title)} — Offline Travel Binder</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #F9F7F2; color: #1C2420; margin: 0; padding: 16px; line-height: 1.5; }
  .wrap { max-width: 960px; margin: 0 auto; }
  header { background: #1E4D3B; color: #FFF; padding: 24px; border-radius: 16px; margin-bottom: 20px; }
  header h1 { margin: 0 0 6px; font-size: 26px; }
  header p { margin: 4px 0; opacity: 0.9; font-size: 14px; }
  nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
  nav a { background: #FFF; border: 1px solid #DFD8CA; color: #1E4D3B; text-decoration: none; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; }
  h2 { font-size: 20px; border-bottom: 2px solid #E5DFD3; padding-bottom: 6px; margin-top: 28px; color: #1E4D3B; }
  .card { background: #FFF; border: 1px solid #E5DFD3; border-radius: 14px; padding: 16px; margin-bottom: 14px; }
  .card-head { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 10px; }
  .date-badge { background: #1E4D3B; color: #FFF; padding: 4px 10px; border-radius: 8px; font-weight: 700; font-size: 13px; white-space: nowrap; }
  .card h3 { margin: 0; font-size: 17px; }
  .meta-line, .muted { color: #5C6660; font-size: 13px; }
  .list { margin: 8px 0; padding-left: 20px; }
  .list li { margin-bottom: 6px; }
  .note-box { background: #F5F1E7; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-top: 10px; }
  .note-box ul { margin: 4px 0 0; padding-left: 18px; }
  .pill { display: inline-block; background: #FDF6F2; border: 1px solid #E7D8CC; color: #7C341D; padding: 2px 10px; border-radius: 999px; font-size: 12px; text-decoration: none; margin: 2px; }
  .section-row { margin-top: 8px; font-size: 13px; }
  details { margin-top: 10px; border-top: 1px solid #EFECE4; padding-top: 8px; font-size: 13px; }
  summary { cursor: pointer; font-weight: 600; color: #1E4D3B; }
  table { width: 100%; border-collapse: collapse; background: #FFF; border-radius: 12px; overflow: hidden; font-size: 13px; }
  th, td { border-bottom: 1px solid #EFECE4; padding: 10px; text-align: left; vertical-align: top; }
  th { background: #F5F1E7; font-weight: 700; }
  .status { padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  .status-booked { background: #DCFCE7; color: #166534; }
  .status-planned { background: #E0F2FE; color: #075985; }
  .status-todo { background: #FEF3C7; color: #92400E; }
  .pack-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
  .pack-group h4 { margin: 0 0 6px; font-size: 13px; color: #B85233; text-transform: uppercase; }
  .pack-group ul { list-style: none; padding: 0; margin: 0; font-size: 13px; }
  .pack-group li { padding: 3px 0; }
  .packed { color: #8A918C; text-decoration: line-through; }
  footer { margin-top: 32px; text-align: center; font-size: 12px; color: #6B746F; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>${esc(meta.title)}</h1>
    <p><strong>${esc(meta.dateRange)}</strong> · ${esc(meta.locations)}</p>
    <p>${esc(meta.travelers)}</p>
    ${meta.weatherNote ? `<p style="margin-top:10px;font-size:12px;">☁️ ${esc(meta.weatherNote)}</p>` : ''}
  </header>

  <nav>
    <a href="#itinerary">Itinerary (${days.length} days)</a>
    <a href="#bookings">Bookings (${bookings.length})</a>
    <a href="#packing">Packing List</a>
    <a href="#budget">Budget (${esc(formatMoney(totalBudget, 'both', meta))})</a>
  </nav>

  <h2 id="itinerary">Day-by-Day Itinerary & Dining</h2>
  ${daysHtml}

  <h2 id="bookings">Bookings & Confirmations</h2>
  <table>
    <thead><tr><th>Status</th><th>Booking</th><th>Due By</th><th>Ref #</th><th>Est. Cost</th></tr></thead>
    <tbody>${bookingsHtml}</tbody>
  </table>

  <h2 id="packing">Packing Checklist</h2>
  ${packingHtml}

  <h2 id="budget">Budget Summary — Total: ${esc(formatMoney(totalBudget, 'both', meta))}</h2>
  <table>
    <thead><tr><th>Status</th><th>Category</th><th>Item</th><th>Estimate</th></tr></thead>
    <tbody>${budgetHtml}</tbody>
  </table>

  <footer>
    Offline Emergency Travel Binder exported from Wayfarer on ${esc(generated)}. Works completely offline with no server required.
  </footer>
</div>
</body>
</html>`;
}
