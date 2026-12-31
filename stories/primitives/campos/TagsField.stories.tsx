import {
  Field,
  FormModeProvider,
  MatchedText,
  Tag,
  type TagOption,
  TagsField,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { CUSTOMER_CARDS, customerCard } from "../../support/erp-people";
import { CUSTOMER_CATEGORIES, INVOICE_LABELS } from "../../support/erp-tags";

/**
 * Context: **el many2many de un ERP**: las categorías de un cliente, las etiquetas de una
 * factura. Se lee como `Tags` y se edita en el mismo lugar: las fichas elegidas, con su × (o
 * Backspace sobre la ficha), y una entrada después de la última que agrega la siguiente.
 * Escribí unas letras y Enter agrega la primera que coincide; Backspace con la entrada vacía
 * quita la última. El valor es un `string[]` de ids, lo que guarda el backend.
 */
const meta: Meta = {
  title: "2 · Primitivas/Campos/Etiquetas múltiples",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "`TagsField`: fichas removibles (el `TagGroup` de React Aria) más un `ComboBox` de React Aria para agregar una más. Las elegidas no vuelven a ofrecerse; «Crear «…»» aparece sólo con `onCreate` y cuando lo escrito no nombra ninguna etiqueta. Dentro de `Field` toma su rótulo, ayuda y error; en modo lectura dibuja `Tags`.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

function Box({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex max-w-xl flex-col gap-4 rounded-box border border-line bg-surface p-4">
      {children}
    </div>
  );
}

/** **La ficha de un cliente.** Las categorías deciden la lista de precios y el crédito, así
 *  que se ven enteras: un multiselect cerrado las escondería detrás de «3 elegidas». Se puede
 *  crear una categoría nueva escribiéndola. */
export const FichaDeCliente: Story = {
  render: function Render() {
    const [options, setOptions] = useState<readonly TagOption[]>(CUSTOMER_CATEGORIES);
    const [categorias, setCategorias] = useState<string[]>([
      "cat-mayorista",
      "cat-credito30",
      "cat-retencion",
    ]);
    const [nombre, setNombre] = useState("Distribuidora Andina de Alimentos S.R.L.");
    return (
      <Box>
        <Field label="Cliente" required>
          <TextInput value={nombre} onChange={setNombre} />
        </Field>
        <Field label="NIT">
          <TextInput value="1023456027" onChange={() => {}} />
        </Field>
        <Field
          label="Categorías"
          hint="Deciden la lista de precios y las condiciones de crédito."
        >
          <TagsField
            value={categorias}
            onChange={setCategorias}
            options={options}
            onCreate={(label) => {
              const id = `cat-${label.toLowerCase().replace(/\s+/g, "-")}`;
              setOptions((now) => [...now, { value: id, label }]);
              return id;
            }}
          />
        </Field>
        <p className="text-micro text-muted tabular-nums">
          valor: {JSON.stringify(categorias)}
        </p>
      </Box>
    );
  },
  play: async ({ canvasElement }) => {
    const page = within(document.body);
    const field = within(canvasElement).getByRole("combobox", { name: "Categorías" });
    await userEvent.click(field);
    await userEvent.type(field, "Ferretero");
    /* No category is called that: it is said above the one thing left to do, create it. */
    const nobody = await page.findByRole("group", { name: "Nada coincide." });
    await userEvent.click(within(nobody).getByRole("option", { name: /«Ferretero»/ }));
    await expect(
      await within(canvasElement).findByText(/"cat-ferretero"/),
    ).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("listbox")).toBeNull());
  },
};

/** **Catálogo cerrado y con error.** Sin `onCreate` no hay «Crear»: las etiquetas de una
 *  factura las define contabilidad. El error va debajo, como en cualquier campo. */
