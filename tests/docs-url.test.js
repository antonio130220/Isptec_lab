import test from "node:test";
import assert from "node:assert/strict";
import {
  downloadFromUrl,
  isCrossOriginUrl,
  resolveDocUrl,
} from "../src/docs-url.js";

test("local and GitHub Pages keep documents on the current site", () => {
  assert.equal(
    resolveDocUrl("/docs/calc-013.pdf", { hostname: "localhost", siteBase: "./" }),
    "./docs/calc-013.pdf",
  );
  assert.equal(
    resolveDocUrl("./docs/calc-013.pdf", {
      hostname: "antonio130220.github.io",
      siteBase: "./",
    }),
    "./docs/calc-013.pdf",
  );
  assert.equal(
    resolveDocUrl("docs/circ-011.jpeg", { hostname: "127.0.0.1", siteBase: "./" }),
    "./docs/circ-011.jpeg",
  );
});

test("Grok Build hosts resolve relative documents to GitHub Pages", () => {
  assert.equal(
    resolveDocUrl("/docs/calc-013.pdf", {
      hostname: "biblioteca-academica.apps.grok.bot",
      siteBase: "./",
    }),
    "https://antonio130220.github.io/Isptec_lab/docs/calc-013.pdf",
  );
  assert.equal(
    resolveDocUrl("./docs/fis-058.docx", {
      hostname: "biblioteca-academica.apps.grok.bot",
    }),
    "https://antonio130220.github.io/Isptec_lab/docs/fis-058.docx",
  );
  assert.equal(
    resolveDocUrl("docs/eltm-035.heic", {
      hostname: "preview.apps.grok.bot",
    }),
    "https://antonio130220.github.io/Isptec_lab/docs/eltm-035.heic",
  );
});

test("VITE_DOCS_BASE_URL overrides host detection", () => {
  assert.equal(
    resolveDocUrl("/docs/calc-013.pdf", {
      hostname: "biblioteca-academica.apps.grok.bot",
      docsBaseUrl: "https://cdn.example.test/library/",
    }),
    "https://cdn.example.test/library/docs/calc-013.pdf",
  );
  assert.equal(
    resolveDocUrl("/docs/calc-013.pdf", {
      hostname: "localhost",
      docsBaseUrl: "https://antonio130220.github.io/Isptec_lab",
    }),
    "https://antonio130220.github.io/Isptec_lab/docs/calc-013.pdf",
  );
});

test("absolute document URLs are left unchanged", () => {
  assert.equal(
    resolveDocUrl("https://example.test/docs/calc-013.pdf", {
      hostname: "biblioteca-academica.apps.grok.bot",
    }),
    "https://example.test/docs/calc-013.pdf",
  );
});

test("cross-origin detection treats GitHub Pages as external", () => {
  assert.equal(
    isCrossOriginUrl(
      "https://antonio130220.github.io/Isptec_lab/docs/calc-013.pdf",
      "https://biblioteca-academica.apps.grok.bot",
    ),
    true,
  );
  assert.equal(isCrossOriginUrl("./docs/calc-013.pdf", "http://127.0.0.1:4173"), false);
});

test("cross-origin downloads fetch a blob and fall back to a new tab", async () => {
  const clicks = [];
  const opened = [];
  const blobResult = await downloadFromUrl(
    "https://antonio130220.github.io/Isptec_lab/docs/calc-013.pdf",
    "calc-013.pdf",
    {
      origin: "https://biblioteca-academica.apps.grok.bot",
      fetch: async () => ({
        ok: true,
        blob: async () => new Blob(["pdf"]),
      }),
      createObjectURL: () => "blob:calc-013",
      revokeObjectURL: () => {},
      clickDownload: (href, name) => clicks.push({ href, name }),
      open: (href) => opened.push(href),
    },
  );
  assert.equal(blobResult, "blob");
  assert.deepEqual(clicks, [{ href: "blob:calc-013", name: "calc-013.pdf" }]);

  const fallback = await downloadFromUrl(
    "https://antonio130220.github.io/Isptec_lab/docs/calc-013.pdf",
    "calc-013.pdf",
    {
      origin: "https://biblioteca-academica.apps.grok.bot",
      fetch: async () => {
        throw new Error("network");
      },
      clickDownload: () => {},
      open: (href) => opened.push(href),
    },
  );
  assert.equal(fallback, "fallback");
  assert.deepEqual(opened, ["https://antonio130220.github.io/Isptec_lab/docs/calc-013.pdf"]);
});
