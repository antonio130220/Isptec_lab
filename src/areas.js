// As 18 disciplinas agrupadas por área. A cor identifica a área (.a-* em
// styles.css) e o desenho identifica a disciplina (diagrams.js).
export const AREAS = [
  {
    key: "fis",
    name: "Física",
    subjects: ["Física Geral I", "Física Geral II", "Física Geral III", "Física Geral"],
  },
  {
    key: "mat",
    name: "Matemática",
    subjects: [
      "Cálculo e Análise Matemática",
      "Álgebra Linear e Geometria Analítica (ALGA)",
      "Matemática (Preparação e 51 Days Marathon)",
      "Estatística e Probabilidade",
      "Cálculo Numérico",
    ],
  },
  {
    key: "eng",
    name: "Engenharia",
    subjects: ["Eletromagnetismo", "Circuitos Elétricos e Eletrónica", "Computação e Programação", "Mecânica"],
  },
  { key: "qui", name: "Química", subjects: ["Química"] },
  {
    key: "ger",
    name: "Formação geral",
    subjects: [
      "Português e Comunicação",
      "Filosofia e Sociedade",
      "Metodologia de Investigação Científica (MIC)",
      "Exames de Admissão",
    ],
  },
];

export function areaKey(subject) {
  return AREAS.find((area) => area.subjects.includes(subject))?.key ?? "ger";
}
