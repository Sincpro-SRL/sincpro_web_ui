import assert from "node:assert/strict";

import {
  keysAria,
  keysLabel,
  matchesKeys,
  needsModifier,
  parseKeys,
  writesText,
} from "@sincpro/web-ui/foundations/keys";
import { test } from "vitest";

/**
 * UNA COMBINACIÓN se escribe una vez —«Alt+D», «Mod+S»— y se aprieta, se dibuja y se anuncia
 * según el teclado de quien la usa.
 */

const press = (over: Partial<Parameters<typeof matchesKeys>[0]>) => ({
  key: "",
  code: "",
  altKey: false,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  ...over,
});

test("se lee: modificadores, y la tecla al final", () => {
  assert.deepEqual(parseKeys("Alt+Shift+P"), {
    alt: true,
    shift: true,
    ctrl: false,
    meta: false,
    mod: false,
    key: "P",
  });
  assert.equal(parseKeys("Mod+S").mod, true);
});

test("una letra se reconoce por su LUGAR: Alt+D en un Mac escribe «∂» y es Alt+D igual", () => {
  const altD = press({ key: "∂", code: "KeyD", altKey: true });
  assert.equal(matchesKeys(altD, "Alt+D", "apple"), true);
  assert.equal(matchesKeys(altD, "Alt+N", "apple"), false);
});

test("los modificadores son exactos: Alt+Shift+D no es Alt+D", () => {
  const altShiftD = press({ key: "D", code: "KeyD", altKey: true, shiftKey: true });
  assert.equal(matchesKeys(altShiftD, "Alt+D", "other"), false);
  assert.equal(matchesKeys(altShiftD, "Alt+Shift+D", "other"), true);
});

test("Mod es ⌘ en un Mac y Ctrl en el resto", () => {
  const cmdS = press({ key: "s", code: "KeyS", metaKey: true });
  const ctrlS = press({ key: "s", code: "KeyS", ctrlKey: true });
  assert.equal(matchesKeys(cmdS, "Mod+S", "apple"), true);
  assert.equal(matchesKeys(ctrlS, "Mod+S", "apple"), false);
  assert.equal(matchesKeys(ctrlS, "Mod+S", "other"), true);
  assert.equal(matchesKeys(cmdS, "Mod+S", "other"), false);
});

test("en un campo, ⌥N de un Mac escribe la tilde de la «ñ»; Alt+N en el resto es la combinación", () => {
  const optionN = press({ key: "Dead", code: "KeyN", altKey: true });
  assert.equal(writesText(optionN, "apple"), true);
  assert.equal(writesText(optionN, "other"), false);
  assert.equal(writesText(press({ key: "n", code: "KeyN" }), "other"), true);
  assert.equal(writesText(press({ key: "s", code: "KeyS", metaKey: true }), "apple"), false);
});

test("una tecla con nombre se reconoce por su nombre", () => {
  assert.equal(
    matchesKeys(press({ key: "Escape", code: "Escape" }), "Escape", "other"),
    true,
  );
  assert.equal(
    matchesKeys(
      press({ key: "ArrowLeft", code: "ArrowLeft", altKey: true }),
      "Alt+ArrowLeft",
      "other",
    ),
    true,
  );
});

test("se dibuja como lo dice el teclado, y se anuncia para un lector de pantalla", () => {
  assert.equal(keysLabel("Alt+D", "apple"), "⌥D");
  assert.equal(keysLabel("Alt+D", "other"), "Alt+D");
  assert.equal(keysLabel("Mod+S", "apple"), "⌘S");
  assert.equal(keysLabel("Mod+S", "other"), "Ctrl+S");
  assert.equal(keysLabel("Alt+ArrowLeft", "other"), "Alt+←");
  // Sin saber el teclado (servidor, hidratación) se dibuja como se escribió.
  assert.equal(keysLabel("Alt+D", null), "Alt+D");
  assert.equal(keysLabel("Tab", "other"), "Tab");
  assert.equal(keysLabel("Mod+Shift+Backspace", "other"), "Ctrl+Shift+⌫");
  assert.equal(keysAria("Mod+S", "apple"), "Meta+S");
  assert.equal(keysAria("Mod+S", "other"), "Control+S");
  assert.equal(keysAria("Alt+D", "other"), "Alt+D");
});

test("sólo una combinación con modificador funciona mientras se escribe en un campo", () => {
  assert.equal(needsModifier("Alt+D"), true);
  assert.equal(needsModifier("Mod+S"), true);
  assert.equal(needsModifier("D"), false);
  assert.equal(needsModifier("Escape"), false);
});

test("a sign is what the key types, whichever keys make it on this keyboard", () => {
  // «/» is Shift+7 on a Spanish keyboard, and «?» asks for Shift on every one.
  const slash = press({ key: "/", code: "Digit7", shiftKey: true, ctrlKey: true });
  assert.equal(matchesKeys(slash, "Mod+/", "other"), true);
  assert.equal(
    matchesKeys(press({ key: "?", code: "Minus", shiftKey: true }), "?", "other"),
    true,
  );
  assert.equal(
    matchesKeys(press({ key: "?", code: "Minus", shiftKey: true }), "/", "other"),
    false,
  );
  // Asked for, Shift is still Shift.
  assert.equal(matchesKeys(press({ key: "/", code: "Slash" }), "Shift+/", "other"), false);
});

test("the plus joins, and is a key too", () => {
  assert.equal(keysLabel("+", "other"), "+");
  assert.equal(keysLabel("Mod++", "other"), "Ctrl++");
  assert.equal(keysAria("+", "other"), "+");
  assert.equal(
    matchesKeys(press({ key: "+", code: "Equal", shiftKey: true }), "+", "other"),
    true,
  );
});
