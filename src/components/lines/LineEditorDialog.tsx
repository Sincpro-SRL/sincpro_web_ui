"use client";

import type { LineItemsProps } from "@sincpro/web-ui/components/lines/types";
import type { LineEditor } from "@sincpro/web-ui/components/lines/useLineEditor";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Dialog } from "@sincpro/web-ui/primitives/dialog/Dialog";
import { Trash2 } from "lucide-react";
import { useId } from "react";

/** The whole line as a form, in a dialog: a bottom sheet on a phone. */
export function LineEditorDialog<T>({
  line: { session, isOpen, write, submit, close },
  editor,
  context,
  labelOf,
  onRemove,
}: {
  line: LineEditor<T>;
  editor: NonNullable<LineItemsProps<T>["editor"]>;
  context: LineItemsProps<T>["context"];
  labelOf: (line: T) => string;
  /** Without it the line cannot be taken away. A new one has nothing to take. */
  onRemove: ((id: string) => void) | undefined;
}) {
  const copy = useUiCopy();
  const formId = useId();
  if (session === null) return null;
  const { id, draft, tried } = session;

  return (
    <Dialog
      open={isOpen}
      width="sm"
      title={id === null ? copy.lineItems.newLine : copy.lines.edit}
      context={context}
      subtitle={id === null ? undefined : labelOf(draft)}
      onClose={close}
      footer={
        <>
          {id === null || onRemove === undefined ? null : (
            /* Apart, at the other end from «Listo»: removing is not the way the form is
               meant to close. */
            <span className="mr-auto">
              <IconButton
                icon={Trash2}
                label={copy.lines.remove}
                tone="danger"
                onClick={() => {
                  close();
                  onRemove(id);
                }}
              />
            </span>
          )}
          <Button role="ghost" size="sm" onClick={close}>
            {copy.dialog.cancel}
          </Button>
          <Button role="primary" size="sm" type="submit" form={formId}>
            {copy.lines.done}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          /* For React the window is inside the form that opened it: this is not its submit. */
          event.stopPropagation();
          event.preventDefault();
          submit();
        }}
        className="flex flex-col gap-3"
      >
        {editor(draft, write, { tried, isNew: id === null })}
      </form>
    </Dialog>
  );
}
