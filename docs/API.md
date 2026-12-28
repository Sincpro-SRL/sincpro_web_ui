# The public API — @sincpro/web-ui

What a prop is called, what it hands back and when it may change. Read it before adding a prop, and
before «cleaning up» one: the point is not that everything looks the same, it is that **nobody has to
guess**. `tests/apiStandards.test.ts` holds the public API to what is written here.

## Rich, not uniform

A component earns its API by what the person does with it. `LineItems` has a handler for a line
changed, one for a line added, one for a line removed, one for undoing that, one for a new order and
one for a range pasted, and it is right: each says **what happened**, and **giving it is what offers
it** — without `onRemove` there is no bin on the row. Folded into a single `onChange(lines)` it would
be shorter to read and worse to use: a line removed and a line emptied would arrive the same, and an
application could not allow one without the other.

So richness stays, and three things are held steady under it:

1. **The same thing has the same shape** everywhere it appears.
2. **The same gesture has the same name.**
3. **What is common has a short way**, that does not take away the long one: `lineEdits` writes those
   handlers for whoever keeps only a list, and the one after the spread wins.

## When a break is worth it

An API that is published is somebody's screen. A name that could be nicer is not a reason. It is
broken when the shape it has does one of these:

- **It lets a mistake pass in silence.** The × of a picker emptied the box and the record kept the
  customer, because «emptied» arrived by another door.
- **It makes everybody translate** between two pieces that are used together: `v === "" ? 0 : v` was
  written wherever a number box met a number.

And when it is broken:

- **A name never changes meaning.** The old one goes and another one comes, so the compiler points at
  every place. A prop that keeps its name and means something else is found by a customer.
- **It goes in one major, with its line in «From one major to the next» below**: what to write now,
  and what the compiler will _not_ say.
- Everything else is **added**: a new optional prop, a helper, a value the type did not take.

## The standards

### A value and «nothing»

| What                            | How                                                                                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A control edits                 | `value` + `onChange(value)`; a yes/no, `checked` + `onChange(checked)`                                                                                                                                  |
| Nothing chosen, no number       | `null`, in and out                                                                                                                                                                                      |
| `""`                            | an empty **text**, and only that                                                                                                                                                                        |
| An `undefined` prop             | the prop was not given; it is never a value                                                                                                                                                             |
| Whether it may be left empty    | `clearable`. Then `onChange` takes `null`; without it, `null` cannot arrive and the type says so (`Clearable`, one object: an application wraps a control with `Omit`, and a union does not survive it) |
| A piece that edits a collection | the collection keeps its name (`items`, `lines`, `rows`, `levels`) and `onChange` is about it                                                                                                           |

There is **one door** for a value: whatever empties a control is an `onChange`. A form that stores
what `onChange` hands it is right without knowing which control it was.

### What a component remembers

`x` with `onXChange` is controlled; `defaultX`, or nothing, and it remembers by itself. An
`onXChange` with **no** `x` is a report of something only the component knows — the dates on screen
(`onRangeChange`), the second that is playing (`onTimeChange`) — and nothing can be handed back.

### A gesture has one name

| Name        | What the person did                                           |
| ----------- | ------------------------------------------------------------- |
| `onOpen`    | asked to see it: a row, a file, a card                        |
| `onChoose`  | took it as the answer to a question                           |
| `onAdd`     | put one more in this list                                     |
| `onCreate`  | made a record that did not exist                              |
| `onRemove`  | took it out of this list. It comes back: `onRestore`          |
| `onDelete`  | ended the thing itself, wherever it was                       |
| `onReorder` | moved it: `(id, before)`, where `before` is `null` at the end |
| `onRetry`   | **the same**, again, after it failed                          |
| `onCancel`  | left something under way without doing it                     |
| `onClose`   | put away something that was open                              |
| `onDismiss` | put away a notice                                             |
| `onDiscard` | gave up what was typed                                        |

A gesture that is none of these gets its own name and says what it is: `onPeek`, `onChooseAnother`.

### Amounts of a scale

A share that is **read** — a progress, a load — is a percentage, **0 to 100**, and its comment says
so. 0 to 1 is only for what the platform counts that way: `Intl`'s `style: "percent"` and the bytes
of a transfer before anybody draws them.

### What a person arranged

It is handed over as **what they changed**, never as how everything ended up: `ColumnLayout` says
which columns they moved, widened, pinned, hid and brought. A list saved whole goes stale the day the
code adds a column, and the person is the last to know there is one. A prop that does say everything
(`visibleColumnIds`) is the **screen** deciding, for whoever looks.

### One thing, one shape

