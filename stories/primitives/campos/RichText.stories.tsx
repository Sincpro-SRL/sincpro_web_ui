import {
  Field,
  FormModeProvider,
  type MentionItem,
  RichTextInput,
  RichTextValue,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

/* A file of the application's own by its address — RELATIVE where the tests run (Vite's dev
   server answers `/stories/support/…`), what a backend answers for a stored picture
   (`/v1/media/12`); the static build resolves it to a full URL. `?no-inline` keeps it an
   address — inlined, it would be a `data:image/svg+xml`, which the policy drops. */
import SEDE from "../../support/noticia-sede.svg?no-inline";

/**
 * Context: **texto con formato** — la descripción de un producto, las notas de un pedido, el
 * cuerpo de un correo: un campo `html` de Odoo. Debajo está Tiptap (ProseMirror), que no trae
 * interfaz propia: la barra es la del sistema (`Toolbar` + `IconButton`, un solo Tab, flechas
 * adentro, cada botón dice si está activo) y el contenido usa el mismo estilo `rich-text` que
 * la lectura. El editor se descarga recién al editar.
 */
const meta: Meta = {
  title: "2 · Primitivas/Campos/Texto enriquecido",
  parameters: { layout: "padded" },
};

export default meta;
type Story = StoryObj;

const PERSONAS: MentionItem[] = [
  { id: "u1", label: "Ana Quispe" },
  { id: "u2", label: "Andrés Gutiérrez" },
  { id: "u3", label: "Josefa Muñoz" },
  { id: "u4", label: "Rodrigo Mamani" },
];

const NOTA_INICIAL =
  "<h2>Entrega de cemento</h2><p>Coordinar con <strong>almacén central</strong> antes del jueves.</p><ul><li>48 bolsas IP-30</li><li>Factura a nombre de la clínica</li></ul>";

/** **Editar.** Negrita, títulos, listas, cita, enlace (web, correo o teléfono — nunca un
 *  «javascript:»), tabla, deshacer. Con «@» se menciona a alguien: la aplicación contesta quién
 *  coincide con lo escrito. A la derecha, la MISMA nota leída: lo que se escribe es lo que se
 *  lee. */
export const Editar: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    /* The editor is its own chunk, fetched on editing: on a busy machine it takes longer than
       the default second to arrive. */
    const editor = await canvas.findByRole(
      "textbox",
      { name: "Notas del pedido" },
      { timeout: 8000 },
    );
    /* The caret at the end of the note, the way a click after the last line puts it. */
    editor.focus();
    const selection = window.getSelection();
    selection?.selectAllChildren(editor);
    selection?.collapseToEnd();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(canvas.getByRole("button", { name: "Negrita" }));
    await userEvent.keyboard("Urgente");
    await waitFor(() =>
      expect(canvas.getByTestId("html")).toHaveTextContent("<strong>Urgente</strong>"),
    );
    await expect(canvas.getByRole("button", { name: "Negrita" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    /* «@» abre la lista de personas; Enter elige la marcada. */
    await userEvent.keyboard(" @ana");
    const lista = await within(document.body).findByRole(
      "listbox",
      { name: "Personas" },
      { timeout: 4000 },
    );
    await expect(within(lista).getByRole("option", { name: "Ana Quispe" })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(canvas.getByTestId("html")).toHaveTextContent('data-type="mention"'),
    );
  },
  render: function Render() {
    const [nota, setNota] = useState(NOTA_INICIAL);
    return (
      <div className="grid max-w-5xl gap-6 lg:grid-cols-2">
        <div className="rounded-box border border-line bg-surface p-4">
          <Field label="Notas del pedido" hint="Visible para el equipo de despacho.">
            <RichTextInput
              value={nota}
              onChange={setNota}
              placeholder="Escribí una nota…"
              mentions={(query) =>
                PERSONAS.filter((one) =>
                  one.label
                    .normalize("NFD")
                    .replace(/\p{Diacritic}/gu, "")
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                ).slice(0, 5)
              }
            />
          </Field>
        </div>
        <div className="rounded-box border border-line bg-surface p-4">
          <FormModeProvider value="read">
            <Field label="La misma nota, leída">
              <RichTextInput value={nota} />
            </Field>
          </FormModeProvider>
          <p className="mt-4 text-micro text-muted">lo que recibe la aplicación:</p>
          <code
            data-testid="html"
            className="mt-1 block font-mono text-micro break-all text-ink"
          >
            {nota}
          </code>
        </div>
      </div>
    );
  },
};

/** **Comentario.** `toolbar="basic"`: negrita, cursiva, listas y enlace — lo que un comentario
 *  necesita, sin títulos ni tablas. */
export const Comentario: Story = {
  render: function Render() {
    const [texto, setTexto] = useState("");
    return (
      <div className="max-w-xl rounded-box border border-line bg-surface p-4">
        <Field label="Comentario">
          <RichTextInput
            value={texto}
            onChange={setTexto}
            toolbar="basic"
            placeholder="Escribí un comentario…"
          />
        </Field>
      </div>
    );
  },
};

/** **Lo que llega no se ejecuta.** El HTML de un correo pegado o de un campo del motor puede
 *  traer un script, un `onerror`, un enlace «javascript:». Se lee limpio: queda el texto y su
 *  forma, se cae todo lo que corre, y un enlace abre en otra pestaña sin darle nuestra ventana. */
export const HtmlHostil: Story = {
  play: async ({ canvasElement }) => {
    const leido = within(canvasElement).getByTestId("leido");
    await waitFor(() => expect(leido.querySelector("strong")).not.toBeNull());
    await expect(leido.querySelector("script")).toBeNull();
    await expect(leido.querySelector("[onerror]")).toBeNull();
    /* Without `embeds`, no frame at all — not even a real player. */
    await expect(leido.querySelector("iframe")).toBeNull();
    const enlaces = [...leido.querySelectorAll("a")];
    await expect(
      enlaces.some((a) => (a.getAttribute("href") ?? "").startsWith("javascript")),
    ).toBe(false);
    const web = enlaces.find((a) => a.textContent === "nuestra web");
    await expect(web).toHaveAttribute("target", "_blank");
    await expect(web).toHaveAttribute("rel", "noopener noreferrer");
  },
  render: () => (
    <div
      data-testid="leido"
      className="max-w-xl rounded-box border border-line bg-surface p-4"
    >
      <RichTextValue
        value={
          '<p>Estimados, <strong>adjunto</strong> la cotización.</p><img src="x" onerror="alert(1)"><script>alert(2)</script><iframe src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ"></iframe><p><a href="javascript:alert(3)">ver detalle</a> · <a href="https://sincpro.com.bo">nuestra web</a></p>'
        }
      />
    </div>
  ),
};

/** A small PNG drawn on the spot: what a person pastes or picks from their files. */
async function foto(name: string, hue: number): Promise<File> {
  const lienzo = document.createElement("canvas");
  lienzo.width = 320;
  lienzo.height = 180;
  const pincel = lienzo.getContext("2d");
  if (pincel !== null) {
    pincel.fillStyle = `hsl(${hue} 55% 70%)`;
    pincel.fillRect(0, 0, 320, 180);
    pincel.fillStyle = `hsl(${hue} 40% 35%)`;
    pincel.fillRect(0, 120, 320, 60);
  }
  const blob = await new Promise<Blob | null>((done) => lienzo.toBlob(done, "image/png"));
  return new File([blob ?? new Blob()], name, { type: "image/png" });
}

/** The application's store, pretended: a moment of travel, then the picture's address. A
 *  real one answers its own (`/v1/media/12`); here the file is read back as a `data:` PNG so
 *  the story draws it without a server. A file named «pesada…» is refused, as a server would. */
async function subir(file: File): Promise<{ src: string; alt?: string }> {
  await new Promise((done) => setTimeout(done, 600));
  if (file.name.startsWith("pesada")) throw new Error("La imagen pesa más de 5 MB.");
  const src = await new Promise<string>((done, fail) => {
    const lector = new FileReader();
    lector.onload = () => done(String(lector.result));
    lector.onerror = () => fail(lector.error);
    lector.readAsDataURL(file);
  });
  return { src, alt: file.name.replace(/\.[^.]+$/, "").replace(/-/g, " ") };
}

const NOTICIA = `<h2>Inauguramos la nueva sede</h2><p>La sede de la zona sur abre sus puertas el lunes. Los horarios y la convocatoria están en <a href="/noticias/convocatoria">la nota anterior</a>.</p><p><img src="${SEDE}" alt="La nueva sede, de frente"></p><p>El recorrido, en video:</p><div data-embed="vimeo"><iframe src="https://player.vimeo.com/video/1084537"></iframe></div>`;

/** **Noticia con imágenes y video.** Un artículo, no una nota: `images` agrega fotos — el
 *  botón de la barra, pegar o soltar — que la aplicación guarda (`upload`) y contesta con su
 *  dirección, también relativa (`/v1/media/12`); mientras viaja, el botón gira y el campo lo
 *  dice; si falla, lo dice abajo, donde pasó. `embeds={["youtube", "vimeo"]}` agrega el
 *  reproductor de un video por su enlace — YouTube desde `youtube-nocookie.com`, Vimeo desde
 *  `player.vimeo.com` — y ningún otro sitio. A la derecha, la misma noticia leída: las
 *  direcciones relativas quedan, el video también, con sus atributos escritos por la política.
 *
 *  Para que una página del servidor la dibuje con formato antes de hidratar, el servidor la
 *  limpia con la misma política y la pasa con `sanitized` (README, «Rich text on the server»). */
export const NoticiaConImagenesYVideo: Story = {
  name: "Noticia con imágenes y video",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const editor = await canvas.findByRole(
      "textbox",
      { name: "Cuerpo de la noticia" },
      { timeout: 8000 },
    );
    editor.focus();
    const selection = window.getSelection();
    selection?.selectAllChildren(editor);
    selection?.collapseToEnd();

    /* Pegar una foto: el campo dice que sube, y entra con su descripción. */
    const pegada = new DataTransfer();
    pegada.items.add(await foto("plaza-principal.png", 200));
    editor.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: pegada, bubbles: true, cancelable: true }),
    );
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent("Subiendo la imagen…"),
    );
    await expect(canvas.getByRole("button", { name: "Insertar imagen" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await waitFor(
      () =>
        expect(canvas.getByTestId("html")).toHaveTextContent(
          /<img src="data:image\/png;base64,[^"]+" alt="plaza principal">/,
        ),
      { timeout: 4000 },
    );

    /* Una que el servidor rechaza: el motivo, abajo del texto. */
    const archivo = canvasElement.querySelector<HTMLInputElement>('input[type="file"]');
    if (archivo === null) throw new Error("no file input");
    await userEvent.upload(archivo, await foto("pesada.png", 10));
    await expect(await canvas.findByRole("alert", {}, { timeout: 4000 })).toHaveTextContent(
      "La imagen pesa más de 5 MB.",
    );

    /* Un video: un enlace de otro sitio no entra; uno de YouTube entra sin cookies. */
    await userEvent.click(canvas.getByRole("button", { name: "Insertar video" }));
    const direccion = await within(document.body).findByLabelText("Dirección del video");
    await userEvent.type(direccion, "https://videos.example/v/1{Enter}");
    await expect(
      await within(document.body).findByText("Pegá el enlace de un video de YouTube, Vimeo."),
    ).toBeVisible();
    await userEvent.clear(direccion);
    await userEvent.type(direccion, "https://youtu.be/aqz-KE-bpKQ?t=30{Enter}");
    await waitFor(() =>
      expect(canvas.getByTestId("html")).toHaveTextContent(
        'src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?start=30"',
      ),
    );

    /* Leída: la dirección relativa queda, el enlace también, y cada video es un reproductor
       permitido con lo que la política escribe. */
    const leida = canvas.getByTestId("leida");
    await waitFor(() => expect(leida.querySelectorAll("iframe")).toHaveLength(2));
    await expect(leida.querySelector(`img[alt="La nueva sede, de frente"]`)).toHaveAttribute(
      "src",
      SEDE,
    );
    await expect(leida.querySelector('a[href="/noticias/convocatoria"]')).not.toBeNull();
    for (const marco of leida.querySelectorAll("iframe")) {
      await expect(marco.getAttribute("src") ?? "").toMatch(
        /^https:\/\/(?:www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/,
      );
      await expect(marco).toHaveAttribute("sandbox");
      await expect(marco).toHaveAttribute("title");
    }
  },
  render: function Render() {
    const [noticia, setNoticia] = useState(NOTICIA);
    return (
      <div className="grid max-w-6xl gap-6 lg:grid-cols-2">
        <div className="rounded-box border border-line bg-surface p-4">
          <Field
            label="Cuerpo de la noticia"
            hint="Pegá o soltá fotos; un video por su enlace."
          >
            <RichTextInput
              value={noticia}
              onChange={setNoticia}
              images={{ upload: subir }}
              embeds={["youtube", "vimeo"]}
            />
          </Field>
        </div>
        <div className="rounded-box border border-line bg-surface p-4">
          <div data-testid="leida">
            <RichTextValue value={noticia} embeds={["youtube", "vimeo"]} />
          </div>
          <p className="mt-4 text-micro text-muted">lo que recibe la aplicación:</p>
          <code
            data-testid="html"
            className="mt-1 block font-mono text-micro break-all text-ink"
          >
            {noticia}
          </code>
        </div>
      </div>
    );
  },
};

/** Un renglón de una lista, como lo copia Word: un párrafo con su marca escrita adelante, y en el
 *  estilo de qué lista es y a qué profundidad. */
const deWord = (marca: string, nivel: number, texto: string) =>
  `<p class=MsoListParagraph style='margin-left:${nivel * 36}.0pt;text-indent:-18.0pt;mso-list:l0 level${nivel} lfo1'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>${marca}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span></span><![endif]>${texto}<o:p></o:p></p>`;

const COPIADO_DE_WORD = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta name=ProgId content=Word.Document><style><!-- p.MsoNormal {margin:0cm} --></style></head><body lang=ES-BO><!--StartFragment--><p class=MsoNormal><b><span style='font-size:14.0pt'>Programa<o:p></o:p></span></b></p>${deWord("·", 1, "Acto central")}${deWord("o", 2, "Himno")}${deWord("·", 1, "Almuerzo")}<p class=MsoNormal>Requisitos:<o:p></o:p></p>${deWord("1.", 1, "Estar al día")}${deWord("2.", 1, "Inscribirse")}<p class=MsoNormal><img width=400 height=300 src="file:///C:/Users/ana/AppData/Local/Temp/msohtmlclip1/01/clip_image002.jpg"><o:p></o:p></p><p class=MsoNormal>Los esperamos.<o:p></o:p></p><!--EndFragment--></body></html>`;

const COPIADO_DE_EXCEL = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta name=ProgId content=Excel.Sheet></head><body><table border=0 cellpadding=0 cellspacing=0 style='border-collapse:collapse'><!--StartFragment--><tr height=21><td height=21>Curso</td><td>Fecha</td></tr><tr height=21><td height=21>NIA</td><td align=right>11/01/2027</td></tr><!--EndFragment--></table></body></html>`;

/** **Pegar desde Word y Excel.** Lo que copian trae sus mañas: Excel manda las celdas **y una foto
 *  de ellas** — entra la tabla, no la foto —; Word escribe una lista como párrafos con la viñeta
 *  tipeada — entra la lista — y nombra sus fotos por el disco de quien copió, donde nadie más las
 *  ve: no entran, y el campo lo dice para agregarlas con el botón. */
export const PegarDesdeWordYExcel: Story = {
  name: "Pegar desde Word y Excel",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const editor = await canvas.findByRole("textbox", {}, { timeout: 8000 });
    const html = () => canvas.getByTestId("html").textContent ?? "";
    const pegar = (copiado: string, foto?: File) => {
      editor.focus();
      window.getSelection()?.selectAllChildren(editor);
      const portapapeles = new DataTransfer();
      portapapeles.setData("text/html", copiado);
      if (foto !== undefined) portapapeles.items.add(foto);
      const clipboardData = { clipboardData: portapapeles, bubbles: true, cancelable: true };
      editor.dispatchEvent(new ClipboardEvent("paste", clipboardData));
    };

    pegar(COPIADO_DE_WORD);
    await waitFor(() => expect(html()).toContain("Los esperamos."));
    await expect(html()).toContain(
      "<ul><li><p>Acto central</p><ul><li><p>Himno</p></li></ul></li><li><p>Almuerzo</p></li></ul>",
    );
    await expect(html()).toContain(
      "<ol><li><p>Estar al día</p></li><li><p>Inscribirse</p></li></ol>",
    );
    await expect(html()).not.toContain("<img");
    await expect(canvas.getByRole("alert")).toHaveTextContent("No se pudo subir la imagen.");

    pegar(COPIADO_DE_EXCEL, await foto("image.png", 90));
    await waitFor(() => expect(html()).toContain("11/01/2027"));
    await expect(html()).toMatch(/<td[^>]*><p>NIA<\/p><\/td>/);
    await expect(html()).not.toContain("<img");

    /* Una foto copiada de una página trae su dirección y el archivo: se guarda el archivo. */
    pegar('<img src="https://ejemplo.bo/plaza.png" alt="">', await foto("plaza.png", 200));
    await waitFor(() => expect(html()).toContain('<img src="data:image/png'), {
      timeout: 4000,
    });
  },
  render: function Render() {
    const [programa, setPrograma] = useState("");
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <Field label="Programa">
          <RichTextInput
            value={programa}
            onChange={setPrograma}
            toolbar="full"
            images={{ upload: subir }}
          />
        </Field>
        <code data-testid="html" className="block font-mono text-micro break-all text-ink">
          {programa}
        </code>
      </div>
    );
  },
};

/** **Abrirlo no lo cambia.** Un texto guardado como lo escribió otro editor (`<b>`, sin `<p>`)
 *  se abre y no se toca: el campo no avisa ningún cambio — una ficha que lo tiene no pide
 *  «Guardar» por haberla abierto. Tiptap lo reescribe a su forma (`<strong>`), pero eso no es
 *  algo que la persona hizo. */
export const AbrirloNoLoCambia: Story = {
  render: function Render() {
    const [avisos, setAvisos] = useState(0);
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <Field label="Descripción">
          <RichTextInput
            value="Un curso de <b>auditoría</b> para colegiados."
            onChange={() => setAvisos((n) => n + 1)}
          />
        </Field>
        <p data-testid="avisos">{avisos}</p>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("textbox", { name: "Descripción" }, { timeout: 8000 });
    // Give the editor its mount and its effects: nothing the person did, nothing to tell.
    await new Promise((resolve) => setTimeout(resolve, 400));
    await expect(canvas.getByTestId("avisos")).toHaveTextContent("0");
  },
};
