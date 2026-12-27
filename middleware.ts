import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

const hasClerkKeys = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
);

const isProtectedRoute = createRouteMatcher([
  "/plan(.*)",
  "/trips(.*)",
  "/api/trips(.*)",
]);

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

// Keep `/` and `/destinations` public, while requiring login/account for planning and trip routes
export default function middleware(req: NextRequest, event: NextFetchEvent) {
  if (!hasClerkKeys) {
    if (req.nextUrl.pathname.startsWith("/api/trips")) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (isProtectedRoute(req)) {
      const loginUrl = new URL("/auth/login", req.url);
      loginUrl.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }
  return clerkHandler(req, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.[^?]*$).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
