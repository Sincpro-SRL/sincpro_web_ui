import {
  ActionDock,
  Button,
  DataField,
  type DockAction,
  type DockGroup,
  Field,
  List,
  Pagination,
  Peek,
  Record,
  SearchBar,
  SearchField,
  TextInput,
  ViewStyleProvider,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Archive,
  Download,
  FileSpreadsheet,
  Mail,
  Plus,
  Printer,
  Upload,
  Users,
} from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { STAGES } from "../../support/erp";
import { ORDER_COUNTERS as COUNTERS } from "../../support/erp-lists";
import {
  FACETAS,
  filaDe,
  FILTROS,
  type Item,
  ITEMS,
  ORDENABLES,
  useLista,
} from "../lista/shared";
import { INVOICE, invoiceActions, REFERENCE } from "./shared";

const meta: Meta = {
  /* Screens a person works on: one primary action, and a second pass in dark (vitest). */
  tags: ["screen"],
  title: "4 · Vistas/Compartido/Acciones · la píldora",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Las acciones como DATOS (`DockAction`): qué se ve, qué espera en «Más», qué se deshace aparte — en un registro y sobre las filas elegidas de una lista.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/**
 * **La regla de qué se ve**, con las mismas acciones y lugar para 0, 1, 2 y 3 secundarias. La
 * principal siempre, dorada y última; las que deshacen, nunca al lado de ella; lo que está
 * guardado a propósito (`tucked`), en «Más» aunque haya lugar; y un «Más» de una sola acción no
 * se dibuja — se dibuja esa acción.
 */
export const LaReglaDeQueSeVe: Story = {
  name: "La regla de qué se ve",
  /* Four docks side by side, four primaries: a gallery, not a screen. */
  tags: ["!screen"],
  render: () => (
    <div className="flex flex-col items-start gap-4 p-6">
      {[0, 1, 2, 3].map((visible) => (
        <div key={visible} className="flex items-center gap-4">
          <span className="w-24 text-meta text-muted">{`${visible} visibles`}</span>
          <ActionDock
            placement="inline"
            visible={visible}
            label={`Con ${visible} visibles`}
            actions={invoiceActions(() => {})}
          />
        </div>
      ))}
    </div>
  ),
};

const VENTAS = [{ label: "Ventas", onClick: () => {} }, { label: "Pedidos" }];

/* The same orders list with its actions as data — drawn by the view style it is put in. */
function PedidosConAcciones({ crumbs = VENTAS }: { crumbs?: typeof VENTAS }) {
  const l = useLista();
  const nada = () => {};
  return (
    <div className="min-h-dvh bg-ground">
      <List<Item>
        items={ITEMS}
        keyOf={(d) => d.id}
        sortable={ORDENABLES}
        sort={l.sort}
        onSortChange={l.setSort}
        present={l.present}
        onPresentChange={l.setPresent}
        // Past the page: «Elegir los 187 que coinciden», in the bar or on the floating pill.
        selection={{ ...l.selection, matching: { total: 187, onSelect: nada } }}
        onOpen={nada}
        empty={{ sentence: "Todavía no hay pedidos." }}
      >
        <List.Bar>
          <List.Crumbs crumbs={crumbs} />
          <List.Identity
            title="Pedidos"
            description="cotizaciones, pedidos confirmados y lo que ya se facturó"
            counters={COUNTERS}
          />
          <List.Search>
            <SearchBar
              facets={FACETAS}
              criteria={l.criteria}
              onCriteriaChange={l.setCriteria}
              placeholder="buscar un pedido o un cliente…"
              filters={FILTROS}
            />
          </List.Search>
          <List.Dock
            label="Acciones de los pedidos"
            selectionLabel="Acciones de los elegidos"
            actions={[
              {
                id: "new",
                label: "Nueva cotización",
                icon: Plus,
                primary: true,
                onSelect: nada,
              },
              { id: "import", label: "Importar", icon: Upload, onSelect: nada },
              {
                id: "export",
                label: "Exportar",
                icon: Download,
                items: [
                  {
                    id: "export-xlsx",
                    label: "Excel (.xlsx)",
                    icon: FileSpreadsheet,
                    onSelect: nada,
                  },
                  { id: "export-csv", label: "CSV", onSelect: nada },
                ],
              },
            ]}
            selection={[
              /* Gold while rows are chosen: «Nueva cotización» goes quiet meanwhile. */
              { id: "send", label: "Enviar", icon: Mail, primary: true, onSelect: nada },
              {
                id: "print",
                label: "Imprimir",
                icon: Printer,
                items: [
                  { id: "print-quote", label: "Cotización", onSelect: nada },
                  { id: "print-order", label: "Pedido", onSelect: nada },
                ],
              },
              { id: "invoice", label: "Facturar juntos", onSelect: nada },
              {
                id: "archive",
                label: "Archivar",
                icon: Archive,
                danger: true,
                onSelect: nada,
              },
            ]}
          />
          <List.Pagination>
            <Pagination from={1} to={12} total={187} pageSize={80} onNext={nada} />
          </List.Pagination>
        </List.Bar>
        <List.Rows<Item> row={(d) => filaDe(d)} />
      </List>
    </div>
  );
}

/**
 * **Las acciones de una lista, en el estilo moderno** (`List.Dock`): UNA píldora flotando abajo
 * de la pantalla, al centro, como en el registro, con el nombre de la lista adelante — «Pedidos │
 * Importar · Exportar ▾ · Nueva cotización», la dorada última. Al elegir filas, la misma píldora
 * pasa a ser lo que se les hace: «2 elegidos ✕ │ Imprimir ▾ · ⋯ · Enviar».
 */
const COLEGIADO: DockGroup = {
  label: "Colegiado",
  status: { label: "Activo", tone: "good" },
};
const CUENTA: DockGroup = {
  label: "Cuenta de acceso",
  status: { label: "Congelada", tone: "bad" },
};
const DE_DOS_REGISTROS: DockAction[] = [
  { id: "observar", label: "Observar…", group: COLEGIADO },
  { id: "baja", label: "Dar de baja…", icon: Archive, danger: true, group: COLEGIADO },
  {
    id: "areas",
    label: "Delegar áreas",
    icon: Users,
    tucked: true,
    group: CUENTA,
  },
  {
    id: "clave",
    label: "Restablecer contraseña",
    icon: Mail,
    tucked: true,
    group: CUENTA,
  },
];

/** De quién es cada acción, de cuatro formas: secciones, columnas, entre paréntesis, submenús. */
export const DeQuienEsCadaAccion: Story = {
  render: () => (
    <div className="flex min-h-96 flex-wrap items-end justify-around gap-6 bg-ground p-8">
      {(["sections", "columns", "note", "submenus"] as const).map((grouping) => (
        <ActionDock
          key={grouping}
          label={grouping}
          placement="inline"
          visible={1}
          actions={DE_DOS_REGISTROS}
          grouping={grouping}
        />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const open = async (dock: string) => {
      const pill = within(canvas.getByRole("toolbar", { name: dock }));
      await userEvent.click(pill.getByRole("button", { name: /^Más/ }));
      return within(await page.findByRole("menu"));
    };
    const close = async () => {
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(page.queryByRole("menu")).toBeNull());
    };
    const sections = await open("sections");
    const account = within(sections.getByRole("group", { name: /^Cuenta de acceso/ }));
    const row = account.getByRole("menuitem", { name: "Delegar áreas" });
    const heading = account.getByText("Cuenta de acceso");
    await expect(row.getBoundingClientRect().left).toBeGreaterThan(
      heading.getBoundingClientRect().left,
    );
    await close();
    const columns = await open("columns");
    const topOf = (name: string) =>
      columns.getByRole("group", { name: new RegExp(`^${name}`) }).getBoundingClientRect()
        .top;
    if (window.innerWidth >= 640)
      await expect(topOf("Colegiado")).toBe(topOf("Cuenta de acceso"));
    await expect(columns.getByText("Congelada")).toBeInTheDocument();
    const title = columns.getByText("Cuenta de acceso");
    await expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
    await close();
    const note = await open("note");
    await expect(
      note.getByRole("menuitem", { name: "Delegar áreas (Cuenta de acceso)" }),
    ).toBeInTheDocument();
    await close();
    const submenus = await open("submenus");
    await expect(submenus.getAllByRole("menuitem")).toHaveLength(2);
    await userEvent.click(submenus.getByRole("menuitem", { name: "Cuenta de acceso" }));
    await expect(
      await page.findByRole("menuitem", { name: "Restablecer contraseña" }),
    ).toBeInTheDocument();
  },
};

/** Ninguna forma alcanza: la aplicación dibuja su propio «Más» con los mismos datos. */
export const UnMasPropio: Story = {
  render: function Render() {
    const [hecho, setHecho] = useState("");
    return (
      <div className="flex min-h-96 items-end justify-center gap-6 bg-ground p-8">
        <ActionDock
          placement="inline"
          visible={1}
          actions={DE_DOS_REGISTROS.map((one) => ({
            ...one,
            onSelect: () => setHecho(one.label),
          }))}
          grouping={({ sections, run }) => (
            <div className="flex flex-col gap-3">
              {sections.map((section) => (
                <section key={section.label} aria-label={section.label}>
                  <DataField label="Registro" value={section.label} />
                  {section.actions.map((action) => (
                    <Button
                      key={action.id}
                      role="ghost"
                      size="sm"
                      onClick={() => run(action)}
                    >
                      {action.label}
                    </Button>
                  ))}
                </section>
              ))}
            </div>
          )}
        />
        <output>{hecho}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: /^Más/ }));
    const panel = within(await page.findByRole("dialog", { name: /^Más/ }));
    const account = within(panel.getByRole("region", { name: "Cuenta de acceso" }));
    await userEvent.click(account.getByRole("button", { name: "Restablecer contraseña" }));
    await expect(canvas.getByText("Restablecer contraseña")).toBeInTheDocument();
    await waitFor(() => expect(page.queryByRole("dialog")).toBeNull());
  },
};

export const EnUnaLista: Story = {
  name: "En una lista · moderno",
  render: () => (
    <ViewStyleProvider value="modern">
      <PedidosConAcciones />
    </ViewStyleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pill = await canvas.findByRole("toolbar", { name: "Acciones de los pedidos" });
    await expect(
      within(pill).getByRole("button", { name: "Nueva cotización" }),
    ).toBeVisible();
    // It floats at the bottom, named by the list it acts on.
    await expect(pill.closest('[data-ui="dock"]')?.getAttribute("data-placement")).toBe(
      "bottom",
    );
    await expect(within(pill).getByText("Pedidos")).toBeVisible();
    await expect(
      canvas.queryByRole("toolbar", { name: "Acciones de los elegidos" }),
    ).toBeNull();

    const boxes = canvas.getAllByRole("checkbox", { name: /^Elegir S/ });
    await userEvent.click(boxes[0]!);
    const chosen = await canvas.findByRole("toolbar", { name: "Acciones de los elegidos" });
    await expect(within(chosen).getByText("elegido")).toBeVisible();
    await userEvent.click(boxes[1]!);
    await expect(within(chosen).getByText("elegidos")).toBeVisible();
    // ONE pill at the bottom: the chosen rows' takes the list's place.
    await expect(chosen.closest('[data-ui="dock"]')?.getAttribute("data-placement")).toBe(
      "bottom",
    );
    await expect(
      canvas.queryByRole("toolbar", { name: "Acciones de los pedidos" }),
    ).toBeNull();
    await expect(within(chosen).getByRole("button", { name: "Enviar" })).toBeVisible();
    await expect(
      within(chosen).getByRole("button", { name: /Elegir los 187 que coinciden/ }),
    ).toBeVisible();
    // The search stays in the bar while rows are chosen.
    await expect(canvas.getByRole("combobox", { name: "Buscar" })).toBeVisible();

    await userEvent.click(
      within(chosen).getByRole("button", { name: "Deshacer la selección" }),
    );
    await waitFor(() =>
      expect(canvas.queryByRole("toolbar", { name: "Acciones de los elegidos" })).toBeNull(),
    );
    await expect(
      canvas.getByRole("toolbar", { name: "Acciones de los pedidos" }),
    ).toBeVisible();
  },
};

/**
 * **Las mismas acciones, en el estilo tradicional**: los botones de la barra, como en Odoo — la
 * dorada primero, «⋯» con el resto —, y al elegir filas lo que se les hace ocupa el lugar del
 * buscador. El mismo código: sólo cambia el estilo que lo envuelve.
 */
export const EnUnaListaTradicional: Story = {
  name: "En una lista · tradicional",
  render: () => <PedidosConAcciones />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = await canvas.findByRole("toolbar", { name: "Acciones de los pedidos" });
    await expect(bar.getAttribute("data-ui")).toBe("dock.bare");
    await expect(canvasElement.querySelector('[data-ui="dock"]')).toBeNull();
    const boxes = canvas.getAllByRole("checkbox", { name: /^Elegir S/ });
    await userEvent.click(boxes[0]!);
    const chosen = await canvas.findByRole("toolbar", { name: "Acciones de los elegidos" });
    await expect(within(chosen).getByRole("button", { name: "Enviar" })).toBeVisible();
    await expect(canvasElement.querySelector('[data-ui="dock"]')).toBeNull();
    // The bar keeps saying how many, the way out and the rest that match (#65).
    await expect(
      canvas.getByRole("button", { name: /Elegir los 187 que coinciden/ }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Deshacer la selección" }));
    await waitFor(() =>
      expect(canvas.queryByRole("toolbar", { name: "Acciones de los elegidos" })).toBeNull(),
    );
  },
};

/**
 * **Una lista que cuelga de otra cosa, en el estilo moderno** (#68): las migas SON el encabezado,
 * como en un registro — «Ventas › Clientes › Distribuidora Andina S.R.L. › Pedidos» en una sola
 * línea, la última al tamaño del título y sin repetirlo debajo —, y el rango como la píldora del
 * paginador del registro. La segunda fila es cómo se mira el conjunto: de qué está hecha, el
 * buscador al centro, ordenar y las caras. Las acciones flotan abajo, en la píldora
 * con el nombre de la lista.
 */
export const MigasAnidadas: Story = {
  name: "Migas anidadas · moderno",
  render: () => (
    <ViewStyleProvider value="modern">
      <PedidosConAcciones
        crumbs={[
          { label: "Ventas", onClick: () => {} },
          { label: "Clientes", onClick: () => {} },
          { label: "Distribuidora Andina S.R.L.", onClick: () => {} },
          { label: "Pedidos" },
        ]}
      />
    </ViewStyleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trail = await canvas.findByRole("navigation", { name: /Pedidos/ });
    const here = within(trail).getByRole("link", { current: "page" });
    // Where I am, at the title's size — and the title is not said a second time.
    await expect(here.className).toMatch(/text-title/);
    await expect(canvas.getByRole("heading", { name: "Pedidos", level: 2 }).className).toBe(
      "sr-only",
    );
    // The whole trail on one line: the root and «here» share it.
    const root = within(trail).getByRole("link", { name: "Ventas" });
    const top = (el: Element) => el.getBoundingClientRect();
    await expect(Math.abs(top(root).bottom - top(here).bottom)).toBeLessThan(6);
    // What the list is made of, beside the search — the side the floating actions leave.
    const about = canvas.getByText(
      "cotizaciones, pedidos confirmados y lo que ya se facturó",
    );
    // The page range is the record's pager's pill.
    await expect(
      canvasElement.querySelector('[data-ui="pagination"]')?.getAttribute("data-look"),
    ).toBe("pill");
    // One row for how the set is looked at: what it is made of, the search, then sort.
    const search = canvas.getByRole("combobox", { name: "Buscar" });
    const sort = canvas.getByRole("button", { name: /Ordenar/ });
    const middle = (el: Element) => (top(el).top + top(el).bottom) / 2;
    await expect(Math.abs(middle(search) - middle(sort))).toBeLessThan(12);
    await expect(Math.abs(middle(search) - middle(about))).toBeLessThan(16);
    await expect(top(about).right).toBeLessThan(top(search).left);
    await expect(top(search).right).toBeLessThan(top(sort).left);
    // The actions float, named by the list.
    const pill = canvas.getByRole("toolbar", { name: "Acciones de los pedidos" });
    await expect(within(pill).getByText("Pedidos")).toBeVisible();
    await expect(top(search).top).toBeGreaterThan(top(here).bottom);
  },
};

/* A member of a professional association: the pill says where the record stands, and what
   saving will do. */
function Colegiado() {
  const [observado, setObservado] = useState(true);
  const [correo, setCorreo] = useState("ana.gutierrez@colegio.bo");
  const [guardado, setGuardado] = useState(correo);
  const [saving, setSaving] = useState(false);
  return (
    <div className="min-h-dvh bg-ground">
      <ViewStyleProvider value="modern">
        <Record
          identity={{ icon: Users, title: "Ana Gutiérrez", subtitle: "Matrícula 4.512" }}
          dirty={
            correo === guardado && !saving
              ? undefined
              : {
                  saving,
                  onDiscard: () => setCorreo(guardado),
                  onSave: () => {
                    setSaving(true);
                    setTimeout(() => {
                      setGuardado(correo);
                      setSaving(false);
                    }, 300);
                  },
                  detail: "Se le avisará al colegiado por correo",
                  ...(correo.includes("@") ? {} : { blocked: "Escribí un correo válido" }),
                }
          }
        >
          <Record.Rail>
            <Record.Crumbs
              crumbs={[
                { label: "Colegiados", onClick: () => {} },
                { label: "Ana Gutiérrez" },
              ]}
            />
            <Record.Dock
              label="Acciones del colegiado"
              moment={
                observado
                  ? {
                      text: "Colegiado observado",
                      detail: "Falta el certificado de antecedentes",
                      tone: "warn",
                    }
                  : { text: "Colegiado habilitado", tone: "good" }
              }
              actions={[
                {
                  id: "print",
                  label: "Imprimir credencial",
                  icon: Printer,
                  onSelect: () => {},
                },
                ...(observado
                  ? [
                      {
                        id: "lift",
                        label: "Levantar observación",
                        primary: true,
                        onSelect: () => setObservado(false),
                      },
                    ]
                  : []),
              ]}
            />
          </Record.Rail>
          <Record.Paper>
            <Field label="Correo">
              <TextInput value={correo} onChange={setCorreo} />
            </Field>
          </Record.Paper>
        </Record>
      </ViewStyleProvider>
    </div>
  );
}

/**
 * **La píldora dice el momento** (#96, `moment`). Antes de las acciones, dónde está el registro y por
 * qué — «Colegiado observado · falta el certificado» —, con el mismo aspecto en todas las
 * pantallas: un punto de su tono, la frase y la ayuda debajo. Con cambios dice «Cambios sin
 * guardar» y lo que hará guardar («se le avisará por correo»); si no se puede guardar, explica
 * por qué ahí mismo. Al guardar, «Guardado» un momento, y vuelve el estado — un solo lugar que
 * cambia, con una subida corta. Descartar va en rojo suave: se pierde lo escrito.
 */
export const ElMomento: Story = {
  render: () => <Colegiado />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pill = () => canvas.getByRole("toolbar", { name: "Acciones del colegiado" });
    await waitFor(() =>
      expect(
        within(pill()).getByText("Colegiado observado", {
          ignore: "[hidden], [role=status], script, style",
        }),
      ).toBeVisible(),
    );
    const correo = canvas.getByRole("textbox", { name: "Correo" });
    await userEvent.clear(correo);
    await userEvent.type(correo, "ana");
    await waitFor(() =>
      expect(
        canvas.getByText("Cambios sin guardar", {
          ignore: "[hidden], [role=status], script, style",
        }),
      ).toBeVisible(),
    );
    await expect(canvas.getByText("Escribí un correo válido")).toBeVisible();
    await expect(canvas.getByRole("button", { name: /Guardar/ })).toBeDisabled();
    await userEvent.type(correo, "@colegio.bo");
    await expect(canvas.getByText("Se le avisará al colegiado por correo")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /Guardar/ }));
    await waitFor(() =>
      expect(
        within(pill()).getByText("Guardado", {
          ignore: "[hidden], [role=status], script, style",
        }),
      ).toBeVisible(),
    );
    await waitFor(
      () =>
        expect(
          within(pill()).getByText("Colegiado observado", {
            ignore: "[hidden], [role=status], script, style",
          }),
        ).toBeVisible(),
      {
        timeout: 4000,
      },
    );
    await userEvent.click(canvas.getByRole("button", { name: "Levantar observación" }));
    await waitFor(() =>
      expect(
        within(pill()).getByText("Colegiado habilitado", {
          ignore: "[hidden], [role=status], script, style",
        }),
      ).toBeVisible(),
    );
  },
};

