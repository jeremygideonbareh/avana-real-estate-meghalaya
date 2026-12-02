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

    track.querySelectorAll(".loc-media img").forEach((img) => {
      gsap.fromTo(
        img,
        { scale: 1.08, xPercent: -5 },
        {
          scale: 1.08,
          xPercent: 5,
          ease: "none",
          scrollTrigger: {
            trigger: img.closest(".loc-card"),
            containerAnimation: horizontalTween,
            start: "left right",
            end: "right left",
            scrub: true
          }
        }
      );
    });
  });
}

export function initGlobalScrollProgress() {
  const bar = document.getElementById("scroll-progress-bar");
  if (!bar || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  gsap.to(bar, {
    scaleX: 1,
    ease: "none",
    scrollTrigger: {
      id: "global-progress",
      trigger: document.documentElement,
      start: "top top",
      end: "bottom bottom",
      scrub: true
    }
  });
}

export function initPropertyStoryShowcase({ onInspectProperty, onFilterShowcase, onOrbitProgress } = {}) {
  const section = document.getElementById("showcase");
  const runway = section?.querySelector(".showcase-runway");
  const portal = section?.querySelector(".showcase-portal");
  if (!section || !runway || !portal) return;

  const tabs = Array.from(section.querySelectorAll(".story-tab[data-story-idx]"));
  const slides = Array.from(section.querySelectorAll(".story-slide[data-story-idx]"));
  const photos = Array.from(section.querySelectorAll(".story-photo-card[data-story-photo]"));
  const ghostNum = document.getElementById("story-ghost-num");
  const progressFill = section.querySelector(".story-progress-fill");
  const marqueeTrack = section.querySelector(".story-marquee-track");

  let currentChapter = 0;
  function setChapterActive(idx) {
    if (idx === currentChapter && tabs[idx]?.classList.contains("is-active")) return;
    currentChapter = idx;
    tabs.forEach((t, i) => {
      const on = i === idx;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
    });
    slides.forEach((s, i) => s.classList.toggle("is-active", i === idx));
    photos.forEach((p, i) => p.classList.toggle("is-active", i === idx));
    if (ghostNum) {
      ghostNum.textContent = String(idx + 1).padStart(2, "0");
    }
  }

  // Click handlers for property inspect & filter buttons
  section.addEventListener("click", (e) => {
    const inspectBtn = e.target.closest("[data-story-inspect]");
    if (inspectBtn) {
      onInspectProperty?.(inspectBtn.getAttribute("data-story-inspect"));
      return;
    }
    const filterBtn = e.target.closest("[data-story-filter-val]");
    if (filterBtn) {
      onFilterShowcase?.(
        filterBtn.getAttribute("data-story-filter-type"),
        filterBtn.getAttribute("data-story-filter-val")
      );
      return;
    }
    const tabBtn = e.target.closest(".story-tab[data-story-idx]");
    if (tabBtn) {
      const idx = Number(tabBtn.getAttribute("data-story-idx") || 0);
      const stops = [0.03, 0.34, 0.63, 0.92];
      const maxScroll = Math.max(1, runway.offsetHeight - window.innerHeight);
      const runwayTop = runway.getBoundingClientRect().top + (window.scrollY || window.pageYOffset);
      const targetY = runwayTop + maxScroll * (stops[idx] ?? 0);
      if (lenisInstance) {
        lenisInstance.scrollTo(targetY, { duration: 1.05 });
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    }
  });

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setChapterActive(0);
    onOrbitProgress?.(0.25);
    return;
  }

  // Portal Scale/Radius Section-to-Section Bridge Transitions
  gsap.fromTo(
    portal,
    { scale: 0.93, borderRadius: "34px", y: 28 },
    {
      scale: 1,
      borderRadius: "0px",
      y: 0,
      ease: "none",
      scrollTrigger: {
        id: "showcase-portal-in",
        trigger: section,
        start: "top 96%",
        end: "top 8%",
        scrub: 0.6
      }
    }
  );

  gsap.to(portal, {
    scale: 0.94,
    borderRadius: "32px",
    y: -20,
    ease: "none",
    immediateRender: false,
    scrollTrigger: {
      id: "showcase-portal-out",
      trigger: section,
      start: "bottom 96%",
      end: "bottom 12%",
      scrub: 0.6
    }
  });

  // Initial visible state for chapter 0
  if (slides.length) {
    gsap.set(slides[0], { opacity: 1, y: 0 });
    gsap.set(slides.slice(1), { opacity: 0, y: 36 });
  }
  if (photos.length) {
    gsap.set(photos[0], { clipPath: "inset(0% 0% 0% 0%)", y: 0 });
    gsap.set(photos.slice(1), { clipPath: "inset(100% 0% 0% 0%)", y: 24 });
  }

  // Master 4-Chapter Scrubbed Timeline synchronized with 3D Cycles Orbit
  const storyTl = gsap.timeline({
    scrollTrigger: {
      id: "property-story-scroll",
      trigger: runway,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.6,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const p = self.progress;
        onOrbitProgress?.(p);
        const idx = p < 0.23 ? 0 : p < 0.51 ? 1 : p < 0.79 ? 2 : 3;
        setChapterActive(idx);
      }
    }
  });

  if (progressFill) {
    storyTl.to(progressFill, { scaleX: 1, ease: "none", duration: 1 }, 0);
  }
  if (marqueeTrack) {
    storyTl.to(marqueeTrack, { xPercent: -20, ease: "none", duration: 1 }, 0);
  }

  const transitionPoints = [0.20, 0.48, 0.76];
  transitionPoints.forEach((pos, idx) => {
    const outSlide = slides[idx];
    const inSlide = slides[idx + 1];
    const inPhoto = photos[idx + 1];
    const inPhotoImg = inPhoto?.querySelector("img");

    if (outSlide) {
      storyTl.to(outSlide, { y: -30, opacity: 0, duration: 0.16, ease: "power2.in" }, pos);
    }
    if (inSlide) {
      storyTl.fromTo(
        inSlide,
        { y: 36, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.2, ease: "power3.out" },
        pos + 0.05
      );
    }
    if (inPhoto) {
      storyTl.fromTo(
        inPhoto,
        { clipPath: "inset(100% 0% 0% 0%)", y: 24 },
        { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 0.22, ease: "power3.inOut" },
        pos + 0.02
      );
    }
    if (inPhotoImg) {
      storyTl.fromTo(
        inPhotoImg,
        { scale: 1.14 },
        { scale: 1, duration: 0.24, ease: "power2.out" },
        pos + 0.02
      );
    }
  });

  onOrbitProgress?.(0);
}

