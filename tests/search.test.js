import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildSearchBlob,
  buildVocabulary,
  correctQuery,
  filterCatalog,
  itemMatchesQuery,
  itemMatchesYear,
  normalizeText,
  sortCatalog,
  subjectDisplayName,
  yearSortValue,
} from "../src/search.js";
import { orderedSubjects } from "../src/preview.js";

const catalog = JSON.parse(await readFile(new URL("../public/data/catalog_web.json", import.meta.url), "utf8"));
const items = catalog.items.map((item) => ({ ...item, _searchBlob: buildSearchBlob(item) }));

test("catalog has 240 validated ISPTEC items", () => {
  assert.equal(items.length, 240);
  assert.equal(catalog.summary.total_files, 240);
  assert.ok(items.every((item) => item.is_reconstructed === false));
});

test("normalizeText strips accents and case", () => {
  assert.equal(normalizeText("Física Mecânica"), "fisica mecanica");
  assert.equal(normalizeText("Recurso"), "recurso");
});

test("accent-insensitive search matches fisica, mecanica, caleta, recurso, 2025", () => {
  assert.ok(items.some((item) => itemMatchesQuery(item, "fisica")));
  assert.ok(items.filter((item) => itemMatchesQuery(item, "fisica")).length >= 30);
  assert.ok(items.some((item) => itemMatchesQuery(item, "mecanica")));
  assert.ok(items.some((item) => itemMatchesQuery(item, "caleta")));
  assert.ok(items.some((item) => itemMatchesQuery(item, "waldik")));
  assert.ok(items.some((item) => itemMatchesQuery(item, "recurso")));
  assert.ok(items.some((item) => itemMatchesQuery(item, "2025")));
});

test("combined filters keep complementary toggle and solution flag", () => {
  const withComplementary = filterCatalog(items, {
    query: "",
    subject: "",
    type: "",
    year: "",
    professor: "",
    onlySolution: false,
    includeComplementary: true,
  });
  const withoutComplementary = filterCatalog(items, {
    query: "",
    subject: "",
    type: "",
    year: "",
    professor: "",
    onlySolution: false,
    includeComplementary: false,
  });
  const solved = filterCatalog(items, {
    query: "",
    subject: "Física Geral I",
    type: "prova",
    year: "",
    professor: "Waldik Jaime",
    onlySolution: true,
    includeComplementary: true,
  });
  assert.equal(withComplementary.length, 240);
  assert.equal(withoutComplementary.length, 240);
  assert.ok(solved.every((item) => item.has_solution && item.professor === "Waldik Jaime"));
});

test("A-Z sort orders titles alphabetically", () => {
  const sorted = sortCatalog(items, "alpha");
  const titles = sorted.map((item) => item.title);
  const expected = [...titles].sort((a, b) => a.localeCompare(b, "pt", { sensitivity: "base" }));
  assert.deepEqual(titles, expected);
});

test("roman numerals match whole words, not substrings", () => {
  const subjectsFor = (query) => new Set(items.filter((item) => itemMatchesQuery(item, query)).map((item) => item.subject));
  assert.deepEqual([...subjectsFor("Física Geral II")], ["Física Geral II"]);
  assert.deepEqual([...subjectsFor("Física Geral III")], ["Física Geral III"]);
  assert.ok(!subjectsFor("Física Geral I").has("Física Geral II"));
  assert.ok(!subjectsFor("Física Geral I").has("Física Geral III"));
  const level1 = items.filter((item) => item.subject === "Física Geral I");
  assert.ok(level1.every((item) => itemMatchesQuery(item, "Física Geral I")));
});

test("documents covering several years are not listed as undated", () => {
  const item = items.find((entry) => entry.years_covered?.length);
  assert.equal(itemMatchesYear(item, "__none__"), false);
  assert.equal(itemMatchesYear(item, "2019"), true);
});

test("academic years sort by their most recent year", () => {
  assert.equal(yearSortValue({ year: "2025-2026" }), 2026);
  assert.equal(yearSortValue({ year: null }), 0);
});

test("study shortcut keeps fichas and apontamentos together", () => {
  const study = filterCatalog(items, {
    query: "",
    subject: "",
    type: "estudo",
    year: "",
    professor: "",
    onlySolution: false,
    includeComplementary: true,
  });
  assert.equal(study.length, 124);
  assert.ok(study.every((item) => item.type === "ficha" || item.type === "apontamento"));
  assert.equal(subjectDisplayName("Mecânica"), "Mecânica Geral");
});

test("new subjects are filterable and ordered after the physics core", () => {
  const subjects = orderedSubjects(items);
  assert.ok(subjects.includes("Eletromagnetismo"));
  assert.ok(subjects.includes("Álgebra Linear e Geometria Analítica (ALGA)"));
  assert.ok(subjects.includes("Química"));
  assert.ok(!subjects.includes("Outras Provas e Exames"));
  assert.equal(subjects.length, 17);
  assert.ok(subjects.indexOf("Física Geral I") < subjects.indexOf("Química"));
  assert.ok(subjects.indexOf("Química") < subjects.indexOf("Português e Comunicação"));
  const eletro = filterCatalog(items, {
    query: "",
    subject: "Eletromagnetismo",
    type: "",
    year: "",
    professor: "",
    onlySolution: false,
    includeComplementary: true,
  });
  const alga = filterCatalog(items, {
    query: "",
    subject: "Álgebra Linear e Geometria Analítica (ALGA)",
    type: "",
    year: "",
    professor: "",
    onlySolution: false,
    includeComplementary: true,
  });
  assert.equal(eletro.length, 16);
  assert.equal(alga.length, 10);
  assert.equal(subjectDisplayName("Álgebra Linear e Geometria Analítica (ALGA)"), "ALGA");
});

