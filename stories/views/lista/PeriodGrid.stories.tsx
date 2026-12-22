import { Button, PeriodGrid, type PeriodGroup } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

export default { title: "4 · Views/List/Period grid", tags: ["screen"] } satisfies Meta;
type Charge = { name: string; when: string; month?: string; amount: number; annual: number };
const periods = Array.from({ length: 12 }, (_, i) => ({
  id: String(i + 1),
  label: new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(2026, i, 1)),
}));
const value = (amount: number) => ({
  value: amount.toLocaleString("en"),
  detail: (amount / 12).toFixed(2),
});
const groups: PeriodGroup<Charge>[] = [
  {
    id: "team",
    label: "Studio",
    tone: "info",
    items: [
      { name: "Cloud hosting", when: "First of every month", amount: 3600, annual: 43200 },
      { name: "Design seats", when: "Third of every month", amount: 1200, annual: 14400 },
      { name: "Domain renewal", when: "March 30", month: "3", amount: 600, annual: 600 },
    ],
    subtotal: {
      label: "Studio total",
      valueOf: (p) => value(p.id === "3" ? 5400 : 4800),
      total: value(58200),
    },
  },
  {
    id: "home",
    label: "Household",
    tone: "good",
    items: [
      { name: "Internet", when: "Fifth of every month", amount: 240, annual: 2880 },
      { name: "Insurance", when: "December 9", month: "12", amount: 1300, annual: 1300 },
    ],
    subtotal: {
      label: "Household total",
      valueOf: (p) => value(p.id === "12" ? 1540 : 240),
      total: value(4180),
    },
  },
  {
    id: "own",
    label: "Personal",
    tone: "warn",
    items: [{ name: "Music", when: "Every month", amount: 120, annual: 1440 }],
    subtotal: { label: "Personal total", valueOf: () => value(120), total: value(1440) },
  },
];

export const RecurringAndOneTime: StoryObj = {
  render: function Example() {
    const [opened, setOpened] = useState("");
    return (
      <>
        <PeriodGrid
          label="Commitments"
          rowHeader="Service"
          totalHeader="Year"
          periods={periods}
          groups={groups}
          keyOf={(row) => row.name}
          titleOf={(row) => row.name}
          detailOf={(row) => row.when}
          valueOf={(row, p) => (row.month && row.month !== p.id ? null : value(row.amount))}
          totalOf={(row) => value(row.annual)}
          footer={{
            label: "Total due",
            valueOf: (p) => value(p.id === "3" ? 5760 : p.id === "12" ? 6460 : 5160),
            total: value(63820),
          }}
          preview={({ item, period, figure }) => (
            <div className="flex flex-col gap-2 p-3">
              <strong>{item.name}</strong>
              <span className="text-meta text-muted">{item.when}</span>
              <div className="flex justify-between gap-4 border-t border-line pt-2 text-meta">
                {period.label}
                <strong className="tabular-nums">{figure.value}</strong>
              </div>
              <Button onClick={() => setOpened(item.name)}>View subscription</Button>
            </div>
          )}
          onPress={({ item, period }) => setOpened(item.name + " · " + period.label)}
        />
        <output className="sr-only">{opened}</output>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const studio = canvas.getByRole("button", { name: "Studio", expanded: true });
    await userEvent.click(studio);
    await expect(canvas.queryByText("Cloud hosting")).toBeNull();
    await expect(canvas.getByText("Studio total")).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText("Cloud hosting")).toBeVisible();
    const target = canvas.getByRole("button", { name: /Domain renewal.*Mar/ });
    await expect(canvas.queryByRole("button", { name: /Domain renewal.*Feb/ })).toBeNull();
    await expect(canvas.getByText("63,820")).toBeVisible();
    await userEvent.hover(target);
    const dialog = await within(document.body).findByRole("dialog", {
      name: /Domain renewal.*Mar/,
    });
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.click(within(dialog).getByRole("button", { name: "View subscription" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Domain renewal");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(target);
    await expect(canvas.getByRole("status")).toHaveTextContent("Domain renewal · Mar");
    await userEvent.keyboard("{ArrowDown}");
    await expect(canvas.getByRole("button", { name: /Internet.*Mar/ })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("button", { name: /Internet.*Apr/ })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await userEvent.unhover(target);
  },
};
