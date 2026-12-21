"use client";

import {
  bestKeysOf,
  chosenOf,
  type CompareField,
  type CompareMatrix,
  fieldDiffers,
  matrixBestKeys,
  matrixDiffers,
} from "@sincpro/web-ui/components/listing/compare";
import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useShortcuts } from "@sincpro/web-ui/foundations/shortcut";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Checkbox } from "@sincpro/web-ui/primitives/field/Checks";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { useMemo, useState } from "react";

export type RecordCompareProps<T, R = never> = {
  set: ListSet<T>;
  titleOf: (item: T) => string;
  fields: readonly CompareField<T>[];
  /** At most this many columns. More is said, and nothing is dropped in silence. */
  max?: number;
  matrix?: CompareMatrix<T, R>;
};

const SHELL =
  "min-w-0 overflow-hidden rounded-ui-compare border border-ui-compare-border bg-ui-compare";

/**
 * Chosen records side by side: one column per record, one row per field. Differences are
 * marked; a best value is marked when the application said how to rank it.
 *
 * Context: comparing is looking at a chosen subset of N records. The selection stays the
 * list's. Used alone, the same `ListSet` carries the items, the selection and what a press
 * does — so a column opens, peeks or chooses exactly as a row of that list would.
 *
 * «Only differences» and pinning a reference are state of this face, not of the set.
 */
