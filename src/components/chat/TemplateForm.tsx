"use client";

import {
  fillTemplate,
  type TemplateBlock,
  templateVariables,
} from "@sincpro/web-ui/components/chat/blocks";
import { TemplateCard } from "@sincpro/web-ui/components/chat/TemplateCard";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Field, TextInput } from "@sincpro/web-ui/primitives/field/Field";
import { useState } from "react";

/* ==================================================================== *
 *  FILLING A TEMPLATE — the data on the left, the message on the right.
 *
 *  Context: sending a WhatsApp template is filling its `{{variables}}` —
 *  the customer's name, the amount, the date — and nobody fills a blank
 *  well without seeing where it lands. So the fields and the message as it
 *  will arrive sit side by side (stacked on a narrow surface), and the
 *  preview shows what is still missing as `{{2}}`, not as an empty gap.
 *
 *  It draws no modal of its own: the application puts it where it opens
 *  things — a composer view, a `Dialog` — from a composer action, and the
 *  action resolves with the block `onSubmit` hands back; the block lands in
 *  the draft, seen before it is sent (`ChatComposer.Draft`).
 * ==================================================================== */

export type TemplateFormProps = {
  /** The template with its `{{variables}}` unfilled. Its `values` start the fields. */
  template: TemplateBlock;
  /** What each variable is called: `{ "1": "Cliente", "2": "Monto" }`. Absent, `{{1}}`. */
  labels?: Readonly<Record<string, string>>;
  /** The filled block — `values` set — to add to the message. */
  onSubmit: (block: TemplateBlock) => void;
  onCancel?: () => void;
  /** The confirming button. «Agregar al mensaje» by default. */
  submitLabel?: string;
};

/** A message template being filled: its blanks on one side, the message as it will be read on
 *  the other. */
export function TemplateForm({
  template,
  labels,
  onSubmit,
  onCancel,
  submitLabel,
}: TemplateFormProps) {
  const copy = useUiCopy();
  const names = templateVariables(
    [typeof template.header === "string" ? template.header : "", template.body].join("\n"),
  );
  const [values, setValues] = useState<Record<string, string>>(() => ({
    ...template.values,
  }));
  const missing = names.filter((name) => (values[name] ?? "").trim() === "").length;
  const filled: TemplateBlock = {
    ...template,
    header:
      typeof template.header === "string"
        ? fillTemplate(template.header, values)
        : template.header,
    values,
  };

  return (
    <form
      data-ui="chat.template-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (missing === 0) onSubmit(filled);
      }}
      className="@container/template flex min-w-0 flex-col gap-4"
    >
      <div className="flex min-w-0 flex-col gap-4 @md/template:flex-row @md/template:items-start">
        <fieldset className="flex min-w-0 flex-1 flex-col gap-3">
          <legend className="mb-2 text-meta font-semibold text-ink">
            {copy.chat.templateFields}
          </legend>
          {names.map((name) => (
            <Field key={name} label={labels?.[name] ?? `{{${name}}}`} required>
              <TextInput
                value={values[name] ?? ""}
                onChange={(next) => setValues((current) => ({ ...current, [name]: next }))}
              />
            </Field>
          ))}
        </fieldset>
        <section
          aria-label={copy.chat.templatePreview}
          className="flex min-w-0 flex-1 flex-col gap-2 rounded-box bg-ground p-3"
        >
          <span className="text-micro font-medium text-muted">
            {copy.chat.templatePreview}
          </span>
          <TemplateCard block={filled} preview />
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {missing === 0 ? null : (
          <span role="status" className="mr-auto text-micro text-muted">
            {fillCopy(
              missing === 1 ? copy.chat.templateMissingOne : copy.chat.templateMissingMany,
              { count: String(missing) },
            )}
          </span>
        )}
        {onCancel === undefined ? null : (
          <Button role="ghost" onClick={onCancel}>
            {copy.chat.cancel}
          </Button>
        )}
        <Button role="primary" type="submit" disabled={missing > 0}>
          {submitLabel ?? copy.chat.addToMessage}
        </Button>
      </div>
    </form>
  );
}
