import assert from "node:assert/strict";

import { attachmentKind, previewKind, transcriptOf } from "@sincpro/web-ui";
import { indexAt } from "@sincpro/web-ui/components/media/transcript";
import {
  fitScale,
  quarter,
  stepScale,
  turned,
} from "@sincpro/web-ui/components/preview/zoom";
import { captureName } from "@sincpro/web-ui/primitives/field/captureName";
import { test } from "vitest";

/**
 * Context: what a recording and a photo are read with, without a browser: the transcript a
 * service writes, the line of a second, the scale that shows a photo whole, and the name a photo
 * is saved with. What a person does with them is in the stories.
 */

test("a WebVTT file is lines with their minute and their voice", () => {
  const lines = transcriptOf(
    "WEBVTT - llamada\n\nNOTE escrita por el servicio\n\nintro\n00:01.000 --> 00:04.500 align:start\n<v Ana>Buen <b>día</b></v>\n\n01:00:02.250 --> 01:00:03.000\nsin voz\nen dos renglones\n",
  );
  assert.deepEqual(lines, [
    { at: 1, until: 4.5, speaker: "Ana", text: "Buen día" },
    { at: 3602.25, until: 3603, text: "sin voz en dos renglones" },
  ]);
});

test("an SRT file is read too: numbers, commas and Windows lines", () => {
  const lines = transcriptOf(
    "\uFEFF1\r\n00:00:01,500 --> 00:00:02,000\r\nHola\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\nChau\r\n",
  );
  assert.deepEqual(lines, [
    { at: 1.5, until: 2, text: "Hola" },
    { at: 3, until: 4, text: "Chau" },
  ]);
});

test("two voices in one cue are two lines, and what reads like a tag is text", () => {
  assert.deepEqual(
    transcriptOf(
      "WEBVTT\n\n00:05.000 --> 00:06.000\n<v Ana>Precio &lt; 100 &amp; ya</v>\n<v.loud Luis>¡No!</v>",
    ),
    [
      { at: 5, until: 6, speaker: "Ana", text: "Precio < 100 & ya" },
      { at: 5, until: 6, speaker: "Luis", text: "¡No!" },
    ],
  );
});

test("a cue that cannot be read is left out, the rest is kept, and prose is nothing", () => {
  assert.deepEqual(
    transcriptOf(
      "WEBVTT\n\nroto --> peor\nx\n\n00:02.000 --> 00:03.000\nsigue\n\n00:04.000 --> 00:05.000\n",
    ),
    [{ at: 2, until: 3, text: "sigue" }],
  );
  assert.deepEqual(transcriptOf("Una nota cualquiera.\n\nOtra."), []);
  assert.deepEqual(transcriptOf(""), []);
});

test("the line of a second is the last that started — none before the first", () => {
  const lines = [{ at: 1 }, { at: 4 }, { at: 4 }, { at: 9 }];
  /* Against the plain reading of the rule, second by second. */
  for (let second = 0; second <= 12; second += 0.5) {
    const expected = lines.filter((line) => line.at <= second).length - 1;
    assert.equal(indexAt(lines, second), expected, `second ${second}`);
  }
  assert.equal(indexAt([], 3), -1);
});

test("a photo is shown whole in its pane, turned or not, and never blown up", () => {
  const pane = { width: 600, height: 300 };
  for (const [width, height] of [
    [1200, 800],
    [800, 1200],
    [4000, 200],
    [80, 80],
    [600, 300],
  ] as const) {
    for (const turn of [0, 90, 180, 270] as const) {
      const room = turned({ width, height }, turn);
      const scale = fitScale(room, pane);
      assert.ok(scale <= 1);
      assert.ok(room.width * scale <= pane.width + 0.001);
      assert.ok(room.height * scale <= pane.height + 0.001);
      /* As large as it can be: one side touches, or it is at its real size. */
      const touches =
        Math.abs(room.width * scale - pane.width) < 0.001 ||
        Math.abs(room.height * scale - pane.height) < 0.001;
      assert.ok(scale === 1 || touches);
    }
  }
  assert.equal(fitScale({ width: 0, height: 0 }, pane), 1);
});

test("closer and further stop at round percentages; four turns are none", () => {
  assert.equal(stepScale(0.37, 1), 0.5);
  assert.equal(stepScale(0.37, -1), 0.25);
  assert.equal(stepScale(0.1, 1), 0.25);
  /* A photo so large that whole is under the first stop: further does not bring it closer. */
  assert.equal(stepScale(0.1, -1), 0.1);
  assert.equal(stepScale(4, 1), 4);
  assert.equal(quarter(450), 90);
  assert.equal(quarter(-90), 270);
  assert.equal(quarter(360), 0);
});

test("a video and a recording are told from any other file, by type or by name", () => {
  assert.equal(attachmentKind("Descarga.MP4"), "video");
  assert.equal(attachmentKind("nota", "audio/webm"), "audio");
  assert.equal(attachmentKind("nota.webm", "audio/webm"), "audio");
  assert.equal(attachmentKind("nota.ogg"), "audio");
  assert.equal(attachmentKind("clase.ogg", "video/ogg"), "video");
  /* The preview says the same: one table. */
  for (const name of ["a.mov", "a.opus", "a.flac", "a.m4v"]) {
    assert.equal(previewKind(name), attachmentKind(name));
  }
});

test("a photo is named by its day and its time, in a name every system takes", () => {
  const at = new Date(2026, 11, 4, 9, 5, 7);
  assert.equal(captureName("Foto", at, "image/jpeg"), "Foto 2026-12-04 09.05.07.jpg");
  assert.equal(captureName("Video", at, "video/webm"), "Video 2026-12-04 09.05.07.webm");
  assert.equal(captureName("Video", at, "video/mp4"), "Video 2026-12-04 09.05.07.mp4");
  assert.equal(captureName("Voz", at, "audio/webm"), "Voz 2026-12-04 09.05.07.webm");
  assert.equal(captureName("Voz", at, "audio/mp4"), "Voz 2026-12-04 09.05.07.m4a");
  assert.equal(captureName("Voz", at, "audio/ogg"), "Voz 2026-12-04 09.05.07.ogg");
  assert.doesNotMatch(captureName("Foto", at, "image/png"), /[\\/:*?"<>|]/);
});
