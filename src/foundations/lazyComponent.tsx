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
 *                      page was loaded again. Drawn again, the piece asks for it again.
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
    const module = load().then((component) => ({ default: component }));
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
