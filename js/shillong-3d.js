/**
 * Avana Real Estate Meghalaya — Adaptive Cycles Day / Night 3D Heritage Showcase
 * - Streams poster first via IntersectionObserver (rootMargin: 800px) so initial Hero paint is instant.
 * - Desktop loads 32 Cycles volumetric frames for active mode; Mobile loads 16 evenly spaced frames (~0.9 MB).
 * - Opposite lighting mode (Night) loads lazily on toggle and crossfades smoothly at the exact current camera frame.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const TOTAL_FRAMES = 32;
const POSTERS = {
  day: "./assets/cycles/poster-day.webp",
  night: "./assets/cycles/poster-night.webp"
};
const FRAME_URL = (mode, zeroIdx) =>
  `./assets/cycles/${mode}/frame_${String(zeroIdx + 1).padStart(2, "0")}.webp`;

export function initShillong3D() {
  const section = document.getElementById("villa-3d");
  const stage = document.getElementById("villa-3d-stage");
  const canvas = document.getElementById("shillong-3d-canvas");
  if (!section || !stage || !canvas) return;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const beats = Array.from(stage.querySelectorAll(".villa-beat"));
  const timeBtns = Array.from(stage.querySelectorAll(".time-btn[data-time]"));
  const statusEl = document.getElementById("villa-3d-status");

  const posters = { day: null, night: null };
  const banks = {
    day: new Array(TOTAL_FRAMES),
    night: new Array(TOTAL_FRAMES)
  };
  const startedLoad = { day: false, night: false };

  let activeMode = "day";
  let prevMode = null;
  let crossfade = 1.0;
  let fadeRaf = null;

  let targetProgress = 0;
  let currentProgress = 0;
  let scrubRaf = null;
  let sequencePrimed = false;

  function syncCanvasSize() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    drawCurrentView();
  }

  function drawCoverLayer(img, alpha, focusX, focusY) {
    if (!img || !img.complete || !img.naturalWidth || alpha <= 0.005) return false;
    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * focusX;
    const dy = (ch - dh) * focusY;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return true;
  }

  function getImageForFrame(mode, targetIdx) {
    const bank = banks[mode];
    if (bank[targetIdx]?.complete && bank[targetIdx]?.naturalWidth) {
      return bank[targetIdx];
    }
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const prev = targetIdx - offset;
      if (prev >= 0 && bank[prev]?.complete && bank[prev]?.naturalWidth) return bank[prev];
      const next = targetIdx + offset;
      if (next < TOTAL_FRAMES && bank[next]?.complete && bank[next]?.naturalWidth) return bank[next];
    }
    const p = posters[mode];
    if (p?.complete && p?.naturalWidth) return p;
    return null;
  }

  function updateBeats(progress) {
    if (!beats.length) return;
    const activeIdx = progress < 0.34 ? 0 : progress < 0.68 ? 1 : 2;
    beats.forEach((b, i) => b.classList.toggle("is-active", i === activeIdx));
  }

  function drawCurrentView() {
    const cw = canvas.width;
    const ch = canvas.height;
    if (!cw || !ch) return;

    const isMobile = window.innerWidth < 768;
    const focusX = isMobile ? 0.48 : 0.5;
    const focusY = isMobile ? 0.46 : 0.52;
    const idx = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(currentProgress * (TOTAL_FRAMES - 1))));

    ctx.fillStyle = activeMode === "night" ? "#0b1116" : "#cfdbe2";
    ctx.fillRect(0, 0, cw, ch);

    if (prevMode && crossfade < 1.0) {
      const prevImg = getImageForFrame(prevMode, idx);
      drawCoverLayer(prevImg, 1.0, focusX, focusY);
    }

    const activeImg = getImageForFrame(activeMode, idx);
    drawCoverLayer(activeImg, crossfade, focusX, focusY);
  }

  function loadPoster(mode) {
    if (posters[mode]) return;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => drawCurrentView();
    img.src = POSTERS[mode];
    posters[mode] = img;
  }

  function loadFrame(mode, zeroIdx) {
    const bank = banks[mode];
    if (bank[zeroIdx]) return;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const curIdx = Math.round(currentProgress * (TOTAL_FRAMES - 1));
      if (mode === activeMode && Math.abs(zeroIdx - curIdx) <= 2) {
        drawCurrentView();
      }
    };
    img.src = FRAME_URL(mode, zeroIdx);
    bank[zeroIdx] = img;
  }

  function ensureModeFrames(mode) {
    loadPoster(mode);
    if (startedLoad[mode]) return;
    startedLoad[mode] = true;

    const isMobile = window.innerWidth < 768;
    const step = isMobile ? 2 : 1; // Mobile streams 16 crisp frames (~0.9 MB); Desktop streams all 32
    const priorityIndices = [0, 12, 16, 24, 31];

    priorityIndices.forEach((i) => loadFrame(mode, i));
    requestAnimationFrame(() => {
      for (let i = 0; i < TOTAL_FRAMES; i += step) {
        loadFrame(mode, i);
      }
      loadFrame(mode, TOTAL_FRAMES - 1);
    });
  }

  function runCrossfade() {
    if (fadeRaf) cancelAnimationFrame(fadeRaf);
    const t0 = performance.now();
    const dur = 320;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      crossfade = p * (2 - p); // ease-out quad
      drawCurrentView();
      if (p < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        crossfade = 1.0;
        prevMode = null;
        fadeRaf = null;
      }
    };
    fadeRaf = requestAnimationFrame(step);
  }

  function startSmoothScrub() {
    if (scrubRaf) return;
    const tick = () => {
      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) > 0.0005) {
        currentProgress += diff * 0.16;
        updateBeats(currentProgress);
        drawCurrentView();
        scrubRaf = requestAnimationFrame(tick);
      } else {
        currentProgress = targetProgress;
        updateBeats(currentProgress);
        drawCurrentView();
        scrubRaf = null;
      }
    };
    scrubRaf = requestAnimationFrame(tick);
  }

  // Defer sequence downloads until user scrolls within 800px of #villa-3d so Hero paints with zero bandwidth competition
  function primeDaySequence() {
    if (sequencePrimed) return;
    sequencePrimed = true;
    ensureModeFrames("day");
  }

  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          primeDaySequence();
          io.disconnect();
        }
      },
      { rootMargin: "800px 0px" }
    );
    io.observe(section);
  } else {
    primeDaySequence();
  }

  // Always load lightweight Day poster fallback immediately for instant frame availability
  loadPoster("day");

  // Day / Night toggle handler — streams Night frames lazily on first click
  timeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-time") || "day";
      if (next === activeMode) return;

      prevMode = activeMode;
      activeMode = next;
      crossfade = 0.08;
      stage.setAttribute("data-mood", next);

      timeBtns.forEach((b) => {
        const isOn = b === btn;
        b.classList.toggle("is-active", isOn);
        b.setAttribute("aria-pressed", String(isOn));
      });

      if (statusEl) {
        statusEl.textContent =
          next === "night" ? "Cycles Night Moonbeams · Scroll to Orbit" : "Cycles Day Sun Rays · Scroll to Orbit";
      }

      ensureModeFrames(next);
      runCrossfade();
    });
  });

  // ScrollTrigger maps pinned scroll through #villa-3d directly to Cycles progression & Beats 01->03
  ScrollTrigger.create({
    id: "villa-3d-scrub",
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      primeDaySequence();
      targetProgress = self.progress;
      startSmoothScrub();
    }
  });

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(syncCanvasSize).observe(stage);
  }
  window.addEventListener("resize", syncCanvasSize, { passive: true });
  syncCanvasSize();
}