export const CatalogoCerrado: Story = {
  render: function Render() {
    const [etiquetas, setEtiquetas] = useState<string[]>([]);
    return (
      <Box>
        <Field
          label="Etiquetas de la factura"
          error={etiquetas.length === 0 ? "Elegí al menos una etiqueta." : undefined}
        >
          <TagsField value={etiquetas} onChange={setEtiquetas} options={INVOICE_LABELS} />
        </Field>
      </Box>
    );
  },
  play: async ({ canvasElement }) => {
    const page = within(document.body);
    const field = within(canvasElement).getByRole("combobox");
    await userEvent.click(field);
    await userEvent.type(field, "ninguna así");
    /* No label is called that, and none can be created: the list says so and does not vanish. */
    const list = await page.findByRole("listbox");
    await expect(within(list).getByText("Nada coincide.")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(list).not.toBeInTheDocument());
  },
};

/** **Lectura.** La misma ficha en modo lectura: las categorías son `Tags`, con el tono de lo
 *  que significan; sin ninguna, dice «sin definir» en vez de dejar un hueco. */
export const Lectura: Story = {
  render: () => (
    <Box>
      <FormModeProvider value="read">
        <Field label="Categorías">
          <TagsField
            value={["cat-mayorista", "cat-exportacion", "cat-suspendido", "cat-vip"]}
            options={CUSTOMER_CATEGORIES}
          />
        </Field>
        <Field label="Etiquetas de la factura">
          <TagsField value={[]} options={INVOICE_LABELS} />
        </Field>
      </FormModeProvider>
    </Box>
  ),
};

/** **Deshabilitado.** Las fichas se leen pero no se quitan, y no hay entrada para agregar. */
export const Deshabilitado: Story = {
  render: () => (
    <Box>
      <Field label="Categorías" hint="Las define el área de créditos.">
        <TagsField
          value={["cat-mayorista", "cat-credito60"]}
          options={CUSTOMER_CATEGORIES}
          disabled
        />
      </Field>
    </Box>
  ),
};

const PRODUCTOS = Array.from({ length: 3000 }, (_, i) => ({
  value: `P-${i}`,
  label: `Producto ${i + 1}`,
  code: `SKU-${String(i).padStart(5, "0")}`,
}));

/** Lo busca el servidor: un many2many sobre tres mil productos. Con `onSearch` el campo no
 *  filtra lo que tiene: avisa lo que se escribe y ofrece lo que le contestan — acá, buscando
 *  por un código que la etiqueta no muestra. Los elegidos nunca vuelven como opción. */
