"use client";

import { formatFileSize } from "@sincpro/web-ui/components/attachments/files";
import type { MediaPlayerProps } from "@sincpro/web-ui/components/media/MediaPlayer";
import { usePlaysAlone } from "@sincpro/web-ui/components/media/onePlaying";
import { ImageView } from "@sincpro/web-ui/components/preview/ImageView";
import {
  type OfficeKind,
  officeKind,
  type PreviewKind,
  previewKind,
} from "@sincpro/web-ui/components/preview/previewKind";
import { Pager } from "@sincpro/web-ui/components/record/Pager";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useShortcuts } from "@sincpro/web-ui/foundations/shortcut";
import { ButtonLink } from "@sincpro/web-ui/primitives/button/Button";
import { Dialog } from "@sincpro/web-ui/primitives/dialog/Dialog";
import { Empty, Failed, Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  type LucideIcon,
  Presentation,
} from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";

/* ==================================================================== *
 *  FILE PREVIEW — the file itself, drawn by what it is.
 *
 *  Context: `Attachments` lists a record's files and says WHERE to open one
 *  (`onOpen`); this is what the application puts there — a peek, a side panel,
 *  a modal of the composer — so the person sees the file without leaving the
 *  record. The renderer is chosen by the file's kind, and the kinds with no
 *  honest preview (a spreadsheet, a Word file) say so and keep the download.
 *
 *  ── Each renderer costs only when it is used ────────────────────────
 *
 *      image     read like a page: closer, whole, real size, a quarter turn (ImageView)
 *      pdf       pdf.js, loaded on demand: pages, zoom, fit, rotate (PdfPreview)
 *      markdown  streamdown, sanitized (Markdown)
 *      text      the text in mono, up to a limit (a log can be gigabytes)
 *      video     the browser's own <video>, its controls, a poster if any
 *      audio     the browser's own <audio>, its controls
 *                …both with their moments and their transcript beside them, when the
 *                file has any (`MediaPlayer`)
 *      office    a card with the icon of its family and «Abrir» — Word,
 *                Excel and PowerPoint are drawn honestly only by their program
 *      other     the icon's name and the download — no preview pretended
 *
 *  ── The download is always there ────────────────────────────────────
 *
 *  Whatever can or cannot be drawn, the file can be taken: a real `<a
 *  download>`, the same one the list uses, so the browser's own download
 *  manager keeps a large file out of the tab's memory.
 * ==================================================================== */

/** The PDF renderer is its own chunk: pdf.js is not in the main bundle. */
const PdfPreview = lazy(() => import("@sincpro/web-ui/components/preview/PdfPreview"));

/** streamdown is ~160 KB gzipped: a preview of an image or a PDF does not pay for it. */
const MarkdownView = lazy(() =>
  import("@sincpro/web-ui/primitives/value/Markdown").then((m) => ({ default: m.Markdown })),
);

/** The moments and the transcript of a recording: only what has them pays for them. */
const MediaPlayer = lazy(() =>
  import("@sincpro/web-ui/components/media/MediaPlayer").then((module) => ({
    default: module.MediaPlayer,
  })),
);

/** A text preview larger than this is not read into the tab: download instead. */
const MAX_TEXT_BYTES = 1_000_000;

/* Which renderer a file takes is plain (`previewKind.ts`), without the directive, so a server
   component reads it; re-exported so every path that read it here keeps reading it. */
export type { OfficeKind, PreviewKind };
export { officeKind, previewKind };

export type PreviewFile = {
  /** The file name as saved: it picks the kind together with `type`. */
  name: string;
  /** Where the file downloads from. */
  url: string;
  /** The MIME type, when the server knows it. */
  type?: string;
  /** In bytes. Written for the locale in the header. */
  size?: number;
  /** A video's still, shown before it plays — the server's thumbnail. */
  poster?: string;
  /** Of a recording: the minutes somebody named, what was said, the subtitles. Any of them draws
   *  `MediaPlayer` instead of the bare player. */
  moments?: MediaPlayerProps["moments"];
  transcript?: MediaPlayerProps["transcript"];
  transcriptBy?: MediaPlayerProps["transcriptBy"];
  captions?: MediaPlayerProps["captions"];
};

/** A file asked for from a list, a field or a cell: a record's attachment (`AttachmentFile`) as
 *  it comes, or one with its preview's own (`PreviewFile`). Without a `url` there is nothing to
 *  draw nor to download, and the preview says so; its `thumbnail` is the still of a video. Its
 *  `id` tells it from another with the same address. */
