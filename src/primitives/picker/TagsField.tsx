"use client";

import { AriaLocale } from "@sincpro/web-ui/foundations/aria";
import { controlName } from "@sincpro/web-ui/foundations/controlName";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { type FormMode, useFieldIds, useFormMode } from "@sincpro/web-ui/foundations/form";
import { useLatest } from "@sincpro/web-ui/foundations/latest";
import type { OpenTarget } from "@sincpro/web-ui/foundations/types";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { fieldGroupStyles, listOptionStyles } from "@sincpro/web-ui/primitives/field/aria";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { MatchedText } from "@sincpro/web-ui/primitives/picker/MatchedText";
import {
  tagChoices,
  type TagOption,
  withoutTag,
  withTag,
} from "@sincpro/web-ui/primitives/picker/tagChoices";
import { useOpensOnArrival } from "@sincpro/web-ui/primitives/picker/useOpensOnArrival";
import { type TagItem, Tags } from "@sincpro/web-ui/primitives/tag/Tags";
import { Avatar } from "@sincpro/web-ui/primitives/value/Avatar";
import { Plus, Search } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ComboBox as AriaComboBox,
  ComboBoxStateContext,
  Group,
  Input,
  type Key,
  ListBox,
  ListBoxItem,
  useFilter,
  useLocale,
} from "react-aria-components";

/* ==================================================================== *
 *  TAGSFIELD — a many2many written as chips: the categories of a customer, the labels of an
 *  invoice.
 *
 *  Context: the read form of this value is `Tags` — a strip of chips. Editing it is the same
 *  strip plus ONE way in: the chips stay where they are read (removable with their × or
 *  Backspace), and an input right after the last one adds the next. A separate «add tag»
 *  button that opens a list would be two controls for one value, and a multi-select with
 *  checkboxes hides what is chosen behind a closed field — the opposite of a many2many,
 *  whose whole point is that the categories are seen.
 *
 *  ── React Aria's tag group and React Aria's combobox, side by side ──
 *
 *  The chips are `Tags` (React Aria's `TagGroup`): one tab stop, arrows between chips,
 *  Backspace or Delete removes the focused one. The input is React Aria's `ComboBox`: typing
 *  filters in the copy table's locale («exportacion» finds «exportación»), arrows walk the
 *  list, Enter adds. Two additions are ours, both what a person who types tags expects:
 *  while typing, the FIRST match is marked, so Enter adds it (typing «may» and Enter is the
 *  whole gesture, and the row it takes is the tinted one); and Backspace in the empty input
 *  removes the last chip.
 *
 *  The chosen tags never come back as options — choosing «mayorista» twice is a duplicate,
 *  not a choice. «Create «…»» is offered only when `onCreate` is given and the text names no
 *  existing tag (see `tagChoices`).
 *
 *  The value is a plain `string[]` of ids, in the order they were added — what the backend
 *  stores in a many2many, never React Aria's `Selection`.
 * ==================================================================== */

/** The key of the «create» row. Not an id: it cannot collide with one. */
const CREATE = "\u0000create";
/** The key of the «Buscar más…» row. */
const BROWSE = "\u0000browse";

