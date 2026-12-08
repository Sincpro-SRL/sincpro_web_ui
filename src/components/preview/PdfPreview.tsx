"use client";

import "react-pdf/src/Page/AnnotationLayer.css";
import "react-pdf/src/Page/TextLayer.css";

import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { IconButton, IconLink } from "@sincpro/web-ui/primitives/button/Button";
import { Failed } from "@sincpro/web-ui/primitives/notice/Notice";
import { Toolbar, ToolbarSeparator } from "@sincpro/web-ui/primitives/toolbar/Toolbar";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCw,
  Scan,
  UnfoldHorizontal,
  UnfoldVertical,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";

/* ==================================================================== *
 *  THE PDF RENDERER — pdf.js through react-pdf, loaded on demand.
 *
 *  Context: pdf.js is about a megabyte of code, and most screens never open a
 *  PDF. So this module is NOT part of the package's main entry: `FilePreview`
 *  loads it with `lazy()`, the bundler splits it into its own chunk, and the
 *  chunk arrives only when a person opens a PDF. The tests in Node never import
 *  it (pdf.js expects a browser).
 *
 *  ── The worker runs off the page ────────────────────────────────────
 *
 *  Parsing a PDF is heavy, so pdf.js does it in a Web Worker. The default
 *  worker is resolved from this package's own dependency, which a modern
 *  bundler (Vite, webpack 5) copies with the chunk. An application that
 *  serves the worker from its own origin or a CDN passes `workerUrl`.
 *
 *  ── Reading, not only flipping ──────────────────────────────────────
 *
 *  A receipt is opened to copy a number or follow a link, and to see a page
 *  that does not fit the pane. The text layer and the annotation layer are on
 *  (their stylesheets come with this module, not with the tokens). The bar
 *  above is one toolbar: pages, zoom, fit to the pane, a quarter turn, and
 *  open in a tab — the browser's own viewer still prints and searches.
 * ==================================================================== */

const DEFAULT_WORKER = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

/** 100% is the PDF's own point size. Below a quarter the glyphs stop being letters. */
const MIN_SCALE = 0.25;
const MAX_SCALE = 4;
/** The sheet's border is drawn outside the canvas, so a fit that ignores it overflows by 2px
 *  and grows a scrollbar. */
const SHEET_EDGE = 2;
/** Stops a reader actually uses, so a click lands on a round percentage. */
const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

type FitMode = "width" | "page" | "custom";
type Quarter = 0 | 90 | 180 | 270;

/** The page's media box, unrotated, plus the rotation stored in the file. */
type PageBox = { width: number; height: number; rotate: number };

type LoadedPage = { view: ArrayLike<number>; rotate: number };

export type PdfPreviewProps = {
  /** Where the PDF downloads from. Same origin, or a CORS-enabled host. */
  url: string;
  /** The pdf.js worker. Absent = the one shipped with the dependency. */
  workerUrl?: string;
};

const quarter = (degrees: number): Quarter => {
  const turn = ((degrees % 360) + 360) % 360;
  if (turn === 90 || turn === 180 || turn === 270) return turn;
  return 0;
};

const readBox = (page: LoadedPage): PageBox => {
  const x1 = page.view[0] ?? 0;
  const y1 = page.view[1] ?? 0;
  const x2 = page.view[2] ?? 0;
  const y2 = page.view[3] ?? 0;
  return { width: x2 - x1, height: y2 - y1, rotate: page.rotate };
};

/** How the page sits once the file's rotation and the reader's turn are both applied. */
const oriented = (box: PageBox, extra: number) => {
  const rotation = quarter(box.rotate + extra);
  const swap = rotation === 90 || rotation === 270;
  return {
    rotation,
    width: swap ? box.height : box.width,
    height: swap ? box.width : box.height,
  };
};

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** The next round stop above or below the scale on screen. */
const stepScale = (current: number, direction: 1 | -1) => {
  if (direction > 0) return ZOOM_STEPS.find((step) => step > current + 0.02) ?? MAX_SCALE;
  return [...ZOOM_STEPS].reverse().find((step) => step < current - 0.02) ?? MIN_SCALE;
};

