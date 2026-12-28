export const GITHUB_PAGES_DOCS_BASE = "https://antonio130220.github.io/Isptec_lab/";

export function normalizeWebFile(webFile) {
  return String(webFile ?? "")
    .trim()
    .replace(/^\.\//, "")
    .replace(/^\/+/, "");
}

export function joinDocsBase(base, webFile) {
  const relative = normalizeWebFile(webFile);
  const prefix = String(base ?? "").trim();
  if (!prefix) return relative;
  return `${prefix.replace(/\/+$/, "")}/${relative}`;
}

export function isGrokBuildHost(hostname) {
  return String(hostname ?? "").endsWith(".apps.grok.bot");
}

export function resolveDocUrl(webFile, options = {}) {
  const raw = String(webFile ?? "").trim();
  if (/^https?:\/\//i.test(raw)) return raw;

  const relative = normalizeWebFile(raw);
  const hostname = options.hostname ?? (typeof window !== "undefined" ? window.location.hostname : "");
  const siteBase = options.siteBase ?? (typeof import.meta !== "undefined" ? import.meta.env?.BASE_URL : "./") ?? "./";
  const docsBaseUrl = options.docsBaseUrl ?? (typeof import.meta !== "undefined" ? import.meta.env?.VITE_DOCS_BASE_URL : "") ?? "";

  if (String(docsBaseUrl).trim()) {
    return joinDocsBase(docsBaseUrl, relative);
  }
  if (isGrokBuildHost(hostname) && relative) {
    return joinDocsBase(GITHUB_PAGES_DOCS_BASE, relative);
  }
  return joinDocsBase(siteBase, relative);
}

export function isCrossOriginUrl(url, origin = typeof window !== "undefined" ? window.location.origin : "") {
  try {
    return new URL(url, origin || "http://localhost").origin !== (origin || "http://localhost");
  } catch {
    return false;
  }
}

export async function downloadFromUrl(url, filename, deps = {}) {
  const fetchFn = deps.fetch ?? fetch;
  const openFn = deps.open ?? ((href) => window.open(href, "_blank", "noopener"));
  const createObjectURL = deps.createObjectURL ?? ((blob) => URL.createObjectURL(blob));
  const revokeObjectURL = deps.revokeObjectURL ?? ((href) => URL.revokeObjectURL(href));
  const clickDownload = deps.clickDownload ?? ((href, name) => {
    const link = document.createElement("a");
    link.href = href;
    link.download = name;
    link.rel = "noopener";
    document.body.append(link);
    link.click();
    link.remove();
  });

  if (!isCrossOriginUrl(url, deps.origin)) {
    clickDownload(url, filename);
    return "same-origin";
  }

  try {
    const response = await fetchFn(url);
    if (!response.ok) throw new Error(`download failed: ${response.status}`);
    const blob = await response.blob();
    const objectUrl = createObjectURL(blob);
    clickDownload(objectUrl, filename);
    revokeObjectURL(objectUrl);
    return "blob";
  } catch {
    openFn(url);
    return "fallback";
  }
}
