export const CURRENCIES = {
  GBP: { code: 'GBP', symbol: '£', label: 'British Pound (GBP)', defaultToCad: 1.85 },
  EUR: { code: 'EUR', symbol: '€', label: 'Euro (EUR)', defaultToCad: 1.55 },
  USD: { code: 'USD', symbol: '$', label: 'US Dollar (USD)', defaultToCad: 1.38 },
  CAD: { code: 'CAD', symbol: '$', label: 'Canadian Dollar (CAD)', defaultToCad: 1.0 },
  JPY: { code: 'JPY', symbol: '¥', label: 'Japanese Yen (JPY)', defaultToCad: 0.0092 },
  AUD: { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (AUD)', defaultToCad: 0.9 },
  CHF: { code: 'CHF', symbol: 'CHF ', label: 'Swiss Franc (CHF)', defaultToCad: 1.58 },
  MXN: { code: 'MXN', symbol: 'MX$', label: 'Mexican Peso (MXN)', defaultToCad: 0.072 },
};

export function getCurrencyMeta(code = 'GBP') {
  return CURRENCIES[code] || { code, symbol: `${code} `, label: code, defaultToCad: 1 };
}

export function formatMoney(amountLocal, currencyMode = 'both', tripMeta = {}) {
  if (amountLocal === null || amountLocal === undefined || Number.isNaN(Number(amountLocal))) {
    return '—';
  }
  const localCode = tripMeta.localCurrency || 'GBP';
  const homeCode = tripMeta.homeCurrency || 'CAD';
  const rate = Number(tripMeta.exchangeRate || tripMeta.exchangeRateGbpToCad || 1);
  const localSym = getCurrencyMeta(localCode).symbol;
  const homeSym = getCurrencyMeta(homeCode).symbol;
  const sameCurrency = localCode === homeCode;

  const localVal = Number(amountLocal);
  const homeVal = Math.round(localVal * rate);
  const localFmt = `${localSym}${localVal.toLocaleString('en-US', { maximumFractionDigits: 0 })}${
    localSym === '$' ? ` ${localCode}` : ''
  }`;
  const homeFmt = `${homeSym}${homeVal.toLocaleString('en-US', { maximumFractionDigits: 0 })} ${homeCode}`;

  if (sameCurrency || currencyMode === 'local') return localFmt;
  if (currencyMode === 'home') return homeFmt;
  return `${localFmt} (~${homeFmt})`;
}

export function formatRange(minLocal, maxLocal, currencyMode = 'both', tripMeta = {}, suffix = '') {
  if (minLocal === 0 && maxLocal === 0) return 'Free';
  const localCode = tripMeta.localCurrency || 'GBP';
  const homeCode = tripMeta.homeCurrency || 'CAD';
  const rate = Number(tripMeta.exchangeRate || tripMeta.exchangeRateGbpToCad || 1);
  const localSym = getCurrencyMeta(localCode).symbol;
  const homeSym = getCurrencyMeta(homeCode).symbol;
  const sameCurrency = localCode === homeCode;

  const localStr =
    minLocal === maxLocal
      ? `${localSym}${minLocal}${suffix}`
      : `${localSym}${minLocal}–${localSym}${maxLocal}${suffix}`;
  const minHome = Math.round(minLocal * rate);
  const maxHome = Math.round(maxLocal * rate);
  const homeStr =
    minHome === maxHome
      ? `${homeSym}${minHome}${suffix} ${homeCode}`
      : `${homeSym}${minHome}–${homeSym}${maxHome}${suffix} ${homeCode}`;

  if (sameCurrency || currencyMode === 'local') return localStr;
  if (currencyMode === 'home') return homeStr;
  return `${localStr} (~${homeStr})`;
}

export function googleMapsUrl(name, area = '') {
  const query = encodeURIComponent(area ? `${name}, ${area}` : name);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export const LEG_PALETTE = {
  slate: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
    accentBorder: 'border-l-slate-400',
  },
  forest: {
    badge: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    dot: 'bg-[#1E4D3B]',
    accentBorder: 'border-l-[#1E4D3B]',
  },
  terracotta: {
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
    dot: 'bg-[#B85233]',
    accentBorder: 'border-l-[#B85233]',
  },
  navy: {
    badge: 'bg-sky-50 text-sky-900 border-sky-200',
    dot: 'bg-[#2C4A63]',
    accentBorder: 'border-l-[#2C4A63]',
  },
  plum: {
    badge: 'bg-purple-50 text-purple-900 border-purple-200',
    dot: 'bg-purple-700',
    accentBorder: 'border-l-purple-600',
  },
  ochre: {
    badge: 'bg-yellow-50 text-yellow-900 border-yellow-200',
    dot: 'bg-amber-600',
    accentBorder: 'border-l-amber-500',
  },
};

export function getLegStyle(legId, legs = []) {
  if (legId === 'travel') {
    return {
      label: 'Travel Days',
      shortLabel: 'Travel',
      ...LEG_PALETTE.slate,
    };
  }
  const found = legs.find((l) => l.id === legId);
  if (found) {
    const pal = LEG_PALETTE[found.color] || LEG_PALETTE.forest;
    return {
      label: found.title,
      shortLabel: found.title,
      ...pal,
    };
  }
  return {
    label: legId || 'General',
    shortLabel: legId || 'General',
    ...LEG_PALETTE.forest,
  };
}

export function formatIsoDateShort(iso) {
  if (!iso) return { shortDate: 'TBD', dayOfWeek: '' };
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return { shortDate: iso, dayOfWeek: '' };
  const dt = new Date(Date.UTC(y, m - 1, d));
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    shortDate: `${months[dt.getUTCMonth()]} ${dt.getUTCDate()}`,
    dayOfWeek: weekdays[dt.getUTCDay()],
  };
}

export function formatDateRangeLabel(startIso, endIso) {
  if (!startIso) return 'Dates TBD';
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const monthsLong = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  if (!endIso || endIso === startIso) {
    return `${monthsLong[sm - 1]} ${sd}, ${sy}`;
  }
  const [ey, em, ed] = endIso.split('-').map(Number);
  if (sy === ey && sm === em) {
    return `${monthsLong[sm - 1]} ${sd} – ${ed}, ${sy}`;
  }
  if (sy === ey) {
    return `${monthsLong[sm - 1]} ${sd} – ${monthsLong[em - 1]} ${ed}, ${sy}`;
  }
  return `${monthsLong[sm - 1]} ${sd}, ${sy} – ${monthsLong[em - 1]} ${ed}, ${ey}`;
}
