"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export interface MarqueeCity {
  name: string;
  country: string;
  img: string;
}

interface DestinationsCurvedMarqueeProps {
  cities: readonly MarqueeCity[];
  getHref: (cityName: string) => string;
}

export default function DestinationsCurvedMarquee({
  cities,
  getHref,
}: DestinationsCurvedMarqueeProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pausedRef = useRef(false);
  const [brokenImgs, setBrokenImgs] = useState<Record<string, boolean>>({});
  const [reducedMotion, setReducedMotion] = useState(false);

  const items = [...cities, ...cities];

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener("change", syncMotion);
    return () => mq.removeEventListener("change", syncMotion);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    if (reducedMotion) {
      track.style.transform = "translate3d(0, 0, 0)";
      for (const card of cardRefs.current) {
        if (card) card.style.transform = "";
      }
      return;
    }

    let rafId: number | null = null;
    let lastTime = performance.now();
    let offsetX = 0;
    let viewW = viewport.clientWidth;
    let loopW = Math.max(1, track.scrollWidth / 2);
    let centers: number[] = [];

    const measure = () => {
      viewW = Math.max(1, viewport.clientWidth);
      loopW = Math.max(1, track.scrollWidth / 2);
      centers = cardRefs.current.map((card) =>
        card ? card.offsetLeft + card.offsetWidth * 0.5 : 0
      );
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(viewport);
    ro.observe(track);

    const applyCurve = () => {
      const halfView = Math.max(1, viewW * 0.5);
      const isSmall = viewW < 640;
      const archDropMax = isSmall ? 24 : 53;
      const maxTilt = isSmall ? 2.9 : 5.0;
      const maxYaw = isSmall ? 6 : 10.8;

      track.style.transform = `translate3d(${-offsetX}px, 0, 0)`;

      for (let i = 0; i < cardRefs.current.length; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;

        const screenCenter = (centers[i] ?? 0) - offsetX;
        const norm = (screenCenter - halfView) / Math.max(1, halfView * 1.15);
        const clamped = Math.max(-1.6, Math.min(1.6, norm));

        const dropY = clamped * clamped * archDropMax;
        const tiltDeg = clamped * maxTilt;
        const yawDeg = -clamped * maxYaw;
        const scale = 1.03 - Math.min(0.11, Math.abs(clamped) * 0.08);

        card.style.transform = `translate3d(0, ${dropY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) rotateY(${yawDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (!pausedRef.current && loopW > 1) {
        const speed = viewW < 640 ? 38 : 54;
        offsetX = (offsetX + speed * dt) % loopW;
      }

      applyCurve();
      rafId = window.requestAnimationFrame(tick);
    };

    applyCurve();
    rafId = window.requestAnimationFrame(tick);

    return () => {
      ro.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, cities.length]);

  return (
    <div
      ref={viewportRef}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocusCapture={() => {
        pausedRef.current = true;
      }}
      onBlurCapture={() => {
        pausedRef.current = false;
      }}
      onTouchStart={() => {
        pausedRef.current = true;
      }}
      onTouchEnd={() => {
        pausedRef.current = false;
      }}
      className={`relative w-full py-12 sm:py-20 ${
        reducedMotion ? "overflow-x-auto" : "overflow-hidden"
      }`}
      style={{ perspective: "1200px" }}
    >
      {/* Side edge vignettes for graceful curved emergence/exit */}
      {!reducedMotion && (
        <>
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-28 z-20"
            aria-hidden="true"
            style={{ background: "linear-gradient(90deg, #0b0b0c 0%, transparent 100%)" }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-28 z-20"
            aria-hidden="true"
            style={{ background: "linear-gradient(270deg, #0b0b0c 0%, transparent 100%)" }}
          />
        </>
      )}

      <div
        ref={trackRef}
        className="flex items-center gap-5 sm:gap-7 w-max px-4 will-change-transform"
      >
        {items.map((city, idx) => {
          const isDuplicate = idx >= cities.length;
          return (
            <div
              key={`${city.name}-${idx}`}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              aria-hidden={isDuplicate}
              className="shrink-0 will-change-transform"
            >
              <Link
                href={getHref(city.name)}
                tabIndex={isDuplicate ? -1 : 0}
                className="block relative w-[260px] h-[340px] sm:w-[310px] sm:h-[400px] md:w-[340px] md:h-[430px] lg:w-[370px] lg:h-[460px] rounded-3xl overflow-hidden group border border-[#ebe1d7]/15 hover:border-[#FF8C42]/60 transition-colors shadow-[0_24px_55px_rgba(0,0,0,0.65)]"
              >
                <img
                  src={
                    brokenImgs[city.name]
                      ? `/api/images?query=${encodeURIComponent(city.name)}`
                      : city.img
                  }
                  alt={isDuplicate ? "" : `${city.name}, ${city.country}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  loading="eager"
                  onError={() => {
                    if (!brokenImgs[city.name]) {
                      setBrokenImgs((prev) => ({ ...prev, [city.name]: true }));
                    }
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0c] via-[#0b0b0c]/25 to-transparent" />
                <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <span
                    className="text-xs font-mono px-3 py-1.5 rounded-full font-semibold"
                    style={{ background: "#FF8C42", color: "#0b0b0c" }}
                  >
                    Plan →
                  </span>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
                  <p className="text-white font-display font-bold text-xl sm:text-2xl leading-tight">
                    {city.name}
                  </p>
                  <p className="text-xs sm:text-sm font-mono mt-1 text-[#ebe1d7]/75">
                    {city.country}
                  </p>
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
