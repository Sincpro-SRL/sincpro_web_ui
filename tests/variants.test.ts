import assert from "node:assert/strict";

import { focusRing, mergeClasses, recipe } from "@sincpro/web-ui/foundations/variants";
import { test } from "vitest";

/**
 * Context: each pair here is a size and a color (or a radius and a border) that an
 * unconfigured merger reads as the same property and drops one of. If one of these starts
 * failing, a component somewhere lost its text size or its color without any error.
 */

test("a text size and a text color both survive", () => {
  assert.equal(mergeClasses("text-meta text-ink"), "text-meta text-ink");
  assert.equal(mergeClasses("text-micro text-muted"), "text-micro text-muted");
});

test("two sizes still merge: the last one wins", () => {
  assert.equal(mergeClasses("text-meta", "text-body"), "text-body");
});

test("two colors still merge: the last one wins", () => {
  assert.equal(mergeClasses("text-ink", "text-danger"), "text-danger");
});

test("a radius token and a border color both survive", () => {
  assert.equal(mergeClasses("rounded-control border-line"), "rounded-control border-line");
  assert.equal(mergeClasses("rounded-control", "rounded-box"), "rounded-box");
});

test("a shadow token and a shadow color both survive", () => {
  assert.equal(mergeClasses("shadow-float shadow-ink/10"), "shadow-float shadow-ink/10");
});

test("a recipe merges its variant over its base with the same scales", () => {
  const label = recipe({
    base: "text-meta text-ink",
    variants: { tone: { danger: "text-danger" } },
  });
  assert.equal(label({ tone: "danger" }), "text-meta text-danger");
});

const pill = recipe({
  base: "outline-0 text-meta",
  variants: {
    surface: { canvas: "bg-surface", chrome: "bg-chrome" },
    isSelected: { false: "text-muted", true: "text-ink" },
  },
  compoundVariants: [
    { surface: ["canvas", "chrome"], isSelected: true, class: "font-medium" },
    { surface: "chrome", isSelected: false, class: "text-chrome-muted" },
  ],
});

test("a state nobody said reads as false", () => {
  assert.equal(pill({ surface: "canvas" }), "outline-0 text-meta bg-surface text-muted");
  assert.equal(pill(), "outline-0 text-meta text-muted");
});

test("a combination asks for every variant it names, and one of the options it lists", () => {
  assert.match(pill({ surface: "canvas", isSelected: true }), /font-medium/);
  assert.match(pill({ surface: "chrome", isSelected: true }), /font-medium/);
  assert.doesNotMatch(pill({ isSelected: true }), /font-medium/);
  assert.match(pill({ surface: "chrome" }), /text-chrome-muted/);
});

test("a recipe that extends another keeps what the other says of a state", () => {
  const focusable = recipe({ extend: focusRing, base: "outline-0 rounded-control" });
  assert.match(focusable({ isFocusVisible: true }), /\boutline-2\b/);
  assert.doesNotMatch(focusable({ isFocusVisible: true }), /\boutline-0\b/);
});

test("the caller's classes win over the recipe's", () => {
  assert.equal(
    pill({ surface: "canvas", className: "bg-ground text-body" }),
    "outline-0 text-muted bg-ground text-body",
  );
});