export const LoBuscaElServidor: Story = {
  render: function Render() {
    const [elegidos, setElegidos] = useState<string[]>([]);
    const [opciones, setOpciones] = useState<TagOption[]>([]);
    const nombres = useRef(new Map<string, TagOption>());
    // The server is asked once the person stops typing, as a search box asks it: one answer
    // for «SKU-02500», never nine — and none landing while the next key is still being typed.
    const pendiente = useRef<number | undefined>(undefined);
    const buscar = (texto: string) => {
      window.clearTimeout(pendiente.current);
      pendiente.current = window.setTimeout(() => {
        const q = texto.trim().toLowerCase();
        const hallados = PRODUCTOS.filter(
          (p) => q === "" || `${p.label} ${p.code}`.toLowerCase().includes(q),
        )
          .slice(0, 10)
          .map(({ value, label, code }) => ({ value, label, haystack: code }));
        for (const o of hallados) nombres.current.set(o.value, o);
        setOpciones(hallados);
      }, 120);
    };
    useEffect(() => buscar(""), []);
    // The chosen ones go along for their labels; the field never offers them again.
    const conElegidos = [
      ...opciones,
      ...elegidos
        .filter((id) => !opciones.some((o) => o.value === id))
        .map((id) => nombres.current.get(id))
        .filter((o): o is TagOption => o !== undefined),
    ];
    return (
      <div className="max-w-xl">
        <Field label="Productos">
          <TagsField
            value={elegidos}
            onChange={setElegidos}
            options={conElegidos}
            onSearch={buscar}
          />
        </Field>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const campo = await canvas.findByRole("combobox", { name: "Productos" });
    await userEvent.click(campo);
    await waitFor(() => expect(page.getAllByRole("option").length).toBeGreaterThan(0));
    // Enter before the server answers: the list is still the one of before, and its first
    // product is not the one that was typed. Nothing is added until there is one that says it.
    await userEvent.type(campo, "Producto 777{Enter}");
    await expect(canvas.queryByRole("row")).toBeNull();
    const found = await page.findByRole("option", { name: "Producto 777" });
    await waitFor(() => expect(found).toHaveAttribute("data-focused", "true"));
    // Added, and the next one typed at once: what is typed is not lost while the list answers.
    // A code no label shows, but the option carries it (`haystack`): Enter takes it too.
    await userEvent.keyboard("{Enter}SKU-02500");
    await expect(await canvas.findByRole("row", { name: "Producto 777" })).toBeVisible();
    await waitFor(() =>
      expect(page.getByRole("option", { name: "Producto 2501" })).toHaveAttribute(
        "data-focused",
        "true",
      ),
    );
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByText("Producto 2501")).toBeVisible();
    // Chosen, it is not offered again.
    await userEvent.type(campo, "SKU-02500");
    await waitFor(() =>
      expect(page.queryByRole("option", { name: "Producto 2501" })).toBeNull(),
    );
    /* Close the list before the a11y check: while it is open React Aria hides the rest of
       the page (`aria-hidden`), and axe reads that state, not the page a person leaves. */
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(page.queryByRole("listbox")).toBeNull());
    /* And React Aria has given the page back: it un-hides on the next frame. */
    await waitFor(() =>
      expect(canvasElement.querySelector('div[aria-hidden="true"]')).toBeNull(),
    );
  },
};

/** **Lo que contesta tarde le gana a «Crear».** Con la lista todavía vacía, lo único que hay es
 *  crear lo escrito, y queda marcado. Cuando el servidor contesta que sí existe, la marca pasa a
 *  él: `Enter` agrega el que hay, y no un gemelo. */
