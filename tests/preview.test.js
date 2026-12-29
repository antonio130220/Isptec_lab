import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import {
  downloadFilename,
  downloadLabel,
  previewMode,
  subjectShortName,
} from "../src/preview.js";

const catalog = JSON.parse(await readFile(new URL("../public/data/catalog_web.json", import.meta.url), "utf8"));

test("every catalog original exists on disk with the catalogued extension", async () => {
  assert.equal(catalog.items.length, 215);
  for (const item of catalog.items) {
    const relative = String(item.web_file).replace(/^\//, "");
    await access(new URL(`../public/${relative}`, import.meta.url), constants.R_OK);
    assert.equal(downloadFilename(item), `${item.id}.${relative.split(".").pop()}`);
  }
});

test("no JPEG or HEIC originals remain; converted photos open as PDF", () => {
  assert.equal(catalog.items.filter((item) => previewMode(item) === "image").length, 0);
  assert.equal(catalog.items.some((item) => item.id === "circ-011"), false);
  for (const id of ["eltm-035", "eltm-037", "eltm-038", "mic-004", "mic-005"]) {
    const item = catalog.items.find((entry) => entry.id === id);
    assert.equal(item.file_format, "pdf");
    assert.equal(item.web_file, `/docs/${id}.pdf`);
    assert.equal(previewMode(item), "pdf");
  }
  assert.equal(catalog.items.some((item) => item.id === "mic-006"), false);
});

test("DOCX, DOC, PPTX and HEIC originals use the institutional download card", () => {
  for (const id of ["fis-058", "eltm-034", "circ-003", "filo-005"]) {
    const item = catalog.items.find((entry) => entry.id === id);
    assert.equal(item.preview_ready_pdf, false);
    assert.equal(previewMode(item), "original");
    assert.equal(downloadLabel(item), "Descarregar ficheiro original");
  }
});

test("PDF web files keep the inline PDF viewer, including converted originals", () => {
  const exam = catalog.items.find((item) => item.id === "fis-041");
  const converted = catalog.items.find((item) => item.id === "fis-013");
  const fresh = catalog.items.find((item) => item.id === "alga-001");
  assert.equal(previewMode(exam), "pdf");
  assert.equal(previewMode(converted), "pdf");
  assert.equal(previewMode(fresh), "pdf");
  assert.equal(downloadLabel(exam), "Descarregar PDF");
});

test("subject short names stay compact on the mobile strip", () => {
  assert.equal(subjectShortName("Álgebra Linear e Geometria Analítica (ALGA)"), "ALGA");
  assert.equal(subjectShortName("Eletromagnetismo"), "Electromag.");
  assert.equal(subjectShortName("Física Geral I"), "Física I");
});
