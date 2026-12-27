"use client";

import { motion, AnimatePresence, type Variants } from "framer-motion";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, useEffect, type ElementType } from "react";
import { useAuthStore } from "@/store/authStore";
import { useAuthStatus } from "@/components/auth/AuthProvider";
import { ArrowRight, MapPin, Globe, Sparkles, Loader2, Zap, Map, Clock, Users, Star } from "lucide-react";
import NocheVivaHero from "@/components/landing/NocheVivaHero";

// Dynamically import the map so MapTiler SDK never runs during SSR
const ItineraryMap = dynamic(() => import("@/components/map/ItineraryMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full rounded-xl bg-[#0b0b0c] flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-amber animate-spin" />
    </div>
  ),
});

const DEMO_LOCATIONS = [
  { id: "1", name: "Eiffel Tower", location: "Paris, France", coordinates: { lat: 48.8584, lng: 2.2945 }, category: "culture", time: "10:00 AM" },
  { id: "2", name: "Fushimi Inari", location: "Kyoto, Japan", coordinates: { lat: 34.9671, lng: 135.7727 }, category: "culture", time: "09:00 AM" },
  { id: "3", name: "Central Park", location: "New York, USA", coordinates: { lat: 40.7812, lng: -73.9665 }, category: "nature", time: "02:00 PM" },
];

const STATS = [
  { value: "10K+", label: "Trips Generated", icon: Map },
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

const FEATURES = [
  { icon: Zap, label: "AI-powered itineraries", color: "#FF8C42" },
  { icon: Map, label: "Interactive live map", color: "#2AB39A" },
  { icon: Clock, label: "Day-by-day planning", color: "#D9A74A" },
  { icon: Users, label: "Group trip support", color: "#D1495B" },
];

interface UserLocation {
  city: string;
  country: string;
  loading: boolean;
}

const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } };
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } },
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

  return (
    <motion.div
      variants={fadeUp}
      transition={{ delay }}
      className="holo-card p-3 md:p-5 flex flex-col gap-1 md:gap-2 text-center cursor-default"
      whileHover={{ scale: 1.04, y: -3 }}
    >
      <Icon className="w-5 h-5 mx-auto mb-1 text-[#FF8C42]" />
      <div className="stat-number">{displayValue}</div>
      <p className="text-xs text-[#ebe1d7]/55 uppercase tracking-widest">{label}</p>
    </motion.div>
  );
}

