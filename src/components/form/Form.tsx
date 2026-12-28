"use client";

import {
  FormGroupScope,
  useFormIndexEntry,
  useInFormGroup,
} from "@sincpro/web-ui/components/form/FormIndex";
import { useDensity } from "@sincpro/web-ui/foundations/density";
import { InCardScope, useFormStyle, useInCard } from "@sincpro/web-ui/foundations/form";
import { byDensity } from "@sincpro/web-ui/foundations/pickBy";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Hint } from "@sincpro/web-ui/primitives/hint/Hint";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  THE COMPOSITION OF A FORM: the section and the footer.
 *
 *  It lives in `contexts/form` and not beside the controls because it is not a control:
 *  it is what ARRANGES them. `TextInput` does not know a form exists —it is used
 *  the same inside a cell, a filter or a dialog— and a section does not
 *  know which fields will be put inside it. They are two layers and so they are two
 *  folders: `primitives/field` is WITH WHAT you write, this is HOW it is put together.
 * ==================================================================== */

/* A section of sections is a heading over them, not one more card: each one inside is a card
   already, and a box around boxes says nothing (web-framework's record of two aggregates — a
   member and their account — read as a card holding four). */
const OF_SECTIONS =
  "has-[>[data-ui='form.section']]:gap-6 has-[>[data-ui='form.section']]:divide-y-0 has-[>[data-ui='form.section']]:border-0 has-[>[data-ui='form.section']]:bg-transparent has-[>[data-ui='form.section']]:px-0 has-[>[data-ui='form.section']]:*:py-0";

/** A group of fields with its name and its status.
 *
 *  The `status` is the only thing worth copying from the old console: every
 *  section said `Required` or `(Incomplete)` in its header, so you could see
 *  **what was missing without opening any of them**. Our version forced you to
 *  go into every aspect to discover it was empty. */
export function FormSection({
  title,
  hint,
  status,
  actions,
  columns = 1,
  children,
}: {
  /** Absent when the surface already named the form — a dialog title is the
   *  section, and repeating «parámetros» under it is a second chrome. */
  title?: string;
  hint?: string;
  /** Context: the tones are the system's and not two names of their own. `falta`
   *  and `listo` were a third scale of meaning that only existed here, and it
   *  forced you to translate it in order to paint the same pill. */
  status?: { label: string; tone?: Tone };
  /** The buttons of THIS section: "add a rule", "copy from the last order". They
   *  go in the header and not at the end: what goes at the end closes the whole
   *  form, and mixing them makes you doubt what saves what. */
  actions?: ReactNode;
  /** How many columns of fields. In compact it goes back to a single one without
   *  asking: two columns in 480 px are two half columns. Three is the ceiling —
   *  at the fourth, the label and the value no longer fit on the same line. */
  columns?: 1 | 2 | 3;
  children: ReactNode;
}) {
  const density = useDensity();
  const style = useFormStyle();
  const settings = style === "settings";
  // Inside a card it is a group of that card: no box of its own, and no line in the index.
  const inCard = useInCard();
  const sections = style === "sections" && !inCard;
  // Under a group's name a card is one level down.
  const grouped = useInFormGroup();
  const CardTitle = grouped ? "h3" : "h2";
  const indexed = useFormIndexEntry(settings || sections ? title : undefined);
  const asGrid = columns > 1 && density === "comfortable";
  const grid = columns === 3 ? "grid-cols-3" : "grid-cols-2";
  const withHeader =
    title !== undefined ||
    status !== undefined ||
    hint !== undefined ||
    actions !== undefined;
  if (settings) {
    /* «settings»: the section is a TITLE over a card of rows, one under the other, a hairline
       between them — `columns` does not apply, a row already has its two. The title and its
       help sit above the card, on the ground: the card holds only what is answered, so a page
       of five cards reads as five named blocks and not as five boxes that each start with a
       heading. `@container`: each row measures the card to decide whether its label still
       fits beside the control (`grid-setting`). */
    return (
      <section
        id={indexed}
        data-ui="form.section"
        className="flex min-w-0 scroll-mt-3 flex-col gap-2.5"
      >
        {withHeader ? (
          <header className="flex min-w-0 flex-wrap items-end gap-x-2.5 gap-y-1">
            {title === undefined && hint === undefined ? null : (
              <div className="flex min-w-0 flex-col gap-0.5">
                {/* `h2`: a card is a part of the screen under its title, not a group inside
                    another — the dense sheet's `h3` skipped a level here. In the title step,
                    not the label's: at the same size and weight as «Usuario» the section's
                    name read as one more field. */}
                {title === undefined ? null : (
                  <h2 className="min-w-0 text-title font-semibold text-ink">{title}</h2>
                )}
                {hint === undefined ? null : (
                  <p className="max-w-prose text-meta text-muted">{hint}</p>
                )}
              </div>
            )}
            {status === undefined ? null : <Tag tone={status.tone}>{status.label}</Tag>}
            {actions === undefined ? null : (
              <span className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</span>
            )}
          </header>
        ) : null}
        <div
          data-ui="form.card"
          className={`@container flex min-w-0 flex-col divide-y divide-line rounded-ui-card border border-ui-card-border bg-ui-card px-5 *:py-3.5 ${OF_SECTIONS}`}
        >
          {children}
        </div>
      </section>
    );
  }
  if (sections) {
    /* «sections»: the settings' card, the dense sheet's body — label | value in its columns,
       not rows that explain themselves. A group inside stays a group (`InCardScope`). */
    return (
      <section
        id={indexed}
        data-ui="form.section"
        className={`@container flex min-w-0 scroll-mt-3 flex-col rounded-ui-card border border-ui-card-border bg-ui-card ${byDensity(density, "gap-3 px-5 py-4", "gap-2 px-3 py-3")}`}
      >
        {withHeader ? (
          <header className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            {/* A title starts with a capital: a notebook page's label («pago») is written
                lowercase for its tab, and as a card's heading it read like a typo. */}
            {title === undefined ? null : (
              <CardTitle
                className={`min-w-0 font-semibold text-ink first-letter:uppercase ${grouped ? "text-lead" : "text-title"}`}
              >
                {title}
              </CardTitle>
            )}
            {hint === undefined ? null : <Hint>{hint}</Hint>}
            {status === undefined ? null : <Tag tone={status.tone}>{status.label}</Tag>}
            {actions === undefined ? null : (
              <span className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</span>
            )}
          </header>
        ) : null}
        <InCardScope>
          <div
            className={`min-w-0 ${
              asGrid
                ? `grid ${grid} gap-x-8 ${byDensity(density, "gap-y-3.5", "gap-y-2.5")}`
                : `flex flex-col ${byDensity(density, "gap-3.5", "gap-2.5")}`
            }`}
          >
            {children}
          </div>
        </InCardScope>
      </section>
    );
  }
  return (
    <section className={`flex min-w-0 flex-col ${byDensity(density, "gap-3", "gap-2")}`}>
      {withHeader ? (
        <header className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          {title === undefined && hint === undefined ? null : (
            <h3 className="flex min-w-0 items-center gap-1 text-meta font-medium text-ink">
              {title === undefined ? null : (
                <span className={inCard ? "min-w-0" : "min-w-0 truncate"}>{title}</span>
              )}
              {hint === undefined ? null : <Hint>{hint}</Hint>}
            </h3>
          )}
          {status === undefined ? null : <Tag tone={status.tone}>{status.label}</Tag>}
          {actions === undefined ? null : (
            <span className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</span>
          )}
        </header>
      ) : null}
      <div
        className={`min-w-0 ${
          asGrid
            ? `grid ${grid} gap-x-8 ${byDensity(density, "gap-y-3.5", "gap-y-2.5")}`
            : `flex flex-col ${byDensity(density, "gap-3.5", "gap-2.5")}`
        }`}
      >
        {children}
      </div>
    </section>
  );
}

