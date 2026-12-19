"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type OtpStatus = "idle" | "verifying" | "error" | "success";

export type OtpInputProps = {
  /** Number of boxes */
  length?: number;
  /** Small dash between boxes — `true` centers it, a number places it after that many boxes */
  separator?: boolean | number;
  /** Digits only (numeric keyboard on mobile); `false` allows uppercase letters too */
  numeric?: boolean;
  /** Controlled value */
  value?: string;
  /** Initial value when uncontrolled */
  defaultValue?: string;
  onChange?: (code: string) => void;
  /** Called once the last box is filled — typed, pasted, or autofilled */
  onComplete?: (code: string) => void;
  status?: OtpStatus;
  /** Shown below the boxes while `status` is "error" */
  errorMessage?: ReactNode;
  /** Clears the boxes shortly after an error so the next attempt starts fresh */
  clearOnError?: boolean;
  /** Text shown inside the pill after verification succeeds */
  successLabel?: string;
  /** Optional built-in resend handler (omit when the parent modal already has its own resend timer) */
  onResend?: () => void;
  /** Seconds until the optional built-in resend button enables */
  resendIn?: number;
  /** Horizontal alignment of the boxes and helper lines */
  align?: "start" | "center";
  disabled?: boolean;
  autoFocus?: boolean;
  /** Accessible name of the field */
  label?: string;
  className?: string;
};

