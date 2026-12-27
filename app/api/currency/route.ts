import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/apiSecurity";

const CurrencyQuerySchema = z.object({
  base: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Invalid 3-letter currency code")
    .default("USD"),
});

interface CachedRate {
  rate: number;
  updatedAt: string;
  source: string;
  expiresAt: number;
}

const RATE_CACHE = new Map<string, CachedRate>();
const CACHE_TTL_MS = 10 * 60_000;

async function fetchFromOpenErApi(base: string): Promise<{ rate: number; updatedAt: string; source: string } | null> {
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const rate = data?.rates?.INR;
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) return null;
    return {
      rate,
      updatedAt: data.time_last_update_utc || new Date().toISOString(),
      source: "open.er-api.com",
    };
  } catch {
    return null;
  }
}

async function fetchFromFrankfurter(base: string): Promise<{ rate: number; updatedAt: string; source: string } | null> {
  try {
    const res = await fetch(
      `https://api.frankfurter.app/latest?from=${encodeURIComponent(base)}&to=INR`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const rate = data?.rates?.INR;
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) return null;
    return {
      rate,
      updatedAt: data.date ? `${data.date}T00:00:00Z` : new Date().toISOString(),
      source: "frankfurter.app",
    };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const limited = enforceRateLimit(req, "currency", 60, 60_000);
  if (limited) return limited;

  const { searchParams } = new URL(req.url);
  const rawBase = searchParams.get("base") || "USD";
  const forceRefresh = searchParams.get("refresh") === "1";

  const parsed = CurrencyQuerySchema.safeParse({ base: rawBase });
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "Invalid currency code" },
      { status: 400 }
    );
  }

  const base = parsed.data.base;

  if (base === "INR") {
    return NextResponse.json(
      {
        success: true,
        base: "INR",
        target: "INR",
        rate: 1,
        updatedAt: new Date().toISOString(),
        source: "direct",
      },
      { headers: { "X-Content-Type-Options": "nosniff" } }
    );
  }

  const now = Date.now();
  const cached = RATE_CACHE.get(base);
  if (!forceRefresh && cached && now < cached.expiresAt) {
    return NextResponse.json(
      {
        success: true,
        base,
        target: "INR",
        rate: cached.rate,
        updatedAt: cached.updatedAt,
        source: cached.source,
      },
      { headers: { "X-Content-Type-Options": "nosniff" } }
    );
  }

  const live = (await fetchFromOpenErApi(base)) ?? (await fetchFromFrankfurter(base));
  if (!live) {
    return NextResponse.json(
      { success: false, error: `Live ${base} to INR rate unavailable right now.` },
      { status: 503, headers: { "X-Content-Type-Options": "nosniff" } }
    );
  }

  if (RATE_CACHE.size > 200) RATE_CACHE.clear();
  RATE_CACHE.set(base, {
    rate: live.rate,
    updatedAt: live.updatedAt,
    source: live.source,
    expiresAt: now + CACHE_TTL_MS,
  });

  return NextResponse.json(
    {
      success: true,
      base,
      target: "INR",
      rate: live.rate,
      updatedAt: live.updatedAt,
      source: live.source,
    },
    { headers: { "X-Content-Type-Options": "nosniff" } }
  );
}
