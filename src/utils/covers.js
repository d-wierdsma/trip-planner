export const COVER_PRESETS = [
  {
    id: 'england-hero',
    label: 'London & Thames',
    url: '/covers/england-hero.jpg',
    gradient: 'from-[#1E4D3B] via-[#1B4535] to-[#143629]',
  },
  {
    id: 'st-albans',
    label: 'St Albans & Park',
    url: '/covers/st-albans.jpg',
    gradient: 'from-[#1E4D3B] via-[#265A45] to-[#1A3D2E]',
  },
  {
    id: 'countryside-wedding',
    label: 'Countryside Manor',
    url: '/covers/countryside-wedding.jpg',
    gradient: 'from-[#7C3A22] via-[#99482C] to-[#5E2A18]',
  },
  {
    id: 'london-southbank',
    label: 'London South Bank',
    url: '/covers/london-southbank.jpg',
    gradient: 'from-[#1E3A52] via-[#2C4A63] to-[#182E42]',
  },
  {
    id: 'day-flight',
    label: 'Twilight Flight',
    url: '/covers/day-flight.jpg',
    gradient: 'from-[#1E3A52] via-[#364F6B] to-[#18293A]',
  },
  {
    id: 'day-wb-studio',
    label: 'Steam Express',
    url: '/covers/day-wb-studio.jpg',
    gradient: 'from-[#5B2333] via-[#7A3042] to-[#3D1622]',
  },
  {
    id: 'day-zoo',
    label: 'Wildlife Hills',
    url: '/covers/day-zoo.jpg',
    gradient: 'from-[#1E4D3B] via-[#356347] to-[#143629]',
  },
  {
    id: 'day-bletchley',
    label: 'Victorian Mansion',
    url: '/covers/day-bletchley.jpg',
    gradient: 'from-[#6B3B28] via-[#844B34] to-[#4A281B]',
  },
  {
    id: 'day-museum',
    label: 'Grand Museum Hall',
    url: '/covers/day-museum.jpg',
    gradient: 'from-[#5C4532] via-[#7A5D45] to-[#3D2E21]',
  },
  {
    id: 'day-borough-tower',
    label: 'Tower Bridge',
    url: '/covers/day-borough-tower.jpg',
    gradient: 'from-[#1E3A52] via-[#2C4A63] to-[#182E42]',
  },
  {
    id: 'japan-kyoto',
    label: 'Kyoto & Asia',
    url: '/covers/japan-kyoto.jpg',
    gradient: 'from-[#5B2333] via-[#7A3042] to-[#3D1622]',
  },
  {
    id: 'mountains-alpine',
    label: 'Mountains & Lakes',
    url: '/covers/mountains-alpine.jpg',
    gradient: 'from-[#1D4E56] via-[#28636D] to-[#153A40]',
  },
];

export const ENGLAND_DAY_VISUALS = {
  'day-01': {
    coords: [51.47, -0.4543],
    mapLabel: 'London Heathrow Airport (LHR T2)',
    coverImage: '/covers/day-flight.jpg',
  },
  'day-02': {
    coords: [51.7495, -0.351],
    mapLabel: '4 Old Oak & Verulamium Park, St Albans',
    coverImage: '/covers/st-albans.jpg',
  },
  'day-03': {
    coords: [51.6906, -0.418],
    mapLabel: 'Warner Bros. Studio Tour London, Leavesden',
    coverImage: '/covers/day-wb-studio.jpg',
  },
  'day-04': {
    coords: [51.8492, -0.5409],
    mapLabel: 'Whipsnade Zoo, Dunstable',
    coverImage: '/covers/day-zoo.jpg',
  },
  'day-05': {
    coords: [51.7505, -0.3422],
    mapLabel: 'St Albans Cathedral & Market',
    coverImage: '/covers/st-albans.jpg',
  },
  'day-06': {
    coords: [51.9977, -0.7407],
    mapLabel: 'Bletchley Park → Flore & The Boat House',
    coverImage: '/covers/day-bletchley.jpg',
  },
  'day-07': {
    coords: [52.2389, -1.1112],
    mapLabel: 'Dodford Manor Barns, Northamptonshire',
    coverImage: '/covers/countryside-wedding.jpg',
  },
  'day-08': {
    coords: [51.5019, -0.118],
    mapLabel: 'Premier Inn Waterloo & South Bank',
    coverImage: '/covers/london-southbank.jpg',
  },
  'day-09': {
    coords: [51.5094, -0.1886],
    mapLabel: 'Diana Memorial Playground & Selfridges',
    coverImage: '/covers/england-hero.jpg',
  },
  'day-10': {
    coords: [51.4967, -0.1764],
    mapLabel: 'Natural History Museum, South Kensington',
    coverImage: '/covers/day-museum.jpg',
  },
  'day-11': {
    coords: [51.4988, -0.1436],
    mapLabel: 'Westminster Bridge, St James’s Park & Royal Mews',
    coverImage: '/covers/england-hero.jpg',
  },
  'day-12': {
    coords: [51.5033, -0.1195],
    mapLabel: 'The London Eye & Covent Garden',
    coverImage: '/covers/london-southbank.jpg',
  },
  'day-13': {
    coords: [51.5055, -0.0754],
    mapLabel: 'Borough Market & Tower Bridge',
    coverImage: '/covers/day-borough-tower.jpg',
  },
  'day-14': {
    coords: [51.5058, -0.1145],
    mapLabel: 'South Bank & Central London',
    coverImage: '/covers/london-southbank.jpg',
  },
  'day-15': {
    coords: [51.47, -0.4543],
    mapLabel: 'London Heathrow Terminal 2 (AC 859)',
    coverImage: '/covers/day-flight.jpg',
  },
};

