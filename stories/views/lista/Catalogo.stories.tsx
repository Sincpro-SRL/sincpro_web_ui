import {
  Canvas,
  ComparisonDelta,
  ENGLISH_COPY,
  FloorPlan,
  installCopy,
  List,
  type ListPresent,
  mapPathLengthMeters,
  plainListSet,
  RecordCompare,
  RecordMap,
  RecordQueue,
  RecordReview,
  SearchBar,
  type SearchCriteria,
  SPANISH_COPY,
  Tag,
  UiCopyProvider,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { orderName, type SalesOrder, STAGE_TONE } from "../../support/erp-lists";
import { ITEMS } from "./shared";

const STAGE = {
  quotation: "Quotation",
  order: "Order",
  invoiced: "Invoiced",
} as const;

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "BOB" });

const linesOf = (count: number) => `${count} ${count === 1 ? "line" : "lines"}`;

const PLAN =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><rect width="800" height="500" fill="whitesmoke"/><rect x="40" y="40" width="340" height="200" fill="white" stroke="gray"/><rect x="420" y="40" width="340" height="200" fill="white" stroke="gray"/><rect x="40" y="280" width="720" height="180" fill="white" stroke="gray"/><text x="60" y="70" font-size="18" fill="dimgray">Warehouse A</text><text x="440" y="70" font-size="18" fill="dimgray">Warehouse B</text></svg>`,
  );

const POINTS: Record<string, { lat: number; lng: number } | null> = Object.fromEntries(
  ITEMS.map((order, at) => [
    order.id,
    at === ITEMS.length - 1 ? null : { lat: -16.5 - at * 0.008, lng: -68.15 + at * 0.012 },
  ]),
);

const meta: Meta = {
  tags: ["screen"],
  title: "4 · Views/List/Catalog",
  beforeEach: () => {
    installCopy(ENGLISH_COPY);
    return () => installCopy(SPANISH_COPY);
  },
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "One collection of records, looked at as rows, a table, a timeline, a comparison, a review, a queue, a map and a floor plan. Search, selection and grouping stay the list's.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

function needlesOf(criteria: readonly SearchCriteria[]): string[] {
  return criteria.flatMap((one) => {
    if (one.kind !== "filter") return [];
    if (one.selection !== undefined && "value" in one.selection) {
      return [String(one.selection.value).toLowerCase()];
    }
    return [one.label.toLowerCase()];
  });
}

function matches(order: SalesOrder, needles: readonly string[]): boolean {
  if (needles.length === 0) return true;
  const hay = `${order.number} ${order.customer} ${STAGE[order.stage]}`.toLowerCase();
  return needles.every((needle) => hay.includes(needle));
}

function useCollection(choose: boolean) {
  const [criteria, setCriteria] = useState<SearchCriteria[]>([]);
  const [chosen, setChosen] = useState(choose ? ITEMS.slice(0, 3).map((o) => o.id) : []);
  const [seen, setSeen] = useState("none");
  const needles = needlesOf(criteria);
  const items = ITEMS.filter((order) => matches(order, needles));
  return {
    criteria,
    setCriteria,
    items,
    seen,
    setSeen,
    selection: {
      has: (id: string) => chosen.includes(id),
      toggle: (id: string) =>
        setChosen((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id])),
      count: chosen.length,
      clear: () => setChosen([]),
    },
  };
}

function CatalogList({ start, choose = false }: { start: ListPresent; choose?: boolean }) {
  const [present, setPresent] = useState<ListPresent>(start);
  const { criteria, setCriteria, items, seen, setSeen, selection } = useCollection(choose);
  const [points, setPoints] = useState(POINTS);
  const placed = items.filter((order) => (points[order.id] ?? null) !== null);
  const route = placed
    .map((order) => points[order.id])
    .filter(
      (point): point is { lat: number; lng: number } => point !== null && point !== undefined,
    );

  return (
    <UiCopyProvider copy={ENGLISH_COPY}>
      <div className="flex flex-col gap-3 bg-ground p-8">
        <p className="text-meta text-muted">{seen}</p>
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<SalesOrder>
            items={items}
            keyOf={(o) => o.id}
            present={present}
            onPresentChange={setPresent}
            selection={selection}
            onPeek={(o) => setSeen(`preview · ${orderName(o)}`)}
            onOpen={(o) => setSeen(`open · ${orderName(o)}`)}
            filtered={needlesOf(criteria).length > 0}
          >
            <List.Bar>
              <List.Identity title="Orders" />
              <List.Search>
                <SearchBar
                  facets={[
                    { id: "number", label: "in the number" },
                    { id: "customer", label: "in the customer" },
                  ]}
                  criteria={criteria}
                  onCriteriaChange={setCriteria}
                  placeholder="Search an order or a customer…"
                />
              </List.Search>
            </List.Bar>
            <List.Rows<SalesOrder>
              row={(o) => ({
                name: orderName(o),
                tags: <Tag tone={STAGE_TONE[o.stage]}>{STAGE[o.stage]}</Tag>,
                meta: `${linesOf(o.lines)} · ${money(o.total)}`,
              })}
            />
            <List.Table<SalesOrder>
              columns={[
                { id: "name", header: "Order", value: (o) => orderName(o) },
                { id: "stage", header: "Stage", value: (o) => STAGE[o.stage] },
                {
                  id: "total",
                  header: "Total",
                  value: (o) => o.total,
                  decimals: 2,
                  numeric: true,
                },
              ]}
            />
            <List.Timeline<SalesOrder>
              rowOf={(o) => o.salesperson}
              startOf={(o) => new Date(`${o.date}T09:00:00`)}
              endOf={(o) => new Date(`${o.date}T17:00:00`)}
              titleOf={orderName}
              toneOf={(o) => STAGE_TONE[o.stage]}
              rowHeader="Salesperson"
              defaultScale="month"
              defaultDate={new Date("2026-10-15")}
            />
            <List.Compare<SalesOrder, { id: string }>
              titleOf={orderName}
              headerOf={(o) => (
                <span className="inline-flex items-center gap-2">
                  {orderName(o)}
                  <Tag tone={STAGE_TONE[o.stage]}>{STAGE[o.stage]}</Tag>
                </span>
              )}
              fields={[
                { id: "customer", label: "Customer", value: (o) => o.customer },
                {
                  id: "total",
                  label: "Total",
                  value: (o) => money(o.total),
                  numeric: true,
                  difference: (item, base) => (
                    <ComparisonDelta change={money(item.total - base.total)} />
                  ),
                  summary: (items) => `${items.length} offers`,
                  same: (a, b) => a.total === b.total,
                  compare: (a, b) => b.total - a.total,
                  render: (o) => <span className="tabular-nums">{money(o.total)}</span>,
                },
                {
                  id: "stage",
                  label: "Stage",
                  value: (o) => STAGE[o.stage],
                  render: (o) => <Tag tone={STAGE_TONE[o.stage]}>{STAGE[o.stage]}</Tag>,
                },
              ]}
              matrix={{
                rowsOf: (orders) =>
                  [...new Set(orders.flatMap((o) => o.deliveries.map((d) => d.id)))].map(
                    (id) => ({ id }),
                  ),
                rowKey: (row) => row.id,
                rowLabel: (row) => row.id,
                summary: (row, orders) =>
                  orders.filter((o) => o.deliveries.some((d) => d.id === row.id)).length +
                  " matches",
                difference: (row, order, reference) => {
                  const units = (o: SalesOrder) =>
                    o.deliveries.find((d) => d.id === row.id)?.units;
                  const a = units(order),
                    b = units(reference);
                  return a === undefined || b === undefined ? null : <small>{a - b} u</small>;
                },
                cell: (row, order) => {
                  const line = order.deliveries.find((d) => d.id === row.id);
                  return line === undefined ? "—" : String(line.units);
                },
                same: (row, a, b) => {
                  const left = a.deliveries.find((d) => d.id === row.id)?.units;
                  const right = b.deliveries.find((d) => d.id === row.id)?.units;
                  return left === right;
                },
                ranked: (row, order) => order.deliveries.some((d) => d.id === row.id),
                compare: (row, a, b) => {
                  const left = a.deliveries.find((d) => d.id === row.id)?.units ?? 0;
                  const right = b.deliveries.find((d) => d.id === row.id)?.units ?? 0;
                  return right - left;
                },
                render: (row, order) => {
                  const line = order.deliveries.find((d) => d.id === row.id);
                  return line === undefined ? "—" : `${line.units} u`;
                },
              }}
            />
            <List.Review<SalesOrder>
              titleOf={orderName}
              fields={(o) => [
                { label: "Customer", value: o.customer },
                { label: "Total", value: money(o.total) },
              ]}
            />
            <List.Queue<SalesOrder>
              titleOf={orderName}
              categoryOf={(o) => o.stage}
              categories={[
                { id: "quotation", label: STAGE.quotation },
                { id: "order", label: STAGE.order },
                { id: "invoiced", label: STAGE.invoiced },
              ]}
              metaOf={(o) => `${o.salesperson} · ${money(o.total)}`}
              render={(o) => <Tag tone={STAGE_TONE[o.stage]}>{STAGE[o.stage]}</Tag>}
            />
            <List.Map<SalesOrder> wide>
              {(set) => (
                <div className="flex flex-col gap-3 p-3">
                  <RecordMap
                    set={set}
                    at={(o) => points[o.id] ?? null}
                    labelOf={(o) => o.number}
                    toneOf={(o) => STAGE_TONE[o.stage]}
                    stopOf={(o) => {
                      const at = placed.findIndex((one) => one.id === o.id);
                      return at < 0 ? undefined : at + 1;
                    }}
                    routes={
                      route.length < 2
                        ? []
                        : [
                            {
                              id: "run",
                              label: `Delivery run · ${(mapPathLengthMeters(route) / 1000).toFixed(1)} km`,
                              path: route,
                              tone: "info",
                            },
                          ]
                    }
                    onMove={(o, next) => setPoints((now) => ({ ...now, [o.id]: next }))}
                  />
                  <Canvas
                    readOnly
                    label="Delivery graph"
                    nodes={placed.map((order, at) => ({
                      id: order.id,
                      position: { x: at * 180, y: 40 },
                      data: { label: order.number },
                    }))}
                    edges={placed.slice(1).map((order, at) => ({
                      id: `${placed[at]!.id}-${order.id}`,
                      source: placed[at]!.id,
                      target: order.id,
                    }))}
                  />
                </div>
              )}
            </List.Map>
            <List.Plan<SalesOrder>
              image={PLAN}
              label="Warehouse floor"
              boxOf={(o) =>
                o.stage === "invoiced"
                  ? { x: 12, y: 18, w: 16, h: 14 }
                  : o.stage === "order"
                    ? { x: 62, y: 20, w: 16, h: 14 }
                    : null
              }
              labelOf={(o) => o.number}
            />
          </List>
        </div>
      </div>
    </UiCopyProvider>
  );
}

export const Collection: Story = {
  render: () => <CatalogList start="rows" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByPlaceholderText("Search an order or a customer…")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Planning" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Queue" }));
    await expect(canvas.getByRole("heading", { name: "Quotation" })).toBeVisible();
  },
};

export const Compare: Story = {
  render: () => <CatalogList start="compare" choose />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("checkbox", { name: "Only differences" })).toBeVisible();
    await expect(canvas.getByText("3 offers")).toBeVisible();
    await expect(canvas.getAllByText(/matches$/)[0]).toBeVisible();
    await userEvent.click(canvas.getAllByRole("button", { name: "Pin" })[0]!);
    await expect(canvas.getByRole("button", { name: "Unpin reference" })).toBeVisible();
    await userEvent.click(canvas.getByRole("checkbox", { name: "Only differences" }));
    await userEvent.click(canvas.getAllByRole("button", { name: "Look" })[0]!);
    await expect(canvas.getByText(/preview ·/)).toBeVisible();
  },
};

export const Timeline: Story = {
  render: () => <CatalogList start="timeline" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The planning is fetched when it is drawn. */
    await expect(await canvas.findByText("Andrés Gutiérrez")).toBeVisible();
  },
};

export const Queue: Story = {
  render: () => <CatalogList start="queue" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Order" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: new RegExp(ITEMS[0]!.number) }));
    await expect(canvas.getByText(/preview ·|open ·/)).toBeVisible();
  },
};

export const Map: Story = {
  render: () => <CatalogList start="map" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText(/Not placed|Delivery graph/)).toBeVisible();
  },
};

export const Review: Story = {
  render: () => <CatalogList start="review" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const progress = canvas.getByRole("progressbar");
    await expect(progress.firstElementChild?.getBoundingClientRect().width).toBeGreaterThan(
      0,
    );
    await userEvent.click(canvas.getByRole("button", { name: "Skip" }));
    await userEvent.click(canvas.getByRole("button", { name: "Undo skip" }));
    await expect(canvas.queryByRole("button", { name: "Undo skip" })).toBeNull();
  },
};

export const Plan: Story = {
  render: () => <CatalogList start="plan" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const order = ITEMS.find((o) => o.stage === "order")!;
    await userEvent.click(canvas.getByRole("button", { name: order.number }));
    await expect(canvas.getByRole("group", { name: order.number })).toHaveTextContent(
      order.number,
    );
  },
};

export const CompareAlone: Story = {
  render: function Render() {
    const chosen = ITEMS.slice(0, 4);
    const [ids, setIds] = useState(chosen.map((o) => o.id));
    const set = plainListSet(ITEMS, (o) => o.id, {
      selection: {
        has: (id) => ids.includes(id),
        toggle: (id) =>
          setIds((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id])),
      },
    });
    return (
      <UiCopyProvider copy={ENGLISH_COPY}>
        <div className="bg-ground p-8">
          <RecordCompare
            set={set}
            titleOf={orderName}
            fields={[
              { id: "customer", label: "Customer", value: (o) => o.customer },
              {
                id: "total",
                label: "Total",
                value: (o) => money(o.total),
                compare: (a, b) => b.total - a.total,
                render: (o) => money(o.total),
              },
            ]}
          />
        </div>
      </UiCopyProvider>
    );
  },
};

export const QueueAlone: Story = {
  render: function Render() {
    const set = useMemo(() => plainListSet(ITEMS, (o) => o.id), []);
    return (
      <UiCopyProvider copy={ENGLISH_COPY}>
        <div className="bg-ground p-8">
          <RecordQueue
            set={set}
            titleOf={orderName}
            categoryOf={(o) => o.stage}
            categories={[
              { id: "quotation", label: STAGE.quotation },
              { id: "order", label: STAGE.order },
              { id: "invoiced", label: STAGE.invoiced },
            ]}
            metaOf={(o) => o.salesperson}
          />
        </div>
      </UiCopyProvider>
    );
  },
};

export const MapAlone: Story = {
  render: function Render() {
    const [points, setPoints] = useState(POINTS);
    return (
      <UiCopyProvider copy={ENGLISH_COPY}>
        <div className="bg-ground p-8">
          <RecordMap
            set={plainListSet(ITEMS.slice(0, 5), (o) => o.id)}
            at={(o) => points[o.id] ?? null}
            labelOf={(o) => o.number}
            onMove={(o, next) => setPoints((now) => ({ ...now, [o.id]: next }))}
          />
        </div>
      </UiCopyProvider>
    );
  },
  play: async ({ canvasElement }) => {
    // Leaflet's stylesheet arrives with Leaflet: the layers are over each other, and a pin is its
    // mark with nothing behind it.
    const pin = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(".record-map-pin");
      if (found === null) throw new Error("no pin yet");
      return found;
    });
    await expect(getComputedStyle(pin).position).toBe("absolute");
    await expect(getComputedStyle(pin).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    await expect(getComputedStyle(pin).borderTopWidth).toBe("0px");
  },
};

export const PlanAlone: Story = {
  render: () => (
    <UiCopyProvider copy={ENGLISH_COPY}>
      <div className="bg-ground p-8">
        <FloorPlan
          set={plainListSet(ITEMS.slice(0, 4), (o) => o.id)}
          image={PLAN}
          label="Warehouse floor"
          boxOf={(o) => (o.stage === "quotation" ? null : { x: 30, y: 30, w: 16, h: 14 })}
          labelOf={(o) => o.number}
        />
      </div>
    </UiCopyProvider>
  ),
};

export const ReviewAlone: Story = {
  render: () => (
    <UiCopyProvider copy={ENGLISH_COPY}>
      <div className="bg-ground p-8">
        <RecordReview
          set={plainListSet(ITEMS.slice(0, 4), (o) => o.id)}
          titleOf={orderName}
          fields={(o) => [{ label: "Customer", value: o.customer }]}
        />
      </div>
    </UiCopyProvider>
  ),
};

export const GroupedQueue: Story = {
  render: function Render() {
    const [open, setOpen] = useState(false);
    const [size, setSize] = useState(1);
    const [groups, setGroups] = useState(1);
    const [from, setFrom] = useState(0);
    const items = open ? ITEMS.slice(from, from + size) : [];
    const pile = {
      path: ["north"],
      key: "north",
      depth: 0,
      field: "region",
      from,
      label: "North",
      count: 2,
      items,
      piles: [],
    };
    return (
      <UiCopyProvider copy={ENGLISH_COPY}>
        <RecordQueue
          set={{
            ...plainListSet(items, (o) => o.id),
            piles:
              groups === 1
                ? [pile]
                : [
                    pile,
                    {
                      ...pile,
                      path: ["south"],
                      key: "south",
                      label: "South",
                      items: [],
                      count: 0,
                    },
                  ],
            isOpen: (p) => (p.key === "north" ? open : true),
            toggle: (p) => {
              if (p.key === "north") setOpen(!open);
            },
            page: (p, step) => {
              if (p.key === "north") setFrom(from + step);
            },
            more: (p) => {
              if (p.key === "north") setSize(2);
            },
            pilesPaging: {
              pilesCount: 2,
              onMorePiles: (parent) => {
                if (parent === null) setGroups(2);
              },
            },
          }}
          titleOf={(o) => o.number}
        />
      </UiCopyProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const north = c.getByRole("button", { name: /North/ });
    await expect(north).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(north);
    await expect(north).toHaveFocus();
    await expect(c.getByText(ITEMS[0]!.number)).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Next page" }));
    await expect(c.queryByText(ITEMS[0]!.number)).toBeNull();
    await expect(c.getByText(ITEMS[1]!.number)).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Previous page" }));
    await userEvent.click(c.getByRole("button", { name: "Show 1 more" }));
    await expect(c.getByText(ITEMS[1]!.number)).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Show one more group" }));
    await expect(c.getByText("South")).toBeVisible();
    await userEvent.click(north);
    await expect(c.queryByText(ITEMS[0]!.number)).toBeNull();
  },
};

export const ReviewActions: Story = {
  render: function Render() {
    const [sent, setSent] = useState(0);
    const [reversed, setReversed] = useState(false);
    const rows = ITEMS.slice(0, 3);
    return (
      <UiCopyProvider copy={ENGLISH_COPY}>
        <RecordReview
          set={plainListSet(reversed ? rows.reverse() : rows, (o) => o.id)}
          titleOf={(o) => o.number}
          fields={() => [{ label: "Sent", value: String(sent) }]}
          actions={() => [
            {
              id: "send",
              label: "Send",
              shortcut: "S",
              busy: sent > 0,
              onSelect: () => setSent((n) => n + 1),
            },
            {
              id: "cancel",
              label: "Cancel",
              shortcut: "C",
              disabled: true,
              onSelect: () => setSent(9),
            },
            { id: "sort", label: "Reverse", onSelect: () => setReversed(true) },
          ]}
        />
      </UiCopyProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole("button", { name: /Cancel/ })).toBeDisabled();
    await userEvent.keyboard("css");
    const send = c.getByRole("button", { name: /Send/ });
    await expect(send).toHaveAttribute("aria-busy", "true");
    await userEvent.click(send);
    await expect(c.getByText("1", { selector: "dd" })).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Reverse" }));
    await expect(c.getByRole("heading", { name: ITEMS[0]!.number })).toBeVisible();
  },
};
