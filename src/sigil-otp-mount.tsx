import React, { useEffect, useState, useCallback } from "react";
import { createRoot, type Root } from "react-dom/client";
import { OtpInput, type OtpStatus } from "@/components/ui/otp-input";

declare global {
  interface Window {
    __vkSetOtpValue?: (val: string) => void;
    __vkSetOtpPhase?: (phase: OtpStatus | string, errorMessage?: string) => void;
    __vkFocusOtp?: () => void;
    clearOtpError?: () => void;
    submitEmailOtp?: (ev?: Event) => void;
  }
}

function mapToOtpStatus(raw: string): OtpStatus {
  if (raw === "checking" || raw === "verifying") return "verifying";
  if (raw === "ok" || raw === "success") return "success";
  if (raw === "error") return "error";
  return "idle";
}

function OtpInputBridge() {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<OtpStatus>("idle");

  const syncHiddenInput = useCallback((nextVal: string) => {
    const hidden = document.getElementById("cf-auth-otp-input") as HTMLInputElement | null;
    if (hidden) hidden.value = nextVal;
  }, []);

  useEffect(() => {
    window.__vkSetOtpValue = (nextVal: string) => {
      const clean = String(nextVal || "").replace(/\D/g, "").slice(0, 6);
      setValue(clean);
      syncHiddenInput(clean);
    };
    window.__vkSetOtpPhase = (nextPhase: OtpStatus | string) => {
      setStatus(mapToOtpStatus(String(nextPhase || "idle")));
    };
    window.__vkFocusOtp = () => {
      const el = document.querySelector("#cf-auth-otp-sigil-root .ui-otp__input") as HTMLInputElement | null;
      if (el && typeof el.focus === "function") {
        el.focus({ preventScroll: true });
      }
    };
    return () => {
      delete window.__vkSetOtpValue;
      delete window.__vkSetOtpPhase;
      delete window.__vkFocusOtp;
    };
  }, [syncHiddenInput]);

  // Keep the OTP boxes above the mobile soft keyboard using visualViewport
  useEffect(() => {
    const modal = document.getElementById("cloudflare-auth-modal");
    const otpStep = document.getElementById("cf-auth-step-otp");
    const otpRoot = document.getElementById("cf-auth-otp-sigil-root");
    const card = otpStep?.parentElement as HTMLElement | null;
    if (!modal || !otpStep || !otpRoot || !card) return;

    const saved = {
      modalTop: modal.style.top,
      modalBottom: modal.style.bottom,
      modalHeight: modal.style.height,
      modalAlign: modal.style.alignItems,
      modalPadTop: modal.style.paddingTop,
      modalPadBottom: modal.style.paddingBottom,
      cardMaxHeight: card.style.maxHeight,
    };
    let applied = false;

    const reset = () => {
      if (!applied) return;
      modal.style.top = saved.modalTop;
      modal.style.bottom = saved.modalBottom;
      modal.style.height = saved.modalHeight;
      modal.style.alignItems = saved.modalAlign;
      modal.style.paddingTop = saved.modalPadTop;
      modal.style.paddingBottom = saved.modalPadBottom;
      card.style.maxHeight = saved.cardMaxHeight;
      applied = false;
    };

    const isOtpVisible = () =>
      !modal.classList.contains("hidden") && !otpStep.classList.contains("hidden");

    const scrollOtpIntoView = () => {
      if (!isOtpVisible()) return;
      try {
        otpRoot.scrollIntoView({ block: "center", behavior: "auto" });
      } catch {
        // Fallback for older WebViews
        otpRoot.scrollIntoView(false);
      }
    };

    const syncViewport = () => {
      if (!isOtpVisible()) {
        reset();
        return;
      }
      const vv = window.visualViewport;
      if (!vv) return;
      const layoutH = document.documentElement.clientHeight || window.innerHeight;
      const keyboardOpen = vv.height < layoutH - 100;
      if (!keyboardOpen) {
        reset();
        return;
      }
      const vHeight = Math.max(240, Math.round(vv.height));
      const padY = 8;
      modal.style.top = `${Math.max(0, Math.round(vv.offsetTop))}px`;
      modal.style.bottom = "auto";
      modal.style.height = `${vHeight}px`;
      modal.style.alignItems = "flex-start";
      modal.style.paddingTop = `${padY}px`;
      modal.style.paddingBottom = `${padY}px`;
      card.style.maxHeight = `${Math.max(220, vHeight - padY * 2)}px`;
      applied = true;
      requestAnimationFrame(scrollOtpIntoView);
    };

    const handleFocusIn = () => {
      window.setTimeout(syncViewport, 80);
      window.setTimeout(syncViewport, 280);
    };
    const handleFocusOut = () => {
      window.setTimeout(syncViewport, 120);
    };

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener("resize", syncViewport);
      vv.addEventListener("scroll", syncViewport);
    }
    window.addEventListener("resize", syncViewport);
    otpRoot.addEventListener("focusin", handleFocusIn);
    otpRoot.addEventListener("focusout", handleFocusOut);

    const observer = new MutationObserver(() => {
      if (!isOtpVisible()) {
        reset();
      } else {
        window.setTimeout(syncViewport, 60);
      }
    });
    observer.observe(modal, { attributes: true, attributeFilter: ["class"] });
    observer.observe(otpStep, { attributes: true, attributeFilter: ["class"] });

    syncViewport();

    return () => {
      reset();
      observer.disconnect();
      if (vv) {
        vv.removeEventListener("resize", syncViewport);
        vv.removeEventListener("scroll", syncViewport);
      }
      window.removeEventListener("resize", syncViewport);
      otpRoot.removeEventListener("focusin", handleFocusIn);
      otpRoot.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  const handleChange = useCallback(
    (code: string) => {
      setValue(code);
      syncHiddenInput(code);
      // Only reset error when the user types again, not when clearOnError empties the field
      if (status === "error" && code) {
        setStatus("idle");
        if (typeof window.clearOtpError === "function") {
          window.clearOtpError();
        }
      }
    },
    [status, syncHiddenInput],
  );

  const handleComplete = useCallback(
    (code: string) => {
      syncHiddenInput(code);
      if (typeof window.clearOtpError === "function") {
        window.clearOtpError();
      }
      if (typeof window.submitEmailOtp === "function") {
        window.submitEmailOtp();
      }
    },
    [syncHiddenInput],
  );

  return (
    <OtpInput
      length={6}
      separator={false}
      numeric
      align="center"
      value={value}
      status={status}
      clearOnError
      successLabel="Verified"
      onChange={handleChange}
      onComplete={handleComplete}
      disabled={status === "verifying" || status === "success"}
      autoFocus
    />
  );
}

let otpInputRoot: Root | null = null;
export function mountOtpInput() {
  const container = document.getElementById("cf-auth-otp-sigil-root");
  if (!container) return;
  if (!otpInputRoot) {
    otpInputRoot = createRoot(container);
    otpInputRoot.render(
      <React.StrictMode>
        <OtpInputBridge />
      </React.StrictMode>,
    );
  }
}

if (typeof window !== "undefined") {
  mountOtpInput();
}
