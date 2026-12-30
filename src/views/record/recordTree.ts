import type { SheetField } from "@sincpro/web-ui/components/form/Sheet";
import type { ReloadControlProps } from "@sincpro/web-ui/components/listing/ReloadControl";
import type { RecordDockProps } from "@sincpro/web-ui/components/record/ActionDock";
import type { Crumb } from "@sincpro/web-ui/components/record/Breadcrumb";
import type { RecordAuditProps } from "@sincpro/web-ui/components/record/RecordAudit";
import type { RecordNoticeSpec } from "@sincpro/web-ui/components/record/RecordNotices";
import type { RecordRibbonProps } from "@sincpro/web-ui/components/record/RecordRibbon";
import {
  flatten,
  loose,
  readSlot,
  readSlots,
  slotOf,
} from "@sincpro/web-ui/foundations/slots";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import type { MetricsProps } from "@sincpro/web-ui/primitives/value/Metric";
import * as slots from "@sincpro/web-ui/views/record/slots";
import type { ReactNode } from "react";

/** What the rail of a record holds: my place in front of it, and what can be done. */
export type RecordRailParts = {
  surface: Surface;
  crumbs: readonly Crumb[] | undefined;
  pager: slots.RecordPager | undefined;
  reload: ReloadControlProps | undefined;
  smart: readonly slots.SmartLink[];
  metrics: MetricsProps | undefined;
  actions: ReactNode;
  dock: RecordDockProps | undefined;
  status: slots.StatusProps | undefined;
};

/** What the paper of a record holds, in the order it is read. */
export type RecordPaperParts = {
  layout: slots.PaperProps["layout"];
  columns: slots.PaperProps["columns"];
  width: slots.PaperProps["width"];
  index: slots.PaperProps["index"];
  facts: readonly SheetField[];
  ribbon: RecordRibbonProps | undefined;
  audit: RecordAuditProps | undefined;
  notices: readonly RecordNoticeSpec[];
  notebook: slots.PagesProps | undefined;
  pages: readonly slots.PageProps[];
  /** What is written above the notebook, and what is written below it. Without a notebook
   *  everything is below: the paper is its children in order, and there is no second rule. */
  above: readonly ReactNode[];
  below: readonly ReactNode[];
};

export type RecordTree = {
  rail: RecordRailParts;
  paper: RecordPaperParts;
  activity: slots.RecordActivityProps | undefined;
};

/**
 * What the children of a `Record` say, read once: each region with what it was written with,
 * and the rest of the paper in reading order.
 *
 * Context: it is a function of the children and nothing else, so what a tree MEANS — a notice
 * written at the top is on the record as one inside the paper is, a loose node goes on the
 * paper — is read here and tested without drawing it.
 */
export function readRecord(children: ReactNode): RecordTree {
  const top = flatten(children);
  const rail = readSlot(top, slots.Rail);
  const onRail = flatten(rail?.children);
  const paper = readSlot(top, slots.Paper);
  /* The escape hatch: what the archetype did not foresee is drawn anyway, on the paper.
     Something showing up here is the sign that the archetype is missing a piece. */
  const onPaper = [...flatten(paper?.children), ...loose(top, ["rail", "paper", "activity"])];
  const notebook = readSlot(onPaper, slots.Pages);
  const notebookAt = onPaper.findIndex((node) => slotOf(node) === "pages");
  const free = (nodes: readonly ReactNode[]) =>
    nodes.filter((node) => slotOf(node) === undefined);

  return {
    rail: {
      surface: rail?.surface ?? "canvas",
      crumbs: readSlot(onRail, slots.Crumbs)?.crumbs,
      pager: readSlot(onRail, slots.Pager),
      reload: readSlot(onRail, slots.Reload),
      smart: readSlot(onRail, slots.Smart)?.links ?? [],
      metrics: readSlot(onRail, slots.Metrics),
      actions: readSlot(onRail, slots.Actions)?.children,
      dock: readSlot(onRail, slots.Dock),
      status: readSlot(onRail, slots.Status),
    },
    paper: {
      layout: paper?.layout,
      columns: paper?.columns,
      width: paper?.width,
      index: paper?.index,
      facts: readSlot(onPaper, slots.Facts)?.fields ?? [],
      ribbon: readSlot(onPaper, slots.Ribbon),
      audit: readSlot(onPaper, slots.Audit),
      notices: readSlots(onPaper, slots.Notice),
      notebook,
      pages: readSlots(flatten(notebook?.children), slots.Page),
      above: notebookAt === -1 ? [] : free(onPaper.slice(0, notebookAt)),
      below: free(notebookAt === -1 ? onPaper : onPaper.slice(notebookAt + 1)),
    },
    activity: readSlot(top, slots.Activity),
  };
}