export function initSectionChoreography() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // 1. Manifesto metrics wave reveal + animated counters
  const metricCards = gsap.utils.toArray(".manifesto-metrics .bezel-outer");
  if (metricCards.length) {
    gsap.fromTo(
      metricCards,
      { y: 28, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.7,
        stagger: 0.1,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".manifesto-metrics",
          start: "top 86%",
          once: true
        }
      }
    );

    document.querySelectorAll(".metric-val").forEach((el) => {
      const raw = el.textContent.trim();
      const match = raw.match(/^([\d,]+)(.*)$/);
      if (!match) return;
      const targetVal = Number(match[1].replace(/,/g, ""));
      const suffix = match[2] || "";
      const counter = { val: 0 };
      gsap.to(counter, {
        val: targetVal,
        duration: 1.25,
        ease: "power2.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true
        },
        onUpdate: () => {
          el.textContent = `${Math.round(counter.val).toLocaleString("en-US")}${suffix}`;
        }
      });
    });
  }

  // 2. Trending header reveal
  const trendingHeader = document.querySelector(".trending-header");
  if (trendingHeader) {
    gsap.fromTo(
      trendingHeader.children,
      { y: 22, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.75,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "#trending",
          start: "top 82%",
          once: true
        }
      }
    );
  }

  // 3. Properties header + filter dock reveal
  const propIntro = document.querySelectorAll("#properties .eyebrow-pill, #properties .section-heading, #properties .section-lead, #properties .filter-dock");
  if (propIntro.length) {
    gsap.fromTo(
      propIntro,
      { y: 24, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.65,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: "#properties",
          start: "top 82%",
          once: true
        }
      }
    );
  }

  // 4. Concierge split panels + 4-step process cards
  const conciergeCols = gsap.utils.toArray(".concierge-grid > .bezel-outer");
  if (conciergeCols.length === 2) {
    gsap.fromTo(
      conciergeCols[0],
      { x: -28, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        duration: 0.75,
        ease: "power3.out",
        scrollTrigger: { trigger: ".concierge-grid", start: "top 84%", once: true }
      }
    );
    gsap.fromTo(
      conciergeCols[1],
      { x: 28, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        duration: 0.75,
        ease: "power3.out",
        delay: 0.08,
        scrollTrigger: { trigger: ".concierge-grid", start: "top 84%", once: true }
      }
    );
  }

  const processCards = gsap.utils.toArray(".process-grid .bezel-outer");
  if (processCards.length) {
    gsap.fromTo(
      processCards,
      { y: 24, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.65,
        stagger: 0.09,
        ease: "power3.out",
        scrollTrigger: { trigger: ".process-grid", start: "top 86%", once: true }
      }
    );
  }

  // 5. Footer reveal
  const footerCols = gsap.utils.toArray(".footer-grid > div");
  if (footerCols.length) {
    gsap.fromTo(
      footerCols,
      { y: 22, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.65,
        stagger: 0.1,
        ease: "power3.out",
        scrollTrigger: { trigger: ".site-footer", start: "top 88%", once: true }
      }
    );
  }
}

export function refreshScrollTriggers() {
  ScrollTrigger.refresh();
}