export function RecordCompare<T, R = never>({
  set,
  titleOf,
  fields,
  max = 6,
  matrix,
}: RecordCompareProps<T, R>) {
  const copy = useUiCopy();
  const chosen = chosenOf(set.items, set.keyOf, set.selection);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [pin, setPin] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);

  const shown = useMemo(() => {
    if (pin === null) return chosen;
    const pinned = chosen.find((item) => set.keyOf(item) === pin);
    if (pinned === undefined) return chosen;
    return [pinned, ...chosen.filter((item) => set.keyOf(item) !== pin)];
  }, [chosen, pin, set]);

  useShortcuts([
    {
      keys: "ArrowRight",
      run: () => setFocus((n) => Math.min(shown.length - 1, n + 1)),
      enabled: shown.length > 0,
    },
    {
      keys: "ArrowLeft",
      run: () => setFocus((n) => Math.max(0, n - 1)),
      enabled: shown.length > 0,
    },
    {
      keys: "Enter",
      run: () => {
        const item = shown[focus];
        if (item !== undefined) set.press?.(item);
      },
      enabled: shown[focus] !== undefined && set.press !== undefined,
    },
  ]);

  const selection = set.selection;
  if (selection === undefined) {
    return <Empty sentence={copy.compare.needSelection} />;
  }
  if (chosen.length < 2 || chosen.length > max) {
    const sentence =
      chosen.length > max
        ? fillCopy(copy.compare.tooMany, { count: chosen.length, max })
        : copy.compare.needTwo;
    return (
      <div data-ui="record-compare" className={`${SHELL} flex flex-col gap-3 p-3`}>
        <Empty sentence={sentence} />
        <ul className="flex flex-col gap-1">
          {set.items.map((item) => {
            const id = set.keyOf(item);
            return (
              <li key={id}>
                <Checkbox
                  checked={selection.has(id)}
                  onChange={() => selection.toggle(id)}
                  label={titleOf(item)}
                />
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const visibleFields = onlyDiff
    ? fields.filter((field) => fieldDiffers(field, shown))
    : fields;

  return (
    <div data-ui="record-compare" className={SHELL}>
      <div
        data-ui="record-compare.toolbar"
        className="flex flex-wrap items-center gap-3 border-b border-line px-3 py-2"
      >
        <Checkbox checked={onlyDiff} onChange={setOnlyDiff} label={copy.compare.onlyDiff} />
        {pin === null ? null : (
          <Button role="ghost" size="sm" onClick={() => setPin(null)}>
            {copy.compare.unpin}
          </Button>
        )}
      </div>
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-0 border-collapse text-meta">
          <thead>
            <tr className="border-b border-line-strong bg-ground">
              <th className="sticky left-0 w-(--container-compare-label) bg-ground px-3 py-2 text-left text-micro font-medium text-muted whitespace-nowrap">
                {copy.compare.field}
              </th>
              {shown.map((item, at) => {
                const id = set.keyOf(item);
                const name = titleOf(item);
                return (
                  <th
                    key={id}
                    data-ui="record-compare.column"
                    data-key={id}
                    className={`min-w-(--container-compare-col) px-3 py-2 text-left align-top font-semibold text-ink ${
                      at === focus ? "bg-primary/8" : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-col gap-2">
                      <div className="flex min-w-0 items-start gap-2">
                        <SelectBox
                          checked={selection.has(id)}
                          onChange={() => selection.toggle(id)}
                          label={fillCopy(copy.selection.named, { name })}
                        />
                        <button
                          type="button"
                          className="hit-target min-w-0 text-left text-lead font-semibold text-ink underline-offset-2 hover:underline"
                          onClick={() => {
                            setFocus(at);
                            set.press?.(item);
                          }}
                        >
                          {name}
                        </button>
                      </div>
                      <div className="flex flex-nowrap items-center gap-1">
                        <Button role="secondary" size="sm" onClick={() => setPin(id)}>
                          {pin === id ? copy.compare.pinned : copy.compare.pin}
                        </Button>
                        {set.peek === undefined ? null : (
                          <Button role="ghost" size="sm" onClick={() => set.peek?.(item)}>
                            {copy.compare.peek}
                          </Button>
                        )}
                        {set.open === undefined ? null : (
                          <Button role="ghost" size="sm" onClick={() => set.open?.(item)}>
                            {copy.compare.open}
                          </Button>
                        )}
                      </div>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleFields.length === 0 ? (
              <tr>
                <td colSpan={shown.length + 1} className="px-3 py-4">
                  <Empty sentence={copy.compare.noDiff} />
                </td>
              </tr>
            ) : (
              visibleFields.map((field) => {
                const differs = fieldDiffers(field, shown);
                const best = bestKeysOf(field, shown, set.keyOf);
                return (
                  <tr
                    key={field.id}
                    data-ui="record-compare.row"
                    data-differs={differs ? "true" : undefined}
                    className={`border-b border-line ${differs ? "bg-ui-compare-diff" : ""}`}
                  >
                    <th className="sticky left-0 bg-ui-compare px-3 py-2 text-left font-medium whitespace-nowrap text-ink">
                      <span className="inline-flex items-center gap-2">
                        {field.label}
                        {differs ? <Tag tone="warn">{copy.compare.differs}</Tag> : null}
                      </span>
                    </th>
                    {shown.map((item) => {
                      const id = set.keyOf(item);
                      const win = best.has(id);
                      return (
                        <td
                          key={id}
                          className={`px-3 py-2 text-ink ${win ? "font-semibold" : ""}`}
                        >
                          <span className="inline-flex flex-wrap items-center gap-2">
                            {field.render?.(item) ?? field.value(item)}
                            {win ? <Tag tone="good">{copy.compare.best}</Tag> : null}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {matrix === undefined ? null : (
        <MatrixBlock
          set={set}
          shown={shown}
          matrix={matrix}
          onlyDiff={onlyDiff}
          titleOf={titleOf}
        />
      )}
    </div>
  );
}

function MatrixBlock<T, R>({
  set,
  shown,
  matrix,
  onlyDiff,
  titleOf,
}: {
  set: ListSet<T>;
  shown: readonly T[];
  matrix: CompareMatrix<T, R>;
  onlyDiff: boolean;
  titleOf: (item: T) => string;
}) {
  const copy = useUiCopy();
  const rows = matrix.rowsOf(shown);
  const visible = onlyDiff ? rows.filter((row) => matrixDiffers(matrix, row, shown)) : rows;
  return (
    <div
      data-ui="record-compare.matrix"
      className="flex min-w-0 flex-col gap-2 border-t border-line p-3"
    >
      <h3 className="text-lead font-semibold text-ink">{copy.compare.matrix}</h3>
      {visible.length === 0 ? (
        <Empty sentence={copy.compare.noDiff} />
      ) : (
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full border-collapse text-meta">
            <thead>
              <tr className="border-b border-line-strong bg-ground">
                <th className="px-3 py-2 text-left text-micro font-medium text-ink">
                  {copy.compare.line}
                </th>
                {shown.map((item) => (
                  <th
                    key={set.keyOf(item)}
                    className="px-3 py-2 text-left font-medium text-ink"
                  >
                    {titleOf(item)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const differs = matrixDiffers(matrix, row, shown);
                const best = matrixBestKeys(matrix, row, shown, set.keyOf);
                return (
                  <tr
                    key={matrix.rowKey(row)}
                    data-differs={differs ? "true" : undefined}
                    className={`border-b border-line ${differs ? "bg-ui-compare-diff" : ""}`}
                  >
                    <th className="px-3 py-2 text-left font-medium text-ink">
                      {matrix.rowLabel(row)}
                    </th>
                    {shown.map((item) => {
                      const id = set.keyOf(item);
                      const win = best.has(id);
                      return (
                        <td key={id} className="px-3 py-2">
                          <span className="inline-flex flex-wrap items-center gap-2">
                            {matrix.render?.(row, item) ?? matrix.cell(row, item)}
                            {win ? <Tag tone="good">{copy.compare.best}</Tag> : null}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
