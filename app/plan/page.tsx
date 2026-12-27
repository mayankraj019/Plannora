"use client";

import { motion, AnimatePresence } from "framer-motion";
import { usePlannerStore } from "@/store/plannerStore";
import {
  AppHeader,
  Button,
  Card,
  FormField,
  Input,
  ProgressBar,
  Textarea,
} from "@/components/ui";
import { ArrowRight, ArrowLeft, User, Users, MapPin, Sparkles, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";
import { RequireAuth } from "@/components/auth/AuthProvider";
import { toast } from "@/store/toastStore";

function ThreePeopleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="7" r="3" />
      <path d="M7 21v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2" />
      <circle cx="5" cy="9.5" r="2.25" />
      <path d="M1.5 21v-1.5a3.5 3.5 0 0 1 3.5-3.5h.5" />
      <circle cx="19" cy="9.5" r="2.25" />
      <path d="M22.5 21v-1.5a3.5 3.5 0 0 0-3.5-3.5h-.5" />
    </svg>
  );
}

const STEP_NAMES = [
  "Language",
  "Destination",
  "Dates",
  "Companions",
  "Vibe",
  "Budget",
  "Details",
] as const;

const LANGUAGES = [
  { name: "English", native: "English" },
  { name: "Hindi", native: "हिन्दी" },
  { name: "Marathi", native: "मराठी" },
  { name: "Bengali", native: "বাংলা" },
  { name: "Tamil", native: "தமிழ்" },
  { name: "Telugu", native: "తెలుగు" },
  { name: "Kannada", native: "ಕನ್ನಡ" },
  { name: "Malayalam", native: "മലയാളം" },
  { name: "Gujarati", native: "ગુજરાતી" },
  { name: "Punjabi", native: "ਪੰਜਾਬੀ" },
] as const;

const VIBES = [
  "Beach",
  "Adventure",
  "Culture",
  "Food",
  "Shopping",
  "Nature",
  "Romantic",
  "Wellness",
] as const;

