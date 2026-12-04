import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion } from "framer-motion";
import { PhotoReviewForm, type ReviewPayload } from "@/components/ui/photo-review-form";

interface ReviewSubmitInput {
  rating: number;
  tags: string[];
  text: string;
  photos: string[];
}

interface StoreReviewApi {
  submitProductReview?: (
    productId: string,
    data: ReviewSubmitInput
  ) => Promise<Record<string, unknown>>;
}

declare global {
  interface Window {
    __vkOpenReactReviewSheet?: (productId: string, productName?: string) => void;
    __vkCloseReactReviewSheet?: () => void;
    syncBodyModalLock?: () => void;
  }
}

function getReviewStore(): StoreReviewApi | undefined {
  return (window as unknown as { Store?: StoreReviewApi }).Store;
}

async function compressPhotoToDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read photo file."));
    reader.readAsDataURL(file);
  });

  if (typeof Image === "undefined" || typeof document === "undefined") {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 960;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function ReviewSheetHost() {
  const [openState, setOpenState] = useState<{
    isOpen: boolean;
    productId: string;
    productName: string;
  }>({
    isOpen: false,
    productId: "",
    productName: "",
  });
  const [formKey, setFormKey] = useState(0);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const closeSheet = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenState((prev) => ({ ...prev, isOpen: false }));
    document.body.classList.remove("vk-review-sheet-open");
    if (typeof window.syncBodyModalLock === "function") {
      window.syncBodyModalLock();
    }
    const prevEl = previousFocusRef.current;
    previousFocusRef.current = null;
    if (prevEl && typeof prevEl.focus === "function") {
      try {
        prevEl.focus();
      } catch {
        // ignore focus restore failure
      }
    }
  }, []);

  const openSheet = useCallback((productId: string, productName = "") => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setOpenState({ isOpen: true, productId, productName });
    setFormKey((k) => k + 1);
    document.body.classList.add("vk-review-sheet-open");
    if (typeof window.syncBodyModalLock === "function") {
      window.syncBodyModalLock();
    }
  }, []);

  useEffect(() => {
    window.__vkOpenReactReviewSheet = openSheet;
    window.__vkCloseReactReviewSheet = closeSheet;

    const onOpenEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ productId?: string; productName?: string }>).detail;
      if (detail?.productId) {
        openSheet(detail.productId, detail.productName || "");
      }
    };
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && openState.isOpen) {
        ev.preventDefault();
        closeSheet();
      }
    };

    window.addEventListener("vk-open-review-sheet", onOpenEvent);
    document.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("vk-open-review-sheet", onOpenEvent);
      document.removeEventListener("keydown", onEsc);
    };
  }, [openSheet, closeSheet, openState.isOpen]);

  const handleSubmit = async (payload: ReviewPayload) => {
    const storeApi = getReviewStore();
    if (!storeApi?.submitProductReview) {
      throw new Error("Storefront review service is unavailable right now.");
    }
    const compressedPhotos = await Promise.all(
      payload.photos.slice(0, 4).map((f) => compressPhotoToDataUrl(f))
    );
    const saved = await storeApi.submitProductReview(openState.productId, {
      rating: payload.rating,
      tags: payload.highlights,
      text: payload.text,
      photos: compressedPhotos,
    });

    window.dispatchEvent(
      new CustomEvent("vk-review-submitted", {
        detail: { productId: openState.productId, review: saved },
      })
    );

    closeTimerRef.current = window.setTimeout(() => {
      closeSheet();
    }, 650);
  };

  return (
    <AnimatePresence>
      {openState.isOpen && (
        <motion.div
          id="vk-review-sheet-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vk-review-sheet-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeSheet();
            }
          }}
          className="fixed inset-0 z-[90] vk-review-sheet-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <PhotoReviewForm
            key={`${openState.productId}-${formKey}`}
            title={openState.productName ? `Review ${openState.productName}` : "Write a review"}
            subtitle="Only verified buyers can share feedback & studio finish photos."
            highlights={["Product quality", "Packaging", "Design", "Value for money"]}
            maxPhotos={4}
            maxPhotoMb={5}
            maxLength={600}
            verifiedCustomerBadge={true}
            onClose={closeSheet}
            onSubmit={handleSubmit}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function mountReviewSheetHost() {
  if (typeof document === "undefined") return;
  let host = document.getElementById("vk-react-review-root");
  if (!host) {
    host = document.createElement("div");
    host.id = "vk-react-review-root";
    document.body.appendChild(host);
  }
  if (!host.dataset.reactMounted) {
    host.dataset.reactMounted = "true";
    createRoot(host).render(
      <React.StrictMode>
        <ReviewSheetHost />
      </React.StrictMode>
    );
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountReviewSheetHost);
  } else {
    mountReviewSheetHost();
  }
}
