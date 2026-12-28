import type { CriteriaPath } from "@sincpro/web-ui/components/search/criteria";
import type { QueryDraft } from "@sincpro/web-ui/components/search/query";
import { isUnfoldable, type SearchRow } from "@sincpro/web-ui/components/search/searchRows";
import type { SearchOffer } from "@sincpro/web-ui/components/search/useSearchOffer";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

/** What the keys of the bar act on: the question being written, what is offered for it, the
 *  pieces already set, and the gestures the pointer has too. */
export type SearchKeyboard = {
  draft: QueryDraft;
  offer: SearchOffer;
  pieces: readonly (readonly CriteriaPath[])[];
  /** The piece marked, by its place in `pieces`. */
  marked: number | null;
  hasPanel: boolean;
  /** A relation is asked by its records: it has no comparison step to go back to. */
  isAskedByRecords: boolean;
  isGroupOpen: boolean;
  canTakeBack: () => boolean;
  onWrite: (text: string) => void;
  onStep: (step: Omit<QueryDraft, "text">) => void;
  onMark: (piece: number | null) => void;
  onEditPiece: (piece: number) => void;
  onRemovePiece: (piece: readonly CriteriaPath[]) => void;
  onTakeBack: () => void;
  onPick: (suggestion: NonNullable<SearchOffer["completion"]>) => void;
  onChoose: (row: SearchRow | undefined) => void;
  onToggle: (id: string) => void;
  onOffer: (isOffering: boolean) => void;
  onCloseGroup: () => void;
  onOpenPanel: () => void;
  /** Absent when the bar has no builder. */
  onOpenBuilder: (() => void) | undefined;
};

type KeyEvent = ReactKeyboardEvent<HTMLInputElement>;

/** One thing the keys do. It answers whether the key was its own: the next ones do not see it. */
type KeyStep = (event: KeyEvent, bar: SearchKeyboard) => boolean;

/** The key is used up: the text does not see it. */
function take(event: KeyEvent): true {
  event.preventDefault();
  return true;
}

/** Used up for whoever is around too: Escape in a bar inside a dialog must not close it. */
function takeWhole(event: KeyEvent): true {
  event.stopPropagation();
  return take(event);
}

const isAtEnd = (event: KeyEvent, { draft }: SearchKeyboard) =>
  event.currentTarget.selectionStart === draft.text.length;

/** THE BAR'S OWN KEYS, before anything is read as text.
 *  Mod+Enter: the advanced search, from where the hands already are.
 *  Alt+↓: the panel, its first option focused — the combobox's «open the list».
 *  Mod+Z on the empty bar: the last removal, back. */
const shortcuts: KeyStep = (event, bar) => {
  const hasModifier = event.metaKey || event.ctrlKey;
  if (event.key === "Enter" && hasModifier && bar.onOpenBuilder !== undefined) {
    bar.onOpenBuilder();
    return take(event);
  }
  if (event.key === "ArrowDown" && event.altKey && bar.hasPanel) {
    bar.onOpenPanel();
    return take(event);
  }
  if (
    event.code === "KeyZ" &&
    hasModifier &&
    !event.shiftKey &&
    bar.draft.text === "" &&
    bar.canTakeBack()
  ) {
    bar.onTakeBack();
    return take(event);
  }
  return false;
};

/** A PIECE MARKED. ← on the empty bar marks the last one; ← → walk them, Delete or
 *  Backspace removes the marked one (with its «Deshacer»), Enter edits it —its value
 *  in place when it has one, the builder otherwise— and Escape lets it go.
 *  Backspace used to remove the last chip at once: one key too many on an empty
 *  bar and a filter was gone without a word. Now the first press shows what the
 *  second one will take. Any other key goes back to writing. */
const markedPiece: KeyStep = (event, bar) => {
  const { marked, pieces } = bar;
  if (marked === null) return false;
  const piece = pieces[marked];
  if (event.key === "ArrowLeft") {
    bar.onMark(Math.max(0, marked - 1));
    return take(event);
  }
  if (event.key === "ArrowRight") {
    bar.onMark(marked + 1 < pieces.length ? marked + 1 : null);
    return take(event);
  }
  if ((event.key === "Backspace" || event.key === "Delete") && piece !== undefined) {
    bar.onMark(null);
    bar.onRemovePiece(piece);
    return take(event);
  }
  if (event.key === "Enter" && piece !== undefined) {
    bar.onEditPiece(marked);
    return take(event);
  }
  bar.onMark(null);
  return event.key === "Escape" ? takeWhole(event) : false;
};

/** ← and Backspace with nothing written go back: to the last piece set, or one step of the
 *  draft — the comparison, then the field. */
const goingBack: KeyStep = (event, bar) => {
  const { field, op: operator, text } = bar.draft;
  if (text !== "") return false;
  if (field === undefined) {
    if (event.key !== "ArrowLeft" && event.key !== "Backspace") return false;
    if (bar.pieces.length === 0) return false;
    bar.onMark(bar.pieces.length - 1);
    return take(event);
  }
  if (event.key !== "Backspace") return false;
  bar.onStep(operator !== undefined && !bar.isAskedByRecords ? { field } : {});
  return take(event);
};