test("exam metadata and search use prova parcelar, not frequência", () => {
  const pathKeys = new Set(["original_filename", "original_icloud_name", "relative_path", "web_file"]);
  const examFrequencia =
    /(?:prova\s*(?:de\s+|\/\s*)frequ[eê]ncias?|\d+\s*\.?\s*[ªa]\s+frequ[eê]ncias?)/i;

  for (const item of catalog.items) {
    for (const [key, value] of Object.entries(item)) {
      if (pathKeys.has(key)) continue;
      const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
      assert.equal(
        examFrequencia.test(text),
        false,
        `${item.id}.${key} still uses exam-related frequência`,
      );
    }
  }

  const eltm = items.find((item) => item.id === "eltm-038");
  assert.ok(eltm, "eltm-038 missing");
  assert.equal(eltm.title, "1.ª Prova Parcelar de Electromagnetismo (2025/2026)");
  assert.match(eltm.notes, /1\.ª Prova Parcelar de Electromagnetismo/);
  assert.ok(eltm.keywords.includes("prova parcelar"));
  assert.equal(eltm.web_file, "/docs/eltm-038.pdf");
  assert.equal(eltm.file_format, "pdf");
  assert.equal(eltm.original_filename, "WhatsApp_Image_2026-12-13_at_1.58.18_AM.jpeg");
  assert.equal(eltm.relative_path, "whatsapp/WhatsApp_Image_2026-12-13_at_1.58.18_AM.jpeg");
  assert.equal(items.some((item) => item.id === "circ-011"), false);
  assert.equal(items.some((item) => item.id === "circ-012"), false);
  assert.equal(catalog.summary.external_files, 0);
  assert.ok(items.every((item) => item.is_external === false));
  assert.ok(items.every((item) => !/fotografia/i.test(item.title)));

  const parcelarHits = items.filter((item) => itemMatchesQuery(item, "prova parcelar"));
  assert.ok(parcelarHits.some((item) => item.id === "eltm-038"));
  assert.ok(parcelarHits.some((item) => item.id === "fis-041"));
  assert.ok(itemMatchesQuery(eltm, "Prova Parcelar"));
});

test("search finds ALGA P1/P2 by both Waldik and Waldick spellings and by notes text", () => {
  const alga = items.find((item) => item.id === "alga-009");
  assert.ok(alga, "alga-009 missing");
  assert.equal(alga.professor, "Waldik Jaime");
  assert.ok(items.filter((item) => itemMatchesQuery(item, "Waldick Jaime")).some((item) => item.id === "alga-009"));
  assert.ok(items.filter((item) => itemMatchesQuery(item, "Waldik Jaime")).some((item) => item.id === "alga-009"));

  // Distinctive phrase that lives in notes, not in the title.
  const phrase = "tetraedro";
  assert.ok(alga.notes.toLowerCase().includes(phrase));
  assert.ok(!String(alga.title).toLowerCase().includes(phrase));
  const notesOnly = { ...alga, keywords: [], title: alga.title, _searchBlob: undefined };
  // Rebuild blob after dropping keywords so the match must come from notes.
  notesOnly._searchBlob = buildSearchBlob(notesOnly);
  assert.ok(itemMatchesQuery(notesOnly, phrase));
});

test("arabic and roman course levels find the same documents", () => {
  const ids = (query) => items.filter((item) => itemMatchesQuery(item, query)).map((item) => item.id);
  assert.ok(ids("Cálculo III").length > 0);
  assert.deepEqual(ids("calculo 3"), ids("Cálculo III"));
  assert.deepEqual(ids("cdi 2"), ids("Cálculo II"));
  assert.deepEqual(ids("fisica 1"), ids("Física I"));
  assert.ok(ids("fisica 2").length > 0);
});

test("spelling variants with silent consonants are equivalent", () => {
  const ids = (query) => items.filter((item) => itemMatchesQuery(item, query)).map((item) => item.id);
  assert.deepEqual(ids("eletromagnetismo"), ids("electromagnetismo"));
  assert.deepEqual(ids("otica"), ids("óptica"));
});

test("typos are corrected only when nothing matches", () => {
  const vocabulary = buildVocabulary(items);
  assert.equal(correctQuery(items, vocabulary, "quimca"), "química");
  assert.equal(correctQuery(items, vocabulary, "química"), "");
  assert.equal(correctQuery(items, vocabulary, "xyzxyz"), "");
});

test("Telegram numerical calculus originals are searchable", () => {
  const added = items.filter((item) => item.source_origin === "telegram");
  assert.deepEqual(
    added.map((item) => item.id),
    ["cnum-004", "cnum-005", "cnum-006", "cnum-007", "cnum-008", "cnum-009", "cnum-010", "cnum-011", "cnum-012"],
  );
  assert.ok(added.every((item) => item.subject === "Cálculo Numérico"));
  assert.equal(added.filter((item) => item.type === "apontamento").length, 8);
  assert.equal(added.filter((item) => item.type === "ficha").length, 1);
  assert.ok(added.every((item) => !/frequ[eê]ncia/i.test(JSON.stringify(item))));
  assert.equal(catalog.summary.by_subject["Cálculo Numérico"], 22);
  assert.equal(catalog.summary.by_source_folder.telegram, 9);
  assert.ok(added.some((item) => itemMatchesQuery(item, "Newton-Gregory")));
  assert.ok(added.some((item) => itemMatchesQuery(item, "ponto fixo")));
  assert.ok(added.every((item) => item.original_filename !== "Ajuste de curvas.pdf"));
  assert.ok(items.every((item) => item.original_filename !== "TESTE DE MATEMÁTICA UAN(2008-2019)..pdf"));
});
