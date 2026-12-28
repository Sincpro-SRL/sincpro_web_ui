"use client";

import { useSearchSettings } from "@sincpro/web-ui/components/search/context";
import {
  at,
  type BuiltCondition,
  type BuiltFilter,
  criteriaId,
  type CriteriaJoin,
  type CriteriaPath,
  facetPaths,
  filterCriteria,
  joinWithId,
  type RecordOption,
  removeAt,
  replaceAt,
  type SearchCriteria,
} from "@sincpro/web-ui/components/search/criteria";
import { CriteriaChips } from "@sincpro/web-ui/components/search/CriteriaChips";
import {
  cutsColumnsOf,
  CutsPanel,
  useCutsPanel,
} from "@sincpro/web-ui/components/search/CutsPanel";
import { quickFilters, searchPlaceholder } from "@sincpro/web-ui/components/search/discover";
import type { ModelDefinition } from "@sincpro/web-ui/components/search/model";
import {
  chipParts,
  conditionCriteria,
  fieldKey,
  type QueryDraft,
  type QueryField,
  queryFields,
  type QuerySuggestion,
  valuesCriteria,
  withoutValue,
  withValue,
} from "@sincpro/web-ui/components/search/query";
import { QuickFilters } from "@sincpro/web-ui/components/search/QuickFilters";
import type { BrowseRecords, SearchRecords } from "@sincpro/web-ui/components/search/records";
import { DraftChips, DraftInput } from "@sincpro/web-ui/components/search/SearchDraft";
import { onSearchKey } from "@sincpro/web-ui/components/search/searchKeys";
import type { SearchRow } from "@sincpro/web-ui/components/search/searchRows";
import {
  type RenderRecord,
  searchOptionId,
  SearchSuggestions,
} from "@sincpro/web-ui/components/search/SearchSuggestions";
import {
  ClearAll,
  CutsButton,
  UndoRemoval,
} from "@sincpro/web-ui/components/search/SearchTools";
import {
  type RecentSearch,
  useRecentSearches,
} from "@sincpro/web-ui/components/search/useRecentSearches";
import { pieceLabel, useRemovals } from "@sincpro/web-ui/components/search/useRemovals";
import { useSearchOffer } from "@sincpro/web-ui/components/search/useSearchOffer";
import { useSlashFocus } from "@sincpro/web-ui/components/search/useSlashFocus";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { bySurface } from "@sincpro/web-ui/foundations/pickBy";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import type { Surface } from "@sincpro/web-ui/foundations/types";
import { Kbd } from "@sincpro/web-ui/primitives/hint/Kbd";
import type { MenuGroup } from "@sincpro/web-ui/primitives/menu/Menu";
import { Search } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

/* ==================================================================== *
 *  THE BAR — searching is asking WHERE, not just what.
 *
 *  The product's diagnosis was literal: «we are currently putting everything
 *  in the menu as if they were filters». The side menu says WHICH OBJECTS there are;
 *  the bar says WHICH OF THEM I am looking at. They are two questions, and so they are
 *  two controls — putting the cuts in the menu forces you to navigate in order to filter.
 *
 *  ── The facet is the piece that cannot be skipped ──────────────────
 *
 *  A search field without facets searches where whoever programmed it decided.
 *  Typing «edad» can mean *«the file is called edad»* or *«it has a
 *  column edad»*, and those are two questions with two different answers. The solution
 *  is not to guess nor to search everywhere: it is to ASK. You type, the
 *  dropdown offers in which field to look for it, and what is chosen stays as a chip
 *  that is seen and removed.
 *
 *  With a MODEL the bar stops searching text and asks: from it come each field's type,
 *  its comparisons, its possible values and the column by which a
 *  relational is searched. Without a model, a facet is a text field and the
 *  bar keeps working — it is the same path, with less metadata.
 *
 *  ── The cuts live INSIDE the field ──────────────────────────────────
 *
 *  Filters, grouping and favourites are a single panel hanging from the right edge of
 *  the bar, and not three buttons side by side. They are the same question —*which part of
 *  this am I looking at?*— and apart they force you to open three dropdowns to
 *  build a cut, without being able to see the three states at once.
 *
 *  ── Everything set is an INSTANCE, and it is drawn ──────────────────
 *
 *  Ticking a filter, writing a question, opening a group with `#and` or adding
 *  a grouping level all leave the same thing: an instance in the list that
 *  the bar draws. The group ones go always on the left, chained; the
 *  filter ones on the right, with their nesting.
 *
 *  A counter on the funnel was not enough: you had to open the panel to know
 *  WHAT was set, and a list that looks unfiltered is how somebody ends up
 *  looking at a subset without knowing it. And how they are joined is not deduced: it is a
 *  word —«todas», «cualquiera», «ninguna»— that is read and touched right there.
 *
 *  Odoo hangs its panel from a chevron, and that is its flaw: a `▾` does not say what
 *  is on the other side, so you have to open it to find out. Here the trigger
 *  is a filter icon with its counter — you see that it filters, and how much.
 *
 *  ── A relation is asked by its RECORDS ──────────────────────────────
 *
 *  What Odoo does right: «andres» offers «Search Contact for: andres ▸», and the ▸ unfolds
 *  the contacts that match. A many2one compared through its foreign key cannot answer a
 *  text, and «contiene andres» would also take the second Andrés: choosing ONE filters by
 *  that record. With `searchRecords` (the application's, see `records.ts`) a relation's row
 *  unfolds —▸ or →— into its records, an enum's into its words, and values of the same field
 *  land in one chip. Under everything offered, «Búsqueda avanzada…»: whoever typed what the
 *  bar cannot write is looking at this list when they find out.
 * ==================================================================== */

