"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { usePathname, useRouter } from "next/navigation";
import { useUser, useAuth } from "@clerk/nextjs";

interface AuthStatus {
  clerkEnabled: boolean;
  isSignedIn: boolean;
  authLoaded: boolean;
}

const AuthStatusContext = createContext<AuthStatus>({
  clerkEnabled: false,
  isSignedIn: false,
  authLoaded: true,
});

export function useClerkEnabled() {
  return useContext(AuthStatusContext).clerkEnabled;
}

export function useAuthStatus() {
  return useContext(AuthStatusContext);
}

function getSafeRedirectUrl(): string {
  if (typeof window === "undefined") return "/";
  const raw = new URLSearchParams(window.location.search).get("redirect_url");
  return raw && raw.startsWith("/") && !/^\/[\\/]/.test(raw) ? raw : "/";
}

function ClerkAuthSync({ children }: { children: React.ReactNode }) {
  const { setUser, clearUser } = useAuthStore();
  const { user: clerkUser, isLoaded: userLoaded } = useUser();
  const { isLoaded: authLoaded } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  
  const [timeoutReached, setTimeoutReached] = useState(false);

  const loading = !userLoaded || !authLoaded;

  // Track initialization timeout for debugging misconfigured keys or domain issues
  useEffect(() => {
    if (loading) {
      const timer = setTimeout(() => {
        setTimeoutReached(true);
      }, 5000);
      return () => clearTimeout(timer);
    } else {
      setTimeoutReached(false);
    }
  }, [loading]);

  // Sync Clerk user session with global Zustand authStore
  useEffect(() => {
    if (userLoaded && authLoaded) {
      if (clerkUser) {
        setUser(
          {
            id: clerkUser.id,
            email: clerkUser.primaryEmailAddress?.emailAddress || "",
            email_confirmed_at: new Date().toISOString(),
          } as any,
          {} as any
        );
      } else {
        clearUser();
      }
    }
  }, [clerkUser, userLoaded, authLoaded, setUser, clearUser]);

  // Client-side redirection for authenticated users visiting auth routes
  useEffect(() => {
    if (!loading) {
      const isAuthRoute = pathname ? pathname.startsWith("/auth") : false;
      if (clerkUser && isAuthRoute) {
        router.push(getSafeRedirectUrl());
      }
    }
  }, [clerkUser, loading, pathname, router]);

  const isAuthRoute = pathname ? pathname.startsWith("/auth") : false;

  // Show timeout helper only on /auth/* routes; never block public landing hero Frame 1
  if (loading && isAuthRoute && timeoutReached) {
    return (
      <div className="min-h-screen bg-[#0b0b0c] text-[#ebe1d7] flex flex-col items-center justify-center p-6 text-center font-body">
        <div className="w-full max-w-md bg-[#121215] border border-[#D1495B]/30 p-8 rounded-3xl">
          <h2 className="text-xl font-display font-semibold text-[#D1495B] mb-4">Clerk Failed to Load</h2>
          <p className="text-sm text-[#ebe1d7]/65 mb-6 leading-relaxed">
            This usually happens if your Clerk Publishable Key is missing in Vercel, or if you are using <strong>Development Keys (pk_test_...)</strong> on a custom production domain (<strong>plannora.co.in</strong>).
          </p>
          <p className="text-xs text-[#ebe1d7]/40 bg-[#0b0b0c] p-4 rounded-xl border border-white/5 font-mono break-all text-left">
            Hostname: {typeof window !== "undefined" ? window.location.hostname : "unknown"}<br />
            Key: {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? "Configured (Starts with " + process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.substring(0, 10) + "...)" : "Not Configured"}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white font-semibold text-sm rounded-xl transition-all"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  // Prevent flash of auth page if user is logged in
  if (clerkUser && isAuthRoute) {
    return <div className="min-h-screen bg-[#0b0b0c]" />;
  }

  return (
    <AuthStatusContext.Provider
      value={{
        clerkEnabled: true,
        isSignedIn: Boolean(clerkUser),
        authLoaded: !loading,
      }}
    >
      {children}
    </AuthStatusContext.Provider>
  );
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { clerkEnabled, isSignedIn, authLoaded } = useAuthStatus();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!clerkEnabled || (authLoaded && !isSignedIn)) {
      const target = pathname ? `?redirect_url=${encodeURIComponent(pathname)}` : "";
      router.replace(`/auth/login${target}`);
    }
  }, [clerkEnabled, isSignedIn, authLoaded, router, pathname]);

  if (!clerkEnabled || !authLoaded || !isSignedIn) {
    return <div className="min-h-screen bg-[#0b0b0c]" />;
  }

  return <>{children}</>;
}

export function AuthProvider({
  children,
  clerkEnabled = false,
}: {
  children: React.ReactNode;
  clerkEnabled?: boolean;
}) {
  const { clearUser } = useAuthStore();

  useEffect(() => {
    if (!clerkEnabled) {
      clearUser();
    }
  }, [clerkEnabled, clearUser]);

  if (clerkEnabled) {
    return <ClerkAuthSync>{children}</ClerkAuthSync>;
  }

  return (
    <AuthStatusContext.Provider value={{ clerkEnabled: false, isSignedIn: false, authLoaded: true }}>
      {children}
    </AuthStatusContext.Provider>
  );
}
