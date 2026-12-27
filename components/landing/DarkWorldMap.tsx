"use client";

import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";

export interface WorldMapHub {
  name: string;
  country: string;
  tagline: string;
  x: number;
  y: number;
  r: number;
}

export const WORLD_MAP_HUBS: readonly WorldMapHub[] = [
  { name: "San Francisco", country: "USA", tagline: "Golden Gate, bay views & coastal trails", x: 230.3, y: 353.4, r: 2.8 },
  { name: "Mexico City", country: "Mexico", tagline: "Historic plazas, art museums & street tacos", x: 323.5, y: 424.3, r: 2.3 },
  { name: "Chicago", country: "USA", tagline: "Lakefront architecture & deep-dish classics", x: 369.5, y: 335.3, r: 2.5 },
  { name: "New York", country: "USA", tagline: "Skyline overlooks, Broadway & neighborhoods", x: 424.0, y: 340.6, r: 3.1 },
  { name: "Miami", country: "USA", tagline: "Art Deco beaches & Little Havana culture", x: 399.2, y: 401.1, r: 2.4 },
  { name: "Lima", country: "Peru", tagline: "Pacific cliffs & world-class gastronomy", x: 411.8, y: 532.0, r: 2.3 },
  { name: "Rio de Janeiro", country: "Brazil", tagline: "Copacabana sands & Sugarloaf peaks", x: 547.3, y: 570.5, r: 2.8 },
  { name: "Buenos Aires", country: "Argentina", tagline: "Tango halls, leafy boulevards & cafés", x: 486.5, y: 615.5, r: 2.3 },
  { name: "Reykjavik", country: "Iceland", tagline: "Geothermal lagoons & northern lights", x: 632.2, y: 206.7, r: 2.4 },
  { name: "London", country: "UK", tagline: "Royal parks, West End & Thames walks", x: 719.5, y: 287.8, r: 3.0 },
  { name: "Paris", country: "France", tagline: "Seine promenades, galleries & bistros", x: 729.4, y: 301.7, r: 2.6 },
  { name: "Madrid", country: "Spain", tagline: "Prado masterpieces & lively tapas squares", x: 705.2, y: 341.8, r: 2.3 },
  { name: "Barcelona", country: "Spain", tagline: "Gaudi landmarks & Mediterranean shoreline", x: 728.7, y: 337.6, r: 2.3 },
  { name: "Rome", country: "Italy", tagline: "Ancient ruins, piazzas & trattorias", x: 770.0, y: 335.2, r: 2.5 },
  { name: "Cairo", country: "Egypt", tagline: "Giza pyramids, Nile boats & historic souks", x: 845.0, y: 384.8, r: 2.5 },
  { name: "Nairobi", country: "Kenya", tagline: "Safari gateways & vibrant highlands", x: 867.3, y: 495.4, r: 2.4 },
  { name: "Cape Town", country: "South Africa", tagline: "Table Mountain & Atlantic coastal drives", x: 793.7, y: 612.8, r: 2.4 },
  { name: "Dubai", country: "UAE", tagline: "Desert dunes, marinas & skyline towers", x: 941.1, y: 403.2, r: 2.9 },
  { name: "Delhi", country: "India", tagline: "Mughal heritage, markets & spice lanes", x: 1028.8, y: 390.3, r: 2.6 },
  { name: "Mumbai", country: "India", tagline: "Marine Drive sunsets & coastal heritage", x: 1011.5, y: 425.5, r: 2.5 },
  { name: "Bangkok", country: "Thailand", tagline: "Riverside temples & night market flavors", x: 1122.0, y: 444.2, r: 2.4 },
  { name: "Singapore", country: "Singapore", tagline: "Supertree gardens & hawker centers", x: 1135.3, y: 486.5, r: 2.8 },
  { name: "Bali", country: "Indonesia", tagline: "Ubud rice terraces & cliffside temples", x: 1180.8, y: 519.5, r: 2.5 },
  { name: "Seoul", country: "South Korea", tagline: "Bukchon hanoks & neon night markets", x: 1227.9, y: 354.2, r: 2.4 },
  { name: "Tokyo", country: "Japan", tagline: "Shibuya crossings, shrines & ramen alleys", x: 1278.8, y: 362.1, r: 3.0 },
  { name: "Sydney", country: "Australia", tagline: "Harbour sails, beaches & coastal walks", x: 1324.8, y: 612.6, r: 2.7 },
];

