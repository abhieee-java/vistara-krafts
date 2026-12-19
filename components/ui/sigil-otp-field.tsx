"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";

export type OtpPhase = "idle" | "filling" | "checking" | "ok" | "error";

export interface SigilOtpFieldProps {
  length?: 4 | 6;
  value: string;
  onChange: (value: string) => void;
  /** Controlled by the real verification flow: idle | filling | checking | ok | error */
  phase: OtpPhase;
  /** Called when the user starts typing/pasting/deleting after an error so the parent resets phase */
  onTypingAfterError?: () => void;
  /** Optional: called once after all digits are entered and settled */
  onComplete?: (code: string) => void;
  /** Optional inline error message rendered under the cells when phase === "error" */
  errorMessage?: string;
  ariaLabel?: string;
  className?: string;
}

interface DigitAnim {
  i: number;
  prev: string;
  next: string;
  delay: number;
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export default function SigilOtpField({
  length = 6,
  value,
  onChange,
  phase,
  onTypingAfterError,
  onComplete,
  errorMessage,
  ariaLabel = "6-digit verification code",
  className = "",
}: SigilOtpFieldProps) {
  const n = length;
  const reduced = usePrefersReducedMotion();

  const clean = value.replace(/\D/g, "").slice(0, n);
  const vals = useMemo(
    () => Array.from({ length: n }, (_, i) => clean[i] ?? ""),
    [clean, n],
  );

  const [focused, setFocused] = useState<number | null>(null);

  const valsRef = useRef<string[]>(vals);
  const phaseRef = useRef<OtpPhase>(phase);
  const pending = useRef<DigitAnim[]>([]);
  const digitAnims = useRef<Animation[]>([]);
  const sealAnims = useRef<Animation[]>([]);
  const timers = useRef<number[]>([]);
  const cursorTimer = useRef<number | null>(null);
  const redirecting = useRef(false);

  const rowRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const cellRefs = useRef<(HTMLLabelElement | null)[]>([]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const winRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const digitRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const flashRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const sparkRefs = useRef<(SVGSVGElement | null)[]>([]);
  const arcRefs = useRef<(SVGRectElement | null)[]>([]);
  const sealSvgRef = useRef<SVGSVGElement>(null);
  const sealRingRef = useRef<SVGRectElement>(null);
  const sealCheckRef = useRef<SVGPathElement>(null);
  const sealPulseRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    valsRef.current = vals;
    phaseRef.current = phase;
  }, [vals, phase]);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const playDigit = useCallback((el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    if (!el) return null;
    const a = el.animate(frames, opts);
    digitAnims.current.push(a);
    return a;
  }, []);

  const playSeal = useCallback((el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    if (!el) return null;
    const a = el.animate(frames, opts);
    sealAnims.current.push(a);
    return a;
  }, []);

  const emitChange = useCallback(
    (next: string[], anims: DigitAnim[]) => {
      valsRef.current = next;
      pending.current.push(...anims);
      onChange(next.join(""));
    },
    [onChange],
  );

  const firstEmpty = () => {
    const i = valsRef.current.findIndex((v) => !v);
    return i === -1 ? n - 1 : i;
  };

  const focusCell = useCallback(
    (i: number) => {
      const el = inputRefs.current[Math.max(0, Math.min(n - 1, i))];
      if (!el) return;
      el.focus({ preventScroll: true });
      el.select();
    },
    [n],
  );

