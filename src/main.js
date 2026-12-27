import {
  calendarYears,
  complementaryInstitution,
  filterCatalog,
  formatFileSize,
  sortCatalog,
  shortTypeLabel,
  typeLabel,
  uniqueSorted,
  yearLabel,
  buildSearchBlob,
} from "./search.js";
import { createPdfViewer } from "./pdf-viewer.js";

const SUBJECT_ORDER = [
  "Física Geral I",
  "Física Geral III",
  "Mecânica",
  "Física Geral II",
  "Física Geral",
];

const TYPE_ORDER = [
  { value: "", label: "Todos" },
  { value: "prova", label: "Provas" },
  { value: "ficha", label: "Fichas" },
  { value: "apontamento", label: "Apontamentos" },
];

const state = {
  query: "",
  subject: "",
  type: "",
  year: "",
  professor: "",
  onlySolution: false,
  includeComplementary: true,
  sort: "recent",
};

let catalog = [];
let lastFocus = null;
let savedScroll = 0;

// Respeita a pasta onde o site for publicado (ex.: /Isptec_lab/ no GitHub Pages).
function assetUrl(path) {
  return `${import.meta.env.BASE_URL}${String(path).replace(/^\/+/, "")}`;
}

const els = {
  counter: document.getElementById("doc-counter"),
  search: document.getElementById("search-input"),
  searchClear: document.getElementById("search-clear"),
  searchShortcut: document.getElementById("search-shortcut"),
  subjectStrip: document.getElementById("subject-strip"),
  facetSubjects: document.getElementById("facet-subjects"),
  facetTypes: document.getElementById("facet-types"),
  facetYears: document.getElementById("facet-years"),
  professor: document.getElementById("filter-professor"),
  solution: document.getElementById("filter-solution"),
  complementary: document.getElementById("filter-complementary"),
  filtersToggle: document.getElementById("filters-toggle"),
  filtersClose: document.getElementById("filters-close"),
  filtersCount: document.getElementById("filters-count"),
  sidebar: document.getElementById("facet-sidebar"),
  sheetBackdrop: document.getElementById("sheet-backdrop"),
  activeFilters: document.getElementById("active-filters"),
  resultCount: document.getElementById("result-count"),
  sort: document.getElementById("sort-select"),
  list: document.getElementById("doc-list"),
  empty: document.getElementById("empty-state"),
  emptyReset: document.getElementById("empty-reset"),
  background: document.querySelectorAll(".skip-link, .topbar, .mobile-tools, .workspace"),
  previewRoot: document.getElementById("preview-root"),
  previewBackdrop: document.getElementById("preview-backdrop"),
  previewClose: document.getElementById("preview-close"),
  previewTitle: document.getElementById("preview-title"),
  previewMeta: document.getElementById("preview-meta"),
  previewKeywords: document.getElementById("preview-keywords"),
  previewFullscreen: document.getElementById("preview-fullscreen"),
  previewDownload: document.getElementById("preview-download"),
  pagePrev: document.getElementById("page-prev"),
  pageNext: document.getElementById("page-next"),
  zoomOut: document.getElementById("zoom-out"),
  zoomIn: document.getElementById("zoom-in"),
};

const viewer = createPdfViewer({
  stage: document.getElementById("preview-stage"),
  canvas: document.getElementById("preview-canvas"),
  iframe: document.getElementById("preview-iframe"),
  statusEl: document.getElementById("preview-status"),
  pageIndicator: document.getElementById("page-indicator"),
  zoomIndicator: document.getElementById("zoom-indicator"),
  prevButton: els.pagePrev,
  nextButton: els.pageNext,
  zoomOutButton: els.zoomOut,
  zoomInButton: els.zoomIn,
});

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function countBy(predicate) {
  return catalog.filter(predicate).length;
}

function yearDisplay(item) {
  if (item.year) return item.year;
  if (item.years_covered?.length) {
    const years = item.years_covered.map(Number);
    return `${Math.min(...years)}–${Math.max(...years)}`;
  }
  return "—";
}

function metadataLine(item) {
  const pages = item.page_count === 1 ? "1 pág." : `${item.page_count} págs.`;
  const bits = [
    item.subject,
    item.professor ? `Prof. ${item.professor}` : null,
    item.exam_phase,
    pages,
    formatFileSize(item.web_file_size_bytes ?? item.file_size_bytes),
  ].filter(Boolean);
  if (item.is_external) bits.push(`Complementar (${complementaryInstitution(item)})`);
  return bits.join(" · ");
}

