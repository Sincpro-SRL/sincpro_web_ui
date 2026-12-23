import { Matrix, Switch } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { IMPACT, LIKELIHOOD, type Risk, RISKS, riskTone } from "../../support/erp-stages";

const meta: Meta = {
  title: "3 · Componentes/Datos/Matriz · registros por dos valores",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Se parece al pivote y contesta otra cosa: el pivote PLIEGA N registros en una cifra; la matriz conserva los registros, y el lugar es el mensaje. Los ejes se dan, no salen de los datos: una celda de riesgo alto vacía tiene que verse.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/** Riesgos por probabilidad e impacto. El color es de la CELDA, esté quien esté adentro. */
export const Riesgos: Story = {
  render: function Render() {
    const [said, setSaid] = useState("");
    return (
      <div className="flex flex-col gap-2">
        <Matrix<Risk>
          label="Riesgos por probabilidad e impacto"
          corner="Probabilidad"
          rows={LIKELIHOOD}
          columns={IMPACT.map((one) => ({ ...one, label: `Impacto ${one.label}` }))}
          items={RISKS}
          keyOf={(r) => r.id}
          rowOf={(r) => r.likelihood}
          columnOf={(r) => r.impact}
          toneOf={riskTone}
          render={(r) => r.name}
          onOpen={(_row, _column, inside) => setSaid(inside.map((r) => r.id).join(", "))}
        />
        <output className="text-meta text-muted">{said}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: /^Media, Impacto Alto:/ }));
    await expect(c.getByText("R2, R3")).toBeVisible();
  },
};

type Grant = { module: string; role: string; on: boolean };
const MODULES = ["Facturas", "Pagos", "Bitácora"];
const ROLES = ["Contador", "Vendedor", "Auditor"];

/** Permisos: un registro por celda, y adentro un control. Cada interruptor se llama por su
 *  módulo y su rol, no «sí» nueve veces. */
export const Permisos: Story = {
  render: function Render() {
    const [grants, setGrants] = useState<Grant[]>(() =>
      MODULES.flatMap((module) =>
        ROLES.map((role) => ({ module, role, on: role === "Contador" })),
      ),
    );
    return (
      <Matrix<Grant>
        label="Permisos por módulo y rol"
        corner="Módulo"
        rows={MODULES.map((id) => ({ id, label: id }))}
        columns={ROLES.map((id) => ({ id, label: id }))}
        items={grants}
        keyOf={(g) => `${g.module}/${g.role}`}
        rowOf={(g) => g.module}
        columnOf={(g) => g.role}
        render={(g) => (
          <Switch
            label={`${g.module} · ${g.role}`}
            checked={g.on}
            onChange={(on) =>
              setGrants((all) => all.map((one) => (one === g ? { ...one, on } : one)))
            }
          />
        )}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const audit = c.getByRole("switch", { name: "Bitácora · Auditor" });
    await userEvent.click(audit);
    await expect(audit).toBeChecked();
  },
};
