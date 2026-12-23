import {
  AppFrame,
  Button,
  ChatThread,
  Disclosure,
  Empty,
  Field,
  FormGroup,
  FormSection,
  FormStyleProvider,
  NavigationTree,
  Page,
  Record,
  Select,
  SetupCard,
  Sheet,
  Sidebar,
  SystrayButton,
  type TabItem,
  Tabs,
  TabsPanel,
  TabsScope,
  TextInput,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Bell, FileCheck2, History, Settings, UserPlus } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import {
  COMPANY,
  COMPANY_BRAND,
  COMPANY_NAV,
  type CompanySettings,
  CURRENCIES,
  INVOICE_CHANNEL,
  ME,
  MY_ACCOUNT,
} from "../../support/erp-settings";

/**
 * The settings of a company — a page of SECTIONS, not a record's faces.
 *
 * Context: what a back office's «Ajustes» is made of, put together with the system's pieces
 * (#97): the column with the person at its foot — a button that opens the account, the theme
 * as one row, the bell beside it —; the page's sections as underlined tabs with a word
 * («Beta»), a hairline between what you configure and what you read, and the page's own action
 * on the strip's line; the company's data as a settings form — titles over the cards, the row
 * label | control — whose floating pill SAYS what is pending and what saving will do (#96); and
 * the electronic invoice to turn on as a `SetupCard`: why, the one action, and how the channel
 * will look once it is on.
 *
 * Built ONLY from the public API: no className, no style (tests/templates.test.ts).
 */