  /* Digit drop-in / drop-out, border spark arc, and soft afterglow */
  useLayoutEffect(() => {
    const list = pending.current;
    pending.current = [];
    if (reduced) return;

    for (const { i, prev, next, delay } of list) {
      const win = winRefs.current[i];
      const digit = digitRefs.current[i];

      if (prev && win && digit) {
        const ghost = digit.cloneNode(false) as HTMLSpanElement;
        ghost.textContent = prev;
        win.appendChild(ghost);
        const out = ghost.animate(
          [
            { transform: "translateY(0)", opacity: 1 },
            { transform: "translateY(26%)", opacity: 0 },
          ],
          { duration: 280, delay, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "backwards" },
        );
        const drop = () => ghost.remove();
        out.finished.then(drop, drop);
      }

      if (!next) continue;

      playDigit(
        digit,
        [
          { transform: "translateY(-30%)", opacity: 0 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 440, delay, easing: EASE, fill: "backwards" },
      );

      playDigit(
        arcRefs.current[i],
        [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: 720, delay, easing: "cubic-bezier(0.35, 0, 0.15, 1)" },
      );

      playDigit(
        sparkRefs.current[i],
        [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 0.12 },
          { opacity: 1, offset: 0.72 },
          { opacity: 0, offset: 1 },
        ],
        { duration: 760, delay, easing: "linear" },
      );

      playDigit(
        flashRefs.current[i],
        [
          { transform: "scale(0.92)", opacity: 0 },
          { transform: "scale(1.02)", opacity: 0.65, offset: 0.5 },
          { transform: "scale(1.14)", opacity: 0 },
        ],
        { duration: 900, delay: delay + 120, easing: EASE },
      );
    }
  }, [vals, reduced, playDigit]);

  /* Gliding focus ring between cells */
  const placeCursor = useCallback(
    (i: number, glide: boolean) => {
      const cur = cursorRef.current;
      const cell = cellRefs.current[i];
      if (!cur || !cell || !cell.offsetWidth) return;
      cur.style.width = `${cell.offsetWidth}px`;
      cur.style.height = `${cell.offsetHeight}px`;
      const to = `translate3d(${cell.offsetLeft}px,${cell.offsetTop}px, 0)`;
      if (glide) {
        cur.style.transform = to;
      } else {
        cur.style.transition = "none";
        cur.style.transform = to;
        void cur.offsetWidth;
        cur.style.transition = "";
      }
      cur.setAttribute("data-moving", "");
      if (cursorTimer.current !== null) window.clearTimeout(cursorTimer.current);
      cursorTimer.current = window.setTimeout(
        () => cur.removeAttribute("data-moving"),
        glide && !reduced ? 420 : 0,
      );
    },
    [reduced],
  );

