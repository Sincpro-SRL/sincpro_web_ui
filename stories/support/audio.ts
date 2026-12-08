/* A voice note that works offline: a short WAV written here, as a data URL, so a story plays
   real audio without a file or the network. A tone that rises and falls like a voice. */

function wav(samples: Uint8Array, rate: number): string {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const text = (at: number, word: string) =>
    [...word].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true); // bytes per second: 8-bit mono
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, samples.length, true);
  const bytes = new Uint8Array(44 + samples.length);
  bytes.set(new Uint8Array(header), 0);
  bytes.set(samples, 44);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(binary)}`;
}

/** `seconds` of a voice-like tone, as a data URL. */
export function voiceSample(seconds = 4): string {
  const rate = 8000;
  const total = Math.round(rate * seconds);
  const samples = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) {
    const t = i / rate;
    /* Syllables: the loudness swells four times a second, the pitch wanders. */
    const loud = 0.25 + 0.75 * Math.abs(Math.sin(t * Math.PI * 2));
    const pitch = 180 + 40 * Math.sin(t * 3);
    samples[i] = 128 + Math.round(60 * loud * Math.sin(2 * Math.PI * pitch * t));
  }
  return wav(samples, rate);
}

/** The heights a waveform draws for that sample — what the server would store with it. */
export const VOICE_PEAKS: readonly number[] = Array.from(
  { length: 48 },
  (_, i) => 0.25 + 0.75 * Math.abs(Math.sin(((i + 0.5) / 48) * 4 * Math.PI * 2 * 0.5)),
);