function populateFacets() {
  const subjects = [
    { value: "", label: "Todas", count: catalog.length },
    ...SUBJECT_ORDER.filter((subject) => catalog.some((item) => item.subject === subject)).map((subject) => ({
      value: subject,
      label: subject,
      count: countBy((item) => item.subject === subject),
    })),
  ];

  els.facetSubjects.innerHTML = subjects
    .map(
      (subject) => `
        <button type="button" class="facet-item" data-subject="${escapeHtml(subject.value)}">
          <span>${escapeHtml(subject.label)}</span>
          <span class="facet-count">${subject.count}</span>
        </button>
      `,
    )
    .join("");

  els.subjectStrip.innerHTML = subjects
    .map(
      (subject) => `
        <button type="button" class="subject-pill" data-subject="${escapeHtml(subject.value)}">
          ${escapeHtml(subject.label === "Todas" ? "Todas" : subject.label.replace("Física ", ""))}
        </button>
      `,
    )
    .join("");

  els.facetTypes.innerHTML = TYPE_ORDER.map((type) => {
    const count = type.value ? countBy((item) => item.type === type.value) : catalog.length;
    return `
      <button type="button" class="facet-item" data-type="${escapeHtml(type.value)}">
        <span>${escapeHtml(type.label)}</span>
        <span class="facet-count">${count}</span>
      </button>
    `;
  }).join("");

  const years = calendarYears(catalog);
  els.facetYears.innerHTML = [
    ...years.map(
      (year) => `<button type="button" class="year-chip" data-year="${escapeHtml(year)}">${escapeHtml(year)}</button>`,
    ),
    `<button type="button" class="year-chip" data-year="__none__">s/d</button>`,
  ].join("");

  els.professor.innerHTML = `<option value="">Todos</option>`;
  for (const professor of uniqueSorted(catalog.map((item) => item.professor))) {
    const option = document.createElement("option");
    option.value = professor;
    option.textContent = professor;
    els.professor.append(option);
  }
}

function activeFilters() {
  const chips = [];
  if (state.query) chips.push({ key: "query", label: `“${state.query}”` });
  if (state.subject) chips.push({ key: "subject", label: state.subject });
  if (state.type) chips.push({ key: "type", label: typeLabel(state.type) });
  if (state.year) chips.push({ key: "year", label: state.year === "__none__" ? "Sem data" : state.year });
  if (state.professor) chips.push({ key: "professor", label: state.professor });
  if (state.onlySolution) chips.push({ key: "onlySolution", label: "Só com resolução" });
  if (!state.includeComplementary) chips.push({ key: "includeComplementary", label: "Sem complementar" });
  return chips;
}

function syncControls() {
  els.searchClear.hidden = !state.query;
  els.searchShortcut.hidden = Boolean(state.query);
  els.solution.checked = state.onlySolution;
  els.complementary.checked = state.includeComplementary;
  els.professor.value = state.professor;
  els.sort.value = state.sort;

  for (const button of document.querySelectorAll("[data-subject]")) {
    button.classList.toggle("is-active", button.dataset.subject === state.subject);
  }
  for (const button of document.querySelectorAll("[data-type]")) {
    button.classList.toggle("is-active", button.dataset.type === state.type);
  }
  for (const button of document.querySelectorAll("[data-year]")) {
    button.classList.toggle("is-active", button.dataset.year === state.year);
  }

  const chips = activeFilters();
  els.activeFilters.hidden = chips.length === 0;
  els.activeFilters.innerHTML = chips
    .map((chip) => `<button type="button" class="filter-chip" data-clear="${chip.key}">${escapeHtml(chip.label)} ×</button>`)
    .join("");

  const facetCount = chips.filter((chip) => chip.key !== "query").length;
  els.filtersCount.hidden = facetCount === 0;
  els.filtersCount.textContent = String(facetCount);
}

function currentResults() {
  return sortCatalog(
    filterCatalog(catalog, {
      ...state,
      professor: state.professor,
    }),
    state.sort,
  );
}

