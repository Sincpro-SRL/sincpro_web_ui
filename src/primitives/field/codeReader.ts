"use client";

/* How a code is read from what the camera sees. The browser does it where it can
   (`BarcodeDetector`: Chrome on Android and on a Mac); where it cannot, the application brings
   a reader of its own — a megabyte this package does not put in everybody's screen. */

/** Reads one frame: the code, or `null` when there is none in it. */
export type CodeReader = (frame: HTMLVideoElement) => Promise<string | null>;

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorClass = {
  new (options?: { formats: string[] }): Detector;
  getSupportedFormats: () => Promise<string[]>;
};

/** The browser's own reader, or `null` when it has none. */
export async function browserCodeReader(): Promise<CodeReader | null> {
  const Detector = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Detector === undefined) return null;
  /* It exists and reads nothing on some systems: it is asked before it is trusted. */
  const formats = await Detector.getSupportedFormats().catch(() => []);
  if (formats.length === 0) return null;
  const detector = new Detector({ formats });
  return async (frame) => (await detector.detect(frame))[0]?.rawValue ?? null;
}
