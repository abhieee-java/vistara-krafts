import React, { useEffect, useMemo, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  LiquidGlassTabBar,
  type LiquidGlassTabItem,
} from "@/components/ui/liquid-glass-tab-bar";

/* Lightweight inline SVGs so lucide-react stays out of the initial entry bundle */
const StoreNavIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
    <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
    <path d="M2 7h20" />
    <path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />
  </svg>
);

const CatalogNavIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect width="7" height="7" x="3" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="14" rx="1" />
    <rect width="7" height="7" x="3" y="14" rx="1" />
  </svg>
);

const OrdersNavIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
    <path d="M12 22V12" />
    <path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7" />
    <path d="m7.5 4.27 9 5.15" />
  </svg>
);

const BagNavIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
    <path d="M3 6h18" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </svg>
);

declare global {
  interface Window {
    navigateTo?: (route: string, param?: string) => void;
    __vkLoadReviewSheet?: () => Promise<unknown>;
    __vkLoadCheckoutSheet?: () => Promise<unknown>;
    __vkLoadSigilOtp?: () => Promise<unknown>;
    Store?: {
      getCartSummary?: () => { itemsCount?: number };
    };
  }
}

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

function resolveTabFromHash(): StorefrontTabId {
  if (typeof window === "undefined") return "home";
  const hash = (window.location.hash || "").toLowerCase();
  if (hash.startsWith("#/catalog") || hash.startsWith("#/product")) {
    return "catalog";
  }
  if (hash.startsWith("#/orders") || hash.startsWith("#/order/") || hash.startsWith("#/order-detail") || hash.startsWith("#/account")) {
    return "orders";
  }
  if (hash.startsWith("#/cart") || hash.startsWith("#/checkout")) {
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

function MobileLiquidGlassNav() {
  const [activeTab, setActiveTab] = useState<StorefrontTabId>(() =>
    resolveTabFromHash()
  );
  const [cartCount, setCartCount] = useState<number>(() => readCartCount());
  const lastCatalogRouteRef = React.useRef<{ route: "catalog" | "product"; param?: string }>({
    route: (typeof window !== "undefined" && (window.location.hash || "").toLowerCase().startsWith("#/product/"))
      ? "product"
      : "catalog",
    param: (typeof window !== "undefined" && (window.location.hash || "").toLowerCase().startsWith("#/product/"))
      ? window.location.hash.replace(/^#\/product\//i, "").split("?")[0]
      : undefined,
  });

  useEffect(() => {
    const syncRoute = (ev?: Event) => {
      const detail = (ev as CustomEvent<{ route?: string; param?: string }>)?.detail;
      const customRoute = detail?.route;
      const rawHash = (window.location.hash || "").toLowerCase();
      if (rawHash.startsWith("#/product/")) {
        const pid = window.location.hash.replace(/^#\/product\//i, "").split("?")[0];
        if (pid) lastCatalogRouteRef.current = { route: "product", param: pid };
      } else if (rawHash.startsWith("#/catalog")) {
        lastCatalogRouteRef.current = { route: "catalog" };
      }
      if (customRoute) {
        if (customRoute === "catalog") {
          lastCatalogRouteRef.current = { route: "catalog" };
          setActiveTab("catalog");
        } else if (customRoute === "product") {
          if (detail?.param) lastCatalogRouteRef.current = { route: "product", param: detail.param };
          setActiveTab("catalog");
        } else if (customRoute === "orders" || customRoute === "account") {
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

    const syncCart = () => {
      setCartCount(readCartCount());
    };

    syncRoute();
    syncCart();

    window.addEventListener("hashchange", syncRoute);
    window.addEventListener("popstate", syncRoute);
    window.addEventListener("vk-route-change", syncRoute);
    window.addEventListener("vk-ui-updated", syncCart);
    window.addEventListener("storage", syncCart);

    return () => {
      window.removeEventListener("hashchange", syncRoute);
      window.removeEventListener("popstate", syncRoute);
      window.removeEventListener("vk-route-change", syncRoute);
      window.removeEventListener("vk-ui-updated", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  const handleTabChange = useCallback((id: string) => {
    const nextId = id as StorefrontTabId;
    const rawHash = (window.location.hash || "").toLowerCase();
    const isAlreadyOnExactRoute =
      (nextId === "home" && (rawHash === "" || rawHash === "#" || rawHash === "#/" || rawHash === "#/home")) ||
      (nextId === "catalog" && rawHash.startsWith("#/catalog")) ||
      (nextId === "orders" && (rawHash.startsWith("#/orders") || rawHash.startsWith("#/account"))) ||
      (nextId === "cart" && (rawHash.startsWith("#/cart") || rawHash.startsWith("#/checkout")));

    setActiveTab(nextId);

    // Never reload/reset the current page when tapping or double-tapping the already-active tab
    if (isAlreadyOnExactRoute) {
      if (window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (typeof window.navigateTo === "function") {
      if (nextId === "catalog") {
        // If returning from another tab and a product was open in Catalogue, restore that product;
        // if already on a product page and tapping Catalogue, return to the full catalogue grid.
        if (!rawHash.startsWith("#/product/") && lastCatalogRouteRef.current.route === "product" && lastCatalogRouteRef.current.param) {
          window.navigateTo("product", lastCatalogRouteRef.current.param);
        } else {
          window.navigateTo("catalog");
        }
      } else {
        window.navigateTo(nextId);
      }
    } else {
      if (nextId === "catalog" && !rawHash.startsWith("#/product/") && lastCatalogRouteRef.current.route === "product" && lastCatalogRouteRef.current.param) {
        window.location.hash = `#/product/${lastCatalogRouteRef.current.param}`;
      } else {
        window.location.hash = nextId === "home" ? "#/" : `#/${nextId}`;
      }
    }
  }, []);

  const items: LiquidGlassTabItem[] = useMemo(
    () => [
      {
        id: "home",
        label: "Home",
        icon: <StoreNavIcon />,
      },
      {
        id: "catalog",
        label: "Catalogue",
        icon: <CatalogNavIcon />,
      },
      {
        id: "orders",
        label: "Orders",
        icon: <OrdersNavIcon />,
      },
      {
        id: "cart",
        label: "Bag",
        icon: (
          <span className="relative inline-flex items-center justify-center">
            <BagNavIcon />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#9e3322] text-white text-[9px] font-bold leading-none flex items-center justify-center border border-white shadow-xs">
                {cartCount}
              </span>
            )}
          </span>
        ),
      },
    ],
    [cartCount]
  );

  return (
    <LiquidGlassTabBar
      items={items}
      value={activeTab}
      onChange={handleTabChange}
      className="mx-auto"
    />
  );
}

let isMobileNavMounted = false;
function mountMobileNav() {
  if (isMobileNavMounted) return;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function" && !window.matchMedia("(max-width: 1023px)").matches) {
    return;
  }
  const rootEl = document.getElementById("mobile-liquid-glass-nav-root");
  if (!rootEl) return;
  isMobileNavMounted = true;
  createRoot(rootEl).render(
    <React.StrictMode>
      <MobileLiquidGlassNav />
    </React.StrictMode>
  );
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
