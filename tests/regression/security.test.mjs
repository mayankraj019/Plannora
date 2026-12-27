import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "../..");

const { useAuthStore } = await import(
  pathToFileURL(path.join(ROOT, "store/authStore.ts")).href
);

test("Security Hygiene: authStore supports bare Node ESM via import type", () => {
  assert.equal(typeof useAuthStore.getState().setUser, "function");
  useAuthStore.getState().setUser({ id: "u1", email: "a@b.com" }, null);
  assert.equal(useAuthStore.getState().user?.email, "a@b.com");
  useAuthStore.getState().clearUser();
  assert.equal(useAuthStore.getState().user, null);
});

test("Security Controls: SVG escaping, route-level auth, Zod validation, rate limits, and no inline layout script", () => {
  const secSrc = fs.readFileSync(path.join(ROOT, "lib/apiSecurity.ts"), "utf8");
  assert.ok(secSrc.includes("export function escapeXml"));
  assert.ok(secSrc.includes("export function sanitizePromptText"));
  assert.ok(secSrc.includes("export function enforceRateLimit"));
  assert.ok(secSrc.includes("export async function requireRouteAuth"));

  const imagesSrc = fs.readFileSync(path.join(ROOT, "app/api/images/route.ts"), "utf8");
  assert.ok(imagesSrc.includes("escapeXml("));
  assert.ok(imagesSrc.includes('"X-Content-Type-Options": "nosniff"'));

  const chatSrc = fs.readFileSync(path.join(ROOT, "app/api/chat/route.ts"), "utf8");
  assert.ok(chatSrc.includes("enforceRateLimit"));
  assert.ok(chatSrc.includes("ChatRequestSchema.safeParse"));
  assert.ok(chatSrc.includes("sanitizePromptText"));

  const genSrc = fs.readFileSync(path.join(ROOT, "app/api/trips/generate/route.ts"), "utf8");
  assert.ok(genSrc.includes("requireRouteAuth()"));
  assert.ok(genSrc.includes("GenerateTripSchema.safeParse"));

  const regenSrc = fs.readFileSync(
    path.join(ROOT, "app/api/trips/regenerate-day/route.ts"),
    "utf8"
  );
  assert.ok(regenSrc.includes("requireRouteAuth()"));
  assert.ok(regenSrc.includes("RegenerateDaySchema.safeParse"));

  const layoutSrc = fs.readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
  assert.ok(!layoutSrc.includes("dangerouslySetInnerHTML"));
  assert.ok(layoutSrc.includes("ServiceWorkerRegistrar"));

  for (const rel of [
    "app/auth/login/page.tsx",
    "components/auth/AuthProvider.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(src.includes('!/^\\/[\\\\/]/.test(raw)'), `Weak redirect guard in ${rel}`);
  }

  for (const rel of [
    "app/destinations/page.tsx",
    "app/trips/[id]/page.tsx",
    "components/travel-mode/ETAPanel.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(
      src.includes('"noopener,noreferrer"') || src.includes('"noopener noreferrer"'),
      `Missing noopener in ${rel}`
    );
  }
});