/** Where you can search. The domain declares it, not this piece. */
export interface SearchFacet {
  id: string;
  /** How it reads in the suggestion and on the chip: «nombre», «columnas». */
  label: string;
}

/**
 * What the bar needs. It is apart from the function because it is the contract: what
 * a list has to give it for the bar to ask, and nothing more.
 */
export type SearchBarProps = {
  facets: readonly SearchFacet[];
  /**
   * The model, when the list has it.
   *
   * It is what turns the bar from «search a text in a field» into «ask a
   * question»: from here come each field's type —and with it what can be
   * written to it—, the operators it accepts, its possible values if it is an enum, and
   * by which column a relational is searched. Without this, `facets` keeps working
   * as always: each facet is a text field.
   */
  model?: ModelDefinition;
  /**
   * EVERYTHING the bar has set: the grouping levels and the filters, in
   * a single list of instances.
   *
   * A single one and not three because they are the same with different kinds —see
   * `criteria.ts`—: what enters through the hash sign, what is written by hand, what
   * a declared filter brings with a name and what comes out of the builder are
   * all instances, and that is why they are all read, touched and removed the same.
   */
  criteria: readonly SearchCriteria[];
  onCriteriaChange: (next: SearchCriteria[]) => void;
  placeholder?: string;
  /** What the panel OFFERS. What is set does not come from here: it comes from `criteria`. */
  filters?: readonly MenuGroup[];
  /**
   * The grouping levels editor: `<GroupingLevels …/>`.
   *
   * It goes in the SAME panel column where the filters are, because it is the same
   * question —«which part of this am I looking at»— and separating them forces opening two
   * things to build a cut without being able to see both states at once.
   */
  grouping?: ReactNode;
  /**
   * Somebody wrote `#and`, `#or` or `#not` and the bar opened a node: this says
   * which, in case whoever composes wants to do something more with it.
   */
  onOpenGroup?: (join: CriteriaJoin) => void;
  favorites?: readonly MenuGroup[];
  onFilterSelect?: (id: string) => void;
  onFavoriteSelect?: (id: string) => void;
  /**
   * Opens the builder. It receives the PATH of the instance that was touched, when one
   * was touched: the builder opens there, instead of opening on the first rule and
   * forcing you to search for the one you were looking at among twelve.
   */
  onOpenBuilder?: (path?: CriteriaPath) => void;
  /**
   * The set's own search — what a free text means when it is not a question about one field:
   * every field the set searches, at once (sincpro_framework's `LiteralSearch`, Odoo's «Search
   * for: …»). Given the typed text, it returns what the chip asks; `null` offers nothing.
   *
   * With it, «Buscar «Globex»» is offered for every text. It goes FIRST — the one Enter takes —
   * unless the model reads the text as a question of its own (an operator, a field's name, an
   * enum's value, a number a numeric field answers): then that goes first and this after it.
   */
  literal?: (text: string) => BuiltCondition | BuiltFilter | null;
  /**
   * Searches the records of a relation — the application's, the SAME function the builder
   * takes (see `records.ts`). With it a relation's row unfolds (▸, or →) into the records that
   * match what was typed, and choosing one filters by THAT record, sent by its key and read by
   * its name: «Cliente: Andrés Pérez». A second one of the same relation lands in the same chip
   * — «… o Andrés Gutiérrez». A relation that cannot compare a text (its foreign key, a
   * many2many) is offered only this way; `#cliente` goes straight to its records.
   *
   * Absent, the one of the nearest `SearchProvider`.
   */
  searchRecords?: SearchRecords;
  /** «Buscar más…» under a relation's records: the application's chooser with the whole list
   *  —`List onChoose` with its own search bar—, on what was typed. What it answers lands in the
   *  relation's chip. Absent, the one of the nearest `SearchProvider`. */
  browseRecords?: BrowseRecords;
  /** How a record found reads in the dropdown — a face, a NIT, a balance —, for one that does
   *  not fit «name + meta». The row around it stays the bar's: keys, focus, choosing. */
  renderRecord?: RenderRecord;
  /** What goes stuck to the field, on its right. */
  trailing?: ReactNode;
  /** How many facets the bar shows before folding the rest into «+N»; the grouping chain
   *  counts as one. On a narrow bar only the first shows. `Infinity` never folds. */
  collapseAfter?: number;
  /**
   * Under which name this bar remembers what was searched with it, in this browser: the last
   * five questions put, offered when the empty bar takes the focus («Recientes»). Give each
   * list its own — «facturas», «contactos». Without it, nothing is remembered.
   */
  recentKey?: string;
  /** «/» focuses the bar from anywhere on the page that is not a field (on by default). With
   *  several bars on screen the last one mounted answers. `false` leaves «/» to the page. */
  focusOnSlash?: boolean;
  /** By default it inherits it from the surface that wraps it. */
  surface?: Surface;
};

