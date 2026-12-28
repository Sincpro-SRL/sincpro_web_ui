"use client";

import {
  at,
  type CriteriaPath,
  type Removal,
  removeAt,
  restoreRemoval,
  type SearchCriteria,
} from "@sincpro/web-ui/components/search/criteria";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import type { UiCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { useToastIfAny } from "@sincpro/web-ui/primitives/notice/toastContext";
import { useEffect, useId, useRef, useState } from "react";

/** The deepest and the last first, so each removal leaves the next path valid. */
function deepestFirst(one: CriteriaPath, other: CriteriaPath): number {
  for (let step = 0; step < Math.max(one.length, other.length); step++) {
    const difference = (other[step] ?? -1) - (one[step] ?? -1);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** How a piece reads when it is named — marked, removed. */
export function pieceLabel(
  criteria: readonly SearchCriteria[],
  paths: readonly CriteriaPath[],
  copy: UiCopy,
): string {
  return paths
    .map((path) => {
      const node = at(criteria, path);
      if (node === undefined) return "";
      if (node.kind !== "join") return node.label;
      return `${copy.search.joins[node.join === "not" ? "none" : node.join]} (${node.of.length})`;
    })
    .join(" › ");
}

/**
 * REMOVING, AND TAKING IT BACK. Undo over confirm (PRINCIPLES): a chip goes at once —its ×, Delete
 * on a marked chip, the × that clears everything— and the bar offers it back. In the screen's
 * notice stack when there is one (`ToastProvider`), in the bar itself when not.
 */
export function useRemovals({
  criteria,
  onCriteriaChange,
  onTakenBack,
}: {
  criteria: readonly SearchCriteria[];
  onCriteriaChange: (next: SearchCriteria[]) => void;
  onTakenBack: () => void;
}) {
  const copy = useUiCopy();
  const toasts = useToastIfAny();
  const id = useId();
  /** The last removal, offered back in the bar when there is no notice stack to offer it. */
  const [offered, setOffered] = useState<Removal | null>(null);
  const last = useRef<Removal | null>(null);
  /* The list as it is NOW, for an «undo» pressed in a notice long after it was offered: the
     notice keeps the closure of the moment it was shown. */
  const criteriaNow = useRef(criteria);
  useEffect(() => {
    criteriaNow.current = criteria;
  });
  /* The offer in the bar lasts what a notice lasts: long enough to change one's mind, not so
     long that «Deshacer» undoes something nobody remembers. */
  useEffect(() => {
    if (offered === null) return;
    const timer = window.setTimeout(() => setOffered(null), 8000);
    return () => window.clearTimeout(timer);
  }, [offered]);

  function takeBack(removal: Removal | null) {
    if (removal === null) return;
    const next = restoreRemoval(criteriaNow.current, removal);
    if (next !== null) onCriteriaChange(next);
    last.current = null;
    setOffered(null);
    onTakenBack();
  }

  function remove(paths: readonly CriteriaPath[], label: string) {
    const removed = paths.flatMap((path) => {
      const node = at(criteria, path);
      return node === undefined ? [] : [{ path, node }];
    });
    if (removed.length === 0) return;
    const next = [...paths]
      .sort(deepestFirst)
      .reduce<SearchCriteria[]>((left, path) => removeAt(left, path), [...criteria]);
    onCriteriaChange(next);
    const removal: Removal = { label, removed, before: criteria, after: next };
    last.current = removal;
    if (toasts === null) {
      setOffered(removal);
      return;
    }
    toasts.show({
      key: `search-undo-${id}`,
      message: fillCopy(copy.search.removed, { label }),
      action: { label: copy.search.undo, onSelect: () => takeBack(removal) },
    });
  }

  return {
    offered,
    remove,
    /** The last removal, back. */
    takeBack: () => takeBack(last.current),
    canTakeBack: () => last.current !== null,
  };
}
