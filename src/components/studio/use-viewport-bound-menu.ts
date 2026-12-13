"use client";

import { useEffect, useRef } from "react";

/** Keep at least this many pixels between a panel's edge and the viewport. */
const VIEWPORT_GUTTER = 8;

/**
 * Keeps a `<details>` menu panel inside the viewport at every width.
 *
 * The panel stays an `absolute` box inside the (relative) `<details>`, so it
 * scrolls with its trigger and needs no scroll listener. When the menu opens,
 * the panel is placed with its right edge on the trigger's right edge when
 * that fits; otherwise it hangs from the trigger's left edge. The resulting
 * viewport left edge is clamped to `[8, innerWidth - 8 - panelWidth]`, which
 * also covers a trigger in the middle where neither side has enough room. A
 * resize re-places an open menu.
 */
export function useViewportBoundMenu() {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const details = detailsRef.current;
    const panel = panelRef.current;
    if (!details || !panel) return;

    // A closed <details> hides its panel, so its own layout box is 0-sized.
    // The panel is a 12rem box; fall back to that before it is first shown.
    const panelWidth = () => {
      const measured = panel.getBoundingClientRect().width;
      if (measured > 0) return measured;
      const computed = parseFloat(window.getComputedStyle(panel).width);
      if (Number.isFinite(computed) && computed > 0) return computed;
      return 12 * parseFloat(window.getComputedStyle(document.documentElement).fontSize || "16");
    };

    const position = () => {
      const summary = details.querySelector("summary");
      if (!summary) return;

      const trigger = summary.getBoundingClientRect();
      const container = details.getBoundingClientRect();
      const width = panelWidth();
      const maxLeft = Math.max(VIEWPORT_GUTTER, window.innerWidth - VIEWPORT_GUTTER - width);
      const preferredLeft = trigger.right - width >= VIEWPORT_GUTTER ? trigger.right - width : trigger.left;
      const viewportLeft = Math.min(Math.max(preferredLeft, VIEWPORT_GUTTER), maxLeft);

      panel.style.left = `${viewportLeft - container.left}px`;
      panel.style.right = "auto";
    };

    const place = () => {
      if (!details.open) {
        panel.style.left = "";
        panel.style.right = "";
        return;
      }
      position();
    };

    // The click's activation behavior opens the details after event dispatch.
    // Position the still-hidden panel during the click so it is already in
    // place on its first painted frame instead of flashing off-screen.
    const positionBeforeOpen = (event: Event) => {
      if (details.open) return;
      if (event.target instanceof Element && event.target.closest("summary")) position();
    };

    place();
    details.addEventListener("click", positionBeforeOpen);
    details.addEventListener("toggle", place);
    window.addEventListener("resize", place);
    return () => {
      details.removeEventListener("click", positionBeforeOpen);
      details.removeEventListener("toggle", place);
      window.removeEventListener("resize", place);
    };
  }, []);

  return { detailsRef, panelRef };
}
