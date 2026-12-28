"use client";

import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Failed } from "@sincpro/web-ui/primitives/notice/Notice";
import type { Ref } from "react";

/** The camera or the microphone that did not open: why, and the two ways on — again, or close.
 *  The first takes the focus, as every step of a capture does. */
export function CaptureUnavailable({
  words,
  why,
  onRetry,
  onClose,
  primary,
}: {
  words: { unavailable: string; again: string; close: string };
  why: string;
  onRetry: () => void;
  onClose: () => void;
  primary: Ref<HTMLButtonElement>;
}) {
  return (
    <Failed
      heading={words.unavailable}
      sentence={why}
      action={
        <>
          <Button ref={primary} role="secondary" onClick={onRetry}>
            {words.again}
          </Button>
          <Button role="ghost" onClick={onClose}>
            {words.close}
          </Button>
        </>
      }
    />
  );
}
