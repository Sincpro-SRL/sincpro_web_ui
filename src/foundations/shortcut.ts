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
  writesText,
} from "@sincpro/web-ui/foundations/keys";
import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from "react";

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
 *  again. Where the person IS comes first: a key pressed in a surface is that surface's
 *  (`ShortcutScope`), and under an open window nothing answers. A combination with a modifier
 *  works while a field is being typed in; a bare key does not, or typing «d» would duplicate
 *  the record.
 * ==================================================================== */

export interface Shortcut {
  /** «Alt+D», «Mod+S», «Alt+P»: see `foundations/keys`. */
  keys: Keys;
  run: () => void;
  /** Off for now — an action disabled, a pager at its end. */
  enabled?: boolean;
  /** It answers over an open window too: the application's own, that belongs to no surface — the
   *  list of keys, its search. */
  everywhere?: boolean;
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

/**
 * Whose keys they are: a surface of the screen — a view, a panel, a window (`ShortcutScope`).
 *
 * Context: with two records on screen the last one mounted answered both keyboards — Mod+S typed
 * in the invoice saved the customer beside it —, and a window over a record left the record's keys
 * working under it: Alt+N with a photo open changed the record nobody could see.
 */
export interface Scope {
  parent: Scope | null;
  /** A window over the rest: while it is open, what is outside it does not answer. */
  alone: boolean;
}

export const ScopeContext = createContext<Scope | null>(null);

/** The windows open now, the last one on top. */
const alone: Scope[] = [];
/** The surfaces that said they are the one being looked at. */
const current: Scope[] = [];
/** Where each key was pressed, as React saw it: a menu drawn at the end of the page belongs to
 *  the piece that opened it. */
const pressedIn = new WeakMap<Event, Scope>();

const entered = (list: Scope[], scope: Scope) => {
  list.push(scope);
  return () => void list.splice(list.indexOf(scope), 1);
};
/** A window opened: what it answers is to be undone when it closes. */
export const standAlone = (scope: Scope): (() => void) => entered(alone, scope);
/** A surface is the one being looked at, until what it answers is called. */
export const standCurrent = (scope: Scope): (() => void) => entered(current, scope);

/** Whose a key pressed nowhere in particular is: the window's on top, else the surface's being
 *  looked at; `null` when nobody said, and the last one mounted answers. */
const lookedAt = (): Scope | null => alone.at(-1) ?? current.at(-1) ?? null;

/** Said on the way in, so the innermost one is the last to say it. */
export function pressIn(event: Event, scope: Scope): void {
  pressedIn.set(event, scope);
}

/** Whether `inner` is `outer`, or is inside it with no window between them. */
function isWithin(inner: Scope | null, outer: Scope | null): boolean {
  for (let one = inner; one !== outer; one = one.parent)
    if (one === null || one.alone) return false;
  return true;
}

/** A key pressed in a surface is its own, the ones' it is in and the ones' in it; never its
 *  neighbour's. */
const answers = (bound: Scope | null, pressed: Scope | null): boolean =>
  isWithin(pressed, bound) || isWithin(bound, pressed);

/** Whether it is in a window, however deep. */
function isInWindow(scope: Scope | null): boolean {
  for (let one = scope; one !== null; one = one.parent) if (one.alone) return true;
  return false;
}

const stack: { latest: { current: readonly Shortcut[] }; scope: Scope | null }[] = [];

function editable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

/** Whether an arrow has something to move where it was pressed: a recording, a pane wider than
 *  its room. */
function moves(target: EventTarget | null): boolean {
  if (target instanceof HTMLMediaElement) return true;
  for (
    let one = target instanceof HTMLElement ? target : null;
    one !== null && one !== document.body;
    one = one.parentElement
  )
    if (
      one.scrollWidth > one.clientWidth + 1 &&
      /auto|scroll/.test(getComputedStyle(one).overflowX)
    )
      return true;
  return false;
}

/** Whether the key already does something where it was pressed. */
function isTaken(event: KeyboardEvent, keys: Keys, platform: KeyboardPlatform): boolean {
  if (editable(event.target)) return writesText(event, platform);
  return (keys === "ArrowLeft" || keys === "ArrowRight") && moves(event.target);
}

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing) return;
  const platform = readPlatform();
  const pressed = pressedIn.get(event) ?? lookedAt();
  /* A key of the record under the window: it does nothing here, and it is not the browser's
     either — Mod+S would offer to save the page. One of the record BESIDE this one is not this
     one's to take: Ctrl+P in a list prints, whatever its neighbour binds it to. */
  const isOver = isInWindow(pressed);
  let isUnder = false;
  for (let at = stack.length - 1; at >= 0; at--) {
    const { latest, scope } = stack[at]!;
    const isHeard = answers(scope, pressed);
    for (const one of latest.current) {
      if (one.enabled === false || !matchesKeys(event, one.keys, platform)) continue;
      if (isTaken(event, one.keys, platform)) continue;
      if (!isHeard && one.everywhere !== true) {
        isUnder ||= isOver && needsModifier(one.keys);
        continue;
      }
      event.preventDefault();
      one.run();
      return;
    }
  }
  if (isUnder) event.preventDefault();
}

/** Binds these combinations while the calling piece is mounted, for the surface it is in
 *  (`ShortcutScope`) — of two that answer, the last mounted wins. */
export function useShortcuts(shortcuts: readonly Shortcut[]): void {
  const latest = useRef(shortcuts);
  const scope = useContext(ScopeContext);
  useEffect(() => {
    latest.current = shortcuts;
  });
  useEffect(() => {
    const entry = { latest, scope };
    stack.push(entry);
    if (stack.length === 1) window.addEventListener("keydown", onKeyDown);
    return () => {
      const at = stack.indexOf(entry);
      if (at >= 0) stack.splice(at, 1);
      if (stack.length === 0) window.removeEventListener("keydown", onKeyDown);
    };
  }, [scope]);
}

const described: {
  latest: { current: ShortcutGroup | undefined };
  scope: Scope | null;
}[] = [];

/**
 * Says which keys the calling piece answers by itself — a table's cell, a photo's zoom — while it
 * is on screen, for `KeyboardShortcuts` to list them. It binds nothing.
 */
export function useShortcutGroup(group: ShortcutGroup | undefined): void {
  const latest = useRef(group);
  const scope = useContext(ScopeContext);
  useEffect(() => {
    latest.current = group;
  });
  useEffect(() => {
    const entry = { latest, scope };
    described.push(entry);
    return () => {
      const at = described.indexOf(entry);
      if (at >= 0) described.splice(at, 1);
    };
  }, [scope]);
}

/**
 * The keys that work on the screen now: the ones bound that say what they do, under `title`, and
 * the ones each piece answers by itself. Of two bound to the same keys, the one that would run;
 * under an open window, nothing; with a surface being looked at, its own.
 */
export function shortcutsOnScreen(title: string): readonly ShortcutGroup[] {
  const taken = new Set<Keys>();
  const bound: ShortcutHint[] = [];
  const top = lookedAt();
  for (const { latest, scope } of [...stack].reverse())
    for (const { keys, label, enabled, everywhere } of latest.current) {
      if (enabled === false || taken.has(keys)) continue;
      if (everywhere !== true && !answers(scope, top)) continue;
      taken.add(keys);
      if (label !== undefined) bound.push({ label, keys });
    }
  const groups = new Map<string, ShortcutHint[]>();
  const said = described
    .filter(({ scope }) => answers(scope, top))
    .map(({ latest }) => latest.current);
  for (const current of [{ title, shortcuts: bound }, ...said]) {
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
