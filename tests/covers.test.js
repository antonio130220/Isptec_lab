import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { AREAS } from "../src/areas.js";
import { diagram } from "../src/diagrams.js";
import { previewMode } from "../src/preview.js";

const { items } = JSON.parse(await readFile(new URL("../public/data/catalog_web.json", import.meta.url), "utf8"));

test("every PDF and photograph has a cover", async () => {
  for (const item of items) {
    if (previewMode(item) !== "original") await access(new URL(`../public/thumbs/${item.id}.webp`, import.meta.url));
  }
});

test("every subject belongs to exactly one area and has its own drawing", () => {
  const grouped = AREAS.flatMap((area) => area.subjects);
  assert.equal(new Set(grouped).size, grouped.length);
  for (const item of items) assert.ok(grouped.includes(item.subject), `${item.subject} sem área`);
  const drawings = grouped.map(diagram);
  assert.equal(new Set(drawings).size, grouped.length);
  assert.ok(drawings.every((svg) => !svg.includes("NaN")));
});
