import { useEffect, useRef, type ReactNode } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export interface DialogShellProps {
  open: boolean;
  ariaLabel: string;
  variant?: "modal" | "drawer" | "lightbox";
  side?: "left" | "right" | "bottom";
  embedded?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Accessible zero-shadow dialog/drawer/lightbox shell:
 * - Moves focus into the dialog on open and restores focus to trigger on close;
 * - Traps Tab / Shift+Tab within focusable descendants;
 * - Closes on Escape or backdrop click;
 * - Locks body scroll in standalone mode; stays contained inside `.vk-root`
 *   in embedded mode instead of overlaying the host application viewport.
 */
export function DialogShell({
  open,
  ariaLabel,
  variant = "modal",
  side = "right",
  embedded = false,
  onClose,
  children,
}: DialogShellProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;

    const rootNode = containerRef.current?.getRootNode();
    const active =
      rootNode instanceof ShadowRoot
        ? (rootNode.activeElement as HTMLElement | null)
        : (document.activeElement as HTMLElement | null);
    previousFocusRef.current = active;

    // Move focus to the first focusable element inside the dialog
    const frameId = window.requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      const focusables =
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    // Lock body scrolling only in standalone mode (never mutate host body in embedded mode)
    const prevOverflow = !embedded ? document.body.style.overflow : null;
    if (!embedded) {
      document.body.style.overflow = "hidden";
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const container = containerRef.current;
      if (!container) return;
      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const currentRoot = container.getRootNode();
      const currentActive =
        currentRoot instanceof ShadowRoot
          ? currentRoot.activeElement
          : document.activeElement;

      if (event.shiftKey) {
        if (currentActive === first || !container.contains(currentActive)) {
          event.preventDefault();
          last.focus();
        }
      } else if (currentActive === last || !container.contains(currentActive)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      if (!embedded && prevOverflow !== null) {
        document.body.style.overflow = prevOverflow;
      }
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [embedded, onClose, open]);

  if (!open) return null;

  const positionClass = embedded ? "absolute inset-0" : "fixed inset-0";
  const layoutClass =
    variant === "drawer"
      ? side === "left"
        ? "flex justify-start"
        : side === "bottom"
          ? "flex items-end justify-center"
          : "flex justify-end"
      : "flex items-center justify-center p-4";
  const backdropColor =
    variant === "lightbox" ? "var(--vk-canvas-proof)" : "var(--vk-scrim)";

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      tabIndex={-1}
      data-vk-dialog-variant={variant}
      data-vk-dialog-side={side}
      data-vk-dialog-embedded={embedded ? "true" : "false"}
      className={`vk-dialog-backdrop ${positionClass} z-60 ${layoutClass}`}
      style={{ backgroundColor: backdropColor }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {children}
    </div>
  );
}
