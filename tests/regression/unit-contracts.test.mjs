import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "../..");

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    get length() {
      return store.size;
    },
  };
}

// Install window + localStorage before dynamically importing Zustand persist stores
const memoryStorage = createMemoryStorage();
globalThis.localStorage = memoryStorage;
globalThis.window = globalThis;

const { usePlannerStore } = await import(
  pathToFileURL(path.join(ROOT, "store/plannerStore.ts")).href
);
const {
  TRAVEL_MODE_ENABLED,
  haversineDistance,
  estimateETA,
  formatDistance,
  buildGoogleMapsUrl,
} = await import(
  pathToFileURL(path.join(ROOT, "components/travel-mode/travelModeUtils.ts")).href
);
const { cn } = await import(
  pathToFileURL(path.join(ROOT, "lib/utils.ts")).href
);
const {
  STREET_PIECES,
  computeAssetUrls,
  computeHeroGeometry,
  sampleLut,
  FACADE_S_TABLE,
  PIECE_P_TABLE,
  NIGHT_TABLE,
  PAN_TABLE,
  LEDGE_TOP_TABLE,
} = await import(
  pathToFileURL(path.join(ROOT, "components/landing/nocheVivaSpec.ts")).href
);

test("Onboarding & Persistence: plannerStore defaults, 7-step mutations, localStorage sync, and resetTrip", () => {
  usePlannerStore.getState().resetTrip();
  usePlannerStore.getState().setLanguage("English");

  const initial = usePlannerStore.getState();
  assert.equal(initial.step, 1);
  assert.equal(initial.language, "English");
  assert.equal(initial.companions, "solo");
  assert.equal(initial.budgetTier, "mid-range");
  assert.deepEqual(initial.tripTypes, []);
  assert.deepEqual(initial.preferences, {
    flights: false,
    hotels: true,
    dietary: [],
    pace: "relaxed",
    mustSee: "",
  });

  // Step 1-7 progression
  initial.setLanguage("Hindi");
  initial.setStep(2);
  initial.setDestination({
    name: "Kyoto, Japan",
    coordinates: { lat: 35.0116, lng: 135.7681 },
  });
  initial.setStep(3);
  initial.setDates({ from: "2026-11-01", to: "2026-11-04" });
  initial.setCompanions("couple");

  // Vibe selection allows any number of themes and toggling off
  const store = usePlannerStore.getState();
  store.toggleTripType("Culture");
  store.toggleTripType("Food");
  store.toggleTripType("Nature");
  store.toggleTripType("Shopping");
  assert.deepEqual(usePlannerStore.getState().tripTypes, ["Culture", "Food", "Nature", "Shopping"]);

  usePlannerStore.getState().toggleTripType("Food");
  assert.deepEqual(usePlannerStore.getState().tripTypes, ["Culture", "Nature", "Shopping"]);

  usePlannerStore.getState().setBudgetTier("luxury");
  usePlannerStore.getState().setPreferences({ mustSee: "Fushimi Inari" });

  // Verify persistence in localStorage under "plannora-store"
  const persistedRaw = memoryStorage.getItem("plannora-store");
  assert.ok(persistedRaw, "Expected plannora-store key in localStorage");
  const persisted = JSON.parse(persistedRaw);
  assert.equal(persisted.state.language, "Hindi");
  assert.equal(persisted.state.destination.name, "Kyoto, Japan");
  assert.equal(persisted.state.companions, "couple");
  assert.equal(persisted.state.budgetTier, "luxury");
  assert.equal(persisted.state.preferences.mustSee, "Fushimi Inari");

  // Itinerary workflow mutations (addActivity, updateDay, deleteActivity)
  usePlannerStore.getState().setCurrentItinerary({
    tripTitle: "Kyoto Escape",
    days: [
      {
        dayNumber: 1,
        theme: "Temples",
        activities: [
          { id: "act-1", name: "Kiyomizu-dera" },
          { id: "act-2", name: "Gion Walk" },
        ],
      },
    ],
  });

  usePlannerStore.getState().addActivity(1, { id: "act-3", name: "Nishiki Market" });
  assert.equal(usePlannerStore.getState().currentItinerary.days[0].activities.length, 3);

  usePlannerStore.getState().deleteActivity(1, "act-2");
  const remaining = usePlannerStore.getState().currentItinerary.days[0].activities;
  assert.deepEqual(
    remaining.map((a) => a.id),
    ["act-1", "act-3"]
  );

  usePlannerStore.getState().updateDay(1, { theme: "Historic Temples & Markets" });
  assert.equal(
    usePlannerStore.getState().currentItinerary.days[0].theme,
    "Historic Temples & Markets"
  );

  // resetTrip clears trip inputs while preserving chosen language
  usePlannerStore.getState().resetTrip();
  const afterReset = usePlannerStore.getState();
  assert.equal(afterReset.step, 1);
  assert.equal(afterReset.destination, null);
  assert.equal(afterReset.currentItinerary, null);
  assert.equal(afterReset.language, "Hindi");
});

