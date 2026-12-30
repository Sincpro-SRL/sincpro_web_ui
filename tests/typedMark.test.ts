import assert from "node:assert/strict";

import { asRead } from "@sincpro/web-ui/foundations/typedMark";
import { test } from "vitest";

/* A payment of «5.02» was charged as 502: the dot of the keypad was taken for the one of the
   thousands. */

test("a dot typed by hand is of the decimals until it groups", () => {
  const typed: readonly (readonly [string, string])[] = [
    ["5.", "5,"],
    ["5.0", "5,0"],
    ["5.02", "5,02"],
    ["45.50", "45,50"],
    ["0.75", "0,75"],
    ["0.500", "0,500"],
    ["1.200", "1.200"],
    ["1,200", "1.200"],
    ["1.2000", "1,2000"],
    ["1.200.5", "1.200,5"],
    ["1.200,300", "1.200.300"],
    ["12.500", "12.500"],
    ["1234.500", "1234,500"],
    ["-5.02", "-5,02"],
    ["Bs 5.02", "Bs 5,02"],
    ["5.02 %", "5,02 %"],
    ["502", "502"],
    [",5", ",5"],
    ["", ""],
  ];
  for (const [text, read] of typed) assert.equal(asRead(text, "es-BO"), read, text);
});

test("in English it is the comma", () => {
  assert.equal(asRead("5,02", "en"), "5.02");
  assert.equal(asRead("1,200", "en"), "1,200");
  assert.equal(asRead("5.02", "en"), "5.02");
});
