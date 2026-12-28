import type { Config, DOMPurify } from "dompurify";

/* ==================================================================== *
 *  THE RICH TEXT'S POLICY — what a note may carry, written once.
 *
 *  Context: without `"use client"`, apart from `RichText.tsx`, on purpose. The
 *  same list is read by three places that must agree: the browser cleaning a
 *  note before it is drawn (`RichTextValue`), the editor deciding what a video
 *  address becomes (`RichTextEditor`), and a SERVER that cleans an article so
 *  it can be drawn as HTML before any script runs (`RichTextValue sanitized`).
 *  A server component, or a Node backend, imports these and gets values — and
 *  `sanitizeRichTextWith` takes the DOMPurify it brings (one bound to a jsdom
 *  window), so the package never pulls a DOM into the server for whoever does
 *  not need it.
 *
 *  ── Addresses ───────────────────────────────────────────────────────
 *
 *  A link or an image may point to the web (`https:`/`http:`), an email, a
 *  phone, an inline picture (`data:image/png|jpeg|gif|webp`) or a RELATIVE
 *  address (`/v1/media/12`, `noticias/x`, `#arriba`, `?page=2`): one of the
 *  application's own. Any other scheme — `javascript:`, `vbscript:`,
 *  `data:text/html`, `data:image/svg+xml` — is dropped. DOMPurify strips the
 *  whitespace and control characters before testing, so `java\tscript:` is
 *  read as the scheme it is.
 *
 *  ── Videos ──────────────────────────────────────────────────────────
 *
 *  An `<iframe>` survives only when the reader allows embeds AND its address
 *  is the canonical player of an allowed provider, exactly:
 *  `https://www.youtube-nocookie.com/embed/<11-char id>[?start=<s>]` or
 *  `https://player.vimeo.com/video/<digits>[?h=<hex>]`. Its attributes are not
 *  kept, they are WRITTEN (sandbox, allow, lazy loading, no referrer path):
 *  what the HTML said about them does not count.
 * ==================================================================== */

/** A video host the rich text may embed. */
export type EmbedProvider = "youtube" | "vimeo";

/** The tags a rich text keeps. `div` and `iframe` are added only when embeds are allowed. */
export const RICH_TEXT_ALLOWED_TAGS: readonly string[] = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "code",
  "pre",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
  "a",
  "span",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "colgroup",
  "col",
  "img",
];

/** The attributes a rich text keeps (`data-embed` only when embeds are allowed). */
export const RICH_TEXT_ALLOWED_ATTR: readonly string[] = [
  "href",
  "title",
  "colspan",
  "rowspan",
  "src",
  "alt",
  "data-type",
  "data-id",
  "data-label",
];

/** The addresses a link or an image may have: web, email, phone, an inline picture, or a
 *  relative one. Anything that starts with another scheme is not matched. */
export const RICH_TEXT_URI =
  /^(?:https?:|mailto:|tel:|data:image\/(?:png|jpeg|gif|webp);|(?![a-z][a-z\d+.-]*:))/i;

/* What DOMPurify strips from an address before testing it (its ATTR_WHITESPACE). */
// eslint-disable-next-line no-control-regex
const ATTR_WHITESPACE = /[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g;

/** Whether an address may stay in a link or an image — the test DOMPurify makes. */
export function isRichTextUri(address: string): boolean {
  return RICH_TEXT_URI.test(address.replace(ATTR_WHITESPACE, ""));
}

const YOUTUBE_ID = /^[\w-]{11}$/;
const YOUTUBE_EMBED =
  /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}(?:\?start=\d+)?$/;
const VIMEO_EMBED = /^https:\/\/player\.vimeo\.com\/video\/\d+(?:\?h=[\da-f]+)?$/;

/** The provider whose canonical player this address is — or `null`. Exact, no variants. */
export function embedProviderOf(
  src: string,
  providers: readonly EmbedProvider[],
): EmbedProvider | null {
  if (providers.includes("youtube") && YOUTUBE_EMBED.test(src)) return "youtube";
  if (providers.includes("vimeo") && VIMEO_EMBED.test(src)) return "vimeo";
  return null;
}

/** «90», «90s», «1m30s» → seconds; anything else → `null`. */
function seconds(time: string | null): number | null {
  if (time === null) return null;
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time);
  if (match === null || time === "") return null;
  const [, hours = "0", minutes = "0", rest = "0"] = match;
  const total = Number(hours) * 3600 + Number(minutes) * 60 + Number(rest);
  return total > 0 ? total : null;
}

/**
 * The player for a video's address as people copy it — a YouTube watch, short, live or
 * `youtu.be` link, a Vimeo page — or `null` when it is not a video of an allowed provider.
 * YouTube always plays from `youtube-nocookie.com`; Vimeo from `player.vimeo.com`.
 */
