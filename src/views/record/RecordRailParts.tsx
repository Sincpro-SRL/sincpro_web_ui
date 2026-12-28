"use client";

import {
  ReloadControl,
  type ReloadControlProps,
} from "@sincpro/web-ui/components/listing/ReloadControl";
import { Pager } from "@sincpro/web-ui/components/record/Pager";
import { SmartButton, SmartButtons } from "@sincpro/web-ui/components/record/SmartButtons";
import { StatusBar } from "@sincpro/web-ui/components/record/StatusBar";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import type { ViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import type { RecordPager, SmartLink, StatusProps } from "@sincpro/web-ui/views/record/slots";

/**
 * The status's two questions: where it is, and below it what happened to get there.
 *
 * Context: stacked in one block. Side by side they competed for width with the buttons and
 * both ended up truncated; one under the other, each has its whole line.
 */
export function RecordStatus({
  stages,
  current,
  failed = false,
  onSelect,
  /* The modern style's state is a pill of pills — the actions' shape; the traditional one,
     Odoo's track. */
  style,
  look = style === "modern" ? "segmented" : undefined,
  surface,
  children,
}: StatusProps & { style: ViewStyle; surface: Surface }) {
  return (
    <div className="flex min-w-0 flex-col items-end gap-1.5">
      {stages === undefined ? null : (
        <StatusBar
          stages={stages}
          current={current ?? stages[0]?.id ?? ""}
          failed={failed}
          surface={surface}
          look={look}
          onSelect={onSelect}
        />
      )}
      {children}
    </div>
  );
}

/** Which of eighty, and reading it again. */
export function RecordPosition({
  pager,
  reload,
  style,
  surface,
}: {
  pager: RecordPager | undefined;
  reload: ReloadControlProps | undefined;
  style: ViewStyle;
  surface: Surface;
}) {
  return (
    <span className="flex items-center gap-3">
      {reload === undefined ? null : <ReloadControl {...reload} />}
      {pager === undefined ? null : (
        <Pager
          index={pager.index}
          total={pager.total}
          surface={surface}
          onPrev={pager.onPrev}
          onNext={pager.onNext}
          keys={pager.keys}
          /* The modern style's position stands out: a translucent pill. */
          look={style === "modern" ? "pill" : "plain"}
        />
      )}
    </span>
  );
}

/** What hangs off the record, with its counts: one line in the rail, two on the sheet. */
export function RecordCounters({
  links,
  isInRail,
}: {
  links: readonly SmartLink[];
  isInRail: boolean;
}) {
  return (
    <SmartButtons>
      {links.map((link) => (
        <SmartButton
          key={link.label}
          icon={link.icon}
          count={link.count}
          label={link.label}
          layout={isInRail ? "inline" : "stacked"}
          onClick={link.onClick}
        />
      ))}
    </SmartButtons>
  );
}
