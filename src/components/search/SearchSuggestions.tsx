"use client";

import type { CriteriaJoin, RecordOption } from "@sincpro/web-ui/components/search/criteria";
import type {
  QueryField,
  QueryKind,
  QuerySuggestion,
} from "@sincpro/web-ui/components/search/query";
import { isSelectable, type SearchRow } from "@sincpro/web-ui/components/search/searchRows";
import type { SearchOffer } from "@sincpro/web-ui/components/search/useSearchOffer";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { keysLabel } from "@sincpro/web-ui/foundations/keys";
import { useKeyboardPlatform } from "@sincpro/web-ui/foundations/shortcut";
import { Kbd } from "@sincpro/web-ui/primitives/hint/Kbd";
import { MatchedText } from "@sincpro/web-ui/primitives/picker/MatchedText";
import { chosenTone } from "@sincpro/web-ui/primitives/tag/Tag";
import { Tags } from "@sincpro/web-ui/primitives/tag/Tags";
import {
  CalendarDays,
  ChevronRight,
  CornerDownRight,
  Hash,
  History,
  Link2,
  List,
  type LucideIcon,
  Search,
  SlidersHorizontal,
  ToggleLeft,
  Type,
} from "lucide-react";
import type { ReactNode } from "react";
/** How a record found reads in the dropdown, for one that does not fit «name + meta». */
export type RenderRecord = (
  record: RecordOption,
  state: { field: QueryField; query: string },
) => ReactNode;

/** What kind of field a row asks about, at a glance: its icon. */
const KIND_ICON: Record<QueryKind, LucideIcon> = {
  text: Type,
  number: Hash,
  date: CalendarDays,
  boolean: ToggleLeft,
  choice: List,
  relation: Link2,
};

/** The keys of the dropdown, each drawn as a key beside its word. */
function KeysHint({ keys }: { keys: readonly (readonly [readonly string[], string])[] }) {
  return (
    <p
      data-ui="search.keys"
      className="hidden flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-3 py-1.5 text-micro text-muted sm:flex"
    >
      {keys.map(([caps, word]) => (
        <span key={word} className="inline-flex items-center gap-1">
          {caps.map((cap) => (
            /* The dropdown is paper even under a bar on the chrome: the context would say chrome. */
            <Kbd key={cap} surface="canvas">
              {cap}
            </Kbd>
          ))}
          <span>{word}</span>
        </span>
      ))}
    </p>
  );
}

/**
 * What one row of the dropdown says. The row around it —its role, its mark, what pressing it
 * does— is the bar's; this is only its content, so every kind reads the same way:
 *
 *     ▢ Cliente : contiene andres           ▸     a question; ▸ opens its records
 *     ▢ Etiquetas  con «urg»                ▸     a field asked only by its values
 *         Andrés Pérez               1028457      a value under its row
 *         Buscar más…
 *     ⚙ Búsqueda avanzada…
 */
