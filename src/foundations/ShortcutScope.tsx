"use client";

import {
  pressIn,
  ScopeContext,
  standAlone,
  standCurrent,
} from "@sincpro/web-ui/foundations/shortcut";
import { type ReactNode, useContext, useEffect, useMemo } from "react";

/**
 * A surface with a keyboard of its own: a view of a workspace, a panel beside another. A key
 * pressed inside it is answered by what is bound in it (`useShortcuts`) and by the frame around
 * it, never by its neighbour; pressed nowhere in particular —the cursor was in what has just
 * gone—, by the one that says it is `current`, else by the last one mounted.
 *
 *     <ShortcutScope><Invoice /></ShortcutScope>          Mod+S saves the invoice…
 *     <ShortcutScope><Customer /></ShortcutScope>         …or the customer: the one being written
 *     <ShortcutScope current={isFocused}>…</ShortcutScope>   the one a workspace has on top
 *     <ShortcutScope alone>…</ShortcutScope>              a window: nothing outside it answers
 *
 * `Dialog` and the other windows of this package already are one, `alone`. It draws no box.
 */
export function ShortcutScope({
  alone = false,
  current = false,
  children,
}: {
  /** It covers the rest while it is mounted. A `Shortcut` with `everywhere` still answers. */
  alone?: boolean;
  /** It is the one being looked at, where several are on screen: a key pressed nowhere is its own.
   *  A window over it comes first. */
  current?: boolean;
  children: ReactNode;
}) {
  const parent = useContext(ScopeContext);
  const scope = useMemo(() => ({ parent, alone }), [parent, alone]);
  useEffect(() => (scope.alone ? standAlone(scope) : undefined), [scope]);
  useEffect(() => (current ? standCurrent(scope) : undefined), [scope, current]);
  return (
    <ScopeContext.Provider value={scope}>
      <div
        role="presentation"
        className="contents"
        onKeyDownCapture={(event) => pressIn(event.nativeEvent, scope)}
      >
        {children}
      </div>
    </ScopeContext.Provider>
  );
}
