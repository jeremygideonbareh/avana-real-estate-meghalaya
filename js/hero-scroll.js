/**
 * Avana Real Estate — Hero Multi-Layer Scroll Choreography (inspired by FIND Real Estate)
 * Uses Lenis smooth scroll + GSAP 3.12 ScrollTrigger + responsive matchMedia.
 */
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

let lenisInstance = null;
let horizontalTween = null;

export function getLenis() {
  return lenisInstance;
}

export function scrollToTarget(selector) {
  const el = typeof selector === "string" ? document.querySelector(selector) : selector;
  if (!el) return;
  if (lenisInstance) {
    lenisInstance.scrollTo(el, { offset: -24, duration: 1.15 });
  } else {
    el.scrollIntoView({ behavior: "smooth" });
  }
}

export function initPreloader(onReady) {
  const preloader = document.getElementById("preloader");
  const counterEl = document.getElementById("preloader-count");
  const barEl = document.getElementById("preloader-bar");
  if (!preloader) {
    if (onReady) onReady();
    return;
  }

  let finished = false;
  const startTime = performance.now();

  const state = { pct: 0 };
  gsap.to(state, {
    pct: 94,
    duration: 0.35,
    ease: "power2.out",
    onUpdate: () => {
      const val = Math.round(state.pct);
      if (counterEl) counterEl.textContent = `${String(val).padStart(2, "0")}%`;
      if (barEl) barEl.style.transform = `scaleX(${val / 100})`;
    }
  });

  function completePreloader() {
    if (finished) return;
    finished = true;
    const elapsed = performance.now() - startTime;
    const minWait = Math.max(0, 140 - elapsed);
    setTimeout(() => {
      gsap.to(state, {
        pct: 100,
        duration: 0.14,
        ease: "power2.out",
        onUpdate: () => {
          const val = Math.round(state.pct);
          if (counterEl) counterEl.textContent = `${String(val).padStart(2, "0")}%`;
          if (barEl) barEl.style.transform = `scaleX(${val / 100})`;
        },
        onComplete: () => {
          gsap.to(preloader, {
            yPercent: -100,
            duration: 0.35,
            ease: "power4.inOut",
            onComplete: () => {
              preloader.style.display = "none";
              document.body.classList.remove("is-loading");
              if (onReady) onReady();
            }
          });
        }
      });
    }, minWait);
  }

  const criticalImgs = Array.from(document.querySelectorAll("[data-hero-preload]"));
  const imgPromises = criticalImgs.map(
    (img) =>
      new Promise((resolve) => {
        if (img.complete) return resolve();
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      })
  );

  Promise.race([
    Promise.all(imgPromises),
    new Promise((resolve) => setTimeout(resolve, 900))
  ]).then(completePreloader);
}