const ARCS: ReadonlyArray<{ from: string; to: string; d: string; highlight?: boolean }> = [
  { from: "San Francisco", to: "New York", d: "M 230.3 353.4 Q 327 305 424.0 340.6" },
  { from: "Chicago", to: "New York", d: "M 369.5 335.3 Q 399 318 424.0 340.6" },
  { from: "Mexico City", to: "New York", d: "M 323.5 424.3 Q 374 390 424.0 340.6" },
  { from: "New York", to: "Rio de Janeiro", d: "M 424.0 340.6 Q 496 445 547.3 570.5" },
  { from: "New York", to: "London", d: "M 424.0 340.6 Q 572 238 719.5 287.8", highlight: true },
  { from: "London", to: "Dubai", d: "M 719.5 287.8 Q 832 308 941.1 403.2" },
  { from: "Paris", to: "Tokyo", d: "M 729.4 301.7 Q 1004 225 1278.8 362.1", highlight: true },
  { from: "Dubai", to: "Bangkok", d: "M 941.1 403.2 Q 1022 390 1122.0 444.2" },
  { from: "Bangkok", to: "Tokyo", d: "M 1122.0 444.2 Q 1205 384 1278.8 362.1" },
  { from: "Singapore", to: "Sydney", d: "M 1135.3 486.5 Q 1255 525 1324.8 612.6" },
];

export interface ActiveMapPlace {
  hub: WorldMapHub;
  screenX: number;
  screenY: number;
  containerW: number;
  containerH: number;
}

export function findNearestMapHub(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  maxSvgDist = 95
): ActiveMapPlace | null {
  if (rect.width <= 0 || rect.height <= 0) return null;

  const scale = Math.max(rect.width / 1440, rect.height / 720);
  const offsetX = (rect.width - 1440 * scale) * 0.5;
  const offsetY = (rect.height - 720 * scale) * 0.5;

  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  const svgX = (localX - offsetX) / scale;
  const svgY = (localY - offsetY) / scale;

  let best: ActiveMapPlace | null = null;
  let bestDistSq = maxSvgDist * maxSvgDist;

  for (const hub of WORLD_MAP_HUBS) {
    const sx = offsetX + hub.x * scale;
    const sy = offsetY + hub.y * scale;
    if (sx < 12 || sx > rect.width - 12 || sy < 12 || sy > rect.height - 12) continue;

    const dx = hub.x - svgX;
    const dy = hub.y - svgY;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = {
        hub,
        screenX: sx,
        screenY: sy,
        containerW: rect.width,
        containerH: rect.height,
      };
    }
  }

  return best;
}

interface DarkWorldMapProps {
  activePlace: ActiveMapPlace | null;
  getPlanHref: (cityName: string) => string;
  onDismiss?: () => void;
}