export const LoQueContestaTarde: Story = {
  render: function Render() {
    const [puestas, setPuestas] = useState<string[]>([]);
    const [opciones, setOpciones] = useState<TagOption[]>([]);
    const [creadas, setCreadas] = useState(0);
    const [contestado, setContestado] = useState("nada");
    const contestar = (texto: string) => {
      setOpciones(texto === "" ? [] : [CLIENTES_QUE_HAY]);
      setContestado(`«${texto}»`);
    };
    // The chosen one goes along for its label: the search of nothing answers without it.
    const conElegida = puestas.includes(CLIENTES_QUE_HAY.value)
      ? [CLIENTES_QUE_HAY]
      : opciones;
    return (
      <Box>
        <Field label="Clientes">
          <TagsField
            value={puestas}
            onChange={setPuestas}
            options={conElegida}
            onSearch={(texto) => void window.setTimeout(() => contestar(texto), 250)}
            onCreate={(label) => {
              setCreadas((n) => n + 1);
              return label;
            }}
          />
        </Field>
        <p className="text-meta text-muted">creadas: {creadas}</p>
        <p className="text-meta text-muted">contestado: {contestado}</p>
      </Box>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    await userEvent.type(canvas.getByRole("combobox", { name: "Clientes" }), "San");
    const crear = await page.findByRole("option", { name: "Crear «San»" });
    await waitFor(() => expect(crear).toHaveAttribute("data-focused", "true"));
    await waitFor(() =>
      expect(page.getByRole("option", { name: "Clínica San Gabriel" })).toHaveAttribute(
        "data-focused",
        "true",
      ),
    );
    await userEvent.keyboard("{Enter}");
    await canvas.findByRole("row", { name: "Clínica San Gabriel" });
    await expect(canvas.getByText("creadas: 0")).toBeInTheDocument();
    // The search of nothing has answered too, and the one chosen keeps its name.
    await canvas.findByText("contestado: «»");
    await expect(canvas.getByRole("row", { name: "Clínica San Gabriel" })).toBeVisible();
  },
};
const CLIENTES_QUE_HAY: TagOption = { value: "c-1", label: "Clínica San Gabriel" };

/** The customers of a campaign: a face, a name and the NIT that tells two of them apart. */
const CLIENTES: TagOption[] = CUSTOMER_CARDS.map((c) => ({
  value: c.taxId,
  label: c.name,
  avatar: true,
  meta: `NIT ${c.taxId}`,
}));

/** **Clientes de una campaña, con su NIT.** Dos clientes se pueden llamar casi igual: en la
 *  lista cada uno lleva su NIT debajo del nombre (`meta`), y escribir el NIT también lo
 *  encuentra. La ficha elegida dice sólo el nombre — se reconoce por él, y un NIT en cada
 *  ficha volvería la tira una tabla. */
export const ConDatoQueDistingue: Story = {
  render: function Render() {
    const [clientes, setClientes] = useState<string[]>([]);
    return (
      <Box>
        <Field label="Clientes de la campaña">
          <TagsField value={clientes} onChange={setClientes} options={CLIENTES} />
        </Field>
        <p className="text-micro text-muted tabular-nums">
          valor: {JSON.stringify(clientes)}
        </p>
      </Box>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    const second = CLIENTES[1]!;
    const input = canvas.getByRole("combobox");
    await userEvent.click(input);
    /* The NIT is in the list, under the name. */
    const nit = await page.findByText(second.meta!);
    await waitFor(() => expect(nit).toBeVisible());
    /* Typing part of it finds the customer — and never offers to create a tag called that. */
    await userEvent.type(input, second.value.slice(0, 6));
    const option = await page.findByRole("option", { name: new RegExp(second.label) });
    await expect(option.querySelector("mark")).toHaveTextContent(second.value.slice(0, 6));
    await userEvent.keyboard("{Enter}");
    /* Added; and the chip is the name alone. */
    await expect(canvas.getByText(/^valor:/)).toHaveTextContent(second.value);
    /* The open list hides the rest from the accessibility tree: close it to read the chips. */
    await userEvent.keyboard("{Escape}");
    const chips = await canvas.findByRole("grid");
    await expect(chips).toHaveTextContent(second.label);
    await expect(chips).not.toHaveTextContent(second.value);
  },
};

/** **Una opción que no encaja en «cara + nombre + dato».** `renderOption` dibuja el contenido
 *  —acá el estado de la cuenta y la ciudad de cada cliente— y la fila sigue siendo del campo:
 *  flechas, Enter que agrega, la búsqueda por el nombre. Lo escrito se marca con
 *  `MatchedText`, como en las demás. */
export const OpcionPropia: Story = {
  render: function Render() {
    const [clientes, setClientes] = useState<string[]>([]);
    return (
      <Box>
        <Field label="Clientes a visitar">
          <TagsField
            value={clientes}
            onChange={setClientes}
            options={CLIENTES}
            renderOption={(option, { query }) => {
              const card = customerCard(option.value);
              return (
                <span className="flex min-w-0 items-center justify-between gap-2">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">
                      <MatchedText text={option.label} query={query} />
                    </span>
                    <span className="text-micro text-muted">{card?.city}</span>
                  </span>
                  {card === undefined ? null : (
                    <Tag tone={card.state.tone}>{card.state.label}</Tag>
                  )}
                </span>
              );
            }}
          />
        </Field>
      </Box>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(document.body);
    await userEvent.click(canvas.getByRole("combobox"));
    const late = CUSTOMER_CARDS.find((c) => c.state.label === "con deuda vencida")!;
    const option = await page.findByRole("option", { name: new RegExp(late.name) });
    await expect(option).toHaveTextContent("con deuda vencida");
    await userEvent.click(option);
    await userEvent.keyboard("{Escape}");
    await expect(await canvas.findByRole("grid")).toHaveTextContent(late.name);
  },
};