/* A long observation in a narrow pill: the sentence and its help are cut. */
const OBSERVACION_LARGA =
  "Debe presentar su título en provisión nacional legalizado y el certificado de antecedentes del colegio de origen";

function MomentoLargo({ angosto = false }: { angosto?: boolean }) {
  return (
    <div className={`mx-auto min-h-dvh bg-ground ${angosto ? "max-w-sm" : "max-w-3xl"}`}>
      <ViewStyleProvider value="modern">
        <Record
          identity={{ icon: Users, title: "Ana Gutiérrez", subtitle: "Matrícula 4.512" }}
        >
          <Record.Rail>
            <Record.Dock
              label="Acciones del colegiado"
              moment={{
                text: "Observado · portal congelado hasta que regularice su situación",
                detail: OBSERVACION_LARGA,
                tone: "bad",
              }}
              actions={[
                {
                  id: "lift",
                  label: "Levantar observación",
                  primary: true,
                  onSelect: () => {},
                },
              ]}
            />
          </Record.Rail>
          <Record.Paper>
            <Field label="Correo">
              <TextInput value="ana@colegio.bo" onChange={() => {}} />
            </Field>
          </Record.Paper>
        </Record>
      </ViewStyleProvider>
    </div>
  );
}

/**
 * **La frase cortada se lee entera** (#103). Al lado de los botones, la frase y su ayuda se
 * cortan antes que ellos; entonces la frase se vuelve un botón: al pasar el puntero o
 * llegar con el teclado un `Tooltip` dice las dos enteras, y tocarla lo deja abierto — en un
 * celular nada «pasa por encima». Si nada se corta, nada cambia: ni tooltip ni una parada más
 * del Tab.
 */
