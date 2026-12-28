"use client";

import "@sincpro/web-ui/components/map/map.css";

import {
  mapBoundsOf,
  mapPinsOf,
  type MapPoint,
  nudgeMapPoint,
  type RecordMapProps,
} from "@sincpro/web-ui/components/listing/map";
import {
  DEFAULT_TILE_ATTRIBUTION,
  DEFAULT_TILE_URL,
} from "@sincpro/web-ui/components/map/tiles";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useLatest } from "@sincpro/web-ui/foundations/latest";
import { useShortcuts } from "@sincpro/web-ui/foundations/shortcut";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import type * as Leaflet from "leaflet";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

/** Leaflet reads `window` when the module loads. The drawing loads it in the browser
 *  effect, so the host markup can render on the server. */

export type RecordMapViewProps<T> = RecordMapProps<T> & {
  tileUrl?: string;
  attribution?: string;
};

const TONE_PIN: Record<string, string> = {
  neutral: "bg-ink text-surface",
  info: "bg-info text-surface",
  good: "bg-good text-surface",
  warn: "bg-warn text-ink",
  bad: "bg-bad text-surface",
  accent: "bg-accent text-ink",
};

/* Nothing to listen to: the answer («is this a browser?») never changes after the first
   render. Only the hydrating pass reads the server's `false`. */
const subscribe = () => () => {};

function pinIcon(
  leaflet: typeof Leaflet,
  count: number,
  stop: number | undefined,
  tone: string,
  label: string,
) {
  const mark = count > 1 ? String(count) : stop === undefined ? "" : String(stop);
  const paint = TONE_PIN[tone] ?? TONE_PIN.neutral;
  const safe = label
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
  return leaflet.divIcon({
    className: "record-map-pin",
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    html: `<span data-ui="record-map.pin" data-tone="${tone}" title="${safe}" class="relative flex size-8 items-center justify-center rounded-pill border-2 border-surface text-micro font-semibold shadow-raised ${paint}">${mark}<span class="absolute top-full left-1/2 size-2 -translate-x-1/2 -translate-y-1 rotate-45 ${paint}"></span></span>`,
  });
}

function strokeOf(paint: CSSStyleDeclaration, tone: string): string {
  const token = tone === "neutral" ? "--color-ink" : `--color-${tone}`;
  const color = paint.getPropertyValue(token).trim();
  if (color !== "") return color;
  const ink = paint.getPropertyValue("--color-ink").trim();
  return ink === "" ? "CanvasText" : ink;
}

/**
 * RECORD MAP — a real map of the set: tiles, pan, zoom, pins from coordinates.
 *
 * Leaflet is an optional peer, loaded when the map is drawn. Dragging a pin, or dropping
 * an unplaced record, reports `onMove`; the pin stays at `at(item)` until the application
 * saves and passes new items. The router and geocoding stay in the application.
 *
 * Used alone or inside `List.Map`, a press follows the same `ListSet` rule as a row. The
 * unplaced list is drawn on the server; the tiles wait for the browser, as the Gantt does.
 * Leaflet is an optional peer: an application that never draws a map does not install it.
 */
