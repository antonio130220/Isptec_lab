import "@fontsource-variable/archivo/wdth.css";
import "./styles.css";
import { AREAS, areaKey } from "./areas.js";
import { diagram } from "./diagrams.js";
import { createDocumentViewer } from "./doc-viewer.js";
import { DEFAULT_FILTERS, hashForDoc, hashForFilters, parseFilters, parseLocationHash } from "./nav.js";
import { downloadFromUrl, resolveDocUrl } from "./docs-url.js";
import { downloadFilename, downloadLabel, formatBadge, previewMode } from "./preview.js";
import {
  buildSearchBlob,
  buildVocabulary,
  calendarYears,
  complementaryInstitution,
  correctQuery,
  filterCatalog,
  formatFileSize,
  normalizeText,
  shortTypeLabel,
  sortCatalog,
  subjectDisplayName,
  typeLabel,
  uniqueSorted,
  yearLabel,
  yearSortValue,
} from "./search.js";

const TYPES = [
  { value: "", label: "Todos" },
  { value: "prova", label: "Provas" },
  { value: "ficha", label: "Fichas" },
  { value: "apontamento", label: "Apontamentos" },
];
const CHUNK = 36;

const state = { ...DEFAULT_FILTERS };
let layout = readLayout();
let catalog = [];
let vocabulary = [];
let view = "inicio";
let results = [];
let shown = 0;
let renderedKey = "";
let urlTimer = 0;
let lastFocus = null;
let savedScroll = 0;

const $ = (id) => document.getElementById(id);
const els = {
  search: $("search-input"),
  searchClear: $("search-clear"),
  searchShortcut: $("search-shortcut"),
  heroSearch: $("hero-search"),
  heroForm: $("hero-search-form"),
  heroStats: $("hero-stats"),
  suggestions: $("suggestions"),
  areas: $("areas"),
  recentShelf: $("recent-shelf"),
  solvedShelf: $("solved-shelf"),
  subjects: $("facet-subjects"),
  types: $("facet-types"),
  years: $("facet-years"),
  professor: $("filter-professor"),
  solution: $("filter-solution"),
  complementary: $("filter-complementary"),
  filtersToggle: $("filters-toggle"),
  filtersClose: $("filters-close"),
  filtersCount: $("filters-count"),
  filterPanel: $("filter-panel"),
  sheetBackdrop: $("sheet-backdrop"),
  activeFilters: $("active-filters"),
  resultCount: $("result-count"),
  correction: $("correction"),
  sort: $("sort-select"),
  list: $("doc-list"),
  loadMore: $("load-more"),
  empty: $("empty-state"),
  emptyReset: $("empty-reset"),
  home: $("home-view"),
  archive: $("archive-view"),
  background: document.querySelectorAll(".skip-link, .masthead, #conteudo, .site-footer"),
  previewRoot: $("preview-root"),
  previewClose: $("preview-close"),
  previewTitle: $("preview-title"),
  previewMeta: $("preview-meta"),
  previewKeywords: $("preview-keywords"),
  previewCover: $("preview-cover"),
  previewFullscreen: $("preview-fullscreen"),
  previewDownload: $("preview-download"),
};

const viewer = createDocumentViewer({
  stage: $("preview-stage"),
  canvas: $("preview-canvas"),
  iframe: $("preview-iframe"),
  imageEl: $("preview-image"),
  originalEl: $("preview-original"),
  statusEl: $("preview-status"),
  pageIndicator: $("page-indicator"),
  zoomIndicator: $("zoom-indicator"),
  prevButton: $("page-prev"),
  nextButton: $("page-next"),
  zoomOutButton: $("zoom-out"),
  zoomInButton: $("zoom-in"),
});

/* Utilitários */

function readLayout() {
  try {
    return localStorage.getItem("vista") === "lista" ? "lista" : "capas";
  } catch {
    return "capas";
  }
}

function assetUrl(path) {
  return `${import.meta.env.BASE_URL}${String(path).replace(/^\/+/, "")}`;
}

function documentUrl(item) {
  return resolveDocUrl(item?.web_file);
}

