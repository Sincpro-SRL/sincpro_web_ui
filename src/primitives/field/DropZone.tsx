"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useFieldIds } from "@sincpro/web-ui/foundations/form";
import { type FormMode, useFormMode } from "@sincpro/web-ui/foundations/form";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { buttonClasses } from "@sincpro/web-ui/primitives/button/classes";
import { type CameraMode, useCameraWay } from "@sincpro/web-ui/primitives/field/camera";
import type { CameraCaptureProps } from "@sincpro/web-ui/primitives/field/CameraCapture";
import { ReadValue } from "@sincpro/web-ui/primitives/field/Field";
import type { VoiceCaptureProps } from "@sincpro/web-ui/primitives/field/VoiceCapture";
import { useCanRecord } from "@sincpro/web-ui/primitives/field/voiceRecording";
import { Failed } from "@sincpro/web-ui/primitives/notice/Notice";
import { ProgressBar } from "@sincpro/web-ui/primitives/value/ProgressBar";
import { Camera, FileText, Mic } from "lucide-react";
import { type ReactNode, Suspense, useEffect, useId, useRef, useState } from "react";
import {
  Button as AriaButton,
  type DropItem,
  DropZone as AriaDropZone,
  FileTrigger,
} from "react-aria-components";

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

/** The camera is its own chunk: most zones never open one. */
const CameraCapture = lazyComponent(() =>
  import("@sincpro/web-ui/primitives/field/CameraCapture").then((one) => one.CameraCapture),
);
/** So is the microphone. */
const VoiceCapture = lazyComponent(() =>
  import("@sincpro/web-ui/primitives/field/VoiceCapture").then((one) => one.VoiceCapture),
);

/** How the camera of a zone is used — `CameraCapture`'s own. */
export type CameraOptions = Pick<CameraCaptureProps, "mode" | "facing" | "maxSeconds">;
/** How its microphone is — `VoiceCapture`'s own. */
export type MicrophoneOptions = Pick<VoiceCaptureProps, "maxSeconds">;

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

