import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const BASE_URL = process.env.PLANNORA_TEST_URL || "http://localhost:3000";

async function serverAvailable() {
  try {
    const res = await fetch(`${BASE_URL}/`, { signal: AbortSignal.timeout(2500) });
    return res.status > 0;
  } catch {
    return false;
  }
}

const isUp = await serverAvailable();

test("Design Tokens & Typography: CSS tokens, @font-face declarations, and reduced-motion rules exist", () => {
  const css = fs.readFileSync(path.join(ROOT, "app/globals.css"), "utf8");

  for (const snippet of [
    "font-family: 'Black Ops One'",
    "font-family: 'Montserrat'",
    "font-display: swap",
    "/fonts/black-ops-one-400.woff2",
    "/fonts/montserrat-var.woff2",
    "--stage: #ebe1d7",
    "--band: #0b0b0c",
    "--accent-amber: #FF8C42",
    "--radius-xl:",
    "--shadow-card:",
    "--shadow-neon-amber:",
    "--focus-ring:",
    "--z-header:",
    "--z-modal:",
    "--z-travel-mode:",
    "@media (prefers-reduced-motion: reduce)",
    ":focus-visible",
  ]) {
    assert.ok(css.includes(snippet), `Missing design token/rule in globals.css: ${snippet}`);
  }
});

test("Font Assets: self-hosted WOFF2 files exist locally and load over HTTP", async () => {
  const fonts = [
    { rel: "public/fonts/black-ops-one-400.woff2", url: "/fonts/black-ops-one-400.woff2" },
    { rel: "public/fonts/montserrat-var.woff2", url: "/fonts/montserrat-var.woff2" },
  ];

  for (const font of fonts) {
    const stat = fs.statSync(path.join(ROOT, font.rel));
    assert.ok(stat.size > 10_000, `Font file unexpectedly small: ${font.rel}`);

    if (isUp) {
      const res = await fetch(`${BASE_URL}${font.url}`);
      assert.equal(res.status, 200, `Failed to fetch ${font.url}: ${res.status}`);
      const bytes = await res.arrayBuffer();
      assert.equal(bytes.byteLength, stat.size);
    }
  }
});

test("Shared Design System Components: all primitives and accessibility contracts exist", () => {
  const uiFiles = [
    "components/ui/AppHeader.tsx",
    "components/ui/Badge.tsx",
    "components/ui/Button.tsx",
    "components/ui/Card.tsx",
    "components/ui/Container.tsx",
    "components/ui/ErrorState.tsx",
    "components/ui/FormField.tsx",
    "components/ui/Input.tsx",
    "components/ui/LoadingState.tsx",
    "components/ui/Modal.tsx",
    "components/ui/ProgressBar.tsx",
    "components/ui/Select.tsx",
    "components/ui/Skeleton.tsx",
    "components/ui/Toast.tsx",
    "components/ui/index.ts",
  ];

  for (const rel of uiFiles) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing shared UI file: ${rel}`);
  }

  const buttonSrc = fs.readFileSync(path.join(ROOT, "components/ui/Button.tsx"), "utf8");
  assert.ok(buttonSrc.includes("useReducedMotion"));
  assert.ok(buttonSrc.includes("aria-busy"));

  const modalSrc = fs.readFileSync(path.join(ROOT, "components/ui/Modal.tsx"), "utf8");
  assert.ok(modalSrc.includes('role="dialog"'));
  assert.ok(modalSrc.includes('aria-modal="true"'));
  assert.ok(modalSrc.includes('"Escape"'));

  const progressSrc = fs.readFileSync(path.join(ROOT, "components/ui/ProgressBar.tsx"), "utf8");
  assert.ok(progressSrc.includes('role="progressbar"'));

  const loadingSrc = fs.readFileSync(path.join(ROOT, "components/ui/LoadingState.tsx"), "utf8");
  assert.ok(loadingSrc.includes('role="status"'));

  const errorSrc = fs.readFileSync(path.join(ROOT, "components/ui/ErrorState.tsx"), "utf8");
  assert.ok(errorSrc.includes('role="alert"'));

  const formFieldSrc = fs.readFileSync(path.join(ROOT, "components/ui/FormField.tsx"), "utf8");
  assert.ok(formFieldSrc.includes("htmlFor={id}"));
  assert.ok(formFieldSrc.includes('role="alert"'));
});
