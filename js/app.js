/**
 * Avana Real Estate Meghalaya — Application Logic, Live View Analytics, Filters & WhatsApp Concierge
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  LOCATIONS,
  PROPERTIES,
  ViewTracker,
  ShortlistStore,
  formatIndianCurrency,
  buildWhatsAppUrl
} from "./data.js?v=20261202c";
import {
  initPreloader,
  initGlobalScrollProgress,
  initSmoothScrollAndHero,
  initEditorialReveal,
  initTrendingHorizontalScroll,
  initPropertyStoryShowcase,
  initSectionChoreography,
  scrollToTarget,
  refreshScrollTriggers
} from "./hero-scroll.js?v=20261202c";
import { initShillong3D } from "./shillong-3d.js?v=20261202c";

gsap.registerPlugin(ScrollTrigger);

const state = {
  activeLocation: "all",
  activeCategory: "all",
  sortBy: "trending",
  searchQuery: "",
  conciergeGoal: "Buy Residential Land",
  conciergeAreas: ["New Shillong · Umsawli"],
  conciergeBudget: "₹25 Lakh – ₹75 Lakh",
  conciergeName: "",
  conciergeTimeline: "Within 30 days"
};

function renderTrendingLocations() {
  const track = document.getElementById("trending-track");
  if (!track) return;

  const ranked = ViewTracker.getRankedLocations();
  track.innerHTML = ranked
    .map((loc, idx) => {
      const rankNum = String(idx + 1).padStart(2, "0");
      const isTop = idx === 0;
      return `
        <article class="bezel-outer loc-card" data-loc-card="${loc.id}">
          <div class="bezel-inner">
            <div class="loc-media">
              <img src="${loc.heroImage}" alt="${loc.name} Shillong real estate" width="900" height="560" loading="lazy" decoding="async" />
              <span class="loc-rank-badge ${isTop ? "is-top" : ""}">
                <i class="ph ph-trend-up"></i>
                ${isTop ? `#01 Most Trending` : `#${rankNum} Trending`}
              </span>
              <span class="loc-views-badge" data-loc-views="${loc.id}">
                <i class="ph ph-eye"></i>
                ${loc.liveViews.toLocaleString("en-IN")} views
              </span>
            </div>
            <div class="loc-body">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                <span style="font-family:var(--font-mono); font-size:0.7rem; color:var(--accent); font-weight:700; text-transform:uppercase; letter-spacing:0.08em;">
                  ${loc.listingCount} active ${loc.listingCount === 1 ? "listing" : "listings"}
                </span>
                <span style="font-size:0.75rem; color:var(--ink-soft);">${loc.priceRange}</span>
              </div>
              <h3 class="loc-title">${loc.name}</h3>
              <p class="loc-sub">${loc.subtitle}</p>
              <div class="loc-meta-row">
                <span style="color:var(--ink-muted); font-weight:500;">${loc.landmark}</span>
                <button type="button" class="btn-outline" data-filter-loc="${loc.id}" style="padding:0.45rem 0.9rem; font-size:0.78rem;">
                  Filter Area <i class="ph ph-arrow-right"></i>
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  if (!track.dataset.filterBound) {
    track.dataset.filterBound = "1";
    track.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter-loc]");
      if (!btn) return;
      const locId = btn.getAttribute("data-filter-loc");
      if (!locId) return;
      ViewTracker.recordLocationView(locId);
      state.activeLocation = locId;
      state.activeCategory = "all";
      state.searchQuery = "";
      const sInput = document.getElementById("property-search-input");
      if (sInput) sInput.value = "";
      document.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-cat") === "all"));
      updateLiveViewCounters();
      renderLocationChips();
      renderProperties();
      refreshScrollTriggers();
      scrollToTarget("#properties");
    });
  }
}

function updateLiveViewCounters() {
  document.querySelectorAll("[data-loc-views]").forEach((el) => {
    const id = el.getAttribute("data-loc-views");
    el.innerHTML = `<i class="ph ph-eye"></i> ${ViewTracker.getLocationViews(id).toLocaleString("en-IN")} views`;
  });
  document.querySelectorAll("[data-prop-views]").forEach((el) => {
    const id = el.getAttribute("data-prop-views");
    el.innerHTML = `<i class="ph ph-eye"></i> ${ViewTracker.getPropertyViews(id).toLocaleString("en-IN")}`;
  });
}

function renderLocationChips() {
  const container = document.getElementById("location-filter-chips");
  if (!container) return;

  const ranked = ViewTracker.getRankedLocations();
  const totalCount = PROPERTIES.length;

  const allChip = `
    <button type="button" class="filter-chip ${state.activeLocation === "all" ? "is-active" : ""}" data-chip-loc="all" aria-pressed="${state.activeLocation === "all"}">
      All Shillong <span class="chip-views">(${totalCount})</span>
    </button>
  `;

  const locChips = ranked
    .map(
      (loc, idx) => `
      <button type="button" class="filter-chip ${state.activeLocation === loc.id ? "is-active" : ""}" data-chip-loc="${loc.id}" aria-pressed="${state.activeLocation === loc.id}">
        ${idx === 0 ? `<i class="ph-fill ph-fire" aria-hidden="true"></i>` : ""}
        ${loc.shortName}
        <span class="chip-views">· ${loc.liveViews.toLocaleString("en-IN")}</span>
      </button>
    `
    )
    .join("");

  container.innerHTML = allChip + locChips;

  container.querySelectorAll("[data-chip-loc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const locId = btn.getAttribute("data-chip-loc");
      state.activeLocation = locId;
      if (locId !== "all") {
        ViewTracker.recordLocationView(locId);
        updateLiveViewCounters();
      }
      renderLocationChips();
      renderProperties();
    });
  });
}

function getFilteredProperties() {
  const q = state.searchQuery.trim().toLowerCase();
  const list = PROPERTIES.filter((p) => {
    if (state.activeLocation !== "all" && p.locationZone !== state.activeLocation) return false;
    if (state.activeCategory !== "all" && p.category !== state.activeCategory) return false;
    if (q) {
      const hay = `${p.title} ${p.caption} ${p.locationLabel} ${p.microLocation} ${p.landmark} ${p.priceDisplay} ${p.areaDisplay}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return list.sort((a, b) => {
    if (state.sortBy === "trending") {
      return ViewTracker.getPropertyViews(b.id) - ViewTracker.getPropertyViews(a.id);
    }
    if (state.sortBy === "price-asc") return a.sortPrice - b.sortPrice;
    if (state.sortBy === "price-desc") return b.sortPrice - a.sortPrice;
    if (state.sortBy === "area-desc") return b.areaSqFt - a.areaSqFt;
    if (state.sortBy === "newest") return b.postedDate.localeCompare(a.postedDate);
    return 0;
  });
}

function renderProperties() {
  const grid = document.getElementById("property-grid");
  const countEl = document.getElementById("properties-result-count");
  if (!grid) return;

  const items = getFilteredProperties();
  const savedIds = ShortlistStore.getIds();

  if (countEl) {
    const locObj = LOCATIONS.find((l) => l.id === state.activeLocation);
    countEl.textContent = locObj
      ? `Showing ${items.length} verified ${items.length === 1 ? "property" : "properties"} in ${locObj.name}`
      : `Showing ${items.length} of ${PROPERTIES.length} verified Shillong listings`;
  }

  if (!items.length) {
    grid.innerHTML = `
      <div class="bezel-outer" style="grid-column:1 / -1;">
        <div class="bezel-inner" style="padding:3rem 1.5rem; text-align:center;">
          <i class="ph ph-compass" style="font-size:2.4rem; color:var(--accent);"></i>
          <h3 style="margin:0.75rem 0 0.4rem; font-family:var(--font-display); font-size:1.35rem;">No listings match this exact filter</h3>
          <p style="margin:0 auto 1.25rem; max-width:44ch; color:var(--ink-muted);">
            Reset your filters or tell our WhatsApp desk what plot size and Shillong locality you prefer — we manage 279+ off-market and listed parcels.
          </p>
          <button type="button" id="reset-filters-btn" class="btn-pill btn-pill-green">
            Reset All Filters
            <span class="btn-pill-icon"><i class="ph ph-arrow-counter-clockwise"></i></span>
          </button>
        </div>
      </div>
    `;
    document.getElementById("reset-filters-btn")?.addEventListener("click", () => {
      state.activeLocation = "all";
      state.activeCategory = "all";
      state.searchQuery = "";
      const sInput = document.getElementById("property-search-input");
      if (sInput) sInput.value = "";
      document.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-cat") === "all"));
      renderLocationChips();
      renderProperties();
    });
    return;
  }

  grid.innerHTML = items
    .map((p, idx) => {
      const isFeatured = idx === 0 && items.length >= 3;
      const isSaved = savedIds.includes(p.id);
      const liveViews = ViewTracker.getPropertyViews(p.id);
      const waMsg = `Hi Avana Real Estate, I'm interested in "${p.title}" (${p.microLocation}, ${p.areaDisplay}, ${p.priceDisplay}) [Ref: ${p.shortcode}]. Please share site visit availability and details.`;

      // Use clean real Avana Instagram photo where attractive, falling back gracefully on raw construction shots
      return `
        <article class="bezel-outer property-card ${isFeatured ? "is-featured" : ""}" data-prop-card="${p.id}">
          <div class="bezel-inner prop-inner">
            <div class="prop-media">
              <img src="${p.cardImage || p.igPosterImage}" alt="${p.title} — ${p.locationLabel}" width="760" height="475" loading="lazy" decoding="async" />
              <div class="prop-badges-top">
                <span class="prop-badge ${p.urgent ? "is-urgent" : ""}">
                  ${p.urgent ? "Urgent Direct Sale" : p.categoryLabel}
                </span>
                <button type="button" class="save-btn ${isSaved ? "is-saved" : ""}" data-save-id="${p.id}" aria-label="Save ${p.title} to shortlist">
                  <i class="${isSaved ? "ph-fill" : "ph"} ph-bookmark-simple"></i>
                </button>
              </div>
              <span class="prop-view-pill" data-prop-views="${p.id}">
                <i class="ph ph-eye"></i> ${liveViews.toLocaleString("en-IN")}
              </span>
              <span class="prop-ig-tag">
                <i class="ph ph-instagram-logo"></i> @avana IG
              </span>
            </div>

            <div class="prop-body">
              <div>
                <span class="prop-loc">${p.locationLabel}</span>
                <h3 class="prop-title">${p.title}</h3>
                <p class="prop-landmark">
                  <i class="ph ph-map-pin"></i>
                  <span>${p.distance}</span>
                </p>
              </div>

              <div class="prop-specs">
                <div>
                  <span class="spec-k">Plot / Area</span>
                  <span class="spec-v">${p.areaDisplay}</span>
                </div>
                <div>
                  <span class="spec-k">Guide Price</span>
                  <span class="spec-v">${p.priceDisplay}</span>
                </div>
              </div>

              <div class="prop-actions">
                <button type="button" class="btn-outline" data-open-prop="${p.id}">
                  Inspect &amp; IG Reel
                </button>
                <a class="btn-pill btn-pill-green" href="${buildWhatsAppUrl(waMsg)}" target="_blank" rel="noopener noreferrer">
                  WhatsApp
                  <span class="btn-pill-icon"><i class="ph ph-whatsapp-logo"></i></span>
                </a>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-open-prop]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-open-prop");
      openPropertyModal(id);
    });
  });

  grid.querySelectorAll("[data-save-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-save-id");
      const { ids, saved } = ShortlistStore.toggle(id);
      btn.classList.toggle("is-saved", saved);
      btn.innerHTML = `<i class="${saved ? "ph-fill" : "ph"} ph-bookmark-simple"></i>`;
      syncShortlistUI(ids);
    });
  });

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    gsap.fromTo(
      grid.querySelectorAll(".property-card"),
      { y: 24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: "power3.out", overwrite: true }
    );
  }
  refreshScrollTriggers();
}

function openPropertyModal(propId) {
  const prop = PROPERTIES.find((p) => p.id === propId);
  const modal = document.getElementById("property-modal");
  const body = document.getElementById("property-modal-content");
  if (!prop || !modal || !body) return;

  ViewTracker.recordPropertyView(prop.id);
  updateLiveViewCounters();
  renderLocationChips();

  const buildModalWaHref = () => {
    const visitor = document.getElementById("visit-name")?.value.trim() || "Prospective Buyer";
    const reqType = document.getElementById("visit-type")?.value || "Site Visit";
    const sliderEl = document.getElementById("calc-sqft-range");
    const chosenSqFt = sliderEl ? `${Number(sliderEl.value).toLocaleString("en-IN")} sq ft` : prop.areaDisplay;
    const msg =
      `Hello Avana Real Estate (Constan Shullai),\n` +
      `Name: ${visitor}\n` +
      `Request: ${reqType}\n` +
      `Property: ${prop.title} (${prop.microLocation})\n` +
      `Area Interest: ${chosenSqFt} | Guide Price: ${prop.priceDisplay}\n` +
      `IG Ref: ${prop.reelUrl}`;
    return buildWhatsAppUrl(msg);
  };

  const calcBlock = prop.pricePerSqFt
    ? `
      <div class="calc-box">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.5rem;">
          <strong style="font-size:0.84rem;">Interactive Plot Budget Estimator</strong>
          <span style="font-family:var(--font-mono); font-size:0.78rem; color:var(--accent);">₹${prop.pricePerSqFt.toLocaleString("en-IN")}/sq ft</span>
        </div>
        <label class="field-label" for="calc-sqft-range">
          Selected Area: <span id="calc-sqft-val">${prop.areaSqFt.toLocaleString("en-IN")}</span> sq ft
        </label>
        <input id="calc-sqft-range" type="range" min="${Math.min(1200, prop.areaSqFt)}" max="${prop.areaSqFt}" step="100" value="${prop.areaSqFt}" style="width:100%; accent-color:var(--accent);" />
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.45rem; font-size:0.88rem;">
          <span style="color:var(--ink-muted);">Estimated Land Value</span>
          <strong id="calc-total-val" style="font-family:var(--font-display); font-size:1.15rem; color:var(--accent);">${formatIndianCurrency(prop.areaSqFt * prop.pricePerSqFt)}</strong>
        </div>
      </div>
    `
    : "";

  body.innerHTML = `
    <div class="modal-grid">
      <div class="modal-media-pane">
        <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
          <button type="button" class="filter-chip is-active" id="tab-site-photo">Site Photograph</button>
          <button type="button" class="filter-chip" id="tab-ig-poster">Official IG Poster</button>
          <button type="button" class="filter-chip" id="tab-editorial-img">Area Context</button>
        </div>
        <div class="modal-img-frame is-cover" id="modal-img-frame">
          <img id="modal-main-img" src="${prop.cardImage || prop.igPosterImage}" alt="${prop.title} site photograph" />
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; font-size:0.78rem; color:var(--ink-muted);">
          <span>Posted ${prop.postedDate} · ${prop.igLikes} IG likes</span>
          <a href="${prop.reelUrl}" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:700; text-decoration:none;">
            Watch Reel on Instagram <i class="ph ph-arrow-up-right"></i>
          </a>
        </div>
        <div style="padding:0.75rem 0.9rem; border-radius:12px; background:#ffffff; border:1px solid var(--border-hair); font-size:0.78rem; color:var(--ink-muted);">
          <strong style="color:var(--ink); display:block; margin-bottom:0.2rem;">Meghalaya Buyer Clarity</strong>
          Avana guides road access inspection, boundary demarcation, and local Meghalaya Transfer of Land / patta eligibility verification before commitment.
        </div>
      </div>

      <div class="modal-info-pane">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem;">
          <div>
            <span class="prop-loc">${prop.locationLabel} · Ref ${prop.shortcode}</span>
            <h2 style="margin:0.25rem 0 0; font-family:var(--font-display); font-size:1.55rem; line-height:1.18;">${prop.title}</h2>
          </div>
          <button type="button" id="close-prop-modal" class="save-btn" aria-label="Close property modal">
            <i class="ph ph-x"></i>
          </button>
        </div>

        <p style="margin:0; font-size:0.9rem; color:var(--ink-muted);">
          <strong>${prop.microLocation}</strong> — ${prop.distance}
        </p>

        <div class="prop-specs">
          <div>
            <span class="spec-k">Size / Format</span>
            <span class="spec-v">${prop.areaDisplay}</span>
          </div>
          <div>
            <span class="spec-k">Pricing</span>
            <span class="spec-v">${prop.priceDisplay}</span>
          </div>
        </div>

        <ul style="margin:0; padding-left:1.1rem; font-size:0.88rem; color:var(--ink-muted); display:flex; flex-direction:column; gap:0.35rem;">
          ${prop.highlights.map((h) => `<li>${h}</li>`).join("")}
        </ul>

        ${calcBlock}

        <div id="modal-visit-form" style="display:flex; flex-direction:column; gap:0.65rem; padding-top:0.5rem; border-top:1px solid var(--border-hair);">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.55rem;">
            <div>
              <label class="field-label" for="visit-name">Your Name</label>
              <input class="field-input" id="visit-name" type="text" placeholder="e.g. Banshan Kharkongor" />
            </div>
            <div>
              <label class="field-label" for="visit-type">Request Type</label>
              <select class="field-input" id="visit-type">
                <option value="In-Person Site Visit">In-Person Site Visit</option>
                <option value="Video Walkthrough">Video Walkthrough</option>
                <option value="Pricing & Documents">Pricing &amp; Documents</option>
              </select>
            </div>
          </div>
          <a
            id="modal-direct-wa"
            href="${buildModalWaHref()}"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-pill btn-pill-lg btn-pill-green"
            style="justify-content:space-between; width:100%;"
          >
            Book Directly on WhatsApp (+91 84140 85462)
            <span class="btn-pill-icon"><i class="ph ph-whatsapp-logo"></i></span>
          </a>
        </div>
      </div>
    </div>
  `;

  const frame = document.getElementById("modal-img-frame");
  const mainImg = document.getElementById("modal-main-img");
  const tabSite = document.getElementById("tab-site-photo");
  const tabEdit = document.getElementById("tab-editorial-img");
  const tabIg = document.getElementById("tab-ig-poster");
  const waLink = document.getElementById("modal-direct-wa");

  const setActiveMediaTab = (activeBtn, src, isCover) => {
    [tabSite, tabIg, tabEdit].forEach((b) => b?.classList.toggle("is-active", b === activeBtn));
    frame?.classList.toggle("is-cover", isCover);
    if (mainImg) mainImg.src = src;
  };

  tabSite?.addEventListener("click", () => setActiveMediaTab(tabSite, prop.cardImage || prop.igPosterImage, true));
  tabIg?.addEventListener("click", () => setActiveMediaTab(tabIg, prop.igPosterImage, false));
  tabEdit?.addEventListener("click", () => setActiveMediaTab(tabEdit, prop.coverImage, true));

  const slider = document.getElementById("calc-sqft-range");
  const sqftVal = document.getElementById("calc-sqft-val");
  const totalVal = document.getElementById("calc-total-val");

  const syncModalWa = () => {
    if (waLink) waLink.href = buildModalWaHref();
  };

  slider?.addEventListener("input", () => {
    const val = Number(slider.value);
    if (sqftVal) sqftVal.textContent = val.toLocaleString("en-IN");
    if (totalVal && prop.pricePerSqFt) {
      totalVal.textContent = formatIndianCurrency(val * prop.pricePerSqFt);
    }
    syncModalWa();
  });

  document.getElementById("visit-name")?.addEventListener("input", syncModalWa);
  document.getElementById("visit-type")?.addEventListener("change", syncModalWa);

  document.getElementById("close-prop-modal")?.addEventListener("click", closePropertyModal);
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
}

function closePropertyModal() {
  const modal = document.getElementById("property-modal");
  if (!modal) return;
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
}

function syncShortlistUI(ids = ShortlistStore.getIds()) {
  const pill = document.getElementById("header-shortlist-btn");
  const count = document.getElementById("header-shortlist-count");
  if (count) count.textContent = String(ids.length);
  if (pill) pill.classList.toggle("is-hidden", ids.length === 0);

  const listEl = document.getElementById("shortlist-items-wrap");
  const sendAllBtn = document.getElementById("shortlist-whatsapp-all");
  if (!listEl) return;

  const savedProps = PROPERTIES.filter((p) => ids.includes(p.id));
  if (!savedProps.length) {
    listEl.innerHTML = `<p style="color:var(--ink-muted); padding:1rem 0;">No properties saved yet. Tap the bookmark icon on any listing to compare or send together via WhatsApp.</p>`;
    if (sendAllBtn) sendAllBtn.style.display = "none";
    return;
  }

  listEl.innerHTML = savedProps
    .map(
      (p) => `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:0.85rem; padding:0.75rem 0; border-bottom:1px solid var(--border-hair);">
        <div style="display:flex; align-items:center; gap:0.75rem;">
          <img src="${p.igPosterImage}" alt="${p.title}" style="width:58px; height:44px; border-radius:10px; object-fit:cover;" />
          <div>
            <div style="font-weight:700; font-size:0.9rem;">${p.title}</div>
            <div style="font-size:0.78rem; color:var(--ink-muted);">${p.locationLabel} · ${p.areaDisplay} · ${p.priceDisplay}</div>
          </div>
        </div>
        <button type="button" class="btn-outline" data-remove-saved="${p.id}" style="padding:0.35rem 0.7rem; font-size:0.75rem;">Remove</button>
      </div>
    `
    )
    .join("");

  listEl.querySelectorAll("[data-remove-saved]").forEach((b) => {
    b.addEventListener("click", () => {
      const { ids: next } = ShortlistStore.toggle(b.getAttribute("data-remove-saved"));
      syncShortlistUI(next);
      renderProperties();
    });
  });

  if (sendAllBtn) {
    sendAllBtn.style.display = "inline-flex";
    const lines = savedProps.map((p, i) => `${i + 1}. ${p.title} (${p.microLocation} — ${p.areaDisplay}, ${p.priceDisplay})`);
    const msg = `Hello Avana Real Estate,\nI have shortlisted these properties on your website and would like availability & site visit timings:\n\n${lines.join("\n")}`;
    sendAllBtn.href = buildWhatsAppUrl(msg);
  }
}

function initConcierge() {
  const preview = document.getElementById("concierge-preview");
  const sendBtn = document.getElementById("concierge-send-wa");
  const nameInput = document.getElementById("concierge-name");
  const timelineSelect = document.getElementById("concierge-timeline");

  function refreshBrief() {
    const areas = state.conciergeAreas.length ? state.conciergeAreas.join(", ") : "Open to Shillong suggestions";
    const who = state.conciergeName.trim() || "Prospective Buyer";
    const msg =
      `Hello Avana Real Estate (Constan Shullai),\n` +
      `Client Name: ${who}\n` +
      `Goal: ${state.conciergeGoal}\n` +
      `Preferred Area(s): ${areas}\n` +
      `Budget Range: ${state.conciergeBudget}\n` +
      `Timeline: ${state.conciergeTimeline}\n` +
      `Please recommend matching verified options and next steps.`;

    if (preview) preview.textContent = msg;
    if (sendBtn) sendBtn.href = buildWhatsAppUrl(msg);
  }

  document.querySelectorAll("[data-c-goal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.conciergeGoal = btn.getAttribute("data-c-goal");
      document.querySelectorAll("[data-c-goal]").forEach((b) => b.classList.toggle("is-active", b === btn));
      refreshBrief();
    });
  });

  document.querySelectorAll("[data-c-area]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const area = btn.getAttribute("data-c-area");
      if (state.conciergeAreas.includes(area)) {
        state.conciergeAreas = state.conciergeAreas.filter((x) => x !== area);
        btn.classList.remove("is-active");
      } else {
        state.conciergeAreas.push(area);
        btn.classList.add("is-active");
      }
      refreshBrief();
    });
  });

  document.querySelectorAll("[data-c-budget]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.conciergeBudget = btn.getAttribute("data-c-budget");
      document.querySelectorAll("[data-c-budget]").forEach((b) => b.classList.toggle("is-active", b === btn));
      refreshBrief();
    });
  });

  nameInput?.addEventListener("input", () => {
    state.conciergeName = nameInput.value;
    refreshBrief();
  });

  timelineSelect?.addEventListener("change", () => {
    state.conciergeTimeline = timelineSelect.value;
    refreshBrief();
  });

  refreshBrief();
}

function initNavigationAndModals() {
  const siteHeader = document.getElementById("site-header");
  const hamBtn = document.getElementById("hamburger-btn");
  const mobileMenu = document.getElementById("mobile-menu");

  function closeMobileMenu() {
    hamBtn?.classList.remove("is-open");
    mobileMenu?.classList.remove("is-open");
    siteHeader?.classList.remove("is-menu-open");
    hamBtn?.setAttribute("aria-expanded", "false");
  }

  hamBtn?.addEventListener("click", () => {
    const isNowOpen = mobileMenu?.classList.toggle("is-open");
    hamBtn.classList.toggle("is-open", Boolean(isNowOpen));
    siteHeader?.classList.toggle("is-menu-open", Boolean(isNowOpen));
    hamBtn.setAttribute("aria-expanded", String(Boolean(isNowOpen)));
  });

  document.querySelectorAll("[data-scroll-to]").forEach((el) => {
    el.addEventListener("click", (e) => {
      const target = el.getAttribute("data-scroll-to");
      if (!target) return;
      e.preventDefault();
      closeMobileMenu();
      scrollToTarget(target);
    });
  });

  const propModal = document.getElementById("property-modal");
  propModal?.addEventListener("click", (e) => {
    if (e.target === propModal) closePropertyModal();
  });

  const shortlistModal = document.getElementById("shortlist-modal");
  document.getElementById("header-shortlist-btn")?.addEventListener("click", () => {
    syncShortlistUI();
    shortlistModal?.classList.add("is-open");
    shortlistModal?.setAttribute("aria-hidden", "false");
  });
  document.getElementById("close-shortlist-modal")?.addEventListener("click", () => {
    shortlistModal?.classList.remove("is-open");
    shortlistModal?.setAttribute("aria-hidden", "true");
  });
  shortlistModal?.addEventListener("click", (e) => {
    if (e.target === shortlistModal) {
      shortlistModal.classList.remove("is-open");
      shortlistModal.setAttribute("aria-hidden", "true");
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closePropertyModal();
      shortlistModal?.classList.remove("is-open");
      closeMobileMenu();
    }
  });

  document.getElementById("property-search-input")?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderProperties();
  });

  document.getElementById("property-sort-select")?.addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    renderProperties();
  });

  document.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeCategory = btn.getAttribute("data-cat");
      document.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderProperties();
    });
  });

  document.querySelectorAll("[data-footer-loc]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const locId = link.getAttribute("data-footer-loc");
      ViewTracker.recordLocationView(locId);
      state.activeLocation = locId;
      updateLiveViewCounters();
      renderLocationChips();
      renderProperties();
      scrollToTarget("#properties");
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderTrendingLocations();
  renderLocationChips();
  renderProperties();
  syncShortlistUI();
  initConcierge();
  initNavigationAndModals();

  initPreloader(() => {
    initGlobalScrollProgress();
    initSmoothScrollAndHero();
    initEditorialReveal();
    initTrendingHorizontalScroll();
    const shillong3D = initShillong3D();
    initPropertyStoryShowcase({
      onInspectProperty: (propId) => openPropertyModal(propId),
      onFilterShowcase: (filterType, filterVal) => {
        state.searchQuery = "";
        const sInput = document.getElementById("property-search-input");
        if (sInput) sInput.value = "";

        if (filterType === "loc") {
          state.activeLocation = filterVal;
          state.activeCategory = "all";
          ViewTracker.recordLocationView(filterVal);
          updateLiveViewCounters();
        } else {
          state.activeLocation = "all";
          state.activeCategory = filterVal || "all";
        }
        document
          .querySelectorAll("[data-cat]")
          .forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-cat") === state.activeCategory));
        renderLocationChips();
        renderProperties();
        refreshScrollTriggers();
        scrollToTarget("#properties");
      },
      onOrbitProgress: (progress) => shillong3D?.setProgress(progress)
    });
    initSectionChoreography();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => refreshScrollTriggers());
    } else {
      refreshScrollTriggers();
    }
  });
});
