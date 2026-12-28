import {
  calendarYears,
  complementaryInstitution,
  filterCatalog,
  formatFileSize,
  isStudyMaterial,
  sortCatalog,
  shortTypeLabel,
  subjectDisplayName,
  typeLabel,
  uniqueSorted,
  yearLabel,
  buildSearchBlob,
} from "./search.js";
import { createDocumentViewer } from "./doc-viewer.js";
import { hashForDoc, hashForView, parseLocationHash } from "./nav.js";
import {
  SUBJECT_BLURBS,
  downloadFilename,
  downloadLabel,
  formatBadge,
  orderedSubjects,
  subjectShortName,
} from "./preview.js";
import { downloadFromUrl, resolveDocUrl } from "./docs-url.js";

const TYPE_ORDER = [
  { value: "", label: "Todos" },
  { value: "prova", label: "Provas" },
  { value: "estudo", label: "Estudo" },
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
let view = "inicio";
let lastFocus = null;
let savedScroll = 0;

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
  await downloadFromUrl(url, filename);
}

const els = {
  search: document.getElementById("search-input"),
  searchClear: document.getElementById("search-clear"),
  searchShortcut: document.getElementById("search-shortcut"),
  heroSearch: document.getElementById("hero-search"),
  heroForm: document.getElementById("hero-search-form"),
  heroStats: document.getElementById("hero-stats"),
  subjectShelves: document.getElementById("subject-shelves"),
  featuredShelf: document.getElementById("featured-shelf"),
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
  home: document.getElementById("home-view"),
  archive: document.getElementById("archive-view"),
  mobileTools: document.getElementById("mobile-tools"),
  background: document.querySelectorAll(
    ".skip-link, .topbar, .mobile-nav, .home, .mobile-tools, .workspace, .site-footer",
  ),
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

const viewer = createDocumentViewer({
  stage: document.getElementById("preview-stage"),
  canvas: document.getElementById("preview-canvas"),
  iframe: document.getElementById("preview-iframe"),
  imageEl: document.getElementById("preview-image"),
  originalEl: document.getElementById("preview-original"),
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

function countLabel(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function yearDisplay(item) {
  if (item.year) return item.year;
  if (item.years_covered?.length) {
    const years = item.years_covered.map(Number);
    return `${Math.min(...years)}–${Math.max(...years)}`;
  }
  return "—";
}

function coverTypeLabel(type) {
  if (type === "apontamento") return "Notas";
  return shortTypeLabel(type);
}

function metadataLine(item) {
  const pages = item.page_count === 1 ? "1 pág." : item.page_count ? `${item.page_count} págs.` : null;
  const bits = [
    subjectDisplayName(item.subject),
    item.professor ? `Prof. ${item.professor}` : null,
    item.exam_phase,
    pages,
    formatBadge(item),
    formatFileSize(item.web_file_size_bytes ?? item.file_size_bytes),
  ].filter(Boolean);
  if (item.is_external) bits.push(`Complementar (${complementaryInstitution(item)})`);
  return bits.join(" · ");
}

function spineHeight(item, index) {
  const pages = Number(item.page_count) || 8;
  const base = 58 + Math.min(52, Math.round(Math.log2(pages + 1) * 10));
  return `${base + ((index * 7) % 11)}px`;
}

function currentSearchField() {
  return view === "inicio" ? els.heroSearch : els.search;
}

function syncSearchFields(value) {
  if (els.search.value !== value) els.search.value = value;
  if (els.heroSearch.value !== value) els.heroSearch.value = value;
}

function updatePlaceholders() {
  const mobile = window.matchMedia("(max-width: 767px)").matches;
  const headerPlaceholder = mobile
    ? "Pesquisar o arquivo…"
    : "Pesquisar o arquivo…";
  const heroPlaceholder = mobile
    ? "Disciplina, professor, ano ou prova…"
    : "Pesquisar por disciplina, professor, ano ou título da prova…";
  els.search.placeholder = headerPlaceholder;
  els.heroSearch.placeholder = heroPlaceholder;
}

function populateFacets() {
  const subjects = [
    { value: "", label: "Todas", count: catalog.length },
    ...orderedSubjects(catalog).map((subject) => ({
      value: subject,
      label: subjectDisplayName(subject),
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
          ${escapeHtml(subject.label === "Todas" ? "Todas" : subjectShortName(subject.value))}
        </button>
      `,
    )
    .join("");

  els.facetTypes.innerHTML = TYPE_ORDER.map((type) => {
    const count =
      type.value === "estudo"
        ? countBy((item) => isStudyMaterial(item))
        : type.value
          ? countBy((item) => item.type === type.value)
          : catalog.length;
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

function renderHomepage() {
  const provas = countBy((item) => item.type === "prova");
  const estudo = countBy((item) => isStudyMaterial(item));
  els.heroStats.textContent = `${catalog.length} documentos · ${provas} provas e exames · ${estudo} apontamentos e exercícios`;

  els.subjectShelves.innerHTML = orderedSubjects(catalog)
    .map((subject) => {
      const items = catalog.filter((item) => item.subject === subject);
      const provaCount = items.filter((item) => item.type === "prova").length;
      const studyCount = items.filter((item) => isStudyMaterial(item)).length;
      const spines = sortCatalog(items, "recent")
        .slice(0, 10)
        .map(
          (item, index) =>
            `<span class="shelf-spine ${escapeHtml(item.type)}" style="height:${spineHeight(item, index)}"></span>`,
        )
        .join("");
      return `
        <button type="button" class="subject-shelf" data-open-subject="${escapeHtml(subject)}">
          <span class="shelf-case"><span class="shelf-spines">${spines}</span><span class="shelf-board"></span></span>
          <span class="shelf-copy">
            <h3>${escapeHtml(subjectDisplayName(subject))}</h3>
            <p>${escapeHtml(SUBJECT_BLURBS[subject] ?? "")}</p>
            <span class="shelf-counts">
              <span>${countLabel(items.length, "documento", "documentos")}</span>
              <span>${countLabel(provaCount, "prova", "provas")}</span>
              <span>${studyCount} de estudo</span>
            </span>
          </span>
        </button>
      `;
    })
    .join("");

  const featured = sortCatalog(
    catalog.filter((item) => item.type === "prova"),
    "recent",
  ).slice(0, 8);

  els.featuredShelf.innerHTML = featured
    .map((item) => {
      const professor = item.professor ? `Prof. ${item.professor}` : "Professor não indicado";
      return `
        <button type="button" class="booklet ${escapeHtml(item.type)}" data-preview="${escapeHtml(item.id)}">
          <span class="booklet-spine" aria-hidden="true"></span>
          <span class="booklet-cover">
            <span class="booklet-type">${escapeHtml(shortTypeLabel(item.type))}</span>
            <span class="booklet-title">${escapeHtml(item.title)}</span>
            <span class="booklet-meta">${escapeHtml(subjectDisplayName(item.subject))}<br>${escapeHtml(professor)}<br>${escapeHtml(yearDisplay(item))}</span>
          </span>
        </button>
      `;
    })
    .join("");

  if (!document.querySelector(".featured-board")) {
    els.featuredShelf.insertAdjacentHTML("afterend", `<div class="featured-board" aria-hidden="true"></div>`);
  }
}

function activeFilters() {
  const chips = [];
  if (state.query) chips.push({ key: "query", label: `“${state.query}”` });
  if (state.subject) chips.push({ key: "subject", label: subjectDisplayName(state.subject) });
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
  syncSearchFields(state.query);

  for (const button of document.querySelectorAll("[data-subject]")) {
    button.classList.toggle("is-active", button.dataset.subject === state.subject);
  }
  for (const button of document.querySelectorAll("[data-type]")) {
    button.classList.toggle("is-active", button.dataset.type === state.type);
  }
  for (const button of document.querySelectorAll("[data-year]")) {
    button.classList.toggle("is-active", button.dataset.year === state.year);
  }
  for (const button of document.querySelectorAll("[data-nav]")) {
    if (button.dataset.nav === "inicio") {
      button.classList.toggle("is-active", view === "inicio");
    } else if (button.dataset.nav === "arquivo") {
      button.classList.toggle("is-active", view === "arquivo" && !state.type);
    }
  }
  for (const button of document.querySelectorAll("[data-shortcut]")) {
    button.classList.toggle("is-active", view === "arquivo" && state.type === button.dataset.shortcut);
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

function renderCards(items) {
  els.list.innerHTML = items
    .map((item) => {
      const type = shortTypeLabel(item.type);
      return `
        <article class="doc-card" data-id="${escapeHtml(item.id)}">
          <button type="button" class="doc-cover ${escapeHtml(item.type)}" data-preview="${escapeHtml(item.id)}" aria-label="Abrir ${escapeHtml(item.title)}">
            <span class="cover-spine" aria-hidden="true"></span>
            <span class="cover-face">
              <span class="cover-kicker">${escapeHtml(coverTypeLabel(item.type))}</span>
              <span class="cover-year">${escapeHtml(yearDisplay(item))}</span>
            </span>
          </button>
          <div class="doc-main">
            <h2 class="doc-title"><button type="button" data-preview="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button></h2>
            <p class="doc-meta">${escapeHtml(metadataLine(item))}</p>
            <div class="doc-tags">
              <span class="type-line"><span class="type-dot ${escapeHtml(item.type)}"></span>${escapeHtml(type)}</span>
              <span class="year-pill">${escapeHtml(yearDisplay(item))}</span>
              ${item.has_solution ? `<span class="solution-note">Com resolução</span>` : ""}
            </div>
          </div>
          <div class="doc-actions">
            <button type="button" class="ghost-btn" data-preview="${escapeHtml(item.id)}">Abrir</button>
            <a class="icon-download" href="${escapeHtml(documentUrl(item))}" download="${escapeHtml(downloadFilename(item))}" aria-label="Descarregar ${escapeHtml(item.title)}">Descarregar</a>
          </div>
        </article>
      `;
    })
    .join("");
}

function applyFilters() {
  const results = currentResults();
  renderCards(results);
  els.empty.hidden = results.length > 0;
  els.list.hidden = results.length === 0;
  els.resultCount.textContent =
    results.length === catalog.length ? `${catalog.length} documentos` : `${results.length} de ${catalog.length}`;
  syncControls();
}

function setView(next, { updateHistory = false, replace = false } = {}) {
  view = next === "arquivo" ? "arquivo" : "inicio";
  document.body.dataset.view = view;
  els.home.hidden = view !== "inicio";
  els.archive.hidden = view !== "arquivo";
  els.mobileTools.hidden = view !== "arquivo";
  if (updateHistory) {
    const hash = hashForView(view);
    const url = `${location.pathname}${location.search}${hash}`;
    if (replace) history.replaceState({ view }, "", url);
    else history.pushState({ view }, "", url);
  }
  syncControls();
}

function openArchive(overrides = {}, { replace = false } = {}) {
  Object.assign(state, overrides);
  setView("arquivo", { updateHistory: true, replace });
  applyFilters();
  window.scrollTo(0, 0);
}

function openHome({ replace = false } = {}) {
  setView("inicio", { updateHistory: true, replace });
  window.scrollTo(0, 0);
}

function clearFilter(key) {
  if (key === "query") {
    state.query = "";
    syncSearchFields("");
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
  syncSearchFields("");
  applyFilters();
  currentSearchField().focus();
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
    subjectDisplayName(item.subject),
    yearLabel(item),
    item.professor ? `Prof. ${item.professor}` : "Professor não indicado",
    item.exam_phase,
    item.has_solution ? "Com resolução" : "Sem resolução",
    item.page_count ? `${item.page_count} pág.` : null,
    formatBadge(item),
    formatFileSize(item.web_file_size_bytes ?? item.file_size_bytes),
  ].filter(Boolean);
  if (item.is_external) bits.push(`Complementar (${item.source_institution})`);
  return bits.join(" · ");
}

function documentIdFromHash() {
  return parseLocationHash(location.hash).docId;
}

function openPreview(id) {
  history.pushState({ preview: true, view }, "", hashForDoc(id));
  showPreview(id);
}

function closePreview() {
  if (els.previewRoot.hidden) return;
  if (history.state?.preview) {
    history.back();
  } else {
    history.replaceState({ view }, "", `${location.pathname}${location.search}${hashForView(view)}`);
    hidePreview();
  }
}

function syncFromUrl() {
  const parsed = parseLocationHash(location.hash);
  if (parsed.view) setView(parsed.view);
  if (parsed.docId && catalog.some((item) => item.id === parsed.docId)) showPreview(parsed.docId);
  else hidePreview();
  if (view === "arquivo") applyFilters();
  else syncControls();
}

function showPreview(id) {
  const item = catalog.find((entry) => entry.id === id);
  if (!item) return;
  if (els.previewRoot.hidden) {
    lastFocus = document.activeElement;
    savedScroll = window.scrollY;
  }
  const url = documentUrl(item);
  els.previewTitle.textContent = item.title;
  els.previewMeta.textContent = previewMetaLine(item);
  els.previewKeywords.textContent = (item.keywords ?? []).join(" · ");
  els.previewFullscreen.href = url;
  els.previewDownload.href = url;
  els.previewDownload.setAttribute("download", downloadFilename(item));
  els.previewDownload.textContent = downloadLabel(item);
  els.previewRoot.hidden = false;
  document.body.classList.add("modal-open");
  for (const element of els.background) element.inert = true;
  els.previewClose.focus();
  viewer.open(item, url, originalCardHtml(item, url));
}

function originalCardHtml(item, url) {
  const professor = item.professor ? `Prof. ${item.professor}` : "Professor não indicado";
  const year = item.year || (item.years_covered?.length ? item.years_covered.join(", ") : "Sem data");
  return `
    <div class="original-card">
      <p class="original-kicker">Ficheiro original · ${escapeHtml(formatBadge(item))}</p>
      <h3>${escapeHtml(item.title)}</h3>
      <dl class="original-meta">
        <div><dt>Disciplina</dt><dd>${escapeHtml(subjectDisplayName(item.subject))}</dd></div>
        <div><dt>Professor</dt><dd>${escapeHtml(professor)}</dd></div>
        <div><dt>Ano</dt><dd>${escapeHtml(year)}</dd></div>
        <div><dt>Formato</dt><dd>${escapeHtml(formatBadge(item))}</dd></div>
        <div><dt>Tamanho</dt><dd>${escapeHtml(formatFileSize(item.web_file_size_bytes ?? item.file_size_bytes))}</dd></div>
      </dl>
      <p class="original-note">Este original não tem pré-visualização no browser. Descarregue o ficheiro para o abrir na aplicação adequada.</p>
      <a class="download-cta" href="${escapeHtml(url)}" download="${escapeHtml(downloadFilename(item))}">Descarregar ficheiro original</a>
    </div>
  `;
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

function submitSearch(query) {
  state.query = query.trim();
  syncSearchFields(state.query);
  openArchive();
}

function bindEvents() {
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    applyFilters();
  });
  els.searchClear.addEventListener("click", () => {
    state.query = "";
    syncSearchFields("");
    els.search.focus();
    applyFilters();
  });
  els.heroForm.addEventListener("submit", (event) => {
    event.preventDefault();
    submitSearch(els.heroSearch.value);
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
    if (event.target.closest(".icon-download")) {
      handleDownloadClick(event);
      return;
    }
    const preview = event.target.closest("[data-preview]");
    const card = event.target.closest(".doc-card");
    const id = preview?.dataset.preview || card?.dataset.id;
    if (id) openPreview(id);
  });
  els.featuredShelf.addEventListener("click", (event) => {
    const preview = event.target.closest("[data-preview]");
    if (preview) openPreview(preview.dataset.preview);
  });
  els.subjectShelves.addEventListener("click", (event) => {
    const shelf = event.target.closest("[data-open-subject]");
    if (!shelf) return;
    openArchive({
      query: "",
      subject: shelf.dataset.openSubject,
      type: "",
      year: "",
      professor: "",
      onlySolution: false,
    });
  });
  document.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-nav]");
    if (nav) {
      event.preventDefault();
      if (nav.dataset.nav === "inicio") openHome();
      else openArchive({ type: "", query: state.query });
      return;
    }
    const shortcut = event.target.closest("[data-shortcut]");
    if (!shortcut) return;
    openArchive({
      query: "",
      subject: "",
      type: shortcut.dataset.shortcut,
      year: "",
      professor: "",
      onlySolution: false,
    });
  });
  els.emptyReset.addEventListener("click", resetFilters);
  window.addEventListener("popstate", syncFromUrl);
  window.addEventListener("resize", updatePlaceholders);
  els.previewClose.addEventListener("click", closePreview);
  els.previewBackdrop.addEventListener("click", closePreview);
  els.previewDownload.addEventListener("click", handleDownloadClick);
  els.previewRoot.addEventListener("click", (event) => {
    if (event.target.closest(".original-card a[download]")) handleDownloadClick(event);
  });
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
        currentSearchField().focus();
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
  updatePlaceholders();
  populateFacets();
  renderHomepage();
  bindEvents();
  applyFilters();
  const parsed = parseLocationHash(location.hash);
  if (parsed.view) setView(parsed.view, { updateHistory: true, replace: true });
  else setView("inicio", { updateHistory: !parsed.docId, replace: true });
  if (parsed.docId) syncFromUrl();
}

init().catch((error) => {
  console.error(error);
  els.resultCount.textContent = "";
  els.list.innerHTML = `<p class="empty-state">Não foi possível carregar o catálogo. Verifique a ligação e recarregue a página.</p>`;
});
