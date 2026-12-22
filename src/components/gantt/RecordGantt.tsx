"use client";

import "@sincpro/web-ui/components/gantt/gantt.css";

import { TimelineToolbar } from "@sincpro/web-ui/components/timeline/TimelineToolbar";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { HANDHELD_WIDTH } from "@sincpro/web-ui/foundations/layout";
import { Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import { Preview } from "@sincpro/web-ui/primitives/overlay/Preview";
import { Gantt, type IApi, Willow } from "@svar-ui/react-gantt";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

/* Nothing to listen to: the answer («is this a browser?») never changes after the first
   render. Only the hydrating pass reads the server's `false`. */
const subscribe = () => () => {};

/** A dependency between two records: «B starts when A ends» (`e2s`, the usual one). */
export type GanttLink = {
  id: string;
  source: string;
  target: string;
  type?: "e2s" | "s2s" | "e2e" | "s2e";
};

export type GanttZoom = "day" | "week" | "month";

/* The two rows of the time scale per zoom, written with `Intl` in the system's language
   (SVAR's own format strings would ignore it), and how wide one cell of the finer row is. */
function scalesOf(zoom: GanttZoom, locale: string) {
  const say = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, options).format;
  const week = say({ day: "numeric", month: "short" });
  return {
    day: {
      cellWidth: 31,
      scales: [
        { unit: "month", step: 1, format: say({ month: "long", year: "numeric" }) },
        { unit: "day", step: 1, format: say({ day: "numeric" }) },
      ],
    },
    week: {
      cellWidth: 88,
      scales: [
        { unit: "month", step: 1, format: say({ month: "long", year: "numeric" }) },
        { unit: "week", step: 1, format: week },
      ],
    },
    month: {
      cellWidth: 96,
      scales: [
        { unit: "year", step: 1, format: say({ year: "numeric" }) },
        { unit: "month", step: 1, format: say({ month: "short" }) },
      ],
    },
  }[zoom];
}

export type RecordGanttProps<T> = {
  items: readonly T[];
  keyOf: (item: T) => string;
  titleOf: (item: T) => string;
  startOf: (item: T) => Date;
  endOf: (item: T) => Date;
  /** Secondary line under the name in comfortable density. */
  detailOf?: (item: T) => ReactNode;
  /** On demand, from the task name. May include record actions. */
  preview?: (item: T) => ReactNode;
  /** Non-interactive content in the draggable bar. */
  renderBar?: (item: T) => ReactNode;
  /** 0 to 100. Without it the bar has no progress handle. */
  progressOf?: (item: T) => number;
  /** The record it hangs under — a task under its project. Summaries are drawn for parents. */
  parentOf?: (item: T) => string | undefined;
  /** A point in time rather than a span: a delivery, a sign-off. */
  milestoneOf?: (item: T) => boolean;
  links?: readonly GanttLink[];
  /** The scale it opens on; the toolbar switches it. */
  zoom?: GanttZoom;
  /** A bar was dragged or stretched. The app persists and passes the new `items`. */
  onMove?: (item: T, start: Date, end: Date) => void;
  onProgress?: (item: T, progress: number) => void;
  /** A bar was chosen. */
  onOpen?: (item: T) => void;
  /** The chart's height, toolbar included: it scrolls inside. */
  height?: string;
  /** The left grid's column title for the names. */
  nameHeader?: string;
};

// The grid retains the cell component across updates. Resolve the id against
// the current records without remounting an open preview on every refresh.
const Content = createContext<{
  name: (id: string) => ReactNode;
  bar: (id: string) => ReactNode;
} | null>(null);
function Name({ row }: { row: Record<string, unknown> }) {
  return useContext(Content)?.name(String(row.id));
}
function Bar({ data }: { data: { id?: unknown } }) {
  return (
    <div className="pointer-events-none relative flex h-full min-w-0 items-center justify-center px-1 text-micro font-semibold tabular-nums">
      <span className="truncate">{useContext(Content)?.bar(String(data.id))}</span>
    </div>
  );
}
function TaskPreview<T>({ render, item }: { render: (item: T) => ReactNode; item: T }) {
  return render(item);
}

