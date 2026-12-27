"use client";

import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Search, MapPin, ExternalLink } from "lucide-react";
import { useAuthStatus } from "@/components/auth/AuthProvider";
import { AppHeader, Container, Input, LoadingState, Card } from "@/components/ui";

const IMAGE_POOL = [
  "/destinations/paris.jpg",
  "/destinations/tokyo.jpg",
  "/destinations/newyork.jpg",
  "/destinations/rome.jpg",
  "/destinations/bali.jpg",
  "/destinations/dubai.jpg",
  "/destinations/london.jpg",
  "/destinations/sydney.jpg",
  "/destinations/kyoto.jpg",
  "/destinations/barcelona.jpg",
];

interface CountryData {
  name: string;
  country: string;
  continent: string;
  tag: string;
  img: string;
  flag: string;
}

const CONTINENTS = ["All", "Asia", "Europe", "Americas", "Africa", "Oceania"];
const TAGS = ["All", "Beach", "City", "Culture", "History", "Luxury", "Nature"];

const TAG_COLORS: Record<string, string> = {
  Beach: "#2AB39A",
  City: "#FF8C42",
  Culture: "#D9A74A",
  History: "#ebe1d7",
  Luxury: "#D1495B",
  Nature: "#3CA374",
};

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
  },
};