function renderRows(items) {
  els.list.innerHTML = items
    .map((item) => {
      const type = shortTypeLabel(item.type);
      return `
        <article class="doc-row" data-id="${escapeHtml(item.id)}">
          <div class="doc-main">
            <h2 class="doc-title"><button type="button" data-preview="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button></h2>
            <p class="doc-meta">${escapeHtml(metadataLine(item))}</p>
            <p class="doc-meta-mobile">${escapeHtml(type)} · ${escapeHtml(yearDisplay(item))}${item.has_solution ? " · Resolução" : ""}</p>
          </div>
          <div class="doc-type">
            <span class="type-line"><span class="type-dot ${escapeHtml(item.type)}"></span>${escapeHtml(type)}</span>
            ${item.has_solution ? `<span class="solution-note">✓ Resolução</span>` : ""}
          </div>
          <div class="doc-year">${escapeHtml(yearDisplay(item))}</div>
          <div class="doc-actions">
            <button type="button" class="ghost-btn" data-preview="${escapeHtml(item.id)}" tabindex="-1" aria-hidden="true">Ver</button>
            <a class="icon-download" href="${escapeHtml(assetUrl(item.web_file))}" download="${escapeHtml(item.id)}.pdf" aria-label="Descarregar ${escapeHtml(item.title)}">↓</a>
          </div>
        </article>
      `;
    })
    .join("");
}

function applyFilters() {
  const results = currentResults();
  renderRows(results);
  els.empty.hidden = results.length > 0;
  els.list.hidden = results.length === 0;
  els.counter.textContent =
    results.length === catalog.length ? `${catalog.length} documentos` : `${results.length} de ${catalog.length}`;
  els.resultCount.textContent =
    results.length === catalog.length ? `${catalog.length} documentos` : `${results.length} de ${catalog.length}`;
  syncControls();
}

function clearFilter(key) {
  if (key === "query") {
    state.query = "";
    els.search.value = "";
  } else if (key === "onlySolution") {
    state.onlySolution = false;
  } else if (key === "includeComplementary") {
    state.includeComplementary = true;
  } else {
    state[key] = "";
  }
  applyFilters();
}

function resetFilters() {
  Object.assign(state, {
    query: "",
    subject: "",
    type: "",
    year: "",
    professor: "",
    onlySolution: false,
    includeComplementary: true,
  });
  els.search.value = "";
  applyFilters();
  els.search.focus();
}

function openSheet() {
  els.sidebar.classList.add("is-open");
  els.sheetBackdrop.hidden = false;
  document.body.classList.add("sheet-open");
  els.filtersToggle.setAttribute("aria-expanded", "true");
  els.filtersClose.focus();
}

function closeSheet() {
  if (!els.sidebar.classList.contains("is-open")) return;
  els.sidebar.classList.remove("is-open");
  els.sheetBackdrop.hidden = true;
  document.body.classList.remove("sheet-open");
  els.filtersToggle.setAttribute("aria-expanded", "false");
  els.filtersToggle.focus();
}

function previewMetaLine(item) {
  const bits = [
    typeLabel(item.type),
    item.subject,
    yearLabel(item),
    item.professor ? `Prof. ${item.professor}` : "Professor não indicado",
    item.exam_phase,
    item.has_solution ? "Com resolução" : "Sem resolução",
    `${item.page_count} pág.`,
    formatFileSize(item.web_file_size_bytes ?? item.file_size_bytes),
  ].filter(Boolean);
  if (item.is_external) bits.push(`Complementar (${item.source_institution})`);
  return bits.join(" · ");
}

function documentIdFromHash() {
  return new URLSearchParams(location.hash.slice(1)).get("doc");
}

// Cada documento tem um endereço próprio (#doc=fis-001), para poder ser
// partilhado e para o botão "voltar" fechar a pré-visualização.
function openPreview(id) {
  history.pushState({ preview: true }, "", `#doc=${encodeURIComponent(id)}`);
  showPreview(id);
}

function closePreview() {
  if (els.previewRoot.hidden) return;
  if (history.state?.preview) {
    history.back();
  } else {
    history.replaceState(null, "", location.pathname + location.search);
    hidePreview();
  }
}

function syncPreviewWithUrl() {
  const id = documentIdFromHash();
  if (id && catalog.some((item) => item.id === id)) showPreview(id);
  else hidePreview();
}

