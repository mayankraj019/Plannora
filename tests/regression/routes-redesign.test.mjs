import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");

test("Phase 6 Route Transformation: every page integrates the shared design system cleanly", () => {
  const destSrc = fs.readFileSync(path.join(ROOT, "app/destinations/page.tsx"), "utf8");
  assert.ok(destSrc.includes("AppHeader"));
  assert.ok(destSrc.includes("Container"));
  assert.ok(destSrc.includes("LoadingState"));
  assert.ok(destSrc.includes('aria-pressed={active}'));
  assert.ok(destSrc.includes("https://flagcdn.com/"));

  const planSrc = fs.readFileSync(path.join(ROOT, "app/plan/page.tsx"), "utf8");
  assert.ok(planSrc.includes("AppHeader"));
  assert.ok(planSrc.includes("ProgressBar"));
  assert.ok(planSrc.includes("FormField"));
  assert.ok(planSrc.includes("Textarea"));
  assert.ok(planSrc.includes('role="listbox"'));
  assert.ok(planSrc.includes("<User className={iconClass}"));
  assert.ok(planSrc.includes("<ThreePeopleIcon className={iconClass}"));
  assert.ok(!planSrc.includes("dark:bg-[#111727]"));

  const genSrc = fs.readFileSync(path.join(ROOT, "app/plan/generating/page.tsx"), "utf8");
  assert.ok(!genSrc.includes("<Card"));
  assert.ok(!genSrc.includes("rounded-3xl"));
  assert.ok(genSrc.includes('role="status"'));
  assert.ok(genSrc.includes("/api/trips/generate"));

  const tripSrc = fs.readFileSync(path.join(ROOT, "app/trips/[id]/page.tsx"), "utf8");
  assert.ok(tripSrc.includes("AppHeader"));
  assert.ok(tripSrc.includes("Container"));
  assert.ok(tripSrc.includes('role="tablist"'));
  assert.ok(tripSrc.includes("TravelModeOverlay"));
  assert.ok(tripSrc.includes("CurrencyConverter"));
  assert.ok(tripSrc.includes("PrintableItineraryPdf"));
  assert.ok(tripSrc.includes("-Plannora-Itinerary"));
  assert.ok(tripSrc.includes("/api/trips/regenerate-day"));
  assert.ok(!tripSrc.includes("#0A0F1C"));
  assert.ok(!tripSrc.includes("text-cyan-400"));
});

test("Phase 6 Shared Interactive Widgets & Auth: zero stale palette tokens and preserved accessibility", () => {
  const filesToCheck = [
    "components/ui/NoraChat.tsx",
    "components/ui/DestinationGallery.tsx",
    "components/ui/Toast.tsx",
    "components/travel-mode/TravelModeOverlay.tsx",
    "components/travel-mode/DestinationSelector.tsx",
    "components/travel-mode/ETAPanel.tsx",
    "app/auth/login/page.tsx",
    "app/auth/signup/page.tsx",
    "app/auth/verify-email/page.tsx",
    "app/auth/forgot-password/page.tsx",
    "app/auth/reset-password/page.tsx",
  ];

  const stalePatterns = ["#080D1A", "#0A0F1C", "#050A18", "#10192D", "#E8F0FF", "cyan-400", "cyan-500"];

  for (const rel of filesToCheck) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    for (const bad of stalePatterns) {
      assert.ok(!src.includes(bad), `Stale theme token "${bad}" found in ${rel}`);
    }
  }

  const noraSrc = fs.readFileSync(path.join(ROOT, "components/ui/NoraChat.tsx"), "utf8");
  assert.ok(noraSrc.includes("aria-expanded={isOpen}"));
  assert.ok(noraSrc.includes('aria-label="Send message to Nora"'));
  assert.ok(noraSrc.includes("w-[calc(100vw-2rem)]"));

  const gallerySrc = fs.readFileSync(
    path.join(ROOT, "components/ui/DestinationGallery.tsx"),
    "utf8"
  );
  assert.ok(gallerySrc.includes('role="dialog"'));
  assert.ok(gallerySrc.includes('"Escape"'));

  // Ensure the doorway arch SVG icon has been removed across all app & component sources
  for (const rel of [
    "app/globals.css",
    "components/ui/AppHeader.tsx",
    "components/landing/NocheVivaNav.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(!src.includes("M4 50V20"), `Unexpected arch SVG found in ${rel}`);
    assert.ok(!src.includes("nv-nav-logo"), `Unexpected nv-nav-logo found in ${rel}`);
  }

  // Verify responsive mobile top bar & top-only Plannora wordmark
  const navSrc = fs.readFileSync(path.join(ROOT, "components/landing/NocheVivaNav.tsx"), "utf8");
  assert.ok(navSrc.includes("nv-nav-mobile"));
  assert.ok(navSrc.includes("nv-nav-wordmark"));
  assert.ok(navSrc.includes("scrolledDown"));
  assert.ok(navSrc.includes('id="nv-mobile-menu"'));
  assert.ok(navSrc.includes("aria-expanded={mobileMenuOpen}"));
  const cssSrc = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");
  assert.ok(cssSrc.includes("@media (max-width: 767px)"));
  assert.ok(cssSrc.includes(".nv-mobile-drawer"));
  assert.ok(cssSrc.includes(".plannora-pdf-sheet"));
  assert.ok(cssSrc.includes(".plannora-pdf-watermark"));
  assert.ok(cssSrc.includes("@page"));

  // Verify fluorescent neon hexes, neon glow shadows, & Sparkles icons are removed
  for (const rel of [
    "app/page.tsx",
    "app/destinations/page.tsx",
    "app/plan/page.tsx",
    "app/plan/generating/page.tsx",
    "app/trips/[id]/page.tsx",
    "components/ui/Toast.tsx",
    "components/ui/NoraChat.tsx",
    "components/ui/ProgressBar.tsx",
    "components/ui/Button.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(!src.includes("Sparkles"), `Sparkles icon still present in ${rel}`);
    for (const neonHex of ["#00F5D4", "#00F5FF", "#FF4D6D", "#FFD166"]) {
      assert.ok(!src.includes(neonHex), `Neon color ${neonHex} still present in ${rel}`);
    }
  }
});
