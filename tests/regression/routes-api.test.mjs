import test from "node:test";
import assert from "node:assert/strict";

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

test(
  "Public Routes: /, /destinations, and /auth/* return HTTP 200 without SSR crash",
  { skip: !isUp ? `Server not reachable at ${BASE_URL}` : false },
  async () => {
    const publicRoutes = [
      "/",
      "/destinations",
      "/auth/login",
      "/auth/signup",
      "/auth/verify-email",
      "/auth/forgot-password",
      "/auth/reset-password",
      "/auth/sso-callback",
    ];

    for (const route of publicRoutes) {
      const res = await fetch(`${BASE_URL}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}, got ${res.status}`);
      const html = await res.text();
      assert.ok(html.includes("Plannora"), `Expected Plannora HTML on ${route}`);
      assert.ok(!html.includes("Application error"), `Unexpected SSR error on ${route}`);
    }
  }
);

test(
  "Protected Routes: /plan, /plan/generating, and /trips/latest enforce auth gate",
  { skip: !isUp ? `Server not reachable at ${BASE_URL}` : false },
  async () => {
    for (const route of ["/plan", "/plan/generating", "/trips/latest"]) {
      const res = await fetch(`${BASE_URL}${route}`, { redirect: "manual" });
      const clerkSignedOut = res.headers.get("x-clerk-auth-status") === "signed-out";
      assert.ok(
        [302, 307, 308, 401, 403].includes(res.status) ||
          (res.status === 404 && clerkSignedOut),
        `Expected auth gate redirect/401 or Clerk protect-rewrite 404 on ${route}, got ${res.status}`
      );
      if (res.status === 302 || res.status === 307 || res.status === 308) {
        const loc = res.headers.get("location") || "";
        assert.ok(
          loc.includes("/auth/login") || loc.includes("sign-in"),
          `Expected login redirect on ${route}, got location=${loc}`
        );
      }
    }
  }
);

test(
  "Protected API Endpoints: /api/trips/generate and /api/trips/regenerate-day block unauthenticated callers",
  { skip: !isUp ? `Server not reachable at ${BASE_URL}` : false },
  async () => {
    for (const endpoint of ["/api/trips/generate", "/api/trips/regenerate-day"]) {
      const res = await fetch(`${BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination: "Paris, France", days: 3 }),
        redirect: "manual",
      });
      assert.ok(
        [302, 307, 401, 403, 404].includes(res.status),
        `Expected unauthenticated rejection on ${endpoint}, got ${res.status}`
      );
    }
  }
);

test(
  "Nora AI Chat API: POST /api/chat preserves response contract",
  { skip: !isUp ? `Server not reachable at ${BASE_URL}` : false },
  async () => {
    const res = await fetch(`${BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", text: "What are 2 quick tips for visiting Kyoto?" }],
        tripContext: {
          destination: "Kyoto, Japan",
          days: 3,
          companions: "solo",
          tripTypes: ["Culture"],
          budget: "mid-range",
        },
        language: "English",
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(typeof data.message, "string");
    assert.ok(data.message.trim().length > 0);
  }
);

test(
  "Images API: GET /api/images preserves JSON gallery and binary image contracts",
  { skip: !isUp ? `Server not reachable at ${BASE_URL}` : false },
  async () => {
    // Curated JSON gallery
    const parisRes = await fetch(`${BASE_URL}/api/images?query=Paris&format=json&count=3`);
    assert.equal(parisRes.status, 200);
    const parisJson = await parisRes.json();
    assert.equal(parisJson.success, true);
    assert.equal(parisJson.query, "Paris");
    assert.ok(Array.isArray(parisJson.images) && parisJson.images.length === 3);
    assert.ok(parisJson.images[0].urls?.regular?.startsWith("/api/images?query=Paris"));

    // Fallback JSON gallery for unknown query
    const unknownRes = await fetch(
      `${BASE_URL}/api/images?query=NonExistentAtlantisXYZ999&format=json&count=2`
    );
    assert.equal(unknownRes.status, 200);
    const unknownJson = await unknownRes.json();
    assert.equal(unknownJson.success, true);
    assert.ok(Array.isArray(unknownJson.images) && unknownJson.images.length === 2);

    // Raw image proxy mode
    const rawRes = await fetch(`${BASE_URL}/api/images?query=Tokyo&index=0&raw=true`);
    assert.equal(rawRes.status, 200);
    const contentType = rawRes.headers.get("content-type") || "";
    assert.ok(
      contentType.startsWith("image/"),
      `Expected image/* content-type, got ${contentType}`
    );
  }
);

test(
  "Currency API: GET /api/currency validates input and serves live or direct INR rate",
  { skip: !isUp ? `Server not reachable at ${BASE_URL}` : false },
  async () => {
    const badRes = await fetch(`${BASE_URL}/api/currency?base=INVALID1`);
    assert.equal(badRes.status, 400);

    const inrRes = await fetch(`${BASE_URL}/api/currency?base=INR`);
    assert.equal(inrRes.status, 200);
    const inrJson = await inrRes.json();
    assert.equal(inrJson.success, true);
    assert.equal(inrJson.rate, 1);

    const gbpRes = await fetch(`${BASE_URL}/api/currency?base=GBP`);
    assert.ok([200, 503].includes(gbpRes.status));
    if (gbpRes.status === 200) {
      const gbpJson = await gbpRes.json();
      assert.equal(gbpJson.success, true);
      assert.equal(gbpJson.target, "INR");
      assert.ok(typeof gbpJson.rate === "number" && gbpJson.rate > 1);
    }
  }
);
