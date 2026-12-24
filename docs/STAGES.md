# Work that takes several steps

How to build the screens where a person does not only read or edit ONE record: they push it to its
next stage, approve it, load two hundred of them, or see where it got stuck. For each pattern: the
problem, how it is written, and what NOT to do with it.

The stories are the working version of this page: `5 · Plantillas/Procesos/Aprobaciones`,
`5 · Plantillas/Registros/Pedido guiado` and `3 · Componentes/Datos/Carga masiva`.

## One, many, doing

Every screen is about one of three things, and the words are the same in the whole stack:

| The person came for… | Backend          | web-framework       | Here                                       |
| -------------------- | ---------------- | ------------------- | ------------------------------------------ |
| ONE record           | an entity        | `RecordScreen`      | `Record`, `Requirements`, `DocumentTrail`  |
| MANY records         | a page, a pivot  | `ListScreen`        | `List` and its faces, `Matrix`, `BulkLoad` |
| what is being DONE   | an `Interaction` | `InteractionScreen` | `Signatures`, `StepFlow`, `ChangeReview`   |

A **stage** is where one record stands; a **step** is a page of a form done in one sitting. The
backend's word «process» is the running application, so it names nothing here. The full design:
web-framework's `docs/prd/PRD_06_design.md`.

## Which one do I need?

| The person asks…                             | Piece                                       |
| -------------------------------------------- | ------------------------------------------- |
| «Why is it still here? What is missing?»     | `Requirements`, beside `Record.Status`      |
| «Who am I waiting for?»                      | `Signatures`                                |
| «What needs me now?»                         | `List.Review` over what waits, `Signatures` |
| «What came out of this order?»               | `DocumentTrail`                             |
| «How many invoices?»                         | `Record.Smart` — a count, not a trail       |
| «Load this sheet»                            | `BulkLoad`                                  |
| «What does this row have inside?»            | `List.Table detail`                         |
| «Which risks are up there? Who can do what?» | `Matrix`                                    |
| «How much, by month and by salesperson?»     | `List.Pivot` — figures, not records         |
| «Who is booked twice?»                       | `RecordTimeline clashes`                    |

## The rule they share

**The screen draws the answer; the backend decides it.** Which requirements a stage has, whose turn
it is, whether a row is accepted: none of these pieces computes it. They take data and say it in
order. The day the process changes, it changes in one place, and it is not a component.

So each one splits in two, and that is what keeps it easy to maintain:

| Part        | Where                                 | Tested with                               |
| ----------- | ------------------------------------- | ----------------------------------------- |
| The reading | a plain module (`plan.ts`, `time.ts`) | Node, in milliseconds (`tests/`)          |
| The drawing | the component                         | its story's `play`, in Chrome, two themes |

To change WHAT happens, open the plain module. To change how it LOOKS, the component.

## A record that says what it needs

```tsx
<Record.Status stages={STAGES} current={order.state} />
…
<Requirements
  stage="Cobrado"
  items={[
    { id: "invoice", label: "Factura emitida", done: true, detail: "FAC/2026/0115" },
    { id: "payment", label: "Cobro registrado", done: false,
      action: <Button size="sm" role="secondary" onClick={pay}>Registrar pago</Button> },
  ]}
/>
```

- `action` is drawn only while the thing is pending. Its role is `secondary`: the screen's one
  primary stays in the rail.
- `optional` is shown and does not count.
- Do not use it for the errors of a form. Those go on their field (`Field error`).

## Approvals

The queue is `List.Review`: one request at a time, with keys, and what is answered leaves the pile.
`Signatures` goes in its `aside`.

- The reason of a refusal is on screen BEFORE refusing, and «Rechazar» waits for it.
- No «are you sure?»: the notice undoes it. If the server cannot undo, say so and rehearse first.
- Clear the reason when the record changes (`onIndexChange`), or it is sent with the next one.

## Loading many records

```tsx
<BulkLoad
  fields={[
    { id: "code", label: "Código", required: true, valueOf: (p) => p.code },
    {
      id: "price",
      label: "Precio",
      aliases: ["PVP"],
      valueOf: (p) => p.price,
      parse: (text) => {
        const value = parseAmount(text);
        return value === null ? { error: "No es un número" } : { value };
      },
    },
  ]}
  keyField="code"
  records={products}
  onApply={async (rows) => {
    const answer = await save(rows);
    return { refused: answer.refused, undo: () => restore(answer) };
  }}
/>
```

What each row becomes (`planOf`):

| The row                                            | `kind`    | In the review  |
| -------------------------------------------------- | --------- | -------------- |
| its key is no record's                             | `new`     | yes            |
| some field is different                            | `changed` | yes            |
| every field is equal                               | `same`    | no             |
| a cell does not read, is missing, or repeats a key | `wrong`   | when corrected |

Decisions worth knowing before changing them:

- **A wrong row waits, the others go on.** Never all or nothing.
- **A row leaves the sheet when the server took it, not when it was sent.** One in `refused` stays:
  with `field`, that cell is corrected; without it, the row can be sent again as it is. If
  `onApply` rejects, every row stays.
- **A column the sheet does not have is not touched.** Absent is not «empty it»; an empty cell is.
- **`parseAmount` refuses to guess.** `350.5` read with a decimal comma is an error and not 3505.
- **The columns are read by their heading**, accents and case apart; without a heading, by position.
- `records` are the ones the sheet names, not the whole table: ask the server for those keys.
- A few thousand rows is a file for the server's import. This is for what a person reviews.

## A matrix is not a pivot

`Matrix` keeps the RECORDS; `PivotTable` folds them into a figure. The axes are given, because an
empty high-risk cell has to be seen. The tone belongs to the cell and never says it alone: the axes
do. With `render` drawing a control, do not pass `onOpen`: a button inside a button.

## A clash is asked for

Two attendances of one morning overlap and nothing is wrong; two visits of one technician are a
mistake. Only the application knows, so `RecordTimeline` marks them with `clashes`. The bar carries
an icon and the words in its name, not only the red.

## Adding the next pattern

1. Write the question a person asks, and look for it in the table above.
2. Put what decides in a module without React, with its test.
3. Draw it with primitives. If it has to know what an invoice is, it belongs to the application.
4. Its words go in `uiCopy.ts` and `copy.es.ts`; one that tells the person to do something, also in
   the tú table.
5. A story whose `play` walks the whole behaviour, with invented data: this repository is public.
6. A row in [`ROADMAP.md`](./ROADMAP.md).
