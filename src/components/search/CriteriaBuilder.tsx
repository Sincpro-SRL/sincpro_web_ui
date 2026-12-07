"use client";

import {
  useSearchSettings,
  type ValueEditor,
} from "@sincpro/web-ui/components/search/context";
import type { BuiltFilter } from "@sincpro/web-ui/components/search/criteria";
import { fieldIcon } from "@sincpro/web-ui/components/search/fieldIcon";
import {
  FieldMark,
  FieldPath,
  useFieldPathSteps,
  useModelCache,
} from "@sincpro/web-ui/components/search/FieldPath";
import {
  blankGroup,
  describeFilter,
  ExpressionView,
  liftRecords,
  namesOf,
  SelectionTree,
  treeFromFilter,
  type TreeGroup,
  type TreeNode,
  treeToFilter,
  useLiftedRelations,
  useRecordNames,
} from "@sincpro/web-ui/components/search/FilterBuilder";
import { LazyJsonEditor } from "@sincpro/web-ui/components/search/LazyJsonEditor";
import {
  fieldLabel,
  filterableNames,
  isFilterable,
  type ModelDefinition,
} from "@sincpro/web-ui/components/search/model";
import {
  columnAsked,
  isRelation,
  type LoadModel,
  type ModelCache,
  pathLabel,
  peekLabels,
} from "@sincpro/web-ui/components/search/paths";
import type { BrowseRecords, SearchRecords } from "@sincpro/web-ui/components/search/records";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { GRAIN_ORDER } from "@sincpro/web-ui/foundations/grouping";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import { Rule } from "@sincpro/web-ui/primitives/block/Block";
import { Button } from "@sincpro/web-ui/primitives/button/index";
import { chosenTone } from "@sincpro/web-ui/primitives/tag/Tag";
import { Tags } from "@sincpro/web-ui/primitives/tag/Tags";
import { Plus, Trash2 } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

/* ====================================================================== *
 *  THE BUILDER OF THE WHOLE CRITERIA, NOT JUST THE FILTER.
 *
 *  A read is four questions, and until now only the first
 *  could be built:
 *
 *    selection      which rows?          — the tree of conditions
 *    order          in what order?       — N fields, each asc or desc
 *    grouping       split by what?       — N levels, with a grain if it is a date
 *    specification  what of each one?    — the fields that come back
 *
 *  The four are the SAME criteria, so they are edited in a single place and
 *  serialised in a single JSON — the same object that travels in the URL, in the
 *  body of a POST or through a queue, with no translation in between.
 *
 *  The code editor below shows the WHOLE criteria, not the loose
 *  filter: it is the real shape of what is being built, and you can write or
 *  paste there instead of touching the controls.
 *
 *  The grouping comes out with the keys of `@sincpro/criteria` 2.0 —`group_by`,
 *  `measures` with `{function, field}`, `where_measures`, `order`, `pagination`.
 *  A level or a sort reached through a relation also carries `through` (the
 *  relation names); a root one omits it, so a criteria the engine already
 *  accepts is unchanged. The screen's words («Totales por montón»,
 *  «Filtrar los montones») belong to the UI; what travels belongs to the engine.
 * ====================================================================== */

export interface BuiltSort {
  field: string;
  descending?: boolean;
  /** Relations crossed to reach `field`. Absent at the root, so a sort the engine
   *  already accepts is unchanged. `["customer"]` orders by the customer's column. */
  through?: readonly string[];
}

/** A grouping level, like criteria's `Level`: the field and, if it is a date, the grain.
 *  `through` is the relations crossed to reach `field` — `{ field: "country_id",
 *  through: ["customer"] }` splits by the customer's country. Absent at the root. */
export interface BuiltLevel {
  field: string;
  grain?: string | null;
  through?: readonly string[];
}

/**
 * A number that each heap answers, like criteria's `Measure`:
 * `{ function: "sum", field: "row_count" }`. Named parts and not a pair, just as a
 * condition travels as `{field, operator, value}`.
 */
export interface BuiltMeasure {
  function: string;
  field: string;
  /** What the function needs besides the field. Only `percentile`: the cut's fraction. */
  argument?: number;
}