function showPreview(id) {
  const item = catalog.find((entry) => entry.id === id);
  if (!item) return;
  if (els.previewRoot.hidden) {
    lastFocus = document.activeElement;
    savedScroll = window.scrollY;
  }
  const url = assetUrl(item.web_file);
  els.previewTitle.textContent = item.title;
  els.previewMeta.textContent = previewMetaLine(item);
  els.previewKeywords.textContent = (item.keywords ?? []).join(" · ");
  els.previewFullscreen.href = url;
  els.previewDownload.href = url;
  els.previewDownload.setAttribute("download", `${item.id}.pdf`);
  els.previewRoot.hidden = false;
  document.body.classList.add("modal-open");
  for (const element of els.background) element.inert = true;
  els.previewClose.focus();
  viewer.open(url);
}

function hidePreview() {
  if (els.previewRoot.hidden) return;
  viewer.close();
  els.previewRoot.hidden = true;
  document.body.classList.remove("modal-open");
  for (const element of els.background) element.inert = false;
  window.scrollTo(0, savedScroll);
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus({ preventScroll: true });
}

function bindEvents() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    applyFilters();
  });
  els.searchClear.addEventListener("click", () => {
    state.query = "";
    els.search.value = "";
    els.search.focus();
    applyFilters();
  });
  els.professor.addEventListener("change", () => {
    state.professor = els.professor.value;
    applyFilters();
  });
  els.solution.addEventListener("change", () => {
    state.onlySolution = els.solution.checked;
    applyFilters();
  });
  els.complementary.addEventListener("change", () => {
    state.includeComplementary = els.complementary.checked;
    applyFilters();
  });
  els.sort.addEventListener("change", () => {
    state.sort = els.sort.value;
    applyFilters();
  });
  els.facetSubjects.addEventListener("click", (event) => {
    const button = event.target.closest("[data-subject]");
    if (!button) return;
    state.subject = button.dataset.subject;
    applyFilters();
  });
  els.subjectStrip.addEventListener("click", (event) => {
    const button = event.target.closest("[data-subject]");
    if (!button) return;
    state.subject = button.dataset.subject;
    applyFilters();
  });
  els.facetTypes.addEventListener("click", (event) => {
    const button = event.target.closest("[data-type]");
    if (!button) return;
    state.type = button.dataset.type;
    applyFilters();
  });
  els.facetYears.addEventListener("click", (event) => {
    const button = event.target.closest("[data-year]");
    if (!button) return;
    state.year = state.year === button.dataset.year ? "" : button.dataset.year;
    applyFilters();
  });
  els.activeFilters.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-clear]");
    if (!chip) return;
    clearFilter(chip.dataset.clear);
  });
  els.filtersToggle.addEventListener("click", openSheet);
  els.filtersClose.addEventListener("click", closeSheet);
  els.sheetBackdrop.addEventListener("click", closeSheet);
  els.list.addEventListener("click", (event) => {
    if (event.target.closest(".icon-download")) return;
    const preview = event.target.closest("[data-preview]");
    const row = event.target.closest(".doc-row");
    const id = preview?.dataset.preview || row?.dataset.id;
    if (id) openPreview(id);
  });
  els.emptyReset.addEventListener("click", resetFilters);
  window.addEventListener("popstate", syncPreviewWithUrl);
  els.previewClose.addEventListener("click", closePreview);
  els.previewBackdrop.addEventListener("click", closePreview);
  els.pagePrev.addEventListener("click", () => viewer.prev());
  els.pageNext.addEventListener("click", () => viewer.next());
  els.zoomIn.addEventListener("click", () => viewer.zoomIn());
  els.zoomOut.addEventListener("click", () => viewer.zoomOut());
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closePreview();
      closeSheet();
    }
    if (!els.previewRoot.hidden) {
      if (event.key === "ArrowLeft") viewer.prev();
      if (event.key === "ArrowRight") viewer.next();
      return;
    }
    if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        event.preventDefault();
        els.search.focus();
      }
    }
  });
}

async function init() {
  const response = await fetch(assetUrl("data/catalog_web.json"));
  if (!response.ok) throw new Error("Não foi possível carregar o catálogo.");
  const payload = await response.json();
  catalog = (payload.items ?? []).map((item) => ({
    ...item,
    _searchBlob: buildSearchBlob(item),
  }));
  populateFacets();
  bindEvents();
  applyFilters();
  if (documentIdFromHash()) syncPreviewWithUrl();
}

init().catch((error) => {
  console.error(error);
  els.counter.textContent = "";
  els.resultCount.textContent = "";
  els.list.innerHTML = `<p class="empty-state">Não foi possível carregar o catálogo. Verifique a ligação e recarregue a página.</p>`;
});
