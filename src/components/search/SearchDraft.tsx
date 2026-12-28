"use client";

import type { CriteriaJoin } from "@sincpro/web-ui/components/search/criteria";
import { opLabel, type QueryDraft } from "@sincpro/web-ui/components/search/query";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { bySurface } from "@sincpro/web-ui/foundations/pickBy";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { Kbd } from "@sincpro/web-ui/primitives/hint/Kbd";
import { Tags } from "@sincpro/web-ui/primitives/tag/Tags";
import { CornerDownRight } from "lucide-react";
import type { ComponentProps } from "react";

/**
 * THE DRAFT, in the bar and not in the dropdown.
 *
 * While it is being built, the question is seen where it will end up: the chosen field
 * and the chosen comparison are chips in here, in front of
 * what is being written. The dropdown only OFFERS — if it also
 * said which step you are on, the state would live in two places and the
 * one that disappears on clicking outside would take half with it.
 *
 * Each chip of the draft is removed and chosen again: the field's
 * × returns to step 1, the comparison's to step 2.
 */
export function DraftChips({
  draft: { field, op: operator },
  landsIn,
  surface,
  onStep,
  onCloseGroup,
}: {
  draft: QueryDraft;
  /** The group left open, which what is written goes into. */
  landsIn: CriteriaJoin | undefined;
  surface: Surface;
  onStep: (step: Omit<QueryDraft, "text">) => void;
  onCloseGroup: () => void;
}) {
  const copy = useUiCopy();
  const chips: ComponentProps<typeof Tags>["items"][number][] = [];
  /* INSIDE WHAT is being written, first: it is what wraps
     the rest of the draft, and it is the only chip that is removed to
     CLOSE rather than to undo a step. Without it, `#and` opened
     a group and the only thing that said so was that the next question
     appeared in a place nobody chose by looking. */
  if (landsIn !== undefined)
    chips.push({
      id: "draft-group",
      label: copy.search.joins[landsIn === "not" ? "none" : landsIn],
      icon: CornerDownRight,
      selected: true,
      onRemove: onCloseGroup,
      removeLabel: copy.search.closeGroup,
    });
  if (field !== undefined)
    chips.push({
      id: "draft-field",
      label: field.label,
      note: field.through,
      selected: true,
      onRemove: () => onStep({}),
      removeLabel: copy.search.dropField,
    });
  if (field !== undefined && operator !== undefined)
    chips.push({
      id: "draft-op",
      label: opLabel(operator),
      note: operator,
      selected: true,
      onRemove: () => onStep({ field }),
      removeLabel: copy.search.dropOp,
    });
  return <Tags surface={surface} items={chips} />;
}

/**
 * What is being written.
 *
 * In the first step the input sits in a box of its own, so the completion can be drawn
 * right after what was typed —the same font, the same start— without being text in
 * the input. In the value step the box steps aside (`contents`).
 *
 * WITH A FIELD CHOSEN, what is written is the VALUE — and it is drawn
 * as the chip it will become, behind the other two. It is not an
 * ornament: the draft is read whole —«nombre · contiene · vent▌»—
 * before existing as a cut, so you see what it will end up as
 * before it ends up. And it is still the input: nothing is duplicated, and
 * nothing becomes a filter until somebody presses Enter or
 * chooses from the list.
 */
export function DraftInput({
  isValue,
  isAlone,
  ghost,
  surface,
  listId,
  activeOptionId,
  isOpen,
  value,
  ...input
}: {
  /** A field is chosen: what is written is its value. */
  isValue: boolean;
  /** Nothing is set beside it: it keeps more room for itself. */
  isAlone: boolean;
  /** What is left to write of the name being completed. */
  ghost: string | undefined;
  surface: Surface;
  /** The list of what is offered, which this input controls. */
  listId: string;
  activeOptionId: string | undefined;
  isOpen: boolean;
  value: string;
} & Omit<ComponentProps<"input">, "value">) {
  const copy = useUiCopy();
  return (
    <span
      className={
        isValue
          ? "contents"
          : `relative flex h-7 ${isAlone ? "min-w-24" : "min-w-16"} flex-1 items-center`
      }
    >
      <input
        {...input}
        value={value}
        /* Named even when a placeholder shows: a placeholder is not a label, and once
           chips are set there is none at all. */
        aria-label={copy.choice.search}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={activeOptionId}
        /* The width is asked for by the CONTENT —`field-sizing`— so the chip
           grows with what is written instead of reserving an empty band. Where it
           is not available, the input stretches as always. */
        style={isValue ? { fieldSizing: "content" } : undefined}
        className={
          isValue
            ? `min-w-16 rounded-pill px-2 py-0.5 text-micro outline-none ${bySurface(
                surface,
                "bg-primary/8 text-ink placeholder:text-muted",
                "bg-chrome-link/20 text-chrome-ink placeholder:text-chrome-muted",
              )}`
            : `h-7 w-full min-w-0 bg-transparent text-meta outline-none ${bySurface(surface, "text-ink placeholder:text-muted", "text-chrome-ink placeholder:text-chrome-muted")}`
        }
      />
      {ghost === undefined || isValue ? null : (
        <span
          aria-hidden
          data-ui="search.completion"
          className="pointer-events-none absolute inset-y-0 left-0 flex max-w-full items-center overflow-hidden text-meta whitespace-pre"
        >
          <span className="invisible">{value}</span>
          <span className={bySurface(surface, "text-muted", "text-chrome-muted")}>
            {ghost}
          </span>
          <span className="ml-1.5 inline-flex">
            <Kbd surface={surface}>Tab</Kbd>
          </span>
        </span>
      )}
    </span>
  );
}