function PlanWizardContent() {
  const {
    step,
    setStep,
    destination,
    setDestination,
    dates,
    setDates,
    companions,
    setCompanions,
    tripTypes,
    toggleTripType,
    budgetTier,
    setBudgetTier,
    language,
    setLanguage,
    resetTrip,
    preferences,
    setPreferences,
  } = usePlannerStore();
  const router = useRouter();

  const [suggestions, setSuggestions] = useState<Array<{ name: string; center: [number, number] }>>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Preserve ?destination= query parameter if launched from a destination card
  useEffect(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const prefillDest = params?.get("destination")?.trim();
    resetTrip();
    if (prefillDest) {
      setDestination({ name: prefillDest });
      setStep(2);
    }
  }, []);

  // Autocomplete Geocoding Suggestions via MapTiler
  useEffect(() => {
    const destName = destination?.name || "";
    if (destName.trim().length < 2 || destination?.coordinates) {
      setSuggestions([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
      if (!key) return;

      try {
        setIsSearching(true);
        const res = await fetch(
          `https://api.maptiler.com/geocoding/${encodeURIComponent(destName)}.json?key=${key}&autocomplete=true&limit=5`
        );
        const data = await res.json();
        if (data.features) {
          setSuggestions(
            data.features.map((f: any) => ({
              name: f.place_name,
              center: f.center,
            }))
          );
        }
      } catch (err) {
        console.error("Geocoding autocomplete error:", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [destination?.name]);

  const handleNext = () => {
    if (step === 2 && !destination?.name?.trim()) {
      toast.error("Please enter or select a destination before continuing.");
      return;
    }
    if (step < 7) setStep(step + 1);
    else router.push("/plan/generating");
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
    else router.push("/");
  };

  const slideVariants = {
    initial: { opacity: 0, x: 18 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -18 },
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#0b0b0c] text-[#ebe1d7] font-body overflow-x-hidden flex flex-col">
      <AppHeader
        backHref="/"
        backLabel="home"
        rightSlot={
          <span className="text-xs font-mono text-[#ebe1d7]/60 whitespace-nowrap">
            {step} / 7
          </span>
        }
      />

      <main className="flex-1 flex flex-col items-center justify-center py-8 px-4 sm:px-6 relative">
        <div className="grid-bg fixed inset-0 pointer-events-none opacity-20 z-0" aria-hidden="true" />

        <div className="relative z-10 w-full max-w-2xl mb-6 sm:mb-8">
          <ProgressBar
            value={step}
            max={7}
            label={`Step ${step} of 7`}
            secondaryLabel={STEP_NAMES[step - 1]}
          />
        </div>

        <Card
          variant="elevated"
          className="relative z-10 w-full max-w-2xl p-5 sm:p-8 lg:p-10 min-h-[420px] sm:min-h-[470px] flex flex-col overflow-visible"
        >

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              variants={slideVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={{ duration: 0.28 }}
              className="flex-1 flex flex-col z-10"
            >
              {step === 1 && (
                <div className="flex flex-col gap-5">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#f4f2ee]">
                    Choose your <span className="text-[#FF8C42]">language</span>
                  </h1>
                  <p className="text-sm sm:text-base text-[#ebe1d7]/65">
                    Your itinerary and Nora will speak in this language.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
                    {LANGUAGES.map((lang) => {
                      const active = language === lang.name;
                      return (
                        <button
                          key={lang.name}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLanguage(lang.name)}
                          className={`min-h-[72px] p-4 rounded-xl border transition-all text-center flex flex-col items-center justify-center gap-1 cursor-pointer ${
                            active
                              ? "border-[#FF8C42] bg-[#FF8C42]/15 text-white"
                              : "border-white/10 bg-[#0b0b0c] hover:border-[#FF8C42]/45 text-[#ebe1d7]/75"
                          }`}
                        >
                          <span className="text-lg font-bold">{lang.native}</span>
                          <span className="text-[10px] uppercase tracking-widest opacity-65">
                            {lang.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="flex flex-col gap-5 relative">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#f4f2ee]">
                    Where are you <span className="text-[#FF8C42]">heading?</span>
                  </h1>
                  <p className="text-sm sm:text-base text-[#ebe1d7]/65">
                    Search for a city, region, or country.
                  </p>
                  <div className="relative mt-2">
                    <label htmlFor="wizard-destination" className="sr-only">
                      Destination city, region, or country
                    </label>
                    <MapPin
                      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#FF8C42] w-5 h-5"
                      aria-hidden="true"
                    />
                    <Input
                      id="wizard-destination"
                      className="pl-12 pr-12 text-lg h-14 bg-[#0b0b0c]"
                      placeholder="e.g. Tokyo, Japan"
                      value={destination?.name || ""}
                      onChange={(e) =>
                        setDestination({ name: e.target.value, coordinates: undefined })
                      }
                    />
                    {isSearching && (
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <Loader2 className="w-5 h-5 text-[#FF8C42] animate-spin" aria-hidden="true" />
                      </div>
                    )}

                    {suggestions.length > 0 && (
                      <div
                        role="listbox"
                        aria-label="Destination suggestions"
                        className="absolute top-full left-0 right-0 mt-2 bg-[#121215] border border-[#FF8C42]/30 rounded-xl shadow-2xl overflow-y-auto max-h-52 z-50 flex flex-col"
                      >
                        {suggestions.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            role="option"
                            aria-selected={false}
                            onClick={() => {
                              setDestination({
                                name: s.name,
                                coordinates: { lat: s.center[1], lng: s.center[0] },
                              });
                              setSuggestions([]);
                            }}
                            className="w-full min-h-11 text-left px-4 py-3 hover:bg-[#FF8C42]/12 hover:text-[#FF8C42] text-sm font-medium border-b border-white/10 last:border-0 transition-colors flex items-center gap-3 text-[#ebe1d7] cursor-pointer"
                          >
                            <MapPin className="w-4 h-4 text-[#FF8C42]/70 shrink-0" aria-hidden="true" />
                            <span className="truncate">{s.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="flex flex-col gap-5">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#f4f2ee]">
                    When is your <span className="text-[#FF8C42]">trip?</span>
                  </h1>
                  <p className="text-sm text-[#ebe1d7]/65">
                    Pick your travel dates (defaults to a 3-day plan if skipped).
                  </p>
                  <div className="mt-1 border border-white/15 rounded-2xl bg-[#0b0b0c] overflow-x-auto w-full max-w-full flex justify-start sm:justify-center p-3">
                    <DayPicker
                      mode="range"
                      selected={{
                        from: dates.from ? new Date(dates.from) : undefined,
                        to: dates.to ? new Date(dates.to) : undefined,
                      }}
                      onSelect={(range) =>
                        setDates({ from: range?.from || null, to: range?.to || null })
                      }
                      className="custom-calendar mx-auto sm:mx-0 text-[#ebe1d7]"
                    />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="flex flex-col gap-5">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#f4f2ee]">
                    Who&apos;s <span className="text-[#FF8C42]">traveling?</span>
                  </h1>
                  <div className="grid grid-cols-2 gap-4 mt-2">
                    {["solo", "family", "couple", "group"].map((comp) => {
                      const active = companions === comp;
                      const iconClass = `w-8 h-8 mb-3 ${active ? "text-[#FF8C42]" : "text-[#ebe1d7]/45"}`;
                      return (
                        <button
                          key={comp}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setCompanions(comp)}
                          className={`p-6 rounded-2xl border transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
                            active
                              ? "border-[#FF8C42] bg-[#FF8C42]/15 text-white"
                              : "border-white/10 bg-[#0b0b0c] hover:border-[#FF8C42]/40 text-[#ebe1d7]/75"
                          }`}
                        >
                          {comp === "solo" ? (
                            <User className={iconClass} aria-hidden="true" />
                          ) : comp === "couple" ? (
                            <Users className={iconClass} aria-hidden="true" />
                          ) : (
                            <ThreePeopleIcon className={iconClass} />
                          )}
                          <div className="font-semibold capitalize text-lg">{comp}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="flex flex-col gap-5">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#f4f2ee]">
                    What&apos;s the <span className="text-[#FF8C42]">vibe?</span>
                  </h1>
                  <p className="text-sm sm:text-base text-[#ebe1d7]/65">
                    Select as many themes as you like ({tripTypes.length} chosen).
                  </p>
                  <div className="flex flex-wrap gap-3 mt-2">
                    {VIBES.map((vibe) => {
                      const isSelected = tripTypes.includes(vibe);
                      return (
                        <button
                          key={vibe}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleTripType(vibe)}
                          className={`min-h-11 px-6 py-2.5 rounded-full border text-sm sm:text-base font-medium transition-all cursor-pointer ${
                            isSelected
                              ? "border-[#FF8C42] bg-[#FF8C42] text-[#0b0b0c] font-semibold"
                              : "border-white/15 bg-[#0b0b0c] hover:border-[#FF8C42]/50 text-[#ebe1d7]"
                          }`}
                        >
                          {vibe}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 6 && (
                <div className="flex flex-col gap-5">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#f4f2ee]">
                    What&apos;s your <span className="text-[#FF8C42]">budget?</span>
                  </h1>
                  <div className="flex flex-col gap-3 sm:gap-4 mt-2">
                    {["budget", "mid-range", "luxury"].map((tier) => {
                      const active = budgetTier === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setBudgetTier(tier)}
                          className={`min-h-[68px] p-4 sm:p-6 rounded-2xl border flex items-center justify-between transition-all cursor-pointer ${
                            active
                              ? "border-[#FF8C42] bg-[#FF8C42]/15 text-white"
                              : "border-white/10 bg-[#0b0b0c] hover:border-[#FF8C42]/40 text-[#ebe1d7]/80"
                          }`}
                        >
                          <span className="font-semibold capitalize text-base sm:text-xl">
                            {tier}
                          </span>
                          <span className="text-[#FF8C42] font-bold tracking-widest text-base sm:text-xl">
                            {tier === "budget" ? "$" : tier === "mid-range" ? "$$" : "$$$"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 7 && (
                <div className="flex flex-col gap-5">
                  <h1 className="text-2xl sm:text-4xl font-bold text-[#f4f2ee]">
                    Any final <span className="text-[#FF8C42]">details?</span>
                  </h1>
                  <FormField
                    id="wizard-mustsee"
                    label="Special requests & must-see spots"
                    hint="Optional — mention dietary needs, accessibility notes, or landmarks."
                  >
                    <Textarea
                      id="wizard-mustsee"
                      value={preferences.mustSee || ""}
                      onChange={(e) => setPreferences({ mustSee: e.target.value })}
                      className="h-40 text-base"
                      placeholder="E.g. I am vegetarian, I want to avoid crowded places..."
                    />
                  </FormField>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 pt-6 flex items-center justify-between border-t border-white/10 z-0">
            <Button variant="ghost" onClick={handleBack} className="text-[#ebe1d7]/75 hover:text-white">
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <Button onClick={handleNext} size="lg" className="px-8">
              {step === 7 ? (
                <>
                  Generate <Sparkles className="w-4 h-4" />
                </>
              ) : (
                <>
                  Next <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}

export default function PlanWizard() {
  return (
    <RequireAuth>
      <PlanWizardContent />
    </RequireAuth>
  );
}
