# AGENTS.md — working on @sincpro/web-ui

Rules for any agent (or person) changing this design system. Read the README first for the
idea; this file is how to keep it.

## Before you change anything

- Read [`docs/PRINCIPLES.md`](./docs/PRINCIPLES.md): the design principles (hierarchy, one primary
  action, color that means something, progressive disclosure, undo over confirm…) and, for each,
  the component that applies it and the check that enforces it. A screen that breaks one of
  them is a bug, not a matter of taste.

- Read [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md): where each piece goes and what it may
  depend on — the four levels, the three tiers inside the primitives, and the plan of the
  refactor in progress.

- Read [`docs/API.md`](./docs/API.md) before adding or changing a prop: what it is called, what it
  hands back, when a published one may break. `tests/apiStandards.test.ts` holds it.

- Read `stories/Estilo.mdx` («Nuestro estilo»): how things OPEN — a row goes to the page, 👁 to
  the peek, a many2one to a modal by default with «Abrir en…» for the rest, never a modal over a
  modal, choosers are `List onChoose`. Inside the composer workspace every modal is a composer
  view, never a web-ui `Dialog`; templates follow it.

- Run `make dev` and read the existing stories (Storybook serves an MCP endpoint at `/mcp`).
  The piece you are about to write probably exists, or its sibling does.
- Find the level first. Every file belongs to exactly one, and that decides where it goes and
  what it may import.

## The four levels (and the templates)

| Level       | Folder                                          | Story folder           |
| ----------- | ----------------------------------------------- | ---------------------- |
| Foundations | `src/tokens.css`, `src/foundations/`            | `stories/foundations/` |
| Primitives  | `src/primitives/<family>/`                      | `stories/primitives/`  |
| Components  | `src/components/<family>/`                      | `stories/components/`  |
| Views       | `src/views/list/` (N) · `src/views/record/` (1) | `stories/views/`       |
| Templates   | — (not in the package)                          | `stories/templates/`   |

- A level imports only from the levels below it. A primitive never imports a component.
- A primitive does not know the screen it is on: a `TextInput` does not know a form exists.
- There are two views — one record, N records. Do not add a third; find which one it is.
- No domain. If it needs to know what an invoice or a dataset is, it belongs to the app.
- What two views need goes DOWN into `components/` — `Listing`, `Pagination`, `Breadcrumb`
  live there so the activity panel or a frame can reuse them without importing a view.
- Templates are whole pages (`5 · Plantillas`) built ONLY from the public API, with example
  domain data from `stories/support/`. If a template needs something the package does not
  export, the package is missing it — add it there, not in the template.

## Hard rules (the build enforces them)

- **Tokens only.** No arbitrary Tailwind values (`h-[26px]`), no hex, no raw `px`, no raw
  palette (`text-red-500`). Missing a value? Add a token to `src/tokens.css`. A real
  exception goes into `PERMITIDO` in `tests/tokenLint.test.ts`, with its reason.
- **Contrast next to every color token**, on the same line (`/* 7.48:1 … */`).
  `tests/tokens.test.ts` recomputes it.
- **Self-imports, no extensions.** Inside `src/`, import `@sincpro/web-ui/<path>` — never a
  relative path, never `.ts`/`.tsx` (`make doctor`).
- **No copy in components.** User-facing text comes from the copy table (`useUiCopy`); a new
  string is added to `ENGLISH_COPY` and `SPANISH_COPY` together.
- **Levels do not climb.** Foundations import nothing above them; a primitive never imports a
  component or a view; a component never imports a view (`make doctor`).
- **Tiers do not climb either.** Inside the primitives, `display` (what shows) never imports
  `input` (what asks), and `input` never imports `collection` (what shows many). A new family
  is placed in `TIER_OF` on purpose (`tests/architecture.test.ts`).
- **No cycles, not even of types.** The shared shape goes down to the lower module — the model,
  not the interface (`tests/architecture.test.ts`).
- **A control speaks the contract in `foundations/form`** (`ControlProps`, `useControl`), not
  `Field`'s family: a value that reads differently in read mode, and an application's own
  control, connect the same way.
- **A phone is asked about in one place.** Another piece on a phone → a condition in sight, with
  `useScreen()`; on a page a server may write, `ByScreen`. The same piece with less room → CSS
  (`max-sm:`, or a container query), never a hook. No prop takes a value per width (`{ base, lg }`),
  no context changes a child's drawing from above, and no piece hides itself by the window: who
  writes the screen sees which piece is drawn where. `make doctor` refuses a second `matchMedia`
  of the width. A piece that changes by itself is in the README's table, with the way to say
  otherwise.
- **Client boundary.** A module with hooks, context, event handlers or `document`/`window`
  starts with `"use client";` (`tests/clientBoundary.test.ts`). Pure logic stays without it —
  and a public helper that draws nothing (a class builder, a formatter, a constant) never lives
  in a client module beside its component: a Server Component would get a client reference,
  not the value. It goes in a module of its own without the directive (`button/classes.ts`,
  `value/format.ts`), the family barrel exports it from there, and nothing without the
  directive calls into a client module (`tests/serverBoundary.test.ts`).
- **An application ships what it uses.** A heavy library is reached with
  `lazyComponent(() => import(…), Meanwhile)` (`foundations/lazyComponent`,
  `tests/heavyChunks.test.ts`) — never `lazy` by hand: that one erases a component's generic, is
  held by React for 300 ms after what was drawn meanwhile, and stays broken once a download fails.
  Always say what is drawn meanwhile when the piece takes room; without it nothing is. Its
  stylesheet is imported by the component that draws it, never by `tokens.css`; and a `Button`, a
  form, a `Record`, a `List` and a `Chart` keep a first-load budget (`tests/bundle.test.ts`). What only a browser can draw (a canvas) renders after
  hydration — `useSyncExternalStore`, as `RecordGantt` does — so server rendering matches.
