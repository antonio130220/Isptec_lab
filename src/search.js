const TYPE_LABELS = {
  prova: "Prova",
  ficha: "Ficha de Exercícios",
  apontamento: "Apontamento",
};

export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

export function typeLabel(type) {
  return TYPE_LABELS[type] ?? type;
}

export function shortTypeLabel(type) {
  if (type === "ficha") return "Ficha";
  return TYPE_LABELS[type] ?? type;
}

export function formatFileSize(bytes) {
  const size = Number(bytes) || 0;
  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(size >= 10 * 1024 * 1024 ? 1 : 2)} MB`;
  }
  if (size >= 1024) {
    return `${Math.round(size / 1024)} KB`;
  }
  return `${size} B`;
}

export function complementaryInstitution(item) {
  if (!item?.is_external) return "";
  const source = String(item.source_institution ?? "");
  if (/ufes/i.test(source)) return "UFES";
  if (/ndalatando/i.test(source)) return "ISP Ndalatando";
  return source || "Instituição externa";
}

export function yearLabel(item) {
  if (item.year) return item.year;
  if (Array.isArray(item.years_covered) && item.years_covered.length) {
    return item.years_covered.join(", ");
  }
  return "Sem data";
}

export function buildSearchBlob(item) {
  const parts = [
    item.title,
    item.subject,
    item.professor,
    item.year,
    item.exam_phase,
    item.source_institution,
    item.type,
    typeLabel(item.type),
    ...(item.keywords ?? []),
    ...(item.years_covered ?? []),
    ...(item.exam_phases_covered ?? []),
  ];
  return normalizeText(parts.filter(Boolean).join(" "));
}

export function tokenizeQuery(query) {
  return normalizeText(query)
    .split(/[^a-z0-9]+/i)
    .filter(Boolean);
}

export function itemMatchesQuery(item, query) {
  const tokens = tokenizeQuery(query);
  if (!tokens.length) return true;
  const blob = item._searchBlob ?? buildSearchBlob(item);
  return tokens.every((token) => blob.includes(token));
}

export function itemMatchesYear(item, year) {
  if (!year) return true;
  if (year === "__none__") return !item.year;
  if (item.year === year) return true;
  if (Array.isArray(item.years_covered) && item.years_covered.includes(year)) return true;
  if (item.year && String(item.year).includes(year)) return true;
  return false;
}

export function filterCatalog(items, state) {
  const query = state.query ?? "";
  return items.filter((item) => {
    if (!itemMatchesQuery(item, query)) return false;
    if (state.subject && item.subject !== state.subject) return false;
    if (state.type && item.type !== state.type) return false;
    if (!itemMatchesYear(item, state.year)) return false;
    if (state.professor && item.professor !== state.professor) return false;
    if (state.onlySolution && !item.has_solution) return false;
    if (!state.includeComplementary && item.is_external) return false;
    return true;
  });
}

export function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b), "pt", { numeric: true, sensitivity: "base" }),
  );
}

export function yearSortValue(item) {
  if (item.year) {
    const match = String(item.year).match(/\d{4}/);
    return match ? Number(match[0]) : 0;
  }
  if (Array.isArray(item.years_covered) && item.years_covered.length) {
    return Math.max(...item.years_covered.map((year) => Number(year) || 0));
  }
  return 0;
}

export function sortCatalog(items, mode = "recent") {
  return [...items].sort((a, b) => {
    if (mode === "alpha") {
      return String(a.title).localeCompare(String(b.title), "pt", { sensitivity: "base" });
    }
    const yearDiff = yearSortValue(b) - yearSortValue(a);
    if (yearDiff) return yearDiff;
    const subjectDiff = String(a.subject).localeCompare(String(b.subject), "pt");
    if (subjectDiff) return subjectDiff;
    return String(a.title).localeCompare(String(b.title), "pt");
  });
}

export function calendarYears(items) {
  const years = new Set();
  for (const item of items) {
    if (item.year) {
      for (const match of String(item.year).match(/\d{4}/g) ?? []) years.add(match);
    }
    for (const year of item.years_covered ?? []) years.add(String(year));
  }
  return [...years].sort((a, b) => Number(b) - Number(a));
}
