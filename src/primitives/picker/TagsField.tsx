"use client";

import { AriaLocale } from "@sincpro/web-ui/foundations/aria";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { type ControlProps, useControl, useFormMode } from "@sincpro/web-ui/foundations/form";
import { collator } from "@sincpro/web-ui/foundations/formatters";
import { useLatest } from "@sincpro/web-ui/foundations/latest";
import type { OpenTarget } from "@sincpro/web-ui/foundations/types";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import {
  fieldGroupStyles,
  listHeaderClasses,
  listOptionStyles,
} from "@sincpro/web-ui/primitives/field/aria";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { ArrivalInput } from "@sincpro/web-ui/primitives/picker/ArrivalInput";
import { MatchedText } from "@sincpro/web-ui/primitives/picker/MatchedText";
import {
  tagChoices,
  type TagOption,
  withoutTag,
  withTag,
} from "@sincpro/web-ui/primitives/picker/tagChoices";
import { useFirstMarked } from "@sincpro/web-ui/primitives/picker/useFirstMarked";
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
  useRef,
  useState,
} from "react";
import {
  Collection,
  ComboBox as AriaComboBox,
  ComboBoxStateContext,
  Group,
  Header,
  type Key,
  ListBox,
  ListBoxItem,
  ListBoxSection,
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

export type TagsFieldProps = ControlProps & {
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
};

/** The chosen tags as chips, in the order of `value`: a press opens its record, and the place
 *  it opens is the chip's title. An id missing from `options` is still drawn (as itself):
 *  hiding it would hide data the record has. */
function useChips({
  options,
  value,
  onOpen,
  openTarget = "peek",
}: Pick<TagsFieldProps, "options" | "value" | "onOpen" | "openTarget">): TagItem[] {
  const copy = useUiCopy();
  const byId = new Map(options.map((option) => [option.value, option]));
  return value.map((id) => {
    const option = byId.get(id);
    return {
      id,
      label: option?.label ?? id,
      tone: option?.tone,
      avatar: option?.avatar,
      onSelect: onOpen === undefined ? undefined : () => onOpen(id, openTarget),
      title: onOpen === undefined ? undefined : copy.picker.openIn[openTarget],
    };
  });
}

/**
 * A many2many as removable chips plus an inline combobox that adds one more.
 *
 * Works inside `<Field label=…>`: the field's label names both the input and the strip of
 * chips, and its hint and error describe the input. In read mode it is `Tags`.
 */
export function TagsField({ mode, ...props }: TagsFieldProps) {
  const chips = useChips(props);
  if (useFormMode(mode) === "read") {
    if (chips.length === 0) return <ReadValue value={null} />;
    return (
      <span className="flex min-h-(--size-control-md) items-center">
        <Tags items={chips} />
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
  ...control
}: Omit<TagsFieldProps, "mode">) {
  const { controlProps, labelledBy, describedBy, invalid, disabled } = useControl(control);
  const copy = useUiCopy();
  const chosen = useChips({ options, value, onOpen, openTarget });
  const { contains } = useFilter({ sensitivity: "base" });
  const { locale } = useLocale();
  const texts = collator(locale, { sensitivity: "base", usage: "search" });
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

  const { available, first, create } = tagChoices(
    options,
    value,
    text,
    { contains, same: (one, other) => texts.compare(one.trim(), other) === 0 },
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

  const chips = disabled
    ? chosen
    : chosen.map((chip) => ({ ...chip, onRemove: () => remove(chip.id) }));

  const renderItem = (item: TagOption) => (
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
          <Plus aria-hidden className="size-(--size-icon-sm) shrink-0" strokeWidth={2} />
          <span className="truncate font-medium">{item.label}</span>
        </>
      ) : item.value === BROWSE ? (
        <>
          <Search aria-hidden className="size-(--size-icon-sm) shrink-0" strokeWidth={2} />
          <span className="truncate font-medium">{item.label}</span>
        </>
      ) : renderOption !== undefined ? (
        <span className="min-w-0 flex-1">{renderOption(item, { query: text })}</span>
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
  );

  /* Nothing is called what was typed. With nothing typed, an empty list is one with every tag
     chosen: there is nothing to say of it, and it stays closed. */
  const unknown = available.length === 0 && text.trim() !== "";
  const rows = (
    <Collection items={listed} dependencies={[text, renderOption]}>
      {renderItem}
    </Collection>
  );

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
        <Tags items={chips} label={controlProps["aria-label"]} labelledBy={labelledBy} />
      )}
      <AriaComboBox
        {...controlProps}
        aria-describedby={describedBy}
        items={listed}
        value={null}
        onChange={commit}
        inputValue={text}
        onInputChange={setText}
        /* Arriving at the field shows what can still be added, the way a many2one opens its
           list on focus. With every tag chosen and no text there is nothing to show, and the
           list stays closed. */
        menuTrigger={arrival.menuTrigger}
        /* A closed catalog with nobody called so stays open to say it, instead of vanishing. */
        allowsEmptyCollection={unknown}
        /* What was typed and not added goes with Escape — left written, it opened the list again —
           and when the field is left, where it read as one more tag. Never when the list closes
           by itself: it does for a moment after a tag is added, while the next one is typed. */
        onBlur={() => setText("")}
        onOpenChange={(isOpen) => {
          if (isOpen) setWidth(boxRef.current?.getBoundingClientRect().width ?? null);
        }}
        className="flex min-w-24 flex-1"
      >
        <TagInput
          inputRef={inputRef}
          arrival={arrival}
          placeholder={
            value.length === 0 ? (placeholder ?? copy.inlineEdit.addTag) : undefined
          }
          /* With no tag left to add, what can still be done: create it, or search more. */
          firstKey={unknown ? (listed[0]?.value ?? null) : first}
          onTake={commit}
          onEscape={() => setText("")}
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
            renderEmptyState={() => (
              <p className="px-3 py-3 text-center text-meta text-muted">
                {copy.picker.empty}
              </p>
            )}
            className="max-h-[inherit] overflow-auto p-1 outline-0"
          >
            {/* Said above what can still be done, as `Picker` says it. */}
            {unknown && listed.length > 0 ? (
              <ListBoxSection>
                <Header className={listHeaderClasses}>{copy.picker.empty}</Header>
                {rows}
              </ListBoxSection>
            ) : (
              rows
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
  arrival,
  placeholder,
  firstKey,
  onTake,
  onEscape,
  onBackspace,
  empty,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  arrival: ReturnType<typeof useOpensOnArrival>;
  placeholder: string | undefined;
  firstKey: string | null;
  onTake: (key: Key) => void;
  onEscape: () => void;
  onBackspace: () => void;
  empty: boolean;
}) {
  const state = useContext(ComboBoxStateContext);
  useFirstMarked(firstKey);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && empty) {
      onBackspace();
      return;
    }
    /* Tab adds the marked row on its way out. «Buscar más…» is the one marked when nothing
       else is listed, and leaving the field does not ask for a window. */
    if (event.key === "Tab" && state?.selectionManager.focusedKey === BROWSE) {
      state.close();
      return;
    }
    if (event.key !== "Enter" || empty) return;
    if (state?.selectionManager.focusedKey != null) return;
    /* Stopped in the capture phase, so React Aria's own Enter — «commit nothing, reset the
       text» — does not run after ours. With nothing that says what was typed, it stays written:
       a server may not have answered yet. */
    event.preventDefault();
    event.stopPropagation();
    if (firstKey === null) return;
    state?.close();
    onTake(firstKey);
  };
  return (
    <ArrivalInput
      ref={inputRef}
      arrival={arrival}
      placeholder={placeholder}
      onKeyDown={(event) => {
        if (event.key === "Escape") onEscape();
      }}
      onKeyDownCapture={onKeyDown}
      className="h-(--size-control-sm) min-w-0 flex-1 bg-transparent px-1 text-meta text-ink outline-0 placeholder:text-muted disabled:cursor-not-allowed"
    />
  );
}