export function DropZone(props: DropZoneProps) {
  const {
    accept,
    label,
    busy = false,
    progress,
    fileName,
    fileDetail,
    value,
    size = "md",
    error,
    camera = false,
    microphone = false,
    onCancel,
    onChooseAnother,
    onSendAgain,
    id: ownId,
    describedBy: ownDescribedBy,
    invalid: ownInvalid,
    mode,
  } = props;
  const copy = useUiCopy();
  /* How many the last batch left out, said under the zone until the next batch. */
  const [leftOut, setLeftOut] = useState<{ taken: number; of: number } | null>(null);
  const { id, labelledBy, describedBy, invalid } = useFieldIds({
    id: ownId,
    describedBy: ownDescribedBy,
    invalid: ownInvalid,
  });
  const wordId = useId();
  const cameraWay = useCameraWay(camera !== false);
  const hears = useCanRecord() && microphone !== false;
  /** What is open in the zone's place. */
  const [taking, setTaking] = useState<"camera" | "microphone" | null>(null);
  const cameraDoor = useRef<HTMLButtonElement>(null);
  const microphoneDoor = useRef<HTMLButtonElement>(null);
  const opened = useRef<"camera" | "microphone" | null>(null);
  /* Closed, the focus goes back to the button that opened it. */
  useEffect(() => {
    const before = opened.current;
    opened.current = taking;
    if (before === null || taking !== null) return;
    const door = before === "camera" ? cameraDoor : microphoneDoor;
    const frame = requestAnimationFrame(() => door.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [taking]);
  const readMode = useFormMode(mode) === "read";
  /* Closed for good: the light must not come on again by itself when the form is edited later or
     the file finished going up. */
  if (taking !== null && (busy || readMode)) setTaking(null);
  if (readMode) return <ReadValue value={value ?? fileName ?? null} />;

  const many = props.multiple === true;
  /* Several files are listed by whoever keeps them (`Attachments`): only one is held here. */
  /* A name beside a refusal is the refused file's, never the one it holds: that is `value`. */
  const held = value ?? (error ? null : fileName) ?? null;
  const holds = !many && !busy && held !== null;
  const inLine = !busy && (holds || size === "sm");
  const sentence = label ?? (many ? copy.field.dropMany : copy.field.drop);
  const types = accept
    ?.split(",")
    .map((t) => t.trim())
    .filter((t) => t !== "");

  function take(files: readonly File[]) {
    if (files.length === 0) return;
    if (props.multiple !== true) {
      props.onFile(files[0] as File);
      return;
    }
    const max = props.max;
    const taken = max === undefined ? files : files.slice(0, max);
    setLeftOut(
      taken.length < files.length ? { taken: taken.length, of: files.length } : null,
    );
    props.onFiles([...taken]);
  }

  async function onDrop(items: readonly DropItem[]) {
    if (busy) return;
    const files: File[] = [];
    for (const item of items) {
      if (item.kind !== "file") continue;
      files.push(await item.getFile());
      if (!many) break;
    }
    take(files);
  }

  const options: CameraOptions =
    typeof camera === "object"
      ? camera
      : { mode: camera === "video" || camera === "both" ? camera : "photo" };
  const takes: CameraMode = options.mode ?? "photo";
  const cameraWord = takes === "video" ? copy.camera.openVideo : copy.camera.open;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {taking === "camera" ? (
        <Suspense fallback={<p className="text-meta text-muted">{copy.camera.starting}</p>}>
          <CameraCapture
            {...options}
            autoFocus
            onClose={() => setTaking(null)}
            onCapture={(file) => {
              /* One file: the zone has it, and says so. Several: ready for the next one. */
              if (!many) setTaking(null);
              take([file]);
            }}
          />
        </Suspense>
      ) : taking === "microphone" ? (
        <Suspense
          fallback={<p className="text-meta text-muted">{copy.microphone.starting}</p>}
        >
          <VoiceCapture
            {...(typeof microphone === "object" ? microphone : {})}
            autoFocus
            onClose={() => setTaking(null)}
            onCapture={(file) => {
              /* Unlike a photo, one voice is not followed by another: ready would be recording. */
              setTaking(null);
              take([file]);
            }}
          />
        </Suspense>
      ) : (
        <AriaDropZone
          {...(labelledBy === undefined
            ? { "aria-label": sentence }
            : { "aria-labelledby": labelledBy })}
          aria-describedby={describedBy}
          /* On paper, the file it holds; an empty zone is only a place to drop one. */
          data-print={holds ? undefined : "none"}
          isDisabled={busy}
          getDropOperation={() => (busy ? "cancel" : "copy")}
          onDrop={(event) => void onDrop(event.items)}
          className={({ isDropTarget, isFocusVisible }) =>
            mergeClasses(
              "flex rounded-box border transition-colors duration-(--duration-instant) outline-primary outline-offset-2",
              inLine
                ? "min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2"
                : mergeClasses(
                    "flex-col items-center gap-3 px-4 text-center",
                    size === "sm" ? "py-3" : "py-6",
                  ),
              isDropTarget
                ? "border-primary bg-primary/8 forced-colors:border-[Highlight]"
                : invalid
                  ? "border-danger bg-surface"
                  : "border-line-strong bg-surface",
              isFocusVisible ? "outline-2" : "outline-0",
            )
          }
        >
          {holds ? (
            (value ?? (
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <FileText
                  aria-hidden
                  className="size-(--size-icon-md) shrink-0 text-muted"
                  strokeWidth={2}
                />
                <span className="flex min-w-0 flex-col">
                  <span title={fileName} className="truncate text-body font-medium text-ink">
                    {fileName}
                  </span>
                  {fileDetail === undefined ? null : (
                    <span className="text-meta text-muted">{fileDetail}</span>
                  )}
                </span>
              </span>
            ))
          ) : (
            <p className={`text-body text-muted ${inLine ? "min-w-0 flex-1" : ""}`}>
              {sentence}
            </p>
          )}
          {busy ? (
            <div className="flex w-full max-w-sm flex-col items-center gap-2">
              {fileName === undefined ? null : (
                <p className="max-w-full truncate text-body text-ink">{fileName}</p>
              )}
              {/* The bar is as wide as its box; on its own it shrinks to its figure. */}
              <div className="w-full">
                <ProgressBar
                  value={progress ?? 0}
                  label={copy.field.uploadProgress}
                  width="w-full"
                />
              </div>
              {fileDetail === undefined ? null : (
                <p className="text-meta text-muted">{fileDetail}</p>
              )}
              {onCancel === undefined ? null : (
                <Button role="ghost" size="sm" onClick={onCancel}>
                  {copy.field.cancel}
                </Button>
              )}
            </div>
          ) : (
            <div
              className={`flex items-center ${inLine ? "shrink-0 gap-1.5" : "flex-wrap justify-center gap-3"}`}
            >
              <FileTrigger
                acceptedFileTypes={types}
                allowsMultiple={many}
                onSelect={(files) => take(files === null ? [] : Array.from(files))}
              >
                {/* React Aria's button, because the trigger presses it through React Aria's
                  press events; dressed as the system's secondary — the main action of the
                  screen is whatever the file is FOR, not the act of choosing it. */}
                {/* The field's id lands on the button: the label of a `Field` then points at
                  the one thing in here that takes the focus. And it is named by both, «Factura
                  Cambiar»: the label alone hid what the button says it does. */}
                <AriaButton
                  id={id}
                  aria-labelledby={
                    labelledBy === undefined ? undefined : `${labelledBy} ${wordId}`
                  }
                  data-emphasis="secondary"
                  className={buttonClasses("secondary", inLine ? "sm" : "md")}
                >
                  <span id={wordId}>
                    {holds
                      ? copy.field.changeFile
                      : many
                        ? copy.field.chooseFiles
                        : copy.field.chooseFile}
                  </span>
                </AriaButton>
              </FileTrigger>
              {cameraWay === null ? null : cameraWay === "device" ? (
                /* A phone's own camera, through its file dialog. */
                <FileTrigger
                  acceptedFileTypes={
                    takes === "both"
                      ? ["image/*", "video/*"]
                      : [takes === "video" ? "video/*" : "image/*"]
                  }
                  defaultCamera={options.facing ?? "environment"}
                  onSelect={(files) => take(files === null ? [] : Array.from(files))}
                >
                  <AriaButton
                    data-emphasis="secondary"
                    className={buttonClasses("secondary", inLine ? "sm" : "md")}
                  >
                    <Camera aria-hidden className="size-(--size-icon-sm)" strokeWidth={2} />
                    <span>{cameraWord}</span>
                  </AriaButton>
                </FileTrigger>
              ) : (
                <Button
                  ref={cameraDoor}
                  role="secondary"
                  size={inLine ? "sm" : "md"}
                  icon={Camera}
                  onClick={() => setTaking("camera")}
                >
                  {cameraWord}
                </Button>
              )}
              {hears ? (
                <Button
                  ref={microphoneDoor}
                  role="secondary"
                  size={inLine ? "sm" : "md"}
                  icon={Mic}
                  onClick={() => setTaking("microphone")}
                >
                  {copy.microphone.open}
                </Button>
              ) : null}
              {!holds || onCancel === undefined ? null : (
                <Button role="ghost" size="sm" onClick={onCancel}>
                  {copy.field.removeFile}
                </Button>
              )}
            </div>
          )}
        </AriaDropZone>
      )}
      {/* A status, not an error: what was taken is on its way; this says what was not. */}
      <p role="status" className={leftOut === null ? "sr-only" : "text-meta text-warn"}>
        {leftOut === null
          ? null
          : fillCopy(copy.field.tooManyFiles, {
              max: leftOut.taken.toLocaleString(copy.locale),
              count: leftOut.of.toLocaleString(copy.locale),
            })}
      </p>
      {error === undefined || error === null ? null : (
        <Failed
          heading={
            onSendAgain === undefined ? copy.field.fileUnreadable : copy.field.fileNotSent
          }
          sentence={error}
          action={
            onSendAgain !== undefined ? (
              <Button role="ghost" onClick={onSendAgain}>
                {copy.field.sendAgain}
              </Button>
            ) : onChooseAnother === undefined ? undefined : (
              <Button role="ghost" onClick={onChooseAnother}>
                {copy.field.tryAnother}
              </Button>
            )
          }
        />
      )}
    </div>
  );
}
