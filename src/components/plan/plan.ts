import type { Tone } from "@sincpro/web-ui/foundations/types";

/**
 * FLOOR PLAN — boxes on a drawing, in percent of the image.
 *
 * Context: a floor plan is not a map. There are no tiles and no projection: the application
 * supplies the drawing, and each record's place is a box whose edges are percents of that
 * drawing. Pure, so a test can clamp a drop without a browser.
 */

export type FloorBox = {
  /** Left edge, 0–100. */
  x: number;
  /** Top edge, 0–100. */
  y: number;
  w: number;
  h: number;
};

export const DEFAULT_FLOOR_BOX: FloorBox = { x: 4, y: 4, w: 10, h: 10 };

export function clampBox(box: FloorBox): FloorBox {
  const width = Math.min(100, Math.max(2, box.w));
  const height = Math.min(100, Math.max(2, box.h));
  const x = Math.min(100 - width, Math.max(0, box.x));
  const y = Math.min(100 - height, Math.max(0, box.y));
  return { x, y, w: width, h: height };
}

/** A drop on the drawing: the pointer as a percent of the image, centred on the box. */
export function boxAtPercent(
  x: number,
  y: number,
  size: Pick<FloorBox, "w" | "h"> = DEFAULT_FLOOR_BOX,
): FloorBox {
  return clampBox({ x: x - size.w / 2, y: y - size.h / 2, w: size.w, h: size.h });
}

export function nudgeBox(box: FloorBox, dx: number, dy: number): FloorBox {
  return clampBox({ ...box, x: box.x + dx, y: box.y + dy });
}

/** A point on the drawing, in percent of the image. */
export type FloorPoint = { x: number; y: number };

/** A path on the drawing. The application supplies the points; the plan only draws them. */
export type FloorRoute = {
  id: string;
  path: readonly FloorPoint[];
  tone?: Tone;
  label?: string;
};

export function boxCenter(box: FloorBox): FloorPoint {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

export function pointInBox(point: FloorPoint, box: FloorBox): boolean {
  return (
    point.x >= box.x &&
    point.x <= box.x + box.w &&
    point.y >= box.y &&
    point.y <= box.y + box.h
  );
}

/** Length of a path on the drawing, in percent of the image diagonal's units. */
export function floorPathLength(path: readonly FloorPoint[]): number {
  let length = 0;
  for (let index = 1; index < path.length; index++) {
    const from = path[index - 1]!;
    const to = path[index]!;
    length += Math.hypot(to.x - from.x, to.y - from.y);
  }
  return length;
}
