"use client";

import { Activity } from "@sincpro/web-ui/components/activity/Activity";
import type { DirtyState } from "@sincpro/web-ui/components/record/DirtyActions";
import { isDockFloating } from "@sincpro/web-ui/components/record/dock";
import { RecordHeader } from "@sincpro/web-ui/components/record/RecordHeader";
import {
  RecordBlocking,
  RecordNoticeIndicator,
  splitNotices,
} from "@sincpro/web-ui/components/record/RecordNotices";
import { RecordRibbon } from "@sincpro/web-ui/components/record/RecordRibbon";
import { RecordSkeleton } from "@sincpro/web-ui/components/record/RecordSkeleton";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { useFormStyle } from "@sincpro/web-ui/foundations/form";
import { useViewStyle, type ViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import {
  createNoteRegistry,
  NoteRegistryContext,
} from "@sincpro/web-ui/primitives/field/note";
import { Tabs, TabsScope } from "@sincpro/web-ui/primitives/tabs/Tabs";
import { Metrics } from "@sincpro/web-ui/primitives/value/Metric";
import { RecordNotebook } from "@sincpro/web-ui/views/record/RecordNotebook";
import {
  RecordCounters,
  RecordPosition,
  RecordStatus,
} from "@sincpro/web-ui/views/record/RecordRailParts";
import { readRecord } from "@sincpro/web-ui/views/record/recordTree";
import * as slots from "@sincpro/web-ui/views/record/slots";
import { useActivityPanel } from "@sincpro/web-ui/views/record/useActivityPanel";
import { useRefusalInView } from "@sincpro/web-ui/views/record/useRefusalInView";
import { type ReactNode, useState, useSyncExternalStore } from "react";

/**
 * ARCHETYPE 2 — ONE record, written as a TREE.
 *
 * Context: the shape of a record is optional in a way a prop list cannot say.
 * Is there a rail? Are there tabs? Is there a pager? A prop list answers that
 * with `pager={undefined}`, and it needs several different mouths for one role
 * — the body above the notebook, the body inside it, the summary — so the
 * shape ends up hidden inside a record type. A tree says it out loud:
 * **if there is no `<Record.Pager />`, there is no pager.**
 *
 *     <Record identity={…}>
 *       <Record.Rail>
 *         <Record.Crumbs crumbs={…} />
 *         <Record.Pager index={12} total={80} onNext={…} />
 *         <Record.Smart links={…} />
 *         <Record.Metrics><Metric label="Debe" value="Bs 75,00" />…</Record.Metrics>
 *         <Record.Actions>…</Record.Actions>
 *         <Record.Status stages={…} current="posted" />
 *       </Record.Rail>
 *       <Record.Paper layout="horizontal">
 *         <InvoiceHeader />                 ← domain: a child, not a prop
 *         <Record.Pages current={page} onChange={setPage}>
 *           <Record.Page id="lines" label="líneas">…</Record.Page>
 *           <Record.Page id="payments" label="pagos" count={2}>…</Record.Page>
 *         </Record.Pages>
 *       </Record.Paper>
 *     </Record>
 *
 * ── Reading order IS screen order ───────────────────────────────────
 *
 * Whatever is written above `<Record.Pages>` is drawn above the notebook, and
 * whatever is written below it is drawn below the current page. With no
 * notebook, the paper is just its children in order. There is no third rule to
 * remember.
 *
 * ── What did NOT become a tree ──────────────────────────────────────
 *
 * `identity` stays a prop: a record without a name is not a record, so there
 * is no geometry to express by leaving it out. Same for `error` and `dirty` —
 * they are states of the whole record, not regions of it.
 */

export type RecordProps = {
  identity: slots.RecordIdentity;
  /** What failed when operating on the record. It goes with the blocking notices, first:
   *  between the rail and the paper (see `Record.Notice`), and is brought into view when it
   *  arrives. */
  error?: string | null;
  /** There are unsaved changes. Its presence REPLACES the action buttons with
   *  save and discard — see the note in `RecordHeader`. */
  dirty?: DirtyState;
  /**
   * Where the record is mounted — and so whether it sits on paper.
   *
   *     page    on the ground, on a white sheet (Odoo's `<sheet>`): the record owns the
   *             screen, the workspace's page or a panel.
   *     card    one surface, no ground: the record is already inside a card — a modal, a
   *             window. In compact density (the peek) it is always this.
   *
   * Say it whenever the mount is known (in the composer, `api.surface`): it is a fact of
   * WHERE the record is, and it does not change while the record is on screen. Omitted, the
   * sheet is guessed from the rail — crumbs, pager or actions mean a page — which flips the
   * whole tree under the paper the moment one of them appears or goes away.
   */
  placement?: "page" | "card";
  /** How this record is drawn — `traditional` or `modern`. Absent, the
   *  `ViewStyleProvider`'s: an application chooses once. */
  look?: ViewStyle;
  children?: ReactNode;
};

/** The record itself: it reads its tree (`readRecord`) and says where each part goes. */
export function Record({
  identity,
  error = null,
  dirty,
  placement,
  look,
  children,
}: RecordProps) {
  const copy = useUiCopy();
  const style = useViewStyle(look);
  const isCompact = useDensity() === "compact";
  /* «sections» (`FormStyleProvider`): the notebook's pages are not tabs but CARDS, one under
     the other, found by the index — the long record read top to bottom, nothing hidden
     behind a tab. */
  const isSectioned = useFormStyle() === "sections";

  const { rail, paper, activity } = readRecord(children);
  const { crumbs, pager, reload, actions, dock, status, metrics } = rail;
  const { blocking, rest } = splitNotices(paper.notices);
  const record = useRefusalInView({
    error,
    notices: blocking.length,
    isSaving: dirty?.saving === true,
  });
  const panel = useActivityPanel(activity);
  /* The notes of the record's fields and rows, which their cards register as they mount. */
  const [registry] = useState(createNoteRegistry);
  const notes = useSyncExternalStore(
    registry.subscribe,
    registry.snapshot,
    registry.snapshot,
  );

  /* The same question `RecordHeader` asks to draw the rail: asked differently here, a record
     with only a status drew a `chrome` rail light until the first keystroke, and dark from
     then on. */
  const hasRail =
    !isCompact &&
    (crumbs !== undefined ||
      pager !== undefined ||
      reload !== undefined ||
      actions !== undefined ||
      status !== undefined ||
      metrics !== undefined ||
      dirty !== undefined ||
      (dock !== undefined && !isDockFloating(dock, style, isCompact)));
  const surface = hasRail ? rail.surface : "canvas";

  const hasTabs = !isSectioned && paper.pages.length > 0;
  const currentId = hasTabs ? (paper.notebook?.current ?? paper.pages[0]?.id) : undefined;
  const tabs =
    currentId === undefined ? undefined : (
      <Tabs tabs={paper.pages} current={currentId} onSelect={paper.notebook?.onChange} />
    );
  /* What is on every page goes above the notebook, and then so do its tabs. */
  const isUnderFacts = paper.facts.length > 0 || paper.above.length > 0;

  return (
    /* The record knows the notes of its fields and rows: their cards register here. */
    <NoteRegistryContext value={registry}>
      {/* `flex-1`: the record takes the height its frame gives it, so on a phone the thumb
          bar (last in it, `mt-auto`) reaches the bottom of the screen even when the record is
          shorter than the screen. The extra height has no paint of its own: on a desk
          nothing changes.

          `isolate`: the record is its own stacking context. Its sticky rail and its floating
          dock carry z-indexes to stay over its own content — and without this they climbed
          over whatever the HOST lays on top of the record: a workspace's modal over a panel
          drew the record's «Ir a pagar» bar across the dialog. */}
      <article ref={record} className="isolate flex min-w-0 flex-1 flex-col">
        <NotebookScope tabs={hasTabs}>
          <RecordHeader
            railSurface={surface}
            paper={placement === undefined ? undefined : placement === "page"}
            ribbon={
              paper.ribbon === undefined ? undefined : <RecordRibbon {...paper.ribbon} />
            }
            width={paper.width}
            dirty={dirty}
            crumbs={crumbs}
            pager={
              pager === undefined && reload === undefined ? undefined : (
                <RecordPosition
                  pager={pager}
                  reload={reload}
                  style={style}
                  surface={surface}
                />
              )
            }
            actions={actions ?? undefined}
            dock={dock}
            look={style}
            status={
              status === undefined ? undefined : (
                <RecordStatus {...status} style={style} surface={surface} />
              )
            }
            icon={identity.icon}
            title={identity.title}
            subtitle={identity.subtitle ?? undefined}
            figure={identity.figure}
            tag={identity.tag}
            smart={
              rail.smart.length === 0 ? undefined : (
                <RecordCounters links={rail.smart} isInRail={hasRail} />
              )
            }
            metrics={metrics === undefined ? undefined : <Metrics {...metrics} />}
            aspects={isUnderFacts ? undefined : tabs}
            activity={
              activity === undefined ? undefined : (
                <Activity
                  {...activity}
                  alerts={rest}
                  alertsId={panel.noticesId}
                  open={panel.isOpen}
                  onToggle={panel.toggle}
                />
              )
            }
            activityLayout={activity === undefined ? undefined : (activity.layout ?? "auto")}
            blocking={
              blocking.length === 0 && error === null ? undefined : (
                <RecordBlocking
                  notices={blocking}
                  error={error}
                  errorHeading={copy.failed.operation}
                />
              )
            }
            indicator={
              rest.length === 0 &&
              (activity === undefined || notes.length === 0) ? undefined : (
                <RecordNoticeIndicator
                  notices={rest}
                  anchored={notes.map((entry) => ({ tone: entry.note.tone ?? "info" }))}
                  reveal={
                    activity === undefined
                      ? undefined
                      : { target: panel.noticesId, onReveal: panel.revealNotices }
                  }
                />
              )
            }
          >
            <RecordNotebook
              paper={paper}
              isSectioned={isSectioned}
              tabs={isUnderFacts ? tabs : undefined}
              currentId={currentId}
            />
          </RecordHeader>
        </NotebookScope>
      </article>
    </NoteRegistryContext>
  );
}

/** The notebook's tabs and its page share an id — only when there are tabs. */
function NotebookScope({ tabs, children }: { tabs: boolean; children: ReactNode }) {
  return tabs ? <TabsScope>{children}</TabsScope> : children;
}

Record.Skeleton = RecordSkeleton;
Record.Rail = slots.Rail;
Record.Crumbs = slots.Crumbs;
Record.Pager = slots.Pager;
Record.Reload = slots.Reload;
Record.Smart = slots.Smart;
Record.Metrics = slots.Metrics;
Record.Actions = slots.Actions;
Record.Dock = slots.Dock;
Record.Status = slots.Status;
Record.Paper = slots.Paper;
Record.Activity = slots.Activity;
Record.Facts = slots.Facts;
Record.Pages = slots.Pages;
Record.Page = slots.Page;
Record.Notice = slots.Notice;
Record.Ribbon = slots.Ribbon;
Record.Audit = slots.Audit;
