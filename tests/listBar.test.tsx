import assert from "node:assert/strict";

import { List } from "@sincpro/web-ui/views/list/List";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/** The bar of a list in its two rows: where I am and how many, then what this is. */

type Order = { id: string; number: string };
const ORDERS: Order[] = [{ id: "1", number: "S00142" }];

const barOf = (children: ReactNode) =>
  renderToStaticMarkup(
    <List<Order> items={ORDERS} keyOf={(order) => order.id}>
      <List.Bar>{children}</List.Bar>
      <List.Rows<Order> row={(order) => ({ name: order.number })} />
    </List>,
  );

/** The hairline between the two rows. */
const HAIRLINE = /border-b border-line pb-2/;

test("a list that is only its name has no row over it, nor the line under that row", () => {
  const identity = <List.Identity title="Pedidos" description="cotizaciones y pedidos" />;
  assert.doesNotMatch(barOf(identity), HAIRLINE);
  // The trail of a root list is its name again, and it is not said twice.
  assert.doesNotMatch(
    barOf(
      <>
        <List.Crumbs crumbs={[{ label: "Pedidos" }]} />
        {identity}
      </>,
    ),
    HAIRLINE,
  );
  assert.match(
    barOf(
      <>
        {identity}
        <List.Search>
          <input aria-label="Buscar" />
        </List.Search>
      </>,
    ),
    HAIRLINE,
  );
});
