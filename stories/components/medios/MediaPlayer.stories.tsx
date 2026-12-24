import {
  FilePreview,
  Gallery,
  type MediaMoment,
  MediaPlayer,
  type MediaPlayerProps,
  transcriptOf,
  VideoClip,
} from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { voiceSample } from "../../support/audio";
import { onSlowPage } from "../../support/hydrate";

/**
 * Context: **una grabación sobre la que se trabaja** — la llamada con un cliente, el video de una
 * inspección, la capacitación que todos tienen que ver. El navegador la reproduce; lo que un
 * equipo hace con media hora de llamada es volver al minuto donde se acordó el precio: necesita
 * ese minuto con nombre, saltar ahí, y las palabras.
 *
 * El reproductor es el del navegador, con sus controles (teclado, lector de pantalla, pantalla
 * completa, subtítulos). Esto dibuja lo que va alrededor: diez segundos atrás, la velocidad, los
 * momentos y la transcripción.
 */
const meta = {
  title: "3 · Componentes/Medios/Grabación · momentos y transcripción",
  component: MediaPlayer,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Un audio o un video con lo que un equipo le agrega: momentos con nombre («Anotar en 0:42»), la transcripción que acompaña y la velocidad. El reproductor es el del navegador. `transcriptOf` lee un archivo `.vtt` o `.srt`. La aplicación guarda los momentos (`onAddMoment`) y los devuelve en `moments`.",
      },
    },
  },
} satisfies Meta<typeof MediaPlayer>;

export default meta;
type Story = StoryObj<typeof meta>;

const LLAMADA = voiceSample(24);

/* What a transcription service gives, as it gives it. */
const TRANSCRIPCION = transcriptOf(`WEBVTT

1
00:00:00.500 --> 00:00:03.000
<v Ana>Ferretería Sur, buen día.</v>

2
00:00:03.200 --> 00:00:07.000
<v Luis>Hola, Ana. Llamo por las bombas que cotizaste ayer.</v>

3
00:00:07.400 --> 00:00:11.800
<v Ana>Sí. ¿Y si llevo veinte, qué precio me hacés?</v>

4
00:00:12.000 --> 00:00:16.500
<v Luis>Con veinte te puedo hacer un 8&nbsp;% menos, entregadas el jueves.</v>

5
00:00:17.000 --> 00:00:20.000
<v Ana>Cerramos entonces. Mandame la orden.</v>
`);

const MOMENTOS: readonly MediaMoment[] = [
  { id: "m2", at: 12, label: "Ofrece 8 % por veinte", by: "Luis" },
  { id: "m1", at: 7, label: "Pide precio por volumen", by: "Luis" },
  { id: "m3", at: 17, label: "Acepta", by: "Carla" },
];

/** An hour of a call, a line every ten seconds. */
const LARGA = Array.from({ length: 60 }, (_, index) => ({
  at: index * 0.4,
  text: `Punto ${index + 1} de la reunión`,
}));

/** A little application around it: it stores what is written, or refuses it. */
function ConGuardado({
  falla = false,
  ...props
}: Omit<MediaPlayerProps, "onAddMoment" | "onRemoveMoment"> & { falla?: boolean }) {
  const [momentos, setMomentos] = useState(props.moments ?? []);
  return (
    <MediaPlayer
      {...props}
      moments={momentos}
      onAddMoment={async ({ at, label }) => {
        await new Promise((resolve) => setTimeout(resolve, 60));
        if (falla) throw new Error("sin conexión");
        setMomentos((now) => [...now, { id: `n${now.length}`, at, label, by: "Yo" }]);
      }}
      onRemoveMoment={(one) =>
        setMomentos((now) => now.filter((other) => other.id !== one.id))
      }
    />
  );
}

const elAudio = (canvasElement: HTMLElement) => canvasElement.querySelector("audio")!;

