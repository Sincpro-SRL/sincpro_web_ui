import { currentCopyLocale } from "@sincpro/web-ui/foundations/uiCopy";

/* ==================================================================== *
 *  SORTING — an ordered list of criteria, not one column.
 *
 *  Context: the order of a set was ONE field and a direction. That answers
 *  «the newest first», and not the question people actually asked the list:
 *  «by date, and within the same date by customer, and then by product». The
 *  second and third fields are tie-breakers — they only decide between rows the
 *  first one left equal — and the engine's criteria already takes them
 *  (`order: [{ field, descending }, …]`). What could not say it was the screen.
 *
 *  So the order is a LIST, outermost first. Empty is «as they came»: the
 *  third state of a header, which gives the natural order back.
 *
 *  The two doors to it write the same list:
 *
 *      header click        this column alone — the quick question
 *      header Shift+click  this column as one more tie-breaker
 *      the bar's panel     the whole list: add, flip, reorder, remove
 *
 *  Pure, and in the table family because the header (`Th`) is its first user;
 *  the list's bar reads it from here.
 * ==================================================================== */

export type SortDirection = "asc" | "desc";

/** One criterion: a field and its direction. */
export interface SortState {
  key: string;
  direction: SortDirection;
}

/** Where a column stands in the order: its place (0 = the primary) and direction. */
export function sortPosition(
  sort: readonly SortState[] | undefined,
  key: string,
): { index: number; direction: SortDirection } | null {
  const index = sort?.findIndex((one) => one.key === key) ?? -1;
  if (index === -1 || sort === undefined) return null;
  return { index, direction: sort[index]?.direction ?? "asc" };
}

/**
 * What a press on a column header does to the order.
 *
 * Plain press — the column ALONE:
 *   - the only criterion: asc → desc → nothing. The third press gives the
 *     natural order back (see `Table.tsx`).
 *   - with others around it: the column alone, flipped if it was there, and
 *     never «nothing» — a press that also wipes the tie-breakers someone built
 *     in the panel would be a surprise, not a shortcut.
 *
 * `additive` (Shift) — one more tie-breaker, the others untouched:
 *   - absent: appended, ascending.
 *   - ascending: flipped in its place.
 *   - descending: taken out.
 */
export function pressSort(
  sort: readonly SortState[],
  key: string,
  additive: boolean,
): SortState[] {
  const at = sortPosition(sort, key);

  if (additive) {
    if (at === null) return [...sort, { key, direction: "asc" }];
    if (at.direction === "asc") {
      return sort.map((one, index) =>
        index === at.index ? { key, direction: "desc" } : one,
      );
    }
    return sort.filter((_, index) => index !== at.index);
  }

  if (at === null) return [{ key, direction: "asc" }];
  if (sort.length === 1) return at.direction === "asc" ? [{ key, direction: "desc" }] : [];
  return [{ key, direction: at.direction === "asc" ? "desc" : "asc" }];
}

/** The criterion at `index` with its direction flipped. */
export function flipSort(sort: readonly SortState[], index: number): SortState[] {
  return sort.map((one, at) =>
    at === index ? { ...one, direction: one.direction === "asc" ? "desc" : "asc" } : one,
  );
}

/** The criteria with the ones in `keys` moved to sit before `target` (or after it). The
 *  shape React Aria's drag-and-drop hands over: a set of dragged keys and a drop target. */
export function moveSort(
  sort: readonly SortState[],
  keys: ReadonlySet<string>,
  target: string,
  position: "before" | "after",
): SortState[] {
  const moving = sort.filter((one) => keys.has(one.key));
  const rest = sort.filter((one) => !keys.has(one.key));
  const at = rest.findIndex((one) => one.key === target);
  if (at === -1 || moving.length === 0) return [...sort];
  const cut = position === "before" ? at : at + 1;
  return [...rest.slice(0, cut), ...moving, ...rest.slice(cut)];
}

