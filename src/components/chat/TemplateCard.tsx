"use client";

import {
  type BlockAction,
  fillTemplate,
  type TemplateBlock,
  type TemplateButton,
} from "@sincpro/web-ui/components/chat/blocks";
import { VideoClip } from "@sincpro/web-ui/components/chat/VideoClip";
import { useBusy } from "@sincpro/web-ui/foundations/busy";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Menu, type MenuGroup } from "@sincpro/web-ui/primitives/menu/Menu";
import { useCopyText } from "@sincpro/web-ui/primitives/value/useCopyText";
import { Check, Copy, CornerUpLeft, ExternalLink, FileText, List, Phone } from "lucide-react";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  A TEMPLATE, DRAWN — WhatsApp's interactive message.
 *
 *  Context: the header (a line, a picture, a video or a document), the words
 *  with their variables filled, the small print, and the buttons as WhatsApp
 *  draws them: full width, one under the other, in the link colour, divided
 *  by hairlines — the shape people already know to press. A reply emits
 *  `onAction`; once the block has its `answer` the choice keeps its ✓ and the
 *  rest go quiet. A link and a call are real links: they work with nobody
 *  answering. A code is copied.
 *
 *  `act` absent: the replies and the list are drawn and answer nothing; the links, the call
 *  and the code still work. `preview` (`TemplateForm`) is a picture: nothing in it acts.
 * ==================================================================== */

const ROW =
  "flex w-full min-w-0 items-center justify-center gap-1.5 border-t border-line px-3 py-2 text-meta font-medium transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary";

function Header({ header }: { header: TemplateBlock["header"] }) {
  if (header === undefined) return null;
  if (typeof header === "string") {
    return <p className="px-3 pt-3 text-body font-semibold text-ink">{header}</p>;
  }
  if (header.kind === "image") {
    return (
      <img
        src={header.src}
        alt={header.name ?? ""}
        className="max-h-56 w-full object-cover"
      />
    );
  }
  if (header.kind === "video") {
    return (
      <div className="px-2 pt-2">
        <VideoClip src={header.src} poster={header.poster} title={header.name} />
      </div>
    );
  }
  return (
    <a
      href={header.src}
      target="_blank"
      rel="noreferrer"
      className="m-2 flex min-w-0 items-center gap-2 rounded-control bg-ink/5 px-3 py-2.5 text-meta text-ink hover:bg-ink/8 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <FileText className="size-5 shrink-0 text-bad" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{header.name ?? header.src}</span>
    </a>
  );
}

function ButtonRow({
  button,
  answer,
  act,
  preview,
}: {
  button: TemplateButton;
  answer: string | undefined;
  act: ((action: BlockAction) => Promise<void>) | undefined;
  preview: boolean;
}) {
  const { isBusy, run } = useBusy();
  /* A link, a call and a code need nobody to answer: they work in any conversation, read
     only or not. Only a preview —the message not sent yet— is a picture. */
  const live = !preview;

  if (button.kind === "url" || button.kind === "call") {
    const Icon = button.kind === "url" ? ExternalLink : Phone;
    const href = button.kind === "url" ? button.href : `tel:${button.phone}`;
    return (
      <a
        href={live ? href : undefined}
        target={button.kind === "url" ? "_blank" : undefined}
        rel="noreferrer"
        aria-disabled={live ? undefined : true}
        className={mergeClasses(ROW, "text-primary", live && "hover:bg-primary/6")}
      >
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{button.label}</span>
      </a>
    );
  }

  if (button.kind === "copy") {
    return <CopyRow label={button.label} value={button.value} disabled={!live} />;
  }

  const chosen = answer === button.id;
  const answered = answer !== undefined;
  return (
    <button
      type="button"
      disabled={preview || act === undefined || answered || isBusy}
      aria-pressed={answered ? chosen : undefined}
      onClick={() =>
        void run(() => act?.({ id: button.id, label: button.label, value: button.id }))
      }
      className={mergeClasses(
        ROW,
        chosen
          ? "text-ink"
          : answered
            ? "text-muted"
            : "text-primary enabled:hover:bg-primary/6",
        isBusy && "opacity-60",
      )}
    >
      {chosen ? (
        <Check className="size-3.5 shrink-0 text-good" aria-hidden />
      ) : (
        <CornerUpLeft className="size-3.5 shrink-0" aria-hidden />
      )}
      <span className="truncate">{button.label}</span>
    </button>
  );
}

