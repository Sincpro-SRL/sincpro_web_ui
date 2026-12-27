"use client";

import { createContext } from "react";

/** How a navigation is drawn: `tree`, the list that opens and closes beside a view; `tiles`, the
 *  squares of a phone's home. */
export type NavigationLook = "tree" | "tiles";

/** What the place asks for: a frame whose phone menu is the whole screen draws the same
 *  navigation in squares, and the application writes it once. */
export const NavigationLookContext = createContext<NavigationLook>("tree");
