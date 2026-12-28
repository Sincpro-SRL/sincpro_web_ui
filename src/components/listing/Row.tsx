"use client";

import { RecordLink } from "@sincpro/web-ui/components/listing/RecordLink";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { PileFoot } from "@sincpro/web-ui/foundations/grouping";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import { stickyTop } from "@sincpro/web-ui/foundations/stickyStyle";
import { Menu, type MenuGroup } from "@sincpro/web-ui/primitives/menu/Menu";
import { PileFootLine } from "@sincpro/web-ui/primitives/table/PileFootLine";
import { HEADER_TEXT, SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import { Avatar } from "@sincpro/web-ui/primitives/value/Avatar";
import { CopyButton } from "@sincpro/web-ui/primitives/value/Copyable";
import {
  ChevronRight,
  Eye,
  type LucideIcon,
  MoreHorizontal,
  SquareArrowOutUpRight,
} from "lucide-react";
import type { ReactNode } from "react";

const ICON_BUTTON =
  "inline-flex size-(--size-control-sm) items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** The buttons at the end of a row. Its own piece so `RowHeader` can draw the same one,
 *  invisible, and reserve exactly its width — a spacer of a guessed width drifted every time
 *  a button was added. */
function Trail({
  name,
  openAs,
  actions,
  copy: copyAs,
  onPeek,
  onOpen,
  more,
  onMoreSelect,
}: {
  name: string;
  openAs: string;
  actions?: ReactNode;
  copy?: string | false;
  onPeek?: () => void;
  onOpen?: () => void;
  more?: readonly MenuGroup[];
  onMoreSelect?: (id: string) => void;
}) {
  const copy = useUiCopy();
  return (
    <>
      {actions}
      {/* On a phone the row is the way in, and the only one drawn: copy, 👁 and ↗ beside a row
          that opens with a press left a third of the width to its name. */}
      {copyAs === false ? null : (
        <span className="inline-flex max-sm:hidden">
          <CopyButton
            value={copyAs ?? name}
            label={fillCopy(copy.copyable.field, { label: name })}
          />
        </span>
      )}
      {/* The two ways in, said with their icon: 👁 looks without leaving the list, ↗ goes to
              the record. The row's body already peeks, but a click nobody announces is a
              click nobody makes. */}
      {onPeek === undefined ? null : (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onPeek();
          }}
          title={copy.list.peek}
          aria-label={`${copy.list.peek}: ${name}`}
          className={`${ICON_BUTTON} max-sm:hidden`}
        >
          <Eye className="size-(--size-icon-sm)" strokeWidth={2} />
        </button>
      )}
      {onOpen === undefined ? null : (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          title={openAs}
          aria-label={`${openAs}: ${name}`}
          className={`${ICON_BUTTON} max-sm:hidden`}
        >
          <SquareArrowOutUpRight className="size-(--size-icon-sm)" strokeWidth={2} />
        </button>
      )}
      {more === undefined || more.length === 0 ? null : (
        <span onClick={(event) => event.stopPropagation()} role="presentation">
          <Menu
            label={fillCopy(copy.selection.moreOf, { name })}
            groups={more}
            icon={MoreHorizontal}
            iconOnly
            chevron={false}
            align="end"
            width="sm"
            variant="text"
            onSelect={onMoreSelect}
          />
        </span>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- *
 *  THE RICH ROW — the other density
 * ---------------------------------------------------------------- */

/** A record in two lines: big name on top, metadata below.
 *
 *  ── The name opens, the body peeks ──────────────────────────────────
 *
 *  Two different targets and zero waiting. The name is a LINK and opens with
 *  one click; the rest of the row does a preview. It used to open with a double
 *  click, and to be able to tell it apart from the single one ALL clicks had to
 *  be delayed by 220 ms — a name painted as a link discovers itself, «try
 *  double clicking» is written nowhere.
 *
 *  The gesture is invisible if nothing says so, so on hover `⇱ abrir` appears:
 *  it is learned in one hover and never has to be explained.
 *
 *  ── The metadata is in plain sight ──────────────────────────────────
 *
 *  «some metadata that might help is not visible» — and it was literal: to know
 *  whether `FAC/2026/0118` was paid or overdue you had to open it. */
export function Row({
  icon: Icon,
  avatar,
  name,
  onOpen,
  onPeek,
  click = "peek",
  openers = true,
  tags,
  meta,
  selected,
  onSelectedChange,
  actions,
  more,
  onMoreSelect,
  openHint,
  children,
  copy: copyAs,
}: {
  icon?: LucideIcon;
  /** A person or a company in the icon's place: who the row is, recognised before it is read. */
  avatar?: { name: string; src?: string };
  name: string;
  /** The copy button among the row's actions: on by default, copying the row's name — the
   *  number of an invoice, a customer — without opening it. A string copies that instead;
   *  `false` removes it. */
  copy?: string | false;
  onOpen?: () => void;
  onPeek?: () => void;
  /** What a press on the body does when both exist: the look (default) or the record. */
  click?: "peek" | "open";
  /** The 👁 / ↗ buttons. Off in a list that chooses: there the row answers, it does not open. */
  openers?: boolean;
  tags?: ReactNode;
  /** The secondary data, already formatted. In mono: it aligns across rows. */
  meta?: string;
  selected?: boolean;
  onSelectedChange?: (next: boolean) => void;
  actions?: ReactNode;
  /** The `⋯` menu. **Without this the button is not drawn**: there used to be a
   *  fixed one that opened nothing — a control that exists and does nothing
   *  teaches people not to press it, and after that nobody presses the one that
   *  does work. */
  more?: readonly MenuGroup[];
  onMoreSelect?: (id: string) => void;
  /** What happens on open, when «as a panel» is not true: «open the order that
   *  produced it». It is the `title` and the accessible name. */
  openHint?: string;
  /** What the resource PRODUCED, hanging below. Context: the indent and the
   *  rule are put there by the system and not by the view, because the
   *  relationship «this came out of that» has to look the same in the four
   *  lists that need it. */
  children?: ReactNode;
}) {
  const density = useDensity();
  const copy = useUiCopy();
  const openAs = openHint ?? copy.list.open;
  /* A read-only row (nothing to peek, nothing to open) does not light up on hover: a wash
     and a hand promise a click that does nothing. */
  const interactive = (onPeek ?? onOpen) !== undefined;

  const row = (
    /* A `div` and not an `li`: whoever composes decides whether this is a list,
       a table or a branch of a tree. And the zone that peeks is a `div` with
       `onClick` and not a `button` — the actions are buttons too, and a button
       inside another one is invalid HTML: the browser takes it apart and the
       clicks get lost. */
    <div className="border-b border-line px-1 py-0.5 last:border-b-0">
      <div
        /* `data-slot` is the stable anchor for composing and for testing:
         `group/row` is Tailwind's and can change its name; this cannot. */
        data-slot="row"
        /* The hairline stays on the shell, full width: eighty similar names with
         no rule between them read as a paragraph. The wash is the inner row,
         inset and rounded, so the hover is a mark and not a stripe. The inner
         padding is shorter by exactly that inset, so the text does not move. */
        className={`group/row flex min-w-0 items-center rounded-control transition-colors duration-(--duration-instant) ${
          interactive ? "cursor-pointer hover:bg-ink/4" : ""
        } ${byDensity(density, "gap-3 px-2 py-2", "gap-2 px-1.5 py-1")}`}
        /* `onPeek` with `onOpen` as a fallback: whoever declares only `onOpen` —what is
         natural if they never heard of the preview— must be able to open
         just the same by clicking anywhere on the row, not only on the
         name. */
        onClick={click === "open" ? (onOpen ?? onPeek) : (onPeek ?? onOpen)}
        role="presentation"
      >
        {onSelectedChange === undefined ? null : (
          /* Drawn small, answering to `--size-target` (44px under a finger) — and a tap on
             the target chooses the row, it never opens it. */
          <label
            className="hit-target inline-flex shrink-0 cursor-pointer"
            onClick={(event) => event.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={selected ?? false}
              aria-label={fillCopy(copy.selection.named, { name })}
              onChange={(event) => onSelectedChange(event.target.checked)}
              onClick={(event) => event.stopPropagation()}
              className="size-3.5 shrink-0 cursor-pointer accent-primary touch:size-5"
            />
          </label>
        )}

        {avatar !== undefined ? (
          <Avatar name={avatar.name} size="sm" src={avatar.src} />
        ) : Icon === undefined ? null : (
          <Icon
            className="size-(--size-icon-md) shrink-0 text-muted"
            strokeWidth={1.75}
            aria-hidden
          />
        )}

        {/* ONE structure for every row: the name, its meta UNDER it, the tags at the end.

          It used to be one line while the name and the meta fit and two when they did not —
          and that was decided row by row, by the length of each meta. In the same list a row
          with a short meta put it to the RIGHT of the name and the next one UNDER it, and on
          a 2000 px workspace the meta landed 1300 px away from the name it describes. Now
          the meta is always under the name, and the text has a reading width
          (`--container-row-text`): the tags sit right after it, at the same place in every
          row, instead of at the far edge of the window.

          What the WIDTH changes is decided by the list, not by the row's content: this box
          is a container, and under `--container-row-split` — the name's ask plus the tags'
          — the tags drop to a line of their own. Every row has the same box, so every row
          makes the same decision. A checkbox, an icon or a row of actions take their width
          from the same line, so a list that selects drops the tags a little earlier without
          anybody declaring it. */}
        <div className="@container/row min-w-0 grow">
          <div
            className={`flex min-w-0 items-center gap-y-1 @max-row-split/row:flex-wrap ${byDensity(
              density,
              "gap-x-3",
              "gap-x-2",
            )}`}
          >
            <span
              data-slot="row-text"
              className="flex min-w-0 shrink grow basis-(--container-name) flex-col @row-split/row:max-w-(--container-row-text)"
            >
              {/* The name opens the record; a row that only offers a preview opens the
                  preview — the name used to swallow the click (`stopPropagation`) and do
                  nothing. */}
              <RecordLink
                onClick={(onOpen ?? onPeek) === undefined ? undefined : (onOpen ?? onPeek)!}
                title={name}
              >
                {name}
              </RecordLink>
              {meta === undefined ? null : (
                /* It truncates instead of wrapping into itself: three lines per row in a
                   480 px drawer means three rows fit on screen. In mono figures: under the
                   name, row after row, the dates and amounts line up. */
                <span className="min-w-0 truncate text-micro tabular-nums text-muted">
                  {meta}
                </span>
              )}
            </span>
            {/* The tags in their own column, right after the text, so they are compared
                top to bottom without reading — which is what a tag exists for. The column
                asks for `--container-tags` and stops at the width of its own tags: what
                would shrink below that is a tag, and a tag that shrinks stops being
                readable. On a narrow list it takes a line of its own, under the meta. */}
            {tags === undefined ? null : (
              <span
                data-slot="row-tags"
                className="flex min-w-fit shrink-0 basis-(--container-tags) flex-wrap items-center gap-1.5 @max-row-split/row:basis-full"
              >
                {tags}
              </span>
            )}
          </div>
        </div>

        {/* The gesture, made visible. It shows up on hover and always occupies its
          place, so nothing shifts when it appears. */}
        <span className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity duration-(--duration-instant) group-hover/row:opacity-100 focus-within:opacity-100 touch:opacity-100">
          <Trail
            name={name}
            openAs={openAs}
            actions={actions ?? undefined}
            copy={copyAs}
            onPeek={onPeek === undefined || !openers ? undefined : onPeek}
            onOpen={onOpen === undefined || !openers ? undefined : onOpen}
            more={more}
            onMoreSelect={onMoreSelect}
          />
        </span>
      </div>
    </div>
  );

  if (children === undefined) return row;

  /* What the resource produced, hanging below. The indent reaches up to where
     the name starts —not up to the edge— so the rule falls exactly below the
     icon and the relationship reads without reading: this came out of that.

     The child is NOT another `Row`: an invoice line does not open, does not get
     selected and has no actions of its own. Treating it as a row would make it promise
     all of that. */
  return (
    <div data-slot="branch" className="flex min-w-0 flex-col">
      {row}
      {/* The branch's rail. The RIGHT padding is the same as the parent
          row's and it is not aesthetic: without it, what the branch aligns to the right
          —how much was invoiced, the status— went past the edge of the
          content and got cut off against the screen's edge, while
          the parent's card ended twenty pixels earlier. Two things on the
          same visual line that did not align. */}
      <div
        className={`flex min-w-0 flex-col gap-1 border-l border-line-strong ${byDensity(
          density,
          "mb-2 ml-8 pb-0.5 pl-3 pr-3",
          "mb-1.5 ml-6 pl-2.5 pr-2.5",
        )}`}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * THE ROWS PRESENTATION'S HEADER.
 *
 * Context: the table and the sheet say what each column is; the rows list
 * said nothing. Eighty lines with «Ferretería Sur · 13 sept · Bs 12.480» on the
 * right and a card at the end, and you had to deduce what each number was — or
 * switch to the table to find out, which is changing presentation to read
 * the same screen.
 *
 * **They are not columns: they are the row's ZONES, labelled.** A row has a
 * name that stretches, a `meta` that is ONE already-formatted string, and a
 * column of cards of fixed width. Labelling them as if they were three aligned
 * columns would be lying about what is underneath: one row's `meta` may
 * say three things and another's two.
 *
 * That is why it traces `Row`'s box —same padding, same gaps, same
 * checkbox, icon and actions spacers— instead of declaring a width of its
 * own. If `Row` changes its geometry, this follows it.
 */
export function RowHeader({
  name,
  meta,
  tags,
  withSelection = false,
  withIcon = false,
  withAvatar = false,
  withActions = false,
  trail,
}: {
  name: string;
  meta?: string;
  tags?: string;
  /** The spacers on the left. Whoever draws the rows puts them, because
   *  they are the only one who knows whether this list selects and whether its rows have an icon. */
  withSelection?: boolean;
  withIcon?: boolean;
  /** The rows carry a face instead of an icon: a wider spacer, so the labels stay aligned. */
  withAvatar?: boolean;
  /** The actions zone on the right takes up its place even when invisible
   *  —so nothing shifts when the pointer passes—, so the cards' label
   *  ends up misaligned if the same is not reserved here. */
  withActions?: boolean;
  /** What the rows have at their end — the same flags `Row` gets — drawn invisible here so
   *  the header reserves exactly that width. Takes over from `withActions`. */
  trail?: { actions?: ReactNode; peek?: boolean; open?: boolean; copy?: boolean };
}) {
  const density = useDensity();
  const headerText = `truncate ${HEADER_TEXT}`;

  return (
    <div
      data-slot="row-header"
      /* It sticks below the list's bar, like the table's header
         and the sheet's. See `foundations/sticky.tsx`. */
      className={`sticky z-10 flex min-w-0 items-center border-b border-line-strong bg-ground ${byDensity(
        density,
        "gap-3 px-3 py-2",
        "gap-2 px-2.5 py-1.5",
      )}`}
      style={stickyTop}
      role="presentation"
    >
      {!withSelection ? null : <span className="size-3.5 shrink-0" aria-hidden />}
      {withAvatar ? (
        <span className="size-5 shrink-0" aria-hidden />
      ) : !withIcon ? null : (
        <span className="size-(--size-icon-md) shrink-0" aria-hidden />
      )}
      {/* The same box `Row` builds, with the same container and the same requests: the
          `meta` label goes under the `name` label, as the meta goes under the name, and the
          `tags` label where the tags column starts. Tracing the box is the only thing that
          keeps aligned two things that are drawn separately. */}
      <div className="@container/row min-w-0 grow">
        <div
          className={`flex min-w-0 items-center gap-y-1 @max-row-split/row:flex-wrap ${byDensity(
            density,
            "gap-x-3",
            "gap-x-2",
          )}`}
        >
          <span className="flex min-w-0 shrink grow basis-(--container-name) flex-col @row-split/row:max-w-(--container-row-text)">
            <span className={headerText}>{name}</span>
            {meta === undefined ? null : <span className={headerText}>{meta}</span>}
          </span>
          {tags === undefined ? null : (
            <span className="flex min-w-fit shrink-0 basis-(--container-tags) items-center @max-row-split/row:basis-full">
              <span className={headerText}>{tags}</span>
            </span>
          )}
        </div>
      </div>
      {trail !== undefined ? (
        <span inert aria-hidden className="invisible flex shrink-0 items-center gap-1">
          <Trail
            name=""
            openAs=""
            actions={trail.actions ?? undefined}
            copy={trail.copy === false ? (false as const) : undefined}
            onPeek={trail.peek === true ? () => {} : undefined}
            onOpen={trail.open === true ? () => {} : undefined}
          />
        </span>
      ) : !withActions ? null : (
        <span className="size-(--size-control-sm) shrink-0" aria-hidden />
      )}
    </div>
  );
}

/**
 * The header of a group inside a list.
 *
 * Context: grouping existed ONLY inside `DataTable`, so changing presentation
 * —from table to rows— lost the grouping. Grouping belongs to the SET and not
 * to the presentation; that is why it lives here.
 *
 * **`field` is drawn, and it is not decoration.** With one level nobody needed
 * it: there was a single axis and everyone knew what it was. With several,
 * «2026-09» does not say whether it is when the thing was registered or when it
 * ran, and two consecutive headers can read as siblings when one is inside the
 * other. The field names the cut; the indent says how deep it is.
 */
export function GroupHeader({
  field,
  label,
  count,
  detail,
  depth = 0,
  open = true,
  onToggle,
  pager,
  choice,
}: {
  /** By which field this pile was cut. Without it a value is ambiguous as soon
   *  as there is more than one level. */
  field?: string;
  label: string;
  count?: number;
  /** What the pile ADDS UP TO, already written: «412 facturas · Bs 1.204.933». A
   *  folded pile that only says how many there are hides the answer instead of
   *  summarising it. */
  detail?: string;
  /** How deep the pile is. `0` is the first level. */
  depth?: number;
  open?: boolean;
  onToggle?: () => void;
  /** At the band's end, on an open pile paged a page at a time: «51–100 / 2.328 ‹ ›»
   *  (`PilePager`). A button cannot hold buttons: with it, the band is a strip that holds
   *  the folding button and the pager side by side. */
  pager?: ReactNode;
  /** A check that chooses the group whole (`PileChoice`): `"some"` draws it half. Like the
   *  pager, it makes the band a strip — a check cannot live inside the folding button. */
  choice?: { state: boolean | "some"; toggle: () => void };
}) {
  const density = useDensity();
  const copy = useUiCopy();
  const content = (
    <>
      {onToggle === undefined ? null : (
        <ChevronRight
          className={`size-(--size-icon-sm) shrink-0 text-muted transition-transform duration-(--duration-instant) ${
            open ? "rotate-90" : ""
          }`}
          strokeWidth={2}
          aria-hidden
        />
      )}
      {field === undefined ? null : (
        <span className="shrink-0 text-micro text-muted">{field}</span>
      )}
      {/* The value is what the band is about, written the size the table's band writes it. */}
      <span className="truncate text-meta font-medium text-ink">{label}</span>
      {count === undefined ? null : (
        <span className="inline-flex shrink-0 items-center rounded-pill border border-line-strong bg-ink/5 px-2 py-0.5 text-micro tabular-nums text-muted">
          {numberFormat(copy.locale).format(count)}
        </span>
      )}
      {detail === undefined ? null : (
        <span className="shrink-0 text-micro tabular-nums text-muted">{detail}</span>
      )}
    </>
  );

  /* The indentation goes in the left padding and not in a margin: the
     header has a background and a bottom border, and a margin would cut them before the
     list's edge — the band would stop reading as a stripe. The hover
     does not replace that background: it is a mark set inside, rounded. */
  const box = `flex min-w-0 items-center gap-2 border-b border-line bg-ground ${byDensity(
    density,
    "px-3 py-1.5",
    "px-2.5 py-1",
  )}`;
  const indent =
    depth === 0 ? undefined : { paddingLeft: `calc(var(--spacing-indent) * ${depth})` };
  const mark = (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-1 inset-y-0.5 rounded-control group-hover/head:bg-ink/4"
    />
  );

  const check =
    choice === undefined ? null : (
      <SelectBox
        label={fillCopy(copy.selection.pile, { name: label })}
        checked={choice.state === true}
        indeterminate={choice.state === "some"}
        onChange={choice.toggle}
      />
    );

  if ((pager !== undefined && pager !== null) || check !== null)
    return (
      <div data-ui="list.pile" className={`${box} justify-between`} style={indent}>
        {check}
        {onToggle === undefined ? (
          <span className="flex min-w-0 items-center gap-2">{content}</span>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="group/head relative flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            {mark}
            {content}
          </button>
        )}
        {pager}
      </div>
    );

  return onToggle === undefined ? (
    <div data-ui="list.pile" className={box} style={indent}>
      {content}
    </div>
  ) : (
    <button
      type="button"
      data-ui="list.pile"
      onClick={onToggle}
      aria-expanded={open}
      style={indent}
      className={`group/head relative ${box} w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary`}
    >
      {mark}
      {content}
    </button>
  );
}

/** Under a short pile: «Ver 50 más de 49.950», or «Se muestran 500 de 49.950» when there is
 *  no next page — and after a short level of piles, «Ver 50 grupos más». Indented like the
 *  pile's rows. */
export function GroupMore({
  foot,
  depth = 0,
  onMore,
  of = "rows",
}: {
  foot: PileFoot;
  depth?: number;
  onMore: () => void;
  /** What it pages: the rows of a pile, or the piles of a level («Ver 50 grupos más»). */
  of?: "rows" | "piles";
}) {
  const density = useDensity();
  return (
    <div
      className={`border-b border-line ${byDensity(density, "px-3 py-1", "px-2.5 py-0.5")}`}
      style={
        depth === 0 ? undefined : { paddingLeft: `calc(var(--spacing-indent) * ${depth})` }
      }
    >
      <PileFootLine foot={foot} onMore={onMore} of={of} />
    </div>
  );
}