export type OpenedFile = Omit<PreviewFile, "url"> & {
  id?: string;
  url?: string;
  thumbnail?: string;
};

export type FilePreviewProps = {
  file: OpenedFile;
  /** The pdf.js worker, when the application serves it itself. */
  pdfWorkerUrl?: string;
  /** On a recording: «Anotar en 0:42» (`MediaPlayer onAddMoment`). */
  onAddMoment?: MediaPlayerProps["onAddMoment"];
  onRemoveMoment?: MediaPlayerProps["onRemoveMoment"];
};

/** What a file is, under its name: «PDF · 1,2 MB». */
function useFileKind(file: OpenedFile): string {
  const copy = useUiCopy();
  const size = file.size === undefined ? "" : ` · ${formatFileSize(file.size, copy.locale)}`;
  return `${copy.preview.kind[previewKind(file.name, file.type)]}${size}`;
}

function DownloadFile({ file }: { file: OpenedFile }) {
  const copy = useUiCopy();
  if (file.url === undefined) return null;
  return (
    <ButtonLink
      href={file.url}
      download={file.name}
      role="secondary"
      size="sm"
      icon={Download}
    >
      {copy.preview.download}
    </ButtonLink>
  );
}

export function FilePreview(props: FilePreviewProps) {
  const { file } = props;
  const kind = useFileKind(file);
  return (
    <section aria-label={file.name} className="flex h-full min-h-0 flex-col gap-4">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-medium text-ink">{file.name}</p>
          <p className="text-meta text-muted">{kind}</p>
        </div>
        <DownloadFile file={file} />
      </header>
      <Sheet {...props} />
    </section>
  );
}

/**
 * A file looked at over the page, and the page still there when it closes.
 *
 *     const [open, setOpen] = useState<AttachmentFile | null>(null);
 *     <Attachments files={files} onOpen={setOpen} />
 *     <FilePreviewDialog file={open} files={files} onOpen={setOpen} onClose={() => setOpen(null)} />
 *
 * Context: a list, a field and a cell say WHICH file was asked for (`onOpen`) and left the where
 * to the application — and every application wrote the same window: the name on top, the file at
 * a size that can be read, the download. A workspace with a panel to spare still opens it beside
 * the record with `FilePreview`.
 *
 * With `files` it goes from one to the next without closing: the ten papers of an import, the
 * photos of a delivery — «3 / 10», the arrows, Alt+P and Alt+N. It stops at the last one: who
 * checks papers has to know there are no more.
 */
export function FilePreviewDialog<File extends OpenedFile = OpenedFile>({
  file,
  files,
  onOpen,
  onClose,
  ...rest
}: Omit<FilePreviewProps, "file"> & {
  /** The one being looked at; `null`: none, and the window is closed. */
  file: File | null;
  /** The ones it is among, in their order: the same list its name was pressed in. One still on
   *  its way, with nothing to see yet, is passed over. */
  files?: readonly File[];
  /** Another one was asked for from the window: the list's own `onOpen`. */
  onOpen?: (file: File) => void;
  onClose: () => void;
}) {
  /* The one it was: the window leaves with its file in it, not empty. */
  const [last, setLast] = useState(file);
  if (file !== null && file !== last) setLast(file);
  const shown = file ?? last;
  if (shown === null) return null;
  const seen = files?.filter((one) => one.url !== undefined) ?? [];
  const at = placeOf(shown, seen);
  const steps =
    onOpen === undefined || at < 0 || seen.length < 2
      ? undefined
      : {
          at,
          total: seen.length,
          /* While the window leaves, its keys are still bound: they would open it again. */
          go: (to: number) => {
            if (file !== null) onOpen(seen[to]!);
          },
        };
  return (
    <PreviewWindow
      {...rest}
      file={shown}
      steps={steps}
      open={file !== null}
      onClose={onClose}
    />
  );
}

/** Where a file is in a list made again on each render: itself, else the one with its id. By its
 *  address only without one: the same photo given twice is two files, and the arrow went back to
 *  the first for ever. */
function placeOf(file: OpenedFile, files: readonly OpenedFile[]): number {
  const at = files.indexOf(file);
  if (at >= 0) return at;
  return files.findIndex((one) =>
    file.id === undefined ? one.url === file.url : one.id === file.id,
  );
}

