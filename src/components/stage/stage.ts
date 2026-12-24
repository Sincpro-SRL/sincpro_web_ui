import type { Tone } from "@sincpro/web-ui/foundations/types";
import type { ReactNode } from "react";

/** One thing a record needs before its next stage. */
export type Requirement = {
  id: string;
  /** What is needed, as a person says it: «Factura emitida», «Contrato firmado». */
  label: ReactNode;
  done: boolean;
  /** What helps to answer it: when it is due, who has it, the document that answered it. */
  detail?: ReactNode;
  /** What answers it, drawn only while it is pending: a button, a link to the field. */
  action?: ReactNode;
  /** Pending, but it does not hold the record back. */
  optional?: boolean;
};

/** How far a stage is: what holds it back, over what it asks for. Optional ones do not count. */
export function requirementsLeft(items: readonly Requirement[]): {
  left: number;
  total: number;
} {
  const asked = items.filter((one) => one.optional !== true);
  return { left: asked.filter((one) => !one.done).length, total: asked.length };
}

/**
 * The documents of a step that fit in `max`, in their order. The one on screen is always among
 * them: past `max` it takes the last place, because a trail that hides where the person stands
 * does not say where they are.
 */
export function documentsShown<Document extends { id: string }>(
  documents: readonly Document[],
  current: string | undefined,
  max: number,
): readonly Document[] {
  const first = documents.slice(0, max);
  const here = documents.find((one) => one.id === current);
  if (here === undefined || first.includes(here)) return first;
  return [...first.slice(0, -1), here];
}

export type SignatureState = "signed" | "refused" | "turn" | "waiting";

/** One signature of an approval. */
export type Signature = {
  id: string;
  /** Who signs: a person or a role. */
  by: string;
  state: SignatureState;
  /** When it was signed or refused. */
  at?: Date | string;
  /** Why it was refused, or what the person wrote. */
  note?: ReactNode;
};

export const SIGNATURE_TONE: Readonly<Record<SignatureState, Tone>> = {
  signed: "good",
  refused: "bad",
  turn: "warn",
  waiting: "neutral",
};