async function handleDownloadClick(event) {
  const link = event.target.closest("a[download]");
  if (!link) return;
  const url = link.getAttribute("href");
  const filename = link.getAttribute("download") || "";
  if (!url) return;
  event.preventDefault();
  event.stopPropagation();
  await downloadFromUrl(url, filename);
}

function coverUrl(item) {
  return previewMode(item) === "original" ? "" : assetUrl(`thumbs/${item.id}.webp`);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function plural(count) {
  return count === 1 ? "1 documento" : `${count} documentos`;
}

function yearDisplay(item) {
  if (item.year) return String(item.year).replace("-", "/");
  if (item.years_covered?.length) {
    const years = item.years_covered.map(Number);
    return `${Math.min(...years)}–${Math.max(...years)}`;
  }
  return "s/d";
}

function pagesLabel(item) {
  if (!item.page_count) return null;
  return item.page_count === 1 ? "1 página" : `${item.page_count} páginas`;
}

function fileLabel(item) {
  return [pagesLabel(item), formatBadge(item), formatFileSize(item.web_file_size_bytes ?? item.file_size_bytes)]
    .filter(Boolean)
    .join(", ");
}

function boardHtml(item) {
  const cover = coverUrl(item);
  return cover
    ? `<img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async" />`
    : `${diagram(item.subject)}<span class="board-format">${escapeHtml(formatBadge(item))}</span>`;
}

function documentCard(item) {
  const id = escapeHtml(item.id);
  const title = escapeHtml(item.title);
  const details = [
    subjectDisplayName(item.subject),
    item.professor,
    item.is_external ? complementaryInstitution(item) : null,
    pagesLabel(item),
  ].filter(Boolean);
  return `
    <article class="doc a-${areaKey(item.subject)}" data-id="${id}">
      <div class="doc-board">
        ${boardHtml(item)}
        ${item.has_solution ? `<span class="doc-solved">Com resolução</span>` : ""}
      </div>
      <div class="doc-text">
        <p class="doc-kind">${escapeHtml(shortTypeLabel(item.type))}<span>${escapeHtml(yearDisplay(item))}</span></p>
        <h3 class="doc-title"><button type="button" data-preview="${id}">${title}</button></h3>
        <p class="doc-meta">${escapeHtml(details.join(", "))}</p>
      </div>
      <a class="doc-download" href="${escapeHtml(documentUrl(item))}" download="${escapeHtml(downloadFilename(item))}" aria-label="Descarregar ${title}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12m-6-6 6 6 6-6M5 20h14" /></svg>
      </a>
    </article>
  `;
}

/* Página inicial */

function renderHome() {
  const subjects = new Set(catalog.map((item) => item.subject));
  els.heroStats.textContent = `${plural(catalog.length)} de ${subjects.size} disciplinas, para ler aqui ou descarregar.`;

  els.areas.innerHTML = AREAS.map((area) => {
    const present = area.subjects.filter((subject) => subjects.has(subject));
    return `
      <section class="area a-${area.key}">
        <h2>${escapeHtml(area.name)}</h2>
        <div class="area-drawing" data-subject="${escapeHtml(present[0])}">${diagram(present[0])}</div>
        <ul>
          ${present
            .map(
              (subject) => `
                <li>
                  <a href="${escapeHtml(hashForFilters({ ...DEFAULT_FILTERS, subject }))}" data-drawing="${escapeHtml(subject)}">
                    ${escapeHtml(subjectDisplayName(subject))}
                    <span>${catalog.filter((item) => item.subject === subject).length}</span>
                  </a>
                </li>
              `,
            )
            .join("")}
        </ul>
      </section>
    `;
  }).join("");

  const exams = sortCatalog(catalog.filter((item) => item.type === "prova"), "recent");
  const onePerSubject = (items) => {
    const seen = new Set();
    return items.filter((item) => !seen.has(item.subject) && seen.add(item.subject));
  };
  const recent = onePerSubject(exams).slice(0, 10);
  const solved = onePerSubject(exams.filter((item) => item.has_solution && !recent.includes(item))).slice(0, 10);
  els.recentShelf.innerHTML = recent.map(documentCard).join("");
  els.solvedShelf.innerHTML = solved.map(documentCard).join("");
}

// O desenho da área muda para o da disciplina apontada.
function showDrawing(event) {
  const link = event.target.closest?.("[data-drawing]");
  if (!link) return;
  const drawing = link.closest(".area").querySelector(".area-drawing");
  if (drawing.dataset.subject === link.dataset.drawing) return;
  drawing.dataset.subject = link.dataset.drawing;
  drawing.innerHTML = diagram(link.dataset.drawing);
}

/* Sugestões */

let activeSuggestion = -1;

function renderSuggestions() {
  const typed = els.heroSearch.value.trim();
  activeSuggestion = -1;
  els.heroSearch.removeAttribute("aria-activedescendant");
  if (typed.length < 2) return hideSuggestions();

  const corrected = correctQuery(catalog, vocabulary, typed);
  const query = corrected || typed;
  const matches = sortCatalog(filterCatalog(catalog, { ...DEFAULT_FILTERS, query }), "recent");
  const words = normalizeText(query).split(/\s+/);
  const byName = (name) => words.every((word) => normalizeText(name).includes(word));
  const options = [];
  for (const subject of AREAS.flatMap((area) => area.subjects)) {
    if (byName(`${subject} ${subjectDisplayName(subject)}`)) {
      options.push({ hash: hashForFilters({ ...DEFAULT_FILTERS, subject }), label: subjectDisplayName(subject), note: "Disciplina", area: areaKey(subject) });
    }
  }
  for (const professor of uniqueSorted(catalog.map((item) => item.professor))) {
    if (byName(professor)) options.push({ hash: hashForFilters({ ...DEFAULT_FILTERS, professor }), label: professor, note: "Professor" });
  }
  const list = [
    ...options.slice(0, 3),
    ...matches.slice(0, 5).map((item) => ({
      id: item.id,
      label: item.title,
      note: `${shortTypeLabel(item.type)}, ${yearDisplay(item)}`,
      area: areaKey(item.subject),
    })),
  ];
  if (matches.length) {
    list.push({ hash: hashForFilters({ ...DEFAULT_FILTERS, query }), label: matches.length === 1 ? "Ver o resultado no arquivo" : `Ver os ${matches.length} resultados`, all: true });
  }

  els.suggestions.innerHTML =
    (corrected ? `<p>Sem resultados para “${escapeHtml(typed)}”. Sugestões para “${escapeHtml(corrected)}”.</p>` : "") +
    (list.length ? "" : `<p>Nada encontrado. Experimente o nome da disciplina ou do professor.</p>`) +
    list
      .map(
        (entry, index) => `
          <div role="option" id="suggestion-${index}" aria-selected="false" class="${entry.area ? `a-${entry.area}` : ""} ${entry.all ? "is-all" : ""}"
            ${entry.id ? `data-preview="${escapeHtml(entry.id)}"` : `data-hash="${escapeHtml(entry.hash)}"`}>
            <span>${escapeHtml(entry.label)}</span>${entry.note ? `<small>${escapeHtml(entry.note)}</small>` : ""}
          </div>
        `,
      )
      .join("");
  els.suggestions.hidden = false;
  els.heroSearch.setAttribute("aria-expanded", "true");
}

function hideSuggestions() {
  els.suggestions.hidden = true;
  els.heroSearch.setAttribute("aria-expanded", "false");
}

function moveSuggestion(step) {
  const options = [...els.suggestions.querySelectorAll("[role=option]")];
  if (els.suggestions.hidden || !options.length) return;
  activeSuggestion = (activeSuggestion + step + options.length + (activeSuggestion < 0 && step < 0 ? 1 : 0)) % options.length;
  options.forEach((option, index) => option.setAttribute("aria-selected", String(index === activeSuggestion)));
  els.heroSearch.setAttribute("aria-activedescendant", options[activeSuggestion].id);
  options[activeSuggestion].scrollIntoView({ block: "nearest" });
}

function chooseSuggestion(option) {
  hideSuggestions();
  if (option.dataset.preview) openPreview(option.dataset.preview);
  else goTo(option.dataset.hash);
}

/* Arquivo: filtros */

function buildFacets() {
  const button = (facet, value, label) =>
    `<button type="button" data-${facet}="${escapeHtml(value)}">${escapeHtml(label)} <span data-count></span></button>`;

  els.subjects.innerHTML = AREAS.map(
    (area) => `
      <div class="subject-group a-${area.key}" role="group" aria-label="${escapeHtml(area.name)}">
        <strong>${escapeHtml(area.name)}</strong>
        <div>${area.subjects.map((subject) => button("subject", subject, subjectDisplayName(subject))).join("")}</div>
      </div>
    `,
  ).join("");
  els.types.innerHTML = TYPES.map((type) => button("type", type.value, type.label)).join("");
  els.years.innerHTML = [...calendarYears(catalog).reverse(), "__none__"]
    .map(
      (year) => `
        <button type="button" data-year="${escapeHtml(year)}">
          <span class="year-bar"></span><span class="year-label">${year === "__none__" ? "s/d" : escapeHtml(year)}</span>
        </button>
      `,
    )
    .join("");
  els.complementary.closest("label").hidden = !catalog.some((item) => item.is_external);
  els.professor.innerHTML =
    `<option value="">Todos os professores</option>` +
    uniqueSorted(catalog.map((item) => item.professor))
      .map((professor) => `<option value="${escapeHtml(professor)}">${escapeHtml(professor)}</option>`)
      .join("");
}

function activeFilters() {
  const chips = [];
  if (state.query) chips.push({ key: "query", label: `“${state.query}”` });
  if (state.subject) chips.push({ key: "subject", label: subjectDisplayName(state.subject) });
  if (state.type) chips.push({ key: "type", label: typeLabel(state.type) });
  if (state.year) chips.push({ key: "year", label: state.year === "__none__" ? "Sem data" : state.year });
  if (state.professor) chips.push({ key: "professor", label: state.professor });
  if (state.onlySolution) chips.push({ key: "onlySolution", label: "Só com resolução" });
  if (!state.includeComplementary) chips.push({ key: "includeComplementary", label: "Sem material externo" });
  return chips;
}

// Cada contagem mostra quantos documentos restam ao escolher essa opção.
function updateFacet(facet, filters) {
  const base = filterCatalog(catalog, { ...filters, [facet]: "" });
  const buttons = [...els.archive.querySelectorAll(`button[data-${facet}]`)];
  const counts = buttons.map((button) => filterCatalog(base, { ...DEFAULT_FILTERS, [facet]: button.dataset[facet] }).length);
  const highest = Math.max(1, ...counts);
  buttons.forEach((button, index) => {
    const pressed = button.dataset[facet] === state[facet];
    button.setAttribute("aria-pressed", String(pressed));
    button.disabled = counts[index] === 0 && !pressed && button.dataset[facet] !== "";
    const label = button.querySelector("[data-count]");
    if (label) label.textContent = counts[index];
    else {
      const name = button.dataset.year === "__none__" ? "Sem data" : button.dataset.year;
      button.title = `${name}: ${plural(counts[index])}`;
      button.setAttribute("aria-label", button.title);
      button.querySelector(".year-bar").style.setProperty("--h", (counts[index] / highest).toFixed(3));
    }
  });
}

function syncControls(filters) {
  els.searchClear.hidden = !state.query;
  els.searchShortcut.hidden = Boolean(state.query);
  if (els.search.value !== state.query) els.search.value = state.query;
  els.solution.checked = state.onlySolution;
  els.complementary.checked = state.includeComplementary;
  els.professor.value = state.professor;
  els.sort.value = state.sort;
  for (const facet of ["subject", "type", "year"]) updateFacet(facet, filters);
  els.subjects.classList.toggle("has-active", Boolean(state.subject));

  const chips = activeFilters();
  els.activeFilters.hidden = chips.length === 0;
  els.activeFilters.innerHTML = chips
    .map(
      (chip) =>
        `<button type="button" class="filter-chip" data-clear="${chip.key}" aria-label="Remover filtro: ${escapeHtml(chip.label)}">${escapeHtml(chip.label)} <span aria-hidden="true">×</span></button>`,
    )
    .join("");
  const inPanel = chips.filter((chip) => !["query", "subject", "type"].includes(chip.key)).length;
  els.filtersCount.hidden = inPanel === 0;
  els.filtersCount.textContent = String(inPanel);
}

/* Arquivo: resultados */

function groupLabel(item) {
  return state.sort === "alpha" ? "A–Z" : String(yearSortValue(item) || "s/d");
}

// Acrescenta mais um lote, continuando o grupo do ano em curso.
function renderMore() {
  const batch = results.slice(shown, shown + CHUNK);
  for (const item of batch) {
    const label = groupLabel(item);
    let group = els.list.lastElementChild;
    if (group?.dataset.label !== label) {
      const total = results.filter((entry) => groupLabel(entry) === label).length;
      els.list.insertAdjacentHTML(
        "beforeend",
        `<section class="group" data-label="${label}">
          <header class="group-head"><h2>${label}</h2><p>${label === "s/d" ? "Sem data, " : ""}${plural(total)}</p></header>
          <div class="group-docs"></div>
        </section>`,
      );
      group = els.list.lastElementChild;
    }
    group.lastElementChild.insertAdjacentHTML("beforeend", documentCard(item));
  }
  shown += batch.length;
  els.loadMore.hidden = shown >= results.length;
}

function applyFilters() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(writeUrl, 250);
  const corrected = state.query ? correctQuery(catalog, vocabulary, state.query) : "";
  const filters = corrected ? { ...state, query: corrected } : state;
  results = sortCatalog(filterCatalog(catalog, filters), state.sort);
  renderedKey = hashForFilters(state);
  shown = 0;
  els.list.innerHTML = "";
  els.list.dataset.layout = layout;
  renderMore();
  els.correction.hidden = !corrected;
  els.correction.textContent = corrected ? `Sem resultados para “${state.query}”. A mostrar “${corrected}”.` : "";
  els.empty.hidden = results.length > 0;
  els.list.hidden = results.length === 0;
  els.resultCount.textContent =
    results.length === catalog.length ? plural(catalog.length) : `${results.length} de ${plural(catalog.length)}`;
  syncControls(filters);
}

