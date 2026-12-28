"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { buttonClasses } from "@sincpro/web-ui/primitives/button/classes";
import type { CameraMode } from "@sincpro/web-ui/primitives/field/camera";
import type { CameraCaptureProps } from "@sincpro/web-ui/primitives/field/CameraCapture";
import type {
  ZoneCaptureState,
  ZoneDevice,
} from "@sincpro/web-ui/primitives/field/useZoneCapture";
import type { VoiceCaptureProps } from "@sincpro/web-ui/primitives/field/VoiceCapture";
import { Failed } from "@sincpro/web-ui/primitives/notice/Notice";
import { ProgressBar } from "@sincpro/web-ui/primitives/value/ProgressBar";
import { Camera, FileText, Mic } from "lucide-react";
import { type ReactNode, Suspense, useId } from "react";
import { Button as AriaButton, FileTrigger } from "react-aria-components";

/* ==================================================================== *
 *  THE PARTS OF THE ZONE — what it holds, what is on its way, the ways in, what went wrong.
 *
 *  `DropZone` decides which are drawn; none of them knows the others.
 * ==================================================================== */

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

/** The camera or the microphone, in the zone's place while one of them is open. */
export function ZoneCapture({
  device,
  camera,
  microphone,
  staysOpen,
  onClose,
  onCapture,
}: {
  device: ZoneDevice;
  camera: CameraOptions;
  microphone: MicrophoneOptions;
  /** Several files: ready for the next photo. One: the zone has it, and says so. */
  staysOpen: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}) {
  const copy = useUiCopy();
  if (device === "camera")
    return (
      <Suspense fallback={<p className="text-meta text-muted">{copy.camera.starting}</p>}>
        <CameraCapture
          {...camera}
          autoFocus
          onClose={onClose}
          onCapture={(file) => {
            if (!staysOpen) onClose();
            onCapture(file);
          }}
        />
      </Suspense>
    );
  return (
    <Suspense fallback={<p className="text-meta text-muted">{copy.microphone.starting}</p>}>
      <VoiceCapture
        {...microphone}
        autoFocus
        onClose={onClose}
        onCapture={(file) => {
          /* Unlike a photo, one voice is not followed by another: ready would be recording. */
          onClose();
          onCapture(file);
        }}
      />
    </Suspense>
  );
}

/** The file the zone holds: its name, and under it what the application says of it. */
export function HeldFile({
  name,
  detail,
}: {
  name: string | undefined;
  detail: string | undefined;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <FileText
        aria-hidden
        className="size-(--size-icon-md) shrink-0 text-muted"
        strokeWidth={2}
      />
      <span className="flex min-w-0 flex-col">
        <span title={name} className="truncate text-body font-medium text-ink">
          {name}
        </span>
        {detail === undefined ? null : <span className="text-meta text-muted">{detail}</span>}
      </span>
    </span>
  );
}

/** The file on its way: its name, how much of it went, and the way to stop it. */
export function FileOnItsWay({
  name,
  detail,
  progress,
  onCancel,
}: {
  name: string | undefined;
  detail: string | undefined;
  progress: number;
  onCancel: (() => void) | undefined;
}) {
  const copy = useUiCopy();
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-2">
      {name === undefined ? null : (
        <p className="max-w-full truncate text-body text-ink">{name}</p>
      )}
      {/* The bar is as wide as its box; on its own it shrinks to its figure. */}
      <div className="w-full">
        <ProgressBar value={progress} label={copy.field.uploadProgress} width="w-full" />
      </div>
      {detail === undefined ? null : <p className="text-meta text-muted">{detail}</p>}
      {onCancel === undefined ? null : (
        <Button role="ghost" size="sm" onClick={onCancel}>
          {copy.field.cancel}
        </Button>
      )}
    </div>
  );
}

