"use client";

import type { useOpensOnArrival } from "@sincpro/web-ui/primitives/picker/useOpensOnArrival";
import { type ComponentProps, useContext } from "react";
import { ComboBoxStateContext, Input } from "react-aria-components";

/**
 * The box of a field of choices: its list opens for who arrives at it (`useOpensOnArrival`), and for
 * who clicks it with the cursor there already.
 *
 * Context: React Aria opens the list with the focus, and nothing else. A box where the screen left the
 * cursor, or whose list was closed with Escape, has it: clicked, nothing happened.
 */
export function ArrivalInput({
  arrival,
  onFocus,
  ...input
}: ComponentProps<typeof Input> & { arrival: ReturnType<typeof useOpensOnArrival> }) {
  const state = useContext(ComboBoxStateContext);
  return (
    <Input
      {...input}
      onFocusCapture={arrival.comes}
      onFocus={(event) => {
        // A marked row that loses its mark is a focus React Aria makes itself: nobody has arrived.
        if (state?.isFocused !== true) arrival.arrived();
        onFocus?.(event);
      }}
      onClick={() => {
        if (state?.isOpen === false) state.open(null, "manual");
      }}
    />
  );
}