export default function LandingPage() {
  const { user } = useAuthStore();
  const { isSignedIn } = useAuthStatus();
  const authenticated = Boolean(user || isSignedIn);
  const planHref = authenticated ? "/plan" : "/auth/login?redirect_url=%2Fplan";

  const [userLocation, setUserLocation] = useState<UserLocation>({ city: "Your Location", country: "", loading: true });
  const [timeStr, setTimeStr] = useState("");
  const [brokenCityImgs, setBrokenCityImgs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setTimeStr(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    const timer = setInterval(() => {
      setTimeStr(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const setCity = (city: string, country: string) => {
      if (!cancelled) setUserLocation({ city, country, loading: false });
    };
    fetch("https://ipapi.co/json/")
      .then((r) => {
        if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) throw new Error("ipapi failed");
        return r.json();
      })
      .then((d) => {
        if (d.city) setCity(d.city, d.country_name || "");
        else throw new Error("No city");
      })
      .catch(() =>
        fetch("https://api.bigdatacloud.net/data/ip-geolocation")
          .then((r) => {
            if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) throw new Error("bigdatacloud failed");
            return r.json();
          })
          .then((d) => {
            const city = d.location?.city || "";
            if (city) setCity(city, d.country?.name || "");
            else setCity("Your Location", "");
          })
          .catch(() => setCity("Your Location", ""))
      );
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (cancelled) return;
          const { latitude, longitude, accuracy } = pos.coords;
          if (accuracy > 10000) return;
          try {
            const r = await fetch(
              `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
            );
            const d = await r.json();
            const city = d.city || d.locality || "";
            if (city) setCity(city, d.countryName || "");
          } catch {
            /* keep IP result */
          }
        },
        () => {},
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
      );
    }
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-[#0b0b0c] text-[#ebe1d7] font-body">
      {/* ══════════ NOCHE VIVA CINEMATIC STICKY HERO (260svh track) ══════════ */}
      <NocheVivaHero />

      {/* ══════════ PLANNORA AI TRAVEL SECTION ══════════ */}
      <section
        id="features"
        className="relative overflow-hidden bg-[#0b0b0c] pt-16 pb-16 px-4 md:px-6"
        style={{ borderTop: "1px solid rgba(235, 225, 215, 0.08)" }}
      >
        <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 md:gap-14 items-center">
          {/* Left: Product value proposition */}
          <motion.div
            variants={stagger}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2 }}
            className="flex flex-col gap-7"
          >
            <motion.div variants={fadeUp}>
              <div
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-mono font-semibold uppercase tracking-widest"
                style={{
                  border: "1px solid rgba(255,140,66,0.35)",
                  background: "rgba(255,140,66,0.1)",
                  color: "#FF8C42",
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#2AB39A]" />
                <Sparkles className="w-3.5 h-3.5" />
                Plannora AI Travel
              </div>
            </motion.div>

            <motion.div variants={fadeUp}>
              <h1 className="text-4xl sm:text-5xl lg:text-[4rem] font-display font-bold leading-[1.08] tracking-tight">
                <span className="text-white">Plan your</span>
                <br />
                <span className="text-[#FF8C42]">perfect trip.</span>
                <br />
                <span className="text-[#ebe1d7]/90">In </span>
                <span className="text-[#FF8C42]">seconds.</span>
              </h1>
            </motion.div>

            <motion.p variants={fadeUp} className="text-base text-[#ebe1d7]/65 max-w-md leading-relaxed">
              Plannora crafts hyper-personalized, multi-day travel itineraries tailored to your pace, budget, and language—ready for live exploration.
            </motion.p>

            <motion.div variants={fadeUp} className="flex flex-wrap gap-2.5">
              {FEATURES.map(({ icon: Icon, label, color }) => (
                <div
                  key={label}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium"
                  style={{ border: `1px solid ${color}33`, background: `${color}10`, color }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </div>
              ))}
            </motion.div>

            <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-4 mt-1">
              <Link
                href={planHref}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-base text-[#0b0b0c] bg-[#FF8C42] hover:bg-[#e57c38] transition-colors"
              >
                {authenticated ? "Plan a Trip" : "Start Planning Free"}
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                href="/destinations"
                className="px-6 py-4 rounded-xl font-semibold text-sm text-[#ebe1d7] border border-[#ebe1d7]/15 hover:border-[#FF8C42]/45 hover:bg-white/5 transition-all"
              >
                Explore Destinations
              </Link>
            </motion.div>

            <motion.div variants={fadeUp} className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3 mt-2">
              {STATS.map(({ value, label, icon }, i) => (
                <StatCard key={label} value={value} label={label} icon={icon} delay={i * 0.06} />
              ))}
            </motion.div>
          </motion.div>

          {/* Right: Live Interactive Map */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7 }}
            className="relative"
          >
            <div
              className="relative h-[380px] sm:h-[480px] lg:h-[560px] w-full rounded-2xl overflow-hidden"
              style={{
                border: "1px solid rgba(235, 225, 215, 0.16)",
                boxShadow: "0 30px 80px rgba(0, 0, 0, 0.75)",
              }}
            >
              <div
                className="absolute top-0 left-0 right-0 z-20 px-4 py-2.5 flex items-center justify-between pointer-events-none"
                style={{ background: "rgba(11,11,12,0.82)", borderBottom: "1px solid rgba(235,225,215,0.12)" }}
              >
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#2AB39A]" />
                  <span className="text-xs font-mono text-[#ebe1d7]">LIVE MAP · REAL-TIME</span>
                </div>
                <span className="text-xs font-mono text-[#ebe1d7]/50">{timeStr}</span>
              </div>

              <ItineraryMap activities={DEMO_LOCATIONS} traceLiveLocation={true} />

              <div
                className="absolute bottom-3 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 holo-card p-4 sm:w-64"
                style={{ background: "rgba(11,11,12,0.94)" }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#FF8C42] flex items-center justify-center shrink-0">
                    <AnimatePresence mode="wait">
                      {userLocation.loading ? (
                        <motion.span key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                          <Loader2 className="text-[#0b0b0c] w-4 h-4 animate-spin" />
                        </motion.span>
                      ) : (
                        <motion.span key="p" initial={{ scale: 0 }} animate={{ scale: 1 }}>
                          <MapPin className="text-[#0b0b0c] w-4 h-4" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white text-sm truncate">
                      {userLocation.loading ? "Detecting…" : `📍 ${userLocation.city}`}
                    </p>
                    <p className="text-xs font-mono mt-0.5 truncate text-[#FF8C42]/80">
                      {userLocation.loading
                        ? "Acquiring signal…"
                        : `${timeStr}${userLocation.country ? ` · ${userLocation.country}` : ""}`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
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
