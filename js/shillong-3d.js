/**
 * Avana Real Estate Meghalaya — Photorealistic Blender Cycles 3D Showcase
 * Renders the 48-frame GPU ray-traced Shillong Assam-type heritage villa flythrough
 * (scroll-scrubbed via GSAP ScrollTrigger) + 1600x900 Morning / Golden / Dusk lighting studies.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const TOTAL_FRAMES = 48;
const FRAME_URL = (idx) => `./assets/cycles/frames/frame_${String(idx).padStart(2, "0")}.webp`;
const STILL_URLS = {
  morning: "./assets/cycles/still-morning.webp",
  golden: "./assets/cycles/still-golden.webp",
  dusk: "./assets/cycles/still-dusk.webp"
};

export function initShillong3D() {
  const section = document.getElementById("villa-3d");
  const stage = document.getElementById("villa-3d-stage");
  const canvas = document.getElementById("shillong-3d-canvas");
  if (!section || !stage || !canvas) return;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const beats = Array.from(stage.querySelectorAll(".villa-beat"));
  const moodBtns = Array.from(stage.querySelectorAll(".mood-btn[data-mood]"));

  const frames = new Array(TOTAL_FRAMES);
  const stills = {};
  let activeMode = "flythrough"; // "flythrough" | "morning" | "golden" | "dusk"
  let targetProgress = 0;
  let currentProgress = 0;
  let rafId = null;

  // Responsive canvas DPR sizing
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

  // Draw any loaded HTMLImageElement using crisp object-fit: cover math
  function drawCoverImage(img, focusX = 0.5, focusY = 0.52) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    const cw = canvas.width;
    const ch = canvas.height;
    if (!cw || !ch) return false;

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * focusX;
    const dy = (ch - dh) * focusY;

    ctx.fillStyle = activeMode === "dusk" ? "#0d1512" : "#dbe7ec";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  function findNearestLoadedFrame(targetIdx) {
    if (frames[targetIdx]?.complete && frames[targetIdx]?.naturalWidth) {
      return frames[targetIdx];
    }
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const prev = targetIdx - offset;
      if (prev >= 0 && frames[prev]?.complete && frames[prev]?.naturalWidth) {
        return frames[prev];
      }
      const next = targetIdx + offset;
      if (next < TOTAL_FRAMES && frames[next]?.complete && frames[next]?.naturalWidth) {
        return frames[next];
      }
    }
    return stills.golden?.complete ? stills.golden : null;
  }

  function updateBeats(progress) {
    if (!beats.length) return;
    const activeIdx = progress < 0.34 ? 0 : progress < 0.68 ? 1 : 2;
    beats.forEach((b, i) => b.classList.toggle("is-active", i === activeIdx));
  }

  function drawCurrentView() {
    const isMobile = window.innerWidth < 768;
    const focusX = isMobile ? 0.48 : 0.5;
    const focusY = isMobile ? 0.46 : 0.52;

    if (activeMode === "flythrough") {
      const idx = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(currentProgress * (TOTAL_FRAMES - 1))));
      const img = findNearestLoadedFrame(idx);
      if (img) {
        drawCoverImage(img, focusX, focusY);
      }
    } else {
      const img = stills[activeMode] || findNearestLoadedFrame(20);
      if (img) {
        // Subtle parallax drift while inspecting high-res lighting study stills
        const shiftX = focusX + (currentProgress - 0.5) * 0.08;
        drawCoverImage(img, Math.max(0.25, Math.min(0.75, shiftX)), focusY);
      }
    }
  }

  function startSmoothLoop() {
    if (rafId) return;
    const tick = () => {
      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) > 0.0005) {
        currentProgress += diff * 0.16;
        updateBeats(currentProgress);
        drawCurrentView();
        rafId = requestAnimationFrame(tick);
      } else {
        currentProgress = targetProgress;
        updateBeats(currentProgress);
        drawCurrentView();
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  // Preload 1600x900 stills first, plus frame 1 & key milestones for instant first paint, then fill remaining frames
  Object.entries(STILL_URLS).forEach(([key, url]) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (activeMode === key || !frames[0]?.complete) drawCurrentView();
    };
    img.src = url;
    stills[key] = img;
  });

  function loadFrameIndex(zeroIdx) {
    if (frames[zeroIdx]) return;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const curIdx = Math.round(currentProgress * (TOTAL_FRAMES - 1));
      if (zeroIdx === 0 || Math.abs(zeroIdx - curIdx) <= 2) {
        drawCurrentView();
      }
    };
    img.src = FRAME_URL(zeroIdx + 1);
    frames[zeroIdx] = img;
  }

  // Priority load: frame 1, evenly spaced coarse preview frames, then fill in parallel
  loadFrameIndex(0);
  [12, 24, 36, 47].forEach(loadFrameIndex);
  requestAnimationFrame(() => {
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      loadFrameIndex(i);
    }
  });

  // Switch between 3D Flythrough (Golden Sunlight) & Morning / Golden / Dusk Hero Studies
  moodBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-mood") || "flythrough";
      activeMode = next;
      stage.setAttribute("data-mood", next === "flythrough" ? "golden" : next);
      moodBtns.forEach((b) => {
        const isOn = b === btn;
        b.classList.toggle("is-active", isOn);
        b.setAttribute("aria-pressed", String(isOn));
      });
      drawCurrentView();
    });
  });

  // ScrollTrigger maps pinned scroll through #villa-3d runway directly to Cycles camera progression & Beats 01->03
  ScrollTrigger.create({
    id: "villa-3d-scrub",
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      targetProgress = self.progress;
      startSmoothLoop();
    }
  });

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(syncCanvasSize).observe(stage);
  }
  window.addEventListener("resize", syncCanvasSize, { passive: true });
  syncCanvasSize();
}