type Steps = { at: number; total: number; go: (to: number) => void };

/** Where it is among them, and the way to the next. The arrows too, unless they move what is
 *  under them: a recording, a photo brought closer. */
function FileSteps({ name, at, total, go }: Steps & { name: string }) {
  const copy = useUiCopy();
  useShortcuts([
    { keys: "ArrowLeft", run: () => go(at - 1), enabled: at > 0 },
    { keys: "ArrowRight", run: () => go(at + 1), enabled: at < total - 1 },
  ]);
  return (
    <span className="mr-auto">
      {/* The title changes and the focus stays on the arrow: which one it is now is said here. */}
      <span className="sr-only" aria-live="polite">
        {name}
      </span>
      <Pager
        index={at + 1}
        total={total}
        onPrev={() => go(at - 1)}
        onNext={() => go(at + 1)}
        labels={{ prev: copy.preview.previousFile, next: copy.preview.nextFile }}
      />
    </span>
  );
}

function PreviewWindow({
  file,
  steps,
  open,
  onClose,
  ...rest
}: FilePreviewProps & { steps?: Steps; open: boolean; onClose: () => void }) {
  const kind = file.url === undefined ? "other" : previewKind(file.name, file.type);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      width="lg"
      title={file.name}
      subtitle={useFileKind(file)}
      footer={
        file.url === undefined ? undefined : (
          <>
            {steps === undefined ? null : <FileSteps {...steps} name={file.name} />}
            <DownloadFile file={file} />
          </>
        )
      }
    >
      {/* A recording and a file with no preview take what they need; a page is read at one size. */}
      <div
        className={`flex min-h-0 flex-col ${
          kind === "audio" || kind === "office" || kind === "other"
            ? ""
            : "h-(--size-preview)"
        }`}
      >
        <Sheet {...rest} file={file} />
      </div>
    </Dialog>
  );
}

/** The file on its ground. Keyed by where it is: the failure, the text, the turn or the note half
 *  written of one are not the next one's. */
function Sheet({ file: { id, url, thumbnail, ...about }, ...rest }: FilePreviewProps) {
  if (url === undefined) return <Unsupported />;
  return (
    <DrawnFile
      key={`${id ?? ""} ${url}`}
      {...rest}
      file={{ poster: thumbnail, ...about, url }}
    />
  );
}

function DrawnFile({
  file,
  pdfWorkerUrl,
  onAddMoment,
  onRemoveMoment,
}: Omit<FilePreviewProps, "file"> & { file: PreviewFile }) {
  const copy = useUiCopy();
  const kind = previewKind(file.name, file.type);
  return (
    <div
      className={
        kind === "pdf" || kind === "image"
          ? "flex min-h-0 flex-1 flex-col overflow-hidden rounded-control bg-ground"
          : "flex min-h-0 flex-1 justify-center overflow-auto rounded-control bg-ground p-5"
      }
    >
      {(kind === "video" || kind === "audio") &&
      (onAddMoment !== undefined || worked(file)) ? (
        <Suspense fallback={<Skeleton rows={3} label={copy.preview.loading} />}>
          <MediaPlayer
            src={file.url}
            name={file.name}
            kind={kind}
            poster={file.poster}
            moments={file.moments}
            transcript={file.transcript}
            transcriptBy={file.transcriptBy}
            captions={file.captions}
            onAddMoment={onAddMoment}
            onRemoveMoment={onRemoveMoment}
          />
        </Suspense>
      ) : (
        <Body kind={kind} file={file} pdfWorkerUrl={pdfWorkerUrl} />
      )}
    </div>
  );
}

/** Whether a recording has something beside it. */
const worked = (file: PreviewFile) =>
  (file.moments?.length ?? 0) > 0 ||
  (file.transcript?.length ?? 0) > 0 ||
  (file.captions?.length ?? 0) > 0;

function Body({
  kind,
  file,
  pdfWorkerUrl,
}: {
  kind: PreviewKind;
  file: PreviewFile;
  pdfWorkerUrl?: string;
}) {
  const copy = useUiCopy();
  if (kind === "image") return <ImageView src={file.url} name={file.name} type={file.type} />;
  if (kind === "pdf") {
    return (
      <Suspense fallback={<Skeleton rows={3} label={copy.preview.loading} />}>
        <PdfPreview url={file.url} workerUrl={pdfWorkerUrl} />
      </Suspense>
    );
  }
  if (kind === "markdown" || kind === "text") return <TextPreview kind={kind} file={file} />;
  if (kind === "video") return <VideoPreview file={file} />;
  if (kind === "audio") return <AudioPreview file={file} />;
  if (kind === "office") return <OfficeCard file={file} />;
  return <Unsupported />;
}

