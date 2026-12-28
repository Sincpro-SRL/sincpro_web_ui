import { isValidElement } from "react";

/**
 * Whether two contents DRAW the same, for a piece that draws again only when what it says
 * changed.
 *
 *     sameContent("Publicada", "Publicada")                                    true
 *     sameContent(<Tag tone="good">Paid</Tag>, <Tag tone="good">Paid</Tag>)    true
 *     sameContent(<Tag tone="good">Paid</Tag>, <Tag tone="bad">Void</Tag>)     false
 *
 * Context: a column answers what each cell says with a function (`cell: (row) => …`), and a
 * function answers a NEW element every time. Compared by identity nothing is ever the same, so a
 * table drew all its cells because its parent did. An element is a description — a type and its
 * props —, and two equal descriptions draw the same thing.
 *
 * Only descriptions are read: elements, lists of them and a `style`. Everything else is compared
 * by identity and drawn again when it is another one, as it always was — a handler written on the
 * spot, a date, and above all an OBJECT, even when it says the same: a cell given a record may
 * hand it back when it is pressed, and the one it holds has to be the one the screen has now.
 *
 * Plain and without `"use client"`: it reads descriptions, it draws nothing.
 */
export function sameContent(one: unknown, other: unknown): boolean {
  if (Object.is(one, other)) return true;
  if (Array.isArray(one) && Array.isArray(other)) {
    return (
      one.length === other.length &&
      one.every((each, index) => sameContent(each, other[index]))
    );
  }
  return (
    isValidElement<object>(one) &&
    isValidElement<object>(other) &&
    one.type === other.type &&
    one.key === other.key &&
    sameProps(one.props, other.props)
  );
}

type Comparison<Value> = (one: Value, other: Value) => boolean;

/**
 * `sameContent` over a whole set of props: what `memo` takes as its second argument.
 *
 *     export const RecordRow = memo(DrawnRow, sameProps);
 *
 * `own` compares the props that are neither content nor plain values, each in its way — the
 * actions of a row, whose functions are read when one is pressed and draw nothing.
 */
export function sameProps<Props extends object>(
  one: Readonly<Props>,
  other: Readonly<Props>,
  own: { readonly [Name in keyof Props]?: Comparison<Props[Name]> } = {},
): boolean {
  const names = Object.keys(one) as (keyof Props)[];
  return (
    names.length === Object.keys(other).length &&
    names.every((name) => {
      if (!Object.hasOwn(other, name)) return false;
      const same = own[name];
      if (same !== undefined) return same(one[name], other[name]);
      return name === "style"
        ? sameFields(one[name], other[name])
        : sameContent(one[name], other[name]);
    })
  );
}

/** Whether two lists are drawn the same, one by one: the cells of a row, its actions. */
export function sameEach<Item>(same: Comparison<Item>): Comparison<readonly Item[]> {
  return (items, others) =>
    items.length === others.length &&
    items.every((item, at) => same(item, others[at] as Item));
}

/** Whether two plain objects hold the same values under the same names. */
export function sameFields(one: unknown, other: unknown): boolean {
  if (Object.is(one, other)) return true;
  if (typeof one !== "object" || typeof other !== "object") return false;
  if (one === null || other === null) return false;
  const left = Object.entries(one);
  return (
    left.length === Object.keys(other).length &&
    left.every(
      ([name, value]) =>
        Object.hasOwn(other, name) &&
        Object.is(value, (other as Readonly<Record<string, unknown>>)[name]),
    )
  );
}
