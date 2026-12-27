"use client";

import { motion, type Variants } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef, type ElementType, type MouseEvent } from "react";
import { useAuthStore } from "@/store/authStore";
import { useAuthStatus } from "@/components/auth/AuthProvider";
import { ArrowRight, Compass, Globe, Map, Star, Zap } from "lucide-react";
import NocheVivaHero from "@/components/landing/NocheVivaHero";
import DarkWorldMap, {
  findNearestMapHub,
  type ActiveMapPlace,
} from "@/components/landing/DarkWorldMap";

const STATS = [
  { value: "10K+", label: "Trips Planned", icon: Map },
  { value: "190+", label: "Countries", icon: Globe },
  { value: "4.7★", label: "User Rating", icon: Star },
  { value: "<20s", label: "Plan Time", icon: Zap },
];

const CITY_CARDS = [
  { name: "Paris", country: "France", img: "/destinations/paris.jpg" },
  { name: "Tokyo", country: "Japan", img: "/destinations/tokyo.jpg" },
  { name: "New York", country: "USA", img: "/destinations/newyork.jpg" },
  { name: "Rome", country: "Italy", img: "/destinations/rome.jpg" },
  { name: "Bali", country: "Indonesia", img: "/destinations/bali.jpg" },
  { name: "Dubai", country: "UAE", img: "/destinations/dubai.jpg" },
  { name: "London", country: "UK", img: "/destinations/london.jpg" },
  { name: "Sydney", country: "Australia", img: "/destinations/sydney.jpg" },
  { name: "Kyoto", country: "Japan", img: "/destinations/kyoto.jpg" },
  { name: "Barcelona", country: "Spain", img: "/destinations/barcelona.jpg" },
];

const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.06 } } };
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } },
};

