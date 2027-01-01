function put(owner: object, name: string, property: PropertyDescriptor | undefined) {
  if (property === undefined) Reflect.deleteProperty(owner, name);
  else Object.defineProperty(owner, name, property);
}

/**
 * A browser from before `owner` had `name`, while a story is on screen: what a phone that takes no
 * more updates, or an office's computer, still is. It is what a story's `beforeEach` answers:
 *
 *     beforeEach: () => without(Map.prototype, "getOrInsertComputed")
 */
export function without(owner: object, name: string): () => void {
  const own = Object.getOwnPropertyDescriptor(owner, name);
  put(owner, name, undefined);
  return () => put(owner, name, own);
}

/** One where nobody completes it either. */
export function neverWith(owner: object, name: string): () => void {
  const own = Object.getOwnPropertyDescriptor(owner, name);
  put(owner, name, { value: undefined, configurable: true });
  return () => put(owner, name, own);
}
