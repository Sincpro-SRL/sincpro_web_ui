"use client";

import {
  type KeyboardPlatform,
  type Keys,
  keysAria,
  keysLabel,
  matchesKeys,
  type ModShortcut,
  modShortcut,
  needsModifier,
} from "@sincpro/web-ui/foundations/keys";
import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Context: a shortcut is drawn the way the person's keyboard says it — «⌘K» on a Mac, «Ctrl K»
 * everywhere else. A «Ctrl K» on a Mac is a shortcut that does not work, and people stop
 * reading the others. Only the browser knows the platform: on the server and while hydrating
 * it is `null`, and the shortcut appears right after instead of being drawn wrong and
 * corrected in front of the person.
 */
export type { KeyboardPlatform };

type NavigatorWithHints = Navigator & { userAgentData?: { platform?: string } };

function readPlatform(): KeyboardPlatform {
  const nav = navigator as NavigatorWithHints;
  /* `userAgentData` where there is one (Chromium); `platform` is deprecated but it is the
     only answer Safari and Firefox give. */
  const name = nav.userAgentData?.platform ?? nav.platform;
  return /mac|iphone|ipad|ipod/i.test(name) ? "apple" : "other";
}

const unchanging = () => () => {};

/** The keyboard the page is being used with; `null` on the server and while hydrating. */
export function useKeyboardPlatform(): KeyboardPlatform | null {
  return useSyncExternalStore(unchanging, readPlatform, () => null);
}

/* `modShortcut` is a plain function (`keys.ts`), without the directive, so a server component
   draws a shortcut too; re-exported so every path that read it here keeps reading it. */
export type { ModShortcut };
export { modShortcut };

/* ==================================================================== *
 *  SHORTCUTS THAT RUN — not only drawn.
 *
 *  Context: «Ctrl+P» written beside «Imprimir» in a menu that nothing binds is a promise the
 *  screen does not keep. `useShortcuts` binds them while the piece that declares them is on
 *  screen, and the declarations STACK: the record in a peek over the page answers Alt+D, not
 *  the page under it — the last one mounted wins, and when it goes the one below answers
 *  again. A combination with a modifier works while a field is being typed in; a bare key
 *  does not, or typing «d» would duplicate the record.
 * ==================================================================== */

export interface Shortcut {
  /** «Alt+D», «Mod+S», «Alt+P»: see `foundations/keys`. */
  keys: Keys;
  run: () => void;
  /** Off for now — an action disabled, a pager at its end. */
  enabled?: boolean;
  /** What it does, in the person's words: with it, it is listed among the keys that work here
   *  (`KeyboardShortcuts`). */
  label?: string;
}

/** What one or several combinations do, to be read. */
export interface ShortcutHint {
  label: string;
  /** One, or the ones that do the same or go together: «+» and «−». */
  keys: Keys | readonly Keys[];
}

/** Combinations read together: the ones of a table, the ones of a photo. */
export interface ShortcutGroup {
  title: string;
  shortcuts: readonly ShortcutHint[];
}

/** An entry that lets nothing under it answer. */
const HELD: readonly Shortcut[] = [];

const stack: { current: readonly Shortcut[] }[] = [];

function editable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing) return;
  const platform = readPlatform();
  for (let at = stack.length - 1; at >= 0; at--) {
    if (stack[at]!.current === HELD) return;
    for (const one of stack[at]!.current) {
      if (one.enabled === false || !matchesKeys(event, one.keys, platform)) continue;
      if (!needsModifier(one.keys) && editable(event.target)) continue;
      event.preventDefault();
      one.run();
      return;
    }
  }
}

/** Binds these combinations while the calling piece is mounted — the last mounted wins. */
export function useShortcuts(shortcuts: readonly Shortcut[]): void {
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  });
  useEffect(() => {
    const entry = latest;
    stack.push(entry);
    if (stack.length === 1) window.addEventListener("keydown", onKeyDown);
    return () => {
      const at = stack.indexOf(entry);
      if (at >= 0) stack.splice(at, 1);
      if (stack.length === 0) window.removeEventListener("keydown", onKeyDown);
    };
  }, []);
}

/** While the calling piece is mounted, what was bound before it does not answer: the keys are
 *  being read about, not pressed. */
export function useShortcutsHeld(): void {
  useShortcuts(HELD);
}

const described: { current: ShortcutGroup | undefined }[] = [];

/**
 * Says which keys the calling piece answers by itself — a table's cell, a photo's zoom — while it
 * is on screen, for `KeyboardShortcuts` to list them. It binds nothing.
 */
export function useShortcutGroup(group: ShortcutGroup | undefined): void {
  const latest = useRef(group);
  useEffect(() => {
    latest.current = group;
  });
  useEffect(() => {
    const entry = latest;
    described.push(entry);
    return () => {
      const at = described.indexOf(entry);
      if (at >= 0) described.splice(at, 1);
    };
  }, []);
}

/**
 * The keys that work on the screen now: the ones bound that say what they do, under `title`, and
 * the ones each piece answers by itself. Of two bound to the same keys, the one that would run.
 */
export function shortcutsOnScreen(title: string): readonly ShortcutGroup[] {
  const taken = new Set<Keys>();
  const bound: ShortcutHint[] = [];
  for (const { current } of [...stack].reverse())
    for (const { keys, label, enabled } of current) {
      if (enabled === false || taken.has(keys)) continue;
      taken.add(keys);
      if (label !== undefined) bound.push({ label, keys });
    }
  const groups = new Map<string, ShortcutHint[]>();
  for (const { current } of [{ current: { title, shortcuts: bound } }, ...described]) {
    if (current === undefined) continue;
    const own = groups.get(current.title) ?? [];
    for (const one of current.shortcuts)
      if (!own.some((other) => other.label === one.label)) own.push(one);
    if (own.length > 0) groups.set(current.title, own);
  }
  return [...groups].map(([name, shortcuts]) => ({ title: name, shortcuts }));
}

/** How a combination is drawn and announced on this keyboard: the label for a tooltip or a
 *  menu, `aria-keyshortcuts` for the control. `undefined` until the platform is known. */
export function useKeysHint(
  keys: Keys | undefined,
): { label: string; aria: string } | undefined {
  const platform = useKeyboardPlatform();
  /* On the server the keyboard is unknown: no hint rather than a wrong one (Ctrl on a Mac). It
     appears after hydration, as the search entry's does. */
  return keys === undefined || platform === null
    ? undefined
    : { label: keysLabel(keys, platform), aria: keysAria(keys, platform) };
}
