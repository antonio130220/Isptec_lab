import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const MAX_BASE_SCALE = 1.15;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;
// O Safari no iOS não desenha canvas acima de ~16,7 milhões de píxeis.
const MAX_CANVAS_PIXELS = 16_000_000;

export function createPdfViewer({
  stage,
  canvas,
  iframe,
  statusEl,
  pageIndicator,
  zoomIndicator,
  prevButton,
  nextButton,
  zoomOutButton,
  zoomInButton,
}) {
  let pdfDoc = null;
  let loadingTask = null;
  let renderTask = null;
  let pageNumber = 1;
  let zoom = 1;
  let currentUrl = "";
  // Cada abertura/desenho recebe um número; resultados antigos são ignorados.
  let session = 0;
  let renderId = 0;

  function setStatus(message) {
    statusEl.hidden = !message;
    statusEl.textContent = message;
  }

  function updateChrome() {
    const total = pdfDoc?.numPages ?? 0;
    pageIndicator.textContent = total ? `Página ${pageNumber} de ${total}` : "Página —";
    zoomIndicator.textContent = `${Math.round(zoom * 100)}%`;
    prevButton.disabled = !total || pageNumber <= 1;
    nextButton.disabled = !total || pageNumber >= total;
    zoomOutButton.disabled = !total || zoom <= MIN_ZOOM;
    zoomInButton.disabled = !total || zoom >= MAX_ZOOM;
  }

  // Escala que faz a página caber na largura disponível (100% de zoom).
  function fitScale(page) {
    const style = getComputedStyle(stage);
    const available = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return Math.min(MAX_BASE_SCALE, available / page.getViewport({ scale: 1 }).width);
  }

  async function renderPage() {
    const id = ++renderId;
    if (renderTask) {
      renderTask.cancel();
      await renderTask.promise.catch(() => {});
    }
    if (id !== renderId || !pdfDoc) return;

    const page = await pdfDoc.getPage(pageNumber);
    if (id !== renderId) return;

    const viewport = page.getViewport({ scale: fitScale(page) * zoom });
    const outputScale = Math.min(
      window.devicePixelRatio || 1,
      Math.sqrt(MAX_CANVAS_PIXELS / (viewport.width * viewport.height)),
    );
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const task = page.render({
      canvasContext: canvas.getContext("2d", { alpha: false }),
      viewport,
      transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null,
    });
    renderTask = task;
    try {
      await task.promise;
    } catch (error) {
      if (error?.name === "RenderingCancelledException") return;
      throw error;
    } finally {
      if (renderTask === task) renderTask = null;
    }
    if (id !== renderId) return;
    canvas.hidden = false;
    setStatus("");
  }

  function showFallback() {
    canvas.hidden = true;
    iframe.hidden = false;
    iframe.src = currentUrl;
    setStatus("A mostrar o PDF no leitor do navegador. Se não aparecer, use “Abrir em nova aba”.");
  }

  function refresh() {
    updateChrome();
    const current = session;
    return renderPage().catch((error) => {
      if (current !== session) return;
      console.error(error);
      showFallback();
    });
  }

  function close() {
    session += 1;
    renderId += 1;
    renderTask?.cancel();
    loadingTask?.destroy();
    loadingTask = null;
    pdfDoc = null;
    currentUrl = "";
    canvas.hidden = true;
    iframe.hidden = true;
    iframe.removeAttribute("src");
  }

  async function open(url) {
    close();
    const current = session;
    currentUrl = url;
    pageNumber = 1;
    zoom = 1;
    stage.scrollTo(0, 0);
    setStatus("A carregar o PDF…");
    updateChrome();

    const task = pdfjsLib.getDocument({ url });
    loadingTask = task;
    try {
      const loaded = await task.promise;
      if (current !== session) return;
      pdfDoc = loaded;
    } catch (error) {
      if (current !== session) return;
      console.error(error);
      setStatus("Não foi possível abrir este PDF. Verifique a ligação e tente novamente.");
      return;
    }
    await refresh();
  }

  function goTo(number) {
    if (!pdfDoc || number < 1 || number > pdfDoc.numPages) return;
    pageNumber = number;
    stage.scrollTo(0, 0);
    refresh();
  }

  function setZoom(value) {
    if (!pdfDoc) return;
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    refresh();
  }

  let resizeTimer = 0;
  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (pdfDoc && iframe.hidden) refresh();
    }, 150);
  });

  updateChrome();

  return {
    open,
    close,
    prev: () => goTo(pageNumber - 1),
    next: () => goTo(pageNumber + 1),
    zoomIn: () => setZoom(zoom + ZOOM_STEP),
    zoomOut: () => setZoom(zoom - ZOOM_STEP),
  };
}