function setFilter(changes) {
  Object.assign(state, changes);
  const top = els.archive.querySelector(".filterbar").offsetTop - document.querySelector(".masthead").offsetHeight;
  applyFilters();
  if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
}

function setLayout(next) {
  layout = next;
  try {
    localStorage.setItem("vista", next);
  } catch {
    // Sem armazenamento local, a vista só dura esta visita.
  }
  els.list.dataset.layout = next;
  syncLayout();
}

function syncLayout() {
  for (const button of els.archive.querySelectorAll("[data-layout]")) {
    if (button.tagName === "BUTTON") button.setAttribute("aria-pressed", String(button.dataset.layout === layout));
  }
}

function openSheet() {
  els.filterPanel.classList.add("is-open");
  els.sheetBackdrop.hidden = false;
  document.body.classList.add("sheet-open");
  els.filtersToggle.setAttribute("aria-expanded", "true");
  els.filtersClose.focus();
}

function closeSheet() {
  if (!els.filterPanel.classList.contains("is-open")) return;
  els.filterPanel.classList.remove("is-open");
  els.sheetBackdrop.hidden = true;
  document.body.classList.remove("sheet-open");
  els.filtersToggle.setAttribute("aria-expanded", "false");
  els.filtersToggle.focus();
}

/* Navegação */

