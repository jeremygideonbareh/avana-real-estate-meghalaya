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
    lenisInstance.scrollTo(el, { offset: -24, duration: 1.25 });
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
    pct: 92,
    duration: 0.9,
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
    const minWait = Math.max(0, 480 - elapsed);
    setTimeout(() => {
      gsap.to(state, {
        pct: 100,
        duration: 0.25,
        ease: "power2.out",
        onUpdate: () => {
          const val = Math.round(state.pct);
          if (counterEl) counterEl.textContent = `${String(val).padStart(2, "0")}%`;
          if (barEl) barEl.style.transform = `scaleX(${val / 100})`;
        },
        onComplete: () => {
          gsap.to(preloader, {
            yPercent: -100,
            duration: 0.85,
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
    new Promise((resolve) => setTimeout(resolve, 1600))
  ]).then(completePreloader);
}

export function initSmoothScrollAndHero() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Initialize Lenis smooth scroll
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

  // Smart header show/hide on scroll direction (like FIND Real Estate)
  const header = document.getElementById("site-header");
  let lastY = 0;
  window.addEventListener(
    "scroll",
    () => {
      if (!header) return;
      const y = window.scrollY || window.pageYOffset;
      if (y > 90) {
        header.classList.add("is-scrolled");
      } else {
        header.classList.remove("is-scrolled");
      }

      const heroRunway = document.querySelector(".hero-runway");
      const heroEnd = heroRunway ? heroRunway.offsetTop + heroRunway.offsetHeight * 0.68 : 1400;

      if (y > 160 && y < heroEnd && y > lastY) {
        header.classList.add("is-hidden");
      } else if (y < lastY - 8 || y <= 140 || y >= heroEnd) {
        header.classList.remove("is-hidden");
      }
      lastY = y;
    },
    { passive: true }
  );

  // Intro entrance animation for hero copy
  const heroTitleLines = document.querySelectorAll(".hero-title-word");
  const heroSub = document.querySelector(".hero-subtitle");
  const heroCta = document.querySelector(".hero-cta-row");
  if (!prefersReduced) {
    gsap.fromTo(
      heroTitleLines,
      { yPercent: 110, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.95, stagger: 0.08, ease: "power4.out", delay: 0.1 }
    );
    gsap.fromTo(
      [heroSub, heroCta],
      { y: 22, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.85, stagger: 0.1, ease: "power3.out", delay: 0.3 }
    );
  }

  // Subtle pointer depth parallax on desktop hero house
  const heroStage = document.querySelector(".hero-stage");
  const heroHouseInner = document.querySelector(".hero-house-parallax");
  if (heroStage && heroHouseInner && !prefersReduced && window.matchMedia("(pointer: fine)").matches) {
    const xTo = gsap.quickTo(heroHouseInner, "x", { duration: 0.8, ease: "power3.out" });
    const yTo = gsap.quickTo(heroHouseInner, "y", { duration: 0.8, ease: "power3.out" });
    heroStage.addEventListener("pointermove", (e) => {
      const rx = (e.clientX / window.innerWidth - 0.5) * -18;
      const ry = (e.clientY / window.innerHeight - 0.5) * -10;
      xTo(rx);
      yTo(ry);
    });
  }

  if (prefersReduced) return;

  // Scroll Animation #1: Exact FIND-style 4-Stage Pinned Multi-Layer Hero Parallax
  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: "(min-width: 768px)",
      isMobile: "(max-width: 767px)"
    },
    (context) => {
      const { isDesktop } = context.conditions;
      const scrollDistance = isDesktop ? "+=2300" : "+=1350";

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: ".hero-runway",
          start: "top top",
          end: scrollDistance,
          pin: ".hero-stage",
          scrub: 0.85,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });

      // Stage 1 (0 -> 0.30): Hero copy lifts away, clouds part outward, Shillong villa rises & zooms
      tl.to(".hero-content", { y: -64, opacity: 0, ease: "power2.in", duration: 0.25 }, 0)
        .to(".hero-scroll-cue", { opacity: 0, y: 12, duration: 0.16 }, 0)
        .to(".hero-sky-img", { scale: 1.09, yPercent: -3, ease: "none", duration: 1 }, 0)
        .to(".hero-cloud-left", { xPercent: -26, yPercent: -8, opacity: 0.45, ease: "none", duration: 0.75 }, 0)
        .to(".hero-cloud-right", { xPercent: 26, yPercent: -6, opacity: 0.45, ease: "none", duration: 0.75 }, 0)
        .to(
          ".hero-house-wrap",
          {
            scale: isDesktop ? 1.24 : 1.18,
            yPercent: isDesktop ? -9 : -5,
            ease: "power1.inOut",
            duration: 0.85
          },
          0
        )

        // Stage 2 (0.20 -> 0.56): Crisp outlined "AVANA REAL ESTATE" SVG wordmark emerges across the house
        .fromTo(
          ".hero-wordmark-outline",
          { opacity: 0, scale: 0.94 },
          { opacity: 1, scale: 1, ease: "power2.out", duration: 0.28 },
          0.2
        )

        // Stage 3 (0.48 -> 0.78): Photo-masked "AVANA REAL ESTATE" composite fills in over sky & mist
        .fromTo(
          ".hero-wordmark-composite",
          { opacity: 0, scale: 0.96 },
          { opacity: 1, scale: 1.02, ease: "power2.inOut", duration: 0.28 },
          0.48
        )
        .to(".hero-house-wrap", { opacity: 0.38, duration: 0.26 }, 0.54)

        // Stage 4 (0.68 -> 1.0): Valley mist rises cleanly to dissolve into #why-avana
        .fromTo(
          ".hero-mist",
          { yPercent: 52, opacity: 0.2 },
          { yPercent: 0, opacity: 1, ease: "power1.inOut", duration: 0.32 },
          0.68
        )
        .to(".hero-wordmark-outline, .hero-wordmark-composite", { opacity: 0, yPercent: -10, duration: 0.22 }, 0.78);
    }
  );
}

export function initEditorialReveal() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lines = gsap.utils.toArray(".manifesto-line");
  if (!lines.length || prefersReduced) {
    lines.forEach((l) => (l.style.opacity = "1"));
    return;
  }

  // Scroll Animation #3A: Editorial line-by-line scroll-scrubbed opacity reveal
  lines.forEach((line) => {
    gsap.fromTo(
      line,
      { opacity: 0.16, y: 18 },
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
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wrap = document.getElementById("trending-pin-wrap");
  const track = document.getElementById("trending-track");
  if (!wrap || !track) return;

  if (horizontalTween) {
    horizontalTween.scrollTrigger?.kill();
    horizontalTween.kill();
    horizontalTween = null;
  }

  if (prefersReduced) return;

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