export const LaFraseCortada: Story = {
  render: () => <MomentoLargo />,
  play: async ({ canvasElement }) => {
    const frase = await waitFor(() => {
      const nodo = canvasElement.querySelector<HTMLElement>('[data-ui="dock.sentence"]');
      if (nodo === null || nodo.tagName !== "BUTTON")
        throw new Error("la frase aún no se cortó");
      return nodo;
    });
    // As wide as the text it was: in Safari up to 18 a button lets its lines out, and then nothing is cut.
    await expect(getComputedStyle(frase).alignItems).toBe("stretch");
    // A press pins it — what a phone does, where nothing hovers.
    await userEvent.click(frase);
    const tooltip = await waitFor(() => within(document.body).getByRole("tooltip"));
    await expect(tooltip).toHaveTextContent(OBSERVACION_LARGA);
    // A second press puts it away.
    await userEvent.click(frase);
    await waitFor(() => expect(within(document.body).queryByRole("tooltip")).toBeNull());
  },
};

/**
 * **En angosto la frase tiene su renglón.** En un teléfono o un panel la frase va arriba, entera,
 * y los botones debajo: al lado de ellos quedaba «Observ…», que no dice nada.
 */
export const LaFraseEnAngosto: Story = {
  render: () => <MomentoLargo angosto />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const frase = canvasElement.querySelector<HTMLElement>('[data-ui="dock.sentence"]')!;
    const boton = canvas.getByRole("button", { name: "Levantar observación" });
    await waitFor(() => expect(frase).toBeVisible());
    // Nothing is cut, so there is nothing to press to read it.
    await expect(frase.tagName).toBe("SPAN");
    await expect(frase.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      boton.getBoundingClientRect().top,
    );
  },
};