  useEffect(() => {
    if (focused === null) return;
    const onResize = () => placeCursor(focused, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [focused, placeCursor]);

  /* Focus first cell on error */
  useEffect(() => {
    if (phase === "error") focusCell(0);
  }, [phase, focusCell]);

  /* Cells fuse into verified seal when phase === "ok"; cancel cleanly if reset */
  useEffect(() => {
    if (phase !== "ok") {
      sealAnims.current.forEach((a) => a.cancel());
      sealAnims.current = [];
      return;
    }
    if (reduced) return;

    const row = rowRef.current;
    if (!row) return;
    const box = row.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    const mid = (n - 1) / 2;

    cellRefs.current.slice(0, n).forEach((cell, i) => {
      if (!cell) return;
      const r = cell.getBoundingClientRect();
      playSeal(
        cell,
        [
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          {
            transform: `translate3d(${cx - (r.left + r.width / 2)}px,${cy - (r.top + r.height / 2)}px, 0) scale(0.34)`,
            opacity: 0,
          },
        ],
        {
          duration: 640,
          delay: (mid - Math.abs(i - mid)) * 70,
          easing: "cubic-bezier(0.7, 0, 0.3, 1)",
          fill: "forwards",
        },
      );
    });

    playSeal(
      sealSvgRef.current,
      [
        { transform: "scale(0.4)", opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 720, delay: 460, easing: EASE, fill: "both" },
    );

    playSeal(
      sealRingRef.current,
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: 700, delay: 520, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "both" },
    );

    playSeal(
      sealCheckRef.current,
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: 420, delay: 1060, easing: EASE, fill: "both" },
    );

    playSeal(
      sealPulseRef.current,
      [
        { transform: "scale(0.86)", opacity: 0.75 },
        { transform: "scale(2.1)", opacity: 0 },
      ],
      { duration: 1250, delay: 1120, easing: EASE },
    );
  }, [phase, reduced, n, playSeal]);

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      if (cursorTimer.current !== null) window.clearTimeout(cursorTimer.current);
      digitAnims.current.forEach((a) => a.cancel());
      sealAnims.current.forEach((a) => a.cancel());
    },
    [],
  );

  const maybeComplete = (next: string[]) => {
    if (!onComplete || !next.every(Boolean)) return;
    later(() => {
      if (
        valsRef.current.every(Boolean) &&
        phaseRef.current !== "checking" &&
        phaseRef.current !== "ok" &&
        phaseRef.current !== "error"
      ) {
        onComplete(valsRef.current.join(""));
      }
    }, reduced ? 0 : 320);
  };

  const leaveError = () => {
    if (phaseRef.current !== "error") return false;
    phaseRef.current = "filling";
    onTypingAfterError?.();
    return true;
  };

  const distribute = (str: string, from: number, base: string[]) => {
    const chars = str.slice(0, n).split("");
    const start = chars.length >= n ? 0 : from;
    const next = [...base];
    const anims: DigitAnim[] = [];
    let i = start;
    for (const ch of chars) {
      if (i >= n) break;
      anims.push({ i, prev: next[i], next: ch, delay: (i - start) * 62 });
      next[i] = ch;
      i += 1;
    }
    emitChange(next, anims);
    focusCell(Math.min(i, n - 1));
    maybeComplete(next);
  };

  const handleChange = (i: number, raw: string) => {
    const wasError = leaveError();
    const base = wasError ? Array.from({ length: n }, () => "") : valsRef.current;
    const old = base[i];
    const typed = raw.replace(/\D/g, "");

    if (!typed) {
      if (old || wasError) {
        emitChange(
          base.map((v, k) => (k === i ? "" : v)),
          old ? [{ i, prev: old, next: "", delay: 0 }] : [],
        );
      }
      return;
    }

    let ch = typed;
    if (old && typed.length === old.length + 1) {
      ch = typed.startsWith(old) ? typed.slice(old.length) : typed.slice(0, 1);
    }

    if (ch.length > 1) {
      distribute(ch, wasError ? 0 : i, base);
      return;
    }

    const at = wasError ? 0 : i;
    const next = base.map((v, k) => (k === at ? ch : v));
    emitChange(next, [{ i: at, prev: wasError ? "" : old, next: ch, delay: 0 }]);

    if (at < n - 1) {
      const after = next.findIndex((v, k) => k > at && !v);
      const before = next.findIndex((v) => !v);
      focusCell(after !== -1 ? after : before !== -1 ? before : at + 1);
    }
    maybeComplete(next);
  };

  const clearAt = (i: number) => {
    const old = valsRef.current[i];
    if (!old) return;
    emitChange(
      valsRef.current.map((v, k) => (k === i ? "" : v)),
      [{ i, prev: old, next: "", delay: 0 }],
    );
  };

  const handleKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case "Backspace":
        e.preventDefault();
        if (leaveError()) {
          emitChange(Array.from({ length: n }, () => ""), []);
          focusCell(0);
          return;
        }
        if (valsRef.current[i]) clearAt(i);
        else if (i > 0) {
          clearAt(i - 1);
          focusCell(i - 1);
        }
        break;
      case "Delete":
        e.preventDefault();
        if (leaveError()) {
          emitChange(Array.from({ length: n }, () => ""), []);
          focusCell(0);
          return;
        }
        clearAt(i);
        break;
      case "ArrowLeft":
        e.preventDefault();
        focusCell(i - 1);
        break;
      case "ArrowRight":
        e.preventDefault();
        focusCell(i + 1);
        break;
      case "Home":
        e.preventDefault();
        focusCell(0);
        break;
      case "End":
        e.preventDefault();
        focusCell(firstEmpty());
        break;
      default:
        break;
    }
  };

  const handlePaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    const only = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!only) return;
    e.preventDefault();
    const wasError = leaveError();
    const base = wasError ? Array.from({ length: n }, () => "") : valsRef.current;
    distribute(only, wasError ? 0 : i, base);
  };

  const handleFocus = (i: number) => {
    inputRefs.current[i]?.select();
    const target = firstEmpty();
    let landed = i;
    if (!redirecting.current && !valsRef.current.every(Boolean) && i > target) {
      redirecting.current = true;
      focusCell(target);
      requestAnimationFrame(() => {
        redirecting.current = false;
      });
      landed = target;
    }
    placeCursor(landed, focused !== null);
    setFocused(landed);
  };

  const handleBlur = () => {
    window.setTimeout(() => {
      if (!rowRef.current?.contains(document.activeElement)) setFocused(null);
    }, 0);
  };

  const busy = phase === "checking" || phase === "ok";

  return (
    <div
      className={`sg-otp w-full ${className}`}
      data-state={phase}
      data-reduced={reduced ? "" : undefined}
    >
      <style>{CSS}</style>
      <div className="sg-wrap">
        <div
          ref={rowRef}
          className="sg-row"
          role="group"
          aria-label={ariaLabel}
        >
          <span
            ref={cursorRef}
            className="sg-cursor"
            data-on={focused !== null && !busy ? "" : undefined}
            data-digit={focused !== null && vals[focused] ? "" : undefined}
            aria-hidden="true"
          />
          {vals.map((v, i) => (
            <label
              key={i}
              ref={(el) => { cellRefs.current[i] = el; }}
              className="sg-cell"
              data-filled={v ? "" : undefined}
            >
              <span className="sr-only">Digit {i + 1} of {n}</span>
              <input
                ref={(el) => { inputRefs.current[i] = el; }}
                className="sg-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={n}
                autoComplete={i === 0 ? "one-time-code" : "off"}
                enterKeyHint="done"
                value={v}
                disabled={busy}
                aria-invalid={phase === "error" ? true : undefined}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                onPaste={(e) => handlePaste(i, e)}
                onFocus={() => handleFocus(i)}
                onBlur={handleBlur}
              />
              <span ref={(el) => { winRefs.current[i] = el; }} className="sg-win" aria-hidden="true">
                <span ref={(el) => { digitRefs.current[i] = el; }} className="sg-digit">{v}</span>
              </span>
              <span ref={(el) => { flashRefs.current[i] = el; }} className="sg-flash" aria-hidden="true" />
              <svg
                ref={(el) => { sparkRefs.current[i] = el; }}
                className="sg-spark"
                viewBox="0 0 60 70"
                aria-hidden="true"
                focusable="false"
              >
                <rect
                  ref={(el) => { arcRefs.current[i] = el; }}
                  className="sg-arc"
                  x="0.9"
                  y="0.9"
                  width="58.2"
                  height="68.2"
                  rx="15.4"
                  pathLength={1}
                  strokeLinecap="round"
                />
              </svg>
            </label>
          ))}
        </div>

        <span className="sg-scan" aria-hidden="true" />

        <div className="sg-seal" aria-hidden="true">
          <span ref={sealPulseRef} className="sg-pulse" />
          <svg ref={sealSvgRef} className="sg-seal-svg" viewBox="0 0 64 64" fill="none" focusable="false">
            <rect className="sg-plate" x="5" y="5" width="54" height="54" rx="18" />
            <rect ref={sealRingRef} className="sg-ring" x="5" y="5" width="54" height="54" rx="18" pathLength={1} strokeLinecap="round" />
            <path ref={sealCheckRef} className="sg-check" d="M20 33 L28.5 41.5 L45 23.5" pathLength={1} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      {errorMessage ? (
        <p className="sg-err" role="alert">{phase === "error" ? errorMessage : ""}</p>
      ) : null}
    </div>
  );
}

