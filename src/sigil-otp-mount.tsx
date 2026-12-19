import React, { useEffect, useState, useCallback } from "react";
import { createRoot, type Root } from "react-dom/client";
import SigilOtpField, { type OtpPhase } from "@/components/ui/sigil-otp-field";

declare global {
  interface Window {
    __vkSetOtpValue?: (val: string) => void;
    __vkSetOtpPhase?: (phase: OtpPhase, errorMessage?: string) => void;
    __vkFocusOtp?: () => void;
    clearOtpError?: () => void;
    submitEmailOtp?: (ev?: Event) => void;
  }
}

function SigilOtpBridge() {
  const [value, setValue] = useState("");
  const [phase, setPhase] = useState<OtpPhase>("idle");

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
    window.__vkSetOtpPhase = (nextPhase: OtpPhase) => {
      setPhase(nextPhase);
    };
    window.__vkFocusOtp = () => {
      const firstInput = document.querySelector("#cf-auth-otp-sigil-root .sg-input") as HTMLInputElement | null;
      if (firstInput && typeof firstInput.focus === "function") {
        firstInput.focus({ preventScroll: true });
      }
    };
    return () => {
      delete window.__vkSetOtpValue;
      delete window.__vkSetOtpPhase;
      delete window.__vkFocusOtp;
    };
  }, [syncHiddenInput]);

  const handleChange = useCallback(
    (nextVal: string) => {
      const clean = nextVal.replace(/\D/g, "").slice(0, 6);
      setValue(clean);
      syncHiddenInput(clean);
      if (clean.length === 0) {
        setPhase("idle");
      } else {
        setPhase("filling");
      }
    },
    [syncHiddenInput],
  );

  const handleTypingAfterError = useCallback(() => {
    setPhase("filling");
    if (typeof window.clearOtpError === "function") {
      window.clearOtpError();
    }
  }, []);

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
    <SigilOtpField
      length={6}
      value={value}
      onChange={handleChange}
      phase={phase}
      onTypingAfterError={handleTypingAfterError}
      onComplete={handleComplete}
      ariaLabel="6-digit verification code"
    />
  );
}

let sigilOtpRoot: Root | null = null;
export function mountSigilOtp() {
  const container = document.getElementById("cf-auth-otp-sigil-root");
  if (!container) return;
  if (!sigilOtpRoot) {
    sigilOtpRoot = createRoot(container);
    sigilOtpRoot.render(
      <React.StrictMode>
        <SigilOtpBridge />
      </React.StrictMode>,
    );
  }
}

if (typeof window !== "undefined") {
  mountSigilOtp();
}
