import assert from "node:assert/strict";
import { join } from "node:path";

import ts from "typescript";
import { test } from "vitest";

/**
 * Context: docs/API.md, held by a machine. What a prop is called and what it hands back is read
 * from the public entry with the compiler, not from the text of the files: a prop that comes from
 * a primitive through three types is still the component's.
 *
 * An exception is a line in one of the lists below with its reason in docs/API.md. A list that
 * names something that is no longer there fails too, so it only gets shorter.
 */

const ROOT = join(import.meta.dirname, "..");
const SOURCE = join(ROOT, "src");

type Prop = { component: string; name: string; type: string; doc: string };

/** The public components with every prop they take, and the generic ones with whether what they
 *  take has a name an application can import. */
function publicApi(): { props: Prop[]; generic: { component: string; named: boolean }[] } {
  const { options } = ts.getParsedCommandLineOfConfigFile(
    join(ROOT, "tsconfig.json"),
    { noEmit: true },
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} },
  )!;
  const entry = join(SOURCE, "index.ts");
  const program = ts.createProgram([entry], options);
  const checker = program.getTypeChecker();
  const isOurs = (symbol: ts.Symbol) =>
    (symbol.declarations ?? []).some((one) =>
      one.getSourceFile().fileName.startsWith(SOURCE),
    );
  const entrance = checker.getSymbolAtLocation(program.getSourceFile(entry)!)!;
  const exported = checker.getExportsOfModule(entrance);
  const published = new Set(exported.map((one) => one.name));
  /* `Partial<ListSheet<T>>` is named by what it is a part of. */
  const isNamed = (type: ts.Type) =>
    [type, ...(type.aliasTypeArguments ?? [])].some(({ aliasSymbol }) =>
      published.has(aliasSymbol?.name ?? ""),
    );
  const found: Prop[] = [];
  const generic: { component: string; named: boolean }[] = [];

  const read = (component: string, symbol: ts.Symbol, isPart: boolean) => {
    const real =
      symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    const at = real.valueDeclaration;
    if (at === undefined || !/^[A-Z][a-z]/.test(component.split(".").at(-1)!)) return;
    const type = checker.getTypeOfSymbolAtLocation(real, at);
    const signature = type.getCallSignatures()[0];
    const props = signature?.getParameters()[0];
    if (props !== undefined) {
      const given = checker.getTypeOfSymbolAtLocation(props, at);
      if (signature?.typeParameters !== undefined)
        generic.push({
          component,
          named: published.has(`${component}Props`) || isNamed(given),
        });
      const names = new Set<string>();
      for (const one of given.isUnion() ? given.types : [given])
        for (const prop of checker.getPropertiesOfType(one)) {
          if (names.has(prop.name) || !isOurs(prop)) continue;
          names.add(prop.name);
          found.push({
            component,
            name: prop.name,
            type: checker.typeToString(
              checker.getTypeOfSymbolAtLocation(given.getProperty(prop.name) ?? prop, at),
              at,
              ts.TypeFormatFlags.NoTruncation,
            ),
            doc: ts.displayPartsToString(prop.getDocumentationComment(checker)),
          });
        }
    }
    if (!isPart)
      for (const part of checker.getPropertiesOfType(type))
        if (isOurs(part)) read(`${component}.${part.name}`, part, true);
  };
  for (const symbol of exported) read(symbol.name, symbol, false);
  return { props: found, generic };
}

const { props, generic } = publicApi();
const namesOf = (component: string) =>
  new Set(props.filter((one) => one.component === component).map((one) => one.name));

/** What breaks a rule, less what docs/API.md lets stay; an exception nobody needs fails too. */
function onlyThese(broken: readonly string[], known: readonly string[], rule: string) {
  assert.deepEqual([...new Set(broken)].sort(), [...known].sort(), `${rule} — docs/API.md`);
}

test("the API is read, not an empty list", () => {
  assert.ok(namesOf("Picker").has("clearable"));
  assert.ok(namesOf("List.Table").has("columnLayout"));
  assert.ok(props.length > 2000, `${props.length} props`);
});

test("a control says it was emptied through `onChange`, with `null`", () => {
  const twoDoors = props
    .filter(({ name }) => /^on(Clear|Empty|Unset)/.test(name))
    .map((one) => `${one.component} ${one.name}`);
  onlyThese(twoDoors, [], "`onChange(null)` with `clearable`, not another handler");

  const emptyText = props
    .filter(({ type }) => /\bnumber\b[^;]*\| ""|"" \|[^;]*\bnumber\b/.test(type))
    .map((one) => `${one.component} ${one.name}: ${one.type}`);
  onlyThese(emptyText, [], '`""` is an empty text; no number is `null`');
});

test("`onXChange` comes with its `x`, or reports what only the component knows", () => {
  const alone = props
    .filter(({ component, name }) => {
      const what = /^on([A-Z]\w*)Change$/.exec(name)?.[1];
      if (what === undefined) return false;
      const prop = what[0]!.toLowerCase() + what.slice(1);
      return !namesOf(component).has(prop);
    })
    .map((one) => `${one.component} ${one.name}`);
  onlyThese(
    alone,
    [
      /* What is on screen, and the second that plays. */
      "List.Calendar onRangeChange",
      "List.Timeline onRangeChange",
      "MediaPlayer onTimeChange",
      "RecordCalendar onRangeChange",
      "RecordMap onBoundsChange",
      "RecordTimeline onRangeChange",
      /* «What stays as it is». */
      "Guide onStepChange",
      "StoryViewer onPersonChange",
      "Wizard onStepChange",
    ],
    "`x` with `onXChange`",
  );
});

test("a gesture has one name", () => {
  /** What someone may write for a gesture that already has a name. */
  const synonyms = new Map(
    Object.entries({
      onAddNew: "onAdd",
      onDrop: "onReorder or onFiles",
      onErase: "onRemove",
      onExit: "onClose",
      onHide: "onClose",
      onRemoved: "onRemove",
      onReset: "onDiscard",
      onResend: "onRetry",
      onTrash: "onRemove",
      onTryAgain: "onRetry",
      onUndo: "onRestore",
      onView: "onOpen",
    }),
  );
  const other = props
    .filter(({ name }) => synonyms.has(name))
    .map(({ component, name }) => `${component} ${name} → ${synonyms.get(name)}`);
  onlyThese(other, [], "the name the gesture already has");

  /* `onRetry` is the same thing again: a component that also asks for ANOTHER says so apart. */
  const order = props
    .filter(({ name }) => name === "onReorder")
    .filter(({ type }) => !type.includes("before: string | null"))
    .map(({ component, type }) => `${component} ${type}`);
  onlyThese(order, [], "`onReorder(id, before)`");
});

test("a share that is read says its scale, 0 to 100", () => {
  const silent = props
    .filter(({ name }) => /^(progress|percent)(Of)?$/i.test(name))
    .filter(({ type }) => /\bnumber\b/.test(type) && !/ReactNode/.test(type))
    .filter(({ doc }) => !/0 to 100/.test(doc))
    .map((one) => `${one.component} ${one.name}`);
  onlyThese(silent, [], "«0 to 100» in the prop's comment");
});

test("what a generic component takes has a name", () => {
  const read = new Set(generic.map((one) => one.component));
  for (const one of ["Picker", "List.Table"]) assert.ok(read.has(one), `${one} was read`);
  const unnamed = generic.filter((one) => !one.named).map((one) => one.component);
  onlyThese(unnamed, [], "`PickerProps`, exported beside `Picker`");
});