const CSS = `
/* Match Vistāra Krafts modal tokens where defined */
.sg-otp {
  --sg-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --sg-text: #0b1d36;
  --sg-muted: rgba(11, 29, 54, 0.55);
  --sg-sunk: #faf8f4;
  --sg-line: rgba(11, 29, 54, 0.16);
  --sg-accent: #9a7b3e;
  --sg-lift: #b5944e;
  --sg-glow: rgba(181, 148, 78, 0.28);
  --sg-fill-bg: rgba(181, 148, 78, 0.08);
  --sg-fill-line: rgba(154, 123, 62, 0.55);
  --sg-ok: #0d9488;
  --sg-ok-glow: rgba(13, 148, 136, 0.24);
  --sg-plate: #ffffff;
  --sg-bad: #dc2626;
  --sg-bad-bg: rgba(220, 38, 38, 0.06);
  --sg-bad-text: #b91c1c;
}
.sg-otp *, .sg-otp *::before, .sg-otp *::after { box-sizing: border-box; }
.sg-wrap { position: relative; isolation: isolate; overflow: visible; }
.sg-row { position: relative; display: flex; justify-content: center; gap: clamp(6px, 2vw, 10px); }
.sg-cell {
  position: relative; flex: 1 1 0; min-width: 0; max-width: 58px; aspect-ratio: 60 / 70;
  border-radius: 14px; background: var(--sg-sunk); box-shadow: inset 0 0 0 1px var(--sg-line);
  cursor: text; transition: box-shadow .28s var(--sg-ease), background-color .28s var(--sg-ease);
}
.sg-cell[data-filled] { background: var(--sg-fill-bg); box-shadow: inset 0 0 0 1px var(--sg-fill-line); }
.sg-input {
  position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; padding: 0; border: 0;
  border-radius: inherit; background: transparent; font-family: inherit;
  font-size: clamp(20px, 5.8vw, 26px); font-weight: 600; color: transparent;
  caret-color: transparent; text-align: center; outline: none; -webkit-tap-highlight-color: transparent;
}
.sg-input::selection { background: transparent; }
.sg-input:disabled { cursor: default; }
.sg-otp[data-state="ok"] .sg-input { display: none; }
.sg-win { position: absolute; inset: 0; z-index: 2; overflow: hidden; border-radius: inherit; }
.sg-digit {
  position: absolute; inset: 0; display: grid; place-items: center; font-family: inherit;
  font-size: clamp(20px, 5.8vw, 26px); font-weight: 600; font-variant-numeric: tabular-nums;
  line-height: 1; color: var(--sg-text); transition: color .3s var(--sg-ease);
}
.sg-flash {
  position: absolute; inset: -6%; z-index: 1; pointer-events: none; border-radius: 17px; opacity: 0;
  background: radial-gradient(58% 58% at 50% 50%, var(--sg-glow), transparent 70%);
}
.sg-spark { position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; overflow: visible; pointer-events: none; opacity: 0; }
.sg-arc { fill: none; stroke: var(--sg-lift); stroke-width: 1.8; stroke-dasharray: .13 .87; stroke-dashoffset: 1; filter: drop-shadow(0 0 4px var(--sg-accent)); }

.sg-cursor {
  position: absolute; left: 0; top: 0; z-index: 4; pointer-events: none; border-radius: 14px; opacity: 0;
  background: var(--sg-fill-bg); box-shadow: inset 0 0 0 1.5px var(--sg-accent), 0 0 0 3px rgba(154, 123, 62, 0.16);
  transition: opacity .22s linear, transform .42s var(--sg-ease);
}
.sg-cursor[data-on] { opacity: 1; }
.sg-cursor::before {
  content: ""; position: absolute; inset: -16%; border-radius: 20px;
  background: radial-gradient(60% 60% at 50% 50%, var(--sg-glow), transparent 72%);
}
.sg-cursor::after {
  content: ""; position: absolute; left: 50%; top: 30%; width: 2px; height: 40%; margin-left: -1px;
  border-radius: 2px; background: var(--sg-accent); animation: sg-blink 1.1s steps(1, end) infinite;
}
.sg-cursor[data-moving]::after, .sg-cursor[data-digit]::after { opacity: 0; animation: none; }
@keyframes sg-blink { 0%, 55% { opacity: 1 } 56%, 100% { opacity: 0 } }

.sg-scan {
  position: absolute; inset: -6px -8px; z-index: 4; pointer-events: none; opacity: 0;
  transform: translate3d(-100%, 0, 0);
  background: linear-gradient(100deg, transparent 34%, rgba(181, 148, 78, 0.16) 47%, rgba(181, 148, 78, 0.34) 50%, rgba(181, 148, 78, 0.16) 53%, transparent 66%);
  -webkit-mask-image: linear-gradient(180deg, transparent, #000 22%, #000 78%, transparent);
  mask-image: linear-gradient(180deg, transparent, #000 22%, #000 78%, transparent);
}
.sg-otp[data-state="checking"] .sg-scan { opacity: 1; animation: sg-sweep .9s cubic-bezier(.5, 0, .5, 1) infinite; }
@keyframes sg-sweep { from { transform: translate3d(-100%, 0, 0) } to { transform: translate3d(100%, 0, 0) } }
.sg-otp[data-state="checking"] .sg-cell { background: var(--sg-fill-bg); box-shadow: inset 0 0 0 1px var(--sg-fill-line); }
.sg-otp[data-state="checking"] .sg-digit { color: var(--sg-muted); }

.sg-otp[data-state="error"] .sg-cell { background: var(--sg-bad-bg); box-shadow: inset 0 0 0 1.5px var(--sg-bad); }
.sg-otp[data-state="error"] .sg-cursor { box-shadow: inset 0 0 0 1.5px var(--sg-bad), 0 0 0 3px rgba(220, 38, 38, 0.16); background: var(--sg-bad-bg); }
.sg-otp[data-state="error"] .sg-cursor::before { background: radial-gradient(60% 60% at 50% 50%, rgba(220, 38, 38, 0.24), transparent 72%); }
.sg-otp[data-state="error"] .sg-cursor::after { background: var(--sg-bad); }
.sg-otp[data-state="error"] .sg-digit { color: var(--sg-bad-text); }
.sg-otp[data-state="error"] .sg-arc { stroke: var(--sg-bad); }
.sg-err {
  margin: 10px 0 0; min-height: 18px; font-size: 13px; font-weight: 500; line-height: 18px;
  color: var(--sg-bad-text); text-align: center; opacity: 0; transform: translateY(-4px);
  transition: opacity .35s var(--sg-ease), transform .35s var(--sg-ease);
}
.sg-otp[data-state="error"] .sg-err { opacity: 1; transform: none; }

.sg-seal {
  position: absolute; inset: 0; z-index: 5; display: grid; place-items: center;
  visibility: hidden; opacity: 0; pointer-events: none;
  transition: opacity .2s linear, visibility 0s linear .2s;
}
.sg-otp[data-state="ok"] .sg-seal { visibility: visible; opacity: 1; transition: opacity .2s linear, visibility 0s; }
.sg-otp[data-state="ok"][data-reduced] .sg-row { opacity: 0; transition: opacity .3s linear; }
.sg-seal-svg { width: 56px; height: 56px; overflow: visible; filter: drop-shadow(0 6px 18px var(--sg-ok-glow)); }
.sg-plate { fill: var(--sg-plate); }
.sg-ring { fill: none; stroke: var(--sg-ok); stroke-width: 2.4; stroke-dasharray: 1; stroke-dashoffset: 1; }
.sg-check { fill: none; stroke: var(--sg-ok); stroke-width: 4.2; stroke-dasharray: 1; stroke-dashoffset: 1; }
.sg-otp[data-reduced] .sg-ring, .sg-otp[data-reduced] .sg-check { stroke-dashoffset: 0; }
.sg-pulse { position: absolute; inset: 0; margin: auto; width: 56px; height: 56px; border-radius: 18px; box-shadow: 0 0 0 1.5px var(--sg-ok); opacity: 0; }

.sg-otp .sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0; }

@media (prefers-reduced-motion: reduce) {
  .sg-otp *, .sg-otp *::before, .sg-otp *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  .sg-otp .sg-err, .sg-otp .sg-row { transition-duration: .2s !important; }
  .sg-otp .sg-cursor::after { opacity: 1; animation: none; }
  .sg-otp .sg-scan { display: none; }
}
`;
