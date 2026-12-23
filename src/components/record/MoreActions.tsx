"use client";

import {
  type DockMore,
  type DockSection,
  type KeysLabel,
  menuGroupsOf,
} from "@sincpro/web-ui/components/record/dock";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Menu } from "@sincpro/web-ui/primitives/menu/Menu";
import { PopoverTrigger } from "@sincpro/web-ui/primitives/overlay/PopoverTrigger";
import { MoreHorizontal } from "lucide-react";

/**
 * «Más ⋯» of a dock, wherever it is drawn: a menu in one of its forms, or the application's own
 * content in a panel from the same button.
 *
 * Context: the forms are the common cases, and a screen always finds one that is not among them —
 * an action with a sentence, a figure beside it, a search. Adding a form here for each is a list
 * that never ends; a function is given the same data the forms are drawn from. It is a panel and
 * not a menu: a menu may hold only options, and what an application writes is anything.
 */
export function MoreActions({
  sections,
  grouping = "sections",
  keys,
  size = "md",
  surface,
  offset,
}: {
  sections: readonly DockSection[];
  grouping?: DockMore;
  keys?: KeysLabel;
  size?: "sm" | "md";
  surface: "canvas" | "chrome";
  offset?: number;
}) {
  const label = useUiCopy().dock.more;
  if (sections.length === 0) return null;
  if (typeof grouping === "function")
    return (
      <PopoverTrigger
        label={label}
        placement="bottom end"
        offset={offset}
        trigger={
          <IconButton icon={MoreHorizontal} label={label} size={size} surface={surface} />
        }
      >
        {(close) =>
          grouping({
            sections,
            close,
            run: (action) => {
              close();
              action.onSelect?.();
            },
          })
        }
      </PopoverTrigger>
    );
  return (
    <Menu
      label={label}
      icon={MoreHorizontal}
      iconOnly
      chevron={false}
      role="ghost"
      size={size}
      surface={surface}
      align="end"
      offset={offset}
      layout={grouping === "columns" ? "columns" : "list"}
      groups={menuGroupsOf(sections, grouping, keys)}
    />
  );
}
