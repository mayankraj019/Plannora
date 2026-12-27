"use client";

import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { useAuthStore } from "@/store/authStore";
import { useAuthStatus } from "@/components/auth/AuthProvider";

function NavClerkSignOut() {
  const { signOut } = useClerk();
  return (
    <button
      type="button"
      onClick={() => signOut()}
      className="nv-nav-link"
    >
      sign out
    </button>
  );
}

export default function NocheVivaNav() {
  const { user } = useAuthStore();
  const { clerkEnabled, isSignedIn } = useAuthStatus();
  const authenticated = Boolean(user || isSignedIn);
  const planHref = authenticated ? "/plan" : "/auth/login?redirect_url=%2Fplan";

  return (
    <nav className="nv-nav" aria-label="Primary navigation">
      <div className="nv-nav-group">
        <Link href="/destinations" className="nv-nav-link">
          destinations
        </Link>
        <Link href={planHref} className="nv-nav-link">
          plan a trip
        </Link>
        <a href="#features" className="nv-nav-link">
          features
        </a>
      </div>

      <div className="nv-nav-group">
        <a href="#destinations-grid" className="nv-nav-link">
          popular
        </a>
        {authenticated ? (
          <>
            <Link href="/trips/latest" className="nv-nav-link">
              my trip
            </Link>
            {clerkEnabled ? (
              <NavClerkSignOut />
            ) : (
              <Link href="/auth/login" className="nv-nav-link">
                account
              </Link>
            )}
          </>
        ) : (
          <>
            <Link href="/auth/login" className="nv-nav-link">
              log in
            </Link>
            <Link href="/auth/login?redirect_url=%2Fplan" className="nv-nav-link">
              get started
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
