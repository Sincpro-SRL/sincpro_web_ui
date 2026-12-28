/// <reference types="vite/client" />
import "@sincpro/web-ui/tokens.css";

import { SPANISH_COPY } from "@sincpro/web-ui/foundations/copy.es";
import { ThemeProvider } from "@sincpro/web-ui/foundations/theme";
import { isTheme } from "@sincpro/web-ui/foundations/themeChoice";
import { installCopy } from "@sincpro/web-ui/foundations/uiCopy";
import type { Preview } from "@storybook/react-vite";
import { createElement } from "react";
import { configure } from "storybook/test";
import { MINIMAL_VIEWPORTS } from "storybook/viewport";

/* A play waits up to 5 s, not Testing Library's one: every story shares the machine's Chromes, and
   a window that fades or a camera that starts took over a second with two runs side by side. A play
   that needs a deadline measures it itself. */
configure({ asyncUtilTimeout: 5000 });

/* Las historias se leen en castellano, como el resto de la documentación. El
   castellano es el del SISTEMA —`copy.es.ts`—, el mismo que instala la
   aplicación: dos tablas con las mismas palabras derivan, y la que deriva
   muestra inglés en medio de una pantalla en castellano.

   Se instala acá y no con un decorator porque la copia instalada la lee todo el
   mundo —los componentes y también lo que no es un componente, como el que arma
   la frase de una condición o el que nombra un mes—. Un decorator sólo
   envolvería lo que se dibuja. */
installCopy(SPANISH_COPY);

/* The theme is a toolbar global, and the decorator is the SYSTEM'S OWN `ThemeProvider`:
   switching it in Storybook exercises exactly what an app does, down to the `data-theme`
   attribute on <html> that portals (menus, dialogs) live under. A story can also be opened
   in dark from the URL: `iframe.html?id=…&globals=theme:dark`. */

/* Two backgrounds and no more, because the interface has TWO surfaces and a
 * piece is judged on its own: the gold on the canvas gives 2,43:1 and on the
 * chrome 7,39:1. A white background by default would make half the library
 * look good in a place where it is never going to live. */
