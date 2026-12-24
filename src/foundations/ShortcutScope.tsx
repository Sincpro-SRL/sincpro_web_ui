"use client";

import { pressIn, ScopeContext, standAlone } from "@sincpro/web-ui/foundations/shortcut";
import { type ReactNode, useContext, useEffect, useMemo } from "react";

/**
 * A surface with a keyboard of its own: a view of a workspace, a panel beside another. A key
 * pressed inside it is answered by what is bound in it (`useShortcuts`) and by the frame around
 * it, never by its neighbour; pressed nowhere in particular, by the last one mounted.
 *
 *     <ShortcutScope><Invoice /></ShortcutScope>          Mod+S saves the invoice…
 *     <ShortcutScope><Customer /></ShortcutScope>         …or the customer: the one being written
 *     <ShortcutScope alone>…</ShortcutScope>              a window: nothing outside it answers
 *
 * `Dialog` and the other windows of this package already are one, `alone`. It draws no box.
 */
export function ShortcutScope({
  alone = false,
  children,
}: {
  /** It covers the rest while it is mounted. A `Shortcut` with `everywhere` still answers. */
  alone?: boolean;
  children: ReactNode;
}) {
  const parent = useContext(ScopeContext);
  const scope = useMemo(() => ({ parent, alone }), [parent, alone]);
  useEffect(() => (scope.alone ? standAlone(scope) : undefined), [scope]);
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
