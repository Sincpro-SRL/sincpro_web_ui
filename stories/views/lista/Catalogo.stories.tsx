import {
  CallNext,
  type FloorBox,
  FloorPlan,
  List,
  type ListPresent,
  NowServing,
  plainListSet,
  RecordCompare,
  RecordMap,
  RecordReview,
  type Tone,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { money } from "../../support/erp";
import { orderName, type SalesOrder, STAGE_LABEL, STAGE_TONE } from "../../support/erp-lists";
import { COLUMNAS, filaDe, ITEMS, ORDENABLES } from "./shared";

const PLAN =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><rect width="800" height="500" fill="whitesmoke"/><rect x="40" y="40" width="340" height="200" fill="white" stroke="gray"/><rect x="420" y="40" width="340" height="200" fill="white" stroke="gray"/><rect x="40" y="280" width="720" height="180" fill="white" stroke="gray"/><text x="60" y="70" font-size="18" fill="dimgray">Depósito A</text><text x="440" y="70" font-size="18" fill="dimgray">Depósito B</text></svg>`,
  );

const meta: Meta = {
  tags: ["screen"],
  title: "4 · Vistas/Lista/Catálogo",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Comparar, revisar, el plano, el mapa y la cola: presentaciones de la misma lista, o piezas sueltas con el mismo conjunto.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

function useChosen(initial: string[]) {
  const [elegidos, setElegidos] = useState(initial);
  return {
    elegidos,
    selection: {
      has: (id: string) => elegidos.includes(id),
      toggle: (id: string) =>
        setElegidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id])),
      count: elegidos.length,
      clear: () => setElegidos([]),
    },
  };
}

export const Comparar: Story = {
  render: function Render() {
    const [present, setPresent] = useState<ListPresent>("compare");
    const { selection } = useChosen(ITEMS.slice(0, 3).map((o) => o.id));
    const [visto, setVisto] = useState("ninguno");
    return (
      <div className="flex flex-col gap-3 bg-ground p-8">
        <p className="text-meta text-muted">{visto}</p>
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<SalesOrder>
            items={ITEMS}
            keyOf={(o) => o.id}
            present={present}
            onPresentChange={setPresent}
            sortable={ORDENABLES}
            selection={selection}
            onPeek={(o) => setVisto(`vista previa · ${orderName(o)}`)}
            onOpen={(o) => setVisto(`abrir · ${orderName(o)}`)}
          >
            <List.Identity title="Pedidos" />
            <List.Rows row={filaDe} />
            <List.Table columns={COLUMNAS} />
            <List.Compare<SalesOrder, { id: string }>
              titleOf={orderName}
              fields={[
                { id: "customer", label: "Cliente", value: (o) => o.customer },
                {
                  id: "total",
                  label: "Total",
                  value: (o) => money(o.total),
                  best: "min",
                  amountOf: (o) => o.total,
                },
                { id: "stage", label: "Estado", value: (o) => STAGE_LABEL[o.stage] },
              ]}
              matrix={{
                rowsOf: (orders) =>
                  [...new Set(orders.flatMap((o) => o.deliveries.map((d) => d.id)))].map(
                    (id) => ({ id }),
                  ),
                rowKey: (row) => row.id,
                rowLabel: (row) => row.id,
                cell: (row, order) => {
                  const line = order.deliveries.find((d) => d.id === row.id);
                  return line === undefined ? "—" : String(line.units);
                },
              }}
            />
          </List>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("checkbox", { name: /Solo diferencias|Only differences/ }),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole("checkbox", { name: /Solo diferencias|Only differences/ }),
    );
    await userEvent.click(canvas.getAllByRole("button", { name: /Mirar|Look/ })[0]!);
    await expect(canvas.getByText(/vista previa ·/)).toBeVisible();
  },
};

export const CompararSuelto: Story = {
  render: function Render() {
    const chosen = ITEMS.slice(0, 3);
    const [ids, setIds] = useState(chosen.map((o) => o.id));
    const [visto, setVisto] = useState("ninguno");
    const set = plainListSet(ITEMS, (o) => o.id, {
      selection: {
        has: (id) => ids.includes(id),
        toggle: (id) =>
          setIds((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id])),
      },
      press: (o) => setVisto(`abrir · ${orderName(o)}`),
    });
    return (
      <div className="bg-ground p-8">
        <p className="mb-3 text-meta text-muted">{visto}</p>
        <RecordCompare
          set={set}
          titleOf={orderName}
          fields={[
            { id: "customer", label: "Cliente", value: (o) => o.customer },
            {
              id: "total",
              label: "Total",
              value: (o) => money(o.total),
              best: "min",
              amountOf: (o) => o.total,
            },
          ]}
        />
      </div>
    );
  },
};

export const Revisar: Story = {
  render: function Render() {
    const [present, setPresent] = useState<ListPresent>("review");
    const [hechos, setHechos] = useState<string[]>([]);
    const pendientes = ITEMS.filter((o) => !hechos.includes(o.id));
    return (
      <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
        <List<SalesOrder>
          items={pendientes}
          keyOf={(o) => o.id}
          present={present}
          onPresentChange={setPresent}
          onOpen={() => {}}
        >
          <List.Identity title="Borradores" />
          <List.Rows row={filaDe} />
          <List.Review<SalesOrder>
            titleOf={orderName}
            fields={(o) => [
              { label: "Cliente", value: o.customer },
              { label: "Total", value: money(o.total) },
            ]}
            aside={(o) => <p className="p-4 text-meta text-muted">Escaneo de {o.number}</p>}
            actions={(o) => [
              {
                id: "post",
                label: "Publicar",
                shortcut: "A",
                primary: true,
                onSelect: () => setHechos((h) => [...h, o.id]),
              },
            ]}
          />
        </List>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Saltar|Skip/ }));
    await expect(canvas.getByRole("button", { name: /Publicar|Post/ })).toBeVisible();
  },
};

export const RevisarSuelto: Story = {
  render: function Render() {
    return (
      <div className="bg-ground p-8">
        <RecordReview
          set={plainListSet(ITEMS.slice(0, 4), (o) => o.id)}
          titleOf={orderName}
          fields={(o) => [{ label: "Cliente", value: o.customer }]}
        />
      </div>
    );
  },
};

export const Plano: Story = {
  render: function Render() {
    const [present, setPresent] = useState<ListPresent>("plan");
    const [boxes, setBoxes] = useState<Record<string, FloorBox>>({
      [ITEMS[0]!.id]: { x: 8, y: 12, w: 14, h: 12 },
      [ITEMS[1]!.id]: { x: 55, y: 14, w: 14, h: 12 },
    });
    const [visto, setVisto] = useState("ninguno");
    return (
      <div className="flex flex-col gap-3 bg-ground p-8">
        <p className="text-meta text-muted">{visto}</p>
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<SalesOrder>
            items={ITEMS.slice(0, 6)}
            keyOf={(o) => o.id}
            present={present}
            onPresentChange={setPresent}
            onPeek={(o) => setVisto(`vista previa · ${orderName(o)}`)}
            onOpen={(o) => setVisto(`abrir · ${orderName(o)}`)}
          >
            <List.Identity title="Pedidos en el depósito" />
            <List.Rows row={filaDe} />
            <List.Plan<SalesOrder>
              image={PLAN}
              label="Depósito central"
              boxOf={(o) => boxes[o.id] ?? null}
              labelOf={(o) => o.number}
              toneOf={(o) => STAGE_TONE[o.stage] as Tone}
              statusOf={(o) => STAGE_LABEL[o.stage]}
              onPlace={(o, box) => setBoxes((b) => ({ ...b, [o.id]: box }))}
            />
          </List>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/Sin ubicar|Not placed/)).toBeVisible();
    const waiting = ITEMS[2]!;
    await userEvent.click(canvas.getByRole("button", { name: waiting.number }));
    await expect(canvas.getByText(/vista previa ·/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: /Ubicar en el dibujo|Place on the drawing/ }),
    );
  },
};

export const PlanoSuelto: Story = {
  render: function Render() {
    const [boxes, setBoxes] = useState<Record<string, FloorBox>>({
      [ITEMS[0]!.id]: { x: 8, y: 12, w: 14, h: 12 },
    });
    return (
      <div className="bg-ground p-8">
        <FloorPlan
          set={plainListSet(ITEMS.slice(0, 4), (o) => o.id)}
          image={PLAN}
          label="Depósito central"
          boxOf={(o) => boxes[o.id] ?? null}
          labelOf={(o) => o.number}
          onPlace={(o, box) => setBoxes((b) => ({ ...b, [o.id]: box }))}
        />
      </div>
    );
  },
};

const POINTS: Record<string, { lat: number; lng: number } | null> = {
  [ITEMS[0]!.id]: { lat: -16.5, lng: -68.15 },
  [ITEMS[1]!.id]: { lat: -16.5, lng: -68.15 },
  [ITEMS[2]!.id]: { lat: -16.51, lng: -68.13 },
  [ITEMS[3]!.id]: null,
};

export const Mapa: Story = {
  render: function Render() {
    const [present, setPresent] = useState<ListPresent>("map");
    const [points, setPoints] = useState(POINTS);
    const [visto, setVisto] = useState("ninguno");
    return (
      <div className="flex flex-col gap-3 bg-ground p-8">
        <p className="text-meta text-muted">{visto}</p>
        <div className="@container overflow-clip rounded-box border border-line-strong bg-surface">
          <List<SalesOrder>
            items={ITEMS.slice(0, 4)}
            keyOf={(o) => o.id}
            present={present}
            onPresentChange={setPresent}
            onPeek={(o) => setVisto(`vista previa · ${orderName(o)}`)}
            onOpen={(o) => setVisto(`abrir · ${orderName(o)}`)}
          >
            <List.Identity title="Entregas" />
            <List.Rows row={filaDe} />
            <List.Map<SalesOrder>>
              {(set) => (
                <div className="p-3">
                  <RecordMap
                    set={set}
                    at={(o) => points[o.id] ?? null}
                    labelOf={(o) => o.number}
                    toneOf={(o) => STAGE_TONE[o.stage] as Tone}
                    onMove={(o, next) => setPoints((p) => ({ ...p, [o.id]: next }))}
                  />
                </div>
              )}
            </List.Map>
          </List>
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText(/Sin ubicar|Not placed/)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: ITEMS[3]!.number }));
    await expect(canvas.getByText(/vista previa ·/)).toBeVisible();
  },
};

export const MapaSuelto: Story = {
  render: function Render() {
    const [points, setPoints] = useState(POINTS);
    return (
      <div className="bg-ground p-8">
        <RecordMap
          set={plainListSet(ITEMS.slice(0, 4), (o) => o.id)}
          at={(o) => points[o.id] ?? null}
          labelOf={(o) => o.number}
          onMove={(o, next) => setPoints((p) => ({ ...p, [o.id]: next }))}
        />
      </div>
    );
  },
};

export const Cola: Story = {
  render: function Render() {
    const cola = useMemo(() => ["A-012", "A-013", "B-004", "A-014"], []);
    const [at, setAt] = useState(0);
    const current = cola[at];
    return (
      <div className="flex flex-col items-center gap-4 bg-ground p-8">
        <NowServing
          current={current === undefined ? null : { token: current, counter: "Mostrador 3" }}
          recent={cola.slice(Math.max(0, at - 2), at)}
          waiting={Math.max(0, cola.length - at - 1)}
          action={
            <CallNext
              disabled={at >= cola.length - 1}
              onCall={() => setAt((n) => Math.min(cola.length - 1, n + 1))}
            />
          }
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("A-012")).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: /Llamar al siguiente|Call next/ }),
    );
    await expect(canvas.getByText("A-013")).toBeVisible();
  },
};
