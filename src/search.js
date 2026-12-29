const TYPE_LABELS = {
  prova: "Prova",
  ficha: "Ficha de Exercícios",
  apontamento: "Apontamento",
  estudo: "Apontamentos e exercícios",
};

const ROMAN_NUMERAL = /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/;
const ROMANS = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];

// Disciplinas com níveis: "Cálculo 3", "Cálculo III" e "CDI 3" são o mesmo.
const COURSES = {
  fisica: "fisica(?: geral)?",
  geral: "geral",
  calculo: "(?:calculo(?: diferencial e integral)?|cdi)",
  cdi: "(?:calculo(?: diferencial e integral)?|cdi)",
  mecanica: "mecanica(?: geral)?",
  circuitos: "circuitos(?: ele?c?tricos)?",
};

// Junta grafias com e sem consoante muda: electro/eletro, óptica/ótica.
function foldSpelling(text) {
  return text.replace(/c(?=[ct])/g, "").replace(/p(?=[ct])/g, "");
}

function toWords(text) {
  return ` ${text.split(/[^a-z0-9]+/).filter(Boolean).join(" ")} `;
}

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
  if (type === "estudo") return "Estudo";
  return TYPE_LABELS[type] ?? type;
}

const SUBJECT_DISPLAY = {
  Mecânica: "Mecânica Geral",
  Eletromagnetismo: "Electromagnetismo",
  "Álgebra Linear e Geometria Analítica (ALGA)": "ALGA",
  "Cálculo e Análise Matemática": "Cálculo e Análise",
  "Matemática (Preparação e 51 Days Marathon)": "Matemática",
  "Circuitos Elétricos e Eletrónica": "Circuitos Eléctricos",
  "Estatística e Probabilidade": "Estatística",
  "Metodologia de Investigação Científica (MIC)": "MIC",
  "Português e Comunicação": "Português",
  "Filosofia e Sociedade": "Filosofia",
};

export function subjectDisplayName(subject) {
  return SUBJECT_DISPLAY[subject] ?? subject;
}

export function isStudyMaterial(item) {
  return item?.type === "ficha" || item?.type === "apontamento";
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
    item.notes,
    item.type,
    typeLabel(item.type),
    ...(item.keywords ?? []),
    ...(item.years_covered ?? []),
    ...(item.exam_phases_covered ?? []),
  ];
  const text = normalizeText(parts.filter(Boolean).join(" "));
  return `${text} | ${foldSpelling(text)}`;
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
  const words = toWords(blob);
  return tokens.every((token, index) => tokenMatches(item, blob, words, token, tokens[index - 1]));
}

function tokenMatches(item, blob, words, token, previous) {
  const isNumber = /^\d{1,2}$/.test(token);
  const isRoman = ROMAN_NUMERAL.test(token);
  if (token === "cdi" && blob.includes("calculo diferencial e integral")) return true;
  if (!isNumber && !isRoman) return blob.includes(token) || blob.includes(foldSpelling(token));

  const level = isRoman ? ROMANS.indexOf(token) : Number(token);
  if (COURSES[previous] && level >= 1 && level <= 10) {
    // O nível vem da disciplina. As notas de algumas aulas de Física Geral I
    // citam um título interno antigo «Física Geral II»; isso não deve fazer
    // a pesquisa «Física Geral II» devolver essas aulas.
    const subject = toWords(normalizeText(item.subject));
    if ((previous === "geral" || previous === "fisica") && subject.includes(" fisica geral ")) {
      return subject.includes(` geral ${ROMANS[level]} `);
    }
    return new RegExp(` ${COURSES[previous]} (?:${ROMANS[level]}|${level}) `).test(words);
  }
  // Números curtos e numerais romanos têm de ser palavra inteira.
  return words.includes(` ${token} `) || (isNumber && words.includes(` ${token.padStart(2, "0")} `));
}

function editDistance(a, b) {
  let before = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = previous;
    previous = row;
  }
  return previous[b.length];
}

// Palavras do catálogo, com a grafia original, para corrigir gralhas.
export function buildVocabulary(items) {
  const words = new Map();
  for (const item of items) {
    const text = [item.title, item.subject, item.professor, ...(item.keywords ?? [])].filter(Boolean).join(" ");
    for (const word of text.toLowerCase().match(/\p{L}{4,}/gu) ?? []) {
      const key = normalizeText(word);
      const entry = words.get(key) ?? { key, word, count: 0 };
      entry.count += 1;
      words.set(key, entry);
    }
  }
  return [...words.values()];
}

// Devolve a pesquisa corrigida, ou "" se não houver nada parecido.
export function correctQuery(items, vocabulary, query) {
  let changed = false;
  const corrected = normalizeText(query).split(/\s+/).filter(Boolean).map((token) => {
    if (token.length < 4 || items.some((item) => itemMatchesQuery(item, token))) return token;
    const limit = token.length >= 8 ? 2 : 1;
    let best = null;
    for (const entry of vocabulary) {
      if (Math.abs(entry.key.length - token.length) > limit) continue;
      const distance = editDistance(token, entry.key);
      if (distance > limit) continue;
      if (!best || distance < best.distance || (distance === best.distance && entry.count > best.count)) {
        best = { ...entry, distance };
      }
    }
    if (!best) return token;
    changed = true;
    return best.word;
  }).join(" ");
  return changed && items.some((item) => itemMatchesQuery(item, corrected)) ? corrected : "";
}

export function itemMatchesYear(item, year) {
  if (!year) return true;
  if (year === "__none__") return !item.year && !item.years_covered?.length;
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
    if (state.type === "estudo") {
      if (!isStudyMaterial(item)) return false;
    } else if (state.type && item.type !== state.type) {
      return false;
    }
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
    return Math.max(0, ...(String(item.year).match(/\d{4}/g) ?? []).map(Number));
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