/* The browser's own players: their controls are keyboard- and screen-reader-ready in every
   engine, and a hand-made bar would be one more thing to get wrong. `preload="metadata"`: the
   length and the first frame, not the whole file, until the person presses play. */
function VideoPreview({ file }: { file: PreviewFile }) {
  const copy = useUiCopy();
  const alone = usePlaysAlone<HTMLVideoElement>();
  return (
    <video
      {...alone}
      data-ui="file-preview.video"
      src={file.url}
      poster={file.poster}
      controls
      playsInline
      preload="metadata"
      aria-label={file.name}
      className="max-h-full max-w-full rounded-control bg-scrim/95"
    >
      {copy.preview.unsupported}
    </video>
  );
}

function AudioPreview({ file }: { file: PreviewFile }) {
  const copy = useUiCopy();
  const alone = usePlaysAlone<HTMLAudioElement>();
  return (
    <div className="flex w-full max-w-(--container-prose) items-center self-center">
      <audio
        {...alone}
        data-ui="file-preview.audio"
        src={file.url}
        controls
        preload="metadata"
        aria-label={file.name}
        className="w-full"
      >
        {copy.preview.unsupported}
      </audio>
    </div>
  );
}

const OFFICE_ICON: Record<OfficeKind, LucideIcon> = {
  doc: FileText,
  sheet: FileSpreadsheet,
  slides: Presentation,
};

/* An Office file has no honest drawing in a browser: a converted copy loses its formulas,
   its page breaks, its fonts. The card says WHICH program it is for — an icon and a word,
   never only a colour — and opens it in a tab of its own, where the browser hands it to its
   program or keeps it; the download stays in the header, once. */
function OfficeCard({ file }: { file: PreviewFile }) {
  const copy = useUiCopy();
  const family = officeKind(file.name, file.type) ?? "doc";
  const Icon = OFFICE_ICON[family];
  return (
    <div
      data-ui="file-preview.office"
      data-kind={family}
      className="flex max-w-(--container-short) flex-col items-center gap-3 self-center text-center"
    >
      <span className="flex size-16 items-center justify-center rounded-ui-card bg-surface text-primary shadow-raised">
        <Icon aria-hidden className="size-8" strokeWidth={1.5} />
      </span>
      <p className="text-body font-medium text-ink">{copy.preview.office[family]}</p>
      <p className="text-meta text-muted">{copy.preview.officeSentence}</p>
      <ButtonLink
        href={file.url}
        target="_blank"
        rel="noopener noreferrer"
        role="secondary"
        size="sm"
        icon={ExternalLink}
      >
        {copy.preview.open}
      </ButtonLink>
    </div>
  );
}

function TextPreview({ kind, file }: { kind: "markdown" | "text"; file: PreviewFile }) {
  const copy = useUiCopy();
  const [text, setText] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const tooLarge = file.size !== undefined && file.size > MAX_TEXT_BYTES;

  useEffect(() => {
    if (tooLarge) return;
    const controller = new AbortController();
    fetch(file.url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((body) => setText(body))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFailure(error instanceof Error ? error.message : String(error));
      });
    return () => controller.abort();
  }, [file.url, tooLarge]);

  if (tooLarge) return <Unsupported />;
  if (failure !== null) {
    return (
      <Failed
        heading={copy.preview.failed}
        sentence={copy.preview.unsupported}
        detail={failure}
      />
    );
  }
  if (text === null) return <Skeleton rows={4} label={copy.preview.loading} />;
  if (kind === "markdown") {
    return (
      <div className="w-full">
        <Suspense fallback={<Skeleton rows={4} label={copy.preview.loading} />}>
          <MarkdownView label={file.name}>{text}</MarkdownView>
        </Suspense>
      </div>
    );
  }
  return (
    <pre className="w-full font-mono text-meta leading-relaxed whitespace-pre-wrap text-ink select-text">
      {text}
    </pre>
  );
}

function Unsupported() {
  const copy = useUiCopy();
  return <Empty sentence={copy.preview.unsupported} />;
}