A file is an `AttachmentFile` in a list, in a field and in a message, and a `PreviewFile` picks its
fields from it and adds what a preview needs. A piece that needs more **extends** the shape; it does
not describe the thing again in its own words. What comes from outside keeps its own words until the
border: `attachmentOf` turns a browser's `File` into ours, once.

### What a generic component takes has a name

`Picker` exports `PickerProps` beside it, and a part of a tree its own (`List.Table`, `ListTable`).
An application that wraps one writes what it takes; `ComponentProps<typeof Picker>` would answer for
a component with no type parameter, and of a generic one it loses the record's type.

### Rules answer what is wrong

A rule that can fail returns **what** is wrong, by which one and by how much — `allocationProblems`,
the problems of a form — never a `false` somebody has to explain on screen. An empty list is «go».

## What stays as it is

Names that read otherwise than the table and are not worth anybody's afternoon. They are written here
so nobody fixes them by accident, nor copies them:

| Where                                  | Would be today                                                                |
| -------------------------------------- | ----------------------------------------------------------------------------- |
| `DropZone onSendAgain`                 | `onRetry`                                                                     |
| `Record.Pages onChange` with `current` | `onCurrentChange`                                                             |
| `Wizard` / `Guide onStepChange`        | `onCurrentChange`, `onIndexChange`                                            |
| `StoryViewer onPersonChange`           | `onPersonIndexChange`                                                         |
| `Th onSort`                            | `onSortChange`                                                                |
| `parseDuration` answers `""`           | it reads a text: an empty one is `""`, and `null` is «this is not a duration» |
| `THead`, `Tr`, `Th`, `Td`; `ops`       | they are HTML's words and the model contract's, and stand for those           |

## Waiting for the next major

Published, and better said another way. None of them lets a mistake pass or makes anybody
translate, so none is a reason for a major: they go with the first one that has a reason of its
own, each with its line in the table below. Until then nothing new is written with them.

| Today                                                                         | Then                                            |
| ----------------------------------------------------------------------------- | ----------------------------------------------- |
| `ICONO_ROTO`                                                                  | `BrokenIcon`, which is there already            |
| `PortalNav`, `PortalNavItem`, `PortalNavLink`, `PortalNavSection`             | `PortalNavigation…`                             |
| `BoardStat`, `BoardStats`                                                     | `BoardStatistic`, `BoardStatistics`             |
| `onPrev`; `"prev"` in `tabTarget`; `prev` in the copy                         | `onPrevious`, `"previous"`, `previous`          |
| `onlyDiff`, `defaultOnlyDiff`, `onOnlyDiffChange`                             | `onlyDifferences`, …                            |
| `desc` in the copy; `org` of a `Sidebar`'s user; `w` and `h` of a plan        | `descending`; `organization`; `width`, `height` |
| Copy nobody reads: `dates.last`, `dates.prior`, `unsaved`, the units' plurals | nothing                                         |

## From one major to the next

### 2 → 3

| Before                                                                                                       | Now                                                                  | Why                                                                       |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `<Picker onChange={set} onClear={() => set(null)} />` — also `TreePicker`, `MonthPicker`, `MonthRangePicker` | `<Picker onChange={set} clearable />`                                | a form that listened to `onChange` never heard that the field was emptied |
| `<NumberInput value={""} onChange={(v: number \| "") => …} />` — also `DurationInput`                        | `value={null}`, `onChange={(v: number \| null) => …}`                | an empty text travelled inside the amounts of the application             |
| `<DropZone onRetry={openDialog} />`                                                                          | `<DropZone onChooseAnother={openDialog} />`                          | everywhere else `onRetry` sends the same thing again                      |
| `PreviewFile` with `poster`; `OpenedFile`                                                                    | `PreviewFile` with `thumbnail`, as `AttachmentFile`; no `OpenedFile` | the file of the list is the one the preview takes, with no translation    |

What the compiler does not say:

- **`String(value)` of an emptied number is now `"null"`**, where `String("")` was `""`. Look for
  `String(` and `${…}` beside a `NumberInput`.
- `value !== ""` still compiles when the value also goes through `any`: it is always true now.
- A `Picker` with `value={undefined}` still means «nothing chosen». Only what it hands back changed.

New, and nothing to change: `ColumnLayout` also keeps `hidden` and `shown`, so an application that
saved `visibleColumnIds` beside the layout may keep only the layout; `lineEdits`;
`allocationProblems`.

With `visibleColumnIds` **and no** `onVisibleColumnIdsChange`, `List.Table` now draws exactly those
columns, as `LineItems` did. Before it ignored them.
