import { createPdfViewer } from "./pdf-viewer.js";
import { previewMode } from "./preview.js";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;
const MAX_BASE_SCALE = 1.15;

export function createDocumentViewer({
  stage,
  canvas,
  iframe,
  imageEl,
  originalEl,
  statusEl,
  pageIndicator,
  zoomIndicator,
  prevButton,
  nextButton,
  zoomOutButton,
  zoomInButton,
}) {
  const pdfViewer = createPdfViewer({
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
  });

  let mode = "pdf";
  let zoom = 1;
  let imageReady = false;
  let session = 0;

  function hideMedia() {
    canvas.hidden = true;
    iframe.hidden = true;
    iframe.removeAttribute("src");
    imageEl.hidden = true;
    imageEl.removeAttribute("src");
    originalEl.hidden = true;
    originalEl.innerHTML = "";
  }

  function setOriginalChrome() {
    pageIndicator.textContent = "Original";
    zoomIndicator.textContent = "—";
    prevButton.disabled = true;
    nextButton.disabled = true;
    zoomOutButton.disabled = true;
    zoomInButton.disabled = true;
  }

  function fitImageScale() {
    const style = getComputedStyle(stage);
    const available = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const natural = imageEl.naturalWidth || 1;
    return Math.min(MAX_BASE_SCALE, available / natural);
  }

  function renderImage() {
    if (!imageReady) return;
    const scale = fitImageScale() * zoom;
    imageEl.style.width = `${Math.max(1, Math.floor(imageEl.naturalWidth * scale))}px`;
    imageEl.style.height = `${Math.max(1, Math.floor(imageEl.naturalHeight * scale))}px`;
    imageEl.hidden = false;
    pageIndicator.textContent = "Página 1 de 1";
    zoomIndicator.textContent = `${Math.round(zoom * 100)}%`;
    prevButton.disabled = true;
    nextButton.disabled = true;
    zoomOutButton.disabled = zoom <= MIN_ZOOM;
    zoomInButton.disabled = zoom >= MAX_ZOOM;
    statusEl.hidden = true;
    statusEl.textContent = "";
  }

  function close() {
    session += 1;
    pdfViewer.close();
    hideMedia();
    imageReady = false;
    zoom = 1;
    mode = "pdf";
  }

  function openPdf(url) {
    close();
    mode = "pdf";
    hideMedia();
    pdfViewer.open(url);
  }

  function openImage(url, alt) {
    close();
    const current = session;
    mode = "image";
    zoom = 1;
    imageReady = false;
    hideMedia();
    stage.scrollTo(0, 0);
    statusEl.hidden = false;
    statusEl.textContent = "A carregar a fotografia…";
    pageIndicator.textContent = "Página —";
    zoomIndicator.textContent = "100%";
    prevButton.disabled = true;
    nextButton.disabled = true;
    zoomOutButton.disabled = true;
    zoomInButton.disabled = true;

    imageEl.alt = alt || "Fotografia do documento";
    imageEl.onload = () => {
      if (current !== session) return;
      imageReady = true;
      renderImage();
    };
    imageEl.onerror = () => {
      if (current !== session) return;
      statusEl.hidden = false;
      statusEl.textContent = "Não foi possível abrir esta fotografia. Use o botão de descarga.";
    };
    imageEl.src = url;
  }

  function openOriginal(cardHtml) {
    close();
    mode = "original";
    hideMedia();
    originalEl.hidden = false;
    originalEl.innerHTML = cardHtml;
    statusEl.hidden = true;
    statusEl.textContent = "";
    setOriginalChrome();
  }

  function open(item, url, originalCardHtml) {
    const nextMode = previewMode(item);
    if (nextMode === "image") openImage(url, item.title);
    else if (nextMode === "original") openOriginal(originalCardHtml);
    else openPdf(url);
  }

  function setZoom(value) {
    if (mode !== "image" || !imageReady) return;
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    renderImage();
  }

  let resizeTimer = 0;
  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (mode === "image") renderImage();
    }, 150);
  });

  return {
    open,
    close,
    prev: () => {
      if (mode === "pdf") pdfViewer.prev();
    },
    next: () => {
      if (mode === "pdf") pdfViewer.next();
    },
    zoomIn: () => {
      if (mode === "pdf") pdfViewer.zoomIn();
      else setZoom(zoom + ZOOM_STEP);
    },
    zoomOut: () => {
      if (mode === "pdf") pdfViewer.zoomOut();
      else setZoom(zoom - ZOOM_STEP);
    },
  };
}
