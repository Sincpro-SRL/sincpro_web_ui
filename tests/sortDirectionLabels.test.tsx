import assert from "node:assert/strict";

import { type SortField, SPANISH_COPY, UiCopyProvider } from "@sincpro/web-ui";
import { SortPanel } from "@sincpro/web-ui/components/listing/SortPanel";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

/**
 * Context: what a direction means for a field is the application's word — «de menor a mayor» for
 * an amount. The two names it goes by were renamed, and the ones already written in applications
 * keep working.
 */

const panel = (field: Partial<SortField<never>>, direction: "asc" | "desc") =>
  renderToStaticMarkup(
    <UiCopyProvider copy={SPANISH_COPY}>
      <SortPanel
        fields={[{ field: "total", label: "Total", ...field }]}
        sort={[{ key: "total", direction }]}
        onSortChange={() => undefined}
      />
    </UiCopyProvider>,
  );

test("a field says what each direction means", () => {
  const field = { ascendingLabel: "de menor a mayor", descendingLabel: "de mayor a menor" };
  assert.match(panel(field, "asc"), /Total: de menor a mayor/);
  assert.match(panel(field, "desc"), /Total: de mayor a menor/);
});

test("by the names it had before, it says the same", () => {
  const field = { ascLabel: "de menor a mayor", descLabel: "de mayor a menor" };
  assert.match(panel(field, "asc"), /Total: de menor a mayor/);
  assert.match(panel(field, "desc"), /Total: de mayor a menor/);
});
