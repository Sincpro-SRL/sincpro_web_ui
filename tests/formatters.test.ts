import assert from "node:assert/strict";

import { dateTimeFormat, numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { afterEach, test, vi } from "vitest";

/**
 * Context: a formatter is made once for each way of writing and kept. What is kept must never
 * answer for another: other options, another language, another place.
 */

const zone = process.env["TZ"];
afterEach(() => {
  vi.useRealTimers();
  if (zone === undefined) delete process.env["TZ"];
  else process.env["TZ"] = zone;
});

test("a way of writing is made once, and another way is another one", () => {
  const amount = { minimumFractionDigits: 2 };
  assert.equal(numberFormat("es-BO", amount), numberFormat("es-BO", { ...amount }));
  assert.notEqual(numberFormat("es-BO", amount), numberFormat("en-US", amount));
  assert.equal(numberFormat("es-BO", amount).format(1234.5), "1.234,50");
  assert.equal(numberFormat("en-US", amount).format(1234.5), "1,234.50");
});

test("whoever lands in another country reads its hours, also where today's are the same", () => {
  /* In July La Paz and Santiago are both four hours behind Greenwich; in January, not. */
  vi.useFakeTimers({ now: new Date("2026-07-15T12:00:00Z") });
  const hour = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
  const summer = new Date("2026-01-15T12:00:00Z");
  process.env["TZ"] = "America/La_Paz";
  assert.equal(dateTimeFormat("es-BO", hour).format(summer), "08:00");
  process.env["TZ"] = "America/Santiago";
  assert.equal(dateTimeFormat("es-BO", hour).format(summer), "09:00");
});
