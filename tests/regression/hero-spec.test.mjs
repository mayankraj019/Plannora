import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "../..");

const spec = await import(
  pathToFileURL(path.join(ROOT, "components/landing/nocheVivaSpec.ts")).href
);

// 25 viewports from 320x568 up to 2560x1440 (small, standard, landscape, tablet, desktop, QHD)
const VIEWPORTS_25 = [
  [320, 568, 2],
  [360, 640, 2],
  [375, 667, 2],
  [375, 812, 2],
  [390, 844, 2],
  [412, 915, 2],
  [414, 896, 2],
  [430, 932, 2],
  [568, 320, 2],
  [667, 375, 2],
  [844, 390, 2],
  [768, 1024, 2],
  [820, 1180, 2],
  [834, 1194, 2],
  [1024, 768, 1],
  [1024, 1366, 2],
  [1280, 720, 1],
  [1280, 800, 1],
  [1366, 768, 1],
  [1440, 900, 1],
  [1536, 960, 2],
  [1680, 1050, 1],
  [1920, 1080, 1],
  [2560, 1080, 1],
  [2560, 1440, 1],
];

test("Phase 5 Assets: exact CloudFront sources and Higgsfield proxy width caps", () => {
  assert.equal(
    spec.DAY_STREET_SOURCE,
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_123040_f513c6f7-07d8-410f-a6de-4545268d7e1f.png"
  );
  assert.equal(
    spec.NIGHT_STREET_SOURCE,
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_123132_feb5ca9b-fc48-4930-80a0-a8f2fb824330.png"
  );
  assert.equal(
    spec.FACADE_SOURCE,
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_063353_1267b8e6-3e85-4dde-b424-1647f0a4de2e.png"
  );
  assert.equal(
    spec.LEDGE_BAND_SOURCE,
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_063406_591aa9e3-ad36-4e74-9aa7-01de368920f9.png"
  );

  for (const [W, H, dpr] of VIEWPORTS_25) {
    const urls = spec.computeAssetUrls(W, H, dpr);
    for (const url of Object.values(urls)) {
      assert.ok(url.startsWith("https://images.higgs.ai/?default=1&output=webp&url="));
      assert.ok(url.includes("&q=85&w="));
    }
    const dayW = Number(new URL(urls.dayStreet).searchParams.get("w"));
    const nightW = Number(new URL(urls.nightStreet).searchParams.get("w"));
    const facadeW = Number(new URL(urls.facade).searchParams.get("w"));
    assert.ok(dayW <= 2048, `Day street width exceeds 2048: ${dayW}`);
    assert.ok(nightW <= 2048, `Night street width exceeds 2048: ${nightW}`);
    assert.ok([1280, 1600, 1920, 2496].includes(facadeW));
  }
});

test("Phase 5 Responsive Geometry: street covers full viewport across all 25 viewports and all scroll positions", () => {
  assert.equal(VIEWPORTS_25.length, 25);

  for (const [W, H] of VIEWPORTS_25) {
    const geo = spec.computeHeroGeometry(W, H);

    // Exact center seam split invariant
    assert.ok(
      Math.abs(geo.halfW * 2 + geo.gap * 2 - W) < 1e-6,
      `Facade seam mismatch at ${W}x${H}`
    );

    // Title legible (>= 11px) and sized per spec
    assert.ok(geo.titleSize >= 11, `Title < 11px at ${W}x${H}: ${geo.titleSize}`);

    // Outer piece mirror margin covers full viewport without bottom gaps across scroll range
    for (let s = 0; s <= 1.0001; s += 0.05) {
      const sp = Math.min(1, s);
      const k = 113 + sp * 35;
      const pan = spec.sampleLut(spec.PAN_TABLE, k - 116);

      for (const d of [-0.5, -0.35, -0.2, 0, 0.2, 0.35, 0.5]) {
        const rise = spec.riseAtD(d);
        const streetBottomPx = geo.ph - pan * rise * H;
        assert.ok(
          streetBottomPx >= H - 0.5,
          `Gap at bottom at ${W}x${H}, sp=${sp.toFixed(2)}, d=${d}: bottom=${streetBottomPx.toFixed(2)} < H=${H}`
        );
      }
    }
  }
});

test("Phase 5 Curves, WebGL2 Shaders, Context Loss & Fallback Guarantees", () => {
  assert.equal(spec.INTRO_HOLD_SECONDS, 0.4);
  assert.equal(spec.INTRO_DURATION_SECONDS, 1.17);
  assert.ok(spec.FACADE_S_TABLE[spec.FACADE_S_TABLE.length - 1] > 0.5);
  assert.equal(spec.PIECE_P_TABLE[0], 0);
  assert.equal(spec.PIECE_P_TABLE[spec.PIECE_P_TABLE.length - 1], 1);

  const rendererSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/webglStreetRenderer.ts"),
    "utf8"
  );
  assert.ok(rendererSrc.includes("#version 300 es"));
  assert.ok(rendererSrc.includes("max(W, H * 1.506)"));
  assert.ok(rendererSrc.includes("min(0.32, 0.022 + 1.02 * pow(abs(d), 1.5))"));
  assert.ok(rendererSrc.includes("0.0016 * clamp((0.87 - u) / 0.37, 0.0, 1.0)"));
  assert.ok(rendererSrc.includes("mix(day, night, u_nightAmount)"));
  assert.ok(rendererSrc.includes("webglcontextlost"));
  assert.ok(rendererSrc.includes("isContextLost"));
  assert.ok(rendererSrc.includes("createCanvasFallbackRenderer"));

  const heroSrc = fs.readFileSync(
    path.join(ROOT, "components/landing/NocheVivaHero.tsx"),
    "utf8"
  );
  assert.ok(heroSrc.includes('crossOrigin = "anonymous"'));
  assert.ok(heroSrc.includes("document.fonts.ready"));
  assert.ok(heroSrc.includes("scrollRestoration"));
  assert.ok(heroSrc.includes("prefers-reduced-motion: reduce"));
  assert.ok(heroSrc.includes("}, 9000)"));
  assert.ok(heroSrc.includes("}, 120)"));
  assert.ok(heroSrc.includes("const omega = 9"));
  assert.ok(heroSrc.includes("createCanvasFallbackRenderer"));
  assert.ok(!heroSrc.includes("NOCHE VIVA"));
  assert.ok(!heroSrc.includes("nv-band"));

  const landingSrc = fs.readFileSync(path.join(ROOT, "app/page.tsx"), "utf8");
  // No invalid <button> nested inside <Link>
  assert.ok(!landingSrc.includes("<motion.button"));
  assert.ok(landingSrc.includes("<NocheVivaHero />"));
  assert.ok(landingSrc.includes("<DarkWorldMap"));
  assert.ok(landingSrc.includes("findNearestMapHub"));
  assert.ok(landingSrc.includes("DestinationsCurvedMarquee"));
  assert.ok(!landingSrc.includes("PLANNORA AI TRAVEL"));
  assert.ok(landingSrc.includes("CITY_CARDS"));
  assert.ok(landingSrc.includes('href="/destinations"'));
});
