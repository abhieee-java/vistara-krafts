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