test("Auth Store & MapTiler Style Contracts: preserved shapes and plain style URLs", () => {
  const authStoreSrc = fs.readFileSync(path.join(ROOT, "store/authStore.ts"), "utf8");
  assert.ok(authStoreSrc.includes("export const useAuthStore"));
  assert.ok(authStoreSrc.includes("setUser:"));
  assert.ok(authStoreSrc.includes("clearUser:"));

  // Preserve plain string style URLs (avoids MapLibre migrateProjection crash)
  const maptilerSrc = fs.readFileSync(path.join(ROOT, "lib/maptiler.ts"), "utf8");
  assert.ok(maptilerSrc.includes("maptilersdk.config.projection = null"));
  for (const styleKey of ["streets", "satellite", "outdoor", "topo", "dark", "pastel"]) {
    assert.ok(maptilerSrc.includes(`${styleKey}:`), `Missing MAP_STYLES.${styleKey}`);
  }
  assert.ok(maptilerSrc.includes("/style.json?key="));

  assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4");
});

test("Travel Mode Utils: distance, ETA, formatting, and Google Maps URL", () => {
  assert.equal(typeof TRAVEL_MODE_ENABLED, "boolean");

  // Same point = 0 km
  assert.equal(haversineDistance(48.8584, 2.2945, 48.8584, 2.2945), 0);

  // Eiffel Tower to Louvre (~3.1-3.5 km)
  const parisDist = haversineDistance(48.8584, 2.2945, 48.8606, 2.3376);
  assert.ok(parisDist > 3.0 && parisDist < 3.6, `Unexpected Paris distance: ${parisDist}`);

  assert.equal(estimateETA(0.02, "drive"), "< 1 min");
  assert.equal(estimateETA(5, "walk"), "1h");
  assert.equal(estimateETA(60, "drive"), "1h 30m");

  assert.equal(formatDistance(0.45), "450 m");
  assert.equal(formatDistance(3.24), "3.2 km");
  assert.equal(formatDistance(24.7), "25 km");

  const gmaps = buildGoogleMapsUrl(19.076, 72.8777, 18.922, 72.8347, "walking");
  assert.ok(gmaps.includes("origin=19.076,72.8777"));
  assert.ok(gmaps.includes("destination=18.922,72.8347"));
  assert.ok(gmaps.includes("travelmode=walking"));
});

test("Noche Viva Hero Spec: exact geometry, 8 contiguous street pieces, and 30fps LUT endpoints", () => {
  assert.equal(STREET_PIECES.length, 8);
  const urls = computeAssetUrls(1440, 900, 1);
  assert.ok(urls.dayStreet.startsWith("https://images.higgs.ai/?default=1&output=webp"));
  assert.ok(urls.nightStreet.includes("w=1920") || urls.nightStreet.includes("w=1600"));
  assert.ok(urls.facade.startsWith("https://images.higgs.ai/"));
  assert.ok(urls.ledgeBand.startsWith("https://images.higgs.ai/"));

  // Verify the 8 street pieces (when sorted by u0) cover [0, 1] seamlessly
  const sortedByU = [...STREET_PIECES].sort((a, b) => a.u0 - b.u0);
  let cursor = 0;
  for (const piece of sortedByU) {
    assert.ok(Math.abs(piece.u0 - cursor) < 1e-9, `Piece ${piece.id} u0 discontinuity`);
    cursor = piece.u1;
  }
  assert.equal(cursor, 1);

  const geom = computeHeroGeometry(1440, 900);
  assert.equal(geom.pieces.length, 8);
  const centerPiece = geom.pieces.find((p) => p.spec.id === "E");
  assert.equal(centerPiece.travel, 0);
  assert.equal(sampleLut(NIGHT_TABLE, 0), 0);
  assert.equal(sampleLut(NIGHT_TABLE, NIGHT_TABLE.length - 1), 1);
  assert.ok(Math.abs(sampleLut(LEDGE_TOP_TABLE, LEDGE_TOP_TABLE.length - 1) - 0.799) < 1e-9);
  assert.ok(Math.abs(sampleLut(PAN_TABLE, PAN_TABLE.length - 1) - 1) < 1e-9);
  assert.ok(FACADE_S_TABLE.length > 0 && PIECE_P_TABLE.length > 0);
});