/**
 * Records on a timeline — Odoo's Gantt view: projects, tasks, manufacturing orders.
 *
 * Context: drawn by SVAR React Gantt (MIT core: move, resize, progress, dependencies, zoom),
 * dressed by `gantt.css` — SVAR's stylesheet and its Willow theme's `--wx-*` variables pointed
 * at web-ui's tokens —, imported here so it travels in the Gantt's chunk.
 *
 * The chart is drawn in the browser only: SVAR paints its grid with a canvas, which a server
 * does not have, so a server-rendered chart (Next.js) would not match the browser's first
 * render. The server — and the hydrating pass — draw the skeleton; the chart comes right
 * after. An SPA, which does not hydrate, draws the chart at once.
 *
 * The chart keeps its own state while dragging; every finished change is reported (`onMove`,
 * `onProgress`) and the app passes the saved `items` back, which the chart re-reads. Without
 * `onMove` / `onProgress` it is read-only. Auto-scheduling, critical path and resource load are
 * SVAR's PRO edition: a licence away, not built here.
 */
export function RecordGantt<T>({
  items,
  keyOf,
  titleOf,
  startOf,
  endOf,
  progressOf,
  detailOf,
  preview,
  renderBar,
  parentOf,
  milestoneOf,
  links = [],
  zoom = "day",
  onMove,
  onProgress,
  onOpen,
  height = "28rem",
  nameHeader,
}: RecordGanttProps<T>) {
  const copy = useUiCopy();
  const compact = useDensity() === "compact";
  const dates = useMemo(
    () =>
      new Intl.DateTimeFormat(copy.locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [copy.locale],
  );
  const short = useMemo(
    () => new Intl.DateTimeFormat(copy.locale, { day: "numeric", month: "short" }),
    [copy.locale],
  );
  /* The toolbar's: the scale starts at `zoom`, the closeness in the middle. */
  const [scale, setScale] = useState<GanttZoom>(zoom);
  const [closeness, setCloseness] = useState(3);
  const time = useMemo(() => scalesOf(scale, copy.locale), [scale, copy.locale]);
  const cellWidth = Math.round(
    time.cellWidth * ([0.5, 0.75, 1, 1.5, 2.25][closeness - 1] ?? 1),
  );
  const root = useRef<HTMLDivElement>(null);
  // Leave the beginning of the chart visible beside the names in a narrow panel.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const element = root.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() =>
      setNarrow(element.clientWidth < HANDHELD_WIDTH),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const gridWidth = narrow ? 180 : compact ? 240 : 316;
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const follow = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", follow);
    return () => document.removeEventListener("fullscreenchange", follow);
  }, []);
  const byId = useMemo(
    () => new Map(items.map((item) => [keyOf(item), item])),
    [items, keyOf],
  );
  const parents = new Set(items.map((item) => parentOf?.(item)).filter(Boolean));
  const tasks = items.map((item) => {
    const id = keyOf(item);
    const parent = parentOf?.(item);
    return {
      id,
      text: titleOf(item),
      start: startOf(item),
      end: endOf(item),
      ...(progressOf === undefined ? {} : { progress: progressOf(item) }),
      ...(parent === undefined ? {} : { parent }),
      type: milestoneOf?.(item) === true ? "milestone" : parents.has(id) ? "summary" : "task",
      open: true,
    };
  });
  let from = Infinity,
    to = -Infinity;
  for (const task of tasks) {
    if (Number.isFinite(+task.start) && Number.isFinite(+task.end)) {
      from = Math.min(from, +task.start);
      to = Math.max(to, +task.end);
    }
  }
  const content = {
    name: (id: string) => {
      const item = byId.get(id);
      if (item === undefined) return null;
      const title = titleOf(item);
      const start = startOf(item),
        end = endOf(item);
      const range =
        Number.isFinite(+start) && Number.isFinite(+end) && start <= end
          ? short.formatRange(start, end)
          : undefined;
      const detail = detailOf ? detailOf(item) : range;
      const lines = (
        <>
          <span className="block truncate text-meta font-medium text-ink">{title}</span>
          {!compact && detail != null && (
            <span className="block truncate text-micro text-muted">{detail}</span>
          )}
        </>
      );
      const look = "block w-full min-w-0 text-left leading-tight";
      const trigger = onOpen ? (
        <button
          type="button"
          aria-label={title}
          title={preview ? undefined : title}
          className={look + " hover:underline"}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(item);
          }}
        >
          {lines}
        </button>
      ) : (
        <span
          tabIndex={preview ? 0 : undefined}
          className={look}
          title={preview ? undefined : title}
        >
          {lines}
        </span>
      );
      return preview ? (
        <Preview label={title} trigger={trigger}>
          <TaskPreview item={item} render={preview} />
        </Preview>
      ) : (
        trigger
      );
    },
    bar: (id: string) => {
      const item = byId.get(id);
      if (item === undefined || milestoneOf?.(item)) return null;
      if (renderBar) return renderBar(item);
      return progressOf ? progressOf(item) + "%" : titleOf(item);
    },
  };
  const latest = useRef({ byId, onMove, onProgress, onOpen });
  latest.current = { byId, onMove, onProgress, onOpen };
  const editable = onMove !== undefined || onProgress !== undefined;
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  /* The chart reports through its store's actions: `update-task` for a move, a stretch or the
     progress handle — the finished one, not every pixel of the drag (`inProgress`). */
  const init = (api: IApi) => {
    api.on(
      "update-task",
      (ev: { id: unknown; task: Record<string, unknown>; inProgress?: boolean }) => {
        if (ev.inProgress === true) return;
        const item = latest.current.byId.get(String(ev.id));
        if (item === undefined) return;
        const { start, end, progress } = ev.task;
        if (start instanceof Date && end instanceof Date)
          latest.current.onMove?.(item, start, end);
        if (typeof progress === "number") latest.current.onProgress?.(item, progress);
      },
    );
    api.on("select-task", (ev: { id: unknown }) => {
      const item = latest.current.byId.get(String(ev.id));
      if (item !== undefined) latest.current.onOpen?.(item);
    });
  };

  return (
    <div
      ref={root}
      className="flex min-w-0 flex-col overflow-hidden rounded-box border border-line bg-surface"
      style={{ height }}
    >
      <TimelineToolbar
        title={from <= to ? dates.formatRange(from, to) : undefined}
        scale={scale}
        onScaleChange={(next) => {
          if (next !== "year") setScale(next);
        }}
        scales={["day", "week", "month"]}
        zoom={closeness}
        onZoomChange={setCloseness}
        fullscreen={fullscreen}
        onFullscreenChange={(next) => {
          if (next) void root.current?.requestFullscreen?.();
          else if (document.fullscreenElement !== null) void document.exitFullscreen();
        }}
      />
      <div className="min-h-0 flex-1 overflow-x-auto">
        {inBrowser ? (
          <div className="h-full min-w-3xl">
            <Content.Provider value={content}>
              <Willow fonts={false}>
                <Gantt
                  tasks={tasks}
                  gridWidth={gridWidth}
                  cellHeight={compact ? 36 : 52}
                  scaleHeight={32}
                  taskTemplate={Bar}
                  links={links.map((link) => ({ ...link, type: link.type ?? "e2s" }))}
                  scales={time.scales}
                  cellWidth={cellWidth}
                  readonly={!editable}
                  columns={[
                    {
                      id: "text",
                      header: nameHeader ?? "",
                      width: gridWidth,
                      cell: Name,
                    },
                  ]}
                  init={init}
                />
              </Willow>
            </Content.Provider>
          </div>
        ) : (
          <Skeleton label={copy.failed.loading} />
        )}
      </div>
    </div>
  );
}
