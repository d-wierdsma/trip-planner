import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ChevronDown, ChevronUp, Map as MapIcon, Navigation } from 'lucide-react';

const LEG_HEX = {
  slate: '#64748B',
  forest: '#1E4D3B',
  terracotta: '#B85233',
  navy: '#2C4A63',
  plum: '#7E22CE',
  ochre: '#D97706',
};

function resolveLegColor(legId, legs = []) {
  if (legId === 'travel') return LEG_HEX.slate;
  const found = legs.find((l) => l.id === legId);
  return LEG_HEX[found?.color] || LEG_HEX.forest;
}

export function RouteMap({ days = [], legs = [], selectedLeg = 'all', activeDayId = null, onSelectDay }) {
  const [collapsed, setCollapsed] = useState(false);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  const mappedDays = useMemo(() => {
    return days
      .map((day, idx) => ({ day, dayNum: idx + 1 }))
      .filter(({ day }) => {
        if (!Array.isArray(day.coords) || day.coords.length !== 2) return false;
        if (selectedLeg !== 'all' && day.legId !== selectedLeg) return false;
        return Number.isFinite(Number(day.coords[0])) && Number.isFinite(Number(day.coords[1]));
      });
  }, [days, selectedLeg]);

  // Keep unique visual positions slightly jittered if two days share identical coords so every marker is clickable
  const plottedStops = useMemo(() => {
    const seen = new Map();
    return mappedDays.map(({ day, dayNum }) => {
      const baseLat = Number(day.coords[0]);
      const baseLng = Number(day.coords[1]);
      const key = `${baseLat.toFixed(4)},${baseLng.toFixed(4)}`;
      const count = seen.get(key) || 0;
      seen.set(key, count + 1);
      const angle = count * 1.45;
      const offset = count === 0 ? 0 : 0.0022 * Math.ceil(count / 2);
      const lat = baseLat + Math.cos(angle) * offset;
      const lng = baseLng + Math.sin(angle) * offset;
      return {
        day,
        dayNum,
        lat,
        lng,
        color: resolveLegColor(day.legId, legs),
      };
    });
  }, [mappedDays, legs]);

  useEffect(() => {
    if (collapsed || !mapContainerRef.current || plottedStops.length === 0) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        scrollWheelZoom: false,
        attributionControl: true,
        zoomControl: true,
      });

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      layerGroupRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    group.clearLayers();

    // Draw dashed connecting route line across plotted stops
    if (plottedStops.length > 1) {
      const latlngs = plottedStops.map((s) => [s.lat, s.lng]);
      L.polyline(latlngs, {
        color: '#1E4D3B',
        weight: 2.5,
        opacity: 0.55,
        dashArray: '6 8',
      }).addTo(group);
    }

    // Add numbered markers
    for (const stop of plottedStops) {
      const isCurrent = activeDayId && stop.day.id === activeDayId;
      const size = isCurrent ? 34 : 28;
      const icon = L.divIcon({
        className: 'wayfarer-map-pin',
        html: `<div style="
          width: ${size}px;
          height: ${size}px;
          border-radius: 9999px;
          background: ${stop.color};
          color: #FFFFFF;
          border: ${isCurrent ? '3px solid #FBBF24' : '2.5px solid #FFFFFF'};
          box-shadow: ${isCurrent ? '0 0 0 5px rgba(251,191,36,0.35), 0 4px 14px rgba(20,30,25,0.4)' : '0 3px 10px rgba(20,30,25,0.28)'};
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: ${isCurrent ? '12px' : '11px'};
          font-weight: 700;
          cursor: pointer;
        ">${stop.dayNum}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -(size / 2 + 2)],
      });

      const marker = L.marker([stop.lat, stop.lng], {
        icon,
        zIndexOffset: isCurrent ? 1000 : 0,
      }).addTo(group);
      const popupEl = document.createElement('div');
      popupEl.style.fontFamily = "'Plus Jakarta Sans', sans-serif";
      popupEl.style.minWidth = '185px';
      popupEl.innerHTML = `
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${stop.color};">
          Day ${stop.dayNum} · ${stop.day.shortDate} (${stop.day.dayOfWeek || ''})
        </div>
        <div style="font-family:'Fraunces',Georgia,serif;font-size:14px;font-weight:600;color:#1C2420;margin-top:2px;line-height:1.3;">
          ${stop.day.title || stop.day.base}
        </div>
        <div style="font-size:11px;color:#5C6660;margin-top:3px;">
          ${stop.day.mapLabel || stop.day.base || ''}
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Jump to Day →';
      btn.style.cssText =
        'margin-top:8px;padding:4px 10px;border-radius:8px;border:none;background:#1E4D3B;color:#fff;font-size:11px;font-weight:600;cursor:pointer;';
      btn.onclick = () => {
        onSelectDay?.(stop.day.id);
        map.closePopup();
      };
      popupEl.appendChild(btn);
      marker.bindPopup(popupEl);
    }

    const bounds = L.latLngBounds(plottedStops.map((s) => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [38, 38], maxZoom: 13 });

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => clearTimeout(resizeTimer);
  }, [plottedStops, collapsed, activeDayId, onSelectDay]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  if (mappedDays.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[#E5DFD3] bg-white shadow-[0_2px_12px_rgba(28,36,32,0.04)] overflow-hidden no-print">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0ECE3] bg-[#FCFBF8] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF2EF] text-[#1E4D3B]">
            <MapIcon className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#1C2420] leading-tight">
              Interactive Journey Map
            </h3>
            <p className="text-[11px] text-[#5C6660]">
              {plottedStops.length} mapped {plottedStops.length === 1 ? 'stop' : 'stops'} — click any numbered pin to jump to that day
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-3 text-[11px] font-medium text-[#5C6660]">
            {legs.map((leg) => (
              <span key={leg.id} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: LEG_HEX[leg.color] || LEG_HEX.forest }}
                />
                {leg.title}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6C8] bg-white px-2.5 py-1 text-xs font-semibold text-[#5C6660] hover:text-[#1C2420] cursor-pointer"
          >
            <Navigation className="h-3 w-3" />
            {collapsed ? 'Show Map' : 'Hide Map'}
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div
          ref={mapContainerRef}
          className="h-[220px] sm:h-[310px] w-full z-0"
          aria-label="Trip route map"
        />
      )}
    </div>
  );
}
