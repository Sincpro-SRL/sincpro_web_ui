"use client";

import { recipe } from "@sincpro/web-ui/foundations/variants";
import {
  FieldButton,
  FieldGroup,
  fieldGroupStyles,
} from "@sincpro/web-ui/primitives/field/aria";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { CalendarDays } from "lucide-react";
import type { ReactNode } from "react";
import { DateInput, DateSegment, Dialog, type GroupProps } from "react-aria-components";

const segment = recipe({
  base: "rounded-mark px-0.5 tabular-nums caret-transparent outline-0 type-literal:px-0 forced-color-adjust-none",
  variants: {
    isPlaceholder: { true: "text-muted" },
    isDisabled: { true: "text-muted forced-colors:text-[GrayText]" },
    isFocused: {
      true: "bg-primary text-surface forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
    },
  },
});

/** The typed segments inside the field box. */
export function Segments({ slot }: { slot?: "start" | "end" }) {
  return (
    <DateInput slot={slot} className="flex min-w-0 items-center px-2.5 whitespace-nowrap">
      {(part) => <DateSegment segment={part} className={segment} />}
    </DateInput>
  );
}

/** The box of a date or a time typed without a calendar. The segments ARE the box: a `FieldGroup` around them read the field's wiring too, and both elements carried
 *  the same id and the same name. */
export function SegmentsBox(keys: Partial<Pick<GroupProps, "onFocus" | "onKeyDownCapture">>) {
  return (
    <DateInput
      data-ui="control"
      {...keys}
      className={(state) =>
        fieldGroupStyles({ ...state, className: "px-2.5 whitespace-nowrap" })
      }
    >
      {(part) => <DateSegment segment={part} className={segment} />}
    </DateInput>
  );
}

/** The typed segments and, from the button beside them, the calendar they can be picked on. */
export function SegmentsWithCalendar({
  segments = <Segments />,
  calendar,
  ...keys
}: Partial<Pick<GroupProps, "onFocus" | "onKeyDownCapture">> & {
  segments?: ReactNode;
  calendar: ReactNode;
}) {
  return (
    <>
      <FieldGroup {...keys}>
        {segments}
        <FieldButton className="mr-1 ml-auto">
          <CalendarDays aria-hidden className="size-(--size-icon-md)" strokeWidth={2} />
        </FieldButton>
      </FieldGroup>
      <Popover placement="bottom end">
        <Dialog className="p-3 outline-0">{calendar}</Dialog>
      </Popover>
    </>
  );
}
