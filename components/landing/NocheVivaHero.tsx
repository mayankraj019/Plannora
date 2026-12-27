"use client";

import { useEffect, useRef } from "react";
import NocheVivaNav from "./NocheVivaNav";
import {
  FACADE_S_TABLE,
  HeroGeometry,
  INTRO_DURATION_SECONDS,
  INTRO_HOLD_SECONDS,
  NIGHT_TABLE,
  PAN_TABLE,
  PIECE_P_TABLE,
  computeAssetUrls,
  computeHeroGeometry,
  sampleLut,
} from "./nocheVivaSpec";
import { StreetRenderer, createCanvasFallbackRenderer, createStreetRenderer } from "./webglStreetRenderer";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode().catch(() => {});
        }
      } finally {
        resolve(img);
      }
    };
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export default function NocheVivaHero() {
  const trackRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const layersRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const dayPlateRef = useRef<HTMLImageElement>(null);
  const nightPlateRef = useRef<HTMLImageElement>(null);
  const halfLeftRef = useRef<HTMLDivElement>(null);
  const halfRightRef = useRef<HTMLDivElement>(null);
  const facadeLeftImgRef = useRef<HTMLImageElement>(null);
  const facadeRightImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const heroEl = heroRef.current;
    const layersEl = layersRef.current;
    const worldEl = worldRef.current;
    const dayPlateEl = dayPlateRef.current;
    const nightPlateEl = nightPlateRef.current;
    const halfLeftEl = halfLeftRef.current;
    const halfRightEl = halfRightRef.current;
    const facadeLeftImgEl = facadeLeftImgRef.current;
    const facadeRightImgEl = facadeRightImgRef.current;

    if (
      !heroEl ||
      !layersEl ||
      !worldEl ||
      !dayPlateEl ||
      !nightPlateEl ||
      !halfLeftEl ||
      !halfRightEl ||
      !facadeLeftImgEl ||
      !facadeRightImgEl
    ) {
      return;
    }

    if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
      window.scrollTo(0, 0);
    }

    let disposed = false;
    let renderer: StreetRenderer | null = null;
    let rafId: number | null = null;
    let resizeTimer: number | null = null;
    let timeoutId: number | null = null;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let geo: HeroGeometry = computeHeroGeometry(heroEl.clientWidth, heroEl.clientHeight);
    const urls = computeAssetUrls(geo.W, geo.H, window.devicePixelRatio || 1);

    let introStarted = false;
    let introStartMs = 0;
    let introDone = prefersReducedMotion;
    let plateFallbackActive = false;

    // Critically damped spring state (omega = 9)
    let sCur = 0;
    let vel = 0;
    let lastFrameMs = 0;

    const applyStaticGeometry = (g: HeroGeometry) => {
      // Facade geometry
      halfLeftEl.style.width = `${g.halfW}px`;
      halfRightEl.style.width = `${g.halfW}px`;

      facadeLeftImgEl.style.width = `${g.fw}px`;
      facadeLeftImgEl.style.height = `${g.fh}px`;
      facadeLeftImgEl.style.left = `${g.leftFacadeImgLeft}px`;
      facadeLeftImgEl.style.top = `${g.facadeImgTop}px`;

      facadeRightImgEl.style.width = `${g.fw}px`;
      facadeRightImgEl.style.height = `${g.fh}px`;
      facadeRightImgEl.style.left = `${g.rightFacadeImgLeft}px`;
      facadeRightImgEl.style.top = `${g.facadeImgTop}px`;

      // Fallback plates geometry
      dayPlateEl.style.width = `${g.pw}px`;
      dayPlateEl.style.height = `${g.ph}px`;
      dayPlateEl.style.left = `${g.px}px`;

      nightPlateEl.style.width = `${g.pw}px`;
      nightPlateEl.style.height = `${g.ph}px`;
      nightPlateEl.style.left = `${g.px}px`;

      renderer?.resize(g.W, g.H, window.devicePixelRatio || 1);
    };

    // Set initial URLs for facade and fallback plates immediately
    facadeLeftImgEl.src = urls.facade;
    facadeRightImgEl.src = urls.facade;
    dayPlateEl.src = urls.dayStreet;
    nightPlateEl.src = urls.nightStreet;

    applyStaticGeometry(geo);

    if (prefersReducedMotion) {
      halfLeftEl.style.display = "none";
      halfRightEl.style.display = "none";
      layersEl.style.clipPath = "none";
    } else {
      const initHalfWin = (8.5 / 664 - 8 / 664) * geo.W;
      const initX = Math.max(0, geo.W / 2 - initHalfWin);
      layersEl.style.clipPath = `inset(0 ${initX}px 0 ${initX}px)`;
    }

    const readScrollProgress = (): number => {
      const trackEl = trackRef.current;
      if (!trackEl) return 0;
      const maxScroll = Math.max(1, trackEl.offsetHeight - window.innerHeight);
      return Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    const drawFrame = (nowMs: number) => {
      rafId = null;
      if (disposed) return;

      const dt = lastFrameMs > 0 ? Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000)) : 0;
      lastFrameMs = nowMs;

      // 1. Intro progression
      let sFrac = 0;
      const pieceOffsets: Record<string, number> = {};

      if (introDone || prefersReducedMotion) {
        sFrac = 1;
        for (const p of geo.pieces) {
          pieceOffsets[p.spec.id] = 0;
        }
        halfLeftEl.style.display = "none";
        halfRightEl.style.display = "none";
        layersEl.style.clipPath = "none";
      } else if (introStarted) {
        const elapsed = (nowMs - introStartMs) / 1000;
        const T = elapsed - INTRO_HOLD_SECONDS;

        if (T <= 0) {
          sFrac = 0;
          const halfWin = (8.5 / 664 - 8 / 664) * geo.W;
          const X = Math.max(0, geo.W / 2 - halfWin);
          layersEl.style.clipPath = `inset(0 ${X}px 0 ${X}px)`;
          halfLeftEl.style.display = "";
          halfRightEl.style.display = "";
          halfLeftEl.style.transform = "translate3d(0, 0, 0)";
          halfRightEl.style.transform = "translate3d(0, 0, 0)";
          for (const p of geo.pieces) {
            pieceOffsets[p.spec.id] = p.side * p.travel;
          }
        } else {
          sFrac = sampleLut(FACADE_S_TABLE, T * 30);
          const slidePx = sFrac * geo.W;

          if (slidePx > geo.W / 2 + 2) {
            halfLeftEl.style.display = "none";
            halfRightEl.style.display = "none";
            layersEl.style.clipPath = "none";
          } else {
            halfLeftEl.style.display = "";
            halfRightEl.style.display = "";
            halfLeftEl.style.transform = `translate3d(${-slidePx}px, 0, 0)`;
            halfRightEl.style.transform = `translate3d(${slidePx}px, 0, 0)`;
            const halfWin = (8.5 / 664 + sFrac - 8 / 664) * geo.W;
            const X = Math.max(0, geo.W / 2 - halfWin);
            layersEl.style.clipPath = `inset(0 ${X}px 0 ${X}px)`;
          }

          let allLanded = true;
          for (const p of geo.pieces) {
            const pVal = sampleLut(PIECE_P_TABLE, (T + p.lead) * 30);
            if (pVal < 1) allLanded = false;
            pieceOffsets[p.spec.id] = p.side * (1 - pVal) * p.travel;
          }

          if (T >= INTRO_DURATION_SECONDS && allLanded && slidePx > geo.W / 2 + 2) {
            introDone = true;
            halfLeftEl.style.display = "none";
            halfRightEl.style.display = "none";
            layersEl.style.clipPath = "none";
          }
        }
      } else {
        for (const p of geo.pieces) {
          pieceOffsets[p.spec.id] = p.side * p.travel;
        }
      }

      // 2. Scroll spring (omega = 9)
      const targetSp = introDone ? readScrollProgress() : 0;
      let springSettled = true;

      if (prefersReducedMotion) {
        sCur = targetSp;
        vel = 0;
      } else if (introDone) {
        const diff = targetSp - sCur;
        if (Math.abs(diff) < 1e-4 && Math.abs(vel) < 1e-4) {
          sCur = targetSp;
          vel = 0;
        } else {
          const omega = 9;
          const acc = omega * omega * diff - 2 * omega * vel;
          vel += acc * dt;
          sCur += vel * dt;
          if (Math.abs(targetSp - sCur) < 1e-4 && Math.abs(vel) < 1e-4) {
            sCur = targetSp;
            vel = 0;
          } else {
            springSettled = false;
          }
        }
      } else {
        sCur = 0;
        vel = 0;
      }

      // 3. Scroll-driven uniforms
      const k = 113 + sCur * 35;
      const nightAmount = sampleLut(NIGHT_TABLE, k - 113);
      const pan = sampleLut(PAN_TABLE, k - 116);

      if (plateFallbackActive) {
        const uniformRiseY = -0.2 * pan * geo.H;
        dayPlateEl.style.transform = `translate3d(0, ${uniformRiseY}px, 0)`;
        nightPlateEl.style.transform = `translate3d(0, ${uniformRiseY}px, 0)`;
        nightPlateEl.style.opacity = String(nightAmount);
      } else if (renderer) {
        renderer.render(geo, pieceOffsets, pan, nightAmount);
      }

      // Keep running only while intro is playing or spring is still settling
      if ((introStarted && !introDone) || !springSettled) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        lastFrameMs = 0;
      }
    };

    const scheduleFrame = () => {
      if (disposed || rafId !== null) return;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const activatePlateFallback = () => {
      if (disposed || plateFallbackActive) return;
      plateFallbackActive = true;
      worldEl.classList.add("is-active");
      layersEl.style.display = "none";
      halfLeftEl.style.display = "none";
      halfRightEl.style.display = "none";
      introDone = true;
      scheduleFrame();
    };

    // 9-second safety timeout fallback if images fail or stall
    timeoutId = window.setTimeout(() => {
      if (!introStarted && !renderer && !plateFallbackActive) {
        activatePlateFallback();
      }
    }, 9000);

    // Load all 3 street/facade images + wait for fonts before starting intro / WebGL2
    Promise.all([
      loadImage(urls.dayStreet),
      loadImage(urls.nightStreet),
      loadImage(urls.facade),
      document.fonts ? document.fonts.ready : Promise.resolve(),
    ])
      .then(([dayImg, nightImg]) => {
        if (disposed || plateFallbackActive) return;
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
          timeoutId = null;
        }
        geo = computeHeroGeometry(heroEl.clientWidth, heroEl.clientHeight);
        applyStaticGeometry(geo);
        renderer = createStreetRenderer(
          layersEl,
          dayImg,
          nightImg,
          geo,
          window.devicePixelRatio || 1,
          () => {
            if (disposed || plateFallbackActive) return;
            renderer?.dispose();
            try {
              renderer = createCanvasFallbackRenderer(
                layersEl,
                dayImg,
                nightImg,
                geo,
                window.devicePixelRatio || 1
              );
              scheduleFrame();
            } catch {
              activatePlateFallback();
            }
          }
        );
        introStarted = true;
        introStartMs = performance.now();
        lastFrameMs = introStartMs;
        scheduleFrame();
      })
      .catch(() => {
        if (!disposed) {
          activatePlateFallback();
        }
      });

    const handleScroll = () => {
      scheduleFrame();
    };

    const handleResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (disposed) return;
        geo = computeHeroGeometry(heroEl.clientWidth, heroEl.clientHeight);
        applyStaticGeometry(geo);
        scheduleFrame();
      }, 120);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      renderer?.dispose();
    };
  }, []);

  return (
    <div ref={trackRef} className="nv-track">
      <main ref={heroRef} className="nv-hero">
        <div ref={worldRef} className="nv-world" aria-hidden="true">
          <img ref={dayPlateRef} alt="" crossOrigin="anonymous" />
          <img ref={nightPlateRef} alt="" crossOrigin="anonymous" style={{ opacity: 0 }} />
        </div>

        <div ref={layersRef} id="layers" className="nv-layers" aria-hidden="true" />

        <div ref={halfLeftRef} className="nv-half l" aria-hidden="true">
          <img ref={facadeLeftImgRef} alt="" crossOrigin="anonymous" />
        </div>

        <div ref={halfRightRef} className="nv-half r" aria-hidden="true">
          <img ref={facadeRightImgRef} alt="" crossOrigin="anonymous" />
        </div>

        <NocheVivaNav />
      </main>
    </div>
  );
}