/* A sales team: the record's actions floating, and its orders as a collection whose rows are
   chosen and acted on. */
function EquipoConPedidos() {
  const l = useLista();
  const [query, setQuery] = useState("");
  const [goal, setGoal] = useState("250.000");
  const [kept, setKept] = useState("250.000");
  const [last, setLast] = useState("—");
  return (
    <div className="min-h-dvh bg-ground">
      <Record
        identity={{ icon: Users, title: "Corporativo · La Paz", subtitle: last }}
        dirty={
          goal === kept
            ? undefined
            : {
                changes: 1,
                saving: false,
                onDiscard: () => setGoal(kept),
                onSave: () => setKept(goal),
              }
        }
      >
        <Record.Rail>
          <Record.Crumbs
            crumbs={[
              { label: "Equipos", onClick: () => {} },
              { label: "Corporativo · La Paz" },
            ]}
          />
          <Record.Dock actions={invoiceActions(setLast)} label="Acciones del equipo" />
        </Record.Rail>
        <Record.Paper>
          <Field label="Meta del mes">
            <TextInput value={goal} onChange={setGoal} />
          </Field>
          <List<Item>
            embedded
            items={ITEMS}
            keyOf={(d) => d.id}
            selection={l.selection}
            onOpen={() => {}}
          >
            <List.Bar>
              <List.Search>
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder="Buscar un pedido…"
                />
              </List.Search>
              <List.Dock
                selectionLabel="Acciones de los pedidos elegidos"
                selection={[
                  {
                    id: "send",
                    label: "Enviar pedidos",
                    icon: Mail,
                    primary: true,
                    onSelect: () => {},
                  },
                  { id: "print", label: "Imprimir", icon: Printer, onSelect: () => {} },
                ]}
              />
            </List.Bar>
            <List.Rows<Item> row={filaDe} />
          </List>
        </Record.Paper>
      </Record>
    </div>
  );
}

