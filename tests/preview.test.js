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
  assert.equal(catalog.items.length, 233);
  for (const item of catalog.items) {
    const relative = String(item.web_file).replace(/^\//, "");
    await access(new URL(`../public/${relative}`, import.meta.url), constants.R_OK);
    assert.equal(downloadFilename(item), `${item.id}.${relative.split(".").pop()}`);
  }
});

test("JPEG exams open in the image viewer", () => {
  const jpeg = catalog.items.find((item) => item.id === "circ-011");
  assert.equal(jpeg.file_format, "jpeg");
  assert.equal(previewMode(jpeg), "image");
  assert.equal(downloadLabel(jpeg), "Descarregar ficheiro original");
  assert.equal(catalog.items.filter((item) => previewMode(item) === "image").length, 9);
});

test("DOCX, DOC, PPTX and HEIC originals use the institutional download card", () => {
  for (const id of ["fis-058", "eltm-034", "circ-003", "eltm-035", "filo-005"]) {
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