/** From where a page of heaps starts — the same shape as the rows' pagination. */
export type BuiltPageStrategy = { token: string | null } | { rows: number };

export interface BuiltGroupPagination {
  limit?: number;
  strategy?: BuiltPageStrategy;
}

/** The grouping as `@sincpro/criteria` 2.0 declares it, key by key. */
export interface BuiltGrouping {
  /** The levels, in order: they are not added, they nest. */
  group_by?: BuiltLevel[];
  /** The numbers each heap answers, each under a chosen name. */
  measures?: Record<string, BuiltMeasure>;
  /** A filter on what the heaps measured, not on the rows: `count > 10`. The
   *  names it admits are those of `measures`, plus `"count"`. */
  where_measures?: BuiltFilter;
  /** In what order the heaps come back: by the level's own field, by a name from
   *  `measures`, or by `count`. */
  order?: BuiltSort[];
  /** How many heaps of the first level come back, and from where. Absent is all of them. */
  pagination?: BuiltGroupPagination;
}

/** The criteria as the engine declares it. It is what this component builds and returns, and what
 *  the code editor shows. */
export interface BuiltCriteria {
  selection?: BuiltFilter;
  order?: BuiltSort[];
  grouping?: BuiltGrouping;
  specification?: Record<string, Record<string, never>>;
}

/**
 * A date's cuts, from COARSE to fine, with `null` first: with no cut, a
 * date field splits by instant and every row ends up in its own heap.
 *
 * The order is not a preference — a whole day lives inside a single month— and
 * it is the same one `GRAIN_ORDER` publishes for the bar: a single direction for
 * both screens. A level's chip rotates through this list.
 */
const GRAINS: readonly (string | null)[] = [null, ...GRAIN_ORDER];

/** Which types admit a grain: cutting a text by month means nothing. */
const DATE_TYPES = new Set(["date", "datetime"]);

/** The operators that a measure —always a number— or `count` admit in a
 *  `where_measures`: the same ones the model definition publishes for a numeric field,
 *  `is null` aside, which means nothing on a number the engine itself computed. */
const COMPARABLE = ["=", "!=", ">", ">=", "<", "<=", "between"] as const;

/** The functions a measure can ask for here, closed on the server side because the
 *  name reaches SQL. */
const MEASURE_FUNCTIONS = ["sum", "avg", "min", "max", "count"] as const;

function isEmpty(criteria: BuiltCriteria): boolean {
  return (
    criteria.selection === undefined &&
    (criteria.order ?? []).length === 0 &&
    (criteria.grouping?.group_by ?? []).length === 0 &&
    Object.keys(criteria.grouping?.measures ?? {}).length === 0 &&
    Object.keys(criteria.specification ?? {}).length === 0
  );
}

/** The `where_measures` editor's tree: what was read, wrapped in a group if it is a single
 *  condition, or a blank one over `count` if there is nothing to read. */
function measuresTreeOf(filter: BuiltFilter | undefined, model: ModelDefinition): TreeGroup {
  const node = filter === undefined ? null : treeFromFilter(filter);
  if (node === null) return blankGroup(model, "count");
  return node.kind === "group" ? node : { kind: "group", join: "all", children: [node] };
}

/**
 * THE CHIP THAT ADDS: a «+» that opens the list of what can be chosen.
 *
 * It is the same as what the hash sign does in the bar, and for the same reason: choosing
 * among twenty fields is choosing from a LIST, not unfolding a `<select>` that already
 * comes with one set and has to be changed. With the `<select>`, adding a
 * level put the model's first field even though nobody had asked for it.
 */

/** The next cut, and back to the start. */
function nextGrain(grain: string | null | undefined): string | null {
  const at = GRAINS.indexOf(grain ?? null);
  return GRAINS[(at + 1) % GRAINS.length] ?? null;
}

function sameThrough(left: readonly string[] | undefined, right: readonly string[]): boolean {
  const hops = left ?? [];
  return hops.length === right.length && hops.every((one, at) => one === right[at]);
}

/** What travels: the column, and the relations crossed. A root column omits `through`. */
function written(asked: { field: string; through: readonly string[] }): {
  field: string;
  through?: string[];
} {
  return asked.through.length === 0
    ? { field: asked.field }
    : { field: asked.field, through: [...asked.through] };
}