test("Route Inventory & Protection Contracts: all expected pages and API routes exist", () => {
  const requiredFiles = [
    "app/page.tsx",
    "app/destinations/page.tsx",
    "app/plan/page.tsx",
    "app/plan/generating/page.tsx",
    "app/trips/[id]/page.tsx",
    "app/auth/layout.tsx",
    "app/auth/login/page.tsx",
    "app/auth/signup/page.tsx",
    "app/auth/verify-email/page.tsx",
    "app/auth/forgot-password/page.tsx",
    "app/auth/reset-password/page.tsx",
    "app/auth/sso-callback/page.tsx",
    "app/api/chat/route.ts",
    "app/api/images/route.ts",
    "app/api/trips/generate/route.ts",
    "app/api/trips/regenerate-day/route.ts",
    "middleware.ts",
    "prisma/schema.prisma",
    "next.config.ts",
  ];

  for (const rel of requiredFiles) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing preserved route/module: ${rel}`);
  }
});

test("Middleware, Onboarding, Nora & Schema Preservation Invariants", () => {
  const middlewareSrc = fs.readFileSync(path.join(ROOT, "middleware.ts"), "utf8");
  assert.ok(middlewareSrc.includes('"/plan(.*)"'));
  assert.ok(middlewareSrc.includes('"/trips(.*)"'));
  assert.ok(middlewareSrc.includes('"/api/trips(.*)"'));
  assert.ok(middlewareSrc.includes("Authentication required"));

  const planSrc = fs.readFileSync(path.join(ROOT, "app/plan/page.tsx"), "utf8");
  for (const lang of [
    "English",
    "Hindi",
    "Marathi",
    "Bengali",
    "Tamil",
    "Telugu",
    "Kannada",
    "Malayalam",
    "Gujarati",
    "Punjabi",
  ]) {
    assert.ok(planSrc.includes(`name: "${lang}"`), `Missing language: ${lang}`);
  }
  // Ensure Malayalam native spelling typo stays fixed
  assert.ok(planSrc.includes('"മലയാളം"'));
  assert.ok(!planSrc.includes('"മലയാളમ"'));
  // Ensure Step 2 validation & destination query param support exist
  assert.ok(planSrc.includes('step === 2 && !destination?.name?.trim()'));
  assert.ok(planSrc.includes('params?.get("destination")'));

  const noraSrc = fs.readFileSync(path.join(ROOT, "components/ui/NoraChat.tsx"), "utf8");
  assert.ok(noraSrc.includes('"/api/chat"'));
  assert.ok(noraSrc.includes("SpeechRecognition"));
  assert.ok(noraSrc.includes("speechSynthesis"));
  assert.ok(noraSrc.includes("tripContext"));

  const schemaSrc = fs.readFileSync(path.join(ROOT, "prisma/schema.prisma"), "utf8");
  assert.ok(schemaSrc.includes("model User {"));
  assert.ok(schemaSrc.includes("model Trip {"));
  assert.ok(schemaSrc.includes("model UserPreferences {"));

  const nextConfigSrc = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
  assert.ok(nextConfigSrc.includes('"@maptiler/sdk"'));
  assert.ok(nextConfigSrc.includes("api.maptiler.com"));

  // Navigation & Auth-gated CTA links
  const navSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/NocheVivaNav.tsx"),
    "utf8"
  );
  assert.ok(navSrc.includes('href="/destinations"'));
  assert.ok(navSrc.includes('href="/auth/login"'));
  assert.ok(navSrc.includes('"/plan"'));

  const landingSrc = fs.readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
  assert.ok(landingSrc.includes("DarkWorldMap"));
  assert.ok(landingSrc.includes("CITY_CARDS"));
  assert.ok(landingSrc.includes("/auth/login?redirect_url="));
  assert.ok(fs.existsSync(path.join(ROOT, "components/map/ItineraryMap.tsx")));

  // Form submissions (auth forms + trip generation + regenerate day)
  const loginSrc = fs.readFileSync(path.join(ROOT, "app/auth/login/page.tsx"), "utf8");
  assert.ok(loginSrc.includes("onSubmit"));
  assert.ok(loginSrc.includes("useSignIn"));

  const signupSrc = fs.readFileSync(path.join(ROOT, "app/auth/signup/page.tsx"), "utf8");
  assert.ok(signupSrc.includes("onSubmit"));
  assert.ok(signupSrc.includes("useSignUp"));

  const tripsSrc = fs.readFileSync(path.join(ROOT, "app/trips/[id]/page.tsx"), "utf8");
  assert.ok(tripsSrc.includes("/api/trips/regenerate-day"));
  assert.ok(tripsSrc.includes("TravelModeOverlay"));
  assert.ok(tripsSrc.includes("deleteActivity"));
  assert.ok(tripsSrc.includes("buildBookingLinks"));
  assert.ok(!tripsSrc.includes("skyscanner.net/transport/flights-from/anywhere/to"));
});

test("Booking Links: provider URLs route India and international trips cleanly", async () => {
  const { buildBookingLinks } = await import(
    pathToFileURL(path.join(ROOT, "lib/bookingLinks.ts")).href
  );

  const uk = buildBookingLinks("London, UK", "GBP");
  assert.equal(uk.hotels.url, "https://www.booking.com/searchresults.html?ss=London%2C%20UK");
  assert.equal(uk.flights.url, "https://www.google.com/travel/flights?q=Flights%20to%20London%2C%20UK");
  assert.equal(uk.trains.url, "https://www.thetrainline.com/");
  assert.equal(uk.bus.url, "https://www.flixbus.com/");

  const india = buildBookingLinks("Mumbai, Maharashtra, India", "INR");
  assert.equal(india.trains.url, "https://www.confirmtkt.com/rbooking-d/");
  assert.equal(india.bus.url, "https://www.abhibus.com/");
});
