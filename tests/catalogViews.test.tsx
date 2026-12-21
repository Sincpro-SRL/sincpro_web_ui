import assert from "node:assert/strict";

import {
  bestKeysOf,
  boxAtPercent,
  boxCenter,
  chosenOf,
  clampBox,
  EMPTY_MAP_BOUNDS,
  fieldDiffers,
  floorPathLength,
  FloorPlan,
  List,
  mapDistanceMeters,
  mapPathFromStops,
  mapPathLengthMeters,
  mapPinsOf,
  NowServing,
  nudgeMapPoint,
  plainListSet,
  RecordCompare,
  RecordMap,
  RecordReview,
  reviewStackOf,
  reviewTallyOf,
} from "@sincpro/web-ui";
import { renderToStaticMarkup } from "react-dom/server";
import { test } from "vitest";

type Order = {
  id: string;
  name: string;
  total: number;
  point: { lat: number; lng: number } | null;
};

const ORDERS: Order[] = [
  { id: "a", name: "Norte", total: 10, point: { lat: -16.5, lng: -68.15 } },
  { id: "b", name: "Sur", total: 4, point: { lat: -16.5, lng: -68.15 } },
  { id: "c", name: "Este", total: 7, point: null },
];

const draw = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);

test("compare marks a difference and the best amount the application named", () => {
  const fields = [
    {
      id: "total",
      label: "Total",
      value: (o: Order) => String(o.total),
      best: "min" as const,
      amountOf: (o: Order) => o.total,
    },
  ];
  assert.equal(fieldDiffers(fields[0]!, ORDERS), true);
  assert.deepEqual([...bestKeysOf(fields[0]!, ORDERS, (o) => o.id)], ["b"]);
});

test("compare draws render when the field gives one, and still compares value", () => {
  const set = plainListSet(ORDERS, (o) => o.id, {
    selection: { has: () => true, toggle: () => {} },
  });
  const html = draw(
    <RecordCompare
      set={set}
      titleOf={(o) => o.name}
      fields={[
        {
          id: "total",
          label: "Total",
          value: (o) => String(o.total),
          render: (o) => <strong>{o.total} USD</strong>,
        },
      ]}
    />,
  );
  assert.match(html, /10 USD/);
  assert.match(html, /<strong>/);
});

test("compare without two chosen records says so, and does not trim in silence", () => {
  const set = plainListSet(ORDERS, (o) => o.id, {
    selection: { has: (id) => id === "a", toggle: () => {} },
  });
  const out = draw(
    <RecordCompare
      set={set}
      titleOf={(o) => o.name}
      fields={[{ id: "name", label: "Name", value: (o) => o.name }]}
    />,
  );
  assert.match(out, /at least two|al menos dos/i);
  assert.match(out, /Norte/);
  assert.match(out, /Este/);
});

test("compare draws the chosen records", () => {
  const set = plainListSet(ORDERS, (o) => o.id, {
    selection: { has: () => true, toggle: () => {} },
  });
  const html = draw(
    <RecordCompare
      set={set}
      titleOf={(o) => o.name}
      fields={[{ id: "name", label: "Name", value: (o) => o.name }]}
    />,
  );
  assert.match(html, /Norte/);
  assert.match(html, /Sur/);
  assert.equal(chosenOf(ORDERS, (o) => o.id, set.selection).length, 3);
});

test("List.Compare is a presentation of the same list", () => {
  const html = draw(
    <List<Order>
      items={ORDERS}
      keyOf={(o) => o.id}
      present="compare"
      selection={{
        has: () => true,
        toggle: () => {},
        count: 3,
        clear: () => {},
      }}
    >
      <List.Rows row={(o: Order) => ({ name: o.name })} />
      <List.Compare<Order>
        titleOf={(o) => o.name}
        fields={[{ id: "name", label: "Name", value: (o) => o.name }]}
      />
    </List>,
  );
  assert.match(html, /Norte/);
});

test("review of an empty set says so, instead of a finished tally", () => {
  const html = draw(
    <RecordReview set={plainListSet([] as Order[], (o) => o.id)} titleOf={(o) => o.name} />,
  );
  assert.match(html, /no records to review|no hay registros para revisar/i);
});

test("review walks the stack and leaves out what the application marked done", () => {
  assert.deepEqual(
    reviewStackOf(ORDERS, (o) => o.id === "a").map((o) => o.id),
    ["b", "c"],
  );
  const html = draw(
    <RecordReview
      set={plainListSet(ORDERS, (o) => o.id)}
      titleOf={(o) => o.name}
      done={(o) => o.id === "a"}
      fields={(o) => [{ label: "Name", value: o.name }]}
    />,
  );
  assert.match(html, /Sur/);
  assert.doesNotMatch(html, /Norte/);
});

