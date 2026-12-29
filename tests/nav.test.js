import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_FILTERS, hashForDoc, hashForFilters, hashForView, parseFilters, parseLocationHash } from "../src/nav.js";

test("empty hash opens the homepage", () => {
  assert.deepEqual(parseLocationHash(""), { view: "inicio", docId: null });
  assert.deepEqual(parseLocationHash("#inicio"), { view: "inicio", docId: null });
});

test("arquivo hash opens the full catalog", () => {
  assert.deepEqual(parseLocationHash("#arquivo"), { view: "arquivo", docId: null });
  assert.equal(hashForView("arquivo"), "#arquivo");
  assert.equal(hashForView("inicio"), "");
});

test("document permalinks keep working with the new homepage", () => {
  assert.deepEqual(parseLocationHash("#doc=fis-041"), { view: null, docId: "fis-041" });
  assert.equal(hashForDoc("fis-041"), "#doc=fis-041");
  assert.deepEqual(parseLocationHash("#doc=alga-001"), { view: null, docId: "alga-001" });
  assert.equal(hashForDoc("circ-011"), "#doc=circ-011");
});

test("archive filters survive a round trip through the address", () => {
  assert.equal(hashForFilters(DEFAULT_FILTERS), "#arquivo");
  assert.deepEqual(parseFilters("#arquivo"), DEFAULT_FILTERS);
  const filters = {
    query: "exame & recurso",
    subject: "Álgebra Linear e Geometria Analítica (ALGA)",
    type: "prova",
    year: "2025",
    professor: "Waldik Jaime",
    onlySolution: true,
    includeComplementary: false,
    sort: "alpha",
  };
  const hash = hashForFilters(filters);
  assert.deepEqual(parseFilters(hash), filters);
  assert.equal(parseLocationHash(hash).view, "arquivo");
});
