"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import type { Tone } from "@sincpro/web-ui/foundations/types";
import { CircleAlert, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Something to look at before going on, and where it is. */
export type FormProblem = {
  id: string;
  /** The field, by the name the person sees: «Fecha de vencimiento». */
  label?: string;
  message: ReactNode;
  /** `bad` stops the save, `warn` does not. */
  tone?: Extract<Tone, "bad" | "warn" | "info">;
  /** Goes there: scrolls, opens the tab, puts the cursor (`goToField`). Without it the sentence
   *  is only read — what is wrong is of the whole record. */
  onOpen?: () => void;
};

const MARK = {
  bad: { icon: CircleAlert, tone: "text-bad" },
  warn: { icon: TriangleAlert, tone: "text-warn" },
  info: { icon: Info, tone: "text-info" },
} as const;
const ORDER = ["bad", "warn", "info"] as const;

/* ==================================================================== *
 *  WHAT HAS TO BE CORRECTED, TOGETHER.
 *
 *  Context: a refused save marks every field where it is — and in a record of six sections the
 *  one that is wrong is under the fold, in another tab, on line 34. «No se pudo guardar» with
 *  nothing red in sight is a dead end. This says all of them once, above the form, the ones that
 *  stop the save first, and each one takes the person to its field.
 *
 *  It does not replace the sentence under the field (`Field error`): that one is read while
 *  correcting. What is wrong is the application's —the server's answer—, never worked out here.
 * ==================================================================== */
/** What has to be corrected in a form, together: each problem takes one to its field. */
export function FormProblems({
  items,
  title,
}: {
  items: readonly FormProblem[];
  /** «No se pudo guardar». By default, how many there are to correct. */
  title?: string;
}) {
  const copy = useUiCopy();
  const words = copy.formProblems;
  if (items.length === 0) return null;
  const sorted = ORDER.flatMap((tone) => items.filter((one) => (one.tone ?? "bad") === tone));
  const worst = sorted[0]?.tone ?? "bad";
  return (
    <section
      /* It appears as the answer to a press: it is said at once. */
      role="alert"
      data-ui="form-problems"
      data-tone={worst}
      className={`flex min-w-0 flex-col gap-1.5 rounded-box border px-3 py-2.5 ${
        worst === "bad"
          ? "border-bad/40 bg-bad/8"
          : worst === "warn"
            ? "border-warn/40 bg-warn/10"
            : "border-info/40 bg-info/8"
      }`}
    >
      <p className="text-meta font-medium text-ink">
        {title ??
          fillCopy(items.length === 1 ? words.one : words.many, {
            count: numberFormat(copy.locale).format(items.length),
          })}
      </p>
      <ul className="flex min-w-0 flex-col gap-0.5">
        {sorted.map((problem) => {
          const { icon: Icon, tone } = MARK[problem.tone ?? "bad"];
          const said = (
            <>
              <Icon
                aria-hidden
                strokeWidth={2}
                className={`mt-0.5 size-(--size-icon-sm) shrink-0 ${tone}`}
              />
              <span className="min-w-0">
                {problem.label === undefined ? null : (
                  <span
                    className={`font-medium ${
                      problem.onOpen === undefined ? "" : "underline underline-offset-2"
                    }`}
                  >
                    {problem.label}
                  </span>
                )}
                {problem.label === undefined ? null : ": "}
                {problem.message}
              </span>
            </>
          );
          return (
            <li key={problem.id} className="text-meta text-ink">
              {problem.onOpen === undefined ? (
                <span className="flex min-w-0 items-start gap-2 px-1.5 py-1">{said}</span>
              ) : (
                <button
                  type="button"
                  onClick={problem.onOpen}
                  className="flex w-full min-w-0 items-start gap-2 rounded-control px-1.5 py-1 text-left hover:bg-ink/6 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {said}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
