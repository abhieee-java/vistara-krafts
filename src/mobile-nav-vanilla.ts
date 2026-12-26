/**
 * Vistāra Krafts — Zero-Dependency Vanilla Liquid Glass Mobile Bottom Nav
 * 1:1 port of src/mobile-nav-mount.tsx + components/ui/liquid-glass-tab-bar.tsx
 * Zero React, zero ReactDOM, zero Framer Motion, zero Lucide in the initial entry bundle.
 * Keeps the 3 React sheets/modals (review, checkout, sigil OTP) strictly lazy-loaded.
 */

declare global {
  interface Window {
    navigateTo?: (route: string, param?: string) => void;
    __vkLoadReviewSheet?: () => Promise<unknown>;
    __vkLoadCheckoutSheet?: () => Promise<unknown>;
    __vkLoadSigilOtp?: () => Promise<unknown>;
    __vkOpenReactCheckoutSheet?: (...args: unknown[]) => unknown;
    Store?: {
      getCartSummary?: () => { itemsCount?: number };
    };
  }
}

/* Lazy-load React sheets/modals on demand (React 19 + ReactDOM + Framer Motion live in lazy chunks) */
if (typeof window !== "undefined") {
  let reviewSheetLoadPromise: Promise<unknown> | null = null;
  window.__vkLoadReviewSheet = () => {
    if (!reviewSheetLoadPromise) {
      reviewSheetLoadPromise = import("./review-sheet-mount.tsx");
    }
    return reviewSheetLoadPromise;
  };
  let sigilOtpLoadPromise: Promise<unknown> | null = null;
  window.__vkLoadSigilOtp = () => {
    if (!sigilOtpLoadPromise) {
      sigilOtpLoadPromise = import("./sigil-otp-mount");
    }
    return sigilOtpLoadPromise;
  };
  let checkoutSheetLoadPromise: Promise<unknown> | null = null;
  window.__vkLoadCheckoutSheet = () => {
    if (!checkoutSheetLoadPromise) {
      checkoutSheetLoadPromise = import("./checkout-sheet-mount").then(
        () =>
          new Promise<void>((resolve) => {
            if (typeof window.__vkOpenReactCheckoutSheet === "function") {
              resolve();
              return;
            }
            let tries = 0;
            const check = () => {
              if (typeof window.__vkOpenReactCheckoutSheet === "function" || tries >= 30) {
                resolve();
              } else {
                tries += 1;
                setTimeout(check, 16);
              }
            };
            setTimeout(check, 0);
          })
      );
    }
    return checkoutSheetLoadPromise;
  };
  const h = (window.location.hash || "").toLowerCase();
  if (h.startsWith("#/cart") || h.startsWith("#/product")) {
    const warm = () => { window.__vkLoadCheckoutSheet?.().catch(() => {}); };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(warm, { timeout: 2500 });
    } else {
      setTimeout(warm, 1200);
    }
  }
}

type StorefrontTabId = "home" | "catalog" | "orders" | "cart";

const TABS: Array<{ id: StorefrontTabId; label: string; iconSvg: string }> = [
  {
    id: "home",
    label: "Home",
    iconSvg:
      '<svg viewBox="0 0 24 24" class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />' +
      '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />' +
      '<path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />' +
      '<path d="M2 7h20" />' +
      '<path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />' +
      "</svg>",
  },
  {
    id: "catalog",
    label: "Catalogue",
    iconSvg:
      '<svg viewBox="0 0 24 24" class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect width="7" height="7" x="3" y="3" rx="1" />' +
      '<rect width="7" height="7" x="14" y="3" rx="1" />' +
      '<rect width="7" height="7" x="14" y="14" rx="1" />' +
      '<rect width="7" height="7" x="3" y="14" rx="1" />' +
      "</svg>",
  },
  {
    id: "orders",
    label: "Orders",
    iconSvg:
      '<svg viewBox="0 0 24 24" class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />' +
      '<path d="M12 22V12" />' +
      '<path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7" />' +
      '<path d="m7.5 4.27 9 5.15" />' +
      "</svg>",
  },
  {
    id: "cart",
    label: "Bag",
    iconSvg:
      '<svg viewBox="0 0 24 24" class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />' +
      '<path d="M3 6h18" />' +
      '<path d="M16 10a4 4 0 0 1-8 0" />' +
      "</svg>",
  },
];