export default function PdfPreview({ url, workerUrl }: PdfPreviewProps) {
  const copy = useUiCopy();
  /* The worker is a global of pdf.js: setting it again to the same value is a no-op. */
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl ?? DEFAULT_WORKER;

  const frame = useRef<HTMLDivElement>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [failure, setFailure] = useState<string | null>(null);
  const [size, setSize] = useState<PageBox | null>(null);
  const [pane, setPane] = useState({ w: 0, h: 0 });
  const [fit, setFit] = useState<FitMode>("width");
  const [custom, setCustom] = useState(1);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const read = () => {
      const style = getComputedStyle(el);
      const padX =
        Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
      const padY =
        Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
      setPane({
        w: Math.max(0, el.clientWidth - padX),
        h: Math.max(0, el.clientHeight - padY),
      });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const remember = (loaded: LoadedPage) => {
    const next = readBox(loaded);
    setSize((prev) =>
      prev &&
      prev.width === next.width &&
      prev.height === next.height &&
      prev.rotate === next.rotate
        ? prev
        : next,
    );
  };

  const vis = size === null ? null : oriented(size, turn);
  const scale = (() => {
    if (vis === null || vis.width < 1 || vis.height < 1 || pane.w < 8) return null;
    const roomW = Math.max(1, pane.w - SHEET_EDGE);
    const roomH = Math.max(1, pane.h - SHEET_EDGE);
    const byWidth = roomW / vis.width;
    /* A pane with no height of its own cannot "fit the page": it would chase its own content. */
    const byPage = pane.h >= 48 ? Math.min(byWidth, roomH / vis.height) : byWidth;
    const raw = fit === "width" ? byWidth : fit === "page" ? byPage : custom;
    return clampScale(raw);
  })();

  const zoom = (direction: 1 | -1) => {
    if (scale === null) return;
    setCustom(stepScale(scale, direction));
    setFit("custom");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoom(1);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoom(-1);
    }
  };

  if (failure !== null) {
    return (
      <Failed
        heading={copy.preview.failed}
        sentence={copy.preview.unsupported}
        detail={failure}
      />
    );
  }

  const percent = scale === null ? null : String(Math.round(scale * 100));
  const atMin = scale !== null && scale <= MIN_SCALE + 0.001;
  const atMax = scale !== null && scale >= MAX_SCALE - 0.001;

  return (
    <div
      data-ui="file-preview.pdf"
      className="flex h-full min-h-0 w-full flex-col"
      onKeyDown={onKeyDown}
    >
      <div className="border-b border-line bg-surface px-2 py-1.5">
        <Toolbar label={copy.preview.tools}>
          <IconButton
            icon={ChevronLeft}
            label={copy.preview.previousPage}
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          />
          <span
            className="min-w-28 text-center text-meta text-muted tabular-nums"
            aria-live="polite"
          >
            {fillCopy(copy.preview.page, { page: String(page), total: String(total) })}
          </span>
          <IconButton
            icon={ChevronRight}
            label={copy.preview.nextPage}
            disabled={total === 0 || page >= total}
            onClick={() => setPage((current) => Math.min(total, current + 1))}
          />
          <ToolbarSeparator />
          <IconButton
            icon={ZoomOut}
            label={copy.preview.zoomOut}
            disabled={scale === null || atMin}
            onClick={() => zoom(-1)}
          />
          <span
            className="min-w-12 text-center text-meta text-ink tabular-nums"
            aria-live="polite"
          >
            {percent === null ? "…" : fillCopy(copy.preview.zoom, { percent })}
          </span>
          <IconButton
            icon={ZoomIn}
            label={copy.preview.zoomIn}
            disabled={scale === null || atMax}
            onClick={() => zoom(1)}
          />
          <ToolbarSeparator />
          <IconButton
            icon={UnfoldHorizontal}
            label={copy.preview.fitWidth}
            aria-pressed={fit === "width"}
            onClick={() => setFit("width")}
          />
          <IconButton
            icon={UnfoldVertical}
            label={copy.preview.fitPage}
            aria-pressed={fit === "page"}
            onClick={() => setFit("page")}
          />
          <IconButton
            icon={Scan}
            label={copy.preview.actualSize}
            aria-pressed={fit === "custom" && Math.abs(custom - 1) < 0.02}
            onClick={() => {
              setCustom(1);
              setFit("custom");
            }}
          />
          <ToolbarSeparator />
          <IconButton
            icon={RotateCw}
            label={copy.preview.rotate}
            onClick={() => setTurn((current) => quarter(current + 90))}
          />
          <IconLink
            icon={ExternalLink}
            label={copy.preview.open}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          />
        </Toolbar>
      </div>
      {/* A scrollable region is reachable by keyboard (axe): the arrows scroll the page. */}
      <div
        ref={frame}
        tabIndex={0}
        aria-label={copy.preview.label}
        className="min-h-0 flex-1 overflow-auto bg-ground p-4 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <div className="flex min-h-full w-full justify-center">
          <Document
            file={url}
            loading={<p className="text-meta text-muted">{copy.preview.loading}</p>}
            onLoadSuccess={(pdf) => {
              setTotal(pdf.numPages);
              setPage(1);
              void pdf.getPage(1).then((loaded) => remember(loaded));
            }}
            onLoadError={(error) => setFailure(error.message)}
            onSourceError={(error) => setFailure(error.message)}
          >
            {scale === null || vis === null ? (
              <p className="text-meta text-muted">{copy.preview.loading}</p>
            ) : (
              <Page
                pageNumber={page}
                scale={scale}
                rotate={vis.rotation}
                onLoadSuccess={(loaded) => remember(loaded)}
                renderTextLayer
                renderAnnotationLayer
                className="overflow-hidden rounded-control border border-line bg-surface shadow-sm"
              />
            )}
          </Document>
        </div>
      </div>
    </div>
  );
}
