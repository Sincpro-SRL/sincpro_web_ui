import assert from "node:assert/strict";

import { readDate, readNumber } from "@sincpro/web-ui/foundations/pastedValue";
import { test } from "vitest";

/* What a spreadsheet copies is what it shows. Read wrong, a price is a thousand times off and
   nothing on the screen says so. */

const spanish: readonly (readonly [string, number | null])[] = [
  ["12", 12],
  ["1.450", 1450],
  ["1.450,00", 1450],
  ["1.234.567,89", 1234567.89],
  ["2,5", 2.5],
  ["1,450", 1.45],
  ["2.5", 2.5],
  ["1450.75", 1450.75],
  ["1,450.50", 1450.5],
  ["1 450,50", 1450.5],
  ["1\u00a0450,50", 1450.5],
  ["Bs. 1.450,50", 1450.5],
  ["Bs 12", 12],
  ["US$ 99,90", 99.9],
  ["$1.200", 1200],
  ["1.200 €", 1200],
  ["1.200 USD", 1200],
  ["-320,5", -320.5],
  ["−320,5", -320.5],
  ["320,5-", -320.5],
  ["(320,5)", -320.5],
  ["Bs. -10", -10],
  ["13%", 13],
  [",5", 0.5],
  ["0.125", 0.125],
  ["0.500", 0.5],
  ["-0.250", -0.25],
  ["0,125", 0.125],
  ["$us 1.450,00", 1450],
  ["$us. 1.450", 1450],
  ["$us1.450", 1450],
  ["1 450 300", 1450300],
  ["10 20", null],
  ["7 123 4567", null],
  ["12.34,5", null],
  ["", null],
  ["SRV-001", null],
  ["A12", null],
  ["1.2.3", null],
  ["1,2,3", null],
  ["24/12/2026", null],
  ["sin precio", null],
];

test("a figure is read as the language writes it", () => {
  for (const [text, value] of spanish) assert.equal(readNumber(text, "es-BO"), value, text);
});

test("one mark alone means what it means in the language", () => {
  assert.equal(readNumber("1,450", "en-US"), 1450);
  assert.equal(readNumber("1.450", "en-US"), 1.45);
  assert.equal(readNumber("1.450,50", "en-US"), 1450.5);
  assert.equal(readNumber("1'450.50", "de-CH"), 1450.5);
  assert.equal(readNumber("0,125", "en-US"), 0.125);
});

test("the dash of a price is no minus: it is of its currency, or says it has no cents", () => {
  const prices: readonly (readonly [string, number | null])[] = [
    ["Bs.- 20", 20],
    ["Bs.-1.250,50", 1250.5],
    ["20.-", 20],
    ["1.250.-", 1250],
    // Without cents, its mark is between thousands whatever the language.
    ["1,450.-", 1450],
    ["1.250.000,-", 1250000],
    ["1,234.567.-", null],
    ["20.- Bs", 20],
    ["20,- €", 20],
    ["1.250,-- €", 1250],
    ["Fr. 20.–", 20],
    ["-20.-", -20],
    ["(20.-)", -20],
    // A minus stays one: beside its figure, or after its decimals.
    ["Bs. -20", -20],
    ["20,00-", -20],
    // Two figures are none.
    ["1.-250", null],
    ["24.-12", null],
  ];
  for (const [text, value] of prices) assert.equal(readNumber(text, "es-BO"), value, text);
});

const today = new Date("2026-12-24T12:00:00Z");

test("a day is read in the order of the language, and as ISO in any", () => {
  const days: readonly (readonly [string, string, string | null])[] = [
    ["24/12/2026", "es-BO", "2026-12-24"],
    ["4/2/26", "es-BO", "2026-02-04"],
    ["12/24/2026", "en-US", "2026-12-24"],
    ["2026-12-24", "es-BO", "2026-12-24"],
    ["2026-12-24 08:30", "en-US", "2026-12-24"],
    ["24-dic-26", "es-BO", "2026-12-24"],
    ["24 de diciembre de 2026", "es-BO", "2026-12-24"],
    ["3 sept. 2026", "es-BO", "2026-09-03"],
    ["Dec 24, 2026", "en-US", "2026-12-24"],
    ["24.12.99", "es-BO", "1999-12-24"],
    ["31/02/2026", "es-BO", null],
    ["24/12", "es-BO", null],
    ["1.450,00", "es-BO", null],
    ["SRV-001-A", "es-BO", null],
    ["", "es-BO", null],
  ];
  for (const [text, locale, value] of days) {
    assert.equal(readDate(text, locale, today), value, `${text} (${locale})`);
  }
});
