import assert from "node:assert/strict";

import { sameContent, sameFields, sameProps } from "@sincpro/web-ui/foundations/sameContent";
import type { ReactNode } from "react";
import { test } from "vitest";

/**
 * Context: a row of a table draws again only when what it says changed, and what it says are
 * elements — new ones on every render. Two mistakes are possible and only one is harmless: to
 * call «different» what is the same costs a drawing; to call «the same» what is not leaves
 * something old on screen. These pin the second.
 */

const Chip = ({ children }: { children?: ReactNode; tone?: string; row?: object }) => (
  <b>{children}</b>
);
const Other = Chip.bind(null);

test("two equal descriptions draw the same", () => {
  assert.ok(sameContent("Publicada", "Publicada"));
  assert.ok(sameContent(null, null));
  assert.ok(sameContent(Number.NaN, Number.NaN));
  assert.ok(sameContent(<Chip tone="good">Pagada</Chip>, <Chip tone="good">Pagada</Chip>));
  assert.ok(
    sameContent(
      <p style={{ width: 40, color: "red" }}>
        <Chip>1</Chip> de <Chip>2</Chip>
      </p>,
      <p style={{ width: 40, color: "red" }}>
        <Chip>1</Chip> de <Chip>2</Chip>
      </p>,
    ),
  );
  assert.ok(sameContent([<Chip key="a" />, "·", 3], [<Chip key="a" />, "·", 3]));
});

test("what changed is seen, however deep it is", () => {
  assert.ok(!sameContent(<Chip tone="good" />, <Chip tone="bad" />));
  assert.ok(!sameContent(<Chip>a</Chip>, <Chip>b</Chip>));
  assert.ok(!sameContent(<Chip />, <Other />));
  assert.ok(!sameContent(<Chip key="a" />, <Chip key="b" />));
  assert.ok(!sameContent(<Chip tone="good" />, <Chip />));
  assert.ok(!sameContent(<Chip />, <Chip tone={undefined} />), "a prop more is a prop more");
  assert.ok(!sameContent(<p style={{ width: 40 }} />, <p style={{ width: 41 }} />));
  assert.ok(!sameContent([1, 2], [1, 2, 3]));
  assert.ok(!sameContent([], "")); // an empty list and an empty text are not the same value
  assert.ok(
    !sameContent(
      <p>
        <i>
          <Chip>dentro</Chip>
        </i>
      </p>,
      <p>
        <i>
          <Chip>fuera</Chip>
        </i>
      </p>,
    ),
  );
  assert.ok(!sameContent("1", 1));
  assert.ok(!sameContent(0, -0));
});

test("an object is the same only when it is that one: a cell may hand its record back", () => {
  const row = { id: "1", name: "Andina" };
  assert.ok(sameContent(<Chip row={row} />, <Chip row={row} />));
  assert.ok(!sameContent(<Chip row={row} />, <Chip row={{ ...row }} />));
  assert.ok(!sameContent(new Date(0), new Date(0)));
  assert.ok(!sameContent({ current: null }, { current: null }), "two refs are two places");
});

test("a function written on the spot is another one: what it closes over may have changed", () => {
  const press = () => {};
  assert.ok(sameContent(<button onClick={press} />, <button onClick={press} />));
  assert.ok(!sameContent(<button onClick={() => {}} />, <button onClick={() => {}} />));
});

test("the props of a piece are compared one by one, some in their own way", () => {
  type Props = { label: string; actions: readonly { id: string; run: () => void }[] };
  const props = (label: string, id: string): Props => ({
    label,
    actions: [{ id, run: () => {} }],
  });
  const actions = (one: Props["actions"], other: Props["actions"]) =>
    one.length === other.length && one.every((action, at) => action.id === other[at]?.id);

  assert.ok(!sameProps(props("a", "1"), props("a", "1")), "its functions are others");
  assert.ok(sameProps(props("a", "1"), props("a", "1"), { actions }));
  assert.ok(!sameProps(props("a", "1"), props("b", "1"), { actions }));
  assert.ok(!sameProps(props("a", "1"), props("a", "2"), { actions }));
});

test("the fields of two plain objects, one level", () => {
  const measure = () => {};
  assert.ok(sameFields({ index: 1, measure }, { index: 1, measure }));
  assert.ok(sameFields(undefined, undefined));
  assert.ok(!sameFields({ index: 1 }, { index: 2 }));
  assert.ok(!sameFields({ index: 1 }, undefined));
  assert.ok(!sameFields(undefined, { index: 1 }));
  assert.ok(!sameFields({ index: undefined }, {}));
  assert.ok(!sameFields({ one: 1 }, { other: 1 }));
});