/**
 * **Una colección dentro de un registro, en el estilo moderno** (#68): la pantalla tiene UNA
 * píldora. Al elegir pedidos, la suya toma el lugar de la del registro — «2 elegidos ✕ · Imprimir
 * · Enviar pedidos» donde estaba «Enviar · Imprimir · ⋯ · Registrar pago» — y al deshacer la
 * selección lo devuelve. Con cambios sin guardar el lugar es de Guardar / Descartar: lo que se
 * hace con los elegidos pasa a la línea de la colección.
 */
export const EnUnaColeccion: Story = {
  name: "En una colección · moderno",
  render: () => (
    <ViewStyleProvider value="modern">
      <EquipoConPedidos />
    </ViewStyleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const record = () => canvas.queryByRole("toolbar", { name: "Acciones del equipo" });
    const chosen = () =>
      canvas.queryByRole("toolbar", { name: "Acciones de los pedidos elegidos" });
    await waitFor(() => expect(record()).toBeVisible());

    const boxes = canvas.getAllByRole("checkbox", { name: /^Elegir S/ });
    await userEvent.click(boxes[0]!);
    await userEvent.click(boxes[1]!);
    // ONE pill: the chosen rows' took the record's place, in the record's band.
    await waitFor(() => expect(chosen()).toBeVisible());
    await expect(record()).toBeNull();
    await expect(canvasElement.querySelectorAll('[data-ui="dock"]').length).toBe(1);
    await expect(within(chosen()!).getByText("elegidos")).toBeVisible();

    // A change: Save / Discard keep the place; the chosen rows' actions go to the line.
    await userEvent.type(canvas.getByRole("textbox", { name: "Meta del mes" }), "0");
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: /Guardar/ })).toBeVisible(),
    );
    await expect(canvasElement.querySelectorAll('[data-ui="dock"]').length).toBe(1);
    await expect(chosen()!.getAttribute("data-ui")).toBe("dock.bare");
    await userEvent.click(canvas.getByRole("button", { name: /Descartar/ }));

    // Cleared, the place is the record's again.
    await waitFor(() => expect(chosen()?.getAttribute("data-ui")).not.toBe("dock.bare"));
    await userEvent.click(canvas.getByRole("button", { name: "Deshacer la selección" }));
    await waitFor(() => expect(record()).toBeVisible());
    await expect(chosen()).toBeNull();
  },
};

