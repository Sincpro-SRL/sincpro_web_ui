"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import {
  boxAtPercent,
  clampBox,
  DEFAULT_FLOOR_BOX,
  type FloorBox,
  type FloorRoute,
  nudgeBox,
} from "@sincpro/web-ui/components/plan/plan";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useShortcuts } from "@sincpro/web-ui/foundations/shortcut";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import { DOT_TONE } from "@sincpro/web-ui/primitives/tag/Tag";
import { useRef, useState } from "react";

export type FloorPlanProps<T> = {
  set: ListSet<T>;
  image: string;
  label: string;
  /** `null`: the record has no place on this drawing yet. */
  boxOf: (item: T) => FloorBox | null;
  labelOf: (item: T) => string;
  toneOf?: (item: T) => Tone;
  /** The word next to the colour: the state, never the colour alone. */
  statusOf?: (item: T) => string;
  /** A drop reports the new box. The drawing keeps `boxOf` until the application saves. */
  onPlace?: (item: T, box: FloorBox) => void;
  /** Size of a record placed for the first time, in percent. Defaults to 10 × 10. */
  placeSize?: Pick<FloorBox, "w" | "h">;
  /** Paths on this drawing. The application supplies the points. */
  routes?: readonly FloorRoute[];
};

const ROUTE_STROKE: Record<Tone, string> = {
  neutral: "text-ink",
  info: "text-info",
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
  accent: "text-accent",
};

/**
 * Records on a drawing of the place: coloured by status, dragged into position. No map
 * library — an image, boxes in percent, zoom, and the records that still have no site.
 *
 * Context: this is N records looked at by where they sit in a drawing. The set, the search
 * and the click stay the list's (`ListSet`). The drawing, which record belongs on which
 * plan, and what the colour means belong to the application. Used alone or as `List.Plan`,
 * a press follows the same rule as a row: choose, look or open.
 *
 * The root is `data-ui="floor-plan"`: `plan` is already the pricing card.
 */
