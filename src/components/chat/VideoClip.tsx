"use client";

import { formatClock } from "@sincpro/web-ui/components/chat/blocks";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { embedOf } from "@sincpro/web-ui/primitives/value/richTextPolicy";
import { ExternalLink } from "lucide-react";

/* ==================================================================== *
 *  A VIDEO IN A MESSAGE — it plays where it is.
 *
 *  Context: a video file played in a message the same as a voice note: the
 *  browser's own player, with its poster and only the start of the file asked
 *  for (`preload="metadata"`), so a thread of twenty videos does not download
 *  twenty videos. A YouTube or Vimeo address plays from the provider's player —
 *  the same `embedOf` the rich text uses, so the same addresses are accepted and
 *  YouTube plays from `youtube-nocookie.com`. Any other address is a link.
 * ==================================================================== */

export type VideoClipProps = {
  /** The file — mp4, webm. */
  src?: string;
  /** A YouTube or Vimeo page as people copy it. */
  url?: string;
  poster?: string;
  title?: string;
  /** Seconds, said beside the title. */
  duration?: number;
};

export function VideoClip({ src, url, poster, title, duration }: VideoClipProps) {
  const copy = useUiCopy();
  const name = title ?? copy.chat.video;
  const embed = url === undefined ? null : embedOf(url, ["youtube", "vimeo"]);
  const caption =
    title === undefined && duration === undefined ? null : (
      <span className="flex min-w-0 items-baseline gap-2 text-micro text-muted">
        {title === undefined ? null : <span className="truncate text-ink">{title}</span>}
        {duration === undefined ? null : (
          <span className="shrink-0 tabular-nums">{formatClock(duration)}</span>
        )}
      </span>
    );

  if (embed !== null) {
    return (
      <figure
        data-ui="chat.video"
        className="flex w-full max-w-(--container-short) min-w-0 flex-col gap-1.5"
      >
        <iframe
          src={embed.src}
          title={name}
          allow="encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          className="aspect-video w-full rounded-control border-0 bg-ink/8"
        />
        {caption === null ? null : <figcaption>{caption}</figcaption>}
      </figure>
    );
  }

  if (src !== undefined) {
    return (
      <figure
        data-ui="chat.video"
        className="flex w-full max-w-(--container-short) min-w-0 flex-col gap-1.5"
      >
        <video
          src={src}
          poster={poster}
          controls
          preload="metadata"
          aria-label={name}
          className="aspect-video w-full rounded-control bg-ink/8"
        />
        {caption === null ? null : <figcaption>{caption}</figcaption>}
      </figure>
    );
  }

  if (url !== undefined) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-w-0 items-center gap-1.5 text-meta text-primary hover:underline"
      >
        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{name}</span>
      </a>
    );
  }
  return null;
}
