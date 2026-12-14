"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

const DURATION_MS = 180;

/**
 * A folding panel that keeps the `hidden` attribute while folded, so
 * `aria-controls` always points at an element in the DOM. Opening and closing
 * animate height and opacity together; the panel stays unhidden until the
 * closing animation ends. Users who ask for reduced motion get the plain toggle.
 */
export function CollapsePanel({
  id,
  open,
  className,
  children,
}: {
  id: string;
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState(open);
  if (open && !rendered) setRendered(true);
  const previous = useRef(open);

  useLayoutEffect(() => {
    if (previous.current === open) return;
    previous.current = open;
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (!open) setRendered(false);
      return;
    }
    const height = element.scrollHeight;
    const frames = open
      ? [{ height: "0px", opacity: 0 }, { height: `${height}px`, opacity: 1 }]
      : [{ height: `${height}px`, opacity: 1 }, { height: "0px", opacity: 0 }];
    element.style.overflow = "hidden";
    const animation = element.animate(frames, { duration: DURATION_MS, easing: "ease-out" });
    animation.onfinish = () => {
      element.style.overflow = "";
      if (!open) setRendered(false);
    };
    return () => {
      animation.onfinish = null;
      animation.cancel();
      element.style.overflow = "";
    };
  }, [open]);

  return (
    <div ref={ref} id={id} hidden={!rendered} className={className}>
      {children}
    </div>
  );
}