const preview: Preview = {
  parameters: {
    layout: "padded",
    /* The catalog's map, declared once. Inside each LEVEL the folders are USE CASES, with the
       same words in every level — «Archivos» is a field to drop files in among the primitives
       and the record's attachments among the components —, ordered the way a screen is read:
       the frame, how a set is cut, the data, one record, time, what happened, the files, help.
       What is not named here follows, in the order the files are found. */
    options: {
      storySort: {
        order: [
          "Introducción",
          "Nuestro estilo",
          "1 · Fundamentos",
          [
            "Color",
            "Tipografía",
            "Escalas",
            "Superficies · la misma vista en cinco",
            "Tema",
            "Cromo",
            "Movimiento",
            "Idioma",
          ],
          "2 · Primitivas",
          [
            "Acciones",
            "Campos",
            ["Controles de formulario"],
            "Relacional a uno",
            ["Leer · el nombre y sus destinos", "Editar · Picker"],
            "Valores",
            ["Valores, métricas y progreso"],
            "Avisos",
            "Capas",
            "Estructura",
          ],
          "3 · Componentes",
          [
            "Shell",
            ["Marco · arriba, al costado o los dos", "Barra de arriba · módulos y menús"],
            "Búsqueda",
            ["Barra, filtros y agrupador"],
            "Datos",
            ["Tabla", "Planilla · los datos crudos", "Pivote · dos ejes a la vez"],
            "Registro",
            ["Riel, estado y contadores", "Formulario · los tipos"],
            "Tiempo",
            "Actividad",
            ["Avisos, conversación e historial", "Historial · lo que le pasó a un registro"],
            "Archivos",
            ["Adjuntos · los archivos del registro"],
            "Ayuda",
            ["Guía · un recorrido por la pantalla"],
          ],
          "4 · Vistas",
          [
            "Compartido",
            ["Estilos · tradicional y moderno", "Acciones · la píldora"],
            "Lista",
            ["Completa", "Presentaciones", "Análisis"],
            "Registro",
            ["Completo"],
          ],
          "5 · Plantillas",
          [
            "Módulos",
            ["Facturas · un módulo de ERP"],
            "Registros",
            ["Factura completa · un registro con todo"],
            "Tableros",
            "Procesos",
            "Abrir y elegir",
          ],
          "6 · Extender",
          ["Cómo extender", "Recetas"],
        ],
      },
    },
    backgrounds: {
      options: {
        /* Tokens and not hex: a fixed colour here would stay light behind a dark story. */
        canvas: { name: "Lienzo · el espacio de trabajo", value: "var(--color-ground)" },
        surface: { name: "Superficie elevada", value: "var(--color-surface)" },
        chrome: { name: "Cromo · header, riel, pestañas", value: "var(--color-chrome)" },
      },
    },
    /* A phone of the size most people hold (390 × 844), first in the list: the mobile
       stories pin it with `globals: { viewport: { value: "telefono" } }`. A narrow WRAPPER
       is not the same test — the dialog and the peek turn into bottom sheets by the
       WINDOW's width, and only a narrow frame makes the window narrow. */
    viewport: {
      options: {
        telefono: {
          name: "Teléfono · 390 × 844",
          styles: { width: "390px", height: "844px" },
          type: "mobile",
        },
        escritorio: {
          name: "Escritorio · 1280 × 900",
          styles: { width: "1280px", height: "900px" },
          type: "desktop",
        },
        ...MINIMAL_VIEWPORTS,
      },
      /* What the test runner sizes a story WITHOUT a viewport to — the desk of
         `vitest.config.ts`, not the addon's own 1200 × 900. Only the runner reads it: the
         canvas in Storybook stays as wide as its panel. */
      defaultViewport: "escritorio",
    },
    /* axe FAILS the story (2026-11-03): the 314 violations of the migration were fixed at their
       root — names that hid the visible text, empty headers, headings that skipped a level,
       scroll boxes the keyboard could not reach, tints that lost contrast. A story that has to
       leave something out says why, next to it (SVAR's grid in `Gantt`, a trail drawn twice on
       purpose in `Surfaces`). */
    a11y: { test: "error" },
    controls: { expanded: true },
  },
  globalTypes: {
    theme: {
      description: "Tema de color",
      toolbar: {
        title: "Tema",
        icon: "circlehollow",
        dynamicTitle: true,
        items: [
          { value: "light", title: "Claro" },
          { value: "dark", title: "Oscuro" },
          { value: "system", title: "Sistema" },
        ],
      },
    },
  },
  /* `storybook-dark` (vitest.config.ts) builds this with the theme forced to dark. */
  initialGlobals: {
    backgrounds: { value: "canvas" },
    theme: import.meta.env["STORYBOOK_THEME"] ?? "light",
  },
  /* The screen rules, after every story — in vitest and in Storybook's «Run tests» alike. */
  afterEach: ({ canvasElement, tags }) => {
    const root = canvasElement;
    if ((root.textContent ?? "").trim() === "" && root.querySelectorAll("*").length < 3) {
      throw new Error("the story drew nothing");
    }
    /* ONE primary action per screen (docs/PRINCIPLES.md §2), on the screens a person works on
       (`screen`) and not on the primitives, where a story lines up the four roles on purpose.
       A modal is its own view: what is behind it is inert or hidden and does not compete. */
    if (tags.includes("screen")) {
      const primaries = [
        ...document.querySelectorAll<HTMLElement>('[data-emphasis="primary"]'),
      ]
        .filter((el) => el.offsetParent !== null)
        .filter((el) => el.closest('[inert], [aria-hidden="true"]') === null).length;
      if (primaries > 1) {
        throw new Error(`${primaries} primary actions on screen — the rule is one per view`);
      }
    }
  },
  decorators: [
    (Story, context) => {
      const chosen: unknown = context.globals["theme"];
      return createElement(
        ThemeProvider,
        { value: isTheme(chosen) ? chosen : "light" },
        createElement(Story),
      );
    },
  ],
};

export default preview;
