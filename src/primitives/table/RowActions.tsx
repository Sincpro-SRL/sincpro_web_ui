"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { sameProps } from "@sincpro/web-ui/foundations/sameContent";
import { useScreen } from "@sincpro/web-ui/foundations/screen";
import { useViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Menu } from "@sincpro/web-ui/primitives/menu/Menu";
import { useRowWash } from "@sincpro/web-ui/primitives/table/Table";
import { type LucideIcon, MoreHorizontal } from "lucide-react";

/* ==================================================================== *
 *  ROW ACTIONS — what you do to ONE record without going into it.
 *
 *  Duplicate, download, delete. Up to now every view solved this by putting in
 *  an «actions» column with three buttons drawn on all forty rows: in a
 *  twelve-column table that is stolen width, and a hundred and twenty lit-up
 *  buttons are noise competing with the data.
 *
 *  ── Hidden until the pointer says which one ─────────────────────────
 *
 *  They are drawn only on the row the pointer is on, or on the one that has
 *  focus. This is not minimalism: a row action runs against THE row, so showing
 *  it before there is a hovered row is showing a button that does not have a
 *  subject yet.
 *
 *  They fade instead of unmounting so that the tab key can reach them —
 *  `visibility:hidden` would take them out of the focus order and there would
 *  be no way to get to them without a mouse.
 *
 *  ── Two inline, the rest in the `⋯` ─────────────────────────────────
 *
 *  The ones used all the time stay one click away; the long tail lives in the
 *  menu. Six icons in a row are not six shortcuts, they are a row you have to
 *  read.
 * ==================================================================== */

export interface RowAction {
  id: string;
  /** What is read out loud, in the `title` and in the menu. */
  label: string;
  icon: LucideIcon;
  tone?: "normal" | "action" | "danger";
  disabled?: boolean;
  onSelect: () => void;
  /** A way INTO the record (look, open, open in…) and not something done to it: always one
   *  press away, first, and in the modern style grouped in the navigation pill. */
  way?: boolean;
  /** Its choices: the action is a menu (`icon` its trigger) — «Abrir en…» with the places. */
  menu?: readonly Pick<RowAction, "id" | "label" | "icon" | "onSelect">[];
}

/** Whether two sets of actions are DRAWN the same. What each one runs is left out: a table reads
 *  it when it is pressed, and `rowActions` writes other functions on every render. */
export function sameActions(
  one: readonly RowAction[] | undefined,
  other: readonly RowAction[] | undefined,
): boolean {
  if (one === other) return true;
  return (
    one !== undefined &&
    one.length === other?.length &&
    one.every((action, at) =>
      sameProps(action, other[at] as RowAction, {
        onSelect: () => true,
        menu: sameActions,
      }),
    )
  );
}

/** The same actions, each running what `run` finds when it is pressed. */
export function lateActions(
  actions: readonly RowAction[],
  run: (action: string, choice?: string) => void,
): readonly RowAction[] {
  return actions.map((action) => ({
    ...action,
    onSelect: () => run(action.id),
    menu: action.menu?.map((choice) => ({
      ...choice,
      onSelect: () => run(action.id, choice.id),
    })),
  }));
}

/* ── The ways in, in the modern style ─────────────────────────────────
 *
 * Grey icons at the row's end read as decoration, and an application added its own beside the
 * name — three sets, unaligned. In the modern style the ways in are ONE pill, the pager's
 * translucent primary (navigation has that colour across the system: where I am, where I go),
 * always at the same place at the row's end; what is done to the record follows, quiet. */
function WayButton({ way, pill }: { way: RowAction; pill: boolean }) {
  if (way.menu !== undefined) {
    const byId = new Map(way.menu.map((one) => [one.id, one]));
    return (
      <Menu
        label={way.label}
        title={way.label}
        icon={way.icon}
        iconOnly
        chevron={false}
        variant="text"
        size="sm"
        align="end"
        groups={[
          {
            options: way.menu.map((one) => ({
              id: one.id,
              label: one.label,
              icon: one.icon,
            })),
          },
        ]}
        onSelect={(id) => byId.get(id)?.onSelect()}
      />
    );
  }
  return (
    <IconButton
      icon={way.icon}
      label={way.label}
      size="sm"
      {...(pill
        ? { tone: "action" as const }
        : way.tone === undefined
          ? {}
          : { tone: way.tone })}
      disabled={way.disabled}
      onClick={way.onSelect}
    />
  );
}