function writeUrl() {
  clearTimeout(urlTimer);
  if (view === "arquivo" && els.previewRoot.hidden) history.replaceState(null, "", hashForFilters(state));
}

function setView(next) {
  view = next;
  document.body.dataset.view = next;
  els.home.hidden = next !== "inicio";
  els.archive.hidden = next !== "arquivo";
  for (const link of document.querySelectorAll(".site-nav [data-nav]")) {
    if (link.dataset.nav === next) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}

function goTo(hash) {
  writeUrl();
  history.pushState(null, "", hash || location.pathname + location.search);
  syncFromUrl();
  window.scrollTo(0, 0);
}

function syncFromUrl() {
  const { view: next, docId } = parseLocationHash(location.hash);
  if (docId && catalog.some((item) => item.id === docId)) {
    showPreview(docId);
    return;
  }
  hidePreview();
  if (next && next !== view) setView(next);
  if (view === "arquivo" && location.hash !== "#conteudo") {
    const filters = parseFilters(location.hash);
    if (hashForFilters(filters) !== renderedKey) {
      Object.assign(state, filters);
      applyFilters();
    }
  }
}

/* Leitor */

function openPreview(id, image) {
  writeUrl();
  history.pushState({ preview: true }, "", hashForDoc(id));
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!image || !document.startViewTransition || calm) {
    showPreview(id);
    return;
  }
  // A capa escolhida cresce até à página do leitor.
  image.style.viewTransitionName = "capa";
  const transition = document.startViewTransition(() => {
    image.style.viewTransitionName = "";
    if (parseLocationHash(location.hash).docId !== id) return;
    showPreview(id);
    els.previewCover.style.viewTransitionName = "capa";
  });
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    els.previewCover.style.viewTransitionName = "";
  });
}