function StatCard({ value, label, icon: Icon, delay }: { value: string; label: string; icon: ElementType; delay: number }) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (value.includes("+")) {
      const num = parseInt(value.replace(/[^0-9]/g, ""), 10);
      if (isNaN(num)) return;
      let start = 0;
      const increment = num / (1200 / 16);
      const timer = setInterval(() => {
        start += increment;
        if (start >= num) {
          setDisplayValue(value);
          clearInterval(timer);
        } else {
          setDisplayValue(Math.floor(start).toLocaleString() + "+");
        }
      }, 16);
      return () => clearInterval(timer);
    }
    setDisplayValue(value);
  }, [value]);

  const hasStar = displayValue.endsWith("★");
  const numericText = hasStar ? displayValue.slice(0, -1) : displayValue;

  return (
    <motion.div
      variants={fadeUp}
      transition={{ delay }}
      className="rounded-2xl bg-[#131316]/85 border border-[#ebe1d7]/10 px-4 py-5 sm:py-6 flex flex-col items-center justify-center text-center backdrop-blur-sm transition-colors hover:border-[#FF8C42]/30"
    >
      <Icon className="w-5 h-5 mb-2.5 text-[#FF8C42]/80" strokeWidth={1.6} />
      <div className="inline-flex items-center justify-center gap-1 text-2xl sm:text-[1.75rem] font-display font-bold text-[#FF8C42] leading-none tracking-tight">
        <span>{numericText}</span>
        {hasStar && <Star className="w-5 h-5 sm:w-6 sm:h-6 fill-[#FF8C42] text-[#FF8C42]" />}
      </div>
      <p className="text-xs text-[#ebe1d7]/60 mt-1.5 font-medium">{label}</p>
    </motion.div>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { isSignedIn } = useAuthStatus();
  const authenticated = Boolean(user || isSignedIn);
  const planHref = authenticated ? "/plan" : "/auth/login?redirect_url=%2Fplan";

  const [brokenCityImgs, setBrokenCityImgs] = useState<Record<string, boolean>>({});
  const [activeMapPlace, setActiveMapPlace] = useState<ActiveMapPlace | null>(null);
  const mapSectionRef = useRef<HTMLElement>(null);

  const getCityPlanHref = (cityName: string) => {
    const target = `/plan?destination=${encodeURIComponent(cityName)}`;
    return authenticated ? target : `/auth/login?redirect_url=${encodeURIComponent(target)}`;
  };

  const handleMapExploreMove = (e: MouseEvent<HTMLElement>) => {
    const section = mapSectionRef.current;
    if (!section) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest("[data-map-tooltip]")) return;
    if (targetEl?.closest("a, button, [data-no-map-hover]")) {
      setActiveMapPlace(null);
      return;
    }
    const found = findNearestMapHub(e.clientX, e.clientY, section.getBoundingClientRect());
    setActiveMapPlace((prev) => (prev?.hub.name === found?.hub.name ? prev : found));
  };

  const handleMapExploreClick = (e: MouseEvent<HTMLElement>) => {
    const section = mapSectionRef.current;
    if (!section) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest("a, button, [data-map-tooltip], [data-no-map-hover]")) return;
    const found = findNearestMapHub(e.clientX, e.clientY, section.getBoundingClientRect(), 82);
    if (!found) {
      setActiveMapPlace(null);
      return;
    }
    // On coarse/touch pointers first tap reveals the place tooltip cleanly; fine desktop pointer can navigate directly
    if (window.matchMedia("(pointer: coarse)").matches && activeMapPlace?.hub.name !== found.hub.name) {
      setActiveMapPlace(found);
      return;
    }
    router.push(getCityPlanHref(found.hub.name));
  };

  return (
    <div className="relative min-h-screen bg-[#0b0b0c] text-[#ebe1d7] font-body">
      {/* ══════════ NOCHE VIVA CINEMATIC STICKY HERO (260svh track) ══════════ */}
      <NocheVivaHero />

      {/* ══════════ EDITORIAL ITINERARY SECTION ══════════ */}
      <section
        id="features"
        ref={mapSectionRef}
        onMouseMove={handleMapExploreMove}
        onMouseLeave={() => setActiveMapPlace(null)}
        onClick={handleMapExploreClick}
        className={`relative overflow-hidden bg-[#0b0b0c] pt-20 pb-14 sm:pt-28 sm:pb-16 px-4 md:px-6 ${
          activeMapPlace ? "cursor-pointer" : ""
        }`}
        style={{ borderTop: "1px solid rgba(235, 225, 215, 0.08)" }}
      >
        <DarkWorldMap
          activePlace={activeMapPlace}
          getPlanHref={getCityPlanHref}
          onDismiss={() => setActiveMapPlace(null)}
        />

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.15 }}
          className="pointer-events-none relative z-10 max-w-4xl mx-auto flex flex-col items-center text-center"
        >
          <motion.h1
            variants={fadeUp}
            className="text-4xl sm:text-6xl lg:text-[4.25rem] font-display font-bold leading-[1.08] tracking-tight"
          >
            <span className="text-white">Craft your </span>
            <span className="text-[#FF8C42]">perfect itinerary.</span>
            <br className="hidden sm:inline" />{" "}
            <span className="text-white">In </span>
            <span className="text-[#FF8C42]">seconds.</span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="mt-5 sm:mt-6 text-sm sm:text-lg text-[#ebe1d7]/65 max-w-xl mx-auto leading-relaxed"
          >
            Plannora crafts hyper-personalized multi-day travel itineraries tailored to your pace, budget, and style.
          </motion.p>

          <motion.div
            variants={fadeUp}
            data-no-map-hover="true"
            className="pointer-events-auto flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4 mt-8 sm:mt-9 w-full sm:w-auto"
          >
            <Link
              href={planHref}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full font-semibold text-sm sm:text-base text-[#0b0b0c] bg-[#FF8C42] hover:bg-[#e57c38] transition-colors w-full sm:w-auto"
            >
              Plan a Trip
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/destinations"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full font-medium text-sm sm:text-base text-[#ebe1d7] bg-[#141417]/85 border border-[#ebe1d7]/15 hover:border-[#FF8C42]/45 hover:bg-[#1c1c20] transition-colors w-full sm:w-auto"
            >
              <Compass className="w-4 h-4 text-[#ebe1d7]/75" />
              Explore Destinations
            </Link>
          </motion.div>

          <motion.div
            variants={fadeUp}
            data-no-map-hover="true"
            className="pointer-events-auto grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 w-full mt-12 sm:mt-16"
          >
            {STATS.map(({ value, label, icon }, i) => (
              <StatCard key={label} value={value} label={label} icon={icon} delay={i * 0.05} />
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ══════════ POPULAR DESTINATIONS GRID ══════════ */}
      <section
        id="destinations-grid"
        className="relative z-10 px-4 md:px-6 pb-20 max-w-7xl mx-auto"
        style={{ borderTop: "1px solid rgba(235, 225, 215, 0.08)", paddingTop: "3.5rem" }}
      >
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest mb-1 text-[#ebe1d7]/45">Explore the world</p>
            <h2 className="text-2xl font-display font-bold text-white">
              Popular <span className="text-[#FF8C42]">Destinations</span>
            </h2>
          </div>
          <Link
            href="/destinations"
            className="inline-flex items-center text-xs font-mono px-4 py-2.5 min-h-10 rounded-lg transition-transform hover:scale-[1.03] active:scale-[0.97]"
            style={{
              border: "1px solid rgba(255,140,66,0.3)",
              color: "#FF8C42",
              background: "rgba(255,140,66,0.08)",
            }}
          >
            View all →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {CITY_CARDS.map((city) => {
            const target = `/plan?destination=${encodeURIComponent(city.name)}`;
            const href = authenticated ? target : `/auth/login?redirect_url=${encodeURIComponent(target)}`;
            return (
              <Link key={city.name} href={href} className="block">
                <motion.div
                  className="relative h-60 rounded-2xl overflow-hidden cursor-pointer group"
                  whileHover={{ scale: 1.03, y: -4 }}
                  style={{ border: "1px solid rgba(235,225,215,0.12)" }}
                >
                  <img
                    src={brokenCityImgs[city.name] ? `/api/images?query=${encodeURIComponent(city.name)}` : city.img}
                    alt={city.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    loading="lazy"
                    onError={() => {
                      if (!brokenCityImgs[city.name]) {
                        setBrokenCityImgs((prev) => ({ ...prev, [city.name]: true }));
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0c] via-[#0b0b0c]/30 to-transparent" />
                  <div
                    className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{ boxShadow: "inset 0 0 28px rgba(255,140,66,0.18)" }}
                  />
                  <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <span
                      className="text-xs font-mono px-2.5 py-1 rounded-md font-semibold"
                      style={{
                        background: "rgba(255,140,66,0.9)",
                        color: "#0b0b0c",
                      }}
                    >
                      Plan →
                    </span>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <p className="text-white font-display font-bold text-base leading-tight">{city.name}</p>
                    <p className="text-xs font-mono mt-0.5 text-[#ebe1d7]/70">{city.country}</p>
                  </div>
                </motion.div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
