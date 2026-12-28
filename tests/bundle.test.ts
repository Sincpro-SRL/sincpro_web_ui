import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

import react from "@vitejs/plugin-react";
import { build, type Plugin } from "vite";
import { test } from "vitest";

import viteConfig from "../vite.config";

/**
 * Context: an application ships what it USES of this package, not the package. Four things
 * make that true, and one careless import undoes any of them:
 *
 *   - `tsc` keeps one file per module, ESM, and `sideEffects` says only the CSS has effects:
 *     the application's bundler drops every module it does not reach.
 *   - The heavy libraries (calendar, Gantt, editors, charts, PDF) are reached through
 *     `lazyComponent` — their own chunk, fetched when drawn (`heavyChunks.test.ts`).
 *   - The map is optional on top of that: Leaflet is an optional peer, and `List` never
 *     imports `RecordMap`. An application that does not draw a map never ships Leaflet.
 *   - A library's stylesheet is imported by the component that draws it, so it travels in
 *     that chunk; `tokens.css` carries only what every screen uses. The SVAR Gantt's CSS alone
 *     is ~160 KB: in `tokens.css` it reached an app that only had a `Button`.
 *   - The views are what they cost: a budget per entry, so growing one is a decision.
 *
 * So this builds five applications the way a consumer's Vite does — from the public entry,
 * React left out — and reads what each loads FIRST (its chunk and what it imports
 * statically). Measured 2026-12-28: Button 2.6, Field + TextInput 60, Record 142, List 186,
 * Chart 15 KB gzip; the budgets leave room to work, not to double. A budget that fails is a question —
 * «does every screen need this?» —; raise it only with the answer.
 */

const SRC = join(import.meta.dirname, "..", "src");

/** What each application imports, and the most its first load may weigh (KB, gzip). */
const APPS = {
  button: { code: `export { Button } from "@sincpro/web-ui";`, budget: 8 },
  form: { code: `export { Field, TextInput } from "@sincpro/web-ui";`, budget: 70 },
  /* 150 → 155 on 2026-12-07 (the chat round): the activity became a chatter — edit, delete
     with undo, threads, plans, pins, folded edits. Its row's drawing, the editor, the blocks,
     the players and the plans/pins are `lazyComponent`s; what is left is the scope, the model
     and the words (145.2 → 151.6, most of it the price of the extra chunks the splits make).
     155 → 156 on 2026-12-23: the dock's «Más» says whose each action is, in four forms or the
     application's own (+0.7). It is the dock's and the menu's own code, which every record with
     actions draws; the panel in a chunk of its own weighed more, not less.
     156 → 157 on 2026-12-24: main stood at 155.9, and the stage bar of a phone with the words of
     a held file and of a clash took it to 156.0 (+0.1). Every record draws the first; the words
     live in the one copy table.
     157 → 158 the same day: a number field works out a sum and a date field takes one key (+0.4).
     They are the fields every form writes with; the camera and the microphone are chunks.
     158 → 159 the same day: main stood at 157.97, and a refused save heard by a screen reader is
     54 bytes more.
     159 → 160 on 2026-12-27: a record on a phone (+1.5) — the way back beside the pager, the
     counters in one line, the stages across the screen each with its name, a row's ways in one
     menu. It is the head and the rows of every record; the new pieces of the round (the state
     card, the settlement, the squares) are not in it.
     160 → 150 on 2026-12-28 (−18.3, it stands at 141.6): one merger of classes instead of two,
     and offering a notice no longer brings what draws it. */
  record: { code: `export { Record } from "@sincpro/web-ui";`, budget: 150 },
  /* 330 → 200 on 2026-12-28 (it stands at 186.4): a list is its rows, its table and its cards.
     The calendar, the timeline, the Gantt, the pivot, the charts and the sort panel are fetched
     by the screen that draws them. */
  list: { code: `export { List } from "@sincpro/web-ui";`, budget: 200 },
  /* 15 on 2026-12-28, from 129: its frame, its legend and its figures. Its marks are Recharts',
     and come when there is something to draw. */
  chart: { code: `export { Chart } from "@sincpro/web-ui";`, budget: 20 },
} as const;
type App = keyof typeof APPS;

/** Never in a first load: each is hundreds of KB that most screens never show. */
const HEAVY = [
  "@svar-ui/",
  "@fullcalendar/",
  "@tiptap/",
  "prosemirror-",
  "@codemirror/",
  "@uiw/",
  "@xyflow/",
  "react-pdf",
  "pdfjs-dist",
  "recharts",
  "streamdown",
  "dompurify",
  "leaflet",
];

