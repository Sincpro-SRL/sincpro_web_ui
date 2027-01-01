"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { ButtonLink } from "@sincpro/web-ui/primitives/button/Button";
import { ExternalLink } from "lucide-react";

/** A file in a tab of its own: in the browser's viewer, or in its program. */
export function OpenFile({ url }: { url: string }) {
  return (
    <ButtonLink
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      role="secondary"
      size="sm"
      icon={ExternalLink}
    >
      {useUiCopy().preview.open}
    </ButtonLink>
  );
}
