"use client";

import { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { usePlannerStore } from "@/store/plannerStore";
import { RequireAuth } from "@/components/auth/AuthProvider";
import { toast } from "@/store/toastStore";

const LOADING_MESSAGES = [
  "Geocoding your destination...",
  "Researching local gems...",
  "Consulting with local experts...",
  "Crafting your perfect itinerary...",
  "Calculating optimal routes...",
  "Finding the best food spots...",
  "Finalizing details...",
];

async function geocodeDestination(query: string): Promise<{ lat: number; lng: number }> {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
  if (!key) return { lat: 48.8566, lng: 2.3522 };
  try {
    const res = await fetch(
      `https://api.maptiler.com/geocoding/${encodeURIComponent(query)}.json?key=${key}&limit=1`
    );
    const data = await res.json();
    if (data.features?.length > 0) {
      const [lng, lat] = data.features[0].center;
      return { lat, lng };
    }
  } catch (e) {
    console.error("Client geocoding error:", e);
  }
  return { lat: 48.8566, lng: 2.3522 };
}

function GeneratingContent() {
  const [messageIndex, setMessageIndex] = useState(0);
  const router = useRouter();
  const {
    destination,
    dates,
    companions,
    tripTypes,
    budgetTier,
    preferences,
    language,
    setCurrentItinerary,
  } = usePlannerStore();
  const hasCalledAPI = useRef(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const unsub = usePlannerStore.persist.onFinishHydration(() => setHydrated(true));
    if (usePlannerStore.persist.hasHydrated()) setHydrated(true);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 2500);

    const generateTrip = async () => {
      if (hasCalledAPI.current) return;
      hasCalledAPI.current = true;

      const destName = destination?.name?.trim() || "";
      if (!destName) {
        toast.error("Please enter a destination first.");
        router.push("/plan");
        return;
      }

      const geoCoords = destination?.coordinates || (await geocodeDestination(destName));
      const dateFrom = dates.from ? new Date(dates.from) : null;
      const dateTo = dates.to ? new Date(dates.to) : null;

      const days =
        dateFrom && dateTo && !isNaN(dateFrom.getTime()) && !isNaN(dateTo.getTime())
          ? Math.max(1, Math.ceil((dateTo.getTime() - dateFrom.getTime()) / (1000 * 60 * 60 * 24)))
          : 3;

      try {
        const response = await fetch("/api/trips/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            destination: destName,
            destinationCoordinates: geoCoords,
            days,
            companions,
            tripTypes,
            budget: budgetTier,
            preferences,
            language,
          }),
        });

        const data = await response.json();

        if (data.success && data.itinerary) {
          const finalItinerary = {
            ...data.itinerary,
            destinationCoordinates: geoCoords,
            user_destination: destName,
            user_dates:
              dateFrom && dateTo && !isNaN(dateFrom.getTime()) && !isNaN(dateTo.getTime())
                ? `${dateFrom.toLocaleDateString()} - ${dateTo.toLocaleDateString()}`
                : "Upcoming",
            user_duration: days,
            user_companions: companions,
            user_budget: budgetTier,
            user_tripTypes: tripTypes,
          };
          setCurrentItinerary(finalItinerary);
          router.push("/trips/latest");
        } else {
          toast.error(`Failed to generate itinerary: ${data.error || "Unknown error"}`);
          router.push("/plan");
        }
      } catch (error) {
        console.error("Error generating trip:", error);
        toast.error("An unexpected error occurred during generation.");
        router.push("/plan");
      }
    };

    generateTrip();
    return () => clearInterval(interval);
  }, [hydrated]);

  return (
    <main className="min-h-screen bg-[#0b0b0c] text-[#ebe1d7] flex flex-col items-center justify-center font-body relative overflow-hidden px-4">
      <div className="grid-bg fixed inset-0 pointer-events-none opacity-20" aria-hidden="true" />

      <div className="z-10 flex flex-col items-center text-center max-w-md w-full px-6">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="mb-8 relative flex items-center justify-center"
        >
          <img
            src="/plannora-logo.png"
            alt="Plannora Logo"
            className="w-20 h-20 rounded-full object-contain"
          />
          <motion.div
            animate={{ scale: [1, 1.15, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute -top-1 -right-1"
          >
            <Sparkles className="w-5 h-5 text-[#D9A74A]" aria-hidden="true" />
          </motion.div>
        </motion.div>

        <h1 className="text-2xl sm:text-3xl font-bold text-[#f4f2ee] mb-3">
          Designing Your Journey
        </h1>

        <div className="h-8 overflow-hidden" role="status" aria-live="polite">
          <motion.p
            key={messageIndex}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -16, opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="text-[#ebe1d7]/70 text-base sm:text-lg"
          >
            {LOADING_MESSAGES[messageIndex]}
          </motion.p>
        </div>

        <div className="w-full h-1.5 bg-white/10 rounded-full mt-8 overflow-hidden">
          <motion.div
            className="h-full bg-[#FF8C42]"
            initial={{ width: "0%" }}
            animate={{ width: "100%" }}
            transition={{ duration: 20, ease: "linear" }}
          />
        </div>
      </div>
    </main>
  );
}

export default function GeneratingPage() {
  return (
    <RequireAuth>
      <GeneratingContent />
    </RequireAuth>
  );
}