function isAuthTokenHash(rawHash: string): boolean {
  const h = String(rawHash || "").toLowerCase();
  return (
    h.includes("access_token") ||
    h.includes("refresh_token") ||
    h.includes("type=recovery") ||
    h.includes("error_description") ||
    h.startsWith("#error")
  );
}

function getActiveRoutePath(): string {
  if (typeof window === "undefined") return "/";
  const rawHash = window.location.hash || "";
  if (rawHash && rawHash !== "#" && !isAuthTokenHash(rawHash)) {
    const cleanedHash = rawHash.replace(/^#/, "").split("?")[0].replace(/\/+$/, "").toLowerCase();
    return cleanedHash || "/";
  }
  const cleanPath = (window.location.pathname || "/").replace(/\/+$/, "").toLowerCase();
  return cleanPath || "/";
}

function resolveTabFromHash(): StorefrontTabId {
  const currentPath = getActiveRoutePath();
  if (
    currentPath === "/catalog" ||
    currentPath.startsWith("/catalog/") ||
    currentPath.startsWith("/category/") ||
    currentPath.startsWith("/product/")
  ) {
    return "catalog";
  }
  if (
    currentPath === "/orders" ||
    currentPath.startsWith("/orders/") ||
    currentPath.startsWith("/order/") ||
    currentPath.startsWith("/order-detail") ||
    currentPath === "/account"
  ) {
    return "orders";
  }
  if (currentPath === "/cart" || currentPath === "/checkout") {
    return "cart";
  }
  return "home";
}

function readCartCount(): number {
  try {
    const count = window.Store?.getCartSummary?.()?.itemsCount;
    if (typeof count === "number" && Number.isFinite(count)) {
      return Math.max(0, count);
    }
    const badge = document.querySelector(".js-cart-badge");
    const parsed = parseInt(badge?.textContent || "0", 10);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  } catch {
    return 0;
  }
}

function rubberBandClamp(val: number, min: number, max: number, overscroll = 14): number {
  if (val < min) {
    const excess = min - val;
    return min - overscroll * (1 - Math.exp(-excess / 42));
  }
  if (val > max) {
    const excess = val - max;
    return max + overscroll * (1 - Math.exp(-excess / 42));
  }
  return val;
}

function buildTabMarkup(tab: { id: StorefrontTabId; label: string; iconSvg: string }, isBase: boolean): string {
  const textColor = isBase ? "text-[#484f5c]" : "text-[#031a38]";
  const roleAttrs = isBase ? `role="tab" data-nav-tab="${tab.id}" aria-selected="false"` : "";
  const iconInner =
    tab.id === "cart"
      ? `<span class="relative inline-flex items-center justify-center">${tab.iconSvg}<span data-nav-bag-badge class="hidden absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#9e3322] text-white text-[9px] font-bold leading-none flex items-center justify-center border border-white shadow-xs">0</span></span>`
      : tab.iconSvg;

  return (
    `<div ${roleAttrs} class="flex h-full flex-col items-center justify-center gap-[3px] ${textColor}">` +
    `<span class="flex items-center justify-center">${iconInner}</span>` +
    `<span class="text-[11px] leading-[12px] font-semibold tracking-[-0.01em]">${tab.label}</span>` +
    `</div>`
  );
}

let isMobileNavMounted = false;

function mountMobileNav(): void {
  if (isMobileNavMounted) return;
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    !window.matchMedia("(max-width: 1023px)").matches
  ) {
    return;
  }
  const rootEl = document.getElementById("mobile-liquid-glass-nav-root");
  if (!rootEl) return;
  isMobileNavMounted = true;

  const colsStyle = `grid-template-columns: repeat(${TABS.length}, minmax(0, 1fr));`;
  const baseTabsHtml = TABS.map((t) => buildTabMarkup(t, true)).join("");
  const activeTabsHtml = TABS.map((t) => buildTabMarkup(t, false)).join("");

  rootEl.innerHTML =
    `<div class="relative inline-flex w-full max-w-[450px] select-none mx-auto">` +
      `<div data-lg-bar role="tablist" aria-label="App Navigation" tabindex="0" class="relative flex h-[64px] w-full cursor-grab touch-none items-center rounded-full px-[5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] active:cursor-grabbing">` +
        `<div aria-hidden="true" class="vk-frosted-bottom-bar pointer-events-none absolute inset-0 overflow-hidden rounded-full">` +
          `<div class="absolute inset-0 rounded-full opacity-50" style="padding:1.5px;background:linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.85) 100%);-webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;"></div>` +
        `</div>` +
        `<div data-lg-base class="pointer-events-none absolute inset-0 z-10 flex items-center px-[5px]">` +
          `<div class="grid h-full w-full items-center" style="${colsStyle}">${baseTabsHtml}</div>` +
        `</div>` +
        `<div data-lg-lens aria-hidden="true" style="opacity:0" class="pointer-events-none absolute top-0 left-0 z-20 overflow-hidden rounded-full will-change-transform">` +
          `<div data-lg-rest-fill class="absolute inset-0 rounded-full" style="background-color:rgba(0, 0, 0, 0.068);box-shadow:inset 0 1px 1px rgba(255, 255, 255, 0.55);"></div>` +
          `<div data-lg-blue style="transform-origin:0 0" class="absolute top-0 left-0 flex items-center px-[5px] will-change-transform">` +
            `<div class="grid h-full w-full items-center" style="${colsStyle}">${activeTabsHtml}</div>` +
          `</div>` +
          `<div data-lg-glass class="absolute inset-0 rounded-full opacity-0" style="background:radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.12) 86%, rgba(255,255,255,0.24) 100%);box-shadow:0 8px 22px rgba(3, 26, 56, 0.14), 0 0 0 0.75px rgba(3, 26, 56, 0.08), inset 0 1.5px 2px rgba(255, 255, 255, 0.96), inset 0 -1.5px 2px rgba(255, 255, 255, 0.82), inset 0 0 10px rgba(255, 255, 255, 0.14);">` +
            `<div class="absolute inset-0 rounded-full" style="padding:1.5px;background:linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.34) 48%, rgba(255,255,255,0.92) 100%);-webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;"></div>` +
            `<div class="absolute inset-0 rounded-full opacity-60" style="padding:2px;background:linear-gradient(90deg, rgba(56,189,248,0.55) 0%, transparent 18%, transparent 82%, rgba(251,146,60,0.45) 100%);-webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;"></div>` +
          `</div>` +
        `</div>` +
      `</div>` +
    `</div>`;

  const bar = rootEl.querySelector("[data-lg-bar]") as HTMLDivElement | null;
  const baseLayer = rootEl.querySelector("[data-lg-base]") as HTMLDivElement | null;
  const lens = rootEl.querySelector("[data-lg-lens]") as HTMLDivElement | null;
  const restFill = rootEl.querySelector("[data-lg-rest-fill]") as HTMLDivElement | null;
  const glassShell = rootEl.querySelector("[data-lg-glass]") as HTMLDivElement | null;
  const blueLayer = rootEl.querySelector("[data-lg-blue]") as HTMLDivElement | null;
  const tabEls = Array.from(rootEl.querySelectorAll("[data-nav-tab]")) as HTMLDivElement[];
  const badgeEls = Array.from(rootEl.querySelectorAll("[data-nav-bag-badge]")) as HTMLSpanElement[];

  if (!bar || !lens) return;

  let activeTab: StorefrontTabId = resolveTabFromHash();
  let lastCatalogRoute: { route: "catalog" | "product"; param?: string } = {
    route: (window.location.hash || "").toLowerCase().startsWith("#/product/") ? "product" : "catalog",
    param: (window.location.hash || "").toLowerCase().startsWith("#/product/")
      ? window.location.hash.replace(/^#\/product\//i, "").split("?")[0]
      : undefined,
  };

  const gesture = { downX: 0, downTime: 0, didDrag: false, startCenterX: 0 };
  const physics = {
    x: 0,
    vx: 0,
    targetX: 0,
    lift: 0,
    vLift: 0,
    targetLift: 0,
    dragging: false,
    initialized: false,
    barWidth: 0,
    barHeight: 64,
    padding: 5,
    slotWidth: 0,
    reducedMotion:
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };

  let rafId: number | null = null;
  let lastTime: number | null = null;
  let settleTimer: number | null = null;

  const getTabCenter = (index: number, slotW: number, pad: number) => pad + (index + 0.5) * slotW;
  const getActiveIndex = () => Math.max(0, TABS.findIndex((t) => t.id === activeTab));

  const measureGeometry = () => {
    const rect = bar.getBoundingClientRect();
    const padding = 5;
    const barWidth = rect.width;
    const barHeight = rect.height || 64;
    const innerWidth = Math.max(0, barWidth - padding * 2);
    const slotWidth = innerWidth / Math.max(1, TABS.length);
    return { barWidth, barHeight, padding, slotWidth };
  };

  const applyDOM = (centerX: number, vx: number, lift: number) => {
    if (!physics.slotWidth || !physics.barWidth) return;
    const W = physics.barWidth;
    const H = physics.barHeight;
    const clampedLift = Math.max(0, Math.min(1.18, lift));
    const visualLift = Math.max(0, Math.min(1, lift));

    const restW = physics.slotWidth;
    const restH = H - 8;
    const liftedW = physics.slotWidth + 24;
    const liftedH = H + 18;

    const speed = physics.reducedMotion ? 0 : Math.abs(vx);
    const velNorm = Math.min(1, speed / 1150);
    const velStretchX = 1 + velNorm * 0.28 * visualLift;
    const velSquashY = 1 - velNorm * 0.14 * visualLift;

    const w = (restW + (liftedW - restW) * clampedLift) * velStretchX;
    const h = Math.max(restH, (restH + (liftedH - restH) * clampedLift) * velSquashY);

    const bx = centerX - w / 2;
    const by = H / 2 - h / 2;

    lens.style.opacity = "1";
    lens.style.width = `${w.toFixed(2)}px`;
    lens.style.height = `${h.toFixed(2)}px`;
    lens.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`;

    if (restFill) restFill.style.opacity = `${Math.max(0, 1 - visualLift * 1.9).toFixed(3)}`;
    if (glassShell) glassShell.style.opacity = `${Math.min(1, visualLift * 1.25).toFixed(3)}`;

    if (blueLayer) {
      const mag = physics.reducedMotion ? 1 : 1 + 0.16 * visualLift;
      const tx = w / 2 - centerX * mag;
      const ty = h / 2 - (H / 2) * mag;
      blueLayer.style.width = `${W.toFixed(2)}px`;
      blueLayer.style.height = `${H.toFixed(2)}px`;
      blueLayer.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${mag.toFixed(4)})`;
    }

    if (baseLayer) {
      const r = Math.max(0, Math.min(w, h) / 2 - 0.05);
      const x1 = bx + r;
      const x2 = Math.max(x1, bx + w - r);
      const y1 = by;
      const y2 = by + h;
      baseLayer.style.clipPath = `path(evenodd, "M -120 -120 H ${(W + 120).toFixed(1)} V ${(H + 120).toFixed(1)} H -120 Z M ${x1.toFixed(2)} ${y1.toFixed(2)} H ${x2.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} H ${x1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z")`;
    }
  };

  const startLoop = () => {
    if (rafId !== null) return;
    lastTime = performance.now();

    const step = (now: number) => {
      const prev = lastTime ?? now;
      const dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000));
      lastTime = now;

      const posStiffness = physics.dragging ? 540 : 280;
      const posDamping = physics.dragging ? 31 : 20.5;
      const ax = (physics.targetX - physics.x) * posStiffness - physics.vx * posDamping;
      physics.vx += ax * dt;
      physics.x += physics.vx * dt;

      const liftStiffness = physics.targetLift > physics.lift ? 420 : 280;
      const liftDamping = physics.targetLift > physics.lift ? 23 : 22;
      const aLift = (physics.targetLift - physics.lift) * liftStiffness - physics.vLift * liftDamping;
      physics.vLift += aLift * dt;
      physics.lift += physics.vLift * dt;
      if (physics.lift < 0) physics.lift = 0;

      applyDOM(physics.x, physics.vx, physics.lift);

      const settled =
        !physics.dragging &&
        Math.abs(physics.targetX - physics.x) < 0.06 &&
        Math.abs(physics.vx) < 0.35 &&
        Math.abs(physics.targetLift - physics.lift) < 0.002 &&
        Math.abs(physics.vLift) < 0.015;

      if (settled) {
        physics.x = physics.targetX;
        physics.vx = 0;
        physics.lift = physics.targetLift;
        physics.vLift = 0;
        applyDOM(physics.x, 0, physics.lift);
        rafId = null;
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  };

  const syncAriaSelected = () => {
    tabEls.forEach((el) => {
      const isSelected = el.dataset.navTab === activeTab;
      el.setAttribute("aria-selected", isSelected ? "true" : "false");
    });
  };

  const syncLayout = () => {
    const geo = measureGeometry();
    if (!geo || !geo.slotWidth) return;
    physics.barWidth = geo.barWidth;
    physics.barHeight = geo.barHeight;
    physics.padding = geo.padding;
    physics.slotWidth = geo.slotWidth;

    const centerX = getTabCenter(getActiveIndex(), geo.slotWidth, geo.padding);
    if (!physics.initialized) {
      physics.x = centerX;
      physics.targetX = centerX;
      physics.initialized = true;
      applyDOM(centerX, 0, physics.lift);
    } else if (!physics.dragging) {
      physics.targetX = centerX;
      startLoop();
    }
  };

  const setActiveTab = (next: StorefrontTabId) => {
    activeTab = next;
    syncAriaSelected();
    syncLayout();
  };

  const syncCart = () => {
    const count = readCartCount();
    badgeEls.forEach((badge) => {
      badge.textContent = String(count);
      if (count > 0) {
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    });
  };

  const syncRoute = (ev?: Event) => {
    const detail = (ev as CustomEvent<{ route?: string; param?: string }>)?.detail;
    const customRoute = detail?.route;
    const currentPath = getActiveRoutePath();
    if (currentPath.startsWith("/product/")) {
      const pid = currentPath.replace(/^\/product\//i, "").split("/")[0];
      if (pid) lastCatalogRoute = { route: "product", param: pid };
    } else if (currentPath === "/catalog" || currentPath.startsWith("/category/")) {
      lastCatalogRoute = { route: "catalog" };
    }
    if (customRoute) {
      if (customRoute === "catalog") {
        lastCatalogRoute = { route: "catalog" };
        setActiveTab("catalog");
      } else if (customRoute === "product") {
        if (detail?.param) lastCatalogRoute = { route: "product", param: detail.param };
        setActiveTab("catalog");
      } else if (customRoute === "orders" || customRoute === "order-detail" || customRoute === "account") {
        setActiveTab("orders");
      } else if (customRoute === "cart" || customRoute === "checkout") {
        setActiveTab("cart");
      } else {
        setActiveTab("home");
      }
    } else {
      setActiveTab(resolveTabFromHash());
    }
  };

  const findNearestIndex = (x: number, slotW: number, pad: number) => {
    const rawIdx = Math.round((x - pad) / Math.max(1, slotW) - 0.5);
    return Math.max(0, Math.min(TABS.length - 1, rawIdx));
  };

  const handleTabChange = (nextId: StorefrontTabId) => {
    const currentPath = getActiveRoutePath();
    const isAlreadyOnExactRoute =
      (nextId === "home" && (currentPath === "/" || currentPath === "/home")) ||
      (nextId === "catalog" && (currentPath === "/catalog" || currentPath.startsWith("/catalog/") || currentPath.startsWith("/category/"))) ||
      (nextId === "orders" && (currentPath === "/orders" || currentPath.startsWith("/orders/") || currentPath === "/account")) ||
      (nextId === "cart" && (currentPath === "/cart" || currentPath === "/checkout"));

    setActiveTab(nextId);

    if (isAlreadyOnExactRoute) {
      if (window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (typeof window.navigateTo === "function") {
      if (nextId === "catalog") {
        if (!currentPath.startsWith("/product/") && lastCatalogRoute.route === "product" && lastCatalogRoute.param) {
          window.navigateTo("product", lastCatalogRoute.param);
        } else {
          window.navigateTo("catalog");
        }
      } else {
        window.navigateTo(nextId);
      }
    } else {
      if (nextId === "catalog" && !currentPath.startsWith("/product/") && lastCatalogRoute.route === "product" && lastCatalogRoute.param) {
        window.location.href = `/product/${encodeURIComponent(lastCatalogRoute.param)}`;
      } else {
        window.location.href = nextId === "home" ? "/" : `/${nextId}`;
      }
    }
  };

  const commitTab = (index: number, withFlight = false) => {
    const clamped = Math.max(0, Math.min(TABS.length - 1, index));
    const targetItem = TABS[clamped];
    if (!targetItem) return;

    physics.targetX = getTabCenter(clamped, physics.slotWidth, physics.padding);
    if (withFlight) {
      physics.targetLift = 1;
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        if (!physics.dragging) {
          physics.targetLift = 0;
          startLoop();
        }
      }, 210);
    }

    handleTabChange(targetItem.id);
    startLoop();
  };

  bar.addEventListener("pointerdown", (e: PointerEvent) => {
    try { bar.setPointerCapture(e.pointerId); } catch {}
    if (settleTimer !== null) {
      window.clearTimeout(settleTimer);
      settleTimer = null;
    }
    const geo = measureGeometry();
    if (geo) {
      physics.barWidth = geo.barWidth;
      physics.barHeight = geo.barHeight;
      physics.padding = geo.padding;
      physics.slotWidth = geo.slotWidth;
    }
    const rect = bar.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const touchedIdx = findNearestIndex(localX, physics.slotWidth, physics.padding);
    const exactCenter = getTabCenter(touchedIdx, physics.slotWidth, physics.padding);

    physics.dragging = true;
    physics.targetLift = 1;
    physics.targetX = exactCenter;
    gesture.downX = e.clientX;
    gesture.downTime = performance.now();
    gesture.didDrag = false;
    gesture.startCenterX = exactCenter;
    startLoop();
  });

  bar.addEventListener("pointermove", (e: PointerEvent) => {
    if (!physics.dragging) return;
    const deltaX = e.clientX - gesture.downX;
    if (!gesture.didDrag) {
      if (Math.abs(deltaX) <= 3) return;
      gesture.didDrag = true;
    }
    const minX = getTabCenter(0, physics.slotWidth, physics.padding);
    const maxX = getTabCenter(TABS.length - 1, physics.slotWidth, physics.padding);
    physics.targetX = rubberBandClamp(gesture.startCenterX + deltaX, minX, maxX, 14);
    startLoop();
  });

  const handlePointerUp = () => {
    if (!physics.dragging) return;
    physics.dragging = false;
    const elapsed = performance.now() - gesture.downTime;
    const isQuickTap = !gesture.didDrag && elapsed < 240;
    const projectedX = gesture.didDrag ? physics.targetX + physics.vx * 0.03 : physics.targetX;
    const targetIdx = findNearestIndex(projectedX, physics.slotWidth, physics.padding);
    if (isQuickTap) {
      commitTab(targetIdx, true);
    } else {
      physics.targetLift = 0;
      commitTab(targetIdx, false);
    }
  };

  bar.addEventListener("pointerup", handlePointerUp);
  bar.addEventListener("pointercancel", handlePointerUp);
  bar.addEventListener("contextmenu", (e) => e.preventDefault());
  bar.addEventListener("keydown", (e: KeyboardEvent) => {
    const idx = getActiveIndex();
    if (e.key === "ArrowRight") {
      e.preventDefault();
      commitTab((idx + 1) % TABS.length, true);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      commitTab((idx - 1 + TABS.length) % TABS.length, true);
    } else if (e.key === "Home") {
      e.preventDefault();
      commitTab(0, true);
    } else if (e.key === "End") {
      e.preventDefault();
      commitTab(TABS.length - 1, true);
    }
  });

  syncAriaSelected();
  syncCart();
  syncLayout();

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(syncLayout);
    ro.observe(bar);
  }

  window.addEventListener("hashchange", syncRoute);
  window.addEventListener("popstate", syncRoute);
  window.addEventListener("vk-route-change", syncRoute);
  window.addEventListener("vk-ui-updated", syncCart);
  window.addEventListener("storage", syncCart);
}

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
  const mq = window.matchMedia("(max-width: 1023px)");
  const onMqChange = (e: MediaQueryListEvent) => {
    if (e.matches) mountMobileNav();
  };
  if (typeof mq.addEventListener === "function") mq.addEventListener("change", onMqChange);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountMobileNav);
} else {
  mountMobileNav();
}
