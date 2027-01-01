"use client";

import {
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useState,
  useSyncExternalStore,
} from "react";

/** A component, whatever its props: what this file draws without knowing them. */
type AnyComponent = (props: object) => ReactNode;

/** One request for a component's chunk: what draws it once it comes, and the module it waits for. */
type Request = { View: ComponentType<object>; module: Promise<unknown> };

/** Milliseconds before a chunk that did not come is asked for again, each time. */
const ASKED_AGAIN_AFTER = [1_000, 3_000, 6_000];

/** What a browser —Chrome, Firefox, Safari— and a bundler say of a file that did not COME. One that
 *  came and does not start here says something else, and asking again does not mend it. */
const DID_NOT_COME = /dynamically imported module|module script failed|load(?:ing)? chunk/i;

/** The module, asked for again while the signal is gone: a blink of three seconds took the whole
 *  screen down, with what was written in it. */
async function brought(load: () => Promise<AnyComponent>): Promise<AnyComponent> {
  for (const wait of ASKED_AGAIN_AFTER) {
    try {
      return await load();
    } catch (error) {
      if (!DID_NOT_COME.test(String(error))) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return load();
}

/**
 * A component of its own chunk: fetched the first time it is DRAWN, its `Fallback` until it comes,
 * and typed as the component it is.
 *
 *     const RecordGantt = lazyComponent(
 *       () => import("@sincpro/web-ui/components/gantt/RecordGantt").then((one) => one.RecordGantt),
 *       LoadingFace,
 *     );
 *     <RecordGantt<Shipment> … />
 *
 * `Fallback` receives the props of the piece it stands for, so it can hold its place or say its
 * words; without one, nothing is drawn meanwhile.
 *
 * Context: `React.lazy` wants a module with a `default`, which nothing here has, and answers a
 * component whose props lost their generic. Beside that, two things `lazy` inside a `Suspense`
 * does that a person sees:
 *
 *   it waits 300 ms    React holds what follows a fallback that long, not to flash one loading
 *                      state after another: a calendar whose code came in 40 ms was drawn at 300.
 *                      The arrival is told by a store, which is not the retry React holds.
 *   it never recovers  a chunk that failed once — the network blinked — was a failure until the
 *                      page was loaded again. It is asked for again while its place is held, for
 *                      some ten seconds; and, drawn again after that, the piece asks again.
 */
export function lazyComponent<Component extends (props: never) => ReactNode>(
  load: () => Promise<Component>,
  Fallback?: (props: Parameters<Component>[0]) => ReactNode,
): Component;
export function lazyComponent(
  load: () => Promise<AnyComponent>,
  Fallback?: AnyComponent,
): AnyComponent {
  let last: Request | null = null;

  function request(): Request {
    if (last !== null) return last;
    const module = brought(load).then((component) => ({ default: component }));
    const asked = { View: lazy(() => module), module };
    last = asked;
    module.catch(() => {
      last = null;
    });
    return asked;
  }

  return function Lazy(props) {
    const [{ View, module }] = useState(request);
    useSettled(module);
    return (
      <Suspense fallback={Fallback === undefined ? null : <Fallback {...props} />}>
        <View {...props} />
      </Suspense>
    );
  };
}

/** The modules that came, or failed to. */
const settled = new WeakSet<Promise<unknown>>();

/** Draws again the moment `module` settles: what a store says is drawn before the browser paints. */
function useSettled(module: Promise<unknown>): void {
  const subscribe = useCallback(
    (changed: () => void) => {
      let listening = true;
      const settle = () => {
        settled.add(module);
        if (listening) changed();
      };
      module.then(settle, settle);
      return () => {
        listening = false;
      };
    },
    [module],
  );
  useSyncExternalStore(
    subscribe,
    () => settled.has(module),
    () => false,
  );
}
