"use client";

import type { RecordActivityProps } from "@sincpro/web-ui/views/record/slots";
import { useEffect, useId, useState } from "react";

export type ActivityPanel = {
  isOpen: boolean;
  toggle: () => void;
  /** The id of the notices inside the panel: what an indicator elsewhere points at. */
  noticesId: string;
  /** Opens the panel and brings its notices into view, with the focus on them. */
  revealNotices: () => void;
};

/**
 * Whether the activity panel is open. It is the record's, and not the panel's, so «⚠ 2 avisos»
 * in the rail can open it.
 */
export function useActivityPanel(activity: RecordActivityProps | undefined): ActivityPanel {
  const [ownOpen, setOwnOpen] = useState(activity?.defaultOpen ?? true);
  const isOpen = activity?.open ?? ownOpen;
  const setOpen = (next: boolean) => {
    activity?.onOpenChange?.(next);
    if (activity?.open === undefined) setOwnOpen(next);
  };

  const noticesId = useId();
  /* Opened first, and once it is drawn, its notices are brought into view. On a wide record
     they are beside the sheet already; on a narrow one the panel is below and this is the
     scroll that finds it. A counter and not a flag, so pressing it twice moves the focus
     twice. */
  const [revealed, setRevealed] = useState(0);
  useEffect(() => {
    if (revealed === 0) return;
    const notices = document.getElementById(noticesId);
    if (notices === null) return;
    notices.scrollIntoView({ block: "start" });
    notices.focus({ preventScroll: true });
  }, [revealed, noticesId]);

  return {
    isOpen,
    toggle: () => setOpen(!isOpen),
    noticesId,
    revealNotices: () => {
      setOpen(true);
      setRevealed((times) => times + 1);
    },
  };
}
