const ARCHIVE_HASH = "arquivo";

export function parseLocationHash(hash) {
  const raw = String(hash ?? "").replace(/^#/, "");
  if (!raw || raw === "inicio" || raw === "conteudo") {
    return { view: raw === "conteudo" ? null : "inicio", docId: null };
  }
  if (raw === ARCHIVE_HASH || raw.startsWith(`${ARCHIVE_HASH}&`) || raw.startsWith(`${ARCHIVE_HASH}?`)) {
    return { view: "arquivo", docId: null };
  }
  const params = new URLSearchParams(raw);
  const docId = params.get("doc");
  if (docId) {
    return { view: null, docId };
  }
  return { view: "inicio", docId: null };
}

export function hashForView(view) {
  return view === "arquivo" ? `#${ARCHIVE_HASH}` : "";
}

export function hashForDoc(id) {
  return `#doc=${encodeURIComponent(id)}`;
}

// Os filtros ficam no endereço (#arquivo?tipo=prova&ano=2025), para se
// manterem ao recarregar e poderem ser partilhados.
const FILTER_PARAMS = {
  query: "q",
  subject: "disciplina",
  type: "tipo",
  year: "ano",
  professor: "professor",
};

export const DEFAULT_FILTERS = {
  query: "",
  subject: "",
  type: "",
  year: "",
  professor: "",
  onlySolution: false,
  includeComplementary: true,
  sort: "recent",
};

export function hashForFilters(filters) {
  const params = new URLSearchParams();
  for (const [key, name] of Object.entries(FILTER_PARAMS)) if (filters[key]) params.set(name, filters[key]);
  if (filters.onlySolution) params.set("resolucao", "1");
  if (!filters.includeComplementary) params.set("externo", "0");
  if (filters.sort === "alpha") params.set("ordem", "az");
  const text = params.toString();
  return `#${ARCHIVE_HASH}${text ? `?${text}` : ""}`;
}

export function parseFilters(hash) {
  const params = new URLSearchParams(String(hash ?? "").replace(/^#[^?&]*[?&]?/, ""));
  const filters = { ...DEFAULT_FILTERS };
  for (const [key, name] of Object.entries(FILTER_PARAMS)) filters[key] = params.get(name) ?? "";
  filters.onlySolution = params.get("resolucao") === "1";
  filters.includeComplementary = params.get("externo") !== "0";
  filters.sort = params.get("ordem") === "az" ? "alpha" : "recent";
  return filters;
}