export function initSmoothScrollAndHero() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Initialize Lenis smooth scroll (skip inertia smoothing only if reduced motion requested)
  if (!prefersReduced) {
    lenisInstance = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95
    });

    lenisInstance.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => {
      lenisInstance.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  // Smart header & FAB visibility on scroll
  const header = document.getElementById("site-header");
  const waFab = document.querySelector(".wa-fab");
  let lastY = 0;

  const syncScrollChrome = () => {
    const y = window.scrollY || window.pageYOffset;
    if (header) {
      header.classList.toggle("is-scrolled", y > 80);
      const heroRunway = document.querySelector(".hero-runway");
      const heroEnd = heroRunway ? heroRunway.offsetTop + heroRunway.offsetHeight * 0.72 : 1400;

      if (y > 160 && y < heroEnd && y > lastY) {
        header.classList.add("is-hidden");
      } else if (y < lastY - 8 || y <= 140 || y >= heroEnd) {
        header.classList.remove("is-hidden");
      }
    }
    if (waFab) {
      waFab.classList.toggle("is-visible", y > 260);
    }
    lastY = y;
  };

  window.addEventListener("scroll", syncScrollChrome, { passive: true });
  syncScrollChrome();

  // Intro entrance animation for hero copy
  const heroTitleLines = document.querySelectorAll(".hero-title-word");
  const heroSub = document.querySelector(".hero-subtitle");
  const heroCta = document.querySelector(".hero-cta-row");
  if (!prefersReduced) {
    gsap.fromTo(
      heroTitleLines,
      { yPercent: 110, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.9, stagger: 0.07, ease: "power4.out", delay: 0.05 }
    );
    gsap.fromTo(
      [heroSub, heroCta],
      { y: 20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.8, stagger: 0.09, ease: "power3.out", delay: 0.25 }
    );
  }

  // Subtle pointer depth parallax on desktop hero house
  const heroStage = document.querySelector(".hero-stage");
  const heroHouseInner = document.querySelector(".hero-house-parallax");
  if (heroStage && heroHouseInner && !prefersReduced && window.matchMedia("(pointer: fine)").matches) {
    const xTo = gsap.quickTo(heroHouseInner, "x", { duration: 0.8, ease: "power3.out" });
    const yTo = gsap.quickTo(heroHouseInner, "y", { duration: 0.8, ease: "power3.out" });
    heroStage.addEventListener("pointermove", (e) => {
      const rx = (e.clientX / window.innerWidth - 0.5) * -16;
      const ry = (e.clientY / window.innerHeight - 0.5) * -9;
      xTo(rx);
      yTo(ry);
    });
  }

  // Scroll Animation #1: Exact FIND-style 4-Stage Sticky Multi-Layer Hero Parallax
  // Uses native CSS position: sticky on .hero-stage inside .hero-runway so it NEVER collapses on any viewport/OS setting.
  const isDesktopHero = window.innerWidth >= 768;
  const tl = gsap.timeline({
    scrollTrigger: {
      id: "hero-sticky-scroll",
      trigger: ".hero-runway",
      start: "top top",
      end: "bottom bottom",
      scrub: 0.55,
      invalidateOnRefresh: true
    }
  });

  // Stage 1 (0 -> 0.28): Hero copy lifts away, clouds part outward, real Assam-type Shillong house rises & zooms
  gsap.set(".hero-house-wrap", { xPercent: -50 });
  tl.to(".hero-content", { y: -72, opacity: 0, ease: "power2.in", duration: 0.22 }, 0)
    .to(".hero-scroll-cue", { opacity: 0, y: 12, duration: 0.14 }, 0)
    .to(".hero-sky-img", { scale: 1.12, yPercent: -3, ease: "none", duration: 1 }, 0)
    .to(".hero-cloud-left", { xPercent: -36, yPercent: -8, opacity: 0.35, ease: "none", duration: 0.78 }, 0)
    .to(".hero-cloud-right", { xPercent: 36, yPercent: -6, opacity: 0.35, ease: "none", duration: 0.78 }, 0)
    .to(
      ".hero-house-wrap",
      {
        xPercent: -50,
        scale: isDesktopHero ? 1.32 : 1.22,
        yPercent: isDesktopHero ? -9 : -5,
        ease: "power1.inOut",
        duration: 0.85
      },
      0
    )

    // Stage 2 (0.18 -> 0.52): Crisp outlined "AVANA REAL ESTATE" SVG wordmark emerges across the house
    .fromTo(
      ".hero-wordmark-outline",
      { opacity: 0, scale: 0.92 },
      { opacity: 1, scale: 1, ease: "power2.out", duration: 0.28 },
      0.18
    )

    // Stage 3 (0.46 -> 0.78): Photo-masked "AVANA REAL ESTATE" composite fills in over sky & mist
    .fromTo(
      ".hero-wordmark-composite",
      { opacity: 0, scale: 0.96 },
      { opacity: 1, scale: 1.03, ease: "power2.inOut", duration: 0.28 },
      0.46
    )
    .to(".hero-house-wrap", { opacity: 0.16, duration: 0.26 }, 0.5)

    // Stage 4 (0.72 -> 1.0): Valley mist rises cleanly to dissolve into #why-avana
    .fromTo(
      ".hero-mist",
      { yPercent: 56, opacity: 0.2 },
      { yPercent: -2, opacity: 1, ease: "power1.inOut", duration: 0.28 },
      0.72
    )
    .to(".hero-wordmark-outline, .hero-wordmark-composite", { opacity: 0, yPercent: -10, duration: 0.22 }, 0.78);
}

export function initEditorialReveal() {
  const lines = gsap.utils.toArray(".manifesto-line");
  if (!lines.length) return;

  // Scroll Animation #3A: Editorial line-by-line scroll-scrubbed opacity reveal
  lines.forEach((line) => {
    gsap.fromTo(
      line,
      { opacity: 0.18, y: 18 },
      {
        opacity: 1,
        y: 0,
        ease: "none",
        scrollTrigger: {
          trigger: line,
          start: "top 86%",
          end: "top 48%",
          scrub: 0.6
        }
      }
    );
  });
}

export function initTrendingHorizontalScroll() {
  const wrap = document.getElementById("trending-pin-wrap");
  const track = document.getElementById("trending-track");
  if (!wrap || !track) return;

  if (horizontalTween) {
    horizontalTween.scrollTrigger?.kill();
    horizontalTween.kill();
    horizontalTween = null;
  }

  // Scroll Animation #3B: Desktop pinned horizontal corridor gallery (mobile uses native swipe track)
  const mm = gsap.matchMedia();
  mm.add("(min-width: 1024px)", () => {
    const getDistance = () => Math.max(0, track.scrollWidth - window.innerWidth + 80);
    horizontalTween = gsap.to(track, {
      x: () => -getDistance(),
      ease: "none",
      scrollTrigger: {
        id: "trending-horizontal",
        trigger: wrap,
        start: "top top",
        end: () => `+=${getDistance()}`,
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        anticipatePin: 1
      }
    });
  });
}

export function refreshScrollTriggers() {
  ScrollTrigger.refresh();
}
