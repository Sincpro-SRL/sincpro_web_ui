/** Un cuadrado que se mueve: alcanza para una foto o un video. */
function cuadrado(pincel: CanvasRenderingContext2D, paso: number) {
  pincel.fillStyle = "rgb(200, 30, 30)";
  pincel.fillRect(0, 0, 320, 180);
  pincel.fillStyle = "rgb(255, 255, 255)";
  pincel.fillRect((paso * 5) % 300, 80, 20, 20);
}

/** Una cámara que anda en una prueba: lo que un lienzo dibuja, como video. A la del equipo no se
 *  le pide nada. */
export function camaraDePrueba(
  respuesta: "da" | "niega",
  {
    ancho = 320,
    alto = 180,
    dibujar = cuadrado,
    camaras = ["unica"],
    microfono = true,
  }: {
    ancho?: number;
    alto?: number;
    dibujar?: (pincel: CanvasRenderingContext2D, paso: number) => void;
    /** Las cámaras web del equipo, por su id: ninguna dice para dónde mira. */
    camaras?: readonly string[];
    /** `false`: pedir también el sonido se rechaza entero, como hace el navegador. */
    microfono?: boolean;
  } = {},
) {
  const dispositivos = navigator.mediaDevices;
  const original = dispositivos.getUserMedia.bind(dispositivos);
  const listar = dispositivos.enumerateDevices.bind(dispositivos);
  const pistas: MediaStreamTrack[] = [];
  dispositivos.enumerateDevices = async () =>
    camaras.map((deviceId) => ({ deviceId, kind: "videoinput" }) as MediaDeviceInfo);
  dispositivos.getUserMedia = async (pedido) => {
    if (respuesta === "niega") throw new DOMException("no", "NotAllowedError");
    if (!microfono && pedido?.audio === true) throw new DOMException("no", "NotFoundError");
    const video = pedido?.video as MediaTrackConstraints | undefined;
    const pedida = video?.deviceId as { exact: string } | undefined;
    const cual = pedida?.exact ?? camaras[0]!;
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const pincel = lienzo.getContext("2d")!;
    let paso = 0;
    const cuadro = () => {
      dibujar(pincel, paso);
      paso += 1;
    };
    cuadro();
    const reloj = setInterval(cuadro, 40);
    const flujo = lienzo.captureStream(25);
    for (const pista of flujo.getTracks()) {
      pistas.push(pista);
      pista.getSettings = () => ({ deviceId: cual, width: ancho, height: alto });
      const parar = pista.stop.bind(pista);
      pista.stop = () => {
        clearInterval(reloj);
        parar();
      };
    }
    return flujo;
  };
  return {
    pistas,
    devolver: () => {
      dispositivos.getUserMedia = original;
      dispositivos.enumerateDevices = listar;
    },
  };
}

/** Un micrófono que anda en una prueba: un tono parejo, o nada. */
export function microfonoDePrueba(respuesta: "suena" | "callado" | "niega") {
  const dispositivos = navigator.mediaDevices;
  const original = dispositivos.getUserMedia.bind(dispositivos);
  const pistas: MediaStreamTrack[] = [];
  const contexto = new AudioContext();
  dispositivos.getUserMedia = async () => {
    if (respuesta === "niega") throw new DOMException("no", "NotAllowedError");
    const salida = contexto.createMediaStreamDestination();
    const tono = contexto.createOscillator();
    const volumen = contexto.createGain();
    volumen.gain.value = respuesta === "suena" ? 0.4 : 0;
    tono.connect(volumen).connect(salida);
    tono.start();
    pistas.push(...salida.stream.getTracks());
    return salida.stream;
  };
  return {
    pistas,
    devolver: () => {
      dispositivos.getUserMedia = original;
      void contexto.close();
    },
  };
}
