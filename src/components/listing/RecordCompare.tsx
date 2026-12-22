"use client";

import {
  bestKeysOf,
  chosenOf,
  type CompareField,
  type CompareMatrix,
  fieldDiffers,
  fieldDiffersFrom,
  matrixBestKeys,
  matrixDiffers,
  matrixDiffersFrom,
} from "@sincpro/web-ui/components/listing/compare";
import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useShortcuts } from "@sincpro/web-ui/foundations/shortcut";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Checkbox } from "@sincpro/web-ui/primitives/field/Checks";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { SelectBox } from "@sincpro/web-ui/primitives/table/Table";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

export type RecordCompareProps<T, R = never> = {
  set: ListSet<T>;
  titleOf: (item: T) => string;
  /** The column head. Defaults to `titleOf`. A framework puts the entity's look here. */
  headerOf?: (item: T) => ReactNode;
  fields: readonly CompareField<T>[];
  /** At most this many columns. More is said, and nothing is dropped in silence. */
  max?: number;
  matrix?: CompareMatrix<T, R>;
  onlyDiff?: boolean;
  defaultOnlyDiff?: boolean;
  onOnlyDiffChange?: (next: boolean) => void;
  /** The key of the reference column. `null` lets the first chosen record lead. */
  pin?: string | null;
  defaultPin?: string | null;
  onPinChange?: (next: string | null) => void;
};

const SHELL =
  "min-w-0 overflow-clip rounded-ui-compare border border-ui-compare-border bg-ui-compare";

const LABEL =
  "sticky left-0 z-10 w-(--container-compare-label) bg-ui-compare px-3 py-2 text-left font-medium whitespace-nowrap text-ink";

/**
 * Chosen records side by side: one column per record, one row per field, then the matrix
 * lines of the same N records. Differences are marked against the reference column; a best
 * value is marked when the application said how to rank it — by a number, or by a
 * data-to-data `compare` function. A cell draws `render` when the field gives one.
 *
 * Context: comparing is looking at a chosen subset of N records of the SAME set the list
 * already holds. The selection stays the list's. Used alone, the same `ListSet` carries
 * the items, the selection and what a press does.
 *
 * «Only differences» and pinning a reference are state of this face, not of the set.
 */
