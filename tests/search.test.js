import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildSearchBlob,
  filterCatalog,
  itemMatchesQuery,
  normalizeText,
  sortCatalog,
} from "../src/search.js";

const catalog = JSON.parse(await readFile(new URL("../public/data/catalog_web.json", import.meta.url), "utf8"));
const items = catalog.items.map((item) => ({ ...item, _searchBlob: buildSearchBlob(item) }));

test("catalog has 54 validated physics items", () => {
  assert.equal(items.length, 54);
  assert.ok(items.every((item) => item.is_reconstructed === false));
});

test("normalizeText strips accents and case", () => {
  assert.equal(normalizeText("Física Mecânica"), "fisica mecanica");
  assert.equal(normalizeText("Recurso"), "recurso");
});

test("accent-insensitive search matches fisica, mecanica, caleta, recurso, 2025", () => {
  assert.ok(items.some((item) => itemMatchesQuery(item, "fisica")));
  assert.ok(items.filter((item) => itemMatchesQuery(item, "fisica")).length >= 40);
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
  assert.equal(withComplementary.length, 54);
  assert.equal(withoutComplementary.length, 52);
  assert.ok(solved.every((item) => item.has_solution && item.professor === "Waldik Jaime"));
});

test("A-Z sort orders titles alphabetically", () => {
  const sorted = sortCatalog(items, "alpha");
  const titles = sorted.map((item) => item.title);
  const expected = [...titles].sort((a, b) => a.localeCompare(b, "pt", { sensitivity: "base" }));
  assert.deepEqual(titles, expected);
});
