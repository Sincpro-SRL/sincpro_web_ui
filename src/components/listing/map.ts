import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import type { Tone } from "@sincpro/web-ui/foundations/types";

/**
 * THE MAP CONTRACT — what a map presentation needs, without drawing a map.
 *
 * Context: a map library is heavy, and most lists never show a map. This module is the
 * contract: a coordinate, how to read it from a record, and what a drag reports. The
 * drawing is `RecordMap`, which the application puts inside `List.Map`. An application
 * that already has its own map can draw from this contract the same way. Leaflet stays
 * an optional peer: a list that never draws a map never installs it.
 *
 * Placing a record is two gestures, both of the application: the pin comes from a coordinate
 * the application already has, and dragging a pin reports the new coordinate so the
 * application can save it. The map stores nothing, the way the calendar reverts a drag and
 * waits for the next `items`.
 *
 * Pure, without `"use client"`, so a test and a server formatter can call it.
 */

/** A place on Earth. `lat` is north, `lng` is east, both in degrees. */
export type MapPoint = { lat: number; lng: number };

export type MapBounds = {
  south: number;
  west: number;
  north: number;
  east: number;
};

/**
 * A path the application already has. The provider that computed it — an open router, a
 * paid one, or a straight line between stops — stays in the application. The package only
 * holds the points and measures them.
 */
export type MapRoute = {
  id: string;
  path: readonly MapPoint[];
  tone?: Tone;
  label?: string;
};

/** Stops in the order the application wants them visited. */
export type MapRouteRequest = {
  stops: readonly MapPoint[];
};

/**
 * The slot a router fills. The application calls it, or calls its own service, and passes
 * the `MapRoute` that comes back. `@sincpro/web-ui` never fetches a route.
 */
export type MapRouter = (request: MapRouteRequest) => MapRoute | Promise<MapRoute>;

export type RecordMapProps<T> = {
  set: ListSet<T>;
  onBoundsChange?: (bounds: MapBounds) => void;
  /** `null`: the record has no place yet. Those records are listed, not pinned. */
  at: (item: T) => MapPoint | null;
  labelOf: (item: T) => string;
  toneOf?: (item: T) => Tone;
  /** A numbered stop. Absent: the pin carries no number. */
  stopOf?: (item: T) => number | undefined;
  /** Paths to draw. The application computed them; the map does not ask a provider. */
  routes?: readonly MapRoute[];
  /** The pin was dragged. The drawing keeps `at(item)` until the application saves and
   *  passes the new items. */
  onMove?: (item: T, next: MapPoint) => void;
};

/** Records that share a rounded coordinate share a pin. Five decimals is about a metre. */
export function mapPointKey(point: MapPoint, digits = 5): string {
  return `${point.lat.toFixed(digits)},${point.lng.toFixed(digits)}`;
}

export type MapCluster<T> = {
  key: string;
  at: MapPoint;
  items: readonly T[];
};

/** Split the set into pins and the records that still have no coordinate. */
export function mapPinsOf<T>(
  items: readonly T[],
  at: (item: T) => MapPoint | null,
): { clusters: MapCluster<T>[]; unplaced: T[] } {
  const groups = new Map<string, T[]>();
  const unplaced: T[] = [];
  for (const item of items) {
    const point = at(item);
    if (point === null) {
      unplaced.push(item);
      continue;
    }
    const key = mapPointKey(point);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [item]);
    else group.push(item);
  }
  const clusters: MapCluster<T>[] = [];
  for (const [key, group] of groups) {
    const point = at(group[0]!)!;
    clusters.push({ key, at: point, items: group });
  }
  return { clusters, unplaced };
}

/** The box that holds every placed pin, with a margin so a pin is never on the edge. */
export function mapBoundsOf(points: readonly MapPoint[]): MapBounds | null {
  if (points.length === 0) return null;
  let south = points[0]!.lat;
  let north = south;
  let west = points[0]!.lng;
  let east = west;
  for (const point of points) {
    if (point.lat < south) south = point.lat;
    if (point.lat > north) north = point.lat;
    if (point.lng < west) west = point.lng;
    if (point.lng > east) east = point.lng;
  }
  const latitudePadding = Math.max((north - south) * 0.12, 0.01);
  const longitudePadding = Math.max((east - west) * 0.12, 0.01);
  return {
    south: south - latitudePadding,
    north: north + latitudePadding,
    west: west - longitudePadding,
    east: east + longitudePadding,
  };
}

/** Where a coordinate sits in the box, as a percent of width and height. North is the top. */
export function mapPercentOf(point: MapPoint, bounds: MapBounds): { x: number; y: number } {
  const width = bounds.east - bounds.west || 1;
  const height = bounds.north - bounds.south || 1;
  return {
    x: ((point.lng - bounds.west) / width) * 100,
    y: ((bounds.north - point.lat) / height) * 100,
  };
}

/** When nothing is pinned yet, a world box so the first place still lands on the plot. */
export const EMPTY_MAP_BOUNDS = {
  south: -60,
  west: -180,
  north: 75,
  east: 180,
} as const;

/** Move a coordinate by a percent of the plot. North is up, so a negative `dy` goes north. */
export function nudgeMapPoint(
  point: MapPoint,
  dx: number,
  dy: number,
  bounds: MapBounds,
): MapPoint {
  const position = mapPercentOf(point, bounds);
  return mapPointFromPercent(
    Math.min(100, Math.max(0, position.x + dx)),
    Math.min(100, Math.max(0, position.y + dy)),
    bounds,
  );
}

/** The inverse of `mapPercentOf`: a drop on the plot, back to a coordinate. */
export function mapPointFromPercent(x: number, y: number, bounds: MapBounds): MapPoint {
  const width = bounds.east - bounds.west || 1;
  const height = bounds.north - bounds.south || 1;
  return {
    lng: bounds.west + (x / 100) * width,
    lat: bounds.north - (y / 100) * height,
  };
}

const EARTH_METERS = 6_371_000;

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Great-circle distance. A road distance, when the application has one, comes from its router. */
export function mapDistanceMeters(from: MapPoint, to: MapPoint): number {
  const latitudeSpan = radians(to.lat - from.lat);
  const longitudeSpan = radians(to.lng - from.lng);
  const sin =
    Math.sin(latitudeSpan / 2) ** 2 +
    Math.cos(radians(from.lat)) *
      Math.cos(radians(to.lat)) *
      Math.sin(longitudeSpan / 2) ** 2;
  return 2 * EARTH_METERS * Math.asin(Math.min(1, Math.sqrt(sin)));
}

/** Length of a path the application already has, in metres along the great circle. */
export function mapPathLengthMeters(path: readonly MapPoint[]): number {
  let meters = 0;
  for (let index = 1; index < path.length; index++) {
    meters += mapDistanceMeters(path[index - 1]!, path[index]!);
  }
  return meters;
}

/**
 * Stops that have both a place and a number, in stop order. A record without a place is
 * left out: the route cannot visit it yet.
 */
export function mapPathFromStops<T>(
  items: readonly T[],
  at: (item: T) => MapPoint | null,
  stopOf: (item: T) => number | undefined,
): MapPoint[] {
  return items
    .flatMap((item) => {
      const point = at(item);
      const stop = stopOf(item);
      if (point === null || stop === undefined) return [];
      return [{ stop, point }];
    })
    .sort((one, other) => one.stop - other.stop)
    .map((one) => one.point);
}
