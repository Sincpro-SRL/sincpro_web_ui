/**
 * The name of a photo, a video or a voice just taken: «Foto 2026-12-24 15.32.07.jpg».
 *
 * Context: a camera gives a file with no name, and ten photos called «image.jpg» in a record are
 * ten downloads of the same name. The date first and the clock with dots — a colon is refused by
 * Windows —, so a folder sorted by name is sorted by when each was taken. On the person's own
 * clock: it is what they will look for.
 */
export function captureName(word: string, at: Date, type: string): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  const clock = `${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())}`;
  return `${word} ${day} ${clock}.${extensionOf(type)}`;
}

function extensionOf(type: string): string {
  if (type.includes("png")) return "png";
  if (type.startsWith("image/")) return "jpg";
  if (type.includes("ogg")) return "ogg";
  if (type.startsWith("audio/mp4")) return "m4a";
  return type.includes("mp4") ? "mp4" : "webm";
}

/** How long, while it is recorded: «0:07». */
export function clockOf(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