export default function DarkWorldMap({
  activePlace,
  getPlanHref,
  onDismiss,
}: DarkWorldMapProps) {
  const activeName = activePlace?.hub.name ?? null;

  // Keep tooltip card completely inside section boundaries
  const cardWidth = 224;
  const cardHeight = 76;
  const cardLeft = activePlace
    ? Math.min(
        Math.max(12, activePlace.screenX - cardWidth / 2),
        Math.max(12, activePlace.containerW - cardWidth - 12)
      )
    : 0;
  const showAbove = activePlace ? activePlace.screenY > cardHeight + 28 : true;
  const cardTop = activePlace
    ? showAbove
      ? activePlace.screenY - cardHeight - 16
      : Math.min(activePlace.screenY + 18, Math.max(12, activePlace.containerH - cardHeight - 12))
    : 0;

  return (
    <div className="pointer-events-none select-none absolute inset-0 overflow-hidden">
      {/* Unified SVG ensures landmasses, country borders, hubs, and flight arcs share identical slice scaling */}
      <svg
        viewBox="0 0 1440 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full opacity-95"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="nvHubGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF8C42" stopOpacity="0.95" />
            <stop offset="45%" stopColor="#FF8C42" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FF8C42" stopOpacity="0" />
          </radialGradient>
        </defs>

        <image href="/world-map.svg" width="1440" height="720" />

        {ARCS.map((arc, idx) => {
          const connected = activeName !== null && (arc.from === activeName || arc.to === activeName);
          return (
            <path
              key={idx}
              d={arc.d}
              stroke="#FF8C42"
              strokeOpacity={connected ? "0.62" : arc.highlight ? "0.24" : "0.18"}
              strokeWidth={connected ? "1.65" : "1.25"}
              strokeLinecap="round"
              style={{ transition: "stroke-opacity 180ms ease, stroke-width 180ms ease" }}
            />
          );
        })}

        {WORLD_MAP_HUBS.map((hub) => {
          const isActive = hub.name === activeName;
          return (
            <g key={hub.name}>
              <circle
                cx={hub.x}
                cy={hub.y}
                r={isActive ? hub.r * 7.2 : hub.r * 5.2}
                fill="url(#nvHubGlow)"
                style={{ transition: "r 180ms ease" }}
              />
              {isActive && (
                <circle
                  cx={hub.x}
                  cy={hub.y}
                  r={hub.r * 3.1}
                  stroke="#ebe1d7"
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                  fill="none"
                />
              )}
              <circle
                cx={hub.x}
                cy={hub.y}
                r={isActive ? hub.r * 1.45 : hub.r}
                fill="#FF8C42"
                fillOpacity={isActive ? "1" : "0.92"}
              />
            </g>
          );
        })}
      </svg>

      {/* Soft edge & center readability vignette blending into #0b0b0c */}
      <div
        className="absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(ellipse 82% 74% at 50% 42%, rgba(11,11,12,0.18) 0%, rgba(11,11,12,0.58) 68%, #0b0b0c 100%)",
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-24"
        aria-hidden="true"
        style={{ background: "linear-gradient(180deg, #0b0b0c 0%, transparent 100%)" }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        aria-hidden="true"
        style={{ background: "linear-gradient(0deg, #0b0b0c 0%, transparent 100%)" }}
      />

      {/* Interactive place card shown when cursor explores background map */}
      {activePlace && (
        <div
          data-map-tooltip="true"
          className="pointer-events-auto absolute z-30"
          style={{
            left: `${cardLeft}px`,
            top: `${cardTop}px`,
            width: `${cardWidth}px`,
          }}
        >
          <Link
            href={getPlanHref(activePlace.hub.name)}
            onClick={() => onDismiss?.()}
            className="block rounded-xl bg-[#131316]/95 border border-[#FF8C42]/40 px-3.5 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.75)] backdrop-blur-md hover:border-[#FF8C42] transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#FF8C42] shrink-0" />
                <span className="text-xs font-display font-bold text-white truncate">
                  {activePlace.hub.name}
                </span>
                <span className="text-[11px] text-[#ebe1d7]/55 shrink-0">
                  {activePlace.hub.country}
                </span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#FF8C42] shrink-0" />
            </div>
            <p className="text-[11px] text-[#ebe1d7]/75 mt-1 truncate">
              {activePlace.hub.tagline}
            </p>
          </Link>
        </div>
      )}
    </div>
  );
}
