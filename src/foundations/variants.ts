import { composeRenderProps } from "react-aria-components";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * How a component's classes are composed — the variants of a recipe, and the merge of a
 * consumer's `className` on top of the system's.
 *
 * Context: merging Tailwind classes needs to know which classes fight over the same
 * property. The merger only knows Tailwind's default scales, and this system has its own:
 * `text-meta` is a SIZE and `text-ink` a COLOR, but to a merger that has never heard of
 * `meta`, both are `text-*` colors — and `text-meta text-ink` silently loses one. Every
 * named scale in `tokens.css` is declared here so the merger reads it as what it is.
 * `tests/variants.test.ts` holds each pair that used to collide.
 *
 * The recipes are written with the words every library of variants shares — `base`,
 * `variants`, `compoundVariants`, `extend` — and read here in forty lines: the library that
 * did it (tailwind-variants) carried a merger of its own beside the one Markdown already
 * brings, 17 KB more in everything that draws a field.
 */
const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["micro", "meta", "body", "lead", "title", "display"],
      radius: [
        "mark",
        "control",
        "box",
        "panel",
        "pill",
        /* The component tokens (`tokens.css`, `@theme inline`). */
        "ui-button",
        "ui-icon-button",
        "ui-control",
        "ui-popover",
        "ui-option",
        "ui-dialog",
        "ui-card",
        "ui-tag",
        "ui-search",
        "ui-nav",
      ],
      shadow: ["raised", "float", "window", "ui-popover"],
    },
  },
});

/** Joins classes, and when two set the same property, the LAST one wins. */
export function mergeClasses(...classes: (string | false | null | undefined)[]): string {
  return merge(classes);
}

/** The classes of each option of each variant: `{ isSelected: { true: "bg-primary" } }`. */
type Variants = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** An option as it is said: by its name, and `true`/`false` as the boolean they are. */
type OptionOf<Name> = Name extends "true" | "false" ? boolean : Name;

/** What each variant is set to. A state the component does not have reads as `false`. */
type Chosen<Offered extends Variants> = {
  readonly [Name in keyof Offered]?: OptionOf<keyof Offered[Name]>;
};

/** Classes that only a combination brings: every variant named must be one of its options. */
type CompoundVariant<Offered extends Variants> = {
  readonly [Name in keyof Offered]?:
    OptionOf<keyof Offered[Name]> | readonly OptionOf<keyof Offered[Name]>[];
} & { readonly class: string };

type Layer = {
  readonly base: string;
  readonly variants: Variants;
  readonly compoundVariants: readonly { readonly class: string }[];
};

/** A recipe: called with the state of a piece, it answers the piece's classes. */
export type Recipe<Offered extends Variants> = {
  (chosen?: Chosen<Offered> & { readonly className?: string | undefined }): string;
  /** What it is made of, for the recipe that extends it. */
  readonly layers: readonly Layer[];
};

/**
 * Declares how a piece looks: its `base` classes, what each of its `variants` adds, and what
 * only a combination of them does (`compoundVariants`). `extend` starts from another recipe.
 * A `className` given at the call goes last, so the caller's wins.
 */
export function recipe<
  Own extends Variants = Record<never, never>,
  Extended extends Variants = Record<never, never>,
>({
  extend,
  base = "",
  variants,
  compoundVariants = [],
}: {
  extend?: Recipe<Extended>;
  base?: string;
  variants?: Own;
  compoundVariants?: readonly CompoundVariant<NoInfer<Extended & Own>>[];
}): Recipe<Extended & Own> {
  const layers: readonly Layer[] = [
    ...(extend?.layers ?? []),
    { base, variants: variants ?? {}, compoundVariants },
  ];
  return Object.assign(
    (chosen: Readonly<Record<string, unknown>> = {}) => classesOf(layers, chosen),
    { layers },
  );
}

/* Every base first, then every variant, then every combination: what a state says is never
   undone by the base of the recipe that extends it. */
function classesOf(
  layers: readonly Layer[],
  chosen: Readonly<Record<string, unknown>>,
): string {
  const isChosen = (name: string, wanted: unknown) =>
    [wanted].flat().some((option) => optionOf(option) === optionOf(chosen[name]));
  return merge(
    layers.map((layer) => layer.base),
    layers.map((layer) =>
      Object.entries(layer.variants).map(
        ([name, options]) => options[optionOf(chosen[name])],
      ),
    ),
    layers.map((layer) =>
      layer.compoundVariants
        .filter(({ class: _classes, ...wanted }) =>
          Object.entries(wanted).every(([name, option]) => isChosen(name, option)),
        )
        .map((one) => one.class),
    ),
    typeof chosen["className"] === "string" && chosen["className"],
  );
}

const optionOf = (value: unknown) => String(value ?? false);

/**
 * The focus ring of every interactive piece: the same outline `Button` draws, driven by
 * React Aria's `isFocusVisible` — keyboard focus shows it, a mouse click does not.
 */
export const focusRing = recipe({
  base: "outline-primary outline-offset-2 forced-colors:outline-[Highlight]",
  variants: {
    isFocusVisible: {
      false: "outline-0",
      true: "outline-2",
    },
  },
});

/**
 * A React Aria `className` can be a string or a function of the render state. This puts the
 * system's classes first and the consumer's after, so the consumer's win where they fight.
 */
export function composeClasses<T>(
  className: string | ((state: T) => string) | undefined,
  base: string,
): string | ((state: T) => string) {
  return composeRenderProps(className, (own) => mergeClasses(base, own));
}
