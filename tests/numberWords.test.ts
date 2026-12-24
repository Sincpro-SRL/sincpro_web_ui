import assert from "node:assert/strict";

import { amountInWords } from "@sincpro/web-ui/foundations/numberWords";
import { test } from "vitest";

const es = (amount: number) => amountInWords(amount, { locale: "es-BO" });
const en = (amount: number) => amountInWords(amount, { locale: "en-US" });

test("Spanish, with its irregular numbers", () => {
  const cases: [number, string][] = [
    [0, "cero 00/100"],
    [1, "un 00/100"],
    [16, "dieciséis 00/100"],
    [21, "veintiún 00/100"],
    [31.4, "treinta y un 40/100"],
    [100, "cien 00/100"],
    [101, "ciento un 00/100"],
    [555, "quinientos cincuenta y cinco 00/100"],
    [1000, "mil 00/100"],
    [21000, "veintiún mil 00/100"],
    [5120.5, "cinco mil ciento veinte 50/100"],
    [100000, "cien mil 00/100"],
    [1000000, "un millón 00/100"],
    [2001001, "dos millones mil un 00/100"],
    [31000000, "treinta y un millones 00/100"],
    [1000000000, "mil millones 00/100"],
    [1000000000000, "un billón 00/100"],
  ];
  for (const [amount, words] of cases) assert.equal(es(amount), words);
});

test("English", () => {
  assert.equal(en(5120.5), "five thousand one hundred twenty and 50/100");
  assert.equal(en(21), "twenty-one and 00/100");
  assert.equal(en(1000000019), "one billion nineteen and 00/100");
});

test("cents are rounded once and never read 100/100", () => {
  assert.equal(es(1.999), "dos 00/100");
  assert.equal(es(0.1 + 0.2), "cero 30/100");
  assert.equal(es(-3.5), "menos tres 50/100");
  assert.equal(es(-0.001), "cero 00/100");
});

test("the currency is said at the end", () => {
  assert.equal(amountInWords(1, { locale: "es", unit: "boliviano" }), "un 00/100 boliviano");
});

test("what a number cannot hold is refused, never written wrong", () => {
  assert.throws(() => es(Number.NaN), RangeError);
  assert.throws(() => es(1e15), RangeError);
});
