import React, { useEffect, useMemo, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { Store, LayoutGrid, Package, ShoppingBag } from "lucide-react";
import {
  LiquidGlassTabBar,
  type LiquidGlassTabItem,
} from "@/components/ui/liquid-glass-tab-bar";

declare global {
  interface Window {
    navigateTo?: (route: string, param?: string) => void;
    Store?: {
      getCartSummary?: () => { itemsCount?: number };
    };
  }
}

type StorefrontTabId = "home" | "catalog" | "orders" | "cart";

function resolveTabFromHash(): StorefrontTabId {
  if (typeof window === "undefined") return "home";
  const hash = (window.location.hash || "").toLowerCase();
  if (hash.startsWith("#/catalog") || hash.startsWith("#/product")) {
    return "catalog";
  }
  if (hash.startsWith("#/orders") || hash.startsWith("#/account")) {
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

  useEffect(() => {
    const syncRoute = (ev?: Event) => {
      const customRoute = (ev as CustomEvent<{ route?: string }>)?.detail?.route;
      if (customRoute) {
        if (customRoute === "catalog" || customRoute === "product") {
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
    setActiveTab(nextId);
    if (typeof window.navigateTo === "function") {
      if (nextId === "catalog") {
        window.navigateTo("catalog", "all");
      } else {
        window.navigateTo(nextId);
      }
    } else {
      window.location.hash = nextId === "home" ? "#/" : `#/${nextId}`;
    }
  }, []);

  const items: LiquidGlassTabItem[] = useMemo(
    () => [
      {
        id: "home",
        label: "Home",
        icon: <Store className="h-[22px] w-[22px]" strokeWidth={2.1} aria-hidden="true" />,
      },
      {
        id: "catalog",
        label: "Catalogue",
        icon: <LayoutGrid className="h-[22px] w-[22px]" strokeWidth={2.1} aria-hidden="true" />,
      },
      {
        id: "orders",
        label: "Orders",
        icon: <Package className="h-[22px] w-[22px]" strokeWidth={2.1} aria-hidden="true" />,
      },
      {
        id: "cart",
        label: "Bag",
        icon: (
          <span className="relative inline-flex items-center justify-center">
            <ShoppingBag className="h-[22px] w-[22px]" strokeWidth={2.1} aria-hidden="true" />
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

function mountMobileNav() {
  const rootEl = document.getElementById("mobile-liquid-glass-nav-root");
  if (!rootEl) return;
  createRoot(rootEl).render(
    <React.StrictMode>
      <MobileLiquidGlassNav />
    </React.StrictMode>
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountMobileNav);
} else {
  mountMobileNav();
}
