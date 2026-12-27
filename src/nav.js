const ARCHIVE_HASH = "arquivo";

export function parseLocationHash(hash) {
  const raw = String(hash ?? "").replace(/^#/, "");
  if (!raw || raw === "inicio" || raw === "conteudo") {
    return { view: raw === "conteudo" ? null : "inicio", docId: null };
  }
  if (raw === ARCHIVE_HASH || raw.startsWith(`${ARCHIVE_HASH}&`) || raw.startsWith(`${ARCHIVE_HASH}?`)) {
    return { view: "arquivo", docId: null };
  }
  const params = new URLSearchParams(raw);
  const docId = params.get("doc");
  if (docId) {
    return { view: null, docId };
  }
  return { view: "inicio", docId: null };
}

export function hashForView(view) {
  return view === "arquivo" ? `#${ARCHIVE_HASH}` : "";
}

export function hashForDoc(id) {
  return `#doc=${encodeURIComponent(id)}`;
}