export default function DestinationsPage() {
  const { isSignedIn } = useAuthStatus();
  const [search, setSearch] = useState("");
  const [continent, setContinent] = useState("All");
  const [tag, setTag] = useState("All");
  const [countries, setCountries] = useState<CountryData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCountries() {
      try {
        const res = await fetch(
          "https://gist.githubusercontent.com/yesoreyeram/2433ce69862f452b9d0460c947ee191f/raw/"
        );
        const data = await res.json();
        const tags = ["Beach", "City", "Culture", "History", "Luxury", "Nature"];

        const formatted = data
          .map((c: any, i: number) => {
            const commonName = c.name;
            const officialName = c.nativeName || c.name;
            const code = c.alpha2Code?.toLowerCase() || "";

            return {
              name: commonName,
              country: officialName,
              continent:
                c.region === "Americas"
                  ? "Americas"
                  : c.region === "Asia"
                    ? "Asia"
                    : c.region === "Europe"
                      ? "Europe"
                      : c.region === "Africa"
                        ? "Africa"
                        : c.region === "Oceania"
                          ? "Oceania"
                          : "Other",
              tag: tags[i % tags.length],
              img: `/api/images?query=${encodeURIComponent(commonName)}`,
              flag: code ? `https://flagcdn.com/${code}.svg` : "",
            };
          })
          .filter((c: any) => c.name && c.flag)
          .sort((a: any, b: any) => a.name.localeCompare(b.name));

        setCountries(formatted);
      } catch (e) {
        console.error("Failed to fetch countries", e);
      } finally {
        setLoading(false);
      }
    }
    fetchCountries();
  }, []);

  const filtered = countries.filter((c) => {
    const matchSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.country.toLowerCase().includes(search.toLowerCase());
    const matchContinent = continent === "All" || c.continent === continent;
    const matchTag = tag === "All" || c.tag === tag;
    return matchSearch && matchContinent && matchTag;
  });

  return (
    <div className="min-h-screen bg-[#0b0b0c] text-[#ebe1d7] font-body relative overflow-x-clip">
      <div aria-hidden className="grid-bg fixed inset-0 z-0 pointer-events-none opacity-25" />

      <AppHeader
        backHref="/"
        backLabel="home"
        rightSlot={
          <Link
            href={isSignedIn ? "/plan" : "/auth/login?redirect_url=%2Fplan"}
            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#FF8C42] hover:bg-[#e57c38] px-4 py-2 text-xs sm:text-sm font-bold text-[#0b0b0c] transition-colors whitespace-nowrap"
          >
            Plan a Trip
          </Link>
        }
      />

      <Container as="main" size="xl" className="relative z-10 py-10 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <p className="text-xs font-mono uppercase tracking-widest mb-2 text-[#FF8C42]/80">
            {filtered.length} destinations
          </p>
          <h1 className="text-4xl lg:text-5xl font-bold text-[#f4f2ee] tracking-tight">
            Explore the <span className="text-[#FF8C42]">World</span>
          </h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="flex flex-col gap-4 mb-8"
        >
          <div className="relative max-w-md">
            <label htmlFor="dest-search" className="sr-only">
              Search city or country
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#FF8C42]/75"
              aria-hidden="true"
            />
            <Input
              id="dest-search"
              type="text"
              placeholder="Search city or country…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 bg-[#121215]"
            />
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by continent">
            {CONTINENTS.map((c) => {
              const active = continent === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setContinent(c)}
                  className={`min-h-10 px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer ${
                    active
                      ? "border border-[#FF8C42] bg-[#FF8C42]/18 text-[#FF8C42] font-semibold"
                      : "border border-white/15 bg-[#121215] text-[#ebe1d7]/65 hover:border-white/30 hover:text-ivory"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by travel style">
            {TAGS.map((t) => {
              const active = tag === t;
              const color = TAG_COLORS[t] ?? "#FF8C42";
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTag(t)}
                  className="min-h-10 px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer"
                  style={{
                    border: `1px solid ${active ? color : "rgba(255,255,255,0.12)"}`,
                    background: active ? `${color}1F` : "#121215",
                    color: active ? color : "rgba(235,225,215,0.6)",
                  }}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-16"
            >
              <LoadingState label="Loading 195+ countries..." />
            </motion.div>
          ) : filtered.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-16"
            >
              <Card className="mx-auto max-w-md text-center py-12">
                <MapPin className="w-10 h-10 mx-auto mb-3 text-amber/60" aria-hidden="true" />
                <p className="text-sm font-mono text-[#ebe1d7]/70">
                  No destinations found. Try a different search or filter.
                </p>
              </Card>
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { staggerChildren: 0.04 } } }}
            >
              {filtered.map((city) => {
                const planHref = isSignedIn
                  ? `/plan?destination=${encodeURIComponent(city.name)}`
                  : `/auth/login?redirect_url=${encodeURIComponent(`/plan?destination=${city.name}`)}`;

                return (
                  <motion.article
                    key={city.name}
                    variants={fadeUp}
                    layout
                    className="relative h-60 rounded-2xl overflow-hidden group bg-[#121215] border border-white/12 hover:border-[#FF8C42]/45 transition-colors shadow-lg"
                  >
                    <button
                      type="button"
                      aria-label={`Explore ${city.name} on Google Travel`}
                      onClick={() =>
                        window.open(
                          `https://www.google.com/travel/search?q=${encodeURIComponent(city.name)}`,
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                      className="absolute inset-0 w-full h-full cursor-pointer text-left"
                    >
                      <img
                        src={city.img}
                        alt={city.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                        loading="lazy"
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (!target.dataset.failed) {
                            target.dataset.failed = "true";
                            const fallbackIdx = Math.floor(Math.random() * IMAGE_POOL.length);
                            target.src = IMAGE_POOL[fallbackIdx];
                          }
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0c] via-[#0b0b0c]/25 to-transparent" />
                      <div
                        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        style={{ boxShadow: "inset 0 0 30px rgba(255,140,66,0.18)" }}
                      />
                    </button>

                    <div className="pointer-events-none absolute top-3 left-3">
                      <span
                        className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md backdrop-blur-sm"
                        style={{
                          background: `${TAG_COLORS[city.tag] ?? "#FF8C42"}24`,
                          color: TAG_COLORS[city.tag] ?? "#FF8C42",
                          border: `1px solid ${TAG_COLORS[city.tag] ?? "#FF8C42"}44`,
                        }}
                      >
                        {city.tag}
                      </span>
                    </div>

                    <Link
                      href={planHref}
                      className="absolute top-3 right-3 inline-flex min-h-8 items-center gap-1 rounded-md bg-[#FF8C42] px-2.5 py-1 text-[11px] font-mono font-bold text-[#0b0b0c] shadow-md opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity"
                    >
                      Plan →
                    </Link>

                    <div className="pointer-events-none absolute bottom-0 left-0 right-0 p-3 flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-semibold text-sm truncate flex items-center gap-1">
                          <span className="truncate">{city.name}</span>
                          <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-70 shrink-0 transition-opacity" aria-hidden="true" />
                        </p>
                        <p className="text-[11px] font-mono truncate text-[#ebe1d7]/70">
                          {city.country}
                        </p>
                      </div>
                      {city.flag && (
                        <img
                          src={city.flag}
                          alt={`${city.name} Flag`}
                          className="w-5 h-3.5 object-cover rounded-sm border border-white/15 shrink-0 shadow-sm"
                        />
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </Container>
    </div>
  );
}