const meta: Meta = {
  /* Screens a person works on: one primary action, and a second pass in dark (vitest). */
  tags: ["screen"],
  title: "5 · Plantillas/Ajustes/Configuración de la empresa",
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj;

const SECTIONS: readonly TabItem[] = [
  { id: "empresa", label: "Empresa", icon: Settings, group: "configurar" },
  {
    id: "factura",
    label: "Factura electrónica",
    icon: FileCheck2,
    badge: "Beta",
    group: "configurar",
  },
  { id: "actividad", label: "Actividad", icon: History, group: "leer" },
];

const FIELDS = Object.keys(COMPANY) as (keyof CompanySettings)[];

function Company() {
  const [saved, setSaved] = useState(COMPANY);
  const [company, setCompany] = useState(COMPANY);
  const [saving, setSaving] = useState(false);
  const changes = FIELDS.filter((key) => company[key] !== saved[key]).length;
  const set = (key: keyof CompanySettings) => (value: string) =>
    setCompany((now) => ({ ...now, [key]: value }));
  const changed = (key: keyof CompanySettings) => company[key] !== saved[key];
  const save = () => {
    setSaving(true);
    setTimeout(() => {
      setSaved(company);
      setSaving(false);
    }, 300);
  };
  return (
    <FormStyleProvider value="settings">
      <Record
        identity={{ title: "Datos de la empresa" }}
        placement="page"
        dirty={
          changes === 0 && !saving
            ? undefined
            : {
                onSave: save,
                onDiscard: () => setCompany(saved),
                saving,
                changes,
                /* What saving will do, said by the screen — not fixed copy. */
                detail:
                  company.nit === saved.nit
                    ? "Se aplica a las facturas que se emitan desde ahora"
                    : "Cambiar el NIT vuelve a registrar la empresa en Impuestos",
                ...(company.email.includes("@")
                  ? {}
                  : { blocked: "Escribí el correo de facturación" }),
              }
        }
      >
        <Record.Paper layout="horizontal">
          <FormSection title="La empresa" hint="Cómo aparece en las facturas y los correos.">
            <Field label="Razón social" required changed={changed("name")}>
              <TextInput value={company.name} onChange={set("name")} />
            </Field>
            <Field label="NIT" required changed={changed("nit")}>
              <TextInput value={company.nit} onChange={set("nit")} />
            </Field>
          </FormSection>
          <FormSection title="Contacto" hint="Adonde llegan las respuestas de los clientes.">
            <Field
              label="Correo de facturación"
              hint="Las facturas salen de esta dirección."
              required
              changed={changed("email")}
            >
              <TextInput value={company.email} onChange={set("email")} />
            </Field>
            <Field label="Teléfono" optional changed={changed("phone")}>
              <TextInput value={company.phone} onChange={set("phone")} />
            </Field>
          </FormSection>
          <FormSection title="Facturas">
            <Field label="Moneda" changed={changed("currency")}>
              <Select
                value={company.currency}
                options={CURRENCIES}
                onChange={set("currency")}
              />
            </Field>
            <Field
              label="Leyenda al pie"
              hint="Una línea al final de cada factura."
              optional
              changed={changed("invoiceNote")}
            >
              <TextInput value={company.invoiceNote} onChange={set("invoiceNote")} />
            </Field>
          </FormSection>
        </Record.Paper>
      </Record>
    </FormStyleProvider>
  );
}

function Settings_() {
  const [section, setSection] = useState("empresa");
  const [last, setLast] = useState<string | null>(null);
  return (
    <AppFrame
      sidebar={
        <Sidebar
          brand={COMPANY_BRAND}
          user={ME}
          search={{ onSearch: () => setLast("buscar") }}
          actions={MY_ACCOUNT}
          onAction={setLast}
          theme
          bell={<SystrayButton icon={Bell} label="Avisos" count={2} tone="warn" />}
        >
          <NavigationTree items={COMPANY_NAV} current="ajustes" />
        </Sidebar>
      }
    >
      <TabsScope>
        <Tabs
          look="underline"
          label="Secciones de los ajustes"
          tabs={SECTIONS}
          current={section}
          onSelect={setSection}
          end={
            <Button icon={UserPlus} onClick={() => setLast("invitar")}>
              Invitar usuario
            </Button>
          }
        />
        <TabsPanel id={section}>
          {section === "empresa" ? (
            <Company />
          ) : section === "factura" ? (
            <Page>
              <SetupCard
                step={{ index: 1, total: 2, label: "Conectar Impuestos Nacionales" }}
                title="Facturá sin salir de la venta."
                action={
                  <Button
                    role="primary"
                    icon={FileCheck2}
                    onClick={() => setLast("conectar")}
                  >
                    Conectar con Impuestos
                  </Button>
                }
                preview={<ChatThread messages={INVOICE_CHANNEL} label="Canal #facturacion" />}
                caption="Cuando Impuestos observa una factura, el asistente encuentra la causa y deja lista la corrección para que la apruebes."
              >
                <p>
                  Cada venta confirmada se factura sola con el código de control de Impuestos,
                  y la factura le llega al cliente por correo.
                </p>
                <p>
                  Lo que Impuestos observe aparece en el canal de facturación, con la
                  corrección preparada. Nada se envía sin tu aprobación.
                </p>
              </SetupCard>
            </Page>
          ) : (
            <Page>
              <Empty
                title="Todavía no hay actividad"
                sentence="Los cambios a los ajustes aparecen aquí, con quién los hizo y cuándo."
                icon={History}
              />
            </Page>
          )}
        </TabsPanel>
      </TabsScope>
      {last === null ? null : <span hidden>{last}</span>}
    </AppFrame>
  );
}

/**
 * **Los ajustes de una empresa.** Una página de secciones: «Empresa», «Factura electrónica
 * (Beta)» | «Actividad». Cambiá el NIT: la píldora dice «1 cambio sin guardar» y lo que hará
 * guardar; borrá el correo: dice por qué no se puede. La persona, abajo, abre su cuenta.
 */
export const ConfiguracionDeLaEmpresa: Story = {
  render: () => <Settings_ />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("tablist", { name: "Secciones de los ajustes" }),
    ).toBeVisible();
    // The section titles sit above their cards.
    await expect(canvas.getByRole("heading", { name: "La empresa" })).toBeVisible();
    const nit = canvas.getByRole("textbox", { name: /NIT/ });
    await userEvent.type(nit, "1");
    await waitFor(() =>
      expect(
        canvas.getByText("1 cambio sin guardar", {
          ignore: "[hidden], [role=status], script, style",
        }),
      ).toBeVisible(),
    );
    await expect(
      canvas.getByText("Cambiar el NIT vuelve a registrar la empresa en Impuestos"),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /Descartar/ }));
    await waitFor(() =>
      expect(
        canvas.queryByText("1 cambio sin guardar", {
          ignore: "[hidden], [role=status], script, style",
        }),
      ).toBeNull(),
    );
    // The electronic invoice: the reason, one action, the channel as it will be.
    await userEvent.click(canvas.getByRole("tab", { name: /Factura electrónica/ }));
    const setup = canvas.getByRole("region", { name: "Facturá sin salir de la venta." });
    await expect(within(setup).getByText(/Paso 1 de 2/)).toBeVisible();
    await expect(
      within(setup).getByRole("log", { name: "Canal #facturacion" }),
    ).toBeVisible();
    await expect(within(setup).getAllByRole("button", { name: /Conectar/ })).toHaveLength(1);
  },
};

/**
 * A section that holds sections: a person's two records on one page. The outer one is a heading
 * over them — its status, its action —, never one more card around their cards.
 */