/** Moved without playing, as the browser's own bar does. */
async function mover(canvasElement: HTMLElement, segundos: number) {
  const audio = elAudio(canvasElement);
  await waitFor(() => expect(audio.readyState).toBeGreaterThan(0));
  audio.currentTime = segundos;
}

/**
 * **La llamada con un cliente.** Los momentos van en orden de minuto aunque hayan llegado
 * desordenados; tocar uno lleva ahí y reproduce. La transcripción marca lo que se está diciendo.
 */
export const Llamada: Story = {
  args: { src: LLAMADA, name: "Llamada con Ferretería Sur.wav" },
  render: (args) => (
    <div className="max-w-2xl">
      <ConGuardado
        {...args}
        moments={MOMENTOS}
        transcript={TRANSCRIPCION}
        transcriptBy="assistant"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const audio = elAudio(canvasElement);
    await expect(audio.controls).toBe(true);
    const momentos = within(canvas.getByRole("list", { name: "Momentos" }));
    await expect(momentos.getAllByRole("listitem").map((one) => one.textContent)).toEqual([
      "0:07Pide precio por volumenLuis",
      "0:12Ofrece 8 % por veinteLuis",
      "0:17AceptaCarla",
    ]);
    /* A silent recording in a test: what matters is where it is. */
    audio.muted = true;
    await waitFor(() => expect(audio.readyState).toBeGreaterThan(0));
    await userEvent.click(momentos.getByRole("button", { name: "Ir a 0:12" }));
    await waitFor(() => expect(audio.currentTime).toBeGreaterThanOrEqual(12));
    await waitFor(() => expect(audio.paused).toBe(false));
    audio.pause();
    const lineas = within(canvas.getByRole("list", { name: "Transcripción" }));
    await waitFor(() =>
      expect(lineas.getByText(/8 % menos, entregadas/).closest("li")).toHaveAttribute(
        "aria-current",
        "true",
      ),
    );
    await expect(canvas.getByText("Transcripción automática")).toBeVisible();
  },
};

/** **Anotar un minuto**: se pausa, el minuto ya está puesto, y Enter lo guarda en su lugar. */
export const AnotarUnMinuto: Story = {
  args: { src: LLAMADA, name: "Llamada con Ferretería Sur.wav" },
  render: (args) => (
    <div className="max-w-2xl">
      <ConGuardado {...args} moments={MOMENTOS} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await mover(canvasElement, 9);
    await userEvent.click(await canvas.findByRole("button", { name: "Anotar en 0:09" }));
    const campo = await canvas.findByRole("textbox", { name: "Anotar en 0:09" });
    await waitFor(() => expect(campo).toHaveFocus());
    await userEvent.type(campo, "Quiere entrega urgente{Enter}");
    const momentos = within(canvas.getByRole("list", { name: "Momentos" }));
    await waitFor(() =>
      expect(momentos.getAllByRole("listitem")[1]).toHaveTextContent(
        "0:09Quiere entrega urgente",
      ),
    );
    /* Closed, the focus is back where it was opened from. */
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: /^Anotar en/ })).toHaveFocus(),
    );
    await userEvent.click(
      momentos.getByRole("button", { name: "Quitar «Quiere entrega urgente»" }),
    );
    await waitFor(() => expect(momentos.getAllByRole("listitem")).toHaveLength(3));
  },
};

/** **No se pudo guardar**: se dice, y lo escrito sigue ahí para mandarlo de nuevo. */
export const LaNotaNoSeGuardo: Story = {
  args: { src: LLAMADA, name: "Llamada con Ferretería Sur.wav" },
  render: (args) => (
    <div className="max-w-2xl">
      <ConGuardado {...args} falla />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Anotar en 0:00" }));
    const campo = await canvas.findByRole("textbox", { name: "Anotar en 0:00" });
    await userEvent.type(campo, "Saluda{Enter}");
    await expect(await canvas.findByRole("alert")).toHaveTextContent("no se guardó");
    await expect(campo).toHaveValue("Saluda");
    await userEvent.type(campo, "{Escape}");
    await waitFor(() => expect(canvas.queryByRole("textbox")).toBeNull());
  },
};