export type TagsFieldProps = {
  /** The ids of the chosen tags, in the order they were added. */
  value: readonly string[];
  onChange?: (next: string[]) => void;
  /** Every tag that can be put on the record — chosen ones included, for their labels. */
  options: readonly TagOption[];
  /**
   * Create a tag from the typed text and return its new id (or a promise of it); the field
   * then adds it. Without it there is no «create» row — the catalog is closed.
   *
   * Context: the id is returned and not invented here because the record is created by the
   * backend (Odoo's `name_create`); the consumer also appends the new option to `options`.
   */
  onCreate?: (label: string) => string | Promise<string>;
  /**
   * The options are SEARCHED by whoever gives them — the server's literal search over
   * thousands of products or people — and this hears what is typed (`""` when it starts over).
   * With it the field filters nothing itself: `options` is the answer, plus the chosen ones for
   * their labels; the chosen still never come back as options.
   */
  onSearch?: (query: string) => void;
  /** «Buscar más…» at the end of the list: the tags to add chosen from a table
   *  (the list that chooses, `List onChoose` with `selection`, in a modal). It gets what was typed. */
  onBrowseAll?: (query: string) => void;
  /** Open the record behind a chip — a follower, a product, a category. Pressing the chip (or
   *  Enter on it) opens it in `openTarget`; its × still only removes. Absent, a chip is a value. */
  onOpen?: (id: string, to: OpenTarget) => void;
  /** Where a pressed chip opens. A peek by default: a chip is a glance at one of many — «who is
   *  this follower?» — not a place to go and work. */
  openTarget?: OpenTarget;
  /**
   * The content of an option in the list, for one that does not fit «face + name + meta». The
   * row stays the field's — keys, the search by `label`, Enter that adds — and «Create…» and
   * «Buscar más…» stay the field's too. Mark what was typed with `MatchedText`. The chips are
   * not touched: a chosen tag is read by its name.
   */
  renderOption?: (option: TagOption, state: { query: string }) => ReactNode;
  /** The input's placeholder while no tag is chosen. Defaults to the copy table's «Add…». */
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  /** The name of the control when it is NOT inside a `Field` — a cell of an editable table.
   *  Inside a field, the field's label names it. */
  "aria-label"?: string;
  /** Forces the mode. By default it inherits the form's: in read mode it draws `Tags`. */
  mode?: FormMode;
};

/** What a chip needs to open its record: the press, and the place it opens named as its title. */
function useChipOpening(
  onOpen: TagsFieldProps["onOpen"],
  to: OpenTarget = "peek",
): (id: string) => Pick<TagItem, "onSelect" | "title"> {
  const copy = useUiCopy();
  return (id) =>
    onOpen === undefined
      ? {}
      : { onSelect: () => onOpen(id, to), title: copy.picker.openIn[to] };
}

/** The chosen tags as chips, in the order of `value`. An id missing from `options` is still
 *  drawn (as itself): hiding it would hide data the record has. */
function chosenOptions(options: readonly TagOption[], value: readonly string[]): TagOption[] {
  const byId = new Map(options.map((option) => [option.value, option]));
  return value.map((id) => byId.get(id) ?? { value: id, label: id });
}

/**
 * A many2many as removable chips plus an inline combobox that adds one more.
 *
 * Works inside `<Field label=…>`: the field's label names both the input and the strip of
 * chips, and its hint and error describe the input. In read mode it is `Tags`.
 */
export function TagsField({ mode, ...props }: TagsFieldProps) {
  const opening = useChipOpening(props.onOpen, props.openTarget);
  if (useFormMode(mode) === "read") {
    const chosen = chosenOptions(props.options, props.value);
    if (chosen.length === 0) return <ReadValue value={null} />;
    return (
      <span className="flex min-h-(--size-control-md) items-center">
        <Tags
          items={chosen.map((option) => ({
            id: option.value,
            label: option.label,
            ...(option.tone === undefined ? {} : { tone: option.tone }),
            ...(option.avatar === undefined ? {} : { avatar: option.avatar }),
            ...opening(option.value),
          }))}
        />
      </span>
    );
  }
  /* The filter reads the locale from React Aria's context, so the box that provides it has
     to be ABOVE the component that asks for it. */
  return (
    <AriaLocale>
      <EditableTagsField {...props} />
    </AriaLocale>
  );
}

