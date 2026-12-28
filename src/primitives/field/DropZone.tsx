"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { type FormMode, useFieldIds, useFormMode } from "@sincpro/web-ui/foundations/form";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { type CameraMode, useCameraWay } from "@sincpro/web-ui/primitives/field/camera";
import {
  type CameraOptions,
  FileOnItsWay,
  FileRefusal,
  HeldFile,
  type LeftOut,
  LeftOutNote,
  type MicrophoneOptions,
  ZoneCapture,
  ZoneWays,
} from "@sincpro/web-ui/primitives/field/DropZoneParts";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import { useZoneCapture } from "@sincpro/web-ui/primitives/field/useZoneCapture";
import { useCanRecord } from "@sincpro/web-ui/primitives/field/voiceRecording";
import { type ReactNode, useState } from "react";
import { type DropItem, DropZone as AriaDropZone } from "react-aria-components";

type DropZoneCommon = {
  /** The browser's `accept` list: extensions and MIME types, comma-separated
   *  (`".pdf,application/pdf"`). */
  accept?: string;
  label?: string;
  busy?: boolean;
  /** 0 to 100, same scale as `ProgressBar`. */
  progress?: number;
  /** The file on its way (`busy`), or the one the zone holds. With an `error` it is the refused
   *  one, which is not held: a file held beside a refusal is said with `value`. */
  fileName?: string;
  /** Under its name: how much of it went, its size, «listo para enviar». */
  fileDetail?: string;
  /** The file it holds drawn another way — a `FileValue`, with its picture and its download —
   *  in place of the name. */
  value?: ReactNode;
  /** `sm` is one line, for a form with several files. `md` (the default) is the open box. */
  size?: "sm" | "md";
  error?: string | null;
  /** Offers the camera too: a `photo` (what `true` means), a `video`, or `both`; or how, with
   *  which one first and how long a video may be. */
  camera?: boolean | CameraMode | CameraOptions;
  /** Offers the microphone too: a voice note recorded here, heard before it is used; or how
   *  long it may be. */
  microphone?: boolean | MicrophoneOptions;
  /** Takes the file back: «Cancelar» while it is on its way, «Quitar» once the zone holds it.
   *  With neither there is nothing to cancel, and no button. */
  onCancel?: () => void;
  /** After a refusal of the file itself — its type, its size —: back to choosing, «Probá con
   *  otro». The same file again is `onSendAgain`. */
  onChooseAnother?: () => void;
  /** After a failure that was not the file's — the network —: the SAME file again. */
  onSendAgain?: () => void;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  /** Forces the mode. By default it inherits the form's: in read mode it draws the
   *  file's name. */
  mode?: FormMode;
};

export type DropZoneProps = DropZoneCommon &
  (
    | { multiple?: false; onFile: (file: File) => void }
    | {
        multiple: true;
        /** Every file of one drop, paste or choice, in their order. */
        onFiles: (files: File[]) => void;
        /** At most this many per batch; the rest are left out, and the zone says so. */
        max?: number;
      }
  );

/** `".pdf, application/pdf"` as the list the file dialog takes. */
const fileTypesOf = (accept: string | undefined): string[] | undefined =>
  accept
    ?.split(",")
    .map((type) => type.trim())
    .filter((type) => type !== "");

/** `camera` as it was asked for — `true`, a mode, or how —, with its mode always said. */
function cameraOptionsOf(
  camera: DropZoneProps["camera"],
): CameraOptions & { mode: CameraMode } {
  if (typeof camera === "object") return { ...camera, mode: camera.mode ?? "photo" };
  return { mode: typeof camera === "string" ? camera : "photo" };
}

/** The files of a drop. A dragged folder or a piece of text is not one. */
async function filesOf(items: readonly DropItem[], takesMany: boolean): Promise<File[]> {
  const files: File[] = [];
  for (const item of items) {
    if (item.kind !== "file") continue;
    files.push(await item.getFile());
    if (!takesMany) break;
  }
  return files;
}

/**
 * Drop a file, or pick one. Progress is a real bar; failure is a sentence.
 *
 * This is the control. Where it lives —a `Dialog`, a wizard step— is the
 * consumer's. Putting a dashed box on top of a list was the product drawing
 * the control in the wrong place, not the absence of a control.
 *
 * Context: the zone is React Aria's `DropZone` and the button its `FileTrigger`.
 * Dragging is a mouse gesture, so the zone is never the only way in: the
 * «choose file» button opens the system's file dialog from the keyboard, and the
 * zone itself takes a paste (Ctrl/⌘+V of a copied file) and announces a drop to
 * a screen reader. While a file uploads the zone refuses another one — a second
 * drop in the middle of an upload replaces nothing and confuses everything.
 *
 * `accept` filters the file dialog. A drop is NOT filtered: the browser does not
 * say a dragged file's extension until it lands, and a drop that silently does
 * nothing reads as a broken zone. The file reaches `onFile`, and the consumer
 * answers with `error` when it cannot read it.
 *
 * ── One file, or several ─────────────────────────────────────────────
 *
 * `multiple` takes every file of a drop or of the dialog in ONE call to `onFiles` —
 * a gallery gets its thirty photos as one batch, not thirty events. Listing what
 * was chosen, with its thumbnails and per-file removal, is `Attachments`, which
 * draws this zone: the zone takes files, it does not keep them. `max` caps the
 * batch: the first `max` go through and the zone SAYS how many were left out — a
 * silent cut is a photo nobody knows is missing.
 *
 * ── The file it holds ────────────────────────────────────────────────
 *
 * Chosen and not on its way — the sheet of an import, a proof that leaves with the form —, the
 * zone SAYS which one it holds and offers to change it or take it back. It used to go on asking
 * for a file: who had just chosen one could not tell whether it was taken, nor which, and an
 * application drew the name, the size and «Quitar» by hand over it.
 *
 * ── The camera ───────────────────────────────────────────────────────
 *
 * `camera` offers «Tomar foto» beside «Elegir archivo». On a phone it is the phone's own camera —
 * its focus, its flash, nothing this page could do better —; on a desk or a tablet on a stand,
 * whose file dialog offers none, it opens IN the zone (`CameraCapture`): not in a window, because
 * a form is often in one already. Each photo goes the way a chosen file goes. A browser that
 * gives no camera draws no button. `microphone` is the same for a voice note (`VoiceCapture`).
 */