/** What closes a form. One primary, on the right.
 *
 *  Cancel sits just to the left of that primary: the two answers to «what do
 *  I do with what I wrote». Destroy sits on the far left. Stuck to the
 *  primary, a stray click or an Enter lands on the thing that cannot be
 *  undone. The sentence, when there is one, stays with the destroy side —
 *  it is the warning, not a third button.
 *
 *  Context: on a phone (below `sm`, the 40rem of `--container-handheld`) the bar sticks
 *  to the bottom of whatever scrolls the form —the window, or a bottom sheet's body— so
 *  the primary stays under the thumb while the fields go by, instead of waiting at the
 *  end of a form three screens long. Sticky and not fixed: it is the last thing in the
 *  form, so at the end it settles in its own place and covers nothing. On a desk it is
 *  exactly the static bar it always was. */
export function FormActions({
  primary,
  secondary,
  danger,
  aside,
}: {
  primary: ReactNode;
  secondary?: ReactNode;
  /** Destroy. Far from the primary. Red belongs here, not on cancel. */
  danger?: ReactNode;
  /** What has to be said before pressing: "this cannot be undone". */
  aside?: ReactNode;
}) {
  return (
    <div
      data-form-actions=""
      className="flex flex-wrap items-center gap-2 border-t border-line pt-3.5 max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:bg-surface max-sm:safe-bottom"
    >
      {danger}
      {aside === undefined ? null : (
        <span className="min-w-0 text-micro text-muted">{aside}</span>
      )}
      <span className="ml-auto flex items-center gap-2">
        {secondary}
        {primary}
      </span>
    </div>
  );
}

/**
 * Several sections under one name: a member's data, standing and contact; then their account's.
 *
 *     <FormGroup title="Member" status={{ label: "Active", tone: "good" }}>
 *       <FormSection title="Personal data">…</FormSection>
 *       <FormSection title="Contact">…</FormSection>
 *     </FormGroup>
 *     <FormGroup title="Payments" columns={2}>…two cards…</FormGroup>
 *
 * It is a heading over its sections, never a card around their cards, and in the index its name
 * holds theirs: a page of eight cards about three things reads as three. `columns` puts its
 * sections side by side where they fit.
 */
export function FormGroup({
  title,
  status,
  hint,
  actions,
  columns = 1,
  children,
}: {
  title: string;
  status?: { label: string; tone?: Tone };
  hint?: string;
  /** What is done to the whole group. */
  actions?: ReactNode;
  columns?: 1 | 2;
  children: ReactNode;
}) {
  const density = useDensity();
  const indexed = useFormIndexEntry(title);
  return (
    <section
      id={indexed}
      data-ui="form.group"
      className={`@container/group flex min-w-0 scroll-mt-3 flex-col ${byDensity(density, "gap-3", "gap-2")}`}
    >
      <header className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="min-w-0 text-title font-semibold text-ink first-letter:uppercase">
          {title}
        </h2>
        {hint === undefined ? null : <Hint>{hint}</Hint>}
        {status === undefined ? null : <Tag tone={status.tone}>{status.label}</Tag>}
        {actions === undefined ? null : (
          <span className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</span>
        )}
      </header>
      <FormGroupScope>
        <div
          className={`min-w-0 ${columns === 2 ? "grid items-start @2xl/group:grid-cols-2" : "flex flex-col"} ${byDensity(density, "gap-4", "gap-3")}`}
        >
          {children}
        </div>
      </FormGroupScope>
    </section>
  );
}
