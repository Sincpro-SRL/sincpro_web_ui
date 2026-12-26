import assert from "node:assert/strict";

import {
  allocatedTotal,
  allocationLeft,
  allocationProblems,
  spreadByWeight,
  spreadInOrder,
} from "@sincpro/web-ui/components/allocation/spread";
import { test } from "vitest";

const invoices = [
  { id: "a", limit: 300 },
  { id: "b", limit: 450.5 },
  { id: "c", limit: 120 },
];

test("a payment closes the invoices one after another", () => {
  assert.deepEqual(spreadInOrder(500, invoices), { a: 300, b: 200 });
  assert.deepEqual(spreadInOrder(0, invoices), {});
  const all = spreadInOrder(1000, invoices);
  assert.deepEqual(all, { a: 300, b: 450.5, c: 120 });
  assert.equal(allocationLeft(1000, all), 129.5);
});

test("cents are counted whole", () => {
  assert.equal(allocatedTotal({ a: 0.1, b: 0.2 }), 0.3);
  assert.equal(allocationLeft(0.3, { a: 0.1, b: 0.2 }), 0);
  assert.equal(allocationLeft(100, { a: 60, b: 60 }), -20);
});

test("a freight spread by cost adds up, to the last cent", () => {
  const lines = [{ id: "x" }, { id: "y" }, { id: "z" }];
  assert.deepEqual(
    spreadByWeight(100, lines, () => 1),
    { x: 33.34, y: 33.33, z: 33.33 },
  );
  assert.deepEqual(
    spreadByWeight(100, lines, () => 1, 0),
    { x: 34, y: 33, z: 33 },
  );
  assert.deepEqual(
    spreadByWeight(10, lines, (one) => (one.id === "y" ? 0 : 1)),
    { x: 5, z: 5 },
  );
});

test("what does not fit in one goes to the others", () => {
  const items = [
    { id: "small", limit: 10 },
    { id: "big", limit: 500 },
    { id: "other", limit: 500 },
  ];
  assert.deepEqual(
    spreadByWeight(100, items, () => 1),
    { small: 10, big: 45, other: 45 },
  );
  /* More than all of them take: nobody goes over their limit. */
  assert.deepEqual(
    spreadByWeight(5000, items, () => 1),
    { small: 10, big: 500, other: 500 },
  );
});

test("whatever the amounts, the parts add up and respect the limits", () => {
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 500; round += 1) {
    const items = Array.from({ length: 1 + Math.floor(next() * 8) }, (_, at) => ({
      id: String(at),
      limit: Math.round(next() * 100000) / 100,
      weight: next() * 50,
    }));
    const amount = Math.round(next() * 300000) / 100;
    const allocated = spreadByWeight(amount, items, (one) => one.weight);
    const room = items.reduce((sum, one) => sum + Math.round(one.limit * 100), 0);
    assert.equal(
      Math.round(allocatedTotal(allocated) * 100),
      Math.min(Math.round(amount * 100), room),
    );
    for (const one of items) assert.ok((allocated[one.id] ?? 0) <= one.limit);
  }
});

test("what is wrong with a spread is said, by which one and by how much", () => {
  assert.deepEqual(allocationProblems(500, invoices, { a: 300, b: 200 }), []);
  /* Something left is not a problem: whether it may be is the application's. */
  assert.deepEqual(allocationProblems(500, invoices, { a: 300 }), []);
  assert.deepEqual(allocationProblems(400, invoices, { a: 300, b: 200 }), [
    { kind: "over-amount", by: 100 },
  ]);
  assert.deepEqual(allocationProblems(500, invoices, { a: 300.1 }), [
    { kind: "over-limit", id: "a", by: 0.1 },
  ]);
  /* A negative part makes room for another one that takes too much. */
  assert.deepEqual(allocationProblems(300, invoices, { a: -50, b: 350 }), [
    { kind: "negative", id: "a" },
  ]);
  /* An invoice paid meanwhile left the list, and its part still counts. */
  assert.deepEqual(allocationProblems(500, invoices, { gone: 100, a: 300 }), [
    { kind: "unlisted", id: "gone" },
  ]);
});

test("both ways of spreading leave nothing wrong", () => {
  for (const amount of [0, 0.01, 299.99, 870.5, 5000]) {
    for (const allocated of [
      spreadInOrder(amount, invoices),
      spreadByWeight(amount, invoices, (one) => one.limit),
    ])
      assert.deepEqual(allocationProblems(amount, invoices, allocated), []);
  }
});