/** The ways to give the zone a file — choose it, take it, record it —, and to take it back. */
export function ZoneWays({
  id,
  labelledBy,
  isInLine,
  isHolding,
  takesMany,
  acceptedFileTypes,
  cameraWay,
  camera,
  hasMicrophone,
  capture,
  onFiles,
  onRemove,
}: {
  id: string | undefined;
  labelledBy: string | undefined;
  /** One line, for a form with several files. */
  isInLine: boolean;
  isHolding: boolean;
  takesMany: boolean;
  acceptedFileTypes: string[] | undefined;
  /** With the `device`'s own camera, in the `page`, or not at all. */
  cameraWay: "device" | "page" | null;
  camera: CameraOptions & { mode: CameraMode };
  hasMicrophone: boolean;
  capture: ZoneCaptureState;
  onFiles: (files: readonly File[]) => void;
  onRemove: (() => void) | undefined;
}) {
  const copy = useUiCopy();
  const wordId = useId();
  const size = isInLine ? "sm" : "md";
  const chosen = (files: FileList | null) => onFiles(files === null ? [] : Array.from(files));
  const cameraWord = camera.mode === "video" ? copy.camera.openVideo : copy.camera.open;
  return (
    <div
      className={`flex items-center ${isInLine ? "shrink-0 gap-1.5" : "flex-wrap justify-center gap-3"}`}
    >
      <FileTrigger
        acceptedFileTypes={acceptedFileTypes}
        allowsMultiple={takesMany}
        onSelect={chosen}
      >
        {/* React Aria's button, because the trigger presses it through React Aria's press
            events; dressed as the system's secondary — the main action of the screen is
            whatever the file is FOR, not the act of choosing it.

            The field's id lands on the button: the label of a `Field` then points at the one
            thing in here that takes the focus. And it is named by both, «Factura Cambiar»: the
            label alone hid what the button says it does. */}
        <AriaButton
          id={id}
          aria-labelledby={labelledBy === undefined ? undefined : `${labelledBy} ${wordId}`}
          data-emphasis="secondary"
          className={buttonClasses("secondary", size)}
        >
          <span id={wordId}>
            {isHolding
              ? copy.field.changeFile
              : takesMany
                ? copy.field.chooseFiles
                : copy.field.chooseFile}
          </span>
        </AriaButton>
      </FileTrigger>
      {cameraWay === null ? null : cameraWay === "device" ? (
        /* A phone's own camera, through its file dialog. */
        <FileTrigger
          acceptedFileTypes={CAMERA_TYPES[camera.mode]}
          defaultCamera={camera.facing ?? "environment"}
          onSelect={chosen}
        >
          <AriaButton data-emphasis="secondary" className={buttonClasses("secondary", size)}>
            <Camera aria-hidden className="size-(--size-icon-sm)" strokeWidth={2} />
            <span>{cameraWord}</span>
          </AriaButton>
        </FileTrigger>
      ) : (
        <Button
          ref={capture.openers.camera}
          role="secondary"
          size={size}
          icon={Camera}
          onClick={() => capture.open("camera")}
        >
          {cameraWord}
        </Button>
      )}
      {hasMicrophone ? (
        <Button
          ref={capture.openers.microphone}
          role="secondary"
          size={size}
          icon={Mic}
          onClick={() => capture.open("microphone")}
        >
          {copy.microphone.open}
        </Button>
      ) : null}
      {!isHolding || onRemove === undefined ? null : (
        <Button role="ghost" size="sm" onClick={onRemove}>
          {copy.field.removeFile}
        </Button>
      )}
    </div>
  );
}

/** What a phone's file dialog asks its camera for. */
const CAMERA_TYPES: Record<CameraMode, string[]> = {
  photo: ["image/*"],
  video: ["video/*"],
  both: ["image/*", "video/*"],
};

/** How many of a batch went through, and of how many. */
export type LeftOut = { taken: number; total: number };

/** A status, not an error: what was taken is on its way; this says what was not. The region is
 *  always there — one inserted together with its words is not reliably read. */
export function LeftOutNote({ leftOut }: { leftOut: LeftOut | null }) {
  const copy = useUiCopy();
  return (
    <p role="status" className={leftOut === null ? "sr-only" : "text-meta text-warn"}>
      {leftOut === null
        ? null
        : fillCopy(copy.field.tooManyFiles, {
            max: leftOut.taken.toLocaleString(copy.locale),
            count: leftOut.total.toLocaleString(copy.locale),
          })}
    </p>
  );
}

/** Why the file was not taken, or did not arrive, and the way on: the same one again, or
 *  another. */
export function FileRefusal({
  sentence,
  onSendAgain,
  onChooseAnother,
}: {
  sentence: string;
  onSendAgain: (() => void) | undefined;
  onChooseAnother: (() => void) | undefined;
}) {
  const copy = useUiCopy();
  const wayOn: ReactNode =
    onSendAgain !== undefined ? (
      <Button role="ghost" onClick={onSendAgain}>
        {copy.field.sendAgain}
      </Button>
    ) : onChooseAnother !== undefined ? (
      <Button role="ghost" onClick={onChooseAnother}>
        {copy.field.tryAnother}
      </Button>
    ) : undefined;
  return (
    <Failed
      heading={onSendAgain === undefined ? copy.field.fileUnreadable : copy.field.fileNotSent}
      sentence={sentence}
      action={wayOn}
    />
  );
}
