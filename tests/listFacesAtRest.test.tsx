import assert from "node:assert/strict";

import { ListView } from "@sincpro/web-ui/views/list/ListView";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: a list declares every face it offers and shows one. What the others need — a pivot
 * folded, a report summed — was worked out on every render of the rows; with thousands of records
 * in hand, that is what a person waited for without having asked for it.
 */

type Sale = { id: string; city: string; amount: number };
const sales: readonly Sale[] = [
  { id: "1", city: "La Paz", amount: 10 },
  { id: "2", city: "Cochabamba", amount: 20 },
];

function drawn(present: "rows" | "pivot" | "report") {
  const asked = { pivot: 0, report: 0 };
  const html = renderToStaticMarkup(
    <ListView<Sale>
      items={sales}
      keyOf={(sale) => sale.id}
      row={(sale) => ({ name: sale.city })}
      columns={[
        {
          id: "amount",
          header: "Amount",
          numeric: true,
          value: (sale) => {
            asked.report += 1;
            return sale.amount;
          },
          aggregate: "sum",
        },
      ]}
      group={{ levels: [{ field: "city" }], of: (sale) => sale.city }}
      report={{ columns: [{ id: "amount", header: "Amount" }] }}
      pivot={{
        spec: {
          rows: [{ field: "city" }],
          columns: [],
          measures: [],
          of: (sale) => {
            asked.pivot += 1;
            return sale.city;
          },
        },
      }}
      present={present}
      presents={["rows", "pivot", "report"]}
    />,
  );
  return { asked, html };
}

test("a face works out what it needs when it is the one shown", () => {
  assert.ok(drawn("pivot").asked.pivot > 0);
  const report = drawn("report");
  assert.ok(report.asked.report > 0);
  assert.match(report.html, />30\.00</); // the total's cell, not a class that happens to say 30
});

test("the rows fold no pivot", () => {
  const { asked, html } = drawn("rows");
  assert.match(html, /La Paz/);
  assert.equal(asked.pivot, 0);
});

test("the pivot sums no report", () => {
  assert.equal(drawn("pivot").asked.report, 0);
});
