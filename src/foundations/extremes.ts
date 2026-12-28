/** The least and the most of some numbers, or `null` when there is none.
 *
 *  Context: `Math.max(...values)` hands every value over as an ARGUMENT, and a call takes so many
 *  and no more: the shape of a column with 200 000 rows threw «Maximum call stack size exceeded»
 *  and took the page with it. Whatever counts RECORDS asks here; a handful known beforehand —
 *  the corners of a box, the lengths a card may have — can go on being arguments. */
export function extremesOf(
  values: Iterable<number>,
): Readonly<{ least: number; most: number }> | null {
  let least = Infinity;
  let most = -Infinity;
  let some = false;
  for (const value of values) {
    some = true;
    least = Math.min(least, value);
    most = Math.max(most, value);
  }
  return some ? { least, most } : null;
}
