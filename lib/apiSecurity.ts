import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

interface RateBucket {
  count: number;
  resetAt: number;
}

const RATE_BUCKETS = new Map<string, RateBucket>();

/** Extract a bounded client identifier from headers for in-memory rate limiting. */
export function getClientKey(req: NextRequest, scope: string): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const ip = forwarded || realIp || "local";
  return `${scope}:${ip}`;
}

/**
 * Sliding/fixed-window in-memory rate limit check.
 * Returns null if allowed, or a 429 NextResponse if exceeded.
 */
export function enforceRateLimit(
  req: NextRequest,
  scope: string,
  limit = 30,
  windowMs = 60_000
): NextResponse | null {
  const now = Date.now();
  const key = getClientKey(req, scope);
  const current = RATE_BUCKETS.get(key);

  if (!current || now >= current.resetAt) {
    // Keep map bounded cleanly in long-lived server processes
    if (RATE_BUCKETS.size > 5000) RATE_BUCKETS.clear();
    RATE_BUCKETS.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (current.count >= limit) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  current.count += 1;
  return null;
}

/**
 * Route-handler defense-in-depth authentication guard alongside `middleware.ts`.
 * Returns null when authorized, or a 401 JSON response if unauthenticated/unconfigured.
 */
export async function requireRouteAuth(): Promise<NextResponse | null> {
  const hasClerkKeys = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
  );
  if (!hasClerkKeys) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    return null;
  } catch {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
}

/** Strip control characters and bound string length before interpolating into LLM prompts. */
export function sanitizePromptText(value: unknown, maxLen = 300): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/** Escape XML/HTML special characters so user query values are safe inside SVG templates. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
