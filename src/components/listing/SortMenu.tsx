"use client";

import type { SortPanelProps } from "@sincpro/web-ui/components/listing/SortPanel";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { menuTriggerClasses } from "@sincpro/web-ui/primitives/menu/classes";
import { Skeleton } from "@sincpro/web-ui/primitives/notice/Notice";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import {
  ArrowDownUp,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronDown,
} from "lucide-react";
import { Suspense } from "react";
import { Button as AriaButton, Dialog, DialogTrigger } from "react-aria-components";

const SortPanel = lazyComponent(() =>
  import("@sincpro/web-ui/components/listing/SortPanel").then((one) => one.SortPanel),
);

/**
 * SORT — by one or several fields, from the bar.
 *
 * Context: sorting was a capability of `DataTable` and of nothing else. You
 * clicked the column header, which is the right way **when there are
 * headers**. In rows, board and sheet there are none, so
 * changing presentation lost not only the order set: it lost the ability
 * to sort.
 *
 * The order belongs to the SET and not to the presentation, like the levels and
 * the folding. That is why the control lives in the bar and not inside the table, and
 * why the table still has its headers as well: they are two doors to the
 * same thing, and the headers' one is faster when it exists.
 *
 * ── Several criteria, and so a panel and not a menu ─────────────────
 *
 * It used to be said that sorting by two fields was «a tie-break done by the engine» and
 * that choosing one was enough. People asked for the opposite on screen: by
 * date, and within the same date by customer, and then by product. The engine
 * already accepted it (`order: [...]`); what was missing was being able to say it. An order of N fields
 * has an ORDER among them —the second only decides between the rows the
 * first left equal—, and a menu of ticks cannot express that: it takes a
 * list that reorders. That list is `SortPanel`.
 */

export type SortMenuProps = SortPanelProps & { surface?: Surface };

export function SortMenu({ fields, sort, onSortChange, surface }: SortMenuProps) {
  const copy = useUiCopy();
  const labelOf = (key: string) => fields.find((one) => one.field === key)?.label ?? key;

  if (fields.length === 0) return null;

  const first = sort[0];
  const label =
    first === undefined
      ? copy.sorting.label
      : sort.length === 1
        ? labelOf(first.key)
        : fillCopy(copy.sorting.more, { label: labelOf(first.key), count: sort.length - 1 });
  const TriggerIcon =
    first === undefined
      ? ArrowDownUp
      : first.direction === "asc"
        ? ArrowUpNarrowWide
        : ArrowDownWideNarrow;

  return (
    <DialogTrigger>
      <AriaButton
        data-print="none"
        className={({ isPressed, isFocusVisible }) =>
          menuTriggerClasses({
            ...(surface === undefined ? {} : { surface }),
            active: sort.length > 0,
            open: isPressed,
            focusVisible: isFocusVisible,
          })
        }
      >
        <TriggerIcon className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
        {label}
        <ChevronDown className="size-(--size-icon-sm)" strokeWidth={2} aria-hidden />
      </AriaButton>
      <Popover placement="bottom start" className="w-80">
        <Dialog aria-label={copy.sorting.label} className="flex flex-col gap-1 p-2 outline-0">
          <Suspense fallback={<Skeleton label={copy.failed.loading} />}>
            <SortPanel fields={fields} sort={sort} onSortChange={onSortChange} />
          </Suspense>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