function closePreview() {
  if (els.previewRoot.hidden) return;
  if (history.state?.preview) {
    history.back();
  } else {
    history.replaceState(null, "", view === "arquivo" ? hashForFilters(state) : location.pathname + location.search);
    hidePreview();
  }
}

function previewDetails(item) {
  return [
    ["Disciplina", subjectDisplayName(item.subject)],
    ["Tipo", typeLabel(item.type)],
    ["Ano", yearLabel(item)],
    ["Professor", item.professor ?? "Não indicado"],
    ["Época", item.exam_phase],
    ["Resolução", item.has_solution ? "Incluída" : "Não incluída"],
    ["Origem", item.is_external ? complementaryInstitution(item) : null],
    ["Ficheiro", fileLabel(item)],
  ].filter(([, value]) => value);
}

function showPreview(id) {
  const item = catalog.find((entry) => entry.id === id);
  if (!item) return;
  if (els.previewRoot.hidden) {
    lastFocus = document.activeElement;
    savedScroll = window.scrollY;
  }
  const url = documentUrl(item);
  const cover = coverUrl(item);
  els.previewRoot.className = `preview a-${areaKey(item.subject)}`;
  els.previewTitle.textContent = item.title;
  els.previewMeta.innerHTML = previewDetails(item)
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join("");
  els.previewKeywords.textContent = (item.keywords ?? []).join(", ");
  els.previewCover.hidden = !cover;
  if (cover) els.previewCover.src = cover;
  else els.previewCover.removeAttribute("src");
  els.previewFullscreen.href = url;
  els.previewDownload.href = url;
  els.previewDownload.setAttribute("download", downloadFilename(item));
  els.previewDownload.textContent = downloadLabel(item);
  els.previewRoot.hidden = false;
  document.body.classList.add("modal-open");
  for (const element of els.background) element.inert = true;
  els.previewClose.focus();
  viewer.open(item, url, originalHtml(item));
}