type Chunk = {
  type: "chunk";
  fileName: string;
  name: string;
  isEntry: boolean;
  imports: string[];
  code: string;
  modules: Record<string, { renderedLength: number }>;
  viteMetadata?: { importedCss: Set<string> };
};
type Asset = { type: "asset"; fileName: string; source: string | Uint8Array };

/** The application's code, as a virtual module: nothing on disk for Tailwind to scan. */
const entry = (code: string): Plugin => ({
  name: "bundle-test-entry",
  resolveId: (id) => (id === "app" ? "\0app" : null),
  load: (id) => (id === "\0app" ? code : null),
});

/** The package a module came from, by its last `node_modules/` segment; ours by its path. */
function packageOf(id: string): string {
  const at = id.lastIndexOf("node_modules/");
  if (at < 0) return "@sincpro/web-ui";
  const [scope = "", name = ""] = id.slice(at + "node_modules/".length).split("/");
  return scope.startsWith("@") ? `${scope}/${name}` : scope;
}

/* One build per application — built together they would share chunks, and the smallest
   would be measured with the others' code. */
async function buildApp(name: string, code: string) {
  const result = await build({
    configFile: false,
    logLevel: "silent",
    resolve: viteConfig.resolve,
    plugins: [react(), entry(code)],
    build: {
      write: false,
      minify: true,
      rollupOptions: {
        input: { [name]: "app" },
        preserveEntrySignatures: "exports-only",
        external: (id) => /^react(-dom)?($|\/)/.test(id),
      },
    },
  });
  const output = (Array.isArray(result) ? result : [result]).flatMap(
    (each) => (each as unknown as { output: (Chunk | Asset)[] }).output,
  );
  const chunks = output.filter((o): o is Chunk => o.type === "chunk");
  const assets = new Map(
    output.filter((o): o is Asset => o.type === "asset").map((a) => [a.fileName, a]),
  );
  /* The first load: the entry chunk and every chunk it imports statically, transitively. */
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const first = new Set<string>();
  const visit = (name: string) => {
    const chunk = byName.get(name);
    if (chunk === undefined || first.has(name)) return;
    first.add(name);
    chunk.imports.forEach(visit);
  };
  chunks.filter((c) => c.isEntry).forEach((c) => visit(c.fileName));
  return {
    firstLoad: [...first].map((name) => byName.get(name)!),
    lazy: chunks.filter((c) => !first.has(c.fileName)),
    cssOf: (chunk: Chunk) =>
      [...(chunk.viteMetadata?.importedCss ?? [])].map((name) => {
        const source = assets.get(name)?.source ?? "";
        return typeof source === "string" ? source : new TextDecoder().decode(source);
      }),
  };
}

const built = (async () => {
  const apps = {} as Record<App, Awaited<ReturnType<typeof buildApp>>>;
  for (const app of Object.keys(APPS) as App[])
    apps[app] = await buildApp(app, APPS[app].code);
  return apps;
})();

/* Five real builds: ~2 s on an idle machine, several times that while `make test` runs every
   story in Chrome beside it. The default 5 s timed out there. */
const BUILDS = 60_000;

test(
  "una aplicación carga primero sólo lo que usa: nada pesado, y cada una dentro de su presupuesto",
  async () => {
    const apps = await built;
    const report: string[] = [];
    for (const app of Object.keys(APPS) as App[]) {
      const load = apps[app].firstLoad;
      const gzip = load.reduce((sum, c) => sum + gzipSync(c.code).length, 0) / 1024;
      const heavy = [
        ...new Set(
          load.flatMap((c) =>
            Object.entries(c.modules)
              .filter(([, m]) => m.renderedLength > 0)
              .map(([id]) => packageOf(id)),
          ),
        ),
      ].filter((pkg) => HEAVY.some((h) => pkg.startsWith(h)));
      if (heavy.length > 0) report.push(`${app}: carga de entrada ${heavy.join(", ")}`);
      if (gzip > APPS[app].budget)
        report.push(`${app}: ${gzip.toFixed(1)} KB gzip, presupuesto ${APPS[app].budget} KB`);
    }
    assert.deepEqual(report, []);
  },
  BUILDS,
);

