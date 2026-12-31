import { CURRENCIES, formatDateRangeLabel, formatIsoDateShort, uid } from '../src/utils/format.js';

export function buildDaysFromDateRange(startDate, endDate, defaultBase = '', defaultLegId = 'leg-1') {
  if (!startDate) return [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = endDate ? new Date(`${endDate}T00:00:00Z`) : start;
  if (Number.isNaN(start.getTime())) return [];
  const safeEnd = Number.isNaN(end.getTime()) || end < start ? start : end;
  const maxDays = 45;
  const days = [];
  const cur = new Date(start);
  let idx = 1;

  while (cur <= safeEnd && idx <= maxDays) {
    const iso = cur.toISOString().slice(0, 10);
    const { shortDate, dayOfWeek } = formatIsoDateShort(iso);
    const isFirst = idx === 1;
    const isLast = cur.getTime() === safeEnd.getTime() && start.getTime() !== safeEnd.getTime();
    days.push({
      id: `day-${String(idx).padStart(2, '0')}-${uid('d')}`,
      date: iso,
      shortDate,
      dayOfWeek,
      legId: isFirst || isLast ? 'travel' : defaultLegId,
      title: isFirst
        ? 'Arrival / Travel Day'
        : isLast
        ? 'Departure Day'
        : defaultBase
        ? `Explore ${defaultBase}`
        : `Day ${idx}`,
      base: isFirst ? 'Travel Day' : isLast ? 'Departure Day' : defaultBase || 'Main Base',
      accommodation: '',
      transportMode: isFirst || isLast ? 'Flight / Transit' : 'Walk / Transit',
      travelTimes: '',
      activities: [],
      notes: [],
      bonusOptions: [],
      pinnedMealIds: [],
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
    idx += 1;
  }
  return days;
}

export function createStarterPacking(template = 'family') {
  const mk = (prefix, items) =>
    items.map((text, i) => ({ id: `pack-${prefix}-${i + 1}-${uid('p')}`, text, packed: false }));

  if (template === 'blank') {
    return [
      {
        id: 'docs-tech',
        title: 'Documents & Essentials',
        shortTitle: 'Essentials',
        icon: 'passport',
        subtitle: 'Passports, bookings, chargers & wallets',
        groups: [
          {
            id: 'essentials-main',
            title: 'Must-Have Essentials',
            items: mk('ess', ['Passports / IDs', 'Phone chargers & power bank', 'Travel insurance details']),
          },
        ],
      },
      {
        id: 'clothing',
        title: 'Clothing & Toiletries',
        shortTitle: 'Clothing',
        icon: 'users',
        subtitle: 'Outfits, outerwear & toiletries',
        groups: [
          {
            id: 'clothing-main',
            title: 'Clothes & Gear',
            items: mk('cloth', ['Everyday tops & bottoms', 'Comfortable walking shoes', 'Toiletries & medications']),
          },
        ],
      },
    ];
  }

  return [
    {
      id: 'docs-tech',
      title: 'Documents, Money & Tech',
      shortTitle: 'Docs & Tech',
      icon: 'passport',
      subtitle: 'Passports, visas/ETAs, adapters & chargers',
      groups: [
        {
          id: 'docs',
          title: 'Travel Documents & Money',
          items: mk('docs', [
            'Valid passports for all travelers',
            'Visas / entry authorizations (if required)',
            'Flight, hotel & rental car confirmations',
            'Travel medical insurance policy',
            'Contactless credit cards + small local cash',
          ]),
        },
        {
          id: 'tech',
          title: 'Tech & Gear',
          items: mk('tech', [
            'Country plug adapters & multi-port charger',
            'Phones, cables & portable power bank',
            'eSIM or roaming plan activated',
            'Stroller / carrier & rain cover (if traveling with kids)',
          ]),
        },
      ],
    },
    {
      id: 'adults',
      title: 'Adults Packing List',
      shortTitle: 'Adults',
      icon: 'users',
      subtitle: 'Clothing, footwear & toiletries',
      groups: [
        {
          id: 'adults-clothes',
          title: 'Clothing & Outerwear',
          items: mk('ac', [
            'Tops & layers for weather',
            'Pants / shorts / comfortable outfits',
            'Weather-appropriate jacket / rain shell',
            'Underwear, socks & sleepwear',
            'Broken-in walking shoes',
          ]),
        },
        {
          id: 'adults-toiletries',
          title: 'Toiletries & Personal',
          items: mk('at', [
            'Toothbrushes, toothpaste & deodorant',
            'Skincare, sunscreen & lip balm',
            'Glasses / contacts & prescription meds',
          ]),
        },
      ],
    },
    {
      id: 'kids',
      title: 'Kids & Baby Gear',
      shortTitle: 'Kids / Baby',
      icon: 'baby',
      subtitle: 'Clothing, comfort items, snacks & travel gear',
      groups: [
        {
          id: 'kids-clothes',
          title: 'Kids Clothing & Sleep',
          items: mk('kc', [
            'Outfits + extra spare changes',
            'Pajamas & sleep sacks / comfort blankets',
            'Weather layers, hat & comfortable shoes',
          ]),
        },
        {
          id: 'kids-gear',
          title: 'Feeding, Diapering & Entertainment',
          items: mk('kg', [
            'Diapers, wipes & travel changing pad (if needed)',
            'Snacks, leak-proof water bottles & bibs',
            'Offline tablet/headphones, stickers & small quiet toys',
          ]),
        },
      ],
    },
    {
      id: 'health-carryon',
      title: 'First Aid & Carry-On',
      shortTitle: 'Health & Carry-On',
      icon: 'heart',
      subtitle: 'Medications & in-transit essentials',
      groups: [
        {
          id: 'health',
          title: 'Health & First Aid',
          items: mk('hl', [
            'Adult & kids pain/fever relievers',
            'Essential prescriptions / inhalers',
            'Bandages, hand sanitizer & motion sickness tabs',
          ]),
        },
        {
          id: 'carryon',
          title: 'Carry-On Bag',
          items: mk('co', [
            'Passports, wallet & boarding passes',
            'Spare outfits for kids & adults',
            'Chargers, snacks & essential meds',
          ]),
        },
      ],
    },
  ];
}

export function createNewTrip({
  title,
  locations = '',
  travelers = '2 Adults',
  startDate = '',
  endDate = '',
  localCurrency = 'GBP',
  homeCurrency = 'CAD',
  exchangeRate,
  weatherNote = '',
  coverImage = '/covers/mountains-alpine.jpg',
  template = 'family',
}) {
  const localMeta = CURRENCIES[localCurrency] || CURRENCIES.GBP;
  const computedRate =
    exchangeRate !== undefined && exchangeRate !== ''
      ? Number(exchangeRate)
      : localCurrency === homeCurrency
      ? 1
      : localMeta.defaultToCad || 1;

  const firstBase = locations.split(',')[0]?.trim() || title.trim() || 'Main Base';
  const defaultLegId = `leg-${uid('l')}`;
  const days = buildDaysFromDateRange(startDate, endDate, firstBase, defaultLegId);
  const dateRange = formatDateRangeLabel(startDate, endDate);

  const legs = [
    {
      id: defaultLegId,
      dates: days.length ? `${days[0].shortDate}–${days[days.length - 1].shortDate}` : 'Main Stay',
      title: firstBase,
      subtitle: 'Primary Base',
      color: 'forest',
    },
  ];

  const bookings =
    template === 'family'
      ? [
          {
            id: uid('bk'),
            title: 'Flights / Main Transportation',
            category: 'Transport',
            dayId: days[0]?.id || '',
            dueBy: 'Book early',
            status: 'todo',
            confirmationCode: '',
            costLocal: 0,
            notes: 'Confirm seats and baggage allowances.',
            url: '',
          },
          {
            id: uid('bk'),
            title: `Accommodations in ${firstBase}`,
            category: 'Lodging',
            dayId: days[0]?.id || '',
            dueBy: 'Book early',
            status: 'todo',
            confirmationCode: '',
            costLocal: 0,
            notes: 'Check cancellation policy and family amenities.',
            url: '',
          },
          {
            id: uid('bk'),
            title: 'Travel Insurance & Entry Docs',
            category: 'Documents',
            dayId: days[0]?.id || '',
            dueBy: '1 month ahead',
            status: 'todo',
            confirmationCode: '',
            costLocal: 0,
            notes: 'Verify passports, visas/ETAs, and medical coverage.',
            url: '',
          },
        ]
      : [];

  return {
    id: `trip-${uid('t')}`,
    meta: {
      title: title.trim() || 'Untitled Trip',
      startDate,
      endDate,
      dateRange,
      travelers: travelers.trim() || '2 Adults',
      locations: locations.trim() || firstBase,
      localCurrency,
      homeCurrency,
      exchangeRate: computedRate,
      coverImage,
      weatherNote:
        weatherNote.trim() ||
        'Add seasonal weather expectations, laundry plans, and local tips here.',
      legs,
    },
    days:
      days.length > 0
        ? days
        : [
            {
              id: `day-01-${uid('d')}`,
              date: startDate || '',
              shortDate: 'Day 1',
              dayOfWeek: '',
              legId: defaultLegId,
              title: `Arrive in ${firstBase}`,
              base: firstBase,
              accommodation: '',
              transportMode: '',
              travelTimes: '',
              activities: [],
              notes: [],
              bonusOptions: [],
              pinnedMealIds: [],
            },
          ],
    dining: [],
    packingCategories: createStarterPacking(template),
    bookings,
    budgetItems:
      template === 'family'
        ? [
            { id: uid('bud'), category: 'Lodging', label: 'Hotels / Stays', amountLocal: 0, paid: false, notes: '' },
            { id: uid('bud'), category: 'Transport', label: 'Local Transit / Car Rental', amountLocal: 0, paid: false, notes: '' },
            { id: uid('bud'), category: 'Activities', label: 'Tickets & Excursions', amountLocal: 0, paid: false, notes: '' },
            { id: uid('bud'), category: 'Dining', label: 'Meals, Cafes & Treats', amountLocal: 0, paid: false, notes: '' },
          ]
        : [],
  };
}