- **Public means exported from its family `index.ts`.** The level barrel re-exports the
  families, and `src/index.ts` re-exports the levels. Not in a family barrel = internal. No other
  module re-exports (`make verify-format`): a name is imported from the module that declares it.

## Conventions

- Code and comments in English. Comments explain _why_ — a comment that repeats the code is
  noise. The `Context:` blocks at the top of files are the design record; keep them true.
- One runner, vitest (`vitest.config.ts`), as in web-composer and web-framework. Logic and
  static markup go in `tests/` (`model` project, `node:assert/strict`, `renderToStaticMarkup`).
  Behaviour that needs a browser — a click, a key, a drag — is the story's `play`: the story IS
  the test (`storybook` and `storybook-dark` projects). A change ships with a test that fails
  without it.
- Every new piece gets a story in the folder of its level, and `make smoke` must stay green.
  Views and templates are tagged `screen`: one primary action, and a second pass in dark.
- Form controls take their wiring from `Field`: write `<Field label="…"><TextInput … /></Field>`.
  A new control takes `ControlProps` and reads `useControl(control)` so it works the same way.
- Compound pieces are written as a tree with `slot()` (`foundations/slots.ts`), the way
  `Record.*` and `List.*` are: if it is not written, it is not there. A part keeps its generic:
  `slot` answers the very component it is given, so no assertion puts it back.
- **The compiler is never turned off.** `value as unknown as X` does not pass lint in `src/`: annotate,
  or assert once. A type is re-exported as one (`export type { … } from`), or its module loads for
  nothing.
- **No value goes untyped, no promise is forgotten.** An `any` — what `JSON.parse`, `Array.isArray` or
  a library answers — is given its type where it comes in: read further on, everything compiles. A
  promise nobody waits for says so (`void`), or its failure is lost. Lint reads the types for it.
- **A big piece is a frame.** `ListView`, `SearchBar`, `RecordHeader` and `EditableTable` decide once
  what every part needs — a hook with a name (`useListDock`, `useSearchOffer`, `useRowEditing`) or a
  plain function (`readRecord`, `readList`, `lineCells`) — and each part draws in a component of its
  own, internal. A new face of a list is a component `ListBody` chooses; a new
  key of the bar, a step of `searchKeys`. None goes back into the frame.
- **What is not on screen is not worked out.** A face of a list computes in its own component, so at
  rest it costs nothing (`tests/listFacesAtRest.test.tsx`): rows used to fold the pivot too.
- **A formatter is made once.** `new Intl.…` and `toLocaleString` make one on every draw, and it costs
  thirty times what using it does: a number, a date or an order of texts goes through
  `foundations/formatters` (`numberFormat(locale, options).format(value)`). Lint keeps it.
- **What is drawn is compared, what is run is read when it runs** — the row of a table, the line of a
  document: `docs/ARCHITECTURE.md` («Where does what I am about to write go?») says how and why.
- A component an application may want to look different reads its look from `--ui-*` tokens
  (`tokens.css`, `@theme inline`, each falling back to the system's token) and names its root
  and parts with `data-ui` (plus its variant: `data-emphasis`, `data-size`, `data-tone`). A new
  token or part goes in the README («Customizing a component»);
  `tests/componentTokens.test.tsx` fails on a token nobody reads or one left undocumented.
- **An `undefined` prop is an absent prop.** Write `detail={item.detail}`, never
  `{...(item.detail === undefined ? {} : { detail: item.detail })}`: no repository here turns
  on `exactOptionalPropertyTypes`, destructuring defaults apply on `undefined`, and React Aria's
  `mergeProps` keeps the other value when one is `undefined`. A spread also hides a prop the
  component does not take — two were found that way (a `title` on React Aria's `Tag`, and a
  `loadModel` the criteria builder dropped). A conditional spread is right only after a
  `{...rest}` that can carry the same key, and in a DATA object read by its keys. Lint keeps it
  (`sincpro/undefined-is-absent`, in `eslint.config.js`) and `--fix` writes it.

## Known traps

- **What points at a piece of a list is kept by its id, never by its place.** A place stops being true
  when something before it goes: the search bar's open group did, and the next question landed outside
  it or was lost. Where it is now comes from the list, on each render (`joinWithId`).
- **`overflow-hidden` around a `List` inside `AppFrame`** makes the card a scroll container,
  and the sticky list bar sticks inside it — pushed down by the application bar, covering the
  metrics. Use `overflow-clip`: it rounds the corners the same and does not break `sticky`.
- **Never decide "is it focusable" by `aria-hidden` / `inert`.** While a list is open (a
  `Picker`, a `TagsField`) React Aria's `ariaHideOutside` marks everything outside it that
  way — the rest of the row included. React Aria's hidden form mirrors carry `[hidden]` or
  `[data-react-aria-prevent-focus]`; filter by those (see `stopsIn` in `EditRow`).

## Templates are composition only

`stories/templates/` are whole screens built with the public API and nothing else:
`tests/templates.test.ts` fails on any `className`/`style` there and on any deep import. When a
template needs styling, the package is missing a component — add it to the right level and family.

## Before you hand it back

Run the checklist at the end of `docs/PRINCIPLES.md` on every screen you touched, then:

```bash
make verify-format   # eslint --fix + prettier + typecheck + doctor
make test
make build
make smoke           # with Chrome installed: every story renders clean
```

Never bump `version` in `package.json` — the release pipeline does. Never commit; a person
does.