export function embedOf(
  address: string,
  providers: readonly EmbedProvider[],
): { provider: EmbedProvider; src: string } | null {
  let url: URL;
  try {
    const clean = address.trim();
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(clean) ? clean : `https://${clean}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^(?:www|m)\./, "");
  const parts = url.pathname.split("/").filter((part) => part !== "");

  if (providers.includes("youtube")) {
    let id: string | undefined;
    if (host === "youtu.be") id = parts[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (parts[0] === "watch") id = url.searchParams.get("v") ?? undefined;
      else if (["embed", "shorts", "live", "v"].includes(parts[0] ?? "")) id = parts[1];
    }
    if (id !== undefined && YOUTUBE_ID.test(id)) {
      const start = seconds(url.searchParams.get("t") ?? url.searchParams.get("start"));
      const src = `https://www.youtube-nocookie.com/embed/${id}${start === null ? "" : `?start=${start}`}`;
      return { provider: "youtube", src };
    }
  }

  if (providers.includes("vimeo")) {
    let id: string | undefined;
    let hash: string | undefined;
    if (host === "player.vimeo.com" && parts[0] === "video") {
      id = parts[1];
      hash = url.searchParams.get("h") ?? undefined;
    } else if (host === "vimeo.com") {
      const at = parts.findIndex((part) => /^\d+$/.test(part));
      if (at !== -1) {
        id = parts[at];
        hash = parts[at + 1] ?? url.searchParams.get("h") ?? undefined;
      }
    }
    if (id !== undefined && /^\d+$/.test(id)) {
      const unlisted = hash !== undefined && /^[\da-f]+$/i.test(hash) ? hash : null;
      const src = `https://player.vimeo.com/video/${id}${unlisted === null ? "" : `?h=${unlisted.toLowerCase()}`}`;
      return { provider: "vimeo", src };
    }
  }

  return null;
}

/** The attributes a video's player is drawn with — written, never taken from the HTML. */
export const EMBED_IFRAME_ATTRIBUTES: Readonly<Record<string, string>> = {
  allow: "encrypted-media; fullscreen; picture-in-picture",
  allowfullscreen: "",
  loading: "lazy",
  referrerpolicy: "strict-origin-when-cross-origin",
  sandbox: "allow-scripts allow-same-origin allow-presentation allow-popups",
};

/** What the rich text is cleaned for. */
export type RichTextPolicyOptions = {
  /** The video hosts whose players survive. Without it, every `<iframe>` is dropped. */
  embeds?: readonly EmbedProvider[] | undefined;
};

/** The DOMPurify configuration of the policy (the hooks are in `sanitizeRichTextWith`). */
export function richTextPurifyConfig(options: RichTextPolicyOptions = {}): Config {
  const embeds = (options.embeds ?? []).length > 0;
  return {
    ALLOWED_TAGS: [...RICH_TEXT_ALLOWED_TAGS, ...(embeds ? ["div", "iframe"] : [])],
    ALLOWED_ATTR: [...RICH_TEXT_ALLOWED_ATTR, ...(embeds ? ["data-embed"] : [])],
    ALLOWED_URI_REGEXP: RICH_TEXT_URI,
  };
}

/**
 * A note's HTML cleaned under the policy with the DOMPurify you bring: the browser's, or — on
 * a server — one bound to a jsdom window (`DOMPurify(new JSDOM("").window)`). Links open in
 * another tab without our window; an image without an allowed address is removed and one
 * without a description is marked as decoration; a video stays only as an allowed player.
 */
export function sanitizeRichTextWith(
  purify: DOMPurify,
  html: string,
  options: RichTextPolicyOptions = {},
): string {
  const providers = options.embeds ?? [];
  const hook = (node: Element) => {
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
    if (node.tagName === "IMG") {
      /* An image whose address was not allowed is a broken box: gone. One without a
         description is read as decoration (`alt=""`) instead of as its file name. */
      if (!node.hasAttribute("src")) node.remove();
      else if (!node.hasAttribute("alt")) node.setAttribute("alt", "");
    }
    if (node.tagName === "IFRAME") {
      const provider = embedProviderOf(node.getAttribute("src") ?? "", providers);
      if (provider === null) {
        node.remove();
        return;
      }
      /* A frame is named for whoever cannot see it; the editor writes «Video de …». Named
         BEFORE the written attributes, so cleaning the output again yields the same string. */
      if (!node.hasAttribute("title"))
        node.setAttribute("title", provider === "youtube" ? "YouTube" : "Vimeo");
      for (const [name, value] of Object.entries(EMBED_IFRAME_ATTRIBUTES))
        node.setAttribute(name, value);
    }
  };
  purify.addHook("afterSanitizeAttributes", hook);
  try {
    return purify.sanitize(html, richTextPurifyConfig(options));
  } finally {
    purify.removeHook("afterSanitizeAttributes", hook);
  }
}
