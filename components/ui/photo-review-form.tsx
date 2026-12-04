"use client";

import * as React from "react";
import {
  AnimatePresence,
  Reorder,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { Check, ImagePlus, Loader2, ShieldCheck, Star, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReviewPayload {
  /** 0.5 to 5 in steps of 0.5 */
  rating: number;
  photos: File[];
  highlights: string[];
  text: string;
}

export interface PhotoReviewFormProps {
  title?: string;
  subtitle?: string;
  /** Chips under "What stood out". */
  highlights?: string[];
  maxPhotos?: number;
  /** Max size per photo in MB. Default 5. */
  maxPhotoMb?: number;
  maxLength?: number;
  verifiedCustomerBadge?: boolean;
  externalError?: string;
  onClose?: () => void;
  onSubmit?: (review: ReviewPayload) => Promise<void>;
  className?: string;
}

const WORDS: Record<number, string> = {
  0.5: "Really not good",
  1: "Disappointing",
  1.5: "Below what I hoped",
  2: "Just okay, to be honest",
  2.5: "Mixed feelings",
  3: "Decent",
  3.5: "Pretty good",
  4: "Really good",
  4.5: "Nearly perfect",
  5: "Loved it",
};

const snap = (n: number) => Math.min(5, Math.max(0, Math.round(n * 2) / 2));

// Vistāra Krafts brand palette: Deep Midnight Navy (#031a38 / #081D32) + Artisanal Brass Gold (#B18B45 / #775928)
const BRAND_GRADIENT = "linear-gradient(120deg, #031a38 0%, #1b2f4e 60%, #775928 100%)";
const BRAND_SPARKS = ["#D4AF37", "#B18B45", "#F5EFE2", "#775928", "#081D32"];

function Stars({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const reduce = useReducedMotion();
  const uid = React.useId().replace(/:/g, "");
  const [hover, setHover] = React.useState<number | null>(null);
  const [wave, setWave] = React.useState<{ n: number; from: number; to: number }>({
    n: 0,
    from: 0,
    to: 0,
  });
  const shown = hover ?? value;
  const ref = React.useRef<HTMLDivElement>(null);

  const fromX = (x: number) => {
    if (!ref.current) return value || 5;
    const b = ref.current.getBoundingClientRect();
    if (!b.width) return value || 5;
    const ratio = Math.max(0.01, Math.min(1, (x - b.left) / b.width));
    return Math.min(5, Math.max(0.5, Math.ceil(ratio * 10) / 2));
  };

  const set = (v: number) => {
    setWave((w) => ({ n: w.n + 1, from: Math.min(value, v), to: v }));
    onChange(v);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key;
    if (k === "ArrowRight" || k === "ArrowUp") set(snap(value + 0.5));
    else if (k === "ArrowLeft" || k === "ArrowDown") set(snap(value - 0.5));
    else if (k === "Home") set(0);
    else if (k === "End") set(5);
    else if (/^[1-5]$/.test(k)) set(Number(k));
    else return;
    e.preventDefault();
  };

  return (
    <div className="flex flex-col items-center sm:items-start">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#D4AF37" />
            <stop offset="0.55" stopColor="#B18B45" />
            <stop offset="1" stopColor="#775928" />
          </linearGradient>
        </defs>
      </svg>
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Rating"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value}
        aria-valuetext={value ? `${value} out of 5 stars` : "No rating yet"}
        onKeyDown={onKey}
        onPointerMove={(e) => e.pointerType === "mouse" && setHover(fromX(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => set(fromX(e.clientX))}
        className="relative inline-flex cursor-pointer touch-none select-none rounded-xl p-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B18B45]"
      >
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = Math.min(1, Math.max(0, shown - i));
          const lit = value > i;
          const d = Math.abs(i - wave.from);
          return (
            <motion.span
              key={`${i}-${wave.n}`}
              className="relative grid size-11 sm:size-12 place-items-center"
              animate={
                !reduce && wave.n && i < Math.ceil(wave.to) && i >= Math.floor(wave.from)
                  ? { scale: [1, 1.42, 0.94, 1], rotate: [0, -12, 6, 0], y: [0, -6, 0, 0] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.5, delay: reduce ? 0 : d * 0.06, ease: "easeOut" }}
            >
              <Star className="size-8 sm:size-9 text-[#d6d1c6]" strokeWidth={1.5} aria-hidden="true" />
              <span
                className="absolute inset-0 grid place-items-center"
                style={{
                  clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)`,
                  transition: reduce ? undefined : "clip-path 140ms ease-out",
                }}
              >
                <Star
                  className="size-8 sm:size-9 drop-shadow-[0_0_8px_rgba(177,139,69,0.5)]"
                  fill={`url(#g${uid})`}
                  stroke={`url(#g${uid})`}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </span>
              {!reduce && wave.n > 0 && lit && i >= Math.floor(wave.from) && (
                <span key={wave.n} aria-hidden="true" className="pointer-events-none absolute inset-0">
                  {Array.from({ length: 7 }).map((_, j) => {
                    const a = (j / 7) * Math.PI * 2 + i;
                    const r = 24 + ((j * 13) % 12);
                    return (
                      <motion.span
                        key={j}
                        className="absolute left-1/2 top-1/2 -ml-0.5 -mt-0.5 size-1 rounded-full"
                        style={{
                          background: BRAND_SPARKS[(i + j) % BRAND_SPARKS.length],
                          boxShadow: `0 0 8px ${BRAND_SPARKS[(i + j) % BRAND_SPARKS.length]}`,
                        }}
                        initial={{ x: 0, y: 0, opacity: 0, scale: 1 }}
                        animate={{
                          x: Math.cos(a) * r,
                          y: Math.sin(a) * r,
                          opacity: [0, 1, 0],
                          scale: [1, 1.5, 0],
                        }}
                        transition={{ duration: 0.65, delay: d * 0.06 + 0.06 }}
                      />
                    );
                  })}
                </span>
              )}
            </motion.span>
          );
        })}
      </div>
      <div className="mt-1 min-h-5 text-center sm:text-left text-xs sm:text-sm text-[#484f5c]" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={shown}
            initial={{ opacity: 0, y: reduce ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="inline-block"
          >
            {shown ? (
              <>
                <span className="font-semibold tabular-nums text-[#081D32]">{shown.toFixed(1)}</span> ·{" "}
                <span className="font-medium text-[#775928]">{WORDS[shown]}</span>
              </>
            ) : (
              "Tap a star (half stars supported) or use arrow keys."
            )}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}

interface Photo {
  id: string;
  file: File;
  url: string;
  tilt: number;
}

export function PhotoReviewForm({
  title = "Write a review",
  subtitle = "",
  highlights = ["Product quality", "Packaging", "Design", "Value for money"],
  maxPhotos = 4,
  maxPhotoMb = 5,
  maxLength = 600,
  verifiedCustomerBadge = true,
  externalError = "",
  onClose,
  onSubmit,
  className,
}: PhotoReviewFormProps) {
  const reduce = useReducedMotion();
  const uid = React.useId();
  const [rating, setRating] = React.useState(0);
  const [photos, setPhotos] = React.useState<Photo[]>([]);
  const [chips, setChips] = React.useState<string[]>([]);
  const [text, setText] = React.useState("");
  const [over, setOver] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [submitErr, setSubmitErr] = React.useState("");
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "error">("idle");
  const [finePointer, setFinePointer] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const photosRef = React.useRef(photos);
  photosRef.current = photos;

  React.useEffect(() => {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      setFinePointer(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    }
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, []);

  React.useEffect(() => {
    if (externalError) setSubmitErr(externalError);
  }, [externalError]);

  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [2.5, -2.5]), { stiffness: 120, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], [-3, 3]), { stiffness: 120, damping: 18 });
  const px = useMotionValue(-300);
  const py = useMotionValue(-300);
  const glow = useMotionTemplate`radial-gradient(260px circle at ${px}px ${py}px, rgba(177, 139, 69, 0.14), transparent 70%)`;

  const addFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    const room = maxPhotos - photos.length;
    const files = Array.from(list);
    const good = files.filter((f) => f.type.startsWith("image/") && f.size <= maxPhotoMb * 1024 * 1024);
    const skipped = files.length - good.length;
    const take = good.slice(0, Math.max(0, room));
    setNote(
      room <= 0
        ? `Maximum ${maxPhotos} photos allowed.`
        : skipped
          ? `${skipped} skipped. Images only, up to ${maxPhotoMb} MB each.`
          : good.length > take.length
            ? `Added ${take.length}. Maximum is ${maxPhotos} photos.`
            : ""
    );
    setPhotos((p) => [
      ...p,
      ...take.map((file, i) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        url: URL.createObjectURL(file),
        tilt: ((p.length + i) % 2 ? 1 : -1) * (1.8 + Math.random() * 3.2),
      })),
    ]);
  };

  const remove = (id: string) =>
    setPhotos((p) => {
      p.filter((x) => x.id === id).forEach((x) => URL.revokeObjectURL(x.url));
      return p.filter((x) => x.id !== id);
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating || state === "sending") return;
    const trimmed = text.trim();
    if (trimmed.length < 3 && chips.length === 0 && photos.length === 0) {
      setSubmitErr("Please add a brief note, select a highlight, or attach a photo.");
      setState("error");
      return;
    }
    setSubmitErr("");
    setState("sending");
    try {
      await onSubmit?.({
        rating,
        photos: photos.map((p) => p.file),
        highlights: chips,
        text: trimmed,
      });
      setState("sent");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not submit your review. Please try again.";
      setSubmitErr(msg);
      setState("error");
    }
  };

  const left = maxLength - text.length;
  const allowTilt = !reduce && finePointer;

  return (
    <div
      className={cn("relative w-full max-w-md mx-auto", className)}
      style={allowTilt ? { perspective: 1100 } : undefined}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute -inset-3 rounded-[2rem] bg-[conic-gradient(from_20deg,rgba(177,139,69,0.28),rgba(3,26,56,0.18),rgba(245,239,226,0.35),rgba(177,139,69,0.28))] blur-2xl"
        animate={reduce ? { opacity: 0.25 } : { opacity: [0.22, 0.42, 0.22] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.form
        onSubmit={submit}
        aria-label={title}
        onPointerMove={(e) => {
          if (!allowTilt || e.pointerType !== "mouse") return;
          const b = e.currentTarget.getBoundingClientRect();
          mx.set((e.clientX - b.left) / b.width);
          my.set((e.clientY - b.top) / b.height);
          px.set(e.clientX - b.left);
          py.set(e.clientY - b.top);
        }}
        onPointerLeave={() => {
          mx.set(0.5);
          my.set(0.5);
        }}
        style={
          allowTilt
            ? { rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }
            : undefined
        }
        initial={{ opacity: 0, y: reduce ? 0 : 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 180, damping: 22 }}
        className="relative rounded-t-2xl sm:rounded-2xl border border-[#e4e0d8] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5 text-[#081D32] shadow-[0_24px_48px_-18px_rgba(3,26,56,0.22)] max-h-[90dvh] overflow-y-auto overscroll-contain"
      >
        {!reduce && finePointer && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{ background: glow }}
          />
        )}

        {/* Mobile sheet drag handle */}
        <div className="w-9 h-1 rounded-full bg-[#D2D2D2] mx-auto mb-3 sm:hidden" aria-hidden="true" />

        <header className="relative mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {verifiedCustomerBadge && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 mb-1.5 rounded-full bg-[#f0f7f3] border border-[#266b4e]/25 text-[#266b4e] text-[11px] font-semibold">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Verified Purchase
              </span>
            )}
            <h2 id="vk-review-sheet-title" className="font-serif text-lg font-bold leading-tight text-[#081D32]">
              {title}
            </h2>
            {subtitle && <p className="mt-1 text-xs sm:text-sm text-[#484f5c]">{subtitle}</p>}
          </div>
          {onClose && (
            <button
              id="vk-review-sheet-close"
              type="button"
              onClick={onClose}
              disabled={state === "sending"}
              aria-label="Close review sheet"
              className="shrink-0 grid size-10 place-items-center -mr-1 -mt-1 rounded-full text-[#081D32] hover:bg-[#F5EFE2]/70 transition-colors cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-[#B18B45] disabled:opacity-50"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </header>

        <div className="relative">
          <Stars
            value={rating}
            onChange={(v) => {
              setRating(v);
              if (state === "error") setState("idle");
            }}
          />
        </div>

        <fieldset className="relative mt-5">
          <legend className="mb-2 text-xs sm:text-sm font-semibold text-[#081D32]">
            What stood out? <span className="font-normal text-[#59606d]">(optional)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {highlights.map((h) => {
              const on = chips.includes(h);
              return (
                <motion.button
                  key={h}
                  layout
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChips((c) => (on ? c.filter((x) => x !== h) : [...c, h]))}
                  animate={{ scale: 1 }}
                  whileTap={reduce ? undefined : { scale: 0.92 }}
                  whileHover={reduce || !finePointer ? undefined : { y: -1.5 }}
                  transition={{ type: "spring", stiffness: 500, damping: 20 }}
                  style={on ? { background: BRAND_GRADIENT } : undefined}
                  className={cn(
                    "relative inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs sm:text-sm outline-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B18B45]",
                    on
                      ? "border-transparent font-medium text-white shadow-[0_6px_16px_-6px_rgba(3,26,56,0.45)]"
                      : "border-[#DDDDDD] bg-[#faf8f5] text-[#081D32] hover:border-[#AB8B4F] hover:bg-[#F5EFE2]"
                  )}
                >
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.span
                        key="c"
                        initial={{ width: 0, opacity: 0, rotate: -90 }}
                        animate={{ width: 14, opacity: 1, rotate: 0 }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 400, damping: 18 }}
                        className="overflow-hidden"
                      >
                        <Check className="size-3.5 text-[#ffd79b]" aria-hidden="true" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {h}
                </motion.button>
              );
            })}
          </div>
        </fieldset>

        <div className="relative mt-5">
          <label htmlFor={`${uid}-t`} className="mb-1.5 block text-xs sm:text-sm font-semibold text-[#081D32]">
            Tell us more <span className="font-normal text-[#59606d]">(optional if highlight or photo added)</span>
          </label>
          <textarea
            id={`${uid}-t`}
            rows={2}
            value={text}
            onChange={(e) => {
              const nextVal = e.target.value.slice(0, maxLength);
              setText(nextVal);
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
              if (submitErr) setSubmitErr("");
            }}
            placeholder="What did you like?"
            aria-describedby={left <= 80 ? `${uid}-c` : undefined}
            className="block w-full min-h-[60px] max-h-[180px] resize-none overflow-y-auto rounded-xl border border-[#DDDDDD] bg-[#faf8f5] px-3 py-2.5 text-sm text-[#081D32] outline-none transition-shadow placeholder:text-[#59606d] focus:bg-white focus:border-[#081D32] focus:shadow-[0_0_0_3px_rgba(177,139,69,0.2)]"
          />
          {left <= 80 && (
            <div id={`${uid}-c`} className="mt-1.5 flex justify-end">
              <span className={cn("text-xs tabular-nums", left <= 20 ? "text-[#ba1a1a] font-medium" : "text-[#59606d]")}>
                {text.length} / {maxLength}
              </span>
            </div>
          )}
        </div>

        <div className="relative mt-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs sm:text-sm font-semibold text-[#081D32]">
              Photos {photos.length > 0 && <span className="font-normal text-[#59606d]">({photos.length} of {maxPhotos})</span>}
            </p>
            {photos.length === 0 && (
              <motion.button
                type="button"
                onClick={() => input.current?.click()}
                whileTap={reduce ? undefined : { scale: 0.96 }}
                aria-label={`Add photos, up to ${maxPhotos}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DDDDDD] bg-[#faf8f5] px-3.5 text-xs sm:text-sm font-semibold text-[#081D32] hover:border-[#AB8B4F] hover:bg-[#F5EFE2] transition-colors cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B18B45]"
              >
                <ImagePlus className="size-4 text-[#775928]" aria-hidden="true" />
                <span>＋ Add photos</span>
              </motion.button>
            )}
          </div>

          {photos.length > 0 && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                addFiles(e.dataTransfer.files);
              }}
              className="rounded-2xl border border-[#e4e0d8] bg-gradient-to-b from-[#f4f2ed] to-[#faf8f5] p-2.5"
            >
              <Reorder.Group axis="x" values={photos} onReorder={setPhotos} className="flex items-center gap-3 overflow-x-auto py-1">
                <AnimatePresence initial={false}>
                  {photos.map((p, i) => (
                    <Reorder.Item
                      key={p.id}
                      value={p}
                      layout="position"
                      initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
                      animate={{ opacity: 1, scale: 1, boxShadow: "0 4px 10px rgba(3,26,56,0.12)" }}
                      exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.18 } }}
                      transition={reduce ? { duration: 0.01 } : { type: "spring", stiffness: 260, damping: 20 }}
                      whileDrag={reduce ? undefined : { scale: 1.06, zIndex: 30, boxShadow: "0 14px 26px rgba(3,26,56,0.22)" }}
                      className="relative h-20 w-20 shrink-0 cursor-grab list-none rounded-lg bg-white p-1 border border-[#e4e0d8] active:cursor-grabbing"
                    >
                      <img src={p.url} alt={`Your photo ${i + 1}`} draggable={false} className="size-full select-none rounded-md object-cover" />
                      <button
                        type="button"
                        onClick={() => remove(p.id)}
                        aria-label={`Remove photo ${i + 1}`}
                        className="absolute -right-2.5 -top-2.5 grid size-9 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-[#B18B45]"
                      >
                        <span className="grid size-5 place-items-center rounded-full bg-[#081D32] text-white shadow">
                          <X className="size-3" aria-hidden="true" />
                        </span>
                      </button>
                    </Reorder.Item>
                  ))}
                </AnimatePresence>
                {photos.length < maxPhotos && (
                  <motion.li layout="position" className="list-none shrink-0">
                    <motion.button
                      type="button"
                      onClick={() => input.current?.click()}
                      animate={{ scale: over && !reduce ? 1.04 : 1 }}
                      whileTap={reduce ? undefined : { scale: 0.94 }}
                      aria-label={`Add more photos, ${maxPhotos - photos.length} left`}
                      className={cn(
                        "grid h-20 w-20 place-items-center rounded-lg border-2 border-dashed outline-none transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B18B45]",
                        over
                          ? "border-[#B18B45] bg-[#F5EFE2] text-[#081D32]"
                          : "border-[#c4c6ce] bg-white/80 text-[#484f5c] hover:border-[#AB8B4F] hover:text-[#081D32]"
                      )}
                    >
                      <span className="flex flex-col items-center gap-1 text-[11px] font-medium">
                        <ImagePlus className="size-4 text-[#775928]" aria-hidden="true" />
                        Add
                      </span>
                    </motion.button>
                  </motion.li>
                )}
              </Reorder.Group>
            </div>
          )}

          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          {note && (
            <p aria-live="polite" className="mt-1.5 text-xs text-[#59606d]">
              {note}
            </p>
          )}
        </div>

        {submitErr && (
          <div
            role="alert"
            className="mt-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-[#ba1a1a] text-xs font-medium"
          >
            {submitErr}
          </div>
        )}

        <motion.button
          id="vk-review-submit-btn"
          type="submit"
          disabled={!rating || state === "sending" || state === "sent"}
          whileTap={reduce || !rating ? undefined : { scale: 0.97 }}
          whileHover={reduce || !rating || !finePointer ? undefined : { y: -1.5 }}
          style={{ background: state === "sent" ? "#266b4e" : BRAND_GRADIENT }}
          className="relative mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(3,26,56,0.45)] outline-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B18B45] disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed"
        >
          {state === "sending" && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {state === "sent" && <Check className="size-4" aria-hidden="true" />}
          {state === "sent"
            ? "Thank you! Review published"
            : state === "sending"
              ? "Publishing review..."
              : state === "error"
                ? "Couldn't post · Try again"
                : rating
                  ? "Post verified review"
                  : "Choose a rating first"}
        </motion.button>
      </motion.form>
    </div>
  );
}

export default PhotoReviewForm;