function SuggestionRow({
  item,
  open,
  onToggle,
  renderRecord,
}: {
  item: SearchRow;
  open: boolean;
  onToggle: () => void;
  renderRecord?: RenderRecord;
}) {
  const copy = useUiCopy();
  const indent = "ml-6 border-l border-line pl-2.5";

  if (item.kind === "status") {
    return (
      <span
        className={`min-w-0 truncate text-micro text-muted ${item.child === true ? indent : ""}`}
      >
        {item.text}
      </span>
    );
  }
  if (item.kind === "more") {
    return (
      <span
        className={`flex min-w-0 items-center gap-1.5 font-medium text-primary ${item.child === true ? indent : ""}`}
      >
        <Search className="size-(--size-icon-sm) shrink-0" strokeWidth={2} aria-hidden />
        {copy.search.moreRecords}
      </span>
    );
  }
  if (item.kind === "advanced") {
    return (
      <span className="-mx-2 -my-1.5 flex w-full min-w-0 items-center gap-2 border-t border-line px-2 pt-2 pb-1.5 font-medium text-primary">
        <SlidersHorizontal
          className="size-(--size-icon-sm) shrink-0"
          strokeWidth={2}
          aria-hidden
        />
        {copy.search.advanced}
      </span>
    );
  }

  if (item.kind === "heading") {
    return (
      <span className="min-w-0 truncate text-micro font-medium text-muted">{item.text}</span>
    );
  }
  if (item.kind === "recent") {
    return (
      <>
        <History
          className="size-(--size-icon-sm) shrink-0 text-muted"
          strokeWidth={2}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate text-ink">{item.criteria.label}</span>
      </>
    );
  }

  const one = item.suggestion;
  /* A VALUE under its row: the record's name with what was typed marked —it says why it is
     listed—, and what tells two of the same name apart on the right. */
  if (one.kind === "value" && item.child === true) {
    const query = item.query ?? "";
    return (
      <span className={`flex min-w-0 flex-1 items-baseline gap-2 ${indent}`}>
        {renderRecord !== undefined ? (
          renderRecord(one.option, { field: one.field, query })
        ) : (
          <>
            <span className="min-w-0 flex-1 truncate text-ink">
              <MatchedText text={one.option.name} query={query} />
            </span>
            {one.option.meta === undefined ? null : (
              <span className="shrink-0 text-micro text-muted tabular-nums">
                {one.option.meta}
              </span>
            )}
          </>
        )}
      </span>
    );
  }

  const Icon =
    one.kind === "literal"
      ? Search
      : one.kind === "condition" ||
          one.kind === "unfold" ||
          one.kind === "value" ||
          one.kind === "field"
        ? KIND_ICON[one.field.kind]
        : undefined;
  const opens = one.kind === "unfold" || (one.kind === "condition" && one.unfolds === true);

  return (
    <>
      {Icon === undefined ? null : (
        <Icon
          className="size-(--size-icon-sm) shrink-0 text-muted"
          strokeWidth={2}
          aria-hidden
        />
      )}
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <span className="shrink-0 font-medium text-ink">{one.label}</span>
        {one.kind === "condition" || one.kind === "literal" || one.kind === "value" ? (
          one.hint === "" ? null : (
            <>
              <span className="shrink-0 text-muted">:</span>
              <span className="min-w-0 truncate font-mono text-micro text-ink">
                {one.hint}
              </span>
            </>
          )
        ) : one.kind === "unfold" ? (
          <span className="min-w-0 truncate text-micro text-muted">
            {fillCopy(copy.search.unfoldHint, { text: one.hint })}
          </span>
        ) : one.kind === "field" && one.hint !== undefined ? (
          <span className="inline-flex shrink-0 items-center rounded-pill border border-line-strong bg-ink/5 px-2 py-0.5 text-micro text-muted">
            {one.hint}
          </span>
        ) : null}
      </span>
      {/* ▸ opens what is under the row, without choosing it. Not a button of its own: an
          option holds no control, and the keyboard has → for it. */}
      {!opens ? null : (
        <span
          aria-hidden
          title={open ? copy.search.fold : copy.search.unfold}
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
          className="-my-1 -mr-1 inline-flex shrink-0 items-center rounded-control p-1 text-muted hover:bg-ink/6 hover:text-ink"
        >
          <ChevronRight
            className={`size-(--size-icon-sm) transition-transform duration-(--duration-instant) ${
              open ? "rotate-90" : ""
            }`}
            strokeWidth={2}
          />
        </span>
      )}
      {!opens ? null : (
        <span className="sr-only">{open ? copy.search.fold : copy.search.unfold}</span>
      )}
    </>
  );
}

/** The id of an option of the dropdown: what the input says is the active one. */
export const searchOptionId = (listId: string, at: number): string => `${listId}-${at}`;

/**
 * WHAT IS OFFERED, and nothing more.
 *
 * The dropdown does not say which step you are on: that is already seen in the bar,
 * in chips, where it will end up. Here there are only the options — and the shape
 * is decided by what is being chosen, because choosing between chips and choosing
 * between rows are not the same gesture.
 *
 *     atributos       chips, because it is what will end up set
 *     comparaciones   chips in a small box: they are three symbols
 *     preguntas       «campo: valor» rows, as they will end up
 */