/** **La velocidad** es la del navegador: cambiada en su menú, se ve acá también. */
export const Velocidad: Story = {
  args: { src: LLAMADA, name: "Llamada con Ferretería Sur.wav" },
  render: (args) => (
    <div className="max-w-2xl">
      <MediaPlayer {...args} startAt={12} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const audio = elAudio(canvasElement);
    await waitFor(() => expect(audio.currentTime).toBe(12));
    await userEvent.click(canvas.getByRole("radio", { name: "1,5×" }));
    await expect(audio.playbackRate).toBe(1.5);
    audio.playbackRate = 0.75;
    await waitFor(() => expect(canvas.getByRole("radio", { name: "0,75×" })).toBeChecked());
    await userEvent.click(canvas.getByRole("button", { name: "Retroceder 10 segundos" }));
    await waitFor(() => expect(audio.currentTime).toBe(2));
    await userEvent.click(canvas.getByRole("button", { name: "Retroceder 10 segundos" }));
    await waitFor(() => expect(audio.currentTime).toBe(0));
  },
};

const FACHADA = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="hsl(205 35% 82%)"/><rect y="250" width="640" height="110" fill="hsl(30 18% 55%)"/><rect x="150" y="110" width="340" height="170" fill="hsl(28 30% 72%)"/><rect x="290" y="190" width="60" height="90" fill="hsl(28 35% 38%)"/><path d="M180 130l70 90" stroke="hsl(10 60% 40%)" stroke-width="5"/></svg>',
)}`;

/** **El video de una inspección**: en un escritorio los momentos van al costado; en el teléfono,
 *  abajo. */
export const Inspeccion: Story = {
  /* The sound alone, in a video's place: the story plays offline and shows its still. */
  args: {
    src: LLAMADA,
    name: "Inspección de la fachada.mp4",
    poster: FACHADA,
    moments: [
      { id: "i1", at: 3, label: "Fisura junto a la ventana izquierda", by: "Rosa" },
      { id: "i2", at: 14, label: "Humedad en el zócalo", by: "Rosa" },
    ],
  },
  play: async ({ canvasElement }) => {
    const video = canvasElement.querySelector("video")!;
    await expect(video.poster).toBe(FACHADA);
    const lista = within(canvasElement).getByRole("list", { name: "Momentos" });
    await expect(lista.getBoundingClientRect().left).toBeGreaterThan(
      video.getBoundingClientRect().right,
    );
  },
};

/** **Una a la vez**: empezar una detiene la otra, que conserva su lugar. */
export const UnaALaVez: Story = {
  args: { src: LLAMADA, name: "Primera llamada.wav" },
  render: () => (
    <div className="flex max-w-xl flex-col gap-6">
      <MediaPlayer src={LLAMADA} name="Primera llamada.wav" />
      <MediaPlayer src={`${LLAMADA}#2`} name="Segunda llamada.wav" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [primera, segunda] = [...canvasElement.querySelectorAll("audio")] as [
      HTMLAudioElement,
      HTMLAudioElement,
    ];
    primera.muted = true;
    segunda.muted = true;
    await primera.play();
    await waitFor(() => expect(primera.currentTime).toBeGreaterThan(0));
    await segunda.play();
    await waitFor(() => expect(primera.paused).toBe(true));
    await expect(primera.currentTime).toBeGreaterThan(0);
    segunda.pause();
  },
};

/** **Se lee otra parte mientras suena**: la transcripción acompaña hasta que alguien la corre para
 *  leer más abajo. Ahí se queda, con el dedo igual que con el mouse, y un botón vuelve. */
