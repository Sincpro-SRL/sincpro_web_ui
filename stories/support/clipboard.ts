/**
 * El portapapeles del navegador, contestado por la historia: el de verdad pide un permiso que
 * la prueba no tiene. Devuelve cómo dejarlo como estaba.
 *
 *     beforeEach: () => answerClipboard(() => Promise.reject(new Error("denied"))),
 */
export function answerClipboard(writeText: (text: string) => Promise<void>): () => void {
  const own = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  return () => {
    if (own === undefined) Reflect.deleteProperty(navigator, "clipboard");
    else Object.defineProperty(navigator, "clipboard", own);
  };
}
