import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Lock } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";

export interface CheckoutSheetOpenPayload {
  title?: string;
  subtitle?: string;
  itemsLine: string;
  payableFormatted: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  showEditPersonalization?: boolean;
}

declare global {
  interface Window {
    __vkOpenReactCheckoutSheet?: (payload: CheckoutSheetOpenPayload) => void;
    __vkCloseReactCheckoutSheet?: (opts?: { skipFocusRestore?: boolean }) => void;
    __vkEditCheckoutPersonalization?: () => void;
    submitCheckoutOrder?: (ev: Event | React.FormEvent) => void;
    closeModalById?: (id: string) => void;
    syncBodyModalLock?: () => void;
  }
}

function sanitizeIndianPhone(raw: string): string {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function CheckoutSheetHost() {
  const [open, setOpen] = useState(false);
  const [meta, setMeta] = useState<CheckoutSheetOpenPayload>({
    title: "Confirm delivery",
    subtitle: "Check your address before paying",
    itemsLine: "1 item · Delivery ₹99",
    payableFormatted: "₹0",
    name: "",
    phone: "",
    address: "",
    city: "",
    pincode: "",
    showEditPersonalization: false,
  });

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");

  const [overlayStyle, setOverlayStyle] = useState<React.CSSProperties>({});
  const [sheetStyle, setSheetStyle] = useState<React.CSSProperties>({});
  const [isKbOpen, setIsKbOpen] = useState(false);
  const [inlineFooter, setInlineFooter] = useState(false);

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const addressRef = useRef<HTMLTextAreaElement | null>(null);
  const prevOpenerRef = useRef<HTMLElement | null>(null);

  const syncAddressHeight = useCallback((el?: HTMLTextAreaElement | null) => {
    const ta = el || addressRef.current;
    if (!ta) return;
    const minH = 40; // 1 line (22px + 16px padding + 2px border)
    const maxH = 132;
    ta.style.height = `${minH}px`;
    const contentH = ta.scrollHeight + 2;
    const nextH = Math.min(maxH, Math.max(minH, contentH));
    ta.style.height = `${nextH}px`;
    ta.style.overflowY = contentH > maxH ? "auto" : "hidden";
  }, []);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => syncAddressHeight());
    return () => cancelAnimationFrame(raf);
  }, [open, address, syncAddressHeight]);

  const persistDraft = useCallback(
    (next: { name?: string; phone?: string; address?: string; city?: string; pincode?: string }) => {
      const storeApi = (window as unknown as { Store?: { saveCheckoutDraft?: (d: Record<string, unknown>) => void } }).Store;
      if (typeof window === "undefined" || !storeApi?.saveCheckoutDraft) return;
      storeApi.saveCheckoutDraft({
        name: next.name ?? name,
        phone: next.phone ?? phone,
        address: next.address ?? address,
        city: next.city ?? city,
        pincode: next.pincode ?? pincode,
        paymentMethod: "UPI Instant (GPay / PhonePe)",
        giftWrap: false,
      });
    },
    [name, phone, address, city, pincode]
  );

  const clearFieldError = (inputId: string, errId: string) => {
    const inp = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (inp) {
      inp.removeAttribute("aria-invalid");
      inp.classList.remove("border-[#9e3322]");
    }
    if (err) {
      err.textContent = "";
      err.classList.add("hidden");
    }
  };

  const ensureFieldVisible = useCallback((target: HTMLElement | null) => {
    const body = scrollBodyRef.current;
    if (!body || !target || !body.contains(target)) return;
    const group = target.closest(".vk-chk-group") || target;
    const bodyRect = body.getBoundingClientRect();
    const groupRect = group.getBoundingClientRect();
    if (groupRect.top < bodyRect.top + 8) {
      body.scrollTop += groupRect.top - (bodyRect.top + 8);
    } else if (groupRect.bottom > bodyRect.bottom - 8) {
      body.scrollTop += groupRect.bottom - (bodyRect.bottom - 8);
    }
  }, []);

  const closeSheet = useCallback((opts?: { skipFocusRestore?: boolean }) => {
    setOpen(false);
    setOverlayStyle({});
    setSheetStyle({});
    setIsKbOpen(false);
    setInlineFooter(false);
    if (typeof window.syncBodyModalLock === "function") {
      setTimeout(() => window.syncBodyModalLock?.(), 10);
    }
    if (!opts?.skipFocusRestore) {
      const opener = prevOpenerRef.current;
      if (opener && typeof opener.focus === "function" && document.contains(opener)) {
        setTimeout(() => {
          try {
            opener.focus();
          } catch (_e) {}
        }, 40);
      }
    }
  }, []);

  useEffect(() => {
    window.__vkOpenReactCheckoutSheet = (payload: CheckoutSheetOpenPayload) => {
      const active = document.activeElement as HTMLElement | null;
      if (active && active !== document.body && !active.closest("#checkout-modal")) {
        prevOpenerRef.current = active;
      }
      setMeta(payload);
      setName(payload.name || "");
      setPhone(sanitizeIndianPhone(payload.phone || ""));
      setAddress(payload.address || "");
      setCity(payload.city || "");
      setPincode(payload.pincode || "");
      setOpen(true);
      setTimeout(() => {
        clearFieldError("chk-name", "chk-name-err");
        clearFieldError("chk-phone", "chk-phone-err");
        clearFieldError("chk-address", "chk-address-err");
        clearFieldError("chk-city", "chk-city-err");
        clearFieldError("chk-pincode", "chk-pincode-err");
        window.syncBodyModalLock?.();
      }, 0);
    };

    window.__vkCloseReactCheckoutSheet = (opts) => closeSheet(opts);

    return () => {
      delete window.__vkOpenReactCheckoutSheet;
      delete window.__vkCloseReactCheckoutSheet;
    };
  }, [closeSheet]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    const syncViewport = () => {
      const isMobile = window.innerWidth < 640;
      const vv = window.visualViewport;
      if (isMobile) {
        const availH = vv ? Math.max(240, Math.round(vv.height)) : window.innerHeight;
        const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
        const kb = Boolean(vv && vv.height < window.innerHeight * 0.78);
        if (kb || offsetTop > 0) {
          setOverlayStyle({ top: `${offsetTop}px`, height: `${availH}px`, bottom: "auto" });
          setSheetStyle({ maxHeight: `${availH}px` });
        } else {
          setOverlayStyle((prev) => (Object.keys(prev).length ? {} : prev));
          setSheetStyle((prev) => (Object.keys(prev).length ? {} : prev));
        }
        setIsKbOpen(kb);
        setInlineFooter(kb && availH < 430);
      } else {
        setOverlayStyle((prev) => (Object.keys(prev).length ? {} : prev));
        setSheetStyle((prev) => (Object.keys(prev).length ? {} : prev));
        setIsKbOpen(false);
        setInlineFooter(false);
      }
      const active = document.activeElement as HTMLElement | null;
      if (active && scrollBodyRef.current?.contains(active)) {
        requestAnimationFrame(() => ensureFieldVisible(active));
      }
    };

    const onFocusIn = (ev: FocusEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target || !scrollBodyRef.current?.contains(target)) return;
      setTimeout(() => {
        syncViewport();
        ensureFieldVisible(target);
      }, 60);
    };

    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        window.closeModalById?.("checkout-modal");
      }
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", syncViewport);
    vv?.addEventListener("scroll", syncViewport);
    window.addEventListener("resize", syncViewport);
    document.addEventListener("keydown", onEsc);
    const bodyEl = scrollBodyRef.current;
    bodyEl?.addEventListener("focusin", onFocusIn);

    return () => {
      vv?.removeEventListener("resize", syncViewport);
      vv?.removeEventListener("scroll", syncViewport);
      window.removeEventListener("resize", syncViewport);
      document.removeEventListener("keydown", onEsc);
      bodyEl?.removeEventListener("focusin", onFocusIn);
    };
  }, [open, ensureFieldVisible]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (typeof window.closeModalById === "function") {
        window.closeModalById("checkout-modal");
      } else {
        closeSheet();
      }
    }
  };

  const footerNode = (
    <div
      id="checkout-footer"
      className={
        inlineFooter
          ? "pt-2 flex flex-col gap-1.5 bg-white"
          : "shrink-0 bg-white px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom,0px))] border-t border-gray-100 flex flex-col gap-1.5"
      }
    >
      <div className="flex flex-col gap-0.5">
        {!isKbOpen && (
          <span id="checkout-modal-items-count" className="text-xs text-gray-500 font-medium truncate">
            {meta.itemsLine}
          </span>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-gray-900 tracking-tight">Total to pay</span>
          <span
            id="checkout-modal-payable"
            className="font-spec-numeral text-xl font-bold text-gray-900 tracking-tight"
          >
            {meta.payableFormatted}
          </span>
        </div>
      </div>

      <button
        type="submit"
        id="checkout-submit-btn"
        className="btn-shimmer group w-full min-h-[44px] h-[44px] rounded-xl bg-primary hover:bg-[#06244c] text-white text-[15px] font-semibold shadow-xs shrink-0 cursor-pointer flex items-center justify-center active:scale-[0.98] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
      >
        <span id="checkout-submit-btn-text">Pay {meta.payableFormatted}</span>
      </button>

      {!isKbOpen && (
        <p
          id="checkout-footer-privacy"
          className="text-[11px] text-center text-gray-500 flex items-center justify-center gap-1.5 leading-tight"
        >
          <Lock className="w-3 h-3 text-gray-400 shrink-0" aria-hidden="true" />
          <span>Secure payment via Razorpay</span>
          <span aria-hidden="true">·</span>
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-700"
          >
            Privacy Policy
          </a>
        </p>
      )}
    </div>
  );

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      overlayId="checkout-modal"
      sheetId="checkout-form"
      titleId="checkout-modal-title"
      subtitleId="checkout-modal-subtitle"
      title={meta.title || "Confirm delivery"}
      subtitle={meta.subtitle || "Check your address before paying"}
      closeAriaLabel="Close delivery confirmation"
      scrollBodyRef={scrollBodyRef}
      overlayStyle={overlayStyle}
      sheetStyle={sheetStyle}
      inlineFooter={inlineFooter}
      headerExtra={
        meta.showEditPersonalization ? (
          <button
            id="checkout-edit-personalization-btn"
            type="button"
            onClick={() => window.__vkEditCheckoutPersonalization?.()}
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#9e3322] hover:underline cursor-pointer"
          >
            ← Edit Personalization
          </button>
        ) : null
      }
      onFormSubmit={(e) => {
        if (typeof window.submitCheckoutOrder === "function") {
          window.submitCheckoutOrder(e);
        }
      }}
      footer={footerNode}
    >
      <input type="hidden" id="chk-payment" value="UPI Instant (GPay / PhonePe)" />

      {/* Full name */}
      <div className="vk-chk-group flex flex-col gap-1 shrink-0">
        <label htmlFor="chk-name" className="text-[14px] leading-[1.3] font-semibold text-gray-800 block">
          Full name
        </label>
        <input
          id="chk-name"
          type="text"
          required
          autoComplete="shipping name"
          aria-describedby="chk-name-err"
          value={name}
          onChange={(e) => {
            const v = e.target.value;
            setName(v);
            clearFieldError("chk-name", "chk-name-err");
            persistDraft({ name: v });
          }}
          placeholder="Enter full name"
          className="w-full min-h-[40px] h-[40px] px-3 py-1.5 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] transition-colors outline-none box-border leading-normal"
        />
        <p id="chk-name-err" className="hidden text-xs text-[#9e3322] font-semibold" role="alert" />
      </div>

      {/* Mobile number */}
      <div className="vk-chk-group flex flex-col gap-1 shrink-0">
        <label htmlFor="chk-phone" className="text-[14px] leading-[1.3] font-semibold text-gray-800 block">
          Mobile number
        </label>
        <div className="flex items-center w-full min-h-[40px] h-[40px] rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 bg-white overflow-hidden transition-colors box-border">
          <span
            aria-hidden="true"
            className="px-3 h-full flex items-center bg-[#f5f3ee] border-r border-[#e5e2dc] text-[14px] font-semibold text-gray-700 font-spec-numeral select-none shrink-0"
          >
            +91
          </span>
          <input
            id="chk-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            pattern="[0-9]{10}"
            required
            autoComplete="shipping tel-national"
            aria-describedby="chk-phone-err"
            value={phone}
            onChange={(e) => {
              const v = sanitizeIndianPhone(e.target.value);
              setPhone(v);
              clearFieldError("chk-phone", "chk-phone-err");
              persistDraft({ phone: v });
            }}
            placeholder="10-digit mobile number"
            className="flex-1 min-w-0 h-full px-3 py-1.5 bg-transparent font-spec-numeral text-[16px] text-gray-900 placeholder:text-gray-400 placeholder:text-[16px] outline-none box-border leading-normal"
          />
          {phone.length > 0 && phone.length < 10 && (
            <span className="pr-3 text-[11px] font-spec-numeral text-gray-400 select-none shrink-0">
              {phone.length}/10
            </span>
          )}
        </div>
        <p id="chk-phone-err" className="hidden text-xs text-[#9e3322] font-semibold" role="alert" />
      </div>

      {/* Street address */}
      <div className="vk-chk-group flex flex-col gap-1 shrink-0">
        <label htmlFor="chk-address" className="text-[14px] leading-[1.3] font-semibold text-gray-800 block">
          Street address
        </label>
        <textarea
          ref={addressRef}
          id="chk-address"
          rows={1}
          required
          autoComplete="shipping street-address"
          aria-describedby="chk-address-err"
          value={address}
          onChange={(e) => {
            const v = e.target.value;
            setAddress(v);
            syncAddressHeight(e.currentTarget);
            clearFieldError("chk-address", "chk-address-err");
            persistDraft({ address: v });
          }}
          onInput={(e) => syncAddressHeight(e.currentTarget)}
          onPaste={(e) => {
            const target = e.currentTarget;
            requestAnimationFrame(() => syncAddressHeight(target));
          }}
          placeholder="House no., street, locality"
          style={{ height: "40px", overflowY: "hidden" }}
          className="w-full min-h-[40px] py-2 px-3 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] resize-none transition-colors outline-none leading-[22px] box-border"
        />
        <p id="chk-address-err" className="hidden text-xs text-[#9e3322] font-semibold" role="alert" />
      </div>

      {/* City & PIN code */}
      <div className="vk-city-pin-grid shrink-0">
        <div className="vk-chk-group flex flex-col gap-1 min-w-0">
          <label htmlFor="chk-city" className="text-[14px] leading-[1.3] font-semibold text-gray-800 block">
            City
          </label>
          <input
            id="chk-city"
            type="text"
            required
            autoComplete="shipping address-level2"
            aria-describedby="chk-city-err"
            value={city}
            onChange={(e) => {
              const v = e.target.value;
              setCity(v);
              clearFieldError("chk-city", "chk-city-err");
              persistDraft({ city: v });
            }}
            placeholder="City"
            className="w-full min-h-[40px] h-[40px] px-3 py-1.5 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] transition-colors outline-none box-border leading-normal"
          />
          <p id="chk-city-err" className="hidden text-xs text-[#9e3322] font-semibold" role="alert" />
        </div>

        <div className="vk-chk-group flex flex-col gap-1 min-w-0">
          <label htmlFor="chk-pincode" className="text-[14px] leading-[1.3] font-semibold text-gray-800 block">
            PIN code
          </label>
          <input
            id="chk-pincode"
            type="text"
            inputMode="numeric"
            required
            maxLength={6}
            pattern="[1-9][0-9]{5}"
            autoComplete="shipping postal-code"
            aria-describedby="chk-pincode-err"
            value={pincode}
            onChange={(e) => {
              const v = e.target.value;
              setPincode(v);
              clearFieldError("chk-pincode", "chk-pincode-err");
              persistDraft({ pincode: v });
            }}
            placeholder="6 digits"
            className="w-full min-h-[40px] h-[40px] px-3 py-1.5 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 font-spec-numeral text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] transition-colors outline-none box-border leading-normal"
          />
          <p id="chk-pincode-err" className="hidden text-xs text-[#9e3322] font-semibold" role="alert" />
        </div>
      </div>
    </Sheet>
  );
}

export function mountCheckoutSheetHost() {
  if (typeof document === "undefined") return;
  // Remove static HTML fallback modal so there are never duplicate #checkout-modal IDs
  const staticFallback = document.getElementById("checkout-modal");
  if (staticFallback && !staticFallback.closest("#vk-react-checkout-root")) {
    staticFallback.remove();
  }
  let host = document.getElementById("vk-react-checkout-root");
  if (!host) {
    host = document.createElement("div");
    host.id = "vk-react-checkout-root";
    document.body.appendChild(host);
  }
  if (!host.dataset.reactMounted) {
    host.dataset.reactMounted = "true";
    createRoot(host).render(
      <React.StrictMode>
        <CheckoutSheetHost />
      </React.StrictMode>
    );
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountCheckoutSheetHost);
  } else {
    mountCheckoutSheetHost();
  }
}
