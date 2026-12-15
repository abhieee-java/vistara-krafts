import * as React from "react";
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  closeAriaLabel?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  inlineFooter?: boolean;
  className?: string;
  scrollBodyRef?: React.RefObject<HTMLDivElement | null>;
  overlayStyle?: React.CSSProperties;
  sheetStyle?: React.CSSProperties;
  overlayId?: string;
  sheetId?: string;
  titleId?: string;
  subtitleId?: string;
  onFormSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
}

export const Sheet: React.FC<SheetProps> = ({
  open,
  onOpenChange,
  title,
  subtitle,
  headerExtra,
  closeAriaLabel = "Close sheet",
  children,
  footer,
  inlineFooter = false,
  className,
  scrollBodyRef,
  overlayStyle,
  sheetStyle,
  overlayId,
  sheetId,
  titleId = "vk-sheet-title",
  subtitleId = "vk-sheet-subtitle",
  onFormSubmit,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const dragControls = useDragControls();
  const [isMobile, setIsMobile] = React.useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : true
  );

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 450) {
      onOpenChange(false);
    }
  };

  const backdropTransition = prefersReducedMotion ? { duration: 0.01 } : { duration: 0.22, ease: "easeOut" as const };
  const sheetInitial = prefersReducedMotion
    ? { opacity: 0 }
    : isMobile
      ? { y: "100%" }
      : { opacity: 0, scale: 0.96, y: 12 };
  const sheetAnimate = prefersReducedMotion
    ? { opacity: 1 }
    : isMobile
      ? { y: 0 }
      : { opacity: 1, scale: 1, y: 0 };
  const sheetExit = prefersReducedMotion
    ? { opacity: 0 }
    : isMobile
      ? { y: "100%" }
      : { opacity: 0, scale: 0.96, y: 12 };
  const sheetTransition = prefersReducedMotion
    ? { duration: 0.01 }
    : isMobile
      ? { duration: 0.28, ease: [0.32, 0.72, 0, 1] as const }
      : { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const };

  const innerContent = (
    <>
      {/* Mobile Swipe Handle */}
      <div
        onPointerDown={(e) => {
          if (isMobile && !prefersReducedMotion) dragControls.start(e);
        }}
        className="sm:hidden w-full flex justify-center pt-2 pb-1 cursor-grab active:cursor-grabbing touch-none shrink-0 bg-white"
        aria-hidden="true"
      >
        <span className="w-10 h-1 rounded-full bg-gray-300" />
      </div>

      {/* Row 1: Header */}
      <div
        onPointerDown={(e) => {
          if (isMobile && !prefersReducedMotion && !(e.target as HTMLElement).closest("button")) {
            dragControls.start(e);
          }
        }}
        className="shrink-0 flex items-center justify-between gap-2 px-4 pt-2 sm:pt-3.5 pb-2.5 border-b border-gray-100 bg-white touch-none sm:touch-auto"
      >
        <div className="min-w-0">
          <h3
            id={titleId}
            className="font-serif font-bold text-lg text-gray-900 tracking-tight leading-tight"
          >
            {title}
          </h3>
          {subtitle && (
            <p
              id={subtitleId}
              className="text-xs text-gray-500 font-normal leading-tight mt-0.5"
            >
              {subtitle}
            </p>
          )}
          {headerExtra}
        </div>
        <button
          type="button"
          aria-label={closeAriaLabel}
          onClick={() => onOpenChange(false)}
          className="w-11 h-11 min-w-[44px] min-h-[44px] -mr-1.5 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-900 flex items-center justify-center shrink-0 cursor-pointer transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Row 2: Scrollable Form Body */}
      <div
        ref={scrollBodyRef}
        id="checkout-scroll-body"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 flex flex-col gap-3"
      >
        {children}
        {inlineFooter && footer}
      </div>

      {/* Row 3: Payment Footer (outside scroll body unless tight keyboard height requires inline) */}
      {!inlineFooter && footer}
    </>
  );

  const sharedProps = {
    id: sheetId,
    initial: sheetInitial,
    animate: sheetAnimate,
    exit: sheetExit,
    transition: sheetTransition,
    drag: (isMobile && !prefersReducedMotion ? "y" : false) as "y" | false,
    dragControls,
    dragListener: false,
    dragConstraints: { top: 0, bottom: 0 },
    dragElastic: { top: 0, bottom: 0.38 },
    onDragEnd: handleDragEnd,
    style: sheetStyle,
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    className: cn(
      "w-full sm:max-w-[440px] max-h-[92dvh] sm:max-h-[90dvh] bg-white rounded-t-3xl sm:rounded-3xl shadow-[0_20px_50px_rgba(3,26,56,0.28)] border border-[#e6e2d8] flex flex-col overflow-hidden transform-gpu will-change-transform",
      className
    ),
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id={overlayId}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={backdropTransition}
          style={overlayStyle}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onOpenChange(false);
            }
          }}
          className="fixed inset-0 z-50 bg-primary/60 flex items-end sm:items-center justify-center p-0 sm:p-4 will-change-[opacity]"
        >
          {onFormSubmit ? (
            <motion.form {...sharedProps} noValidate onSubmit={onFormSubmit}>
              {innerContent}
            </motion.form>
          ) : (
            <motion.div {...sharedProps}>
              {innerContent}
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
