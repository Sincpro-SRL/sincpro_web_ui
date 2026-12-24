import assert from "node:assert/strict";

import { barcodeOf, checkDigit, isEan } from "@sincpro/web-ui/primitives/value/barcodes";
import { test } from "vitest";

const drawn = (value: string) =>
  barcodeOf(value)!
    .modules.map((bar) => (bar ? "1" : "0"))
    .join("");

test("the check digit of an EAN, and a mistyped one refused", () => {
  assert.equal(checkDigit("400638133393"), 1);
  assert.ok(isEan("4006381333931"));
  assert.ok(isEan("73513537"));
  assert.ok(isEan("036000291452"));
  assert.ok(!isEan("4006381333932"));
  assert.ok(!isEan("SRV-001"));
});

test("an EAN-13 is drawn with its published modules", () => {
  assert.equal(
    drawn("4006381333931"),
    "10100011010100111010111101111010001001011001101010100001010000101000010111010010000101100110101",
  );
  assert.equal(barcodeOf("4006381333931")!.kind, "ean13");
  assert.equal(drawn("73513537").length, 67);
});

test("a UPC is the EAN-13 that starts with zero, said as it was written", () => {
  assert.equal(drawn("036000291452"), drawn("0036000291452"));
  assert.equal(barcodeOf("036000291452")!.text, "036000291452");
});

/** The symbols of a Code 128, read back from its modules. */
function symbols(value: string): string[] {
  const bars = drawn(value);
  const out: string[] = [];
  for (let at = 0; at + 13 < bars.length; at += 11) out.push(bars.slice(at, at + 11));
  return out;
}

test("a code of the company is Code 128, with the published check of «PJJ123C»", () => {
  /* Start B, P J J 1 2 3 C, check 55 for set B, stop. */
  const read = symbols("PJJ123C");
  assert.equal(read.length, 9);
  assert.equal(read[0], "11010010000");
  const check = (104 + 48 + 42 * 2 + 42 * 3 + 17 * 4 + 18 * 5 + 19 * 6 + 35 * 7) % 103;
  assert.equal(check, 55);
  assert.ok(drawn("PJJ123C").endsWith("1100011101011"));
});

test("digits travel in pairs, so a lot of numbers takes half the room", () => {
  assert.equal(symbols("12345678").length, 6);
  assert.equal(symbols("LOTE20260115").length, 1 + 4 + 1 + 4 + 1);
  assert.equal(symbols("A12345").length, 1 + 2 + 1 + 2 + 1);
});

test("what no scanner would give back is not drawn", () => {
  assert.equal(barcodeOf(""), null);
  assert.equal(barcodeOf("PAÑOL-1"), null);
});
