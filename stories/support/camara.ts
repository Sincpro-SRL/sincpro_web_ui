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
  }: {
    ancho?: number;
    alto?: number;
    dibujar?: (pincel: CanvasRenderingContext2D, paso: number) => void;
  } = {},
) {
  const dispositivos = navigator.mediaDevices;
  const original = dispositivos.getUserMedia.bind(dispositivos);
  const pistas: MediaStreamTrack[] = [];
  dispositivos.getUserMedia = async () => {
    if (respuesta === "niega") throw new DOMException("no", "NotAllowedError");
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
    },
  };
}