/** A row's actions as buttons, with no cell around them: the ways in first, then what is done
 *  to the record — two inline, the rest in the `⋯`. `RowActions` puts them in the table's
 *  cell; the list's rows (`List`, the «rows» face) put them at the row's end, where the row
 *  already shows them on hover. A click on one never reaches the row. */
export function RowActionButtons({
  actions,
  inline: asked,
  rowOpens = false,
}: {
  actions: readonly RowAction[];
  /** How many stay visible before the rest fall into the `⋯`. By default two on a desktop and
   *  none on a phone; said, it is that many on both. */
  inline?: number;
  /** The row itself opens the record when pressed: on a phone it is the way in, and the buttons
   *  that say the same (`way`) are not drawn. */
  rowOpens?: boolean;
}) {
  const copy = useUiCopy();
  const pill = useViewStyle() === "modern";
  /* On a phone the row is the button. Four icons of a finger's width took half of it — the
     amount was cut to make room for three ways of opening the same record — and with no hover
     nothing says what an icon does: what is done to the record waits, named, in one `⋯`. */
  const phone = useScreen() === "phone";
  const inline = asked ?? (phone ? 0 : 2);
  if (actions.length === 0) return null;
  /* The ways in are never folded into ⋯: each is one press away. The rest share `inline`. */
  const ways = phone && rowOpens ? [] : actions.filter((action) => action.way === true);
  const done = actions.filter((action) => action.way !== true);
  /* With only one left over there is no `⋯`: a menu with a single item is one
     extra click to reach the same button. */
  const inlineActions = done.length <= inline + 1 ? done : done.slice(0, inline);
  const overflow = done.slice(inlineActions.length);
  const byId = new Map(actions.map((action) => [action.id, action]));
  return (
    <span
      data-ui="row.actions"
      onClick={(event) => event.stopPropagation()}
      className="flex items-center justify-end gap-0.5"
    >
      {ways.length === 0 ? null : (
        <span
          data-ui="row.ways"
          data-look={pill ? "pill" : "plain"}
          className={`flex items-center gap-0.5 ${
            pill ? "rounded-pill border border-primary/20 bg-primary/8 p-0.5" : ""
          }`}
        >
          {ways.map((way) => (
            <WayButton key={way.id} way={way} pill={pill} />
          ))}
        </span>
      )}
      {inlineActions.map((action) => (
        <IconButton
          key={action.id}
          icon={action.icon}
          label={action.label}
          size="sm"
          tone={action.tone}
          disabled={action.disabled}
          onClick={action.onSelect}
        />
      ))}
      {overflow.length === 0 ? null : (
        <Menu
          label={copy.selection.more}
          icon={MoreHorizontal}
          iconOnly
          chevron={false}
          align="end"
          groups={[
            {
              options: overflow.map((action) => ({
                id: action.id,
                label: action.label,
                icon: action.icon,
                disabled: action.disabled,
              })),
            },
          ]}
          onSelect={(id) => byId.get(id)?.onSelect()}
        />
      )}
    </span>
  );
}

/** A row's actions in the table's cell: drawn hidden, they appear on the row being pointed at
 *  (or holding focus, or always on touch). */
export function RowActions({
  actions,
  inline,
  rowOpens,
}: {
  actions: readonly RowAction[];
  /** How many stay visible before the rest fall into the `⋯` (`RowActionButtons`). */
  inline?: number;
  /** The row itself opens the record when pressed (`onRowClick`). */
  rowOpens?: boolean;
}) {
  const wash = useRowWash();
  if (actions.length === 0) return <td className={`w-0 border-b border-line ${wash}`} />;
  return (
    /* The row's hairline runs under its actions too: without it the separators stopped one
       column short and the actions read as outside the table. */
    <td
      className={`w-0 border-b border-line py-1 pr-2 pl-1 align-middle whitespace-nowrap ${wash}`}
    >
      <div className="opacity-0 transition-opacity duration-(--duration-instant) group-hover/row:opacity-100 focus-within:opacity-100 touch:opacity-100">
        <RowActionButtons actions={actions} inline={inline} rowOpens={rowOpens} />
      </div>
    </td>
  );
}