function EditableTagsField({
  value,
  onChange,
  options,
  onCreate,
  onSearch,
  onBrowseAll,
  onOpen,
  openTarget,
  renderOption,
  placeholder,
  disabled = false,
  id: ownId,
  describedBy: ownDescribedBy,
  invalid: ownInvalid,
  "aria-label": ariaLabel,
}: Omit<TagsFieldProps, "mode">) {
  const { id, labelledBy, describedBy, invalid } = useFieldIds({
    id: ownId,
    describedBy: ownDescribedBy,
    invalid: ownInvalid,
  });
  const copy = useUiCopy();
  const opening = useChipOpening(onOpen, openTarget);
  const { contains } = useFilter({ sensitivity: "base" });
  const { locale } = useLocale();
  const collator = useMemo(
    () => new Intl.Collator(locale, { sensitivity: "base", usage: "search" }),
    [locale],
  );
  const [text, setTextOnly] = useState("");
  /* What the consumer last heard: an add or a reopen starts the search over, and telling it
     `""` twice would ask the server twice for the same page. */
  const heard = useRef("");
  const setText = (next: string) => {
    setTextOnly(next);
    if (onSearch !== undefined && next !== heard.current) {
      heard.current = next;
      onSearch(next);
    }
  };
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const arrival = useOpensOnArrival();
  /* The value after an `await` is the one of THEN, not the one of the render that started
     creating: a tag removed meanwhile must not come back. */
  const latest = useLatest(value);

  const { available, create } = tagChoices(
    options,
    value,
    text,
    { contains, same: (one, other) => collator.compare(one.trim(), other) === 0 },
    onCreate !== undefined && !disabled,
    onSearch !== undefined,
  );
  const listed: TagOption[] = [
    ...available,
    ...(create === null
      ? []
      : [{ value: CREATE, label: fillCopy(copy.inlineEdit.createTag, { name: create }) }]),
    ...(onBrowseAll === undefined || disabled
      ? []
      : [{ value: BROWSE, label: copy.picker.browseAll }]),
  ];

  const commit = (key: Key | null) => {
    if (key === null) return;
    const chosen = String(key);
    const typed = text;
    setText("");
    if (chosen === BROWSE) {
      arrival.left();
      onBrowseAll?.(typed);
      return;
    }
    if (chosen !== CREATE) {
      onChange?.(withTag(latest.current, chosen));
      return;
    }
    if (create === null || onCreate === undefined) return;
    void Promise.resolve(onCreate(create)).then((created) =>
      onChange?.(withTag(latest.current, created)),
    );
  };

  const remove = (tagId: string) => {
    const next = withoutTag(value, tagId);
    onChange?.(next);
    /* The last chip leaves and takes its strip with it: the focus goes to the input instead
       of falling to the page. */
    if (next.length === 0) inputRef.current?.focus();
  };

  const chips: TagItem[] = chosenOptions(options, value).map((option) => ({
    id: option.value,
    label: option.label,
    ...(option.tone === undefined ? {} : { tone: option.tone }),
    ...(option.avatar === undefined ? {} : { avatar: option.avatar }),
    ...opening(option.value),
    ...(disabled ? {} : { onRemove: () => remove(option.value) }),
  }));

  return (
    /* The chips sit beside the combobox, not inside it: React Aria builds the combobox's
       list from what it holds, and a tag group in there is read as part of that list. The
       popover is anchored to the whole box and as wide as it — the list continues the field,
       and the input alone is a sliver after the last chip. */
    <Group
      ref={boxRef}
      data-ui="control"
      isDisabled={disabled}
      isInvalid={invalid}
      className={(state) =>
        fieldGroupStyles({
          ...state,
          /* The box grows with the chips: five categories wrap to a second line instead of
             scrolling out of sight. */
          className: "h-auto min-h-(--size-control-md) flex-wrap gap-1 py-1 pl-1.5",
        })
      }
    >
      {chips.length === 0 ? null : (
        <Tags
          items={chips}
          {...(labelledBy === undefined
            ? ariaLabel === undefined
              ? {}
              : { label: ariaLabel }
            : { labelledBy })}
        />
      )}
      <AriaComboBox
        id={id}
        aria-labelledby={labelledBy}
        aria-label={controlName(labelledBy, ariaLabel)}
        aria-describedby={describedBy}
        items={listed}
        selectedKey={null}
        onSelectionChange={commit}
        inputValue={text}
        onInputChange={setText}
        /* Arriving at the field shows what can still be added, the way a many2one opens its
           list on focus. With every tag chosen and no text there is nothing to show, and the
           list stays closed. */
        menuTrigger={arrival.menuTrigger}
        onOpenChange={(isOpen) => {
          if (isOpen) setWidth(boxRef.current?.getBoundingClientRect().width ?? null);
        }}
        isInvalid={invalid}
        isDisabled={disabled}
        className="flex min-w-24 flex-1"
      >
        <TagInput
          inputRef={inputRef}
          onArrive={arrival.arrived}
          placeholder={
            value.length === 0 ? (placeholder ?? copy.inlineEdit.addTag) : undefined
          }
          firstKey={listed[0]?.value ?? null}
          onTake={commit}
          onBackspace={() => {
            const last = value.at(-1);
            if (last !== undefined) onChange?.(withoutTag(value, last));
          }}
          empty={text === ""}
        />
        <Popover
          triggerRef={boxRef}
          /* React Aria's combobox hands its popover the width of the INPUT — a sliver after
             the last chip. The box's own width, measured when the list opens, replaces it. */
          style={
            width === null
              ? undefined
              : ({ "--trigger-width": `${width}px` } as CSSProperties)
          }
          placement="bottom start"
          className="w-(--trigger-width)"
        >
          <ListBox
            items={listed}
            dependencies={[text, renderOption]}
            className="max-h-[inherit] overflow-auto p-1 outline-0"
          >
            {(item) => (
              <ListBoxItem
                id={item.value}
                textValue={item.label}
                className={(state) =>
                  mergeClasses(
                    listOptionStyles(state),
                    item.value === CREATE || item.value === BROWSE ? "text-primary" : "",
                  )
                }
              >
                {item.value === CREATE ? (
                  <>
                    <Plus
                      aria-hidden
                      className="size-(--size-icon-sm) shrink-0"
                      strokeWidth={2}
                    />
                    <span className="truncate font-medium">{item.label}</span>
                  </>
                ) : item.value === BROWSE ? (
                  <>
                    <Search
                      aria-hidden
                      className="size-(--size-icon-sm) shrink-0"
                      strokeWidth={2}
                    />
                    <span className="truncate font-medium">{item.label}</span>
                  </>
                ) : renderOption !== undefined ? (
                  <span className="min-w-0 flex-1">
                    {renderOption(item, { query: text })}
                  </span>
                ) : (
                  <>
                    {item.avatar === undefined ? null : (
                      <Avatar
                        name={item.label}
                        size="sm"
                        src={typeof item.avatar === "string" ? item.avatar : undefined}
                      />
                    )}
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate">
                        <MatchedText text={item.label} query={text} locale={copy.locale} />
                      </span>
                      {item.meta === undefined ? null : (
                        <span className="truncate text-micro tabular-nums text-muted">
                          <MatchedText text={item.meta} query={text} locale={copy.locale} />
                        </span>
                      )}
                    </span>
                  </>
                )}
              </ListBoxItem>
            )}
          </ListBox>
        </Popover>
      </AriaComboBox>
    </Group>
  );
}