export function FloorPlan<T>({
  set,
  image,
  label,
  boxOf,
  labelOf,
  toneOf,
  statusOf,
  onPlace,
  placeSize,
  routes = [],
}: FloorPlanProps<T>) {
  const fresh = placeSize ?? DEFAULT_FLOOR_BOX;
  const copy = useUiCopy();
  const stage = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [picked, setPicked] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ id: string; box: FloorBox } | null>(null);
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);

  const placed = set.items.filter((item) => boxOf(item) !== null);
  const unplaced = set.items.filter((item) => boxOf(item) === null);

  const percentOf = (event: { clientX: number; clientY: number }) => {
    const element = stage.current;
    if (element === null) return { x: 50, y: 50 };
    const rect = element.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    };
  };

  const dropAt = (item: T, x: number, y: number) => {
    if (onPlace === undefined) return;
    const current = boxOf(item) ?? fresh;
    onPlace(item, boxAtPercent(x, y, current));
    setGhost(null);
  };

  const beginDrag = (item: T, event: { clientX: number; clientY: number }) => {
    if (onPlace === undefined) return;
    drag.current = {
      id: set.keyOf(item),
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    setPicked(set.keyOf(item));
  };

  const moveDrag = (event: { clientX: number; clientY: number }) => {
    const current = drag.current;
    if (current === null) return;
    if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > 4) {
      current.moved = true;
    }
    if (!current.moved) return;
    const item = set.items.find((one) => set.keyOf(one) === current.id);
    if (item === undefined) return;
    const at = percentOf(event);
    setGhost({
      id: current.id,
      box: boxAtPercent(at.x, at.y, boxOf(item) ?? fresh),
    });
  };

  const endDrag = (event: { clientX: number; clientY: number }) => {
    const current = drag.current;
    drag.current = null;
    if (current === null || !current.moved) {
      setGhost(null);
      return;
    }
    const item = set.items.find((one) => set.keyOf(one) === current.id);
    if (item === undefined) {
      setGhost(null);
      return;
    }
    const stageElement = stage.current;
    if (stageElement !== null) {
      const rect = stageElement.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) {
        setGhost(null);
        return;
      }
    }
    const at = percentOf(event);
    skipClick.current = true;
    dropAt(item, at.x, at.y);
  };

  const focusItem =
    picked === null ? undefined : set.items.find((item) => set.keyOf(item) === picked);
  const focusBox = focusItem === undefined ? null : boxOf(focusItem);
  const chosen = focusItem !== undefined && set.selection?.has(set.keyOf(focusItem)) === true;

  const nudge = (dx: number, dy: number) => {
    if (focusItem === undefined || onPlace === undefined || focusBox === null) return;
    onPlace(focusItem, nudgeBox(focusBox, dx, dy));
  };

  useShortcuts([
    { keys: "ArrowLeft", run: () => nudge(-1, 0), enabled: focusBox !== null },
    { keys: "ArrowRight", run: () => nudge(1, 0), enabled: focusBox !== null },
    { keys: "ArrowUp", run: () => nudge(0, -1), enabled: focusBox !== null },
    { keys: "ArrowDown", run: () => nudge(0, 1), enabled: focusBox !== null },
    {
      keys: "Enter",
      run: () => {
        if (focusItem !== undefined) set.press?.(focusItem);
      },
      enabled: focusItem !== undefined && set.press !== undefined,
    },
  ]);

  if (set.items.length === 0) {
    return <Empty sentence={copy.plan.empty} />;
  }

  const pick = (item: T) => {
    setPicked(set.keyOf(item));
    set.press?.(item);
  };

  return (
    <div
      data-ui="floor-plan"
      className="@container min-w-0 rounded-ui-plan border border-ui-plan-border bg-ui-card"
    >
      <div className="flex min-w-0 flex-col gap-3 p-3 @3xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div data-ui="floor-plan.toolbar" className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-lead font-semibold text-ink">{label}</p>
            <Button
              role="secondary"
              size="sm"
              onClick={() => setZoom((now) => Math.max(0.5, now - 0.25))}
            >
              {copy.plan.zoomOut}
            </Button>
            <Button
              role="secondary"
              size="sm"
              onClick={() => setZoom((now) => Math.min(3, now + 0.25))}
            >
              {copy.plan.zoomIn}
            </Button>
          </div>
          <div
            data-ui="floor-plan.stage"
            className="min-w-0 overflow-auto rounded-ui-plan border border-ui-plan-border bg-ui-plan"
          >
            <div
              ref={stage}
              role="application"
              aria-label={label}
              className="relative origin-top-left"
              style={{
                width: `${zoom * 100}%`,
                aspectRatio: "16 / 10",
              }}
              onDragOver={(event) => event.preventDefault()}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onDrop={(event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData("text/plain");
                const item = set.items.find((one) => set.keyOf(one) === id);
                if (item === undefined) return;
                const at = percentOf(event);
                dropAt(item, at.x, at.y);
              }}
            >
              <img
                src={image}
                alt={label}
                className="pointer-events-none absolute inset-0 size-full object-contain"
              />
              {routes.length === 0 ? null : (
                <svg
                  className="pointer-events-none absolute inset-0 size-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  {routes.map((route) => (
                    <polyline
                      key={route.id}
                      data-ui="floor-plan.route"
                      data-key={route.id}
                      data-tone={route.tone ?? "neutral"}
                      className={ROUTE_STROKE[route.tone ?? "neutral"]}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      vectorEffect="non-scaling-stroke"
                      points={route.path.map((point) => `${point.x},${point.y}`).join(" ")}
                    >
                      <title>{route.label ?? copy.plan.route}</title>
                    </polyline>
                  ))}
                </svg>
              )}
              {placed.map((item) => {
                const id = set.keyOf(item);
                const box = clampBox(
                  ghost?.id === id ? ghost.box : (boxOf(item) as FloorBox),
                );
                const tone = toneOf?.(item) ?? "neutral";
                const status = statusOf?.(item);
                const selected = set.selection?.has(id) === true;
                return (
                  <button
                    key={id}
                    type="button"
                    draggable={onPlace !== undefined}
                    data-ui="floor-plan.shape"
                    data-tone={tone}
                    aria-pressed={picked === id || selected}
                    className={`absolute flex min-h-(--size-target) min-w-(--size-target) flex-col items-start justify-center gap-0.5 overflow-hidden rounded-ui-plan-shape border bg-ui-plan-shape px-2 py-1 text-left text-micro shadow-raised ${
                      picked === id || selected
                        ? "border-primary ring-2 ring-primary"
                        : "border-line-strong hover:border-primary"
                    }`}
                    style={{
                      left: `${box.x}%`,
                      top: `${box.y}%`,
                      width: `${box.w}%`,
                      height: `${box.h}%`,
                    }}
                    onClick={() => {
                      if (skipClick.current) {
                        skipClick.current = false;
                        return;
                      }
                      pick(item);
                    }}
                    onFocus={() => setPicked(id)}
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      beginDrag(item, event);
                    }}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", id);
                      setPicked(id);
                    }}
                    onDrag={(event) => {
                      if (event.clientX === 0 && event.clientY === 0) return;
                      const at = percentOf(event);
                      setGhost({ id, box: boxAtPercent(at.x, at.y, box) });
                    }}
                    onDragEnd={() => setGhost(null)}
                  >
                    <span className="flex w-full min-w-0 items-center gap-1.5">
                      <span
                        className={`size-2 shrink-0 rounded-pill ${DOT_TONE[tone].canvas}`}
                        aria-hidden
                      />
                      <span
                        title={labelOf(item)}
                        className={
                          status === undefined
                            ? "line-clamp-2 font-medium wrap-anywhere text-ink"
                            : "truncate font-medium text-ink"
                        }
                      >
                        {labelOf(item)}
                      </span>
                    </span>
                    {status === undefined ? null : (
                      <span className="truncate text-muted">{status}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          {focusItem === undefined ? null : (
            <div
              role="group"
              aria-label={labelOf(focusItem)}
              className="flex flex-wrap items-center gap-2 border-t border-line pt-2"
            >
              <span className="min-w-0 flex-1 text-meta font-semibold wrap-anywhere text-ink">
                {labelOf(focusItem)}
              </span>
              {set.selection === undefined ? null : (
                <SelectBox
                  checked={chosen}
                  onChange={() => set.selection?.toggle(set.keyOf(focusItem))}
                  label={fillCopy(copy.selection.named, { name: labelOf(focusItem) })}
                />
              )}
              {focusBox === null && onPlace !== undefined ? (
                <Button role="secondary" size="sm" onClick={() => dropAt(focusItem, 50, 50)}>
                  {copy.plan.place}
                </Button>
              ) : null}
              {set.peek === undefined ? null : (
                <Button role="ghost" size="sm" onClick={() => set.peek?.(focusItem)}>
                  {copy.plan.peek}
                </Button>
              )}
              {set.open === undefined ? null : (
                <Button role="ghost" size="sm" onClick={() => set.open?.(focusItem)}>
                  {copy.plan.open}
                </Button>
              )}
            </div>
          )}
        </div>
        {unplaced.length > 0 && (
          <aside
            data-ui="floor-plan.unplaced"
            aria-label={`${label}. ${fillCopy(copy.plan.unplaced, { count: unplaced.length })}`}
            className="flex w-full shrink-0 flex-col gap-2 rounded-ui-plan border border-ui-plan-border bg-ground p-2 @3xl:w-(--container-place-side)"
          >
            <h3 className="px-1 text-meta font-semibold text-ink">
              {fillCopy(copy.plan.unplaced, { count: unplaced.length })}
            </h3>
            <ul className="flex flex-col gap-1">
              {unplaced.map((item) => {
                const id = set.keyOf(item);
                return (
                  <li
                    key={id}
                    data-ui="floor-plan.unplaced.item"
                    data-key={id}
                    className="flex min-w-0 items-center gap-2 rounded-ui-plan-shape px-1 py-0.5 hover:bg-ink/4"
                  >
                    {set.selection === undefined ? null : (
                      <SelectBox
                        checked={set.selection.has(id)}
                        onChange={() => set.selection?.toggle(id)}
                        label={fillCopy(copy.selection.named, { name: labelOf(item) })}
                      />
                    )}
                    <button
                      type="button"
                      draggable={onPlace !== undefined}
                      className="hit-target flex min-w-0 flex-1 items-center rounded-ui-plan-shape px-1 py-1 text-left text-meta text-ink"
                      onClick={() => {
                        if (skipClick.current) {
                          skipClick.current = false;
                          return;
                        }
                        pick(item);
                      }}
                      onFocus={() => setPicked(id)}
                      onPointerDown={(event) => {
                        event.currentTarget.setPointerCapture(event.pointerId);
                        beginDrag(item, event);
                      }}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onDragStart={(event) => {
                        event.dataTransfer.setData("text/plain", id);
                        setPicked(id);
                      }}
                    >
                      {labelOf(item)}
                    </button>
                  </li>
                );
              })}
            </ul>
            {onPlace && <p className="px-1 text-micro text-muted">{copy.plan.dragHint}</p>}
          </aside>
        )}
      </div>
    </div>
  );
}
