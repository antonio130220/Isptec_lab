import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export function createPdfViewer({ canvas, iframe, statusEl, pageIndicator, zoomIndicator }) {
  let pdfDoc = null;
  let pageNumber = 1;
  let scale = 1.15;
  let rendering = false;
  let pendingPage = null;
  let currentUrl = "";

  function setStatus(message, visible = true) {
    statusEl.hidden = !visible;
    statusEl.textContent = message;
  }

  function updateChrome() {
    const total = pdfDoc?.numPages ?? 0;
    pageIndicator.textContent = total ? `Página ${pageNumber} de ${total}` : "Página —";
    zoomIndicator.textContent = `${Math.round(scale * 100)}%`;
  }

  async function renderPage(num) {
    if (!pdfDoc) return;
    rendering = true;
    const page = await pdfDoc.getPage(num);
    const viewport = page.getViewport({ scale });
    const context = canvas.getContext("2d", { alpha: false });
    const outputScale = window.devicePixelRatio || 1;
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;
    const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;
    await page.render({ canvasContext: context, viewport, transform }).promise;
    rendering = false;
    canvas.hidden = false;
    iframe.hidden = true;
    setStatus("", false);
    updateChrome();
    if (pendingPage !== null) {
      const next = pendingPage;
      pendingPage = null;
      await renderPage(next);
    }
  }

  function queueRender(num) {
    if (rendering) {
      pendingPage = num;
      return;
    }
    renderPage(num).catch((error) => {
      rendering = false;
      showFallback(error);
    });
  }

  function showFallback(error) {
    canvas.hidden = true;
    iframe.hidden = false;
    iframe.src = currentUrl;
    const reason = error?.message ? ` (${error.message})` : "";
    setStatus(`A pré-visualização nativa está disponível abaixo. Em alguns telemóveis, use “Abrir em nova aba”.${reason}`);
    pageIndicator.textContent = "Pré-visualização nativa";
  }

  async function open(url) {
    currentUrl = url;
    pdfDoc = null;
    pageNumber = 1;
    canvas.hidden = true;
    iframe.hidden = true;
    iframe.removeAttribute("src");
    setStatus("A carregar o PDF…");
    updateChrome();

    try {
      const response = await fetch(url, { method: "HEAD" });
      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || !contentType.includes("pdf")) {
        throw new Error("O ficheiro PDF ainda não está disponível neste lote.");
      }
      pdfDoc = await pdfjsLib.getDocument({ url, withCredentials: false }).promise;
      await renderPage(pageNumber);
    } catch (error) {
      try {
        const probe = await fetch(url);
        const probeType = probe.headers.get("content-type") || "";
        if (!probe.ok || !probeType.includes("pdf")) throw error;
        showFallback(error);
      } catch (fallbackError) {
        canvas.hidden = true;
        iframe.hidden = true;
        setStatus(fallbackError.message || "Não foi possível abrir este PDF.");
      }
    }
  }

  function close() {
    pdfDoc = null;
    currentUrl = "";
    canvas.hidden = true;
    iframe.hidden = true;
    iframe.removeAttribute("src");
  }

  function prev() {
    if (!pdfDoc || pageNumber <= 1) return;
    pageNumber -= 1;
    queueRender(pageNumber);
  }

  function next() {
    if (!pdfDoc || pageNumber >= pdfDoc.numPages) return;
    pageNumber += 1;
    queueRender(pageNumber);
  }

  function zoomIn() {
    scale = Math.min(2.4, Number((scale + 0.15).toFixed(2)));
    if (pdfDoc) queueRender(pageNumber);
    else updateChrome();
  }

  function zoomOut() {
    scale = Math.max(0.7, Number((scale - 0.15).toFixed(2)));
    if (pdfDoc) queueRender(pageNumber);
    else updateChrome();
  }

  updateChrome();

  return { open, close, prev, next, zoomIn, zoomOut };
}
