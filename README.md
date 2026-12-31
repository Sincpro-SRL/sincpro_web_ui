# @sincpro/web-ui

**A design system for enterprise web software** — ERPs, back offices, management tools: the
screens where people spend eight hours a day reading records, filtering lists and filling
forms. React + Tailwind v4, open source, by [Sincpro](https://github.com/Sincpro-SRL).

Most design systems are built for marketing sites and consumer apps, then stretched over
business software. This one starts from the other end: dense data, long sessions, keyboard
users, numbers that must be legible, and screens that are always about _records_.

## A UI that evolves — a method that holds

`@sincpro/web-ui` **will keep changing.** Its look, the set of components and their props grow
and get corrected as real screens ask for them. Only a major release breaks an API, and each
release says what changed in
[GitHub Releases](https://github.com/Sincpro-SRL/sincpro_web_ui/releases).

What does not change is **how the components are managed** — and that is what this project is
about:

| Stable — the contract                                       | Evolving — the content            |
| ----------------------------------------------------------- | --------------------------------- |
| Every piece belongs to one of four levels, and imports down | Which components exist            |
| Values come from tokens; contrast is measured               | The palette, sizes, density steps |
| Interface copy is data, never written in a component        | The wording                       |
| Every piece ships with a test and a story                   | Props, their names and defaults   |
| Whole pages are built from the public API alone             | Visual details of each piece      |

Each rule on the left is checked by a machine — `make test`, `make doctor`, `make smoke` — not
by anyone's memory, so the catalogue can grow fast without rotting.

## The idea

**Every management screen is one of two things: one record, or N records.** That is the
whole product surface, and the system is organised around it in four levels — each one
defined by what it _knows_, and each one importing only from the levels below:

| Level           | What it knows                           | Examples                                                 |
| --------------- | --------------------------------------- | -------------------------------------------------------- |
| **Foundations** | The decisions. No components.           | color, typography, scales, motion, surfaces              |
| **Primitives**  | Nothing about the screen it is on.      | `Button`, `Field`, `Menu`, `Tag`, `Table`, `Dialog`      |
| **Components**  | One question of the product, by family. | data tables, search and criteria, record parts, activity |
| **Views**       | The two macros, and nothing else.       | `Record` (one) · `List` (N)                              |

If something does not fit one of the two views, it is not a view — it is a component in
disguise. And if something needs to know what an invoice, a dataset or a customer _is_, it
does not belong here: that is domain, and it lives in the application.

### Principles

- **Tokens or nothing.** Every color, size and radius comes from `src/tokens.css`. No
  arbitrary Tailwind values, no hand-written hex, no raw `px`, no raw Tailwind palette — a
  test enforces it, and every exception is written down with its reason.
- **Contrast is measured, not guessed.** Each color token carries its WCAG ratio next to it,
  and a test recomputes it: a number that drifted from its color fails the build.
- **Two surfaces.** The work happens on a warm light _canvas_; navigation lives on a dark
  _chrome_. A piece is judged on the surface it will actually live on.
- **Density is a setting, not a fork.** The same components serve a dense ERP grid and a
  roomy form (`DensityProvider`).
- **Language is data.** Interface copy is English by default and replaced as a whole table
  (`installCopy(SPANISH_COPY)`, `UiCopyProvider`) — never hard-coded in a component.
- **Accessible by default.** Storybook runs the a11y checks as errors, not warnings.

The full set — hierarchy, one primary action, color that means something, progressive
disclosure, undo over confirm… — each with the piece that applies it and the check that
enforces it, is in
[`docs/PRINCIPLES.md`](https://github.com/Sincpro-SRL/sincpro_web_ui/blob/main/docs/PRINCIPLES.md).
What a prop is called and hands back, and what to write now after a major, is in
[`docs/API.md`](https://github.com/Sincpro-SRL/sincpro_web_ui/blob/main/docs/API.md).

## Using it

```bash
yarn add @sincpro/web-ui react react-dom tailwindcss @tanstack/react-virtual
```

A map is optional. Install Leaflet only when the application draws `RecordMap` or writes `List.Map`:

```bash
yarn add leaflet
```

Your bundler must run Tailwind v4 (`@tailwindcss/vite` or `@tailwindcss/postcss`). Then import
the tokens once — fonts, theme and Tailwind come with it:

```css
@import "@sincpro/web-ui/tokens.css";
```

```tsx
import { Field, installCopy, SPANISH_COPY, TextInput } from "@sincpro/web-ui";

installCopy(SPANISH_COPY); // optional: the interface in Spanish — once, where the app starts
// SPANISH_COPY is written in vos («Elegí»); SPANISH_COPY_TU in tú («Elige»). Choose one, the
// same voice as the framework's and the composer's tables.

export function CompanyName({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label="Company name" required>
      <TextInput value={value} onChange={onChange} />
    </Field>
  );
}
```

Each level is also its own entry — `@sincpro/web-ui/foundations`, `/primitives`,
`/components`, `/views` — so what a level offers is one import away.

**What your application ships.** Only what it uses: a `Button` alone is ~2.6 KB gzip, a form
~60, a `Record` ~142, a `List` ~186 — React aside. The heavy pieces (calendar, timeline, Gantt,
pivot, charts, rich-text and JSON editors, PDF) load in their own chunk when they are drawn, and
a library's stylesheet comes with the component that draws it (the Gantt's alone is ~160 KB),
not with `tokens.css`. The map is optional on top of that: Leaflet is an optional peer, `List`
never imports `RecordMap`, and an application that does not install Leaflet never ships it.
`tests/bundle.test.ts` holds those numbers. Your bundler only needs to handle a CSS import from
a dependency — Vite, webpack, Turbopack and Next.js do. Tests that load the
package in Node (Vitest's `node` environment) inline it so those imports go through Vite:
`test: { server: { deps: { inline: [/@sincpro\/web-ui/] } } }`.

### Server rendering (Next.js)

It works as it is with the App Router and the Pages Router, under Turbopack and webpack.
`tokens.css` goes in your global stylesheet, with Tailwind's PostCSS plugin:

```js
// postcss.config.mjs
export default { plugins: { "@tailwindcss/postcss": {} } };
```

- **Server Components** may import from `@sincpro/web-ui`. Every module that needs the browser
  (hooks, context, events) starts with `"use client"`, and a test keeps it that way. What is
  public and draws nothing lives in a module WITHOUT it, so a Server Component calls it and
  gets a value, not a client reference: the looks (`buttonClasses`, `controlClasses`,
  `menuTriggerClasses`, `CELL_TONE`, `byDensity`, `bySurface`), the formatters (`formatCount`,
  `formatNumber`, `formatWith`, `formatDateTime`, `formatRelative`, `countText`), the words
  (`installCopy`, `currentCopy`, `fillCopy`, `ENGLISH_COPY`), the theme's names
  (`THEME_ATTRIBUTE`, `isTheme`), `writeXlsx`, the calendar, the pivot, the criteria and the
  filter's tree (`describeFilter`, `treeFromFilter`), the rich text's policy
  (`sanitizeRichTextWith`, `embedOf`, `isRichTextUri`, `RICH_TEXT_ALLOWED_TAGS`) —
  `tests/serverBoundary.test.ts` holds it. What needs a browser stays client: `downloadFile`,
  `downloadXlsx`, `applyTheme`, `sanitizeRichText`. The views are client components: compose `Record` or `List` inside a
  client component of your own.

  ```tsx
  // app/invoices/page.tsx — a Server Component
  import Link from "next/link";
  import { buttonClasses, formatCount } from "@sincpro/web-ui";

  export default async function Invoices() {
    const pending = await countPending();
    return (
      <header>
        <p>{formatCount(pending)} por cobrar</p>
        <Link href="/invoices/new" className={buttonClasses("primary", "md")}>
          Nueva factura
        </Link>
      </header>
    );
  }
  ```

- **The language.** `installCopy` sets the one global there is — and on a server, one process
  renders every page and every request. Installed in one page, it leaks into the next page the
  server renders, which the browser then draws in English: a hydration error. Install it in a
  module EVERY page loads (your root layout's client providers), or — when the language changes
  per user — give it with `UiCopyProvider`, which never writes the global:

  ```tsx
  // app/providers.tsx — rendered by app/layout.tsx around {children}
  "use client";
  import { SPANISH_COPY, UiCopyProvider } from "@sincpro/web-ui";

  export function Providers({ children }: { children: React.ReactNode }) {
    return <UiCopyProvider copy={SPANISH_COPY}>{children}</UiCopyProvider>;
  }
  ```

  A Server Component that formats (`formatCount`, `formatDateTime`, `describeFilter`) reads
  the words installed in ITS module graph — the server components' copy of the package is not
  the browser's. Install the language there too, at the top of a module your root layout
  imports (the same for every request), or pass the locale: `formatCount(total, "es-BO")`.

- **webpack** (`next build --webpack`): a Server Component that imports from the package root
  makes webpack send the WHOLE library to the browser (~1.2 MB gzip for one `Button`). Let Next
  rewrite those imports — Turbopack, the default, does not need it:

  ```js
  // next.config.mjs
  export default { experimental: { optimizePackageImports: ["@sincpro/web-ui"] } };
  ```

- What only a browser can draw is drawn there: the Gantt (SVAR paints its grid on a canvas)
  renders its skeleton on the server and the chart after hydration.

- **Rich text on the server.** DOMPurify needs a DOM, so on the server `RichTextValue` writes
  a note's plain words and the browser upgrades them to the cleaned HTML. A page that must
  carry its formatting in the server's HTML (an article, read by a search engine or before the
  scripts arrive) cleans the HTML ON THE SERVER and says so with `sanitized`:

  ```tsx
  // app/noticias/[slug]/page.tsx — a Server Component
  import { RichTextValue, sanitizeRichTextWith } from "@sincpro/web-ui";
  import DOMPurify from "dompurify";
  import { JSDOM } from "jsdom";

  const purify = DOMPurify(new JSDOM("").window);

  export default async function Noticia({ params }: { params: Promise<{ slug: string }> }) {
    const { body } = await article((await params).slug);
    const html = sanitizeRichTextWith(purify, body, { embeds: ["youtube", "vimeo"] });
    return <RichTextValue value={html} embeds={["youtube", "vimeo"]} sanitized />;
  }
  ```

  **The contract.** `sanitized` is the application's word, not a check: on the server the
  value is written as it comes. The browser still cleans it again with DOMPurify after
  hydration (and on every client render), so a mistake is caught there — but by then the
  server's HTML has already been parsed. Whatever produces the value — this package's
  `sanitizeRichTextWith`, or a backend's own sanitizer — must keep ONLY:
  - **tags** in `RICH_TEXT_ALLOWED_TAGS`: `p`, `br`, `strong`, `b`, `em`, `i`, `u`, `s`,
    `strike`, `del`, `code`, `pre`, `h1`–`h4`, `ul`, `ol`, `li`, `blockquote`, `hr`, `a`,
    `span`, `table`, `thead`, `tbody`, `tr`, `th`, `td`, `colgroup`, `col`, `img` — plus
    `div` and `iframe` when embeds are allowed;
  - **attributes** in `RICH_TEXT_ALLOWED_ATTR`: `href`, `title`, `colspan`, `rowspan`, `src`,
    `alt`, `data-type`, `data-id`, `data-label` — plus `data-embed` with embeds; no `on*`, no
    `style`, no `srcdoc`;
  - **addresses** (`href`, `src`) matching `RICH_TEXT_URI`: `https:`, `http:`, `mailto:`,
    `tel:`, `data:image/(png|jpeg|gif|webp);`, or relative (`/v1/media/12`, `#a`, `?b`) —
    never `javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml` or any other
    scheme, with whitespace and control characters stripped before testing;
  - **iframes** only with a `src` that is exactly a YouTube player without cookies,
    `https://www.youtube-nocookie.com/embed/<id>` (11 of `[A-Za-z0-9_-]`, optionally
    `?start=<digits>`), or a Vimeo player, `https://player.vimeo.com/video/<digits>`
    (optionally `?h=<hex>`) — `embedProviderOf` — carrying the attributes of
    `EMBED_IFRAME_ATTRIBUTES` (`sandbox`, `allow`, `loading`, `referrerpolicy`) written by
    the sanitizer, never taken from the input. The sandbox allows scripts, same origin,
    presentation and popups, nothing else.

  Cleaned by `sanitizeRichTextWith` with the same options, the browser's cleaning yields the
  same string and nothing moves after hydration; another sanitizer's output may be rewritten
  once (links get `target="_blank" rel="noopener noreferrer"`), which reloads a player.
  `jsdom` is the application's dependency, on the server only — the package does not pull it.

### Theming (light / dark)

The palettes live in `tokens.css`: the same `--color-*` names, redefined for dark. Components
never read the theme — they use `bg-surface` / `text-ink` and the cascade resolves them — so
a screen needs no change to work in both.

- With nothing configured the stylesheet follows `prefers-color-scheme`.
- `data-theme="dark"` / `"light"` on **any** element forces that palette for everything under it
  (a light invoice preview inside a dark app works). Portals live under `<html>`, so an app
  switch writes it there.
- `ThemeProvider` + `useTheme()` do that write (`"system" | "light" | "dark"`; `"system"`
  removes the attribute) and `ThemeSwitcher` is the tiny control. Remembering the choice is
  the app's job (`onChange`).

```tsx
<ThemeProvider
  defaultValue="system"
  onChange={(theme) => localStorage.setItem("theme", theme)}
>
  <App /> {/* somewhere: <ThemeSwitcher /> */}
</ThemeProvider>
```

#### Your brand

The colours a brand owns read a `--brand-*` variable before the system's value. Set them once,
on `:root`, and every palette — light, dark, and a light subtree inside a dark page — follows:

```css
:root {
  --brand-accent: #d4a73a; /* the primary action */
  --brand-accent-hover: #c0942c;
  --brand-primary: #1f3a6e; /* links, the current place */
  --brand-primary-hover: #152a52;
  --brand-chrome: #10203f; /* the application bar */
  --brand-chrome-raised: #1a2c52;
  --brand-chrome-edge: #10203f;
  --brand-ground: #f7f8fa; /* the page's paper */
  --brand-surface: #ffffff; /* raised boxes, menus */

  --brand-dark-accent: #e0b850; /* the same, for the dark palette */
  --brand-dark-chrome: #0a1428;
  --brand-dark-ground: #121417;

  --brand-radius: 0.5; /* the corners: 0 square everywhere · 1 the system's · 1.5 rounder */
}
```

The full list is `ground`, `surface`, `line`, `line-strong`, `ink`, `muted`, `accent`,
`accent-hover`, `on-accent`, `primary`, `primary-hover`, `chrome`, `chrome-raised`, `chrome-edge`,
`chrome-accent` and `chrome-link`; `--brand-<token>` is the light palette's and
`--brand-dark-<token>` the dark's. One left unset keeps the system's value. Do not
override `--color-*` directly: those are redefined per theme, so an override on `:root` loses to
`[data-theme="light"]` and leaks into the dark palette. The system measures its own contrasts;
your brand's are checked by Storybook's a11y pass if you render your stories with it.

The corners are one knob: `--brand-radius` multiplies the whole radius scale (`mark`, `control`,
`box`, `panel`, `pill`), so the steps keep their proportion and a dropdown stays concentric with
its rows. `0` squares everything, the capsules too. A single step can still be set on its own —
`--brand-radius-control: 6px`. Both go on `:root`.

#### Customizing a component

The brand changes the whole product. To change **one component** — square buttons for a
till, a cooler menu, cards without a border — set its `--ui-*` tokens, on `:root` for the
whole application or on any element for a zone. Each one falls back to the system's token, so
setting nothing changes nothing, and each resolves on the element, so the dark theme still
follows:

```css
:root {
  --ui-button-radius: 0;
  --ui-popover-bg: var(--color-ground);
}
.till {
  --ui-control-radius: 0; /* only inside this zone */
}
```

| Component                                                                      | Tokens                                                                                                 |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `Button`, `ButtonLink`                                                         | `--ui-button-radius`                                                                                   |
| `IconButton`, `IconLink`                                                       | `--ui-icon-button-radius`                                                                              |
| Inputs, selects, date and pickers' boxes                                       | `--ui-control-radius`, `--ui-control-bg`, `--ui-control-border`                                        |
| Menus, lists, popovers, the cuts panel                                         | `--ui-popover-radius`, `--ui-popover-bg`, `--ui-popover-border`, `--ui-popover-shadow`                 |
| A row inside them (menu item, option)                                          | `--ui-option-radius`, `--ui-option-active-bg`                                                          |
| `Dialog`                                                                       | `--ui-dialog-radius`, `--ui-dialog-bg`                                                                 |
| `Block`, `RecordCard`, `Metric`                                                | `--ui-card-radius`, `--ui-card-bg`, `--ui-card-border`                                                 |
| A record's card on a board or a grid (`RecordCard`, `RadioGroup look="cards"`) | `--ui-record-card-radius` (falls back to the card's, then to the control's corner)                     |
| A board's `BoardTile` and `BoardStat`                                          | `--ui-tile-radius`, `--ui-tile-bg`, `--ui-tile-border` (fall back to the card's)                       |
| `Tag`, `Tags`, the search bar's chips                                          | `--ui-tag-radius`                                                                                      |
| `SearchBar`'s field                                                            | `--ui-search-radius` (and the control's bg and border)                                                 |
| The sidebar on the canvas                                                      | `--ui-sidebar-bg`, `--ui-sidebar-border`                                                               |
| `NavigationTree`                                                               | `--ui-nav-radius`, `--ui-nav-current-bg`                                                               |
| Table headers (`DataTable`, `EditableTable`, `ReportTable`)                    | `--ui-table-head-bg`                                                                                   |
| The ground of a table's row — what a pinned column covers with                 | `--ui-table-row-bg`                                                                                    |
| `Guide` (a guided tour): its card and its veil                                 | `--ui-guide-radius`, `--ui-guide-bg`, `--ui-guide-scrim`                                               |
| `RecordCompare`                                                                | `--ui-compare-radius`, `--ui-compare-bg`, `--ui-compare-border`, `--ui-compare-diff`                   |
| `RecordReview`                                                                 | `--ui-review-radius`, `--ui-review-bg`, `--ui-review-border`, `--ui-review-aside`                      |
| `FloorPlan`                                                                    | `--ui-plan-radius`, `--ui-plan-bg`, `--ui-plan-border`, `--ui-plan-shape-radius`, `--ui-plan-shape-bg` |
| `NowServing`                                                                   | `--ui-serving-radius`, `--ui-serving-bg`, `--ui-serving-border`                                        |
| `RecordQueue`                                                                  | `--ui-queue-radius`, `--ui-queue-bg`, `--ui-queue-border`                                              |

What a token does not cover, a **part** does. Every customizable piece names its root
`data-ui="<component>"` and its parts `data-ui="<component>.<part>"`, with its variant beside
(`data-emphasis`, `data-size`, `data-surface`, `data-tone`) — stable names for your CSS, instead
of classes that change with the next refactor:

```css
[data-ui="button"][data-emphasis="primary"] {
  letter-spacing: 0.02em;
}
[data-ui="popover"] {
  backdrop-filter: blur(8px);
}
```

The parts: `button`, `icon-button`, `control`, `popover`, `menu`, `menu.trigger`, `context-menu`,
`menu.section`, `menu.item`, `menu.fold`, `dialog`, `block`, `record-card` (with `data-layout`
`card` | `compact` | `tile`), `record-card.title`, `record-card.figure`, `record-card.fields`,
`record-card.media`, `record-card.badge`, `record-card.footer`, `record-card.stripe`,
`board.lane`, `list.tiles`, `elapsed`, `keypad`, `keypad.key`, `keypad.screen`, `stepper`,
`radio-group` (with `data-look` `list` | `cards` | `swatches`), `radio-group.card`,
`radio-group.swatch`, `radio-group.chosen`, `tags.count`, `skeleton` (with `data-shape` `rows` | `table` | `tiles` | `board`), `empty` (with `data-size="page"` when it has a title or a picture), `empty.visual`,
`empty.title`, `outcome`, `outcome.figure`, `receipt`,
`receipt.document`, `receipt.lines`, `receipt.totals`, `kiosk`, `kiosk.attract`,
`kiosk.content`, `kiosk.reach`, `board.tile`,
`board.stat`, `board.stat.value`, `activity.changes`, `activity.composer` (with `data-channel`), `chat.composer` (with `data-channel`), `chat.draft`, `chat.layout` (with `data-showing`), `chat.message` (with `data-side`, `data-message` `mine` | `other` | `note`, `data-status`), `chat.bubble`, `chat.actions`, `chat.thread-summary`, `chat.thread` (with `data-look` `side` | `inline`), `chat.block` (with `data-kind`), `chat.template` (with `data-answered`), `chat.template-form`, `chat.voice`, `chat.video`, `chat.recorder`, `file-list`, `file-list.file`, `file-value`, `metric`, `metric.detail`, `metrics` (with `data-ordered`), `tag`, `tags.item`, `search`, `search.field`, `search.chip`, `search.facet-mark`,
`search.panel`, `search.suggestions`, `search.suggestion`, `search.record`, `search.recent`,
`search.advanced`, `search.keys`, `search.completion`, `search.undo`, `search.slash`, `search.quick`,
`search.rule` (with `data-kind` and `data-depth`), `search.rule.field`, `search.rule.operator`,
`search.rule.value`, `field-path` (with `data-depth`), `field-path.option` (with `data-kind`),
`search-entry`, `search-entry.keys`, `table`, `table.pile`, `list.pile`, `pile.pager`, `reload`, `yes-no`,
`cell-inline`, `cell-inline.after`, `table.head`, `table.grip`, `table.column-edge`, `table.branch`, `columns-panel`, `month-grid`, `tree-picker`, `barcode`, `code-scanner`, `allocation`, `allocation.left`, `allocation.row`, `settlement` (with `data-balance`), `settlement.from`, `settlement.to`, `settlement.document` (with `data-key`), `settlement.sum`, `settlement.more`, `status-card` (with `data-tone`), `status-card.label`, `status-card.figure`, `status-card.detail`, `form-list`, `form-list.item`,
`form-problems`, `copyable.secret`, `row.actions`, `row.ways`, `topbar`, `topbar.brand`, `topbar.menus`, `topbar.actions`, `topbar.user`,
`frame`, `frame.banner`, `frame.bar`, `frame.sidebar`, `frame.main`, `banner`, `banner.action`,
`inbox`, `inbox.item` (with `data-unread`), `kbd`, `plans`, `plan` (with `data-highlight`, `data-current`), `plan.highlight`, `plan.price`,
`plan.features`, `plan.action`, `qr`, `price`, `price.before`, `range-slider`, `rating`, `gallery`,
`gallery.main`, `gallery.strip`, `lightbox`, `carousel`, `carousel.track`, `carousel.slide`,
`carousel.dots`, `rise.line`, `appear`, `draw-on-scroll` (with `data-axis`), `enter-on-scroll`,
`ribbon` (with `data-moving`, `data-paused`, `data-direction`), `ribbon.viewport`, `ribbon.list`,
`ribbon.copy`, `story-ring` (with `data-seen`), `story-bar`, `story-viewer`, `story-viewer.progress`,
`story-viewer.media`, `notification-bell`, `notification-panel`, `notification-panel.group`,
`notification-panel.item` (with `data-unread`), `portal-nav`, `portal-nav.person`, `portal-nav.toggle`,
`portal-nav.sections`, `check-field`, `file-preview.video`, `file-preview.audio`, `file-preview.office` (with `data-kind`), `file-preview.pdf`,
`file-preview.image`, `file-preview.image-room` (with `data-turn`), `media-player` (with `data-kind`), `media-player.moments`,
`media-player.transcript`, `camera` (with `data-state`), `sidebar`, `sidebar.brand`,
`sidebar.user`, `sidebar.me` (the person at the foot, `account="menu"`), `sidebar.search`,
`sidebar.nav`, `sidebar.account`, `navigation`, `navigation.item`, `navigation-tiles`, `navigation-tiles.back`, `bottom-bar`, `back-link`, `menu.header`, `tabs` (with
`data-look`), `tabs.tab`, `dirty.blocked`, `dirty.bar`, `field`, `field.label`, `form.section`,
`form.group`, `form.card`, `form.index`, `dock`, `dock.pill`, `dock.bare`, `dock.message` (with `data-tone`), `dock.sentence` (a button with the whole of it in a tooltip, when cut), `dock.text`, `dock.detail`,
`setup`, `setup.step`, `setup.reason`, `setup.preview`, `page`, `pager`, `pagination`, `smart`, `guide`, `guide.veil`, `guide.spot`, `guide.card`,
`guide.progress`, `guide.title`, `guide.body`, `guide.actions`,
`step-flow`, `step-flow.steps`, `step-flow.step` (with `data-key`, the step's `id`, and `data-state`),
`step-flow.body`, `step-flow.blocked`, `step-flow.actions`,
`period-grid`, `comparison-delta`, `record-compare`, `record-compare.toolbar`, `record-compare.column`, `record-compare.row`, `record-compare.cell`, `record-compare.matrix`,
`record-review`, `record-review.record`, `record-review.progress`, `record-review.actions`, `record-review.aside`,
`floor-plan`, `floor-plan.toolbar`, `floor-plan.stage`, `floor-plan.route`, `floor-plan.shape`, `floor-plan.unplaced`, `floor-plan.unplaced.item`,
`record-map`, `record-map.canvas`, `record-map.pin`, `record-map.route`, `record-map.cluster`, `record-map.unplaced`,
`record-queue`, `record-queue.lane`, `record-queue.item`,
`call-next`, `now-serving` (with `data-look` `card` | `wall`), `now-serving.token`, `now-serving.counter`, `now-serving.recent`, `now-serving.action`. A part that is one of many
carries `data-key` too (`navigation.item`, `step-flow.step`). Put your rules in a cascade layer above web-ui's, or
outside any layer.

#### Touch and the counter: a till, a kitchen, a kiosk, a shop

The same pieces as the ERP, drawn for a finger — no «POS» inside the package. The application
says what the person presses with, on `<html>` or on a zone (a till is a touch monitor with a
mouse plugged in, so the browser alone says «mouse»):

```tsx
<html {...pointerAttributes("touch")}> {/* data-pointer="touch" */}
```

Controls grow to 44 px, what is drawn small answers to `--size-target` (`hit-target`), and what
only shows on hover follows the `touch:` variant. Then: `List.Tiles` (a product grid),
`List.Filters` with `Tags size="md" | "lg"` and `count`, `RadioGroup look="cards"`, `Keypad`
(with `screen`), `Stepper`, `RecordCard elapsed`, `Outcome`, `Receipt`, and `KioskFrame` (an
attract screen, `idleAfter`, a reduced-height mode). The Storybook page «Táctil y mostrador»
orders them by what they solve; `5 · Plantillas/Mostrador` has the till, the express till, the
kitchen, the kiosk and the shop.

For a shop's product page and a customer portal: `Price` (the price before struck, the discount
computed), `Rating` (an average with its figure, or the opinion asked), `Gallery` (with a
full-size `Lightbox`), `Inbox` (the bell in `TopBar systray`, or `InboxList` as a page), and
`Banner` — a notice about the whole application, in `AppFrame banner`.

For a public site and a member portal (server-rendered, as in Next.js): `Carousel` (a hero that
turns, a news strip — scroll-snap, `slidesPerView` by width, autoplay that stops on hover, focus
and «reduce motion»), the stories (`StoryBar` of `StoryRing`s and the full-screen `StoryViewer`),
`NotificationBell` with a `NotificationPanel` in any header, `PortalNav` (a portal's menu with
real links, folded into one button on a phone), `BottomBar` (the same sections as the bar of a
phone's application: four places under the thumb and the rest in squares behind «Menú»), and
`CheckField` — a yes/no row that lines up in `FormSection columns` and is the «settings» row. `FilePreview` plays video and audio with the
browser's own players and shows Word, Excel and PowerPoint as an «abrir o descargar» card.

For the photos, the videos and the recordings of a record:

- **Taken here** — `DropZone camera` (and `Attachments camera`) offers «Tomar foto» beside the file
  dialog: a phone's own camera, or the webcam drawn in the zone (`CameraCapture`), looked at before
  it is used. `camera="video"` records, `"both"` lets the person choose. `microphone` is the same for
  a voice note (`VoiceCapture`): one press records, the bars move with the voice —and it says so when
  it hears nothing—, and it is heard before it is used.
- **Looked at** — `Attachments layout="grid"` draws each file as its picture; a `Gallery` image with
  `video` plays at full size; `FilePreview` turns, enlarges and drags a photo, so the invoice
  photographed on its side is read. **Without leaving the record**: `FilePreviewDialog` opens the
  file over the page, with its download at the foot, and `FileValue onOpen` makes the name of a file
  in a field or a list the button that opens it — in a field the download stays beside it. With
  `files` it goes from one to the next without closing: «3 / 10», the arrows, Alt+P and Alt+N; it
  stops at the last, and passes over the one still being sent. Give each file its `id`: two with one
  address are told apart by it.

  ```tsx
  const [file, setFile] = useState<PreviewFile | null>(null);

  <Attachments files={files} onOpen={setFile} />
  <FilePreviewDialog
    file={file}
    files={files}
    onOpen={setFile}
    onClose={() => setFile(null)}
    pdfWorkerUrl={workerUrl}
  />
  ```

- **Refused** — a failed file offers «Try again» with `onRetry`; one the server will never take (its
  type, its size) says `retryable: false` and offers only to be taken out.
- **Worked on** — `MediaPlayer` puts beside a call or an inspection its moments («Anotar en
  0:42»), the transcript that follows it and the speed. `transcriptOf` reads the `.vtt` or `.srt` a
  transcription service gives. `FilePreview` draws it when the file has any of them.

A site's landing has its own motion — and only a site's page uses it (the register is explained
under «A SITE'S PAGE» in `tokens.css`): `Rise` (a headline that rises line by line, inside the
application's own `<h1>`), `Appear step` (what follows it, on the same clock), `DrawOnScroll`
(a rule or a line drawn by the scroll itself) and `EnterOnScroll` (a section that enters), all
CSS with no JavaScript; and `Ribbon` (items that pass in a loop, as many copies as the width
needs, with a pause button). The same motion is open as utilities for an element of the site's
own — `rise-line`, `appear-in` (with `--motion-step`), `draw-on-scroll-x`, `draw-on-scroll-y`,
`enter-on-scroll`. Every one is the final state in the HTML, moves only under
`prefers-reduced-motion: no-preference`, and the scroll-driven ones are simply drawn where the
browser lacks `animation-timeline`; under reduced motion the ribbon is a row to scroll.

```tsx
<h1 className="font-serif text-6xl">
  <Rise lines={["¿Tu auditor está", "habilitado para ejercer?"]} />
</h1>
<Appear step={2} as="p">Verifica en el registro del colegio…</Appear>
<Ribbon label="Galería del colegio" speed="slow">
  {albums.map((album) => <AlbumCover key={album.id} album={album} />)}
</Ribbon>
```

#### A form that explains itself: the «settings» style

The default form is the dense sheet of an ERP — label | control, two columns, help behind a
`?`. An application whose forms are filled once in a while and read before they are typed into
(a back office's settings, an account) can choose the **settings** style, once, around the app:

```tsx
<FormStyleProvider value="settings">
  <App />
</FormStyleProvider>
```

Then every `Field` is a row — the label with `*` or «(opcional)» (`optional`) and its `hint`
written out under it on the left, the control on the right —, every `FormSection` is a card
(`form.section`) — several under one name with `FormGroup` (`form.group`) —, with an index of the titled ones, two levels deep, at the sheet's left (`form.index`), and a
`Record` with `dirty` floats Discard · Save at the bottom of the screen (`dirty.bar`) instead of
the rail. The layout (`stacked` / `horizontal`) is still the screen's: stacked, the help and the
control go under the label. Without the provider nothing changes.

#### A dense record found by its index: the «sections» style

`FormStyleProvider value="sections"` keeps the ERP's density and takes the settings' shape:
every `SheetGroup` on the paper and every notebook page (`Record.Page`) is a card on the
ground, listed in the index at the left (sticky under the application bar, marking the one
being read), and inside each card the dense grid stays — label | value, two or three columns,
a group inside a card stays a titled group. The notebook's pages are not tabs any more: a long
record is read top to bottom and found by its index, nothing hidden behind a tab. Save and
Discard float as in settings, and the activity stands apart. Pair it with the modern style:
`5 · Plantillas/Registros/Ficha de contacto › En secciones`.

A table's TITLE column (the card's title on a phone: `stack: "title"`, or the first column)
keeps `--size-cell-title` (14 rem): a product name cut with «…» asks for no width of its own,
and beside figures with a width it was squeezed to «Imp…».

#### Searching the records of a relation — and extending the search

Typing «andres» in the bar offers «Cliente con «andres» ▸», and the ▸ (or →) unfolds the
CLIENTS that match — the way Odoo's «Search Contact for: …» does. Choosing one filters by that
record: what travels is its key, what reads is its name («Cliente: Andrés Pérez»), and a second
one lands in the same chip («… o Andrés Gutiérrez», sent as `in`). An enum unfolds into its
words («Pagada», sent as `paid`), and the builder asks the same way: «Cliente es [Andrés Pérez]»
with a picker, «está en» with tags, «está vacío» with nothing.

web-ui does not know where the records live. The application gives **one** search, by prop or
once for the whole app — web-framework wires it to the relation's literal search, the one a
many2one already asks:

```tsx
const searchRecords: SearchRecords = ({ relation, path, text, keys, signal }) =>
  keys !== undefined
    ? api.names(relation, keys, { signal }) // name what a filter read back carries
    : api.literalSearch(relation, text, { limit: 8, signal }); // what was typed

<SearchProvider
  searchRecords={searchRecords}
  browseRecords={(browse) => openChooser(browse)} // your list in choosing mode, its own bar
  valueEditor={myValueEditor}
  loadModel={(path) => api.modelAt(path)} // related model; Promise.resolve if you have it
>
  <App /> {/* every SearchBar, FilterBuilder and CriteriaBuilder inside */}
</SearchProvider>;
```

`RecordOption.id` is what the relation compares: for a many2one, what its identifying column
(`identifiedBy`, its foreign key) holds; for a to-many relation, the key of the record on the
other side (`relationKey`, `id` by default) — the filter crosses it with `through`. An enum's
words come from `translations.choices`.

A path is walked the same way: in «Cliente › País» the first option is «País (el registro)» —
the rule then asks for COUNTRIES, picked by name— above País's own fields, for when the
question is about a field («Código empieza con B»). «Buscar más…» opens your chooser: another
context, the relation's whole list with its own search bar (which unfolds relations too).

Who does what: web-ui draws and notifies; **web-framework** wires `searchRecords` to the
entity's literal search, `browseRecords` to the entity's list in choosing mode and `loadModel`
to the related meta — once, for every entity; composer decides where the chooser opens (a modal
over a page, beside a modal); the application only overrides what it wants.

What can be extended, and how:

| You want                                            | Use                                                                                          |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| The records of a relation, from your server         | `searchRecords` (prop, or `SearchProvider` once)                                             |
| A record drawn your way in the dropdown             | `SearchBar renderRecord`                                                                     |
| «Buscar más…» under the records: your chooser       | `browseRecords` (prop or `SearchProvider`), bar and builder; answer with `choose`            |
| A field's value drawn your way in the builder       | `valueEditor` (prop or `SearchProvider`): answer `undefined` to keep ours                    |
| The model at the end of a relation, lazy or in hand | `loadModel` (prop or `SearchProvider`). In hand: `return Promise.resolve(model)`             |
| A list that opens filtered (defaults, a link)       | `queryField` + `valuesCriteria` / `conditionCriteria` / `toggleNamed`                        |
| One more value into a chip, by code                 | `withValue(criteria, field, record)`                                                         |
| The filter said with names, for your own chip       | `describeFilter(selection, model, modelAt, names)`, `FilterBuilder onApply(selection, said)` |
| Your own builder                                    | `SelectionTree`, `RuleValue`, `liftRecords`, `recordsFilter`, `recordOps`                    |
| The words of an operator («no está establecido»)    | the copy table: `ops`                                                                        |

#### A group says what it adds up to, under each column

A table grouped by a field draws each pile's row like Odoo's grouped list: its name, how many,
and under every column that declared an `aggregate` what the pile adds up to — written like
the footer («185.200,50», «máx 5»). Whoever counts the piles (the server's grouped read) sends
the sums in `Pile.totals`, by column id; without them the table sums the rows when the pile
holds all of them — the sum of one page of a pile of thousands looks like its total and is
not. The sheet's bands and the report built from the piles say the same numbers: in the report
every pile is a group with its amounts, and a «Total» line closes it.

A column's numbers are written ONE way, in its cells, its piles and its footer: its `format`,
else its `decimals` (`DataColumn.decimals`, `SheetColumn.decimals`): `2` writes «6.057,10»
under «8.370,57», not «6.057,1».

#### The direction: the modern style (`ViewStyleProvider`)

**Modern is Sincpro's own style, and where the system is going.** It is not a trial: it is how
new screens are drawn, and it keeps being iterated — small things that help, one round at a
time. `traditional` stays, for good — same API, same data —: it is how business software is
done (Odoo's way), and the applications already drawn in it keep it. The API both styles read
(settled in #68): `ViewStyleProvider` / `Record look`; `Record.Dock` (`rail` | `bottom`);
`List.Dock` (`placement`, `selectionPlacement`, the pill named by the list); `List openTargets`

- `onOpenIn`; `DataColumn.yesNo`; `Pagination look` / `Pager look`; `StatusBar look`. What the
  direction is:

* **The page breathes on the ground.** No white band on top of the paper: the trail IS the
  page's heading (`Breadcrumb size="lg"`), and a step down, what the record has (the
  counters, boxes) and where it is at (the state).
* **One floating pill holds the actions** — at the bottom of the screen, centred, under the
  thumb —: a record's, a settings form's, and a list's, named by the list it acts on
  («Pedidos │ Importar · Nueva cotización») so one action is never a lone button. It turns into
  «N cambios · Descartar · Guardar» while there are changes, and into what is done to the chosen
  rows while some are chosen. One per screen: a collection's chosen rows take the record's
  place.
* **Pills are the shape of the identity**: the actions' pill, the pager (a translucent primary
  pill), the state as a pill of pills (`StatusBar look="segmented"`), the row's ways in.
* **Colour means something**: the gold is the one action that moves the record forward; the
  translucent primary, where you are; red, what undoes.
* **The keyboard reaches everything**: every action can carry its shortcut, drawn for the
  person's keyboard (see below).
* **A number reads the same everywhere**: its column's decimals and format in the cells, the
  groups, the footer and the report.

Already in the direction: dense records in sections with an index (`FormStyleProvider
value="sections"`, below) and the state on a phone (`display="auto"`). Next: the rest of the
screens taking the floating pill, and the phone's pill when an action does not fit.

A record and a list are written once — `Record.Dock` and `List.Dock` with their actions as
data — and the application's style decides how they are drawn, the way it chooses its density:

```tsx
// "traditional" is the default; a single Record can say its own with `look`.
<ViewStyleProvider value="modern">
  <App />
</ViewStyleProvider>
```

- **traditional**: the ERP rail — a band with the trail, the counters and the pager; the
  actions as the bar's buttons (the primary first and gold, «⋯» with the rest), in a record
  and in a list alike.
- **modern**: the trail is the page's heading with the pager as a translucent primary pill on
  its line (`Pager look="pill"`); a step down, the counters (boxes) and the state; the band is
  the ground; and the actions float in ONE pill at the bottom of the screen, centred — a
  record's, and a list's named by the list (`List.Dock placement="bar"` keeps a list's in its
  header). Two things were tried and dropped: a pill resting in the rail and floating at the
  TOP, and the counters as links.

**The state.** `StatusBar look`: `track` (Odoo's — the traditional style's), `segmented` (a
pill of pills, the actions' shape — the modern style's), `steps`, `progress` and `pill` (one chip that unfolds the stages). Each
stage can carry an `icon`, an `activeIcon` (worn when it is the current or the chosen one:
○ → ◉), a `hint` (said when pointed at) and a `count` (how many are there, in a list grouped by
stage). `display` says what a stage shows — `auto` (the default: every name where there is
room; on a phone a `StageStrip`: the whole width, each name under its segment, and past four stages
the current one with «2/6»), `both`, `label`, `icon` (the name said to a screen
reader and on hover) or `current` (the icons, and the current stage's name) —, and
`renderStage` draws a stage your way inside the system's segment, which keeps the order, the
paint, the focus and the names. `Record.Status look` picks one; all side by side in
`3 · Componentes/Registro/Riel, estado y contadores`.

#### Keyboard shortcuts that run

A combination is written once — `"Alt+D"`, `"Mod+S"` (⌘ on a Mac, Ctrl elsewhere) — and is
pressed, drawn and announced for the person's keyboard (`foundations/keys`: «⌥D» / «Alt+D»,
`aria-keyshortcuts`). It RUNS while the piece that declares it is on screen, and declarations
stack: the record in a peek over the page answers, not the page under it.

- `DockAction.shortcut` — any action, a sub-action or one waiting in «Más» included.
- `Record.Pager` / `Pager keys` — Alt+P and Alt+N by default (Odoo's), `false` for none.
- Save answers Mod+S wherever it is, and «Save and new» Mod+Shift+S (`DirtyActions`). The second
  is there when the record says how: `dirty={{ …, onSaveAndNew }}` saves this one and leaves the
  next in its place — a pile of expenses, of products. Only a record that does not exist yet has a
  next one.
- `Picker onOpen` — Alt+Enter opens the chosen record from its field. The buttons beside its name
  are not stops of `Tab`, which goes on to the next field.
- Your own: `useShortcuts([{ keys: "Alt+K", run, enabled }])`, and `useKeysHint(keys)` to draw
  it.

**Whose the key is.** One pressed in a surface is that surface's: with an invoice and its customer
side by side, Mod+S saves the one being written. Each goes in a `ShortcutScope`
(@sincpro/web-framework puts a workspace's views in theirs), and a combination that only its
neighbour binds stays the browser's. With the cursor nowhere, the one being looked at answers
(`current`); when none says it is, the last one mounted. Under an open window —`Dialog`, `Lightbox`,
a story, the menu of a phone— nothing answers, nor the browser in its place; what belongs to no
surface says `everywhere: true`, as the list of keys does.

```tsx
<ShortcutScope current={focused === "invoice"}><Invoice /></ShortcutScope>
<ShortcutScope current={focused === "customer"}><Customer /></ShortcutScope>
```

A combination with a modifier works while a field is being typed in; a bare key does not. On a
Mac ⌥ writes too (⌥N and an «n» is an «ñ»): in a field it is the text's. A sign
(`"Mod+/"`, `"?"`) is compared by what the key types: a Spanish keyboard makes «/» with Shift+7.

**The keys that work here**, one press away. `KeyboardShortcuts` is mounted once in the application's
frame and opens with «?» —or Mod+/ while a field is being typed in—. It is read from what IS bound at
that moment: the record's Save and pager, its actions, any `useShortcuts` with a `label`, and what a
table or a photo answers by itself. What is off is not listed, and while it is open the keys do not
reach the page behind:

```tsx
<KeyboardShortcuts
  groups={[{ title: "En todos lados", shortcuts: [{ label: "Buscar", keys: "Mod+K" }] }]}
/>
```

**Typed by hand, typed less.** A number field works out a sum: a sign after the number goes on from
it (`1250 * 1,13`), «(» or «=» start one, what it comes to is read beside it, and Enter or leaving
the field writes it with the field's own minimum, step and decimals. A date field takes one key: `+`
and `-` move the day, and a letter of the copy table (`calendar.keys`: h, i, f in Spanish) is today,
the first or the last of the month. Neither needs a prop, in a form or in a line; `readSum` is the
plain function.

A piece of yours that answers its own keys says so with `useShortcutGroup({ title, shortcuts })`; from
a menu it is opened with `open` / `onClose`, and `keys={false}` leaves it to that. Its list is
`keyboard-shortcuts`.

#### How a record stands, in figures (`Record.Metrics`)

What a customer owes, what is about to be due, what they paid this year: a row of `Metric`s of its
own in the rail, under the counters and the state.

```tsx
<Record.Rail>
  <Record.Smart links={[{ icon: Receipt, count: 48, label: "facturas", onClick: openAll }]} />
  <Record.Metrics label="Estado de cuenta">
    <Metric
      label="Vencido"
      value="Bs 12.480,00"
      detail="2 facturas"
      tone="bad"
      onClick={openOverdue}
    />
    <Metric label="Pagado en 2026" value="Bs 214.300,00" tone="good" onClick={openPaid} />
  </Record.Metrics>
</Record.Rail>
```

A counter (`Record.Smart`) says how many there ever were and leads to all of them; a metric says how
much, now, and leads to the ones it counts. On the paper these figures read as one more section to
fill. Without a rail — a dialog, the peek — they go with the record's name; on a phone, two by two.

#### The record's actions floating (`Record.Dock`)

The «settings» style floats Save and Discard in a dark pill; `Record.Dock` tries that pill for
ALL of a record's actions. In place of `Record.Actions`, the actions are written as data, and the
pill decides what is seen: the primary, gold and last; `visible` secondary ones (one with
sub-actions is a menu button, «Imprimir ▾»); the rest in «Más ⋯», sub-actions as submenus, what
undoes apart and last, in red. Where it goes is `placement`: `rail` (the traditional buttons),
`bottom` (the modern default, floating centred) or `top` (resting in the rail, a layer of the
sticky stack once it scrolls away); while there are changes the same pill holds «N cambios ·
Descartar · Guardar».

```tsx
<Record.Rail>
  <Record.Crumbs crumbs={…} />
  <Record.Dock
    label="Acciones de la factura"
    actions={[
      { id: "pay", label: "Registrar pago", icon: CreditCard, primary: true, onSelect: pay },
      { id: "send", label: "Enviar", icon: Send, onSelect: send },
      { id: "print", label: "Imprimir", icon: Printer, items: [
        { id: "print-invoice", label: "Factura", shortcut: "Mod+P", onSelect: printInvoice },
        { id: "print-note", label: "Remito", onSelect: printNote },
      ] },
      { id: "copy", label: "Duplicar", icon: Copy, shortcut: "Alt+D", onSelect: duplicate },
      { id: "void", label: "Anular en el SIAT", icon: Ban, danger: true, onSelect: voidIt },
    ]}
    // placement="rail" | "bottom" | "top", align="center" | "end", look="chrome" | "canvas", visible={2}
  />
  <Record.Status stages={…} current="posted" />
</Record.Rail>
```

A list says the same with `List.Dock` — `actions` (what it starts) and `selection` (what is
done to the chosen rows). `placement` is `bar` (the bar's buttons; the chosen rows' in place of
the search) or `bottom` (ONE floating pill, the chosen rows' while some are chosen); absent,
the view style decides. `selectionPlacement` overrides where the chosen rows' actions go.

`ActionDock` is the pill alone (`placement="inline"`, or sticky `top` / `bottom` anywhere, with
a `lead` before the actions) and `dockPlan` the rule, for a screen that is neither.

#### A guided tour: the screen says what each thing is

`Guide` walks a person through a screen: the rest dims, the thing being explained is cut out,
and a card beside it names it. Its stops are the anchors above, so no component needs a prop to
be pointed at:

```tsx
<Guide
  open={open}
  label="Recorrido del portal"
  steps={[
    { id: "hola", title: "Bienvenida", body: "Un minuto para ver dónde está cada cosa." },
    { id: "buscar", target: { part: "sidebar.search" }, placement: "right", title: "Buscar", body: "…" },
    { id: "cuotas", target: { part: "navigation.item", key: "socios.cuotas" }, title: "Cuotas", body: "…" },
    { id: "cifras", target: { spot: "cifras" }, title: "Las cifras de hoy", body: "…" },
  ]}
  onClose={(reason, index) => {
    setOpen(false);
    measure(reason, index); // "finish" | "skip" | "dismiss" | "unseen"
  }}
/>

<GuideSpot id="cifras">
  <Metrics>…</Metrics>
</GuideSpot>
```

- **A target** is a part (`{ part }`), one item of a collection (`{ part, key }`), anything wrapped
  in `GuideSpot` or carrying `data-guide` (`{ spot }`), a selector, or a function returning an
  element. A step without one is centred.
- **`before()`** runs first — navigate, open a tab — and the step waits for its target to appear.
  A target that never appears is skipped, and so is a stop whose `before()` fails or takes more
  than ten seconds; the tour does not break when the screen changes.
- **On a phone**, a stop inside the frame's sidebar opens its drawer, and the next stop outside
  closes it. Render the `Guide` inside the `AppFrame`.
- **One at a time.** The frame has its welcome and a screen its own tour: when both are open, the
  second one that asked waits until the first closes.
- It is a modal dialog: focus on «Siguiente» (Enter walks it), → and ←, Escape to leave, and
  every step announced. `onStepChange` and `startAt` let an application save and resume it.
- `placeCard`, `findTarget`, `selectorOf` and `boxOf` are exported: a tour of your own follows the
  same rules.

**Shown once, and again when asked.** `useGuide` opens a tour for whoever has not seen it, remembers
it, and opens it again from a button:

```tsx
const tour = useGuide("generate-dues", {
  seen: browserSeenGuides({ owner: person.id }), // in this browser, one set per person
  after: "welcome", // the frame's goes first; this one, on the next visit
  ready: dues !== undefined, // the screen it walks is there
});

<Button onClick={tour.start}>Cómo funciona</Button>
<Guide open={tour.open} onClose={tour.close} label="Cómo se generan las cuotas" steps={STEPS} />
```

- Finished, skipped or left with Escape, it is seen. Closed as `unseen` — none of its stops was on
  screen — it is not, and it is offered on the next visit.
- To follow the person to another computer, hand it a store of your own: `SeenGuides` is
  `{ owner, has(guide), add(guide) }`, and either function may answer a promise. `owner` — who saw
  them — lets you write it in the render; without it, keep the object stable (`useMemo`). The tour
  closes without waiting for `add`: what could not be written is the store's to try again.
- `seen: undefined`, while nobody is known, offers nothing.

#### A conversation you compose: chat, chatter and threads

The chat (`ChatThread`, `ChatComposer`, `ChatLayout`, `ThreadPanel`) and the record's activity
(`Activity`) draw the same message (`MessageView`). Say the answers once with `ChatProvider`,
and every piece under it offers what you gave — a button is drawn only when its callback exists:

```tsx
<ChatProvider
  onReact={react}
  onReply={setReplying}
  onOpenThread={(m) => setThread(m.id)}
  onEdit={save}
  onDelete={(m) => { hide(m); return () => restore(m); }}   // «Deshacer», never «¿Seguro?»
  onAction={({ action, message }) => run(action.id, message)} // the blocks' buttons
  blocks={{ invoice: InvoiceCard }}                          // your own block, by `type`
  messageActions={[{ id: "task", label: "Convertir en tarea", run: toTask }]}
  composerActions={[{ id: "meet", label: "Programar reunión", run: () => api.open(Meeting) }]}
>
  <ChatLayout>
    <ChatLayout.List><ConversationList … /></ChatLayout.List>
    <ChatLayout.Main>
      <ChatThread messages={messages} onLoadOlder={older} lastReadAt={readAt} />
      <ChatComposer onSend={send} attach voice />
    </ChatLayout.Main>
    {open ? <ChatLayout.Side><ThreadPanel root={root} replies={replies} onSend={answer} onClose={close} /></ChatLayout.Side> : null}
  </ChatLayout>
</ChatProvider>
```

- **A message carries data, not markup.** `blocks` holds typed blocks — `record`, `template` (WhatsApp's
  interactive message: a header with a picture, video or document, `{{variables}}`, replies, a link,
  a call, a code to copy, a list of choices), `approval`, `event` (a meeting, with «Unirse» and RSVP), `audio` (a voice note with its waveform and
  transcript), `video`, `link`, `fields`, `actions` and `custom` — drawn by the system or by your
  registry. A block's button never opens anything itself: it emits `onAction`, and the
  application opens what it wants (in web-composer, a composer view).
- **Your own row, your own box.** `components={{ Message }}` draws each row your way with
  `useMessage()` and the parts `MessageView.Avatar`, `.Header`, `.Bubble`, `.Reactions`,
  `.Thread`, `.Actions`…; `ChatComposer` takes its parts as children (`ChatComposer.Input`,
  `.Toolbar`, `.Attach`, `.Record`, `.Emoji`, `.Actions`, `.Send`), and `useComposer()` gives a
  button of yours the draft and `send`.
- **Long conversations stay light.** From `CHAT_WINDOW_FROM` (150) rows the thread draws only what
  is in view; rows are memoized, so a new message re-renders one row; earlier pages load near the
  top without moving what you are reading; the rich text, the block cards, the players and the
  editor arrive with the first message that needs them.
- **The record's activity** takes the same answers as props (`onEdit`, `onDelete`, `onAction`,
  `onOpenThread` with `threadOf` for the thread under its message), plus `planned` («Lo
  próximo»), the pinned messages on top, and runs of one person's edits folded into one line.

#### Living beside a site's own CSS

The package's styles are in cascade layers (`@layer base`, `utilities`), and **CSS outside any
layer always beats CSS inside one** — so a site's global `h1 { font-family: … }` restyles every
heading web-ui draws. Put the site's element rules in a layer too:

```css
@layer base {
  h1,
  h2 {
    font-family: var(--font-display);
  }
}
```

or scope them to the site's own pages (`.site h1`). Classes are not affected; element selectors
and `*` are.

Rules a new token must follow: define it in **both** palettes with its contrast on the same line
(`tests/tokens.test.ts` measures each theme against its own ground, surface and chrome, and fails
if a light token has no dark twin or the two dark copies drift); the gold stays the primary
action in both (`on-accent` keeps the text on it dark); never write a colour outside
`tokens.css`; use `bg-scrim` — not `bg-ink/30` — for a veil. In Storybook the toolbar has a
theme switch, or open a story with `&globals=theme:dark`.

### On paper

Ctrl+P works on any screen. The sheet at the end of `tokens.css` leaves out what is pressed, opens
what scrolls, writes whole what the screen cut with «…», repeats a table's columns on every sheet
and its total once, never cuts a row in two, and prints the light palette whatever the theme. A
table that draws only the rows in view draws all of them while the page is taken to paper, and
with a dialog or a `Peek` open what prints is that.

```tsx
<Button onClick={() => printElement(ticket.current, { title: "Ticket 0042" })}>
  Imprimir
</Button>
```

`printElement` prints ONE element, however deep it is; `title` is the sheet's header and the name
of the PDF. `data-print="none"` keeps a node of your own off the paper and `data-print="keep"`
brings back one the system leaves out. For a piece of your own: `usePrinting()` is `true` while the
page is being taken, and `usePrintTarget(ref, { enabled })` is for one that covers the rest. A document with a
fixed form —an invoice for the tax office— is still the server's PDF.

## Developing it

```bash
make init        # pre-commit + yarn install
make dev         # Storybook on :6006 — the living documentation
make test        # vitest: logic in Node + every story in Chrome (play, a11y), light and dark
make smoke       # only the stories: their play, a11y and screen rules, light and dark
make build       # dist/ (JS + .d.ts + tokens.css)
```

Node 26 (the active LTS) or newer — `nvm use` reads `.nvmrc`. Every operation — local or CI —
goes through the `Makefile`; run `make` to list the targets.

```text
src/
├── tokens.css     the source of every value: color, type, spacing, radii, motion
├── index.ts       the public surface: the four levels below
├── foundations/   density, surface, copy, slots, calendar, pivot, xlsx
├── primitives/    one folder per family: button, field, menu, table, tabs, …
├── components/    one folder per family: listing, record, search, form, activity, frame, shell, map, plan, queue
└── views/         list (N records) · record (one record)
stories/           Storybook, by level — and templates/: whole pages built from the public API
tests/             vitest, `model` project: logic and static markup in Node
```

`make doctor` rejects an import that climbs a level (a primitive importing a component, a
component importing a view), so the layering holds without anyone remembering it.

### Iterating with AI

This system is developed together with AI agents, and it is set up for it: the rules an
agent must follow live in [`AGENTS.md`](https://github.com/Sincpro-SRL/sincpro_web_ui/blob/main/AGENTS.md), the guards that catch what an agent
gets wrong (tokens, contrast, import direction, client boundaries, stories that blow up)
run in `make test`, `make doctor` and `make smoke`, and
while `make dev` runs, Storybook serves an MCP endpoint at `/mcp` so an agent reads the
stories that already exist instead of guessing them.

## Contributing

See [CONTRIBUTING.md](https://github.com/Sincpro-SRL/sincpro_web_ui/blob/main/CONTRIBUTING.md). Issues and pull requests are welcome — especially
from people who build business software for a living.

## License

[MIT](https://github.com/Sincpro-SRL/sincpro_web_ui/blob/main/LICENSE) © SINCPRO S.R.L.

### Composing cells and document lines

Use `CellStack` for a product and its description. Its default is a single
line of detail, `wrap` allows two and `wrap="full"` preserves line breaks in
variable-height rows. Use `CellInline` to keep an action next to a figure.
The accessory (`data-ui="cell-inline.after"`) owns its clicks and the value
in `data-ui="cell-inline"` keeps the row interaction. Put actions in a
display cell, outside any enclosing link or edit button.

```tsx
<CellInline
  after={
    <Button role="ghost" size="sm" onClick={() => history(item)}>
      History
    </Button>
  }
>
  {item.available}
</CellInline>
```

A `LineItems` column can draw a `CellStack` in `cell` and a picker plus a
description input in `edit`. Both inputs update the same draft. Supply `text`
for search. Set `addLabel` to name the main action, `structure` for sections
and notes and `moreAdds` for a catalog. See the Pedido story.

`SheetTable.renderCell` receives `{ row, column, columnIndex, value, content }`
for visible data cells. Return `content` to keep the formatted number or tag,
or decorate it with a short action. The grid virtualizes fixed-height rows.
Editing reads the raw value. `List.Sheet` passes the record first and this
context second. Group headings and totals retain their own presentation.

### Tables people work in all day

**Columns each person arranges.** With `arrangeable` (or `onColumnLayoutChange`), a list's «Columns» button
shows or hides them, puts them in order —dragged by the grip, or Alt + ↑ / ↓— and pins the ones that
stay at the left while the rest scrolls. The width is dragged on the header's edge; a double click
gives it back to its content, and from the keyboard it is Alt + ← / → on the same grip.

```tsx
<List.Table
  columns={columns}
  columnLayout={view.columns} // { order?, widths?, pinned?, hidden?, shown? }
  onColumnLayoutChange={(columns) => saveView({ columns })}
/>
```

The layout says only what the person changed, so it can be saved for months: a column the code adds
later appears beside the one it was declared after, and one that is gone is ignored. Which ones they
took off or brought is in it too, so this pair is all there is to keep. `visibleColumnIds` is another
thing: the SCREEN saying exactly which columns are drawn, whoever looks. With `arrangeable={false}`
the same pair keeps only which ones, and nothing is moved nor widened. `DataTable`
takes the same two props, and `arrangeColumns`, `moveColumn`, `pinColumn` and `resizeColumn`
are the plain functions behind it.

**Who puts the rows in order.** `sort` is what was asked for, and `sortingMode` who does it. With
`"client"`, the list: once for every face, by what a field's `value` reads in `sortable`, else by its
column. With `"server"` the rows come in that order —a page of a longer set cannot be put in order
from here— and nothing is moved: the header only says it. Say one of the two. Without it the table goes
by its columns and the other faces only by `sortable`.

**Rows that hang from one another** — a chart of accounts, the parts of an assembly, the tasks of a
work breakdown. Every row is a record with the same columns, its parent too:

```tsx
<List items={firstLevel} keyOf={(account) => account.id} present="table">
  <List.Table
    columns={columns}
    tree={{
      childrenOf: (account) => children[account.id], // undefined while they are read
      hasChildren: (account) => account.is_group,
      onOpenChange: (open, { row }) => open && read(row),
    }}
  />
</List>
```

Sorting orders each level inside its parent, the footer sums the first level only (a parent already
holds what is under it), and choosing all reaches the folded ones. `defaultOpen` is the set
of rows that starts open — `openToLevel(rows, keyOf, childrenOf, 2)`, the first two levels —, and
`treeRows` is every row in hand. To choose ONE record from a hierarchy with no columns there is
`Tree`, and `TreePicker` in a form; to group rows by a value they share, `group`.

**The one chosen that is no longer offered.** `Picker` and `TreePicker` take `valueLabel`: what the
chosen record is called when it is not among `items` —an account archived since, a page of the server
that does not bring it—. Without it the box looks empty, and an empty box says there was none.

**A range pasted from a spreadsheet.** `LineItems onPasteLines` receives each row of the range with
the line it falls on —from the one in hand down, then new ones—, what each cell says, by column, and
`texts`, the row as it was copied, for whoever reads the titles that came with it;
`EditableTable onPasteGrid` hands the range as it came. Neither writes text over a value: reading it
is the application's, with `readNumber` and `readDate` for what a spreadsheet shows:

```tsx
<LineItems
  onPasteLines={(pasted) =>
    write(
      pasted.flatMap(({ kind, line, cells }) =>
        kind === "refused"
          ? []
          : [{ ...line, price: readNumber(cells.price ?? "", "es-BO") ?? line.price }],
      ),
    )
  }
  …
/>
```

`readNumber("Bs. 1.450,50", "es-BO")` is `1450.5` and `readNumber("SRV-001", "es-BO")` is `null`: a
code is not a price.

**When the lines are only a list.** `LineItems` says what the person did, one handler per gesture:
the ones given are the ones offered. An owner that keeps nothing but the list writes them all with
`lineEdits`, and after the spread the one that does more:

```tsx
const [lines, setLines] = useState<readonly Line[]>(order.lines);

<LineItems
  lines={lines}
  getLineId={(line) => line.key}
  {...lineEdits(setLines, (line) => line.key)}
  onRemove={(key) => askThenRemove(key)}
  …
/>;
```

**The same as above.** Ctrl/⌘ + D in a cell takes the value of the line over it, where the column
says how: `fill: (row, above) => ({ ...row, warehouse: above.warehouse })`. A column without `fill`
—a code— is never repeated, and a section in the middle is not a line.

### An amount over several things

`Allocation` spreads a payment over the invoices it closes, a freight over the lines that carry it,
a lot over the orders that wait for it. What is left is always in sight, and giving more than there
is —in all, or to one row over its `limit`— turns red and is said, never cut in silence.

```tsx
<Allocation
  amount={5000}
  items={invoices} // { id, label, detail?, limit?, weight? }, the oldest first
  value={parts} // { [id]: amount }
  onChange={setParts}
  format={{ style: "currency", currency: "BOB" }}
  headers={{ item: "Factura", limit: "Saldo", given: "Se paga" }}
/>
```

`spread={["weight"]}` offers the share by weight in place of filling in order. `spreadInOrder`,
`spreadByWeight` and `allocationLeft` are plain functions, to the cent, for the server that receives
the same payment by an API. `allocationProblems(amount, items, parts)` is what is wrong before it is
saved —more than there is, more than one's limit, a negative part, a part of an invoice that left the
list—, each with its `id` and by how much. Whether it can be saved with something left is the
application's rule.

`amountInWords(5120.5, { locale: "es-BO", unit: "bolivianos" })` is «cinco mil ciento veinte 50/100
bolivianos», for a receipt or a cheque. Spanish and English.

### What paid what

`Settlement` draws a payment and what it pays, or an invoice and the payments that closed it: what
pays, an arrow, what is paid. It is the SAME picture from both ends — `current` marks the document
the reader is on, the others open —, so going from a payment to one of its dues changes the mark
and not the drawing.

```tsx
<Settlement
  from={{ title: "Payment", documents: [payment], empty: "No payment yet" }}
  to={{ title: "Dues it pays", documents: dues }} // { id, label, detail?, amount, state?, icon?, onOpen? }
  current={due.id}
  format={{ style: "currency", currency: "BOB" }}
/>
```

An `amount` is a number or the decimal text a service sends («25.00»); everything is added in whole
cents. What does not match is said: «Left to apply» when more was given than taken, «Still to pay»
when less. A side that holds only a page of its documents says how many there are (`count`): the rest
is written, and no balance is worked out from a part unless the service's `total` comes with it. On a
phone one side goes under the other and every document is a row the thumb presses.

### A state with its reasons

`StatusCard` is a state as a widget: the word first («Approved»), who put it there and when, the
figure it is about, what else is known of it (`facts`), why (`detail`) and what to do (`action`).
Only the word is needed, so it is composed where the state is the subject: a payment's review, an
order's, a delivery's. A `Tag` is the same state in one line, `StatusBar` the whole way.

```tsx
<StatusCard
  title="Review"
  label="Approved"
  tone="good"
  by="Ana Gutiérrez"
  at="27/12/2026 11:45"
  figure="Bs 50.00"
  facts={[{ label: "Receipt", value: "No. 0010" }]}
/>
```

### A phone and a desktop

One question decides how a screen answers to its width: **is it another piece, or the same one with
less room?**

- **Another piece** — a desktop's side list is squares on a phone. A condition, in sight:

  ```tsx
  const screen = useScreen(); // "phone" | "desktop"
  return screen === "phone" ? (
    <NavigationTiles items={menu} />
  ) : (
    <NavigationTree items={menu} />
  );
  ```

  The data and the actions are written once; what changes is who draws them, and either side may be a
  component of the application's own.

- **The same piece with less room** — two sides that go one under the other, columns that become one.
  Nothing to write: the piece arranges itself with CSS and looks at its own room, so it is right in a
  narrow panel of a desktop too.

**A page the server writes** —a portal, a shop— does not know the window yet, and `useScreen()`
answers `desktop` there. `ByScreen` writes both and the classes show one from the first paint; once
React takes over only that one stays:

```tsx
<ByScreen
  phone={<BottomBar sections={places} current={here} />}
  desktop={<PortalNav sections={places} current={here} />}
/>
```

**The menu of a back office** has its place in the frame. `phoneMenu` is what a phone opens in place
of the `sidebar`, on the whole screen; without it the sidebar itself opens in a drawer:

```tsx
<AppFrame
  sidebar={<NavigationTree items={menu} current={here} onNavigate={go} />}
  phoneMenu={<NavigationTiles items={menu} current={here} onNavigate={go} />}
/>
```

- **`NavigationTiles`** — squares, three across; a module opens in place, like a folder, and what
  waits inside it is on its square. A place written as a word alone says its picture with `tileIcon`.
- **`BottomBar`** — a portal's bar, stuck to the bottom of the page. A place says its one-word name
  for it with `short`; past twelve places «Menú» keeps their headings.

What a phone is, is said in one place (`foundations/screen`: under 40rem, Tailwind's `sm`), and
`make doctor` refuses a second one. These are the pieces that become another one by themselves, and
how a screen says otherwise:

| Piece                                | On a phone                                           | To say otherwise                                             |
| ------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------ |
| `StatusBar`                          | `StageStrip`: a segment per stage, its name under it | any `display` but `auto`; `renderStage` keeps the bar        |
| A record's trail                     | `BackLink`: «‹ Payments»                             | `Breadcrumb` or `BackLink` anywhere of the application's own |
| A row's buttons (`RowActionButtons`) | all in one `⋯`; the row itself opens the record      | `inline={2}`: that many, on every screen                     |
| `Dialog`                             | a sheet from the bottom, not dragged                 | —                                                            |

### A form inside a form, and what is wrong in it

`FormList` repeats a group of fields: the contacts of a customer, the addresses of a delivery. Each
one folds to its name, adding opens the new one with the cursor in it, and removing is undone and not
asked. `min`, `max` and `sortable` say how many and whether their order means something. The lines of
a document —many, short, compared down a column— are `LineItems`.

```tsx
<FormList
  label="Contactos"
  items={contacts}
  keyOf={(contact) => contact.key}
  onChange={setContacts}
  newItem={() => ({ key: crypto.randomUUID(), name: "", email: "" })}
  titleOf={(contact) => contact.name}
>
  {(contact, set) => <ContactFields contact={contact} onChange={set} />}
</FormList>
```

A refused save says everything at once with `FormProblems`, above the form, and each sentence goes to
its field: `goToField(form.current, "contacts/1/email")` finds the `<Field name="contacts/1/email">`,
unfolds what hides it and leaves the cursor in it. It answers `false` when that field is not on screen
—another tab has it—, which is the application's to open. With the element already in hand —a row of
lines, a block of the application's—, `revealField(element)` does the same from there. A line goes by
its id: `goToRow(form.current, "L-1500")` scrolls a table of two thousand to it, even though the
table draws only the ones in view, and leaves the cursor in the line.

### Codes: drawn, scanned, covered

`Barcode` draws EAN-13, EAN-8, UPC-A and Code 128 from the text alone, on white whatever the theme;
`QrCode` is beside it. `checkDigit` and `isEan` are the plain functions.

A counter's reader types like a keyboard, only faster: `useScanner(onScan)` tells it from a person
and keeps its Enter off the form. With no reader, `CodeScanner` reads with the camera:

```tsx
<CodeScanner
  onScan={async (code) => {
    const product = await find(code);
    return product === null
      ? { ok: false, text: "No está en este pedido" }
      : { ok: true, text: product.name };
  }}
  onClose={close}
/>
```

It reads with the browser's `BarcodeDetector`, which Safari and Firefox do not have: there, hand it a
`reader` of your own (a WebAssembly one, loaded with `import()`) or it offers to type the code.

`<Copyable secret value={token} />` covers a key that is shown once and copies it whole.

### Monthly reports and pivots

A `ReportTable` column can mark `projected: true`. A section can carry
server totals that stay visible when collapsed. Supply `onCell` to inspect
a figure by `{ row, column, value }` without also opening the row. A zero
can be inspected and a missing figure cannot. The screen supplies balances
and projections. See the Flujo de caja story.

`PivotTable`, `PivotExplorer` and `List.Pivot` pass the selected measure as
the third argument of `onCell(row, column, measure)`. Existing two-argument
handlers can ignore it. A missing measure has no action. The pivot still
uses the supplied marginal totals, including averages.
