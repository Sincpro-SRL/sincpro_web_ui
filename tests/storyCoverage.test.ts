import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import * as pkg from "@sincpro/web-ui";
import { test } from "vitest";

/**
 * Context: Storybook is the catalogue — if a component is public and nobody can see it there,
 * nobody knows it exists, and the next person writes a second one. So every exported
 * component is drawn in some story, or it is a building block that is seen INSIDE a composite
 * and listed below with where. A piece that nobody draws and nothing composes is either
 * missing a story or should not be public.
 *
 * The list is a contract too: an entry that gets its own story, or stops being exported,
 * must leave the list — a stale excuse is how the list grows forever.
 */
const SHOWN_THROUGH: Readonly<Record<string, string>> = {
  SortMenu: "the list bar — 4 · Vistas/Lista",
  CriteriaChips: "SearchBar — 3 · Componentes/Búsqueda/Barra, filtros y agrupador",
  CheckMark:
    "the cuts panel and GroupingLevels — 3 · Componentes/Búsqueda/Barra, filtros y agrupador",
  JsonEditor: "CriteriaBuilder and FilterBuilder",
  FieldMark:
    "every field FieldPath offers, and the CriteriaBuilder chips — 3 · Componentes/Búsqueda/Campo",
  SelectionTree:
    "the rules of FilterBuilder and CriteriaBuilder — 3 · Componentes/Búsqueda/Filtro a medida",
  RuleValue:
    "the value of each rule — 3 · Componentes/Búsqueda/Filtro a medida · Elegir registros",
  RowActions: "DataTable rows — 3 · Componentes/Datos/Tabla",
  RowActionButtons:
    "the end of List's rows — 4 · Vistas/Lista/Presentaciones · Acciones de fila en todas",
  RecordLink: "the rows of Listing — 4 · Vistas/Lista",
  PivotExplorer: "List.Pivot fields — 4 · Vistas/Lista/Análisis · Pivote explorado",
  ChartExplorer:
    "List.Chart — 4 · Vistas/Lista/Análisis · Gráfico, and FrameView — 3 · Componentes/Datos/Marco · Gráfico",
  AxisLevels:
    "the axes of PivotExplorer and ChartExplorer — 4 · Vistas/Lista/Análisis · Gráfico",
  TimelineToolbar: "RecordTimeline and RecordGantt — 3 · Componentes/Tiempo",
  BoardColumns: "List.Board stages — 4 · Vistas/Lista/Presentaciones · Tablero por etapas",
  RecordRibbon: "Record.Ribbon — 4 · Vistas/Registro/Completo · Archivado",
  RecordAudit:
    "Record.Audit — 4 · Vistas/Registro/Completo · Archivado, 5 · Plantillas/Registros/Factura completa",
  FieldLayoutProvider: "Sheet — the two layouts of a form",
  FieldBoundary:
    "draws nothing: EditableTable, DataTable and LineItems wrap themselves — 3 · Componentes/Datos/Tabla editable",
  ReadValue: "the read mode of every control — Fechas · Lectura, Elecciones · Lectura",
  Popover: "DatePicker, ComboBox and PopoverTrigger",
  RangeCalendar: "DateRangePicker — 2 · Primitivas/Campos/Fechas",
  RecordSkeleton: "Record.Skeleton — 4 · Vistas/Compartido/Estados · Cargando",
  DirtyActions: "Record's `dirty` — 5 · Plantillas · Factura (edit a field)",
  DockMessage: "the pill's sentence — 4 · Vistas/Compartido/Acciones · El momento",
  AssistLabel:
    "AssistSuggestion, AssistPending and ChangeReview — 3 · Componentes/Ayuda/Asistente",
  AssistSourceLink:
    "AssistSuggestion, ChangeReview and AssistMark — 3 · Componentes/Ayuda/Asistente",
  SearchEntry:
    "Sidebar's and TopBar's `search` — 3 · Componentes/Shell/Barra lateral · Como cromo, En el teléfono",
  Lightbox: "Gallery's full size — 3 · Componentes/Archivos/Galería · Tamaño completo",
  SidebarToggle:
    "TopBar draws it first inside a frame with a sidebar — 3 · Componentes/Shell/Barra lateral · En el teléfono",
  EmojiPicker:
    "ChatComposer and MessageComposer — 3 · Componentes/Actividad/Chat · conversación, Con formato",
  MessageQuote:
    "a reply in ChatThread and Activity — 3 · Componentes/Actividad/Chat · conversación",
  MessageReactions:
    "under each message in ChatThread and Activity — 3 · Componentes/Actividad/Chat · conversación",
  MessageBlocks:
    "MessageView.Bubble draws a message's blocks — 3 · Componentes/Actividad/Chat · mensajes, bloques y API · Con bloques",
  MessageBlockView:
    "each block of MessageBlocks, the registry's or the system's — 3 · Componentes/Actividad/Chat · mensajes, bloques y API · Bloque y fila propios",
  EditingScope:
    "ChatThread, Activity and ThreadPanel give one to their rows — 3 · Componentes/Actividad/Chat · mensajes, bloques y API · Gestionar",
  TemplateCard:
    "a template block in a message, and TemplateForm's preview — 3 · Componentes/Actividad/Chat · mensajes, bloques y API · Plantillas tipo WhatsApp",
  ChatScope:
    "ChatThread, Activity and ThreadPanel merge their props with it — 3 · Componentes/Actividad/Avisos, conversación e historial · Chatter completo",
};

const ROOT = join(import.meta.dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : /\.(tsx|mdx)$/.test(entry.name) ? [path] : [];
  });
}

const stories = files(join(ROOT, "stories"))
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

/* `<` too: a generic component is written `<List<Cliente>`. */
const drawn = (name: string) => new RegExp(`<${name}(?:[\\s>/.<]|$)`, "m").test(stories);

const components = Object.entries(pkg)
  .filter(
    ([name, value]) =>
      /^[A-Z][a-z]/.test(name) &&
      (typeof value === "function" ||
        (typeof value === "object" && value !== null && "$$typeof" in value)),
  )
  .map(([name]) => name);

test("every public component is drawn in a story, or listed with where it is seen", () => {
  const unseen = components.filter((name) => !drawn(name) && !(name in SHOWN_THROUGH));
  assert.deepEqual(unseen, [], "write a story for these, or stop exporting them");
});

test("the list of building blocks has no stale entries", () => {
  const stale = Object.keys(SHOWN_THROUGH).filter(
    (name) => !components.includes(name) || drawn(name),
  );
  assert.deepEqual(stale, [], "these have their own story now, or are no longer public");
});