test(
  "la hoja de estilos de una librería viaja con el componente que la dibuja, no en la primera carga",
  async () => {
    const apps = await built;
    const VENDOR = /\.(wx-gantt|fc-[a-z-]+|react-flow|leaflet-[a-z-]+)\b/;
    for (const app of Object.keys(APPS) as App[]) {
      const first = apps[app].firstLoad.flatMap(apps[app].cssOf);
      assert.ok(
        first.every((css) => !VENDOR.test(css)),
        `${app}: la primera carga trae CSS de una librería`,
      );
    }
    /* And it is still there — with the component, in the list's lazy chunks. */
    const lazy = apps.list.lazy.flatMap(apps.list.cssOf).join("\n");
    assert.match(lazy, /\.wx-gantt\b/, "el CSS del Gantt no viaja con RecordGantt");
    assert.match(lazy, /\.fc-[a-z-]+/, "el CSS del calendario no viaja con RecordCalendar");
  },
  BUILDS,
);

test(
  "el mapa es opcional: un List no lleva Leaflet, RecordMap sí",
  async () => {
    const apps = await built;
    const listChunks = [...apps.list.firstLoad, ...apps.list.lazy];
    const listPkgs = [
      ...new Set(
        listChunks.flatMap((c) =>
          Object.entries(c.modules)
            .filter(([, m]) => m.renderedLength > 0)
            .map(([id]) => packageOf(id)),
        ),
      ),
    ];
    assert.ok(
      listPkgs.every((pkg) => !pkg.startsWith("leaflet")),
      `un List lleva Leaflet: ${listPkgs.filter((pkg) => pkg.startsWith("leaflet")).join(", ")}`,
    );
    const listCss = listChunks.flatMap(apps.list.cssOf).join("\n");
    assert.doesNotMatch(listCss, /\.leaflet-[a-z-]+/, "un List lleva el CSS de Leaflet");

    const map = await buildApp("map", `export { RecordMap } from "@sincpro/web-ui";`);
    const mapCss = [...map.firstLoad, ...map.lazy].flatMap(map.cssOf).join("\n");
    assert.match(mapCss, /\.leaflet-[a-z-]+/, "el CSS del mapa no viaja con RecordMap");
  },
  BUILDS,
);

test("leaflet es un peer opcional, no una dependencia del paquete", () => {
  const pkg = JSON.parse(readFileSync(join(SRC, "..", "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    peerDependenciesMeta?: { leaflet?: { optional?: boolean } };
  };
  assert.equal(pkg.dependencies?.leaflet, undefined);
  assert.equal(pkg.peerDependencies?.leaflet, "^1.9.4");
  assert.equal(pkg.peerDependenciesMeta?.leaflet?.optional, true);
});

test("una aplicación sin mapa se construye sin leaflet: sólo se nombra al cargarlo", () => {
  // A static import, or an `@import` in a stylesheet, is resolved for every application that
  // imports the package: without leaflet installed, its build failed even with no map.
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" });
  const naming = files
    .filter((path) => /\.(css|tsx?)$/.test(path) && !path.endsWith(".d.ts"))
    .filter((path) =>
      /^\s*(@import|import(?! type\b)[^(;]*?)\s*["']leaflet/m.test(
        readFileSync(join(SRC, path), "utf8"),
      ),
    );
  assert.deepEqual(naming, []);
});

test("ni su hoja de estilos: el servidor de desarrollo la busca aunque nadie dibuje un mapa", () => {
  // Inside an `import()` too: Vite keeps a stylesheet out of what it prepares, and then asks for
  // it by name. An application without leaflet did not open one screen (`vite dev`).
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" });
  const naming = files
    .filter((path) => /\.tsx?$/.test(path) && !path.endsWith(".d.ts"))
    .filter((path) =>
      /["']leaflet\/[^"']*\.css["']/.test(readFileSync(join(SRC, path), "utf8")),
    );
  assert.deepEqual(naming, []);

  /* The one carried here is the package's, but for the rules that name its pictures. */
  const rulesOf = (css: string) =>
    css
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("}")
      .filter((rule) => !rule.includes("url("))
      .map((rule) => rule.replace(/[\s;"']/g, "").toLowerCase());
  const theirs = readFileSync(
    join(SRC, "..", "node_modules/leaflet/dist/leaflet.css"),
    "utf8",
  );
  const ours = readFileSync(join(SRC, "components/map/leaflet.css"), "utf8");
  assert.deepEqual(rulesOf(ours), rulesOf(theirs));
});

test("tokens.css importa sólo las fuentes y Tailwind: el CSS de una librería lo importa su componente", () => {
  const tokens = readFileSync(join(SRC, "tokens.css"), "utf8");
  const imports = [...tokens.matchAll(/^@import\s+"([^"]+)"/gm)].map((m) => m[1] ?? "");
  assert.deepEqual(
    imports.filter((path) => !path.startsWith("@fontsource/") && path !== "tailwindcss"),
    [],
  );
});