export const UnaSeccionDeSecciones: Story = {
  render: () => (
    <FormStyleProvider value="settings">
      <Page>
        <FormSection
          title="Contacto"
          status={{ label: "Activo", tone: "good" }}
          actions={
            <Button size="sm" role="ghost">
              Editar
            </Button>
          }
        >
          <FormSection title="Datos personales">
            <Field label="Nombre">
              <TextInput value="María Fernanda" />
            </Field>
            <Field label="Documento">
              <TextInput value="4821930" />
            </Field>
          </FormSection>
          <FormSection title="Cómo ubicarla">
            <Field label="Teléfono">
              <TextInput value="71234560" />
            </Field>
          </FormSection>
        </FormSection>
      </Page>
    </FormStyleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cardOf = (name: string) =>
      canvas
        .getByRole("heading", { name })
        .closest("section")!
        .querySelector("[data-ui='form.card']")!;
    await expect(getComputedStyle(cardOf("Contacto")).borderTopWidth).toBe("0px");
    await expect(getComputedStyle(cardOf("Datos personales")).borderTopWidth).toBe("1px");
  },
};

/** The same in «sections»: the group inside a card has no box, and the index names the card. */
export const UnaSeccionDeSeccionesConIndice: Story = {
  render: () => (
    <FormStyleProvider value="sections">
      <Sheet>
        <FormSection title="Contacto">
          <FormSection title="Datos personales">
            <Field label="Nombre">
              <TextInput value="María Fernanda" />
            </Field>
          </FormSection>
        </FormSection>
        <FormSection title="Facturación">
          <Field label="NIT">
            <TextInput value="4821930" />
          </Field>
        </FormSection>
      </Sheet>
    </FormStyleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sectionOf = (name: string) =>
      canvas.getByRole("heading", { name }).closest("section")!;
    await expect(getComputedStyle(sectionOf("Contacto")).borderTopWidth).toBe("1px");
    await expect(getComputedStyle(sectionOf("Datos personales")).borderTopWidth).toBe("0px");
    const index = within(await canvas.findByRole("navigation"));
    await expect(index.getByText("Contacto")).toBeVisible();
    await expect(index.getByText("Facturación")).toBeVisible();
    await expect(index.queryByText("Datos personales")).toBeNull();
  },
};

/** What is folded in a form of cards is one more card: no hairlines of its own between them. */
export const UnaSeccionPlegadaEsUnaTarjeta: Story = {
  render: () => (
    <FormStyleProvider value="sections">
      <Page>
        <FormSection title="Contacto">
          <Field label="Teléfono">
            <TextInput value="71234560" />
          </Field>
        </FormSection>
        <Disclosure title="Formación" detail="Sin título">
          <Field label="N.º de título">
            <TextInput value="" />
          </Field>
        </Disclosure>
        <Disclosure title="Cuotas anteriores">Ninguna</Disclosure>
      </Page>
    </FormStyleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const boxOf = (element: Element) => {
      const { borderLeftWidth, borderTopLeftRadius } = getComputedStyle(element);
      return [borderLeftWidth, borderTopLeftRadius];
    };
    const contacto = canvas.getByRole("heading", { name: "Contacto" }).closest("section")!;
    const formacion = canvas
      .getByRole("button", { name: /Formación/ })
      .closest("[data-rac]:not(button)")!;
    await expect(boxOf(formacion)).toEqual(boxOf(contacto));
  },
};

/** Two things in one page: each group's name holds its sections, in the page and in the index. */
export const GruposDeSecciones: Story = {
  render: () => (
    <FormStyleProvider value="sections">
      <Sheet>
        <FormGroup title="Socio" status={{ label: "Activo", tone: "good" }}>
          <FormSection title="Datos personales">
            <Field label="Nombre">
              <TextInput value="María Fernanda" />
            </Field>
          </FormSection>
          <FormSection title="Contacto">
            <Field label="Teléfono">
              <TextInput value="71234560" />
            </Field>
          </FormSection>
        </FormGroup>
        <FormGroup title="Cuotas y pagos" columns={2}>
          <FormSection title="Cuotas">Dos pendientes</FormSection>
          <FormSection title="Pagos">Uno en revisión</FormSection>
        </FormGroup>
      </Sheet>
    </FormStyleProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2, name: "Socio" })).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 3, name: "Contacto" })).toBeVisible();
    const index = within(await canvas.findByRole("navigation"));
    const at = (name: string) => index.getByRole("link", { name });
    const start = (element: Element) => parseFloat(getComputedStyle(element).paddingLeft);
    await expect(start(at("Contacto"))).toBeGreaterThan(start(at("Socio")));
    const boxOf = (name: string) =>
      canvas.getByRole("heading", { name }).closest("section")!.getBoundingClientRect();
    await expect(boxOf("Pagos").top).toBe(boxOf("Cuotas").top);
  },
};