export const LeerOtraParte: Story = {
  args: { src: LLAMADA, name: "Reunión de obra.wav", transcript: LARGA },
  render: (args) => (
    <div className="max-w-xl">
      <MediaPlayer {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const caja = canvas.getByRole("list", { name: "Transcripción" });
    const diciendo = () => caja.querySelector("[aria-current]")!;
    const seVe = (linea: Element) => {
      const { top, bottom } = linea.getBoundingClientRect();
      const box = caja.getBoundingClientRect();
      return top >= box.top - 1 && bottom <= box.bottom + 1;
    };
    /* A minute pressed with the mouse leaves the focus on its button: it follows all the same. */
    elAudio(canvasElement).muted = true;
    await userEvent.click(canvas.getAllByRole("button", { name: "Ir a 0:00" })[0]!);
    elAudio(canvasElement).pause();
    await userEvent.unhover(caja);
    await mover(canvasElement, 12);
    await waitFor(() => expect(diciendo()).toHaveTextContent("Punto 31 de la reunión"));
    await waitFor(() => expect(seVe(diciendo())).toBe(true));
    await expect(canvas.queryByRole("button", { name: "Volver a lo que suena" })).toBeNull();

    caja.scrollTop = 0;
    const volver = await canvas.findByRole("button", { name: "Volver a lo que suena" });
    await mover(canvasElement, 16);
    await waitFor(() => expect(diciendo()).toHaveTextContent("Punto 41 de la reunión"));
    await expect(caja.scrollTop).toBe(0);
    await userEvent.click(volver);
    await waitFor(() => expect(seVe(diciendo())).toBe(true));
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: "Volver a lo que suena" })).toBeNull(),
    );
  },
};

/** **Un momento que no se pudo quitar** sigue en la lista, y se dice. */
export const NoSePudoQuitar: Story = {
  args: {
    src: LLAMADA,
    name: "Llamada con Ferretería Sur.wav",
    moments: MOMENTOS,
    onRemoveMoment: async () => {
      throw new Error("sin conexión");
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Quitar «Acepta»" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "No se pudo quitar «Acepta».",
    );
    await expect(canvas.getByText("Acepta")).toBeVisible();
  },
};

/** **Una a la vez, esté donde esté**: la vista previa de un archivo, el video de un mensaje y el de
 *  una galería se detienen entre ellos. */
export const UnaALaVezEnTodaLaPagina: Story = {
  args: { src: LLAMADA, name: "Llamada.wav" },
  render: () => (
    <div className="grid max-w-3xl grid-cols-2 gap-6">
      <FilePreview file={{ name: "Llamada.wav", url: LLAMADA }} />
      <FilePreview
        file={{ name: "Recorrido.mp4", url: `${LLAMADA}#2`, thumbnail: FACHADA }}
      />
      <VideoClip src={`${LLAMADA}#3`} title="Mirá esto" poster={FACHADA} />
      <Gallery
        zoom={false}
        images={[{ src: FACHADA, alt: "La fachada", video: `${LLAMADA}#4` }]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const todas = [...canvasElement.querySelectorAll<HTMLMediaElement>("audio, video")];
    await expect(todas).toHaveLength(4);
    await expect((todas[1] as HTMLVideoElement).poster).toBe(FACHADA);
    for (const una of todas) {
      una.muted = true;
      await una.play();
      await waitFor(() => expect(todas.filter((otra) => !otra.paused)).toEqual([una]));
    }
    todas.at(-1)?.pause();
  },
};

/** **Una página que armó el servidor**: la grabación ya se conocía cuando React llegó, y empieza
 *  igual en el minuto del enlace. */
export const ArmadaPorElServidor: Story = {
  args: { src: LLAMADA, name: "Llamada.wav", startAt: 12 },
  render: () => <div data-hueco />,
  play: async ({ canvasElement, args }) => {
    const hueco = canvasElement.querySelector<HTMLElement>("[data-hueco]")!;
    await onSlowPage(
      hueco,
      <MediaPlayer {...args} />,
      () => elAudio(canvasElement).readyState > 0,
      () => waitFor(() => expect(elAudio(canvasElement).currentTime).toBe(12)),
    );
    hueco.textContent = "La llamada empezó en el minuto pedido.";
  },
};