test("a skipped record stays reachable and leaves the remaining count", () => {
  const tally = reviewTallyOf(ORDERS, (o) => o.id, undefined, new Set(["a"]), ORDERS);
  assert.equal(tally.skipped, 1);
  assert.equal(tally.remaining, 2);
});

test("the floor plan lists records without a place", () => {
  const html = draw(
    <FloorPlan
      set={plainListSet(ORDERS, (o) => o.id)}
      image="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="
      label="Plan"
      boxOf={(o) => (o.id === "a" ? { x: 10, y: 10, w: 12, h: 12 } : null)}
      labelOf={(o) => o.name}
    />,
  );
  assert.match(html, /Norte/);
  assert.match(html, /Sur/);
  assert.match(html, /Este/);
});

test("a drop on the plan is clamped to the drawing", () => {
  const box = boxAtPercent(0, 0, { w: 10, h: 10 });
  assert.deepEqual(clampBox({ x: -4, y: 99, w: 10, h: 10 }), { x: 0, y: 90, w: 10, h: 10 });
  assert.ok(box.x >= 0 && box.y >= 0);
});

test("an empty floor plan says there is nothing to place", () => {
  const html = draw(
    <FloorPlan
      set={plainListSet([] as Order[], (o) => o.id)}
      image="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="
      label="Plan"
      boxOf={() => null}
      labelOf={(o) => o.name}
    />,
  );
  assert.match(html, /no records to place|no hay registros para ubicar/i);
});

test("the map contract clusters shared coordinates and keeps the unplaced", () => {
  const { clusters, unplaced } = mapPinsOf(ORDERS, (o) => o.point);
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0]!.items.length, 2);
  assert.deepEqual(
    unplaced.map((o) => o.id),
    ["c"],
  );
  const next = nudgeMapPoint(ORDERS[0]!.point!, 10, 0, EMPTY_MAP_BOUNDS);
  assert.ok(next.lng > ORDERS[0]!.point!.lng);
});

test("a route is the path the application already has, measured without a provider", () => {
  const path = mapPathFromStops(
    ORDERS,
    (o) => o.point,
    (o) => (o.id === "a" ? 2 : o.id === "b" ? 1 : undefined),
  );
  assert.equal(path.length, 2);
  assert.equal(path[0]!.lat, ORDERS[1]!.point!.lat);
  assert.equal(mapDistanceMeters(path[0]!, path[0]!), 0);
  assert.ok(mapPathLengthMeters(path) >= 0);
  const far = mapDistanceMeters({ lat: -16.5, lng: -68.15 }, { lat: -16.51, lng: -68.13 });
  assert.ok(far > 1000 && far < 4000);
});

test("a floor route is drawn on the plan from the points the application passed", () => {
  const html = draw(
    <FloorPlan
      set={plainListSet(ORDERS, (o) => o.id)}
      image="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="
      label="Plan"
      boxOf={(o) => (o.id === "a" ? { x: 10, y: 10, w: 12, h: 12 } : null)}
      labelOf={(o) => o.name}
      routes={[
        {
          id: "r",
          path: [boxCenter({ x: 10, y: 10, w: 12, h: 12 }), { x: 40, y: 40 }],
        },
      ]}
    />,
  );
  assert.match(html, /floor-plan.route/);
  assert.ok(
    floorPathLength([
      { x: 0, y: 0 },
      { x: 3, y: 4 },
    ]) === 5,
  );
});

test("on the server the map lists the unplaced records and does not load Leaflet", () => {
  const html = draw(
    <RecordMap
      set={plainListSet(ORDERS, (o) => o.id)}
      at={(o) => o.point}
      labelOf={(o) => o.name}
    />,
  );
  assert.match(html, /Este/);
  assert.match(html, /record-map/);
  assert.doesNotMatch(html, /leaflet|maplibre/i);
});

test("List.Map is a presentation of the same list", () => {
  const html = draw(
    <List<Order> items={ORDERS} keyOf={(o) => o.id} present="map">
      <List.Rows row={(o: Order) => ({ name: o.name })} />
      <List.Map<Order>>
        {(set) => <RecordMap set={set} at={(o) => o.point} labelOf={(o) => o.name} />}
      </List.Map>
    </List>,
  );
  assert.match(html, /record-map/);
  assert.match(html, /Este/);
  assert.doesNotMatch(html, /leaflet|maplibre/i);
});

test("now serving shows the token and the counter, never a name", () => {
  const html = draw(
    <NowServing
      current={{ token: "A-012", counter: "Desk 3" }}
      recent={["A-011"]}
      waiting={2}
    />,
  );
  assert.match(html, /A-012/);
  assert.match(html, /Desk 3/);
  assert.doesNotMatch(html, /phone|teléfono/i);
  const wall = draw(
    <NowServing look="wall" current={{ token: "A-012", counter: "Desk 3" }} />,
  );
  assert.match(wall, /data-look="wall"/);
});