export function DropZone(props: DropZoneProps) {
  const {
    accept,
    label,
    busy = false,
    progress = 0,
    fileName,
    fileDetail,
    value,
    size = "md",
    error = null,
    camera = false,
    microphone = false,
    onCancel,
    onChooseAnother,
    onSendAgain,
  } = props;
  const copy = useUiCopy();
  const { id, labelledBy, describedBy, invalid } = useFieldIds(props);
  /* How many the last batch left out, said under the zone until the next batch. */
  const [leftOut, setLeftOut] = useState<LeftOut | null>(null);
  const cameraWay = useCameraWay(camera !== false);
  const hasMicrophone = useCanRecord() && microphone !== false;
  const isRead = useFormMode(props.mode) === "read";
  const capture = useZoneCapture(busy || isRead);
  if (isRead) return <ReadValue value={value ?? fileName ?? null} />;

  const takesMany = props.multiple === true;
  /* Several files are listed by whoever keeps them (`Attachments`): only one is held here. And a
     name beside a refusal is the refused file's, never the one it holds: that is `value`. */
  const held = value ?? (error ? null : fileName) ?? null;
  const isHolding = !takesMany && !busy && held !== null;
  const isInLine = !busy && (isHolding || size === "sm");
  const sentence = label ?? (takesMany ? copy.field.dropMany : copy.field.drop);

  function take(files: readonly File[]) {
    const [first] = files;
    if (first === undefined) return;
    if (props.multiple !== true) {
      props.onFile(first);
      return;
    }
    const taken = files.slice(0, props.max);
    setLeftOut(
      taken.length < files.length ? { taken: taken.length, total: files.length } : null,
    );
    props.onFiles(taken);
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {capture.device !== null ? (
        <ZoneCapture
          device={capture.device}
          camera={cameraOptionsOf(camera)}
          microphone={typeof microphone === "object" ? microphone : {}}
          staysOpen={takesMany}
          onClose={capture.close}
          onCapture={(file) => take([file])}
        />
      ) : (
        <AriaDropZone
          aria-label={labelledBy === undefined ? sentence : undefined}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          /* On paper, the file it holds; an empty zone is only a place to drop one. */
          data-print={isHolding ? undefined : "none"}
          isDisabled={busy}
          getDropOperation={() => (busy ? "cancel" : "copy")}
          onDrop={(event) => {
            if (!busy) void filesOf(event.items, takesMany).then(take);
          }}
          className={({ isDropTarget, isFocusVisible }) =>
            mergeClasses(
              "flex rounded-box border transition-colors duration-(--duration-instant) outline-primary outline-offset-2",
              isInLine
                ? "min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2"
                : "flex-col items-center gap-3 px-4 text-center",
              !isInLine && (size === "sm" ? "py-3" : "py-6"),
              isDropTarget
                ? "border-primary bg-primary/8 forced-colors:border-[Highlight]"
                : invalid
                  ? "border-danger bg-surface"
                  : "border-line-strong bg-surface",
              isFocusVisible ? "outline-2" : "outline-0",
            )
          }
        >
          {isHolding ? (
            (value ?? <HeldFile name={fileName} detail={fileDetail} />)
          ) : (
            <p className={`text-body text-muted ${isInLine ? "min-w-0 flex-1" : ""}`}>
              {sentence}
            </p>
          )}
          {busy ? (
            <FileOnItsWay
              name={fileName}
              detail={fileDetail}
              progress={progress}
              onCancel={onCancel}
            />
          ) : (
            <ZoneWays
              id={id}
              labelledBy={labelledBy}
              isInLine={isInLine}
              isHolding={isHolding}
              takesMany={takesMany}
              acceptedFileTypes={fileTypesOf(accept)}
              cameraWay={cameraWay}
              camera={cameraOptionsOf(camera)}
              hasMicrophone={hasMicrophone}
              capture={capture}
              onFiles={take}
              onRemove={onCancel}
            />
          )}
        </AriaDropZone>
      )}
      <LeftOutNote leftOut={leftOut} />
      {error === null ? null : (
        <FileRefusal
          sentence={error}
          onSendAgain={onSendAgain}
          onChooseAnother={onChooseAnother}
        />
      )}
    </div>
  );
}