export function RecordCompare<T, R = never>({
  set,
  titleOf,
  headerOf,
  fields,
  max = 12,
  matrix,
  onlyDiff: onlyDiffProp,
  defaultOnlyDiff = false,
  onOnlyDiffChange,
  pin: pinProp,
  defaultPin = null,
  onPinChange,
}: RecordCompareProps<T, R>) {
  const copy = useUiCopy();
  const chosen = chosenOf(set.items, set.keyOf, set.selection);
  const [onlyDiffState, setOnlyDiffState] = useState(defaultOnlyDiff);
  const [pinState, setPinState] = useState<string | null>(defaultPin);
  const onlyDiff = onlyDiffProp ?? onlyDiffState;
  const pin = pinProp === undefined ? pinState : pinProp;
  const setOnlyDiff = (next: boolean) => {
    if (onlyDiffProp === undefined) setOnlyDiffState(next);
    onOnlyDiffChange?.(next);
  };
  const setPin = (next: string | null) => {
    setFocus(0);
    if (pinProp === undefined) setPinState(next);
    onPinChange?.(next);
  };
  const [focus, setFocus] = useState(0);

  const shown = useMemo(() => {
    if (pin === null) return chosen;
    const pinned = chosen.find((item) => set.keyOf(item) === pin);
    if (pinned === undefined) return chosen;
    return [pinned, ...chosen.filter((item) => set.keyOf(item) !== pin)];
  }, [chosen, pin, set]);

  const selection = set.selection;
  const count = selection?.count ?? chosen.length;
  const complete = count === chosen.length && count >= 2 && count <= max;
  useShortcuts([
    {
      keys: "ArrowRight",
      run: () => setFocus((n) => Math.min(shown.length - 1, n + 1)),
      enabled: complete,
    },
    {
      keys: "ArrowLeft",
      run: () => setFocus((n) => Math.max(0, n - 1)),
      enabled: complete,
    },
    {
      keys: "Enter",
      run: () => {
        const item = shown[focus];
        if (item !== undefined) set.press?.(item);
      },
      enabled: complete && shown[focus] !== undefined && set.press !== undefined,
    },
  ]);

  if (selection === undefined) {
    return <Empty sentence={copy.compare.needSelection} />;
  }
  if (!complete) {
    const sentence =
      count > max
        ? fillCopy(copy.compare.tooMany, { count, max })
        : count !== chosen.length
          ? fillCopy(copy.compare.partial, { count })
          : copy.compare.needTwo;
    return (
      <div data-ui="record-compare" className={`${SHELL} flex flex-col gap-3 p-3`}>
        <Empty sentence={sentence} />
        <ul className="grid min-w-0 grid-cols-1 gap-1 @xl:grid-cols-2">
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

  const reference = shown[0]!;
  const visibleFields = onlyDiff
    ? fields.filter((field) => fieldDiffers(field, shown))
    : fields;
  const matrixRows = matrix === undefined ? [] : matrix.rowsOf(shown);
  const visibleMatrix =
    matrix === undefined
      ? []
      : onlyDiff
        ? matrixRows.filter((row) => matrixDiffers(matrix, row, shown))
        : matrixRows;
  const nothing =
    visibleFields.length === 0 && (matrix === undefined || visibleMatrix.length === 0);

  return (
    <div data-ui="record-compare" className={SHELL}>
      <div
        data-ui="record-compare.toolbar"
        className="flex flex-wrap items-center gap-3 border-b border-line px-3 py-2"
      >
        <p className="text-meta text-muted">
          {fillCopy(copy.compare.count, { count: shown.length })}
        </p>
        <Checkbox checked={onlyDiff} onChange={setOnlyDiff} label={copy.compare.onlyDiff} />
        {pin === null || set.keyOf(reference) !== pin ? null : (
          <Button role="ghost" size="sm" onClick={() => setPin(null)}>
            {copy.compare.unpin}
          </Button>
        )}
      </div>
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-0 border-collapse text-meta">
          <thead>
            <tr className="border-b border-line-strong bg-ground">
              <th className="sticky left-0 z-10 w-(--container-compare-label) bg-ground px-3 py-2 text-left text-micro font-medium text-muted whitespace-nowrap">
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
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <SelectBox
                          checked={selection.has(id)}
                          onChange={() => selection.toggle(id)}
                          label={fillCopy(copy.selection.named, { name })}
                        />
                        {set.press === undefined ? (
                          <span className="text-lead font-semibold text-ink">
                            {headerOf?.(item) ?? name}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="hit-target min-w-0 text-left text-lead font-semibold text-ink underline-offset-2 hover:underline"
                            onClick={() => {
                              setFocus(at);
                              set.press?.(item);
                            }}
                          >
                            {headerOf?.(item) ?? name}
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {at === 0 ? (
                          <span className="text-micro font-medium text-primary">
                            {copy.compare.pinned}
                          </span>
                        ) : (
                          <Button role="ghost" size="sm" onClick={() => setPin(id)}>
                            {copy.compare.pin}
                          </Button>
                        )}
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
            {nothing ? (
              <tr>
                <td colSpan={shown.length + 1} className="px-3 py-4">
                  <Empty sentence={copy.compare.noDiff} />
                </td>
              </tr>
            ) : (
              <>
                {visibleFields.map((field) => {
                  const differs = fieldDiffers(field, shown);
                  const best = bestKeysOf(field, shown, set.keyOf);
                  const referenceItem = reference;
                  return (
                    <tr
                      key={field.id}
                      data-ui="record-compare.row"
                      data-differs={differs ? "true" : undefined}
                      className="border-b border-line"
                    >
                      <th className={LABEL}>
                        <span className="inline-flex items-center gap-2">
                          {field.label}
                          {differs ? (
                            <span className="sr-only">{copy.compare.differs}</span>
                          ) : null}
                        </span>
                        {field.summary && (
                          <div className="text-micro font-normal tabular-nums text-muted">
                            {field.summary(shown)}
                          </div>
                        )}
                      </th>
                      {shown.map((item) => {
                        const id = set.keyOf(item);
                        return (
                          <CompareCell
                            key={id}
                            id={`${field.id}:${id}`}
                            numeric={field.numeric}
                            differs={fieldDiffersFrom(field, item, referenceItem)}
                            win={best.has(id)}
                            bestLabel={copy.compare.best}
                          >
                            {field.render?.(item) ?? field.value(item)}
                            {item !== reference && field.difference?.(item, reference)}
                          </CompareCell>
                        );
                      })}
                    </tr>
                  );
                })}
                {matrix === undefined || visibleMatrix.length === 0 ? null : (
                  <>
                    <tr
                      data-ui="record-compare.matrix"
                      className="border-b border-line bg-ground"
                    >
                      <th
                        colSpan={shown.length + 1}
                        className="px-3 py-2 text-left text-micro font-medium text-muted"
                      >
                        {copy.compare.matrix}
                      </th>
                    </tr>
                    {visibleMatrix.map((row) => {
                      const differs = matrixDiffers(matrix, row, shown);
                      const best = matrixBestKeys(matrix, row, shown, set.keyOf);
                      return (
                        <tr
                          key={matrix.rowKey(row)}
                          data-differs={differs ? "true" : undefined}
                          className="border-b border-line"
                        >
                          <th className={LABEL}>
                            {matrix.rowLabel(row)}
                            {matrix.summary && (
                              <div className="text-micro font-normal tabular-nums text-muted">
                                {matrix.summary(row, shown)}
                              </div>
                            )}
                          </th>
                          {shown.map((item) => {
                            const id = set.keyOf(item);
                            return (
                              <CompareCell
                                key={id}
                                id={`${matrix.rowKey(row)}:${id}`}
                                numeric={matrix.numeric}
                                differs={matrixDiffersFrom(matrix, row, item, reference)}
                                win={best.has(id)}
                                bestLabel={copy.compare.best}
                              >
                                {matrix.render?.(row, item) ?? matrix.cell(row, item)}
                                {item !== reference &&
                                  matrix.difference?.(row, item, reference)}
                              </CompareCell>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </>
                )}
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CompareCell({
  id,
  differs,
  win,
  numeric,
  bestLabel,
  children,
}: {
  id: string;
  differs: boolean;
  win: boolean;
  numeric?: boolean;
  bestLabel: string;
  children: ReactNode;
}) {
  return (
    <td
      data-ui="record-compare.cell"
      data-key={id}
      className={`px-3 py-2 align-top text-ink ${numeric ? "text-right tabular-nums" : ""} ${differs ? "bg-ui-compare-diff font-medium" : ""} ${
        win ? "font-semibold" : ""
      }`}
    >
      <span
        className={
          numeric
            ? "inline-flex min-w-0 flex-col items-end gap-1"
            : "inline-flex min-w-0 flex-wrap items-center gap-2"
        }
      >
        {children}
        {win ? <span className="text-micro font-medium text-good">{bestLabel}</span> : null}
      </span>
    </td>
  );
}