/** A chip for a column that may live past a relation: «Cliente > Nombre». */
function AlongChip({
  models,
  field,
  through,
  note,
  onSelect,
  selectTitle,
  onRemove,
  removeLabel,
}: {
  models: ModelCache;
  field: string;
  through?: readonly string[];
  note?: string;
  onSelect?: () => void;
  selectTitle?: string;
  onRemove: () => void;
  removeLabel: string;
}) {
  const copy = useUiCopy();
  const path = [...(through ?? []), field];
  const steps = useFieldPathSteps(models, path);
  const known =
    steps?.at(-1)?.field ??
    ((through ?? []).length === 0
      ? models.root.fields[field]
      : models.peek(through ?? [])?.fields[field]);
  const words = steps?.map((step) => step.label) ?? peekLabels(models, path, copy.locale);
  const icon = known === undefined ? undefined : fieldIcon(known);
  return (
    <Tags
      items={[
        {
          id: path.join("."),
          label: pathLabel(words),
          ...(icon === undefined ? {} : { icon }),
          ...(note === undefined ? {} : { note }),
          ...(onSelect === undefined ? {} : { title: selectTitle, onSelect }),
          onRemove,
          removeLabel,
        },
      ]}
    />
  );
}

export function CriteriaBuilder({
  model,
  initial,
  focus,
  onApply,
  onCancel,
  loadModel,
  models: shared,
  searchRecords: ownSearchRecords,
  browseRecords: ownBrowseRecords,
  valueEditor: ownValueEditor,
}: {
  model: ModelDefinition;
  /** The criteria that was already set. Reopening has to continue where it was left. */
  initial?: BuiltCriteria;
  /** Opens a relation's own model, so a rule can be about the related record's fields
   *  («Cliente › Ciudad»). Absent, the rules stay on this model's fields. */
  loadModel?: LoadModel;
  /** The models already opened, shared with whoever draws the builder. Without this, its own. */
  models?: ModelCache;
  /** Searches the records of a relation: a rule can then be about a relation itself, its
   *  records picked by name (see `records.ts`). Absent, the `SearchProvider`'s. */
  searchRecords?: SearchRecords;
  /** «Buscar más…» under a relation's records: the application's chooser. Absent, the
   *  provider's. */
  browseRecords?: BrowseRecords;
  /** The application's own value controls (see `ValueEditor`). Absent, the provider's. */
  valueEditor?: ValueEditor;
  /**
   * The condition's field to show first: the chip somebody
   * touched in the bar.
   *
   * Without this, touching a cut opened the builder on rule one and you had to
   * search among twelve for the one you were looking at — which is the quickest way to
   * edit the wrong one.
   */
  focus?: string;
  /** The criteria applied, and how its filter reads —with the names of the records chosen—
   *  for the chip that shows it. */
  onApply: (criteria: BuiltCriteria | undefined, said?: string) => void;
  onCancel?: () => void;
}) {
  const copy = useUiCopy();
  const surface = useSurface();
  const settings = useSearchSettings({
    searchRecords: ownSearchRecords,
    browseRecords: ownBrowseRecords,
    valueEditor: ownValueEditor,
    loadModel,
  });
  const models = useModelCache(model, settings.loadModel, shared);
  /* A filter read back carries keys; with records searchable, the rules about records are
     drawn as such again — by name. */
  const read = (filter: unknown): TreeNode | null => {
    const node = treeFromFilter(filter);
    return node === null || settings.searchRecords === undefined
      ? node
      : liftRecords(node, model, models.peek);
  };
  /* A field as the person reads it — «Situación», not `situacion` —; its name stays its
     value, and its title for whoever writes the JSON beside it. */
  const label = (name: string) => fieldLabel(model, name, copy.locale);
  /** «+ ordenar por…», «+ agrupar por…»: the same picker as a filter's field. A to-one
   *  relation opens; the column chosen may be its own or one further along. A to-many
   *  does not: many rows are a filter, not a heap or a sort. */
  const addAlong = (
    what: string,
    mode: "order" | "group",
    taken: readonly { field: string; through?: readonly string[] }[],
    onPick: (placed: { field: string; through?: string[] }) => void,
  ) => (
    <FieldPath
      model={model}
      models={models}
      value={[]}
      onChange={(path, steps) => {
        const asked = columnAsked(path, steps);
        if (
          asked === null ||
          taken.some(
            (one) =>
              sameThrough(one.through, [...asked.through]) && one.field === asked.field,
          )
        )
          return;
        const parent = asked.through.length === 0 ? model : models.peek(asked.through);
        const column = parent?.fields[asked.field];
        if (mode === "order" && column?.sortable !== true) return;
        if (mode === "group" && column !== undefined && !isFilterable(column)) return;
        onPick(written(asked));
      }}
      filter={(field, name, at) => {
        const takenHere = (column: string) =>
          taken.some((one) => one.field === column && sameThrough(one.through, at));
        if (isRelation(field)) {
          const column = field.identifiedBy;
          if (field.many === true || column == null || column === "") return false;
          if (mode === "order") {
            const parent = at.length === 0 ? model : models.peek(at);
            if (parent?.fields[column]?.sortable !== true) return false;
          }
          return !takenHere(column);
        }
        if (!isFilterable(field)) return false;
        if (mode === "order" && field.sortable !== true) return false;
        return !takenHere(name);
      }}
      followRelations={(field) => isRelation(field) && field.many !== true}
      label={what}
      placeholder={what}
      look="button"
      icon={Plus}
    />
  );
  const names = Object.keys(model.fields).sort((a, b) =>
    label(a).localeCompare(label(b), copy.locale),
  );
  /* A relational and a value-object have no comparison of their own (empty `ops`).
     A measure still asks a scalar of this model; an order or a level can walk a
     to-one and ask a column on the other side. */
  const scalarNames = filterableNames(model);

  const decomposed = initial?.selection === undefined ? null : read(initial.selection);
  const [tree, setTree] = useState<TreeGroup>(() =>
    decomposed !== null && decomposed.kind === "group"
      ? decomposed
      : decomposed !== null
        ? { kind: "group", join: "all", children: [decomposed] }
        : blankGroup(model, scalarNames[0]),
  );
  const [lockedSelection, setLockedSelection] = useState<BuiltFilter | null>(
    initial?.selection !== undefined && decomposed === null ? initial.selection : null,
  );
  const [order, setOrder] = useState<BuiltSort[]>(initial?.order ?? []);
  const [levels, setLevels] = useState<BuiltLevel[]>(initial?.grouping?.group_by ?? []);
  const [measures, setMeasures] = useState<Record<string, BuiltMeasure>>(
    initial?.grouping?.measures ?? {},
  );
  const [groupOrder, setGroupOrder] = useState<BuiltSort[]>(initial?.grouping?.order ?? []);
  const [groupLimit, setGroupLimit] = useState<number | undefined>(
    initial?.grouping?.pagination?.limit,
  );

  /* `where_measures` is a filter like any other, over a synthetic model whose only
     fields are the names it admits: those of `measures`, plus `count`. Reusing
     `SelectionTree` over that model is simpler and more correct than building a separate
     conditions editor. */
  const measuresModel = useMemo<ModelDefinition>(
    () => ({
      aggregate: "where_measures",
      identity: "count",
      fields: Object.fromEntries([
        ["count", { type: "integer", nullable: false, sortable: false, ops: COMPARABLE }],
        ...Object.keys(measures).map((name) => [
          name,
          { type: "number", nullable: false, sortable: false, ops: COMPARABLE },
        ]),
      ]),
    }),
    [measures],
  );
  const [measuresTree, setMeasuresTree] = useState<TreeGroup>(() =>
    measuresTreeOf(initial?.grouping?.where_measures, measuresModel),
  );

  const [fields, setFields] = useState<string[]>(Object.keys(initial?.specification ?? {}));
  const [rawText, setRawText] = useState<string>(() =>
    initial === undefined ? "" : JSON.stringify(initial, null, 2),
  );
  const [rawError, setRawError] = useState<string | null>(null);
  useRecordNames(tree, settings.searchRecords, (named) =>
    setTree((current) => named(current) as TreeGroup),
  );
  useLiftedRelations(tree, setTree, model, models, settings.searchRecords);

  /** What the controls say, together: it is what is applied and what the JSON shows. */
  function assemble(next: {
    tree?: TreeGroup;
    locked?: BuiltFilter | null;
    order?: BuiltSort[];
    levels?: BuiltLevel[];
    measures?: Record<string, BuiltMeasure>;
    measuresTree?: TreeGroup;
    groupOrder?: BuiltSort[];
    groupLimit?: number | undefined;
    fields?: string[];
  }): BuiltCriteria {
    const selection = next.locked ?? lockedSelection ?? treeToFilter(next.tree ?? tree);
    const sorts = next.order ?? order;
    const groupBy = next.levels ?? levels;
    const measured = next.measures ?? measures;
    const whereMeasures = treeToFilter(next.measuresTree ?? measuresTree);
    const groupSorts = next.groupOrder ?? groupOrder;
    const limit = "groupLimit" in next ? next.groupLimit : groupLimit;
    const chosen = next.fields ?? fields;

    /* Without levels there is nothing to measure, nothing to filter between heaps, nor in what order or page
       they would come back — a measure, a `where_measures` or a page set and then emptied of
       levels must not survive loose in the criteria that is sent. */
    const grouping: BuiltGrouping =
      groupBy.length === 0
        ? {}
        : {
            group_by: groupBy,
            ...(Object.keys(measured).length === 0 ? {} : { measures: measured }),
            ...(whereMeasures === undefined ? {} : { where_measures: whereMeasures }),
            ...(groupSorts.length === 0 ? {} : { order: groupSorts }),
            ...(limit === undefined ? {} : { pagination: { limit } }),
          };

    return {
      ...(selection === undefined ? {} : { selection }),
      ...(sorts.length === 0 ? {} : { order: sorts }),
      ...(Object.keys(grouping).length === 0 ? {} : { grouping }),
      ...(chosen.length === 0
        ? {}
        : {
            specification: Object.fromEntries(
              chosen.map((name) => [name, {} as Record<string, never>]),
            ),
          }),
    };
  }

  /* Touching any control rewrites the whole JSON: the two views are the same criteria. */
  function push(next: Parameters<typeof assemble>[0]) {
    if (next.tree !== undefined) setTree(next.tree);
    if (next.locked !== undefined) setLockedSelection(next.locked);
    if (next.order !== undefined) setOrder(next.order);
    if (next.levels !== undefined) setLevels(next.levels);
    if (next.measures !== undefined) setMeasures(next.measures);
    if (next.measuresTree !== undefined) setMeasuresTree(next.measuresTree);
    if (next.groupOrder !== undefined) setGroupOrder(next.groupOrder);
    if ("groupLimit" in next) setGroupLimit(next.groupLimit);
    if (next.fields !== undefined) setFields(next.fields);

    const built = assemble(next);
    setRawText(isEmpty(built) ? "" : JSON.stringify(built, null, 2));
    setRawError(null);
  }

  /* Writing the JSON rebuilds the controls, as long as what was written is a criteria. */
  function updateRaw(text: string) {
    setRawText(text);
    if (text.trim() === "") {
      setRawError(null);
      return;
    }

    let parsed: BuiltCriteria;
    try {
      parsed = JSON.parse(text) as BuiltCriteria;
    } catch {
      setRawError(copy.builder.invalidJson);
      return;
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      setRawError(copy.builder.notCriteria);
      return;
    }
    setRawError(null);

    const node = parsed.selection === undefined ? null : read(parsed.selection);
    if (node !== null) {
      setTree(
        node.kind === "group" ? node : { kind: "group", join: "all", children: [node] },
      );
      setLockedSelection(null);
    } else if (parsed.selection !== undefined) {
      setLockedSelection(parsed.selection);
    } else {
      setTree(blankGroup(model, scalarNames[0]));
      setLockedSelection(null);
    }
    setOrder(parsed.order ?? []);
    setLevels(parsed.grouping?.group_by ?? []);
    setMeasures(parsed.grouping?.measures ?? {});
    setGroupOrder(parsed.grouping?.order ?? []);
    setGroupLimit(parsed.grouping?.pagination?.limit);
    setMeasuresTree(measuresTreeOf(parsed.grouping?.where_measures, measuresModel));
    setFields(Object.keys(parsed.specification ?? {}));
  }

  const box =
    surface === "chrome"
      ? "border-chrome-ink/20 bg-chrome text-chrome-ink"
      : "border-ink/15 bg-surface text-ink";
  const select = `min-w-0 flex-1 basis-40 rounded-control border px-2 py-1 text-meta ${box}`;

  return (
    <div className="flex min-w-0 flex-col gap-3 p-3">
      {/* ── which rows ────────────────────────────────────────────────── */}
      <section className="flex min-w-0 flex-col gap-2">
        <Rule label={copy.builder.filter} />
        <div className="max-h-72 min-w-0 overflow-auto">
          {lockedSelection !== null ? (
            <>
              <p className="mb-2 text-meta text-muted">{copy.search.unreadable}</p>
              <ExpressionView node={lockedSelection} model={model} modelAt={models.peek} />
            </>
          ) : (
            <SelectionTree
              model={model}
              group={tree}
              onChange={(next) => push({ tree: next })}
              models={models}
              {...settings}
              focus={focus}
            />
          )}
        </div>
      </section>

      {/* ── in what order ─────────────────────────────────────────────── */}
      <section className="flex min-w-0 flex-col gap-2">
        <Rule label={copy.builder.order} />
        {/* CHIPS, as in the bar: an order is N fields with their direction, and
            that is read at a glance on one line. With a `<select>` per field
            plus another per direction, three fields took six controls and you had
            to read them all to know what it sorts by. The arrow is touched and
            flips the direction; the × removes the field. */}
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {order.map((sort, index) => (
            <AlongChip
              key={`${(sort.through ?? []).join(".")}.${sort.field}.${index}`}
              models={models}
              field={sort.field}
              through={sort.through}
              note={sort.descending === true ? "↓" : "↑"}
              selectTitle={
                sort.descending === true
                  ? `${copy.builder.descending} · ${copy.builder.flip}`
                  : `${copy.builder.ascending} · ${copy.builder.flip}`
              }
              onSelect={() =>
                push({
                  order: order.map((one, at) =>
                    at === index ? { ...one, descending: one.descending !== true } : one,
                  ),
                })
              }
              onRemove={() => push({ order: order.filter((_, at) => at !== index) })}
              removeLabel={fillCopy(copy.builder.dropOrderBy, {
                field: pathLabel(
                  peekLabels(models, [...(sort.through ?? []), sort.field], copy.locale),
                ),
              })}
            />
          ))}
          {/* Only what the model declares sortable: a column that admits
              empty loses rows in cursor pagination, and that is why the
              server does not offer it. A to-one opens, so the customer's
              sortable column can be asked too. */}
          {addAlong(copy.builder.addOrder, "order", order, (placed) =>
            push({ order: [...order, { ...placed, descending: false }] }),
          )}
        </div>
        {order.length === 0 ? (
          <p className="text-meta text-muted">{copy.builder.noOrder}</p>
        ) : null}
      </section>

      {/* ── split by what ─────────────────────────────────────────────── */}
      <section className="flex min-w-0 flex-col gap-2">
        <Rule label={copy.builder.groupBy} />
        {/* Chained with «›» and not in rows: the levels are NOT added, they
            nest —«año, y adentro mes»— and the order IS the question. It is the same
            drawing as the bar, so what is built here is recognised there. */}
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {levels.map((level, index) => {
            const leaf =
              (level.through ?? []).length === 0
                ? model.fields[level.field]
                : models.peek(level.through ?? [])?.fields[level.field];
            const dated = DATE_TYPES.has(leaf?.type ?? "") || level.grain != null;
            return (
              <Fragment key={`${(level.through ?? []).join(".")}.${level.field}.${index}`}>
                {index === 0 ? null : (
                  <span className="shrink-0 text-micro text-muted" aria-hidden>
                    ›
                  </span>
                )}
                <AlongChip
                  models={models}
                  field={level.field}
                  through={level.through}
                  note={level.grain == null ? undefined : level.grain}
                  selectTitle={dated ? copy.builder.changeGrain : undefined}
                  onSelect={
                    dated
                      ? () =>
                          push({
                            levels: levels.map((one, at) =>
                              at === index ? { ...one, grain: nextGrain(one.grain) } : one,
                            ),
                          })
                      : undefined
                  }
                  onRemove={() => push({ levels: levels.filter((_, at) => at !== index) })}
                  removeLabel={fillCopy(copy.builder.dropLevel, {
                    field: pathLabel(
                      peekLabels(
                        models,
                        [...(level.through ?? []), level.field],
                        copy.locale,
                      ),
                    ),
                  })}
                />
              </Fragment>
            );
          })}
          {addAlong(copy.builder.addGroup, "group", levels, (placed) =>
            push({ levels: [...levels, placed] }),
          )}
        </div>
        {levels.length === 0 ? (
          <p className="text-meta text-muted">{copy.builder.noGrouping}</p>
        ) : null}
      </section>

      {/* What follows only matters with at least one level: without heaps there is nothing to
          measure, to filter between heaps, nor in what order or how many of them to return. */}
      {levels.length > 0 ? (
        <>
          {/* ── what is measured of each heap ───────────────────────────── */}
          <section className="flex min-w-0 flex-col gap-2">
            <Rule label={copy.builder.totals} />
            {Object.keys(measures).length === 0 ? (
              <p className="text-meta text-muted">{copy.builder.noTotals}</p>
            ) : null}
            {Object.entries(measures).map(([name, measure]) => (
              <div key={name} className="flex min-w-0 flex-wrap items-center gap-2">
                {/* Changing the function writes a new measure, `argument` dropped: only a
                    percentile takes one, and none of these is a percentile. */}
                <select
                  aria-label={fillCopy(copy.builder.totalFunction, { name })}
                  value={measure.function}
                  onChange={(event) =>
                    push({
                      measures: {
                        ...measures,
                        [name]: { function: event.target.value, field: measure.field },
                      },
                    })
                  }
                  className={`min-w-0 flex-1 basis-28 rounded-control border px-2 py-1 text-meta ${box}`}
                >
                  {MEASURE_FUNCTIONS.map((one) => (
                    <option key={one} value={one}>
                      {one}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={fillCopy(copy.builder.totalField, { name })}
                  value={measure.field}
                  onChange={(event) =>
                    push({
                      measures: {
                        ...measures,
                        [name]: { ...measure, field: event.target.value },
                      },
                    })
                  }
                  className={select}
                >
                  {scalarNames.map((one) => (
                    <option key={one} value={one}>
                      {label(one)}
                    </option>
                  ))}
                </select>
                <span className="shrink-0 text-micro text-muted">
                  {fillCopy(copy.builder.totalAs, { name })}
                </span>
                <button
                  type="button"
                  aria-label={copy.builder.dropTotal}
                  onClick={() => {
                    const { [name]: _dropped, ...rest } = measures;
                    push({ measures: rest });
                  }}
                  className="ml-auto shrink-0 text-muted"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <div>
              <Button
                role="ghost"
                disabled={scalarNames.length === 0}
                onClick={() => {
                  let name = "total";
                  let index = 2;
                  while (name in measures) name = `total_${index++}`;
                  push({
                    measures: {
                      ...measures,
                      [name]: { function: "sum", field: scalarNames[0] ?? "" },
                    },
                  });
                }}
              >
                <Plus className="size-4" /> {copy.builder.addTotal}
              </Button>
            </div>
          </section>

          {/* ── which heaps remain ─────────────────────────────────────── */}
          <section className="flex min-w-0 flex-col gap-2">
            <Rule label={copy.builder.filterPiles} />
            <p className="text-meta text-muted">{copy.builder.pilesNote}</p>
            <SelectionTree
              model={measuresModel}
              group={measuresTree}
              onChange={(next) => push({ measuresTree: next })}
            />
          </section>

          {/* ── in what order the heaps come back ───────────────────────── */}
          <section className="flex min-w-0 flex-col gap-2">
            <Rule label={copy.builder.pileOrder} />
            {groupOrder.length === 0 ? (
              <p className="text-meta text-muted">{copy.builder.noPileOrder}</p>
            ) : null}
            {groupOrder.map((sort, index) => (
              <div key={index} className="flex min-w-0 flex-wrap items-center gap-2">
                <select
                  aria-label={copy.builder.pileOrderField}
                  value={sort.field}
                  onChange={(event) =>
                    push({
                      groupOrder: groupOrder.map((one, at) =>
                        at === index ? { ...one, field: event.target.value } : one,
                      ),
                    })
                  }
                  className={select}
                >
                  {[
                    ...levels.map((level) => level.field),
                    ...Object.keys(measures),
                    "count",
                  ].map((name) => (
                    <option key={name} value={name}>
                      {name in model.fields ? label(name) : name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={copy.builder.pileOrderDirection}
                  value={sort.descending === true ? "desc" : "asc"}
                  onChange={(event) =>
                    push({
                      groupOrder: groupOrder.map((one, at) =>
                        at === index
                          ? { ...one, descending: event.target.value === "desc" }
                          : one,
                      ),
                    })
                  }
                  className={`min-w-0 flex-1 basis-32 rounded-control border px-2 py-1 text-meta ${box}`}
                >
                  <option value="asc">{copy.builder.ascending}</option>
                  <option value="desc">{copy.builder.descending}</option>
                </select>
                <button
                  type="button"
                  aria-label={copy.builder.dropOrder}
                  onClick={() =>
                    push({ groupOrder: groupOrder.filter((_, at) => at !== index) })
                  }
                  className="ml-auto shrink-0 text-muted"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <div>
              <Button
                role="ghost"
                onClick={() =>
                  push({
                    groupOrder: [...groupOrder, { field: "count", descending: true }],
                  })
                }
              >
                <Plus className="size-4" /> {copy.builder.addPileOrder}
              </Button>
            </div>
          </section>

          {/* ── how many heaps come back ──────────────────────────────────── */}
          <section className="flex min-w-0 flex-col gap-2">
            <Rule label={copy.builder.pilePage} />
            <p className="text-meta text-muted">{copy.builder.pilePageNote}</p>
            <label className="flex items-center gap-2 text-meta">
              <input
                type="checkbox"
                checked={groupLimit !== undefined}
                onChange={(event) =>
                  push({ groupLimit: event.target.checked ? 20 : undefined })
                }
              />
              {copy.builder.limitPiles}
            </label>
            {groupLimit !== undefined ? (
              <input
                type="number"
                min={0}
                value={groupLimit}
                onChange={(event) => push({ groupLimit: Number(event.target.value) })}
                className={`w-32 rounded-control border px-2 py-1 text-meta ${box}`}
              />
            ) : null}
          </section>
        </>
      ) : null}

      {/* ── what of each row ──────────────────────────────────────────── */}
      <section className="flex min-w-0 flex-col gap-2">
        <Rule label={copy.builder.fields} />
        <p className="text-meta text-muted">
          {fields.length === 0
            ? copy.builder.allFields
            : fillCopy(copy.builder.someFields, {
                shown: fields.length,
                total: names.length,
              })}
        </p>
        <div className="flex flex-wrap gap-2">
          {names.map((name) => {
            const chosen = fields.includes(name);
            return (
              <button
                key={name}
                type="button"
                title={name}
                aria-pressed={chosen}
                onClick={() =>
                  push({
                    fields: chosen ? fields.filter((one) => one !== name) : [...fields, name],
                  })
                }
                className={`rounded-pill border px-2 py-0.5 text-micro ${
                  chosen ? chosenTone("canvas") : `text-muted ${box}`
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  {model.fields[name] === undefined ? null : (
                    <FieldMark field={model.fields[name]} />
                  )}
                  {label(name)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── the whole criteria, in its real form ──────────────────────── */}
      <LazyJsonEditor
        value={rawText}
        onChange={updateRaw}
        error={rawError}
        height="14rem"
        label={copy.builder.json}
      />

      <div className="flex gap-2">
        <Button
          role="primary"
          disabled={rawError !== null}
          onClick={() => {
            const built =
              rawText.trim() === "" ? undefined : (JSON.parse(rawText) as BuiltCriteria);
            onApply(
              built,
              built?.selection === undefined
                ? undefined
                : describeFilter(built.selection, model, models.peek, namesOf(tree)),
            );
          }}
        >
          {copy.builder.apply}
        </Button>
        {onCancel === undefined ? null : (
          <Button role="ghost" onClick={onCancel}>
            {copy.builder.cancel}
          </Button>
        )}
      </div>
    </div>
  );
}