export function SearchSuggestions({
  listId,
  offer: { rows, suggestions, active, asTags, unfolded, ghost, mark },
  isAskingOperator,
  landsIn,
  hasPanel,
  hasBuilder,
  onPick,
  onChoose,
  onToggle,
  renderRecord,
}: {
  listId: string;
  offer: SearchOffer;
  isAskingOperator: boolean;
  /** The group left open, which what is chosen goes into. */
  landsIn: CriteriaJoin | undefined;
  hasPanel: boolean;
  hasBuilder: boolean;
  onPick: (suggestion: QuerySuggestion) => void;
  onChoose: (row: SearchRow) => void;
  onToggle: (id: string) => void;
  renderRecord?: RenderRecord;
}) {
  const copy = useUiCopy();
  const platform = useKeyboardPlatform();
  return (
    <div
      data-ui="search.suggestions"
      className={`absolute top-full z-30 mt-1 overflow-hidden rounded-ui-popover border border-ui-popover-border bg-ui-popover shadow-ui-popover ${
        /* As wide as what it offers, up to a reading width: two short rows stretched over a
       bar as wide as the page are two words lost in a band. */
        asTags ? "left-0 w-max max-w-full" : "left-0 w-full max-w-(--container-suggestions)"
      }`}
    >
      {/* WHERE WHAT IS CHOSEN WILL LAND. It goes above what is offered because it is
      the condition for everything below: the same question chosen lands in
      a different place depending on whether there is an open node or not. */}
      {landsIn === undefined ? null : (
        <div className="flex items-center gap-1.5 border-line border-b px-3 py-1.5 text-micro text-muted">
          <CornerDownRight className="size-3 shrink-0" strokeWidth={2} aria-hidden />
          <span className="min-w-0 truncate">{copy.search.landsHere}</span>
          <span className={`shrink-0 rounded-pill px-1.5 ${chosenTone("canvas")}`}>
            {copy.search.joins[landsIn === "not" ? "none" : landsIn]}
          </span>
        </div>
      )}
      {asTags ? (
        /* A LIST, not a strip. You are CHOOSING: the eye goes down a
       column and so does the keyboard. Twelve attributes folded into three
       rows are twelve things to sweep in zigzag to find one. */
        <div id={listId} className="max-h-72 overflow-y-auto p-1">
          <Tags
            stack
            surface="canvas"
            label={isAskingOperator ? copy.search.askOp : copy.search.askAttribute}
            items={suggestions.map((one, at) => ({
              id: one.id,
              label: one.label,
              ...(one.kind === "op"
                ? { note: one.op }
                : one.kind === "field" && one.hint !== undefined
                  ? { note: one.hint }
                  : {}),
              active: at === active,
              onSelect: () => onPick(one),
            }))}
          />
        </div>
      ) : (
        <>
          <div
            id={listId}
            role="listbox"
            aria-label={copy.search.suggestions}
            className="max-h-96 overflow-y-auto p-1"
          >
            {rows.map((item, at) =>
              item.kind === "heading" ? (
                /* A block's title is not an option: the keys skip it, a reader hears it as
               the group's start. */
                <div
                  key={item.id}
                  role="presentation"
                  className="px-2 pt-2 pb-0.5 first:pt-1"
                >
                  <SuggestionRow item={item} open={false} onToggle={() => {}} />
                </div>
              ) : (
                <div
                  key={item.id}
                  id={searchOptionId(listId, at)}
                  role="option"
                  aria-selected={at === active}
                  aria-disabled={item.kind === "status" ? true : undefined}
                  data-ui={
                    item.kind === "advanced"
                      ? "search.advanced"
                      : item.kind === "recent"
                        ? "search.recent"
                        : item.kind === "suggestion" && item.child !== true
                          ? "search.suggestion"
                          : "search.record"
                  }
                  /* The input keeps the focus: pressing an option must not take it. */
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    if (item.kind === "suggestion" && item.suggestion.kind === "unfold") {
                      onToggle(item.id);
                    } else onChoose(item);
                  }}
                  /* A pointer that MOVES over it, never one that was there: the list opens under a
                     mouse left near the bar, the browser says it entered, and Enter took that row
                     instead of the first. */
                  onMouseMove={isSelectable(item) ? () => mark(item.id) : undefined}
                  className={`flex w-full items-center gap-2 rounded-ui-option px-2 py-1.5 text-left text-meta transition-colors duration-(--duration-instant) ${
                    item.kind === "status" ? "cursor-default" : "cursor-pointer"
                  } ${
                    item.kind === "advanced" ? "mt-1" : ""
                  } ${at === active ? "bg-ui-option-active" : isSelectable(item) ? "hover:bg-ink/4" : ""}`}
                >
                  <SuggestionRow
                    item={item}
                    open={item.id === unfolded?.id}
                    onToggle={() => onToggle(item.id)}
                    renderRecord={renderRecord}
                  />
                </div>
              ),
            )}
          </div>
          {/* The keys, said once at the foot and drawn as keys — → is the one nobody
          guesses, Tab only while there is something to complete, and the two that
          leave the dropdown (the panel, the advanced search) only where they exist.
          Not on a phone: there are no keys to press. */}
          <KeysHint
            keys={[
              [["↑", "↓"], copy.search.keys.move],
              [[keysLabel("Enter", platform)], copy.search.keys.put],
              [["→"], copy.search.keys.open],
              ...(ghost === undefined ? [] : [[["Tab"], copy.search.keys.complete] as const]),
              [[keysLabel("Escape", platform)], copy.search.keys.undo],
              ...(!hasPanel
                ? []
                : [
                    [[keysLabel("Alt+ArrowDown", platform)], copy.search.keys.panel] as const,
                  ]),
              ...(!hasBuilder
                ? []
                : [[[keysLabel("Mod+Enter", platform)], copy.search.keys.advanced] as const]),
            ]}
          />
        </>
      )}
    </div>
  );
}