const ENGLAND_LEG_COVERS = {
  'st-albans': '/covers/st-albans.jpg',
  wedding: '/covers/countryside-wedding.jpg',
  london: '/covers/london-southbank.jpg',
};

/**
 * Non-destructively fills in missing visual defaults (cover photos & England map coordinates)
 * so existing saved trips on a server PVC upgrade seamlessly without losing edits.
 */
export function enrichTripVisuals(trip) {
  if (!trip) return trip;
  const isEngland =
    trip.id === 'england-2027' ||
    /england|london|st albans/i.test(`${trip.meta?.title || ''} ${trip.meta?.locations || ''}`);

  const nextLegs = (trip.meta?.legs || []).map((leg) => ({
    ...leg,
    coverImage: leg.coverImage || (isEngland ? ENGLAND_LEG_COVERS[leg.id] : undefined),
  }));
  const legCoverById = new Map(nextLegs.map((l) => [l.id, l.coverImage]));

  const tripCover =
    trip.meta?.coverImage || (isEngland ? '/covers/england-hero.jpg' : '/covers/mountains-alpine.jpg');

  const nextMeta = {
    ...trip.meta,
    coverImage: tripCover,
    legs: nextLegs,
  };

  const nextDays = (trip.days || []).map((day) => {
    const eng = isEngland ? ENGLAND_DAY_VISUALS[day.id] : null;
    const fallbackCover =
      day.coverImage || eng?.coverImage || legCoverById.get(day.legId) || tripCover;
    const hasCoords = Array.isArray(day.coords) && day.coords.length === 2;
    return {
      ...day,
      coverImage: fallbackCover,
      coords: hasCoords ? day.coords : eng?.coords,
      mapLabel: day.mapLabel || eng?.mapLabel,
    };
  });

  return {
    ...trip,
    meta: nextMeta,
    days: nextDays,
  };
}

export function getTripCountdown(startDate, endDate) {
  if (!startDate) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [sy, sm, sd] = startDate.split('-').map(Number);
  if (!sy || !sm || !sd) return null;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const diffDays = Math.round((startUtc - todayUtc) / 86400000);

  if (diffDays > 1) {
    return { label: `${diffDays} days to go`, phase: 'upcoming' };
  }
  if (diffDays === 1) {
    return { label: 'Departs tomorrow!', phase: 'soon' };
  }
  if (diffDays === 0) {
    return { label: 'Departure day!', phase: 'active' };
  }

  if (endDate) {
    const [ey, em, ed] = endDate.split('-').map(Number);
    if (ey && em && ed) {
      const endUtc = Date.UTC(ey, em - 1, ed);
      const totalDays = Math.max(1, Math.round((endUtc - startUtc) / 86400000) + 1);
      if (todayUtc <= endUtc) {
        const currentDay = Math.round((todayUtc - startUtc) / 86400000) + 1;
        return { label: `Day ${currentDay} of ${totalDays}`, phase: 'active' };
      }
      return { label: 'Trip completed', phase: 'past' };
    }
  }
  return null;
}

export function inferActivityCategory(title = '', details = '') {
  const text = `${title} ${details}`.toLowerCase();
  if (/(flight|heathrow|pearson|yyz|lhr|airport|fly home|depart)/.test(text)) {
    return { key: 'flight', label: 'Flight', bg: 'bg-sky-50', text: 'text-sky-800', border: 'border-sky-200' };
  }
  if (/(wedding|rehearsal|ceremony|hair & makeup|girls dinner)/.test(text)) {
    return { key: 'celebration', label: 'Special Event', bg: 'bg-rose-50', text: 'text-rose-800', border: 'border-rose-200' };
  }
  if (/(zoo|park|playground|garden|pelican|duck|farm)/.test(text)) {
    return { key: 'nature', label: 'Park & Family', bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200' };
  }
  if (/(studio|london eye|jellycat|bridge|tower|big ben|parliament)/.test(text)) {
    return { key: 'landmark', label: 'Highlight', bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200' };
  }
  if (/(museum|cathedral|bletchley|royal mews|palace)/.test(text)) {
    return { key: 'culture', label: 'Culture', bg: 'bg-violet-50', text: 'text-violet-800', border: 'border-violet-200' };
  }
  if (/(dinner|lunch|breakfast|market|pub|cafe|snacks|food)/.test(text)) {
    return { key: 'food', label: 'Food & Market', bg: 'bg-orange-50', text: 'text-orange-800', border: 'border-orange-200' };
  }
  if (/(check in|check into|check out|airbnb|premier inn|hotel)/.test(text)) {
    return { key: 'stay', label: 'Stay', bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-200' };
  }
  if (/(drive|rental car|transfer|taxi|tube|train)/.test(text)) {
    return { key: 'transit', label: 'Transit', bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' };
  }
  return { key: 'explore', label: 'Explore', bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-200' };
}
