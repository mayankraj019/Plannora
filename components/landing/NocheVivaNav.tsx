"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useClerk } from "@clerk/nextjs";
import { useAuthStore } from "@/store/authStore";
import { useAuthStatus } from "@/components/auth/AuthProvider";

function NavClerkSignOut({
  className = "nv-nav-link",
  onDone,
}: {
  className?: string;
  onDone?: () => void;
}) {
  const { signOut } = useClerk();
  return (
    <button
      type="button"
      onClick={() => {
        onDone?.();
        signOut();
      }}
      className={className}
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    const syncScroll = () => {
      setScrolledDown(window.scrollY > 16);
    };
    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    return () => window.removeEventListener("scroll", syncScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <nav className="nv-nav" aria-label="Primary navigation">
      {/* Desktop & tablet single-row left/right bar (>= 768px) */}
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

      <Link
        href="/"
        aria-label="Plannora home"
        aria-hidden={scrolledDown}
        tabIndex={scrolledDown ? -1 : 0}
        className={`nv-nav-wordmark${scrolledDown ? " is-hidden" : ""}`}
      >
        PLANNORA
      </Link>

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

      {/* Mobile single-row header (< 768px): zero awkward line wrapping */}
      <div className="nv-nav-mobile">
        <Link
          href="/"
          aria-hidden={scrolledDown}
          tabIndex={scrolledDown ? -1 : 0}
          className={`nv-nav-brand${scrolledDown ? " is-hidden" : ""}`}
          onClick={closeMenu}
        >
          PLANNORA
        </Link>

        <div className="nv-nav-mobile-actions">
          <Link href={planHref} className="nv-nav-cta" onClick={closeMenu}>
            {authenticated ? "plan trip" : "get started"}
          </Link>
          <button
            type="button"
            className="nv-nav-toggle"
            aria-expanded={mobileMenuOpen}
            aria-controls="nv-mobile-menu"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div id="nv-mobile-menu" className="nv-mobile-drawer">
          <Link href="/destinations" className="nv-mobile-item" onClick={closeMenu}>
            destinations
          </Link>
          <Link href={planHref} className="nv-mobile-item" onClick={closeMenu}>
            plan a trip
          </Link>
          <a href="#features" className="nv-mobile-item" onClick={closeMenu}>
            features
          </a>
          <a href="#destinations-grid" className="nv-mobile-item" onClick={closeMenu}>
            popular
          </a>

          <div className="nv-mobile-divider" />

          {authenticated ? (
            <>
              <Link href="/trips/latest" className="nv-mobile-item" onClick={closeMenu}>
                my trip
              </Link>
              {clerkEnabled ? (
                <NavClerkSignOut className="nv-mobile-item text-left w-full" onDone={closeMenu} />
              ) : (
                <Link href="/auth/login" className="nv-mobile-item" onClick={closeMenu}>
                  account
                </Link>
              )}
            </>
          ) : (
            <Link href="/auth/login" className="nv-mobile-item" onClick={closeMenu}>
              log in
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
