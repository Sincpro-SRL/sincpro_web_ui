import type { BulkField, Signature } from "@sincpro/web-ui";
import { parseAmount } from "@sincpro/web-ui";

/**
 * Context: what the process templates share — requests waiting for a signature, services with
 * their price, risks and visits. Invented: this repository is public, and a real customer's name
 * or amount never goes in a story.
 */

export type Request = {
  id: string;
  kind: string;
  by: string;
  about: string;
  amount: string;
  signatures: readonly Signature[];
};

export const ME = "Verónica Salas";

export const REQUESTS: readonly Request[] = [
  {
    id: "APR-0031",
    kind: "Compra",
    by: "Marco Tellería",
    about: "Dos impresoras térmicas para la sucursal norte",
    amount: "Bs. 3.560,00",
    signatures: [
      { id: "s1", by: "Carla Rojas", state: "signed", at: "2026-11-02" },
      { id: "s2", by: ME, state: "turn" },
      { id: "s3", by: "Gerencia", state: "waiting" },
    ],
  },
  {
    id: "APR-0032",
    kind: "Contrato",
    by: "Lucía Andrade",
    about: "Soporte anual de Clínica San Gabriel",
    amount: "Bs. 18.000,00",
    signatures: [{ id: "s1", by: ME, state: "turn" }],
  },
  {
    id: "APR-0033",
    kind: "Gasto",
    by: "Marco Tellería",
    about: "Viáticos de la instalación en Tarija",
    amount: "Bs. 940,00",
    signatures: [
      { id: "s1", by: ME, state: "turn" },
      { id: "s2", by: "Contabilidad", state: "waiting" },
    ],
  },
];

/** The signature of the one whose turn it is, and the turn handed on. A refusal hands nothing. */
export function signed(
  request: Request,
  state: "signed" | "refused",
  note?: string,
): readonly Signature[] {
  const at = request.signatures.findIndex((one) => one.state === "turn");
  return request.signatures.map((one, i) => {
    if (i === at) return { ...one, state, at: "2026-11-05", note };
    return i === at + 1 && state === "signed" ? { ...one, state: "turn" as const } : one;
  });
}

export type Service = { code: string; name: string; price: number };

export const SERVICES: readonly Service[] = [
  { code: "SRV-001", name: "Hora de consultoría", price: 350 },
  { code: "SRV-002", name: "Hora de desarrollo", price: 420 },
  { code: "SRV-003", name: "Capacitación presencial", price: 500 },
  { code: "SRV-004", name: "Soporte mensual básico", price: 390 },
];

const bs = (value: unknown) =>
  `Bs. ${Number(value).toLocaleString("es-BO", { minimumFractionDigits: 2 })}`;

export const SERVICE_FIELDS: readonly BulkField<Service>[] = [
  { id: "code", label: "Código", required: true, valueOf: (one) => one.code },
  { id: "name", label: "Servicio", required: true, valueOf: (one) => one.name },
  {
    id: "price",
    label: "Precio",
    aliases: ["PVP", "Precio unitario"],
    required: true,
    valueOf: (one) => one.price,
    format: bs,
    parse: (text) => {
      const value = parseAmount(text);
      if (value === null) return { error: "No es un número" };
      return value <= 0 ? { error: "Tiene que ser mayor que cero" } : { value };
    },
  },
];

/** What Excel leaves in the clipboard: a heading, a price with letters, one unchanged, one new. */
export const PASTED_PRICES = [
  "Código\tServicio\tPrecio",
  "SRV-001\tHora de consultoría\t380",
  "SRV-002\tHora de desarrollo\t450,00",
  "SRV-003\tCapacitación presencial\t5OO",
  "SRV-004\tSoporte mensual básico\t390",
  "SRV-009\tAuditoría interna ISO\t2.800",
].join("\n");

export type Risk = { id: string; name: string; likelihood: string; impact: string };

export const LIKELIHOOD = [
  { id: "3", label: "Alta" },
  { id: "2", label: "Media" },
  { id: "1", label: "Baja" },
];
export const IMPACT = [
  { id: "1", label: "Bajo" },
  { id: "2", label: "Medio" },
  { id: "3", label: "Alto" },
];

export const RISKS: readonly Risk[] = [
  { id: "R1", name: "R1 Fuga de credenciales", likelihood: "3", impact: "3" },
  { id: "R2", name: "R2 Caída del servidor", likelihood: "2", impact: "3" },
  { id: "R3", name: "R3 Pérdida de respaldos", likelihood: "2", impact: "3" },
  { id: "R4", name: "R4 Acceso sin retirar", likelihood: "2", impact: "2" },
  { id: "R5", name: "R5 Equipo extraviado", likelihood: "1", impact: "1" },
];

/** The level of a cell, nobody in it or somebody: likelihood times impact. */
export function riskTone(likelihood: string, impact: string) {
  const level = Number(likelihood) * Number(impact);
  return level >= 6 ? "bad" : level >= 3 ? "warn" : "good";
}