/** The row that copies a code, which says for a moment how it went. */
function CopyRow({
  label,
  value,
  disabled,
}: {
  label: string;
  value: string;
  disabled: boolean;
}) {
  const copy = useUiCopy();
  const { outcome, copyText } = useCopyText();
  const Icon = outcome === "done" ? Check : Copy;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => copyText(value)}
      className={mergeClasses(
        ROW,
        outcome === "failed" ? "text-bad" : "text-primary",
        "enabled:hover:bg-primary/6",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        {outcome === undefined ? label : copy.copyable[outcome]}
      </span>
    </button>
  );
}

function ListRow({
  list,
  answer,
  act,
}: {
  list: NonNullable<TemplateBlock["list"]>;
  answer: string | undefined;
  act: ((action: BlockAction) => Promise<void>) | undefined;
}) {
  const copy = useUiCopy();
  const label = list.label ?? copy.chat.templateOptions;
  const rows = list.sections.flatMap((section) => section.rows);
  const chosen = rows.find((row) => row.id === answer);
  if (act === undefined || chosen !== undefined) {
    return (
      <span className={mergeClasses(ROW, chosen === undefined ? "text-primary" : "text-ink")}>
        {chosen === undefined ? (
          <List className="size-3.5 shrink-0" aria-hidden />
        ) : (
          <Check className="size-3.5 shrink-0 text-good" aria-hidden />
        )}
        <span className="truncate">{chosen?.title ?? label}</span>
      </span>
    );
  }
  const groups: MenuGroup[] = list.sections.map((section) => ({
    label: section.title,
    options: section.rows.map((row) => ({
      id: row.id,
      label: row.title,
      hint: row.description,
      onSelect: () => void act({ id: row.id, label: row.title, value: row.id }),
    })),
  }));
  return (
    <div className="flex justify-center border-t border-line p-1">
      <Menu label={label} icon={List} chevron={false} size="sm" align="end" groups={groups} />
    </div>
  );
}

/**
 * A template message: its header, its words, its small print and its buttons. Inside a
 * message the system draws it for a `template` block; on its own it is the preview a sender
 * sees before sending (`TemplateForm`), with no `act`.
 */
export function TemplateCard({
  block,
  act,
  preview = false,
  aside,
}: {
  block: TemplateBlock;
  /** What a reply or a choice of the list does. Absent: they are drawn, and do nothing —
   *  links, calls and codes still work. */
  act?: (action: BlockAction) => Promise<void>;
  /** The message before it is sent (`TemplateForm`): nothing in it opens, calls or copies. */
  preview?: boolean;
  /** Drawn under the words, inside the card — the sender's note «plantilla aprobada». */
  aside?: ReactNode;
}) {
  const words = fillTemplate(block.body, block.values);
  const buttons = block.buttons ?? [];
  return (
    <div
      data-ui="chat.template"
      data-answered={block.answer === undefined ? undefined : ""}
      className="flex w-full max-w-(--container-short) min-w-0 flex-col overflow-hidden rounded-box border border-line bg-surface"
    >
      <Header header={block.header} />
      <div className="flex min-w-0 flex-col gap-1.5 px-3 py-2.5">
        <p className="text-body break-words whitespace-pre-wrap text-ink">{words}</p>
        {block.footer === undefined ? null : (
          <p className="text-micro text-muted">{block.footer}</p>
        )}
        {aside}
      </div>
      {buttons.map((button, index) => (
        <ButtonRow
          key={button.id ?? `${button.kind}-${String(index)}`}
          button={button}
          answer={block.answer}
          act={act}
          preview={preview}
        />
      ))}
      {block.list === undefined ? null : (
        <ListRow list={block.list} answer={block.answer} act={act} />
      )}
    </div>
  );
}
