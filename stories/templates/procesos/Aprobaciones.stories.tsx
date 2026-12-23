import type { ViewProps, ViewSpec } from "@sincpro/web-composer";
import {
  Field,
  List,
  Page,
  type Signature,
  Signatures,
  Tag,
  TextArea,
  useToast,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Stamp } from "lucide-react";
import { useEffect, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Workspace } from "../../support/composer";
import { type Request, REQUESTS, signed } from "../../support/erp-stages";

/**
 * Context: **una sola bandeja para todo lo que espera mi firma** — compras, contratos, gastos.
 * Quien aprueba no trabaja por módulo, trabaja por turno: lo que importa es qué le toca ahora.
 *
 * Se arma con piezas que ya existían (`List.Review`: una solicitud a la vez, con teclado) más
 * las firmas en orden (`Signatures`). El motivo está a la vista y «Rechazar» lo espera: pedirlo
 * después, en otra ventana, es como se termina escribiendo «.» para salir del paso. No hay
 * «¿estás seguro?»: se deshace desde el aviso.
 */
const meta: Meta = {
  tags: ["screen"],
  title: "5 · Plantillas/Procesos/Aprobaciones · lo que espera mi firma",
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj;

function Approvals({ api }: ViewProps) {
  const toast = useToast();
  const [answers, setAnswers] = useState<Readonly<Record<string, readonly Signature[]>>>({});
  const [reason, setReason] = useState("");
  useEffect(() => api.setTitle("Por aprobar"), [api]);

  const signaturesOf = (one: Request) => answers[one.id] ?? one.signatures;
  const waiting = REQUESTS.filter((one) => answers[one.id] === undefined).length;

  const answer = (one: Request, state: "signed" | "refused") => {
    const said = reason.trim();
    setAnswers((now) => ({
      ...now,
      [one.id]: signed(one, state, state === "refused" ? said : undefined),
    }));
    setReason("");
    toast.show({
      message:
        state === "signed" ? `Aprobaste ${one.id}.` : `Rechazaste ${one.id}: «${said}».`,
      tone: state === "signed" ? "good" : "warn",
      action: {
        label: "Deshacer",
        onSelect: () => {
          setAnswers(({ [one.id]: _gone, ...rest }) => rest);
          if (state === "refused") setReason(said);
        },
      },
    });
  };

  return (
    <List<Request> items={REQUESTS} keyOf={(one) => one.id} present="review">
      <List.Bar>
        <List.Identity title="Por aprobar" />
      </List.Bar>
      <List.Review<Request>
        titleOf={(one) => `${one.id} · ${one.kind}`}
        done={(one) => answers[one.id] !== undefined}
        fields={(one) => [
          { label: "Pide", value: one.by },
          { label: "Para qué", value: one.about },
          { label: "Monto", value: one.amount },
          { label: "Esperan mi firma", value: <Tag tone="warn">{waiting}</Tag> },
        ]}
        onIndexChange={() => setReason("")}
        aside={(one) => (
          <Page>
            <Signatures items={signaturesOf(one)} />
            <Field label="Motivo" hint="Hace falta para rechazar: lo lee quien pidió.">
              <TextArea value={reason} onChange={setReason} rows={3} />
            </Field>
          </Page>
        )}
        actions={(one) => [
          {
            id: "approve",
            label: "Aprobar",
            shortcut: "a",
            primary: true,
            onSelect: () => answer(one, "signed"),
          },
          {
            id: "refuse",
            label: "Rechazar",
            shortcut: "r",
            disabled: reason.trim() === "",
            onSelect: () => answer(one, "refused"),
          },
        ]}
      />
    </List>
  );
}

const VIEWS: readonly ViewSpec[] = [
  {
    domain: "aprobaciones",
    kind: "bandeja",
    title: () => "Por aprobar",
    icon: Stamp,
    load: async () => Approvals,
  },
];

/** Aprobar pasa a la siguiente; rechazar pide el motivo antes; las dos se deshacen. */
export const Bandeja: Story = {
  render: () => (
    <Workspace views={VIEWS} start={{ domain: "aprobaciones", kind: "bandeja" }} />
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const page = within(document.body);
    await expect(await c.findByText("APR-0031 · Compra")).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: /^Aprobar/ }));
    await expect(await c.findByText("APR-0032 · Contrato")).toBeVisible();
    /* Without a reason there is nothing to refuse with. */
    await expect(c.getByRole("button", { name: /^Rechazar/ })).toBeDisabled();
    await userEvent.type(c.getByRole("textbox", { name: /Motivo/ }), "Falta el anexo");
    await userEvent.click(c.getByRole("button", { name: /^Rechazar/ }));
    await expect(await c.findByText("APR-0033 · Gasto")).toBeVisible();
    await expect(c.getByRole("textbox", { name: /Motivo/ })).toHaveValue("");
    /* Undone, the request is back in the queue. */
    const undo = await page.findAllByRole("button", { name: "Deshacer" });
    await userEvent.click(undo[undo.length - 1]!);
    await waitFor(() => expect(c.getByText(/2 restantes/)).toBeVisible());
  },
};
