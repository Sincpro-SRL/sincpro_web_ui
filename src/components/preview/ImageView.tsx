"use client";

import {
  fitScale,
  MAX_SCALE,
  MIN_SCALE,
  type Quarter,
  quarter,
  stepScale,
  turned,
} from "@sincpro/web-ui/components/preview/zoom";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useShortcutGroup } from "@sincpro/web-ui/foundations/shortcut";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { IconButton, IconLink } from "@sincpro/web-ui/primitives/button/Button";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { Toolbar, ToolbarSeparator } from "@sincpro/web-ui/primitives/toolbar/Toolbar";
import {
  createLucideIcon,
  ExternalLink,
  Maximize,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  IMAGE VIEW — a photo that is READ: turned, brought closer, moved.
 *
 *  Context: in an ERP a photo is rarely looked at; it is read. The invoice somebody
 *  photographed on the counter arrives on its side, and the serial number of the pump is a
 *  corner of a photo of the whole pump. The preview had «fit» and «actual size»: the number was
 *  read by tilting the head. So a photo gets the bar a PDF already had — closer, further, whole,
 *  its real size, a quarter turn — and once it is larger than its pane it is dragged, the way
 *  every map is.
 *
 *  The turn is of the VIEW: the file is not touched. Turning the file is the backend's, and it
 *  changes what everybody sees.
 *
 *  ── From the keyboard ───────────────────────────────────────────────
 *
 *  `+` and `−` bring it closer and further, `0` shows it whole, `R` turns it; the arrows scroll
 *  the pane, which takes the focus. A double click goes between whole and its real size.
 *
 *  A photo the browser cannot draw (HEIC, outside Safari) says so: the download is above.
 * ==================================================================== */

/* «1:1», as every image viewer writes it: the brackets Lucide has for it are those of «whole». */
const ActualSize = createLucideIcon("actual-size", [
  ["path", { d: "M5 8.5 7.5 7v10", key: "one" }],
  ["path", { d: "M12 10h.01", key: "upper-dot" }],
  ["path", { d: "M12 15h.01", key: "lower-dot" }],
  ["path", { d: "M16 8.5 18.5 7v10", key: "other-one" }],
]);

/* A drawing carries programs, and opened by itself it runs them with the application's address:
   what somebody attached would act as the person who looks at it. In an `<img>` it runs nothing. */
const isDrawing = (src: string, name: string, type?: string) =>
  type?.startsWith("image/svg") === true ||
  /\.svgz?$/i.test(name) ||
  /\.svgz?($|[?#])|^data:image\/svg/i.test(src);

export function ImageView({ src, name, type }: { src: string; name: string; type?: string }) {
  const copy = useUiCopy();
  const frame = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const held = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [pane, setPane] = useState({ width: 0, height: 0 });
  /* `null` is «whole»: it follows the pane as it changes size. */
  const [custom, setCustom] = useState<number | null>(null);
  const [turn, setTurn] = useState<Quarter>(0);
  const [broken, setBroken] = useState(false);
  const drawing = isDrawing(src, name, type);

  useEffect(() => {
    const element = frame.current;
    if (element === null) return;
    const read = () => setPane({ width: element.clientWidth, height: element.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /* A drawing (SVG) may say no size of its own: the one it takes is its size. */
  const measure = (image: HTMLImageElement) =>
    setBox({
      width: image.naturalWidth || image.clientWidth || 1,
      height: image.naturalHeight || image.clientHeight || 1,
    });

  /* Another photo starts whole and straight: the turn belonged to the one before. One that
     arrived —or failed— before React was listening (a page drawn on the server) is known here. */
  useEffect(() => {
    setCustom(null);
    setTurn(0);
    const image = picture.current;
    const arrived = image !== null && image.complete;
    setBroken(arrived && image.naturalWidth === 0 && !drawing);
    if (arrived && image.naturalWidth > 0) measure(image);
    else setBox(null);
  }, [src, drawing]);

  const whole = box === null ? 1 : fitScale(turned(box, turn), pane);
  const scale = custom ?? whole;
  const room = box === null ? null : turned(box, turn);
  const larger =
    room !== null &&
    (room.width * scale > pane.width + 1 || room.height * scale > pane.height + 1);

  const zoom = (direction: 1 | -1) => setCustom(stepScale(scale, direction));
  const rotate = () => setTurn((current) => quarter(current + 90));

  useShortcutGroup({
    title: copy.shortcuts.photo,
    shortcuts: [
      { label: copy.preview.zoomIn, keys: "+" },
      { label: copy.preview.zoomOut, keys: "-" },
      { label: copy.preview.fit, keys: "0" },
      { label: copy.preview.rotate, keys: "R" },
    ],
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const doing: Record<string, () => void> = {
      "+": () => zoom(1),
      "=": () => zoom(1),
      "-": () => zoom(-1),
      _: () => zoom(-1),
      "0": () => setCustom(null),
      r: rotate,
      R: rotate,
    };
    const act = doing[event.key];
    if (act === undefined) return;
    event.preventDefault();
    act();
  };

  /* A finger scrolls the pane by itself; only a mouse needs to be taught to drag it. */
  const grab = (event: ReactPointerEvent<HTMLDivElement>) => {
    const element = frame.current;
    if (element === null || !larger || event.button !== 0 || event.pointerType === "touch") {
      return;
    }
    held.current = {
      x: event.clientX,
      y: event.clientY,
      left: element.scrollLeft,
      top: element.scrollTop,
    };
    element.setPointerCapture(event.pointerId);
  };
  const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const element = frame.current;
    const from = held.current;
    if (element === null || from === null) return;
    element.scrollLeft = from.left - (event.clientX - from.x);
    element.scrollTop = from.top - (event.clientY - from.y);
  };
  const drop = () => {
    held.current = null;
  };

  if (broken) return <Empty sentence={copy.preview.unsupported} />;

  return (
    <div
      data-ui="file-preview.image"
      className="flex size-full min-h-0 flex-col"
      onKeyDown={onKeyDown}
    >
      <div className="border-b border-line bg-surface px-2 py-1.5">
        <Toolbar label={copy.preview.imageTools}>
          <IconButton
            icon={ZoomOut}
            label={copy.preview.zoomOut}
            disabled={box === null || scale <= MIN_SCALE + 0.001}
            onClick={() => zoom(-1)}
          />
          <span
            className="min-w-12 text-center text-meta text-ink tabular-nums"
            aria-live="polite"
          >
            {box === null
              ? "…"
              : fillCopy(copy.preview.zoom, { percent: String(Math.round(scale * 100)) })}
          </span>
          <IconButton
            icon={ZoomIn}
            label={copy.preview.zoomIn}
            disabled={box === null || scale >= MAX_SCALE - 0.001}
            onClick={() => zoom(1)}
          />
          <ToolbarSeparator />
          <IconButton
            icon={Maximize}
            label={copy.preview.fit}
            aria-pressed={custom === null}
            onClick={() => setCustom(null)}
          />
          <IconButton
            icon={ActualSize}
            label={copy.preview.actualSize}
            aria-pressed={custom === 1}
            onClick={() => setCustom(1)}
          />
          <ToolbarSeparator />
          <IconButton icon={RotateCw} label={copy.preview.rotate} onClick={rotate} />
          {drawing ? null : (
            <IconLink
              icon={ExternalLink}
              label={copy.preview.open}
              href={src}
              target="_blank"
              rel="noopener noreferrer"
            />
          )}
        </Toolbar>
      </div>
      {/* A scrollable region is reachable by keyboard (axe): the arrows move the photo. */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={frame}
          tabIndex={0}
          role="group"
          aria-label={copy.preview.label}
          onPointerDown={grab}
          onPointerMove={drag}
          onPointerUp={drop}
          onPointerCancel={drop}
          onDoubleClick={() => setCustom(custom === null ? 1 : null)}
          className={mergeClasses(
            "peer flex size-full overflow-auto bg-ground outline-0",
            larger && "cursor-grab active:cursor-grabbing",
          )}
        >
          {/* The room it takes once turned; the photo turns around its middle. `m-auto` and not
            `justify-center`: a centred box larger than its pane cannot be scrolled to its left. */}
          <span
            data-ui="file-preview.image-room"
            data-turn={turn}
            className="relative m-auto block shrink-0"
            style={
              room === null
                ? undefined
                : { width: room.width * scale, height: room.height * scale }
            }
          >
            <img
              ref={picture}
              src={src}
              alt={name}
              draggable={false}
              onLoad={(event) => measure(event.currentTarget)}
              onError={() => setBroken(true)}
              className={
                room === null
                  ? "max-h-full max-w-full object-contain opacity-0 select-none"
                  : "absolute top-1/2 left-1/2 max-w-none select-none"
              }
              style={
                box === null
                  ? undefined
                  : {
                      width: box.width * scale,
                      height: box.height * scale,
                      transform: `translate(-50%, -50%) rotate(${turn}deg)`,
                    }
              }
            />
          </span>
        </div>
        {/* The ring over the photo and not under it: a photo as wide as its pane covered it. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-primary"
        />
      </div>
    </div>
  );
}