/**
 * **La misma colección, en el estilo tradicional**: las acciones del registro en su riel, y lo
 * que se hace con los pedidos elegidos en la línea de la colección, en lugar del buscador.
 */
export const EnUnaColeccionTradicional: Story = {
  name: "En una colección · tradicional",
  render: () => <EquipoConPedidos />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("toolbar", { name: "Acciones del equipo" });
    const boxes = canvas.getAllByRole("checkbox", { name: /^Elegir S/ });
    await userEvent.click(boxes[0]!);
    const chosen = await canvas.findByRole("toolbar", {
      name: "Acciones de los pedidos elegidos",
    });
    await expect(chosen.getAttribute("data-ui")).toBe("dock.bare");
    await expect(canvas.getByRole("toolbar", { name: "Acciones del equipo" })).toBeVisible();
    await expect(canvasElement.querySelector('[data-ui="dock"]')).toBeNull();
  },
};

/* An invoice previewed beside the list it came from: compact, no rail. */
function FacturaEnVistaPrevia() {
  const [reference, setReference] = useState(REFERENCE);
  const [kept, setKept] = useState(REFERENCE);
  const [last, setLast] = useState("—");
  return (
    <div className="relative h-dvh bg-ground">
      <Peek open title={INVOICE.number} subtitle={INVOICE.customer} onClose={() => {}}>
        <Record
          identity={{ title: INVOICE.number, tag: { label: "Publicada", tone: "info" } }}
          dirty={
            reference === kept
              ? undefined
              : {
                  changes: 1,
                  saving: false,
                  onDiscard: () => setReference(kept),
                  onSave: () => setKept(reference),
                }
          }
        >
          <Record.Rail>
            <Record.Dock actions={invoiceActions(setLast)} label="Acciones de la factura" />
            <Record.Status stages={STAGES} current="posted" />
          </Record.Rail>
          <Record.Paper>
            <Field label="Referencia del cliente">
              <TextInput value={reference} onChange={setReference} />
            </Field>
            <DataField label="Última acción" value={last} />
          </Record.Paper>
        </Record>
      </Peek>
    </div>
  );
}

