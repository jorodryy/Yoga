interface VideoConWebkit extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function abrirPantallaCompleta(video: HTMLVideoElement | null): void {
  if (!video) {
    return;
  }

  const elemento = video as VideoConWebkit;

  if (typeof elemento.webkitEnterFullscreen === "function") {
    elemento.webkitEnterFullscreen();
    return;
  }

  if (typeof elemento.requestFullscreen === "function") {
    elemento.requestFullscreen().catch(() => {});
    return;
  }

  if (typeof elemento.webkitRequestFullscreen === "function") {
    elemento.webkitRequestFullscreen();
  }
}
