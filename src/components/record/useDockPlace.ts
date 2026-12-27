"use client";

import type { DockHost } from "@sincpro/web-ui/components/record/ActionDock";
import { useCallback, useMemo, useState } from "react";

/**
 * The record's side of ONE PILL PER SCREEN (see `DockHost`): floating at the bottom, the record's
 * pill is the screen's place for one, and a collection inside it takes that place while it has
 * rows chosen.
 */
export function useDockPlace(
  isHosting: boolean,
  hasChanges: boolean,
): {
  host: DockHost | null;
  /** A collection has the place now: the record draws an empty band for its pill. */
  isGiven: boolean;
  band: (element: HTMLDivElement | null) => void;
} {
  /** How many are taking it. */
  const [taken, setTaken] = useState(0);
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const take = useCallback(() => {
    setTaken((count) => count + 1);
    return () => setTaken((count) => count - 1);
  }, []);
  const host = useMemo<DockHost | null>(
    () => (isHosting ? { target, dirty: hasChanges, take } : null),
    [isHosting, target, hasChanges, take],
  );
  return { host, isGiven: isHosting && taken > 0 && !hasChanges, band: setTarget };
}