/** In a preview the record's actions float at the bottom of the drawer, and a change there is
 *  saved there — in either style. */
async function previewKeepsItsActions(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const drawer = within(await canvas.findByRole("complementary"));
  const dock = await drawer.findByRole("toolbar", { name: "Acciones de la factura" });
  /* The drawer comes in with a fade: seen once it has. */
  await waitFor(() =>
    expect(within(dock).getByRole("button", { name: "Registrar pago" })).toBeVisible(),
  );
  await expect(dock.closest('[data-ui="dock"]')?.getAttribute("data-placement")).toBe(
    "bottom",
  );

  await userEvent.type(drawer.getByRole("textbox", { name: "Referencia del cliente" }), "-B");
  const save = await drawer.findByRole("button", { name: /Guardar/ });
  await expect(save).toBeVisible();
  await userEvent.click(save);
  await waitFor(() =>
    expect(drawer.getByRole("button", { name: "Registrar pago" })).toBeVisible(),
  );
}

/**
 * **Un registro en la vista previa** (#68): el cajón no tiene riel —las migas y el paginador son
 * de la lista que quedó detrás—, pero las acciones del registro no se van con él: flotan abajo,
 * en el cajón, y un cambio se guarda ahí mismo. Antes, en el estilo tradicional, la vista previa
 * se quedaba sin acciones y un campo editado no tenía cómo guardarse.
 */
export const EnUnaVistaPrevia: Story = {
  name: "En una vista previa · moderno",
  render: () => (
    <ViewStyleProvider value="modern">
      <FacturaEnVistaPrevia />
    </ViewStyleProvider>
  ),
  play: async ({ canvasElement }) => previewKeepsItsActions(canvasElement),
};

export const EnUnaVistaPreviaTradicional: Story = {
  name: "En una vista previa · tradicional",
  render: () => <FacturaEnVistaPrevia />,
  play: async ({ canvasElement }) => previewKeepsItsActions(canvasElement),
};
