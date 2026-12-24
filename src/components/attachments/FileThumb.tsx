"use client";

import {
  type AttachmentFile,
  type AttachmentKind,
  fileExtension,
} from "@sincpro/web-ui/components/attachments/files";
import {
  File,
  FileHeadphone,
  FileImage,
  FilePlay,
  FileSpreadsheet,
  FileText,
  FileType,
  type LucideIcon,
  Play,
} from "lucide-react";
import { useState } from "react";

/* ==================================================================== *
 *  FILE THUMB — what a file is, at the size of a row: shared by the record's list
 *  (`Attachments`) and the files inside a message or a section (`FileList`), so a PDF looks
 *  the same wherever it appears.
 * ==================================================================== */

const KIND_ICON: Record<AttachmentKind, LucideIcon> = {
  image: FileImage,
  video: FilePlay,
  audio: FileHeadphone,
  pdf: FileText,
  sheet: FileSpreadsheet,
  doc: FileType,
  other: File,
};

/** The picture that stands for a file: an image is its own, a video has one only when the
 *  server made it — the video itself is not a picture, and asking for it downloads it. */
export function pictureOf(file: AttachmentFile, kind: AttachmentKind): string | undefined {
  if (file.status === "failed") return undefined;
  if (kind === "image") return file.thumbnail ?? file.url;
  if (kind === "video" && file.thumbnail !== file.url) return file.thumbnail;
  return undefined;
}

/**
 * The picture of a file, or what stands for it when the browser cannot draw it.
 *
 * Context: a phone saves its photos as HEIC, and no browser but Safari draws one: the list
 * showed the torn-paper icon of a broken image, which says «this file is lost» about a file
 * that is fine. The kind's icon says the truth — it is a photo — and the download works.
 */
export function FilePicture({
  src,
  className,
  children,
}: {
  src: string | undefined;
  className: string;
  /** What is drawn without a picture: the kind's icon. */
  children: React.ReactNode;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  if (src === undefined || broken === src) return <>{children}</>;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      /* One drawn by the server may have failed before React was listening. */
      ref={(image) => {
        if (image !== null && image.complete && image.naturalWidth === 0) setBroken(src);
      }}
      onError={() => setBroken(src)}
      className={className}
    />
  );
}

/** The mark over the still of a video: without it a video and a photo look the same. */
export function PlayMark({ size = "sm" }: { size?: "sm" | "lg" }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <span
        className={`flex items-center justify-center rounded-pill bg-scrim/70 text-chrome-ink ${size === "lg" ? "size-14" : "size-6"}`}
      >
        <Play className={size === "lg" ? "size-7" : "size-3"} fill="currentColor" />
      </span>
    </span>
  );
}

/** The type, at the size of a row: the image itself when there is one, otherwise the icon
 *  of its kind over its extension. The extension is written because several of the icons are a
 *  page with lines on it — «PDF» and «DOCX» are what tell them apart, and a word is never a
 *  colour that only some people see.
 *
 *  `sm` is the icon alone, for a line of text (a list of a release's assets): the name next
 *  to it already ends in its extension. `lg` fills the tile it is in (`Attachments layout="grid"`). */
export function FileThumb({
  file,
  kind,
  size = "md",
}: {
  file: AttachmentFile;
  kind: AttachmentKind;
  size?: "sm" | "md" | "lg";
}) {
  const Icon = KIND_ICON[kind];
  if (size === "sm") {
    return (
      <Icon
        aria-hidden
        className="size-(--size-icon-md) shrink-0 text-muted"
        strokeWidth={1.75}
      />
    );
  }
  const picture = pictureOf(file, kind);
  const extension = fileExtension(file.name).slice(0, 4);
  return (
    /* Decorative: the name next to it says which file it is, and the image's `alt` would
       say it twice. */
    <span
      aria-hidden
      className={`relative flex shrink-0 flex-col items-center justify-center overflow-clip bg-ink/4 text-muted ${
        size === "lg"
          ? "aspect-(--aspect-tile) w-full gap-1.5"
          : "size-(--size-control-lg) gap-0.5 rounded-control border border-line"
      }`}
    >
      <FilePicture src={picture} className="size-full object-cover">
        <Icon
          className={size === "lg" ? "size-8" : "size-(--size-icon-md)"}
          strokeWidth={size === "lg" ? 1.5 : 1.75}
        />
        {extension === "" ? null : (
          <span className="text-micro leading-none font-medium uppercase">{extension}</span>
        )}
      </FilePicture>
      {kind === "video" && picture !== undefined ? (
        <PlayMark size={size === "lg" ? "lg" : "sm"} />
      ) : null}
    </span>
  );
}
