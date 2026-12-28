const IMAGE_FORMATS = new Set(["jpeg", "jpg"]);
const ORIGINAL_FORMATS = new Set(["docx", "doc", "pptx", "ppt", "heic"]);

export const SUBJECT_ORDER = [
  "Física Geral I",
  "Física Geral II",
  "Física Geral III",
  "Mecânica",
  "Física Geral",
  "Álgebra Linear e Geometria Analítica (ALGA)",
  "Cálculo e Análise Matemática",
  "Matemática (Preparação e 51 Days Marathon)",
  "Cálculo Numérico",
  "Eletromagnetismo",
  "Circuitos Elétricos e Eletrónica",
  "Química",
  "Computação e Programação",
  "Estatística e Probabilidade",
  "Metodologia de Investigação Científica (MIC)",
  "Português e Comunicação",
  "Filosofia e Sociedade",
  "Exames de Admissão",
  "Outras Provas e Exames",
];

export const SUBJECT_BLURBS = {
  "Física Geral I": "Mecânica clássica, leis de Newton, energia e rotações.",
  "Física Geral II": "Oscilações, ondas, electricidade e magnetismo.",
  "Física Geral III": "Óptica, física moderna e exames de fecho de ciclo.",
  Mecânica: "Estática, treliças, centroides e equilíbrio de estruturas.",
  "Física Geral": "Material de preparação e exercícios transversais.",
  "Álgebra Linear e Geometria Analítica (ALGA)": "Matrizes, sistemas lineares, espaços vectoriais e geometria.",
  "Cálculo e Análise Matemática": "Limites, derivadas, integrais e séries.",
  "Matemática (Preparação e 51 Days Marathon)": "Preparação intensiva e maratona de exercícios.",
  "Cálculo Numérico": "Métodos numéricos, interpolação e aproximação.",
  Eletromagnetismo: "Campos, circuitos magnéticos e ondas electromagnéticas.",
  "Circuitos Elétricos e Eletrónica": "Análise de circuitos, electrónica e aulas práticas.",
  Química: "Estrutura da matéria, reacções e laboratório.",
  "Computação e Programação": "Algoritmos, programação e sistemas computacionais.",
  "Estatística e Probabilidade": "Probabilidade, variáveis aleatórias e inferência.",
  "Metodologia de Investigação Científica (MIC)": "Método científico, relatórios e provas parcelares.",
  "Português e Comunicação": "Expressão escrita, leitura e comunicação académica.",
  "Filosofia e Sociedade": "Pensamento crítico, ética e sociedade.",
  "Exames de Admissão": "Provas de ingresso e preparação para o ISPTEC.",
  "Outras Provas e Exames": "Provas transversais e exames sem disciplina única.",
};

const SUBJECT_SHORT = {
  Mecânica: "Mecânica",
  "Física Geral": "Prep.",
  "Física Geral I": "Física I",
  "Física Geral II": "Física II",
  "Física Geral III": "Física III",
  "Álgebra Linear e Geometria Analítica (ALGA)": "ALGA",
  "Cálculo e Análise Matemática": "Cálculo",
  "Matemática (Preparação e 51 Days Marathon)": "Matemática",
  "Cálculo Numérico": "C. Numérico",
  Eletromagnetismo: "Electromag.",
  "Circuitos Elétricos e Eletrónica": "Circuitos",
  Química: "Química",
  "Computação e Programação": "Computação",
  "Estatística e Probabilidade": "Estatística",
  "Metodologia de Investigação Científica (MIC)": "MIC",
  "Português e Comunicação": "Português",
  "Filosofia e Sociedade": "Filosofia",
  "Exames de Admissão": "Admissão",
  "Outras Provas e Exames": "Outras",
};

export function fileExtension(item) {
  const fromPath = String(item?.web_file ?? "")
    .split("?")[0]
    .split(".")
    .pop();
  if (fromPath && fromPath !== item?.web_file) return fromPath.toLowerCase();
  return String(item?.file_format ?? "pdf").toLowerCase();
}

export function previewMode(item) {
  const format = String(item?.file_format ?? "").toLowerCase();
  const ext = fileExtension(item);
  if (IMAGE_FORMATS.has(format) || IMAGE_FORMATS.has(ext)) return "image";
  if (ext === "pdf") return "pdf";
  if (ORIGINAL_FORMATS.has(format) || ORIGINAL_FORMATS.has(ext) || item?.preview_ready_pdf === false) {
    return "original";
  }
  return "pdf";
}

export function downloadFilename(item) {
  return `${item.id}.${fileExtension(item)}`;
}

export function formatBadge(item) {
  return fileExtension(item).toUpperCase();
}

export function downloadLabel(item) {
  return previewMode(item) === "pdf" ? "Descarregar PDF" : "Descarregar ficheiro original";
}

export function orderedSubjects(items) {
  const present = new Set(items.map((item) => item.subject).filter(Boolean));
  const ordered = SUBJECT_ORDER.filter((subject) => present.has(subject));
  for (const subject of present) {
    if (!ordered.includes(subject)) ordered.push(subject);
  }
  return ordered;
}

export function subjectShortName(subject) {
  return SUBJECT_SHORT[subject] ?? subject;
}