/**
 * The fields that can be asked about.
 *
 * With a model, they come from it with their type, their operators and their relations —and
 * then the bar knows that «total» accepts «menor que» and «estado» only
 * three values. Without a model, a facet is a text field and nothing more: it is
 * exactly what a list could declare until now, drawn through the
 * same path. Two paths would be two bars.
 */
function fieldsOf(
  model: ModelDefinition | undefined,
  facets: readonly SearchFacet[],
  locale: string,
): readonly QueryField[] {
  if (model !== undefined) return queryFields(model, locale);
  return facets.map((facet) => ({
    field: facet.id,
    label: facet.label,
    kind: "text",
    /* The three that can be asked of a text without knowing anything more about
       it. With only one —«contiene»— the comparison step offered a
       button and nothing to choose, which is worse than not having the step. A model
       publishes its own and these are not used. */
    ops: ["like", "=", "!="],
  }));
}

/** The box a set is searched from: what is typed is offered as questions — in which field,
 *  compared how — and what was asked stays as chips. */
export function SearchBar({
  facets,
  model,
  criteria,
  onCriteriaChange,
  placeholder,
  filters,
  grouping,
  onOpenGroup,
  favorites,
  onFilterSelect,
  onFavoriteSelect,
  onOpenBuilder,
  literal,
  searchRecords: ownSearchRecords,
  browseRecords: ownBrowseRecords,
  renderRecord,
  trailing,
  collapseAfter,
  recentKey,
  focusOnSlash = true,
  surface: ownSurface,
}: SearchBarProps) {
  const copy = useUiCopy();
  const surface = useSurface(ownSurface);
  /* Its own, or the application's (`SearchProvider`): wired once for every bar. */
  const { searchRecords, browseRecords } = useSearchSettings({
    searchRecords: ownSearchRecords,
    browseRecords: ownBrowseRecords,
  });
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  /* The suggestions are the input's popup (the ARIA combobox pattern): the input keeps the
     focus and says which list it controls and which option is the active one, so a screen
     reader announces «Nombre del cliente · contiene Globex» as the option it is. */
  const listId = useId();

  const [text, setText] = useState("");
  /** The step the question being written is at: no field, with a field, or
   *  with a field and operator. */
  const [step, setStep] = useState<Omit<QueryDraft, "text">>({});
  /** The focus is somewhere in the bar. What is offered closes when it leaves: a dropdown that
   *  stays open over the list after a click elsewhere covers what the person went to look at. */
  const [isFocused, setFocused] = useState(false);
  /** The empty bar offers — recent searches, the fields — once it takes the focus, and stops
   *  after something is set or Escape, until the next time it is entered or ↓ asks again. */
  const [isOffering, setOffering] = useState(false);
  /** The piece marked from the keyboard, by its place in `facetPaths`. */
  const [marked, setMarked] = useState<number | null>(null);
  /** The piece whose value is being edited in place. */
  const [editing, setEditing] = useState<number | null>(null);
  /**
   * The OPEN group: where the next thing written lands.
   *
   * `null` is «at the end of the list», which is the normal case. It is opened with `#and` and
   * closed with Escape or by choosing another — a group that cannot be closed is a
   * trap in which everything written afterwards ends up inside without anybody
   * having asked for it.
   *
   * By its id, and where it is and how it joins are DERIVED from the tree: a path stored here
   * pointed at another piece as soon as one before it was removed.
   */
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const openGroup = openGroupId === null ? undefined : joinWithId(criteria, openGroupId);

  const draft: QueryDraft = { ...step, text };
  const fields = fieldsOf(model, facets, copy.locale);
  const pieces = facetPaths(criteria);
  const panel = useCutsPanel(box);
  const columns = cutsColumnsOf(
    { filters, grouping, favorites, onFilterSelect, onFavoriteSelect },
    panel.close,
    copy,
  );
  const hasBuilder = onOpenBuilder !== undefined;
  const hasPanel = columns.length > 0 || hasBuilder;

  const focusInput = () => input.current?.focus();
  const { recent, remember } = useRecentSearches(recentKey);
  const removals = useRemovals({ criteria, onCriteriaChange, onTakenBack: focusInput });
  useSlashFocus(input, focusOnSlash);

  const isStarting =
    isOffering &&
    isFocused &&
    text === "" &&
    step.field === undefined &&
    marked === null &&
    editing === null;
  const offer = useSearchOffer({
    draft,
    fields,
    recent: isStarting
      ? recent.filter(
          (one) => !criteria.some((each) => each.kind !== "join" && each.label === one.label),
        )
      : undefined,
    isFocused,
    hasLiteral: literal !== undefined,
    hasBuilder,
    searchRecords,
    canBrowse: browseRecords !== undefined,
  });

  /* A mark on a piece that is no longer there marks nothing. */
  useEffect(() => {
    if (marked !== null && marked >= pieces.length) setMarked(null);
  }, [marked, pieces.length]);

  /* ── WHERE THINGS LAND ─────────────────────────────────────────────
     Inside the OPEN group if there is one —what `#and` does— and at the end of
     the list if not. It is the only thing the bar decides about where things go:
     the rest is decided by whoever has the list. */
  function change(into: (list: readonly SearchCriteria[]) => SearchCriteria[]) {
    if (openGroup === undefined) return onCriteriaChange(into(criteria));
    const { path, join } = openGroup;
    onCriteriaChange(replaceAt(criteria, path, { ...join, of: into(join.of) }));
  }

  /** What was being written, put away. */
  function dropDraft() {
    setText("");
    setStep({});
    offer.unfold(null);
  }

  /** Back to the start once something is set: no draft, nothing offered until asked. */
  function settle() {
    dropDraft();
    setOffering(false);
    focusInput();
  }

  /** A WHOLE QUESTION enters as an instance, and the bar goes back to the start. */
  function put(one: SearchCriteria) {
    change((list) => [...list, one]);
    remember(one);
    settle();
  }

  /**
   * VALUES of a field —records, an enum's words— where things land: into the chip that
   * already asks about that field, or as a new one (`withValue`). Inside the open group, the
   * same: «Cliente: A o B» is still one chip there.
   */
  function putValues(field: QueryField, options: readonly RecordOption[]) {
    if (options.length === 0) return;
    change((list) =>
      options.reduce<SearchCriteria[]>((all, one) => withValue(all, field, one), [...list]),
    );
    settle();
  }

  /** A recent search, set again: a chip of values goes back into its field's chip; any other
   *  enters as a new instance. */
  function putRecent(one: RecentSearch) {
    if (!one.id.startsWith("v:")) return put({ ...one, id: criteriaId("f") });
    const there = criteria.findIndex((each) => each.id === one.id);
    onCriteriaChange(there < 0 ? [...criteria, one] : replaceAt(criteria, [there], one));
    remember(one);
    settle();
  }

  /** Opening a group is putting an EMPTY node and remembering that what comes lands
   *  inside. Empty and not with the previous stuff forced in: whoever writes
   *  `#and` is saying «what follows goes together», not «group what I already
   *  put». */
  function startGroup(join: CriteriaJoin) {
    const id = criteriaId("n");
    onCriteriaChange([...criteria, { id, kind: "join", join, of: [] }]);
    setOpenGroupId(id);
    onOpenGroup?.(join);
    setText("");
    focusInput();
  }

  /**
   * Close the open node: what follows lands outside again.
   *
   * If it was left EMPTY it is removed. Opening it and putting nothing leaves a bracket that does not
   * group anything, and somebody would have to discover that it is removed with the × of a
   * chip that says nothing inside.
   */
  function closeGroup() {
    if (openGroup?.join.of.length === 0) onCriteriaChange(removeAt(criteria, openGroup.path));
    setOpenGroupId(null);
    focusInput();
  }

  /** «Buscar más…»: the application's chooser over the relation, on what was typed. What is
   *  already in the relation's chip is said, so a chooser of many leaves it out. */
  function browse(field: QueryField, query: string) {
    const relation = field.relation;
    if (browseRecords === undefined || relation === undefined) return;
    const held = criteria.find((one) => one.id === `v:${fieldKey(field)}`);
    browseRecords({
      relation: relation.relation,
      path: [relation.name],
      label: field.label,
      text: query,
      many: true,
      chosen: held?.kind === "filter" ? (held.values ?? []) : [],
      choose: (records) => putValues(field, records),
    });
  }

  /** A relation whose records can be searched skips the comparison: what is typed next
   *  searches its records, and choosing one is «es». «No es» and the rest are the
   *  builder's. */
  const isAskedByRecords = (field: QueryField | undefined) =>
    searchRecords !== undefined && field?.relation !== undefined;

  /** What was chosen in the dropdown, depending on what kind it is. */
  function pick(suggestion: QuerySuggestion) {
    switch (suggestion.kind) {
      case "field":
        setStep(
          isAskedByRecords(suggestion.field)
            ? { field: suggestion.field, op: "=" }
            : { field: suggestion.field },
        );
        setText("");
        offer.unfold(null);
        return focusInput();
      case "unfold":
        offer.unfold(suggestion.id);
        return focusInput();
      case "value":
        remember(valuesCriteria(suggestion.field, [suggestion.option]));
        return putValues(suggestion.field, [suggestion.option]);
      case "op":
        setStep((current) => ({ ...current, op: suggestion.op }));
        return focusInput();
      case "group":
        return startGroup(suggestion.join);
      case "literal": {
        const selection = literal?.(suggestion.text) ?? null;
        const label = fillCopy(copy.search.literalChip, { text: suggestion.text });
        return selection === null ? undefined : put(filterCriteria(selection, label));
      }
      case "condition":
        return put(conditionCriteria(suggestion.field, suggestion.op, suggestion.value));
    }
  }

  /** What was typed was not a question the bar could write — that is why the builder was
   *  chosen —: it goes, and the dropdown with it, instead of staying open behind the
   *  builder. */
  function openBuilder() {
    dropDraft();
    onOpenBuilder?.();
  }

  /** A row chosen — with Enter or the pointer. */
  function choose(row: SearchRow | undefined) {
    if (row?.kind === "suggestion") pick(row.suggestion);
    else if (row?.kind === "recent") putRecent(row.criteria);
    else if (row?.kind === "more") browse(row.field, row.text);
    else if (row?.kind === "advanced") openBuilder();
  }

  function toggle(row: string) {
    offer.toggle(row);
    focusInput();
  }

  const removePiece = (paths: readonly CriteriaPath[]) =>
    removals.remove(paths, pieceLabel(criteria, paths, copy));

  /** A piece edited from the keyboard: its value in place when it has one, the builder
   *  standing on it otherwise. */
  function editPiece(place: number) {
    const [path, ...others] = pieces[place] ?? [];
    if (path === undefined) return;
    const node = at(criteria, path);
    const parts = node === undefined ? undefined : chipParts(node, fields);
    const hasValueInPlace =
      others.length === 0 &&
      parts?.kind === "condition" &&
      (parts.field.choices ?? []).length === 0 &&
      !withoutValue(parts.op);
    if (hasValueInPlace) return setEditing(place);
    setMarked(null);
    onOpenBuilder?.(path);
  }

  /** The edit in place ended. From the keyboard the bar takes the focus back at once — the
   *  keys go on writing —; after a click elsewhere the focus stays where it went. */
  function edited(giveBack: boolean) {
    setEditing(null);
    setMarked(null);
    if (giveBack) focusInput();
  }

  /** What a screen reader needs to hear and the eye already sees: a chip marked, a
   *  removal that can be taken back. */
  function announcement(): string {
    const piece = marked === null ? undefined : pieces[marked];
    if (piece !== undefined)
      return fillCopy(copy.search.chipMarked, { label: pieceLabel(criteria, piece, copy) });
    if (removals.offered === null) return "";
    return fillCopy(copy.search.removed, { label: removals.offered.label });
  }

  /** What the input says while it is empty. The empty bar says WHERE it searches — «Buscar por
   *  cliente, número o estado…» — instead of «buscar…»: a bar that names its fields is a bar
   *  people learn to ask. Three at most. */
  function hint(): string {
    if (step.field !== undefined) return copy.search.typeValue;
    if (criteria.length > 0) return "";
    return placeholder ?? searchPlaceholder(facets, copy) ?? copy.search.placeholder;
  }

  const bar = (
    <div
      ref={box}
      onKeyDown={panel.closeOnEscape}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        /* Out of the bar —and not into its panel, which floats elsewhere in the DOM—: what is
           offered closes, and a mark on a chip is let go. */
        const next = event.relatedTarget;
        if (
          next instanceof Node &&
          (box.current?.contains(next) === true || panel.box.current?.contains(next) === true)
        )
          return;
        setFocused(false);
        setOffering(false);
        setMarked(null);
      }}
      /* `min-w-48`: placed in a flex row without a width, the bar used to collapse to its
         narrowest and the input slid UNDER the filters button («bu⊞car»). 12rem is the
         magnifier, a word of input and the buttons; a narrower container scrolls, it does
         not stack controls on top of each other. */
      data-ui="search"
      className="relative flex min-w-48 items-center gap-2"
    >
      {/* Three columns: the magnifier, what is set plus the input (the only part that wraps),
          and the buttons. The two ends sit on the FIRST line: when the middle wraps they
          stay where the eye starts reading, instead of floating to its middle. */}
      <div
        data-ui="search.field"
        /* A press on the field's own padding —not on a chip, not on a button— writes: the whole
           field reads as one input, so the whole field has to answer as one. */
        onMouseDown={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          focusInput();
          setOffering(true);
        }}
        className={`@container/bar flex min-h-(--size-control-md) w-full min-w-0 items-start rounded-ui-search border transition-colors duration-(--duration-instant) ${bySurface(
          surface,
          "border-ui-control-border bg-ui-control focus-within:border-primary/60",
          /* On the chrome what defines the field is the BORDER, not the fill. The
             blue is already almost black, so sinking it gives no contrast (1.05:1) and
             raising it gives 1.21:1 — in both cases the field does not read as a
             field, which was «it does not draw attention». Ink at 45 % is the first
             border that passes 3:1 against the fill AND against the chrome, which is what
             1.4.11 asks of a control. */
          "border-chrome-ink/45 bg-chrome-ink/8 focus-within:border-chrome-link",
        )}`}
      >
        <span className="mt-0.75 flex h-7 shrink-0 items-center pr-1.5 pl-2.5">
          <Search
            className="size-(--size-icon-md) shrink-0 text-muted"
            strokeWidth={2}
            aria-hidden
          />
        </span>
        {/* `min-w-24`: the input's own minimum. Below it the input overflowed this column
            and was drawn under the buttons of the next one. */}
        <div className="flex min-w-24 flex-1 flex-wrap items-center gap-1 py-0.75">
          {/* WHAT IS SET. A single piece for both kinds: the group ones on the
              left, chained; the filter ones after, with their nesting and their
              touchable conjunction. Everything opens the builder standing on what was
              touched — see `CriteriaChips`. */}
          <CriteriaChips
            criteria={criteria}
            surface={surface}
            fields={fields}
            marked={marked ?? undefined}
            editing={editing ?? undefined}
            onEdited={edited}
            onReplace={(path, next) => onCriteriaChange(replaceAt(criteria, path, next))}
            open={openGroup?.path}
            onOpen={onOpenBuilder}
            collapseAfter={collapseAfter}
            onRemoveMany={removePiece}
            onJoin={(path, join) => {
              const node = at(criteria, path);
              if (node?.kind === "join")
                onCriteriaChange(replaceAt(criteria, path, { ...node, join }));
            }}
            onRemove={(path) => removePiece([path])}
          />
          <DraftChips
            draft={draft}
            landsIn={openGroup?.join.join}
            surface={surface}
            onStep={(next) => {
              setStep(next);
              focusInput();
            }}
            onCloseGroup={closeGroup}
          />
          <DraftInput
            ref={input}
            isValue={step.field !== undefined}
            isAlone={criteria.length === 0}
            isOpen={offer.isOpen}
            ghost={offer.ghost}
            surface={surface}
            listId={listId}
            activeOptionId={
              offer.isOpen && !offer.asTags && offer.activeRow !== undefined
                ? searchOptionId(listId, offer.active)
                : undefined
            }
            aria-keyshortcuts={focusOnSlash ? "/" : undefined}
            placeholder={hint()}
            value={text}
            onFocus={(event) => {
              /* Entered from outside the bar: it offers. Coming back from a chip of its own,
                 it does not — the person is working on what is set. */
              const from = event.relatedTarget;
              if (!(from instanceof Node && box.current?.contains(from) === true))
                setOffering(true);
            }}
            onChange={(event) => {
              setText(event.target.value);
              setMarked(null);
              setOffering(true);
            }}
            onKeyDown={(event) =>
              onSearchKey(event, {
                draft,
                offer,
                pieces,
                marked,
                hasPanel,
                isAskedByRecords: isAskedByRecords(step.field),
                isGroupOpen: openGroup !== undefined,
                canTakeBack: removals.canTakeBack,
                onWrite: setText,
                onStep: setStep,
                onMark: setMarked,
                onEditPiece: editPiece,
                onRemovePiece: removePiece,
                onTakeBack: removals.takeBack,
                onPick: pick,
                onChoose: choose,
                onToggle: toggle,
                onOffer: setOffering,
                onCloseGroup: closeGroup,
                onOpenPanel: panel.openFromKeys,
                onOpenBuilder: hasBuilder ? openBuilder : undefined,
              })
            }
          />
        </div>

        <span role="status" className="sr-only">
          {announcement()}
        </span>
        {removals.offered === null ? null : (
          <UndoRemoval
            label={removals.offered.label}
            surface={surface}
            onUndo={removals.takeBack}
          />
        )}
        {/* «/» drawn where it works, while the bar waits — GitHub's way of teaching the key.
            Not for a finger, and gone once the bar is in use. */}
        {!focusOnSlash ||
        isFocused ||
        text !== "" ||
        criteria.length > 0 ||
        removals.offered !== null ? null : (
          <span
            aria-hidden
            data-ui="search.slash"
            className="my-0.5 mr-1 inline-flex h-(--size-control-sm) shrink-0 items-center touch:hidden max-sm:hidden"
          >
            <Kbd surface={surface}>/</Kbd>
          </span>
        )}
        {criteria.length === 0 ? null : (
          <ClearAll
            surface={surface}
            onClear={() => {
              removals.remove(
                criteria.map((_, index) => [index]),
                pieces.map((piece) => pieceLabel(criteria, piece, copy)).join(", "),
              );
              setOpenGroupId(null);
              focusInput();
            }}
          />
        )}
        {!hasPanel ? null : (
          <CutsButton panel={panel} count={criteria.length} surface={surface} />
        )}
      </div>

      {trailing}

      {!offer.isOpen ? null : (
        <SearchSuggestions
          listId={listId}
          offer={offer}
          isAskingOperator={step.field !== undefined}
          landsIn={openGroup?.join.join}
          hasPanel={hasPanel}
          hasBuilder={hasBuilder}
          onPick={pick}
          onChoose={choose}
          onToggle={toggle}
          renderRecord={renderRecord}
        />
      )}
      {!panel.isOpen || !hasPanel ? null : (
        <CutsPanel
          panel={panel}
          columns={columns}
          onOpenBuilder={hasBuilder ? () => onOpenBuilder() : undefined}
        />
      )}
    </div>
  );

  const quick = quickFilters(filters);
  if (quick.length === 0) return bar;
  return (
    <div className="flex min-w-48 flex-col gap-1.5">
      {bar}
      <QuickFilters options={quick} surface={surface} onSelect={onFilterSelect} />
    </div>
  );
}
