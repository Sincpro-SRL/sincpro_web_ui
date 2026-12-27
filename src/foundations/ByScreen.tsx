"use client";

import { screenNow, type ScreenSize, watchScreen } from "@sincpro/web-ui/foundations/screen";
import { type ReactNode, useSyncExternalStore } from "react";

/**
 * One piece for a phone and another for a desktop, right from the first paint of a page a server
 * writes:
 *
 *     <ByScreen
 *       phone={<BottomBar sections={places} />}
 *       desktop={<PortalNav sections={places} />}
 *     />
 *
 * Context: a server does not know the window. `useScreen` answers `desktop` there, and a phone
 * would show the desk's menu until React arrives. So the server writes BOTH and the classes show
 * one; when the browser takes over, the other leaves the page — two copies of a word are two
 * answers to whoever looks for it. Behind a sign-in, drawn in the browser alone, it is the
 * condition written as an element, and only one is ever drawn.
 *
 * Either side may be left out: a bar only a phone has. It draws no box, so each piece is laid out
 * by what holds the `ByScreen`.
 */
export function ByScreen({ phone, desktop }: { phone?: ReactNode; desktop?: ReactNode }) {
  /* `null` while nobody knows: on the server, and while the browser takes over its markup. */
  const screen = useSyncExternalStore<ScreenSize | null>(watchScreen, screenNow, () => null);
  return (
    <>
      {phone === undefined || screen === "desktop" ? null : (
        <div className="contents sm:hidden">{phone}</div>
      )}
      {desktop === undefined || screen === "phone" ? null : (
        <div className="contents max-sm:hidden">{desktop}</div>
      )}
    </>
  );
}
