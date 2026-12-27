import { lazy, type ReactNode } from "react";

/**
 * A component of its own chunk, fetched the first time it is DRAWN — inside a `Suspense` — and
 * typed as the component it is.
 *
 *     const RecordGantt = lazyComponent(() =>
 *       import("@sincpro/web-ui/components/gantt/RecordGantt").then((one) => one.RecordGantt),
 *     );
 *     <RecordGantt<Shipment> … />
 *
 * Context: `React.lazy` wants a module with a `default`, which nothing here has, and answers a
 * component whose props lost their generic. Every heavy piece wrote the same adapter around its
 * import, and the generic ones an assertion through `unknown` beside a type imported only for it —
 * four places where the compiler checked nothing. The assertion is written once, here.
 */
export function lazyComponent<Component extends (props: never) => ReactNode>(
  load: () => Promise<Component>,
): Component {
  // eslint-disable-next-line no-restricted-syntax -- `lazy` answers one without its generic
  const typed = lazy as unknown as (from: () => Promise<{ default: Component }>) => Component;
  return typed(async () => ({ default: await load() }));
}
