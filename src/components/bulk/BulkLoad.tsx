"use client";

import { applyWithUndo, savedMessage } from "@sincpro/web-ui/components/assist/assist";
import { ChangeReview } from "@sincpro/web-ui/components/assist/ChangeReview";
import {
  type BulkField,
  type BulkRefusal,
  type BulkRow,
  type BulkSheet,
  planOf,
  readSheet,
  withCell,
  withRefusals,
} from "@sincpro/web-ui/components/bulk/plan";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { pastedGrid } from "@sincpro/web-ui/foundations/pastedGrid";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { Block } from "@sincpro/web-ui/primitives/block/Block";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Callout } from "@sincpro/web-ui/primitives/notice/Callout";
import { useToastIfAny } from "@sincpro/web-ui/primitives/notice/Toast";
import { Table, Td, Th, THead, Tr } from "@sincpro/web-ui/primitives/table/Table";
import { Tag } from "@sincpro/web-ui/primitives/tag/Tag";
import { type ClipboardEvent, useEffect, useMemo, useRef, useState } from "react";

const KIND_TONE: Readonly<Record<BulkRow<unknown>["kind"], Tone>> = {
  new: "info",
  changed: "good",
  same: "neutral",
  wrong: "bad",
};

/** What came of applying the rows. Nothing said: every one was taken. */
export type BulkApplied = {
  /** The rows the server did not take, each with its reason: they stay in the sheet. */
  refused?: readonly BulkRefusal[];
  /** Reverts the rows that were taken: the notice offers «Undo». */
  undo?: () => void;
};

export type BulkLoadProps<T> = {
  fields: readonly BulkField<T>[];
  /** The field that says which record a row is: its code, its tax id. */
  keyField: string;
  /** The records the rows are compared with — the ones the sheet names. */
  records: readonly T[];
  /** What the review calls a record: «Hora de consultoría». Its key when absent. */
  nameOf?: (record: T) => string;
  /** Applies the chosen rows, whole and valid. A row leaves the sheet once this answers, and the
   *  ones in `refused` stay with their reason. If it rejects, every row stays and the sheet says
   *  it was not saved: report the error before, it is not shown. */
  onApply: (rows: readonly BulkRow<T>[]) => void | BulkApplied | Promise<void | BulkApplied>;
  /** A sheet read elsewhere: an uploaded file, already as rows of cells. */
  grid?: readonly (readonly string[])[];
};

/**
 * Load many records from a spreadsheet: paste, correct, review, apply.
 *
 * Context: a mass load fails in two ways. All or nothing — one wrong cell and two hundred rows
 * come back —, or blind — it runs and the report says what it already did. Here a wrong row
 * waits and the others go on; the wrong cell is written again IN PLACE, beside why it is wrong;
 * and nothing is applied before a person saw each change with its before and after, and chose.
 *
 * Three steps on ONE surface, not a wizard: correcting a cell changes the review, and seeing it
 * change is how a person trusts it. The reading lives in `plan.ts`, without React.
 *
 * The rows are held until the server answers: one it refuses never left, so nothing has to be
 * pasted again. While it answers the sheet is not edited, or a correction would be lost.
 *
 * A key field no record has makes a NEW one. A field the sheet does not bring is not touched.
 */