/** Tab TAKES the completion drawn in grey: «cli» + Tab is «cliente», chosen as the
 *  field, the way a terminal completes. Without a completion Tab is Tab. */
const completing: KeyStep = (event, bar) => {
  const { completion } = bar.offer;
  if (event.key !== "Tab" || event.shiftKey) return false;
  if (completion === undefined || !isAtEnd(event, bar)) return false;
  bar.onPick(completion);
  return take(event);
};

/** The arrows TRAVERSE what is offered and Enter takes what is
 *  marked. Without this, typing «#nom» and going down did nothing: the
 *  list was seen and could not be touched without the mouse, which is
 *  precisely what a search bar cannot ask for. ↓ on the closed empty bar
 *  opens what it offers. */
const walking: KeyStep = (event, { draft, offer, onOffer }) => {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return false;
  if (offer.isOpen) {
    offer.move(event.key === "ArrowDown" ? 1 : -1);
    return take(event);
  }
  if (event.key === "ArrowDown" && draft.text === "" && draft.field === undefined) {
    onOffer(true);
    return take(event);
  }
  return true;
};

/** The row what is marked hangs from: ← on it closes it. */
function parentOf({ activeRow, unfoldedId }: SearchOffer): string | undefined {
  if (activeRow === undefined || unfoldedId === null) return undefined;
  if (activeRow.kind === "suggestion" && activeRow.suggestion.kind === "value")
    return activeRow.suggestion.under;
  const isUnderIt = activeRow.kind === "status" || activeRow.kind === "more";
  return isUnderIt || activeRow.id === unfoldedId ? unfoldedId : undefined;
}

/** A row that opens what is under it with → (or its ▸). */
const opensUnder = (row: SearchRow | undefined): row is SearchRow =>
  row?.kind === "suggestion" && row.child !== true && isUnfoldable(row.suggestion);

/** → OPENS what is under the marked row —a relation's records, an enum's values—
 *  and ← closes it and goes back to the row, the way a tree and Odoo's bar do.
 *  Only with the caret at the end: in the middle of the text the arrows are still
 *  the text's. */
const unfolding: KeyStep = (event, bar) => {
  const { offer } = bar;
  if (!offer.isOpen || !isAtEnd(event, bar)) return false;
  if (event.key === "ArrowRight" && opensUnder(offer.activeRow)) {
    if (offer.activeRow.id === offer.unfoldedId) return true;
    bar.onToggle(offer.activeRow.id);
    return take(event);
  }
  if (event.key === "ArrowLeft" && offer.unfoldedId !== null) {
    const parent = parentOf(offer);
    if (parent === undefined) return true;
    offer.fold(parent);
    return take(event);
  }
  return false;
};

/** Enter takes what is MARKED, which starts out being the first — and the
 *  first is the most likely: with «test» the first text field,
 *  with «<= 100» the only one that can answer it. */
const choosing: KeyStep = (event, { offer, onChoose }) => {
  if (event.key !== "Enter") return false;
  if (offer.isOpen) onChoose(offer.activeRow);
  return take(event);
};

/** The last thing done, undone. Answers whether there was one. */
function undoLast({ draft, offer, ...bar }: SearchKeyboard): boolean {
  if (offer.unfoldedId !== null && offer.isOpen) {
    offer.fold(offer.unfoldedId);
    return true;
  }
  if (draft.text !== "") {
    bar.onWrite("");
    return true;
  }
  if (draft.op !== undefined) {
    /* A relation searched by its records skipped the comparison: undoing goes
       back to choosing the field, not to a step it never showed. */
    bar.onStep(bar.isAskedByRecords ? {} : { field: draft.field });
    return true;
  }
  if (draft.field !== undefined) {
    bar.onStep({});
    return true;
  }
  /* And at the end, the group: the last thing opened is the last thing undone. */
  if (bar.isGroupOpen) {
    bar.onCloseGroup();
    return true;
  }
  /* Nothing left to undo but what the empty bar offers: it closes. */
  if (offer.isOpen) bar.onOffer(false);
  return offer.isOpen;
}

/** Escape UNDOES, one step at a time and always the last: first what is
 *  unfolded, then what is written, then the comparison, then the field. Whoever
 *  got the field wrong wants to change it, not start over — and
 *  whoever is not building anything does not expect anything to happen.
 *
 *  Before, it only dismantled the step when a field had already been chosen,
 *  so with «vent» half-written it did nothing: the key that
 *  everybody presses to undo did not undo.
 *
 *  With nothing to undo, Escape is not the bar's and goes on to whoever owns it. */
const undoing: KeyStep = (event, bar) =>
  event.key === "Escape" && undoLast(bar) && takeWhole(event);

const STEPS: readonly KeyStep[] = [
  shortcuts,
  markedPiece,
  goingBack,
  completing,
  walking,
  unfolding,
  choosing,
  undoing,
];

/** A key pressed in the bar: the first step that knows it takes it. */
export function onSearchKey(event: KeyEvent, bar: SearchKeyboard): void {
  STEPS.some((step) => step(event, bar));
}
