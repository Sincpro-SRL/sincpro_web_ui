import { attachmentKind, fileExtension } from "@sincpro/web-ui/components/attachments/files";

/* Without `"use client"`, apart from `FilePreview.tsx` (which draws the file, and loads a PDF
   viewer to do it): a server component that decides how a file will be shown reads this. */

const TEXT_EXTENSIONS = new Set(["txt", "csv", "json", "log", "xml", "yaml", "yml"]);
const MARKDOWN_EXTENSIONS = new Set(["md", "markdown"]);
/* What a browser plays with its own element. `ogg` is audio unless the server says video. */
const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "webm", "ogv", "mov"]);
const AUDIO_EXTENSIONS = new Set(["mp3", "m4a", "aac", "wav", "oga", "ogg", "opus", "flac"]);

/** The three Office families a preview names apart — the icon and the word say which. */
export type OfficeKind = "doc" | "sheet" | "slides";

const OFFICE_EXTENSIONS: Readonly<Record<string, OfficeKind>> = {
  doc: "doc",
  docx: "doc",
  odt: "doc",
  rtf: "doc",
  xls: "sheet",
  xlsx: "sheet",
  xlsm: "sheet",
  ods: "sheet",
  ppt: "slides",
  pptx: "slides",
  pps: "slides",
  ppsx: "slides",
  odp: "slides",
};

/**
 * The renderer for a file. Pure, so the choice is tested without a browser.
 *
 * Context: `video` and `audio` are the browser's own players (`<video>`, `<audio>`, their
 * controls), and `office` is a document only its program draws honestly — a card that says
 * which one it is and opens or downloads it. A CSV stays `text`: it is read, not opened.
 */
export type PreviewKind =
  "image" | "pdf" | "markdown" | "text" | "video" | "audio" | "office" | "other";

/** Which Office family a file is — `undefined` when it is none. */
export function officeKind(name: string, type?: string): OfficeKind | undefined {
  const mime = (type ?? "").toLowerCase();
  if (mime.includes("presentation") || mime.includes("ms-powerpoint")) return "slides";
  if (mime.includes("spreadsheet") || mime.includes("ms-excel")) return "sheet";
  if (
    mime.includes("wordprocessing") ||
    mime.includes("msword") ||
    mime.includes("opendocument.text")
  ) {
    return "doc";
  }
  return OFFICE_EXTENSIONS[fileExtension(name)];
}

export function previewKind(name: string, type?: string): PreviewKind {
  const kind = attachmentKind(name, type);
  if (kind === "image" || kind === "pdf") return kind;
  const mime = (type ?? "").toLowerCase();
  const extension = fileExtension(name).toLowerCase();
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (MARKDOWN_EXTENSIONS.has(extension)) return "markdown";
  if (TEXT_EXTENSIONS.has(extension) || mime.startsWith("text/")) return "text";
  if (VIDEO_EXTENSIONS.has(extension)) return "video";
  if (AUDIO_EXTENSIONS.has(extension)) return "audio";
  if (officeKind(name, type) !== undefined) return "office";
  return "other";
}
