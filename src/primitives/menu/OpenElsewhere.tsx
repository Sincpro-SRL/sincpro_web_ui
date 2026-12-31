"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import type { OpenTarget } from "@sincpro/web-ui/foundations/types";
import { Menu } from "@sincpro/web-ui/primitives/menu/Menu";
import { OPEN_ICON } from "@sincpro/web-ui/primitives/menu/openTargets";
import { Ellipsis } from "lucide-react";

/**
 * «Abrir en…»: the places a record can open besides the first one, which is the name's or the
 * button's beside it. Nothing when there is no other place.
 *
 * Context: internal. A many2one being chosen (`Picker`), being read (`RelationValue`) and its
 * card (`RelationCard`) each wrote this menu, and one of them had lost its icons.
 */
export function OpenElsewhere({
  targets,
  onOpen,
  inWords = false,
  align,
  tabIndex,
}: {
  /** Every place, the first included. */
  targets: readonly OpenTarget[];
  onOpen: ((to: OpenTarget) => void) | undefined;
  /** Written — on a card, beside a button that says «Abrir» — instead of a «⋯». */
  inWords?: boolean;
  align?: "end";
  tabIndex?: -1;
}) {
  const copy = useUiCopy();
  if (onOpen === undefined || targets.length < 2) return null;
  return (
    <Menu
      label={copy.picker.openMore}
      icon={inWords ? undefined : Ellipsis}
      iconOnly={!inWords}
      chevron={false}
      variant="text"
      align={align}
      tabIndex={tabIndex}
      groups={[
        {
          options: targets.slice(1).map((to) => ({
            id: to,
            label: copy.picker.openIn[to],
            icon: OPEN_ICON[to],
          })),
        },
      ]}
      onSelect={(to) => onOpen(to as OpenTarget)}
    />
  );
}