/* ---------- Helpers ---------- */

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => {
  if (s >= 86400) return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
  if (s >= 3600) return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

const MAX_LENGTH = 24;

/** Full-width and Arabic-Indic numerals normalize to standard ASCII digits */
const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const icons = {
  check: "M5.5 12.5l4 4L18.5 8",
  alert: "M12 8v4.5M12 16h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
};

export function OtpInput({
  length: lengthProp = 6,
  separator = false,
  numeric = true,
  value,
  defaultValue = "",
  onChange,
  onComplete,
  status = "idle",
  errorMessage,
  clearOnError = true,
  successLabel = "Verified",
  onResend,
  resendIn: resendInProp = 30,
  align = "center",
  disabled = false,
  autoFocus = false,
  label = "6-digit verification code",
  className,
}: OtpInputProps) {
  const length = Number.isFinite(lengthProp)
    ? Math.min(MAX_LENGTH, Math.max(1, Math.floor(lengthProp)))
    : 6;
  const resendIn =
    Number.isFinite(resendInProp) && resendInProp > 0 ? Math.floor(resendInProp) : 0;

  const clean = (text: string) => {
    let out = "";
    for (const ch of normalize(String(text ?? ""))) {
      const c = numeric
        ? /[0-9]/.test(ch)
          ? ch
          : ""
        : /[a-z0-9]/i.test(ch)
          ? ch.toUpperCase()
          : "";
      if (c && out.length < length) out += c;
    }
    return out;
  };

  const [inner, setInner] = useState(() => clean(defaultValue));
  const code = clean(value ?? inner);
  const [idx, setIdx] = useState(Math.min(code.length, length - 1));
  const [focused, setFocused] = useState(false);
  const [errorShown, setErrorShown] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [locked, setLocked] = useState(false);
  const [left, setLeft] = useState(resendIn);
  const [announce, setAnnounce] = useState("");

  const input = useRef<HTMLInputElement>(null);
  const slots = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const pillInner = useRef<HTMLSpanElement>(null);
  const boxes = useRef<(HTMLSpanElement | null)[]>([]);
  const timers = useRef<number[]>([]);
  const id = useId();

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  // Track character arrival order so typed digits pop in and pasted codes cascade
  const prevCode = useRef(code);
  const stamps = useRef<number[]>([]);
  const delays = useRef<number[]>([]);
  const counter = useRef(0);
  if (prevCode.current !== code) {
    const before = prevCode.current;
    const changed = [...code].map((c, i) => c !== before[i]);
    const first = changed.indexOf(true);
    const bulk = changed.filter(Boolean).length > 1;
    changed.forEach((ch, i) => {
      if (!ch) return;
      stamps.current[i] = ++counter.current;
      delays.current[i] = bulk ? (i - first) * 45 : 0;
    });
    prevCode.current = code;
  }

  const active = Math.min(idx, code.length, length - 1);
  const sepAt =
    separator === true
      ? Math.floor(length / 2)
      : typeof separator === "number"
        ? separator
        : 0;
  const busy = status === "verifying" || status === "success";
  const readOnly = busy || locked || disabled;
  const showError = status === "error" && errorShown;
  const showRing =
    !busy && !disabled && (focused || (code.length > 0 && code.length < length));

  const commit = (next: string, nextIdx: number, user = true) => {
    if (value === undefined) setInner(next);
    if (next !== code) onChange?.(next);
    setIdx(Math.max(0, Math.min(nextIdx, next.length, length - 1)));
    if (!user) return;
    if (errorShown && next.length) setErrorShown(false);
    if (next.length === length && next !== code) onComplete?.(next);
  };

  /* ---------- Native input handlers ---------- */

  const syncSelection = () => {
    const el = input.current;
    if (!el || document.activeElement !== el) return;
    const i = Math.min(idx, code.length, length - 1);
    if (i < code.length) el.setSelectionRange(i, i + 1);
    else el.setSelectionRange(i, i);
  };

  const onInput = (el: HTMLInputElement) => {
    if (readOnly) return;
    const raw = el.value;
    const caretRaw = el.selectionStart ?? raw.length;
    const next = clean(raw);
    const caret = clean(raw.slice(0, caretRaw)).length;
    if (next === code) {
      el.value = code;
      syncSelection();
      return;
    }
    commit(next, caret);
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (readOnly) return;
    const text = clean(e.clipboardData.getData("text"));
    if (!text) return;
    if (text.length >= length) return commit(text.slice(0, length), length - 1);
    const next = (
      code.slice(0, active) +
      text +
      code.slice(active + text.length)
    ).slice(0, length);
    commit(next, active + text.length);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = Math.min(code.length, length - 1);
    const moves: Record<string, number> = {
      ArrowLeft: active - 1,
      ArrowRight: active + 1,
      Home: 0,
      End: last,
      ArrowUp: 0,
      ArrowDown: last,
    };
    if (e.key in moves && !e.shiftKey && !e.metaKey) {
      e.preventDefault();
      setIdx(Math.max(0, Math.min(moves[e.key], last)));
    }
  };

  const pick = (x: number) => {
    let i = boxes.current.findIndex(
      (b) => b && x < b.getBoundingClientRect().right + 4,
    );
    if (i < 0) i = length - 1;
    setIdx(Math.min(i, code.length, length - 1));
    requestAnimationFrame(syncSelection);
  };

  useLayoutEffect(syncSelection);

  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  /* ---------- Gliding ring and success pill ---------- */

  useLayoutEffect(() => {
    const r = ring.current;
    const box = boxes.current[active];
    if (r && box) {
      const first = !r.dataset.ready;
      if (first) r.style.transition = "none";
      r.style.width = `${box.offsetWidth}px`;
      r.style.height = `${box.offsetHeight}px`;
      r.style.transform = `translate(${box.offsetLeft}px, ${box.offsetTop}px)`;
      if (first) {
        r.dataset.ready = "1";
        void r.offsetWidth;
        r.style.transition = "";
      }
    }
    const p = pill.current;
    const s = slots.current;
    if (p && s && pillInner.current) {
      const w =
        status === "success" ? pillInner.current.offsetWidth : s.offsetWidth;
      p.style.width = `${w}px`;
      const root = s.parentElement?.parentElement;
      let shift = 0;
      if (root && w > s.offsetWidth) {
        const boxRect = root.getBoundingClientRect();
        const own = s.getBoundingClientRect();
        const leftEdge = own.left + own.width / 2 - w / 2;
        shift = Math.min(Math.max(leftEdge, boxRect.left), boxRect.right - w) - leftEdge;
      }
      p.style.marginLeft = shift ? `${shift}px` : "";
    }
  });

  useEffect(() => {
    const s = slots.current;
    if (!s) return;
    const ro = new ResizeObserver(() => {
      const r = ring.current;
      const box = boxes.current[active];
      if (r && box) {
        r.style.width = `${box.offsetWidth}px`;
        r.style.height = `${box.offsetHeight}px`;
        r.style.transform = `translate(${box.offsetLeft}px, ${box.offsetTop}px)`;
      }
      if (pill.current && status !== "success") {
        pill.current.style.width = `${s.offsetWidth}px`;
      }
    });
    ro.observe(s);
    return () => ro.disconnect();
  }, [active, status]);

  /* ---------- Status transitions ---------- */

  const prevStatus = useRef(status);
  useEffect(() => {
    const before = prevStatus.current;
    prevStatus.current = status;
    if (status === before) return;
    if (status === "verifying") setAnnounce("Verifying code");
    if (status === "success") setAnnounce(successLabel);
    if (status !== "error") {
      clearTimers();
      setClearing(false);
      setLocked(false);
      setErrorShown(false);
      return;
    }
    setErrorShown(true);
    setAnnounce(
      typeof errorMessage === "string" ? errorMessage : "That code didn't work",
    );
    if (!reduced()) {
      slots.current?.animate(
        [
          { transform: "none" },
          { transform: "translateX(-6px)" },
          { transform: "translateX(5px)" },
          { transform: "translateX(-3px)" },
          { transform: "translateX(2px)" },
          { transform: "none" },
        ],
        { duration: 420, easing: "ease-out" },
      );
    }
    if (!clearOnError) return;
    clearTimers();
    setLocked(true);
    timers.current.push(
      window.setTimeout(() => setClearing(true), 700),
      window.setTimeout(() => {
        setClearing(false);
        setLocked(false);
        commit("", 0, false);
      }, 980),
    );
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => clearTimers, []);

  /* ---------- Optional resend countdown ---------- */

  useEffect(() => {
    if (!onResend) return;
    if (left <= 0) {
      if (resendIn > 0) setAnnounce("You can resend the code now");
      return;
    }
    const t = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, onResend, resendIn]);

  const resend = () => {
    onResend?.();
    setLeft(resendIn);
    setAnnounce("A new code is on its way");
  };

  /* ---------- Render ---------- */

  const cells: ReactNode[] = [];
  for (let i = 0; i < length; i++) {
    if (sepAt > 0 && sepAt < length && i === sepAt) {
      cells.push(<span key="sep" className="ui-otp__sep" />);
    }
    const ch = code[i];
    cells.push(
      <span
        key={i}
        ref={(el) => {
          boxes.current[i] = el;
        }}
        className="ui-otp__box"
        data-filled={ch ? "" : undefined}
        style={{ "--i": i } as CSSProperties}
      >
        {ch && (
          <span
            key={stamps.current[i]}
            className="ui-otp__char"
            style={{ animationDelay: `${delays.current[i] ?? 0}ms` }}
          >
            {ch}
          </span>
        )}
      </span>,
    );
  }

  return (
    <div
      className={["ui-otp", className].filter(Boolean).join(" ")}
      data-status={status}
      data-error={showError || undefined}
      data-align={align}
      data-disabled={disabled || undefined}
    >
      <style>{css}</style>

      <div className="ui-otp__field">
        <div
          ref={slots}
          className="ui-otp__slots"
          dir="ltr"
          data-clearing={clearing || undefined}
          style={
            {
              "--n": length,
              "--sep-w":
                sepAt > 0 && sepAt < length
                  ? "calc(var(--ui-otp-gap) + 10px)"
                  : "0px",
            } as CSSProperties
          }
        >
          {cells}
          <span
            ref={ring}
            className="ui-otp__ring"
            data-show={showRing || undefined}
            aria-hidden="true"
          >
            <span
              className="ui-otp__caret"
              data-show={(focused && !code[active] && !readOnly) || undefined}
            />
          </span>
          <span ref={pill} className="ui-otp__pill" aria-hidden="true">
            <span ref={pillInner} className="ui-otp__pill-inner">
              <svg viewBox="0 0 24 24" className="ui-otp__check" aria-hidden="true">
                <path d={icons.check} pathLength={1} />
              </svg>
              <span className="ui-otp__pill-text" title={successLabel}>
                {successLabel}
              </span>
            </span>
          </span>
          <input
            ref={input}
            className="ui-otp__input"
            type="text"
            value={code}
            inputMode={numeric ? "numeric" : "text"}
            pattern={numeric ? "[0-9]*" : undefined}
            autoComplete="one-time-code"
            autoCapitalize={numeric ? "off" : "characters"}
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-label={`${label}, ${length} ${
              numeric
                ? length === 1
                  ? "digit"
                  : "digits"
                : length === 1
                  ? "character"
                  : "characters"
            }`}
            aria-invalid={showError || undefined}
            aria-describedby={showError && errorMessage ? `${id}-msg` : undefined}
            disabled={disabled}
            readOnly={busy || locked}
            onChange={(e) => onInput(e.currentTarget)}
            onPaste={onPaste}
            onKeyDown={onKeyDown}
            onFocus={() => {
              setFocused(true);
              requestAnimationFrame(syncSelection);
            }}
            onBlur={() => setFocused(false)}
            onPointerUp={(e) => pick(e.clientX)}
            onSelect={(e) => {
              const el = e.currentTarget;
              const want =
                active < code.length ? [active, active + 1] : [active, active];
              if (el.selectionStart !== want[0] || el.selectionEnd !== want[1]) {
                syncSelection();
              }
            }}
          />
        </div>
      </div>

      {errorMessage ? (
        <div className="ui-otp__msg" data-show={showError || undefined}>
          <div className="ui-otp__msg-inner">
            <p id={`${id}-msg`} className="ui-otp__msg-text">
              <svg viewBox="0 0 24 24" className="ui-otp__alert" aria-hidden="true">
                <path d={icons.alert} />
              </svg>
              <span>{errorMessage}</span>
            </p>
          </div>
        </div>
      ) : null}

      {onResend && (
        <div className="ui-otp__resend" data-hidden={status === "success" || undefined}>
          <span className="ui-otp__resend-q">Didn&apos;t get a code?</span>{" "}
          {left > 0 ? (
            <span key="wait" className="ui-otp__swap ui-otp__wait">
              Resend in{"\u00a0"}
              <span className="ui-otp__time">{clock(left)}</span>
            </span>
          ) : (
            <button
              key="go"
              type="button"
              className="ui-otp__swap ui-otp__resend-btn"
              onClick={resend}
              disabled={disabled || busy}
            >
              Resend code
            </button>
          )}
        </div>
      )}

      <span className="ui-otp__live" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

/* ---------- Styles ---------- */

const css = /* css */ `
/* Match Vistāra Krafts modal tokens where defined */
.ui-otp {
  --ui-otp-box: 48px;
  --ui-otp-gap: 8px;
  --ui-otp-bg: #faf8f4;
  --ui-otp-card: #ffffff;
  --ui-otp-line: rgba(11, 29, 54, 0.18);
  --ui-otp-line-strong: rgba(154, 123, 62, 0.65);
  --ui-otp-ink: #0b1d36;
  --ui-otp-text: #0b1d36;
  --ui-otp-muted: rgba(11, 29, 54, 0.58);
  --ui-otp-faint: rgba(11, 29, 54, 0.3);
  --ui-otp-halo: rgba(181, 148, 78, 0.22);
  --ui-otp-wait: rgba(181, 148, 78, 0.09);
  --ui-otp-shine: rgba(255, 255, 255, 0.9);
  --ui-otp-danger: #dc2626;
  --ui-otp-danger-line: rgba(220, 38, 38, 0.6);
  --ui-otp-danger-halo: rgba(220, 38, 38, 0.12);
  --ui-otp-success: #0d9488;
  --ui-otp-accent: #9a7b3e;
  --ui-otp-focus: rgba(11, 29, 54, 0.22);
  --ui-otp-ease: cubic-bezier(0.22, 1, 0.36, 1);
  box-sizing: border-box;
  container-type: inline-size;
  display: grid;
  justify-self: stretch;
  width: 100%;
  font-family: inherit;
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--ui-otp-text);
  -webkit-font-smoothing: antialiased;
}
.ui-otp *, .ui-otp *::before, .ui-otp *::after { box-sizing: border-box; }
.ui-otp[data-align="center"] { justify-items: center; text-align: center; }
.ui-otp[data-disabled] { opacity: 0.55; }

.ui-otp__field { display: flex; min-width: 0; }
.ui-otp[data-align="center"] .ui-otp__field { justify-content: center; }

.ui-otp__slots {
  --size: min(var(--ui-otp-box), calc((100cqi - (var(--n) - 1) * var(--ui-otp-gap) - var(--sep-w)) / var(--n)));
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--ui-otp-gap);
}
.ui-otp__box {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: var(--size);
  height: calc(var(--size) * 1.18);
  overflow: hidden;
  border-radius: calc(var(--size) * 0.24);
  background: var(--ui-otp-bg);
  box-shadow: inset 0 0 0 1px var(--ui-otp-line);
  font-size: calc(var(--size) * 0.46);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ui-otp-ink);
  transition: box-shadow 220ms ease, background-color 220ms ease, transform 380ms var(--ui-otp-ease), opacity 260ms ease;
}
.ui-otp__box[data-filled] { background: var(--ui-otp-card); box-shadow: inset 0 0 0 1px var(--ui-otp-line-strong); }
.ui-otp__sep { flex: none; width: 10px; height: 2px; border-radius: 1px; background: var(--ui-otp-faint); transition: opacity 200ms ease; }

.ui-otp__char { display: block; animation: ui-otp-pop 280ms var(--ui-otp-ease) both; }
.ui-otp__slots[data-clearing] .ui-otp__char { animation: ui-otp-out 240ms ease both; animation-delay: calc((var(--n) - var(--i)) * 22ms) !important; }

.ui-otp__ring {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  border-radius: calc(var(--size) * 0.24);
  box-shadow: inset 0 0 0 1.5px var(--ui-otp-accent), 0 0 0 4px var(--ui-otp-halo);
  opacity: 0;
  pointer-events: none;
  transition: transform 260ms var(--ui-otp-ease), width 260ms var(--ui-otp-ease), opacity 180ms ease, box-shadow 220ms ease;
}
.ui-otp__ring[data-show] { opacity: 1; }
.ui-otp__caret { width: 1.5px; height: 40%; border-radius: 1px; background: var(--ui-otp-accent); opacity: 0; }
.ui-otp__caret[data-show] { animation: ui-otp-blink 1.1s ease-in-out infinite; }

.ui-otp__input {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  outline: none !important;
  outline-offset: 0 !important;
  box-shadow: none !important;
  background: transparent;
  color: transparent;
  -webkit-text-fill-color: transparent;
  caret-color: transparent;
  font-size: 16px;
  letter-spacing: -1em;
  cursor: text;
  appearance: none;
}
.ui-otp__input:focus,
.ui-otp__input:focus-visible { outline: none !important; outline-offset: 0 !important; box-shadow: none !important; }
.ui-otp__input::selection { background: transparent; }
.ui-otp__input:-webkit-autofill { -webkit-box-shadow: 0 0 0 100px transparent inset; transition: background-color 9999s; }
.ui-otp__input[readonly], .ui-otp__input:disabled { cursor: default; }
.ui-otp__slots:has(.ui-otp__input:focus-visible) .ui-otp__ring { box-shadow: inset 0 0 0 1.5px var(--ui-otp-accent), 0 0 0 4px var(--ui-otp-halo), 0 0 0 6px var(--ui-otp-focus); }

.ui-otp__box::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 20%, var(--ui-otp-shine) 50%, transparent 80%);
  transform: translateX(-120%);
  opacity: 0;
  pointer-events: none;
}
.ui-otp[data-status="verifying"] .ui-otp__box::after { opacity: 1; animation: ui-otp-shimmer 1.3s ease-in-out infinite; animation-delay: calc(var(--i) * 70ms); }
.ui-otp[data-status="verifying"] .ui-otp__box { background: var(--ui-otp-wait); box-shadow: inset 0 0 0 1px var(--ui-otp-line); color: var(--ui-otp-text); }

.ui-otp[data-error] .ui-otp__box { box-shadow: inset 0 0 0 1px var(--ui-otp-danger-line); }
.ui-otp[data-error] .ui-otp__ring { box-shadow: inset 0 0 0 1.5px var(--ui-otp-danger), 0 0 0 4px var(--ui-otp-danger-halo); }
.ui-otp[data-error] .ui-otp__caret { background: var(--ui-otp-danger); }

.ui-otp__pill {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 1;
  display: grid;
  place-items: center;
  height: calc(var(--size) * 1.18);
  overflow: hidden;
  border-radius: calc(var(--size) * 0.24);
  background: var(--ui-otp-card);
  box-shadow: inset 0 0 0 1px var(--ui-otp-line-strong);
  opacity: 0;
  transform: translate(-50%, -50%);
  pointer-events: none;
  transition: width 300ms var(--ui-otp-ease), height 300ms var(--ui-otp-ease), border-radius 300ms var(--ui-otp-ease), opacity 160ms ease 140ms;
}
.ui-otp__pill-inner {
  display: inline-flex;
  max-width: 100cqi;
  align-items: center;
  gap: 6px;
  padding: 0 15px 0 12px;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  color: var(--ui-otp-ink);
  opacity: 0;
  transition: opacity 160ms ease;
}
.ui-otp__pill-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ui-otp__check { flex: none; width: 17px; height: 17px; fill: none; stroke: var(--ui-otp-success); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.ui-otp__check path { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 120ms ease; }
.ui-otp[data-status="success"] .ui-otp__box {
  transform: translateX(calc(((var(--n) - 1) / 2 - var(--i)) * (var(--size) + var(--ui-otp-gap)))) scale(0.7);
  opacity: 0;
  transition: transform 340ms var(--ui-otp-ease), opacity 220ms ease 120ms;
}
.ui-otp[data-status="success"] .ui-otp__sep { opacity: 0; }
.ui-otp[data-status="success"] .ui-otp__pill {
  height: 36px;
  border-radius: 999px;
  opacity: 1;
  transition: width 460ms var(--ui-otp-ease) 220ms, height 460ms var(--ui-otp-ease) 220ms, border-radius 460ms var(--ui-otp-ease) 220ms, opacity 160ms ease 120ms;
}
.ui-otp[data-status="success"] .ui-otp__pill-inner { opacity: 1; transition: opacity 240ms ease 460ms; }
.ui-otp[data-status="success"] .ui-otp__check path { stroke-dashoffset: 0; transition: stroke-dashoffset 380ms var(--ui-otp-ease) 560ms; }

.ui-otp__msg { display: grid; grid-template-rows: 0fr; width: 100%; transition: grid-template-rows 300ms var(--ui-otp-ease); }
.ui-otp__msg[data-show] { grid-template-rows: 1fr; }
.ui-otp__msg-inner { min-height: 0; overflow: hidden; }
.ui-otp__msg-text {
  margin: 0;
  overflow-wrap: anywhere;
  padding-top: 10px;
  font-size: 13px;
  text-wrap: balance;
  color: var(--ui-otp-text);
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity 200ms ease, transform 300ms var(--ui-otp-ease);
}
.ui-otp__msg[data-show] .ui-otp__msg-text { opacity: 1; transform: none; transition-delay: 60ms; }
.ui-otp__alert { display: inline-block; width: 15px; height: 15px; margin-right: 6px; vertical-align: -3px; fill: none; stroke: var(--ui-otp-danger); stroke-width: 2; stroke-linecap: round; }

.ui-otp__resend { margin-top: 14px; font-size: 13px; font-variant-numeric: tabular-nums; color: var(--ui-otp-muted); transition: opacity 220ms ease; }
.ui-otp__resend[data-hidden] { opacity: 0; visibility: hidden; transition: opacity 220ms ease, visibility 0s 220ms; }
.ui-otp__swap { display: inline-block; animation: ui-otp-in 260ms var(--ui-otp-ease) both; }
.ui-otp__wait { color: var(--ui-otp-text); }
.ui-otp__time { display: inline-block; min-width: 3.4ch; text-align: left; }
.ui-otp__resend-btn {
  position: relative;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 500;
  color: var(--ui-otp-accent);
  cursor: pointer;
}
.ui-otp__resend-btn::before { content: ""; position: absolute; inset: -6px -8px; border-radius: 8px; }
.ui-otp__resend-btn:hover { text-decoration: underline; text-underline-offset: 3px; }
.ui-otp__resend-btn:focus-visible { outline: 2px solid var(--ui-otp-focus); outline-offset: 3px; border-radius: 4px; }
.ui-otp__resend-btn:disabled { color: var(--ui-otp-muted); cursor: default; text-decoration: none; }
.ui-otp__live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

@keyframes ui-otp-pop { from { opacity: 0; transform: translateY(4px) scale(0.7); filter: blur(3px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes ui-otp-out { to { opacity: 0; transform: translateY(-4px) scale(0.8); filter: blur(2px); } }
@keyframes ui-otp-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
@keyframes ui-otp-shimmer { 0% { transform: translateX(-120%); } 55%, 100% { transform: translateX(120%); } }
@keyframes ui-otp-in { from { opacity: 0; transform: translateY(3px); filter: blur(2px); } to { opacity: 1; transform: none; filter: none; } }

@container (max-width: 360px) {
  .ui-otp__slots { --ui-otp-gap: 6px; }
  .ui-otp__sep { width: 8px; }
}
@container (max-width: 250px) {
  .ui-otp__resend-q { display: none; }
}
@media (hover: none) and (pointer: coarse) {
  .ui-otp__resend-btn::before { inset: -11px -12px; }
}
@media (prefers-reduced-motion: reduce) {
  .ui-otp *, .ui-otp *::before, .ui-otp *::after { animation: none !important; transition: none !important; }
  .ui-otp__caret[data-show] { opacity: 1; }
}

:where(.dark, [data-theme="dark"]) .ui-otp {
  --ui-otp-danger: #ff6369;
  --ui-otp-danger-line: rgba(255, 99, 105, 0.55);
  --ui-otp-danger-halo: rgba(255, 99, 105, 0.14);
  --ui-otp-success: #4cc38a;
  --ui-otp-shine: rgba(255, 255, 255, 0.07);
}
`;
