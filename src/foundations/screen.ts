"use client";

import { useSyncExternalStore } from "react";

/** What a window is: a `phone` below Tailwind's `sm`, a `desktop` from there up — a tablet too. */
export type ScreenSize = "phone" | "desktop";

/* In `rem`, as Tailwind writes `sm:`. In pixels the two part ways for whoever sets a bigger font
   in their browser: at 700 px the classes said phone and the code desktop, and a piece written
   for each (`ByScreen`) was drawn by neither. */
const DESKTOP = "(min-width: 40rem)";

/** The window's screen now — for a gesture, not for a render. A desktop where nothing answers:
 *  a server, or a test without a window. */
export function screenNow(): ScreenSize {
  if (typeof window === "undefined" || window.matchMedia === undefined) return "desktop";
  return window.matchMedia(DESKTOP).matches ? "desktop" : "phone";
}

/** Says when the window turns from one screen into the other. */
export function watchScreen(changed: () => void): () => void {
  if (typeof window === "undefined" || window.matchMedia === undefined) return () => {};
  const desktop = window.matchMedia(DESKTOP);
  desktop.addEventListener("change", changed);
  return () => desktop.removeEventListener("change", changed);
}

/**
 * The screen this is being drawn on, for a view that draws ANOTHER piece on a phone:
 *
 *     const screen = useScreen();
 *     return screen === "phone" ? <NavigationTiles items={menu} /> : <NavigationTree items={menu} />;
 *
 * Context: the condition is the application's and stays in sight. What only gets narrower is not
 * a condition: the piece arranges itself with CSS, and works on a server. A server cannot know
 * the window and answers `desktop`; the browser corrects it when it takes over, so a page a
 * server writes for a phone uses `ByScreen`, which writes both.
 *
 * It is the WINDOW: a record in a narrow panel of a desk is still on a desktop, and what depends
 * on the panel's width asks its own container (`@container`).
 */
export function useScreen(): ScreenSize {
  return useSyncExternalStore(watchScreen, screenNow, () => "desktop" as const);
}
