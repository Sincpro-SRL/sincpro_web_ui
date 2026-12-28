"use client";

import { FormSection } from "@sincpro/web-ui/components/form/Form";
import { Sheet } from "@sincpro/web-ui/components/form/Sheet";
import { RecordAudit } from "@sincpro/web-ui/components/record/RecordAudit";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import { TabsPanel } from "@sincpro/web-ui/primitives/tabs/Tabs";
import type { RecordPaperParts } from "@sincpro/web-ui/views/record/recordTree";
import type { ReactNode } from "react";

/**
 * The body of a record: its facts and what is written above the notebook, the notebook, and
 * what is written below it.
 *
 * Context: THE MARGIN of field notes lives OUTSIDE the paper, on the ground beside it —
 * Google-Docs style — and is laid out by `RecordHeader` (see THE MARGIN there). Nothing between
 * a field and that page box may be positioned: a note's card is absolute against the page, at
 * its field's height.
 */
export function RecordNotebook({
  paper,
  isSectioned,
  tabs,
  currentId,
}: {
  paper: RecordPaperParts;
  /** The pages are cards one under the other, found by the index, and not tabs. */
  isSectioned: boolean;
  /** The notebook's tabs when they go here, above the page: under what is global. */
  tabs: ReactNode;
  /** The page on screen, when the notebook has tabs to choose it. */
  currentId: string | undefined;
}) {
  const density = useDensity();
  const { above, below, facts } = paper;
  const hasTabs = tabs !== undefined;
  return (
    <div className="min-w-0">
      <div
        className={`flex min-w-0 flex-col ${byDensity(
          density,
          "gap-(--spacing-block) px-4 pt-(--spacing-block) pb-4",
          "gap-2.5 pt-2.5 pb-2",
        )}`}
      >
        <Sheet
          layout={paper.layout ?? "stacked"}
          columns={paper.columns ?? 2}
          index={paper.index}
          fields={facts.length === 0 ? undefined : facts}
          head={
            above.length === 0 && !hasTabs ? undefined : (
              <>
                {above}
                {hasTabs ? (
                  <div
                    className={`border-b border-line-strong ${byDensity(density, "-mx-4 px-4", "")}`}
                  >
                    {tabs}
                  </div>
                ) : null}
              </>
            )
          }
        >
          {isSectioned ? (
            paper.pages.map((page) => (
              <FormSection key={page.id} title={page.label}>
                {page.children}
              </FormSection>
            ))
          ) : currentId === undefined ? null : (
            <TabsPanel
              id={currentId}
              className={`flex min-w-0 flex-col ${byDensity(density, "gap-(--spacing-block)", "gap-2.5")}`}
            >
              {paper.pages.find((page) => page.id === currentId)?.children}
            </TabsPanel>
          )}
          {below}
        </Sheet>
      </div>
      {paper.audit === undefined ? null : <RecordAudit {...paper.audit} />}
    </div>
  );
}
