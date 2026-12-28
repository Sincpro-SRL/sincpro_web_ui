"use client";

import {
  type SearchSettings,
  useSearchSettings,
} from "@sincpro/web-ui/components/search/context";
import type { BuiltFilter, RecordKey } from "@sincpro/web-ui/components/search/criteria";
import { useModelCache } from "@sincpro/web-ui/components/search/FieldPath";
import {
  blankGroup,
  liftRecords,
  pathsToLift,
  treeFromFilter,
  type TreeGroup,
  type TreeNode,
  withNames,
} from "@sincpro/web-ui/components/search/filterTree";
import {
  filterableNames,
  type ModelDefinition,
} from "@sincpro/web-ui/components/search/model";
import type { ModelCache } from "@sincpro/web-ui/components/search/paths";
import type { RecordTarget, SearchRecords } from "@sincpro/web-ui/components/search/records";
import { useEffect, useState } from "react";

/** What a builder searches with, and the models it shares with whoever draws it. */
export type BuilderSettings = SearchSettings & {
  /** The models already opened, shared with whoever draws the builder —the same cache it uses
   *  to describe the applied filter with `describeFilter(…, modelAt)`—. Without this, its own. */
  models?: ModelCache;
};

/** What a builder's rows are made of: the tree, or a filter no row can draw. */
type Rows = { tree: TreeGroup; unreadable: BuiltFilter | null };

/**
 * The rows of a builder: the tree somebody edits, and the filter it was read from when no row
 * can draw it — one with a NOT, shown as it is until something else is written.
 *
 * Context: `FilterBuilder` edits a filter and `CriteriaBuilder` a whole criteria, and the filter
 * of both is the same thing: read back from what was applied, with its records by name and its
 * rules past a relation recognised as their models arrive, and rebuilt from the JSON beside it.
 */
export function useFilterRows(
  model: ModelDefinition,
  initial: BuiltFilter | undefined,
  { models: shared, ...own }: BuilderSettings,
) {
  const settings = useSearchSettings(own);
  const models = useModelCache(model, settings.loadModel, shared);

  /* A filter read back carries keys; with records searchable, the rules about records are
     drawn as such again — by name. */
  const rowsOf = (filter: BuiltFilter | undefined, before?: TreeGroup): Rows => {
    const blank = () => blankGroup(model, filterableNames(model)[0]);
    if (filter === undefined) return { tree: blank(), unreadable: null };
    const node = treeFromFilter(filter);
    if (node === null) return { tree: before ?? blank(), unreadable: filter };
    const named =
      settings.searchRecords === undefined ? node : liftRecords(node, model, models.peek);
    return {
      tree:
        named.kind === "group" ? named : { kind: "group", join: "all", children: [named] },
      unreadable: null,
    };
  };

  const [rows, setRows] = useState(() => rowsOf(initial));
  const rewrite = (next: (tree: TreeNode) => TreeNode) =>
    setRows((current) => ({ ...current, tree: next(current.tree) as TreeGroup }));
  useRecordNames(rows.tree, settings.searchRecords, rewrite);
  useLiftedRelations(rows.tree, model, models, settings.searchRecords, rewrite);

  return {
    ...rows,
    settings,
    models,
    /** The rows as somebody left them. */
    edit: (tree: TreeGroup) => setRows({ tree, unreadable: null }),
    /** A filter written elsewhere —in the JSON—: its rows; none, a blank one. */
    show: (filter: BuiltFilter | undefined) =>
      setRows((current) => rowsOf(filter, current.tree)),
  };
}

/**
 * Names the records a tree read back carries only by key — ONE question per relation, for the
 * whole tree. Per row, five rows answered at five moments and each wrote its answer over a tree
 * that no longer had the others'. Until it answers, a record reads «#7».
 */
function useRecordNames(
  tree: TreeNode,
  searchRecords: SearchRecords | undefined,
  apply: (named: (tree: TreeNode) => TreeNode) => void,
) {
  const missing = new Map<
    string,
    { target: RecordTarget; path: string[]; keys: RecordKey[] }
  >();
  const walk = (node: TreeNode) => {
    if (node.kind === "group") return node.children.forEach(walk);
    if (node.target === undefined) return;
    const path = [...(node.through ?? []).map((hop) => hop.field), node.target.name];
    for (const one of node.values ?? []) {
      if (one.name !== "") continue;
      const asked = missing.get(node.target.name) ?? { target: node.target, path, keys: [] };
      asked.keys.push(one.id);
      missing.set(node.target.name, asked);
    }
  };
  walk(tree);
  const key = [...missing.values()]
    .map((one) => `${one.target.name}:${one.keys.join(",")}`)
    .join("|");

  useEffect(() => {
    if (searchRecords === undefined || missing.size === 0) return;
    const controller = new AbortController();
    void Promise.all(
      [...missing.values()].map(({ target, path, keys }) =>
        searchRecords({
          relation: target.relation,
          path,
          text: "",
          keys,
          signal: controller.signal,
        }).then(
          (found) => found.map((one) => [`${target.name}\u0000${one.id}`, one.name] as const),
          () => [],
        ),
      ),
    ).then((answers) => {
      if (controller.signal.aborted) return;
      const names = new Map(answers.flat());
      apply((current) => withNames(current, names));
    });
    return () => controller.abort();
    // Asked once per set of keys without a name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/**
 * A rule past a relation —«Cliente > País es Bolivia»— is recognised once the models along its
 * path arrive: they are asked here, and the tree read again with them.
 */
function useLiftedRelations(
  tree: TreeGroup,
  model: ModelDefinition,
  models: ModelCache,
  searchRecords: SearchRecords | undefined,
  apply: (lifted: (tree: TreeNode) => TreeNode) => void,
): void {
  const hopPaths = pathsToLift(tree);
  useEffect(() => {
    if (searchRecords === undefined || !models.canLoad || hopPaths.length === 0) return;
    let alive = true;
    void Promise.all(hopPaths.map((path) => models.get(path).catch(() => undefined))).then(
      () => {
        if (alive) apply((current) => liftRecords(current, model, models.peek));
      },
    );
    return () => {
      alive = false;
    };
    // Asked again only when the paths to look at change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hopPaths.map((path) => path.join(".")).join("|")]);
}