/** The input after the chips. It reads the combobox's state to know whether the keyboard
 *  marked an option — Enter with nothing marked takes the first match. */
function TagInput({
  inputRef,
  onArrive,
  placeholder,
  firstKey,
  onTake,
  onBackspace,
  empty,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onArrive: () => void;
  placeholder: string | undefined;
  firstKey: string | null;
  onTake: (key: Key) => void;
  onBackspace: () => void;
  empty: boolean;
}) {
  const state = useContext(ComboBoxStateContext);
  /* While typing, the first match is MARKED — so the row Enter is going to take is the row
     the eye sees tinted, not a guess. Only when the keyboard has not marked another one. */
  const open = state?.isOpen === true;
  useEffect(() => {
    if (state === null || !open || empty || firstKey === null) return;
    const focused = state.selectionManager.focusedKey;
    if (focused === null || state.collection.getItem(focused) === null) {
      state.selectionManager.setFocusedKey(firstKey);
    }
  }, [state, open, empty, firstKey]);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && empty) {
      onBackspace();
      return;
    }
    if (event.key !== "Enter" || empty || firstKey === null) return;
    if (state?.selectionManager.focusedKey != null) return;
    /* Stopped in the capture phase, so React Aria's own Enter — «commit nothing, reset the
       text» — does not run after ours. */
    event.preventDefault();
    event.stopPropagation();
    state?.close();
    onTake(firstKey);
  };
  return (
    <Input
      ref={inputRef}
      placeholder={placeholder}
      onFocus={onArrive}
      onKeyDownCapture={onKeyDown}
      className="h-(--size-control-sm) min-w-0 flex-1 bg-transparent px-1 text-meta text-ink outline-0 placeholder:text-muted disabled:cursor-not-allowed"
    />
  );
}