export function RecordMap<T>({
  set,
  at,
  labelOf,
  toneOf,
  stopOf,
  onMove,
  onBoundsChange,
  tileUrl = DEFAULT_TILE_URL,
  attribution = DEFAULT_TILE_ATTRIBUTION,
  routes = [],
}: RecordMapViewProps<T>) {
  const copy = useUiCopy();
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const fitted = useRef("");
  const latest = useLatest({
    set,
    at,
    labelOf,
    toneOf,
    stopOf,
    onMove,
    onBoundsChange,
    copy,
    routes,
  });
  const { clusters, unplaced } = useMemo(() => mapPinsOf(set.items, at), [set.items, at]);
  const [picked, setPicked] = useState<string | null>(null);
  const [openCluster, setOpenCluster] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const dragId = useRef<string | null>(null);
  const dragMoved = useRef(false);

  const focusItem =
    picked === null ? undefined : set.items.find((item) => set.keyOf(item) === picked);
  const focusPoint = focusItem === undefined ? null : at(focusItem);
  const empty = set.items.length === 0 && onBoundsChange === undefined;

  const report = (item: T, next: MapPoint) => {
    latest.current.onMove?.(item, next);
  };

  const placeAt = (item: T, latlng: { lat: number; lng: number }) => {
    report(item, { lat: latlng.lat, lng: latlng.lng });
  };

  const placeCentre = (item: T) => {
    const map = mapRef.current;
    if (map === null || onMove === undefined) return;
    placeAt(item, map.getCenter());
  };

  const nudge = (dx: number, dy: number) => {
    const map = mapRef.current;
    if (focusItem === undefined || onMove === undefined || focusPoint === null) return;
    if (map === null) {
      const bounds = mapBoundsOf(clusters.map((cluster) => cluster.at));
      if (bounds === null) return;
      report(focusItem, nudgeMapPoint(focusPoint, dx, dy, bounds));
      return;
    }
    const from = map.latLngToContainerPoint([focusPoint.lat, focusPoint.lng]);
    const next = map.containerPointToLatLng([from.x + dx * 8, from.y + dy * 8]);
    report(focusItem, { lat: next.lat, lng: next.lng });
  };

  const pick = (item: T) => {
    setPicked(latest.current.set.keyOf(item));
    latest.current.set.press?.(item);
  };

  useShortcuts([
    { keys: "ArrowLeft", run: () => nudge(-1, 0), enabled: focusPoint !== null },
    { keys: "ArrowRight", run: () => nudge(1, 0), enabled: focusPoint !== null },
    { keys: "ArrowUp", run: () => nudge(0, -1), enabled: focusPoint !== null },
    { keys: "ArrowDown", run: () => nudge(0, 1), enabled: focusPoint !== null },
    {
      keys: "Enter",
      run: () => {
        if (focusItem !== undefined) latest.current.set.press?.(focusItem);
      },
      enabled: focusItem !== undefined && set.press !== undefined,
    },
  ]);

  useEffect(() => {
    if (!inBrowser) return;
    const element = host.current;
    if (element === null || empty) return;
    let cancelled = false;
    let map: LeafletMap | null = null;

    const dropId = (event: DragEvent) =>
      event.dataTransfer?.getData("text/plain") || dragId.current;

    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      const id = dropId(event);
      const move = latest.current.onMove;
      if (map === null || id === null || id === undefined || id === "" || move === undefined)
        return;
      const item = latest.current.set.items.find(
        (one) => latest.current.set.keyOf(one) === id,
      );
      if (item === undefined) return;
      const next = map.mouseEventToLatLng(event);
      move(item, { lat: next.lat, lng: next.lng });
      dragId.current = null;
    };
    const onDragOver = (event: DragEvent) => event.preventDefault();
    element.addEventListener("dragover", onDragOver);
    element.addEventListener("drop", onDrop);

    const onPointerUp = (event: PointerEvent) => {
      const id = dragId.current;
      const moved = dragMoved.current;
      dragId.current = null;
      dragMoved.current = false;
      if (map === null || id === null || !moved || latest.current.onMove === undefined)
        return;
      const rect = element.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) return;
      const item = latest.current.set.items.find(
        (one) => latest.current.set.keyOf(one) === id,
      );
      if (item === undefined) return;
      const next = map.containerPointToLatLng([
        event.clientX - rect.left,
        event.clientY - rect.top,
      ]);
      latest.current.onMove?.(item, { lat: next.lat, lng: next.lng });
    };
    window.addEventListener("pointerup", onPointerUp);

    void Promise.all([
      import("leaflet"),
      import("@sincpro/web-ui/components/map/leaflet.css"),
    ])
      .then(([loaded]) => {
        if (cancelled || host.current === null) return;
        const leaflet = loaded;
        if (typeof leaflet.map !== "function") {
          setUnavailable(true);
          return;
        }
        leafletRef.current = leaflet;
        const next = leaflet.map(element, { zoomControl: true, attributionControl: true });
        const tiles = leaflet.tileLayer(tileUrl, { attribution, maxZoom: 19 });
        let failed = false;
        tiles.on("loading", () => {
          failed = false;
        });
        tiles.on("tileerror", () => {
          failed = true;
        });
        tiles.on("load", () => {
          if (!cancelled) setUnavailable(failed);
        });
        tiles.addTo(next);
        next.on("moveend", () => {
          const bounds = next.getBounds();
          latest.current.onBoundsChange?.({
            south: bounds.getSouth(),
            west: bounds.getWest(),
            north: bounds.getNorth(),
            east: bounds.getEast(),
          });
        });
        const layer = leaflet.layerGroup().addTo(next);
        map = next;
        mapRef.current = next;
        layerRef.current = layer;
        if (latest.current.set.items.every((item) => latest.current.at(item) === null))
          next.setView([0, 0], 2);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true);
      });

    return () => {
      cancelled = true;
      element.removeEventListener("dragover", onDragOver);
      element.removeEventListener("drop", onDrop);
      window.removeEventListener("pointerup", onPointerUp);
      map?.remove();
      mapRef.current = null;
      layerRef.current = null;
      leafletRef.current = null;
      fitted.current = "";
      setReady(false);
    };
  }, [empty, inBrowser, tileUrl, attribution, latest]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    const leaflet = leafletRef.current;
    if (!ready || map === null || layer === null || leaflet === null) return;
    const now = latest.current;
    layer.clearLayers();
    const paint = getComputedStyle(map.getContainer());
    for (const route of now.routes) {
      if (route.path.length < 2) continue;
      const tone = route.tone ?? "neutral";
      const line = leaflet.polyline(
        route.path.map((point) => [point.lat, point.lng]),
        {
          color: strokeOf(paint, tone),
          weight: 3,
        },
      );
      const mark = line.getElement();
      if (mark !== undefined) {
        mark.setAttribute("data-ui", "record-map.route");
        mark.setAttribute("data-key", route.id);
        mark.setAttribute("data-tone", tone);
      }
      line.bindTooltip(route.label ?? now.copy.map.route);
      line.addTo(layer);
    }
    for (const cluster of clusters) {
      const head = cluster.items[0]!;
      const tone = now.toneOf?.(head) ?? "neutral";
      const stop = now.stopOf?.(head);
      const label =
        cluster.items.length > 1
          ? fillCopy(now.copy.map.cluster, { count: cluster.items.length })
          : now.labelOf(head);
      const marker = leaflet.marker([cluster.at.lat, cluster.at.lng], {
        icon: pinIcon(leaflet, cluster.items.length, stop, tone, label),
        draggable: now.onMove !== undefined && cluster.items.length === 1,
        keyboard: true,
        title: label,
      });
      marker.on("click", () => {
        if (cluster.items.length > 1) {
          setOpenCluster(cluster.key);
          setPicked(now.set.keyOf(head));
          return;
        }
        now.set.press?.(head);
        setPicked(now.set.keyOf(head));
      });
      marker.on("dragend", () => {
        const next = marker.getLatLng();
        now.onMove?.(head, { lat: next.lat, lng: next.lng });
        const home = latest.current.at(head);
        if (home !== null) marker.setLatLng([home.lat, home.lng]);
      });
      marker.addTo(layer);
    }
    /* Fit once. A drag changes the coordinate key; refitting would jump the view
       away from where the person just dropped the pin. */
    if (fitted.current === "" && clusters.length > 0) {
      fitted.current = "fitted";
      const bounds = leaflet.latLngBounds(
        clusters.map((cluster) => [cluster.at.lat, cluster.at.lng]),
      );
      map.fitBounds(bounds.pad(0.2), { maxZoom: 16 });
    }
    map.invalidateSize();
  }, [ready, clusters, routes, latest]);

  if (empty) {
    return <Empty sentence={copy.map.empty} />;
  }

  const clusterOpen =
    openCluster === null
      ? undefined
      : clusters.find((cluster) => cluster.key === openCluster);

  return (
    <div
      data-ui="record-map"
      className="@container min-w-0 rounded-ui-card border border-ui-card-border bg-ui-card"
    >
      <div className="flex min-w-0 flex-col gap-3 p-3 @3xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {unavailable && (
            <p role="status" className="text-meta text-warn">
              {copy.map.unavailable}
            </p>
          )}
          <div
            ref={host}
            role="application"
            aria-label={copy.map.label}
            data-ui="record-map.canvas"
            className="relative z-0 h-(--size-map) min-h-(--size-map) min-w-0 flex-1 overflow-hidden rounded-ui-card border border-ui-card-border bg-ground"
          />
          {clusters.length === 0 ? (
            <p className="text-micro text-muted">{copy.map.nonePlaced}</p>
          ) : null}
          {clusterOpen === undefined ? null : (
            <ul data-ui="record-map.cluster" className="flex flex-col gap-1">
              {clusterOpen.items.map((item) => {
                const id = set.keyOf(item);
                return (
                  <li key={id} className="flex min-w-0 items-center gap-2">
                    {set.selection === undefined ? null : (
                      <SelectBox
                        checked={set.selection.has(id)}
                        onChange={() => set.selection?.toggle(id)}
                        label={fillCopy(copy.selection.named, { name: labelOf(item) })}
                      />
                    )}
                    <button
                      type="button"
                      className="hit-target min-w-0 flex-1 rounded-control border border-line px-2 py-1 text-left text-meta"
                      onClick={() => pick(item)}
                    >
                      {labelOf(item)}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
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
                  checked={set.selection.has(set.keyOf(focusItem))}
                  onChange={() => set.selection?.toggle(set.keyOf(focusItem))}
                  label={fillCopy(copy.selection.named, { name: labelOf(focusItem) })}
                />
              )}
              {focusPoint === null && onMove !== undefined ? (
                <Button role="secondary" size="sm" onClick={() => placeCentre(focusItem)}>
                  {copy.map.place}
                </Button>
              ) : null}
              {set.peek === undefined ? null : (
                <Button role="ghost" size="sm" onClick={() => set.peek?.(focusItem)}>
                  {copy.map.peek}
                </Button>
              )}
              {set.open === undefined ? null : (
                <Button role="ghost" size="sm" onClick={() => set.open?.(focusItem)}>
                  {copy.map.open}
                </Button>
              )}
            </div>
          )}
        </div>
        {unplaced.length > 0 && (
          <aside
            data-ui="record-map.unplaced"
            aria-label={fillCopy(copy.map.unplaced, { count: unplaced.length })}
            className="flex w-full shrink-0 flex-col gap-2 rounded-ui-card border border-ui-card-border bg-ground p-2 @3xl:w-(--container-place-side)"
          >
            <h3 className="px-1 text-meta font-semibold text-ink">
              {fillCopy(copy.map.unplaced, { count: unplaced.length })}
            </h3>
            <ul className="flex flex-col gap-1">
              {unplaced.map((item) => {
                const id = set.keyOf(item);
                return (
                  <li key={id} className="flex min-w-0 items-center gap-2">
                    {set.selection === undefined ? null : (
                      <SelectBox
                        checked={set.selection.has(id)}
                        onChange={() => set.selection?.toggle(id)}
                        label={fillCopy(copy.selection.named, { name: labelOf(item) })}
                      />
                    )}
                    <button
                      type="button"
                      draggable={onMove !== undefined}
                      className="hit-target flex min-w-0 flex-1 items-center rounded-control px-1 py-1 text-left text-meta text-ink hover:bg-ink/4"
                      onClick={() => {
                        if (dragMoved.current) return;
                        setPicked(id);
                        set.press?.(item);
                      }}
                      onFocus={() => setPicked(id)}
                      onPointerDown={(event) => {
                        dragId.current = id;
                        dragMoved.current = false;
                        setPicked(id);
                        event.currentTarget.setPointerCapture(event.pointerId);
                      }}
                      onPointerMove={(event) => {
                        if (dragId.current !== id) return;
                        if (event.buttons === 0) return;
                        dragMoved.current = true;
                      }}
                      onDragStart={(event) => {
                        event.dataTransfer.setData("text/plain", id);
                        dragId.current = id;
                        dragMoved.current = true;
                        setPicked(id);
                      }}
                    >
                      {labelOf(item)}
                    </button>
                  </li>
                );
              })}
            </ul>
            {onMove && <p className="px-1 text-micro text-muted">{copy.map.dragHint}</p>}
          </aside>
        )}
      </div>
    </div>
  );
}