/** What a criterion reads of a row. A yes/no is put in order as 0 and 1: the no first. */
export type SortValue = string | number | boolean | null | undefined;

/** How the rows are read for a field; `undefined` = it does not put anything in order here. */
export type SortReader<T> = (key: string) => ((row: T) => SortValue) | undefined;

/* Built once per language: making one costs more than a thousand comparisons with it. */
const collators = new Map<string, Intl.Collator>();

/** How texts go one after another in a language: accents beside their letter («Álvarez» before
 *  «Beto», not after «Zapata»), and a number inside a text as a number («F-2» before «F-10»). */
function collatorOf(locale: string): Intl.Collator {
  let collator = collators.get(locale);
  if (collator === undefined) {
    collator = new Intl.Collator(locale, { numeric: true });
    collators.set(locale, collator);
  }
  return collator;
}

/** No answer: nothing, an empty text, or a figure that could not be worked out. */
function isMissing(value: SortValue): value is null | undefined {
  return value === null || value === undefined || value === "" || Number.isNaN(value);
}

type Criterion<T> = { value: (row: T) => SortValue; sign: 1 | -1 };

function criteriaOf<T>(sort: readonly SortState[], read: SortReader<T>): Criterion<T>[] {
  return sort.flatMap(({ key, direction }) => {
    const value = read(key);
    return value === undefined ? [] : [{ value, sign: direction === "asc" ? 1 : -1 }];
  });
}

/** Which of two values goes first — a blank never does, whatever the direction. */
function compareValues(
  left: SortValue,
  right: SortValue,
  sign: 1 | -1,
  collator: Intl.Collator,
): number {
  if (isMissing(left)) return isMissing(right) ? 0 : 1;
  if (isMissing(right)) return -1;
  const order =
    typeof left === "string" || typeof right === "string"
      ? collator.compare(String(left), String(right))
      : Number(left) - Number(right);
  return order * sign;
}

/**
 * Compares two rows by every criterion, in order: the second one speaks only when the first
 * one ties. `read` gives each row's value for a field; `undefined` there means «this field
 * cannot be sorted here» and the criterion is skipped.
 *
 * Missing values go LAST whatever the direction. A blank is not «the smallest»: it is the
 * absence of an answer, and putting it first when the order is flipped fills the first
 * screen with the rows that say the least.
 *
 * It is the rule of every face of a list — the table, the rows, the board —, so a set looked at
 * another way stays in the order it had. Texts go as the language of the interface puts them.
 */
export function compareBy<T>(
  sort: readonly SortState[],
  read: SortReader<T>,
  locale: string = currentCopyLocale(),
): (one: T, other: T) => number {
  const criteria = criteriaOf(sort, read);
  const collator = collatorOf(locale);
  return (one, other) => {
    for (const { value, sign } of criteria) {
      const order = compareValues(value(one), value(other), sign, collator);
      if (order !== 0) return order;
    }
    return 0;
  };
}

/**
 * The rows in the order the criteria give them, by `compareBy`'s rule. The same array when
 * nothing puts them in order: whoever memoises by identity keeps what it had.
 *
 * Each row is read ONCE per criterion, not once per comparison: reading a value can cost more
 * than comparing it (a date turned into a number, a relation's name), and putting a thousand rows
 * in order compares ten thousand times.
 */
export function sortRows<T>(
  rows: readonly T[],
  sort: readonly SortState[] | undefined,
  read: SortReader<T>,
  locale: string = currentCopyLocale(),
): readonly T[] {
  const criteria = criteriaOf(sort ?? [], read);
  if (criteria.length === 0 || rows.length < 2) return rows;
  const collator = collatorOf(locale);
  return rows
    .map((row) => ({ row, values: criteria.map(({ value }) => value(row)) }))
    .sort((one, other) => {
      for (const [index, { sign }] of criteria.entries()) {
        const order = compareValues(one.values[index], other.values[index], sign, collator);
        if (order !== 0) return order;
      }
      return 0;
    })
    .map(({ row }) => row);
}
