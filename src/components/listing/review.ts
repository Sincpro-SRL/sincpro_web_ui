/**
 * REVIEW — the stack of records still to walk.
 *
 * Context: the pile is the list's `items`, in the bar's order, minus the ones the
 * application marks as done. The component advances, skips and counts; «already done» is
 * domain and stays in the application.
 */

export function reviewStackOf<T>(
  items: readonly T[],
  done: ((item: T) => boolean) | undefined,
): T[] {
  if (done === undefined) return [...items];
  return items.filter((item) => !done(item));
}

export type ReviewTally = {
  done: number;
  skipped: number;
  remaining: number;
};

export function reviewTallyOf<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  done: ((item: T) => boolean) | undefined,
  skipped: ReadonlySet<string>,
  remaining: readonly T[],
): ReviewTally {
  const doneCount = done === undefined ? 0 : items.filter((item) => done(item)).length;
  const skippedCount = items.filter(
    (item) => skipped.has(keyOf(item)) && (done === undefined || !done(item)),
  ).length;
  return {
    done: doneCount,
    skipped: skippedCount,
    /* Skipped records stay in the stack so «back» can find them, and they are not still
       waiting: remaining is what has not been walked and not been skipped. */
    remaining: remaining.filter((item) => !skipped.has(keyOf(item))).length,
  };
}

/** After a skip, the next record that was not skipped. Wraps to the first skipped one so a
 *  pile of skips is not a dead end. */
export function nextReviewIndex<T>(
  stack: readonly T[],
  keyOf: (item: T) => string,
  from: number,
  skipped: ReadonlySet<string>,
  direction: 1 | -1,
): number {
  if (stack.length === 0) return 0;
  const count = stack.length;
  for (let step = 1; step <= count; step++) {
    const at = (from + direction * step + count * 8) % count;
    if (!skipped.has(keyOf(stack[at]!))) return at;
  }
  return (from + direction + count) % count;
}