export function BulkLoad<T>({
  fields,
  keyField,
  records,
  nameOf,
  onApply,
  grid,
}: BulkLoadProps<T>) {
  const copy = useUiCopy();
  const words = copy.bulk;
  const toasts = useToastIfAny();
  const [sheet, setSheet] = useState<BulkSheet | null>(() =>
    grid === undefined ? null : readSheet(grid, fields),
  );
  /* A new file replaces what was being corrected; the same one, drawn again, does not. */
  const given = useRef(grid);
  useEffect(() => {
    if (given.current === grid) return;
    given.current = grid;
    setSheet(grid === undefined ? null : readSheet(grid, fields));
    setLeft(new Set());
    setRefused([]);
    setFailed(false);
  }, [grid, fields]);

  /* The rows a person took out. By exclusion and not by choice: a row that becomes valid when
     its cell is corrected comes in on its own. */
  const [left, setLeft] = useState<ReadonlySet<string>>(() => new Set());
  const [refused, setRefused] = useState<readonly BulkRefusal[]>([]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const plan = useMemo(
    () =>
      sheet === null
        ? []
        : withRefusals(
            planOf({
              sheet,
              fields,
              keyField,
              records,
              words: { required: words.required, repeated: words.repeated },
            }),
            refused,
            fields,
          ),
    [sheet, fields, keyField, records, refused, words.required, words.repeated],
  );
  const ready = plan.filter((row) => row.kind === "new" || row.kind === "changed");
  const wrong = plan.filter((row) => row.kind === "wrong").length;
  const idOf = (row: BulkRow<T>) => String(row.index);

  const paste = (event: ClipboardEvent<HTMLElement>) => {
    const next = pastedGrid(event.clipboardData.getData("text/plain"));
    if (next.length === 0) return;
    event.preventDefault();
    setLeft(new Set());
    setRefused([]);
    setSheet(readSheet(next, fields));
  };
  /* `Enter` goes to the next cell to correct, and leaving this one saves it. The focus moves
     BEFORE the corrected input goes away: a control unmounted with the focus drops it on the
     page, and the next `Tab` starts from the top. */
  const root = useRef<HTMLDivElement>(null);
  const toNext = (from: HTMLElement) => {
    const waiting = [
      ...(root.current?.querySelectorAll<HTMLElement>("input[aria-invalid]") ?? []),
    ];
    const at = waiting.indexOf(from);
    const next = waiting[at + 1] ?? waiting.find((one) => one !== from);
    (next ?? root.current)?.focus();
  };
  const clear = () => {
    setSheet(null);
    setLeft(new Set());
    setRefused([]);
    setFailed(false);
  };
  /* A file given while the rows are on their way is another sheet: the answer is not about it. */
  const onScreen = useRef(sheet);
  useEffect(() => {
    onScreen.current = sheet;
  }, [sheet]);
  const apply = async (rows: readonly BulkRow<T>[]) => {
    if (sheet === null || saving) return;
    const before = sheet;
    setSaving(true);
    setFailed(false);
    try {
      const { refused: kept = [], undo } = (await onApply(rows)) ?? {};
      const taken = rows.filter((row) => !kept.some((one) => one.index === row.index));
      const gone = new Set(taken.map((row) => row.index));
      const rest = before.rows.map((one, index) => (gone.has(index) ? [] : one));
      const isEmpty = rest.every((one) => one.every((cell) => cell.trim() === ""));
      if (onScreen.current === before) {
        setSheet(isEmpty ? null : { ...before, rows: rest });
        setRefused(kept);
      }
      if (undo === undefined || taken.length === 0) return;
      applyWithUndo(
        () => () => {
          undo();
          setSheet(before);
          setRefused([]);
        },
        toasts,
        savedMessage(copy, taken.length),
        copy.assist.undo,
      );
    } catch {
      setFailed(onScreen.current === before);
    } finally {
      setSaving(false);
    }
  };

  if (sheet === null || plan.length === 0) {
    return (
      <textarea
        aria-label={words.paste}
        placeholder={fillCopy(words.pasteHint, {
          fields: fields.map((one) => one.label).join(" · "),
        })}
        value=""
        onChange={(event) => {
          /* Typed or dropped text is not a sheet; only a paste is read. */
          event.preventDefault();
        }}
        onPaste={paste}
        className="block h-40 w-full resize-none rounded-box border border-dashed border-line-strong bg-surface p-4 text-meta text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
      />
    );
  }

  const shown = fields.filter(
    (one) =>
      sheet.mapping.includes(one.id) || plan.some((row) => row.cells[one.id] !== undefined),
  );
  const text = (field: BulkField<T>, value: unknown) =>
    value === null || value === undefined ? null : (field.format?.(value) ?? String(value));
  const titleOf = (row: BulkRow<T>) =>
    row.record === undefined || nameOf === undefined ? row.key : nameOf(row.record);

  return (
    <div
      ref={root}
      tabIndex={-1}
      data-ui="bulk-load"
      className="@container min-w-0 outline-0"
    >
      <span role="status" className="sr-only">
        {wrong === 0 ? words.allRight : fillCopy(words.wrong, { count: wrong })}
      </span>
      {failed ? (
        <div className="pb-4">
          {/* Nothing to copy: the detail is in the error the application reported. */}
          <Callout tone="bad" report="">
            {words.notSaved}
          </Callout>
        </div>
      ) : null}
      <div className="grid min-w-0 items-start gap-4 @5xl:grid-cols-2">
        <Block
          title={words.sheet}
          count={plan.length}
          flush
          status={
            wrong === 0
              ? { label: words.allRight, tone: "good" }
              : { label: fillCopy(words.wrong, { count: wrong }), tone: "bad" }
          }
          actions={
            <Button role="ghost" size="sm" disabled={saving} onClick={clear}>
              {words.again}
            </Button>
          }
        >
          <Table>
            <THead>
              {shown.map((field) => (
                <Th key={field.id}>{field.label}</Th>
              ))}
              <Th>{words.result}</Th>
            </THead>
            <tbody>
              {plan.map((row) => (
                <Tr key={row.index}>
                  {shown.map((field) => (
                    <Td key={field.id}>
                      <SheetCell
                        label={fillCopy(words.cell, {
                          field: field.label,
                          row: row.index + 1,
                        })}
                        text={row.cells[field.id]?.text ?? ""}
                        error={row.cells[field.id]?.error}
                        disabled={saving}
                        onNext={toNext}
                        onWrite={(next) => {
                          setSheet((now) =>
                            now === null ? now : withCell(now, row.index, field.id, next),
                          );
                          setRefused((now) => now.filter((one) => one.index !== row.index));
                        }}
                      />
                    </Td>
                  ))}
                  <Td>
                    <Tag tone={row.refusal === undefined ? KIND_TONE[row.kind] : "warn"}>
                      {words.kinds[row.kind]}
                    </Tag>
                    {row.refusal === undefined ? null : (
                      <span className="block text-micro text-bad">{row.refusal}</span>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Block>
        {ready.length === 0 ? null : (
          <ChangeReview
            assisted={false}
            busy={saving}
            title={words.review}
            summary={
              wrong === 0
                ? undefined
                : wrong === 1
                  ? words.waitingOne
                  : fillCopy(words.waiting, { count: wrong })
            }
            chosen={ready.map(idOf).filter((id) => !left.has(id))}
            onChosenChange={(ids) =>
              setLeft(new Set(ready.map(idOf).filter((id) => !ids.includes(id))))
            }
            onDiscard={clear}
            onApply={(ids) => {
              void apply(ready.filter((row) => ids.includes(idOf(row))));
            }}
          >
            {(["changed", "new"] as const).map((kind) => {
              const rows = ready.filter((row) => row.kind === kind);
              return rows.length === 0 ? null : (
                <ChangeReview.Group key={kind} title={words.groups[kind]}>
                  {rows.map((row) => {
                    const said = row.changes
                      .filter((id) => id !== keyField)
                      .map((id) => fields.find((one) => one.id === id)!);
                    return (
                      <ChangeReview.Change
                        key={row.index}
                        id={idOf(row)}
                        label={titleOf(row)}
                        detail={titleOf(row) === row.key ? undefined : row.key}
                        before={
                          row.record === undefined
                            ? undefined
                            : said
                                .map(
                                  (field) =>
                                    text(field, field.valueOf(row.record!)) ??
                                    copy.assist.empty,
                                )
                                .join(" · ")
                        }
                        after={said
                          .map(
                            (field) =>
                              text(field, row.cells[field.id]?.value) ?? copy.assist.empty,
                          )
                          .join(" · ")}
                      />
                    );
                  })}
                </ChangeReview.Group>
              );
            })}
          </ChangeReview>
        )}
      </div>
    </div>
  );
}

/** A cell of the sheet: read while it is right, a control while it is not. */
function SheetCell({
  label,
  text,
  error,
  disabled,
  onWrite,
  onNext,
}: {
  label: string;
  text: string;
  error?: string;
  disabled: boolean;
  onWrite: (next: string) => void;
  onNext: (from: HTMLElement) => void;
}) {
  const [draft, setDraft] = useState(text);
  useEffect(() => setDraft(text), [text]);
  if (error === undefined) return <>{text}</>;
  const save = () => {
    if (draft !== text) onWrite(draft);
  };
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <input
        aria-label={label}
        aria-invalid
        aria-description={error}
        disabled={disabled}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") onNext(event.currentTarget);
          if (event.key === "Escape") setDraft(text);
        }}
        className="w-full min-w-0 rounded-control border border-bad bg-surface px-2 py-1 text-meta text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
      />
      <span className="text-micro text-bad">{error}</span>
    </span>
  );
}