function originalHtml(item) {
  return `
    ${diagram(item.subject)}
    <h3>Este ficheiro ${escapeHtml(formatBadge(item))} não abre no navegador</h3>
    <p>Descarregue-o para o abrir na aplicação adequada.</p>
  `;
}

function hidePreview() {
  if (els.previewRoot.hidden) return;
  viewer.close();
  els.previewRoot.hidden = true;
  document.body.classList.remove("modal-open");
  for (const element of els.background) element.inert = false;
  window.scrollTo(0, savedScroll);
  lastFocus?.focus?.({ preventScroll: true });
}

/* Eventos */

function onDocumentClick(event) {
  if (event.target.closest("a[download]")) {
    handleDownloadClick(event);
    return;
  }
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  const nav = event.target.closest("[data-nav]");
  const internal = event.target.closest('a[href^="#arquivo"]');
  if (nav || internal) {
    event.preventDefault();
    goTo((internal ?? nav).getAttribute("href").replace("./", ""));
    return;
  }
  const card = event.target.closest(".doc");
  if (card && !event.target.closest(".doc-download")) openPreview(card.dataset.id, card.querySelector(".doc-board img"));
}

function bindEvents() {
  document.addEventListener("click", onDocumentClick);
  els.areas.addEventListener("pointerover", showDrawing);
  els.areas.addEventListener("focusin", showDrawing);

  els.heroSearch.addEventListener("input", renderSuggestions);
  els.heroSearch.addEventListener("focus", renderSuggestions);
  els.heroSearch.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      moveSuggestion(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Escape") {
      hideSuggestions();
    }
  });
  els.suggestions.addEventListener("pointerdown", (event) => event.preventDefault());
  els.suggestions.addEventListener("click", (event) => {
    const option = event.target.closest("[role=option]");
    if (option) chooseSuggestion(option);
  });
  els.heroForm.addEventListener("focusout", (event) => {
    if (!els.heroForm.contains(event.relatedTarget)) hideSuggestions();
  });
  els.heroForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const option = els.suggestions.querySelector('[aria-selected="true"]');
    if (option && !els.suggestions.hidden) chooseSuggestion(option);
    else goTo(hashForFilters({ ...DEFAULT_FILTERS, query: els.heroSearch.value.trim() }));
  });

  els.search.addEventListener("input", () => setFilter({ query: els.search.value }));
  els.searchClear.addEventListener("click", () => {
    setFilter({ query: "" });
    els.search.focus();
  });
  for (const [container, facet] of [[els.subjects, "subject"], [els.types, "type"], [els.years, "year"]]) {
    container.addEventListener("click", (event) => {
      const button = event.target.closest(`[data-${facet}]`);
      if (!button) return;
      const value = button.dataset[facet];
      setFilter({ [facet]: state[facet] === value ? "" : value });
    });
  }
  els.professor.addEventListener("change", () => setFilter({ professor: els.professor.value }));
  els.solution.addEventListener("change", () => setFilter({ onlySolution: els.solution.checked }));
  els.complementary.addEventListener("change", () => setFilter({ includeComplementary: els.complementary.checked }));
  els.sort.addEventListener("change", () => setFilter({ sort: els.sort.value }));
  els.activeFilters.addEventListener("click", (event) => {
    const key = event.target.closest("[data-clear]")?.dataset.clear;
    if (key) setFilter({ [key]: DEFAULT_FILTERS[key] });
  });
  els.archive.querySelector(".views").addEventListener("click", (event) => {
    const button = event.target.closest("[data-layout]");
    if (button) setLayout(button.dataset.layout);
  });
  els.emptyReset.addEventListener("click", () => {
    setFilter({ ...DEFAULT_FILTERS, sort: state.sort });
    els.search.focus();
  });
  els.loadMore.addEventListener("click", renderMore);
  new IntersectionObserver(([entry]) => entry.isIntersecting && renderMore(), { rootMargin: "900px" }).observe(els.loadMore);

  els.filtersToggle.addEventListener("click", openSheet);
  els.filtersClose.addEventListener("click", closeSheet);
  els.sheetBackdrop.addEventListener("click", closeSheet);

  els.previewClose.addEventListener("click", closePreview);
  $("page-prev").addEventListener("click", () => viewer.prev());
  $("page-next").addEventListener("click", () => viewer.next());
  $("zoom-in").addEventListener("click", () => viewer.zoomIn());
  $("zoom-out").addEventListener("click", () => viewer.zoomOut());
  window.addEventListener("popstate", syncFromUrl);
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
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    event.preventDefault();
    (view === "inicio" ? els.heroSearch : els.search).focus();
  });
}

async function init() {
  const response = await fetch(assetUrl("data/catalog_web.json"));
  if (!response.ok) throw new Error(`Catálogo: HTTP ${response.status}`);
  const payload = await response.json();
  catalog = payload.items.map((item) => ({ ...item, _searchBlob: buildSearchBlob(item) }));
  vocabulary = buildVocabulary(catalog);
  renderHome();
  buildFacets();
  syncLayout();
  bindEvents();
  setView("inicio");
  syncFromUrl();
}

init().catch((error) => {
  console.error(error);
  els.heroStats.textContent = "Não foi possível carregar o catálogo. Verifique a ligação e recarregue a página.";
});
