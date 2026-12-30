// Desenhos das disciplinas, calculados a partir da física de cada uma.

const line = (points) => `<path pathLength="1" d="M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}"/>`;
const circle = (x, y, r, extra = "") => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" ${extra}/>`;
const dot = (x, y, r = 4) => circle(x, y, r, 'class="dot"');

// Lançamentos com a mesma velocidade inicial e ângulos de 15° a 75°.
function projectiles() {
  const range = 440;
  const height = (x, angle) => x * Math.tan(angle) - (x * x) / (2 * range * Math.cos(angle) ** 2);
  let out = "";
  for (let degrees = 15; degrees <= 75; degrees += 7.5) {
    const angle = (degrees * Math.PI) / 180;
    const reach = range * Math.sin(2 * angle);
    out += line(Array.from({ length: 49 }, (_, i) => [20 + (reach * i) / 48, 290 - height((reach * i) / 48, angle)]));
  }
  // Posições a intervalos de tempo iguais no lançamento a 60°.
  const angle = Math.PI / 3;
  const reach = range * Math.sin(2 * angle);
  for (let i = 0; i <= 10; i += 1) out += dot(20 + (reach * i) / 10, 290 - height((reach * i) / 10, angle), 5);
  return out;
}

// Linhas de campo de duas cargas lineares opostas: circunferências pelas duas cargas.
function fieldLines() {
  const a = 80;
  let out = line([[0, 150], [480, 150]]);
  for (const c of [20, 55, 100, 165, 280]) {
    for (const sign of [1, -1]) out += circle(240, 150 + sign * c, Math.hypot(a, c), 'pathLength="1"');
  }
  return out + dot(240 - a, 150, 9) + dot(240 + a, 150, 9);
}

// Frentes de onda de duas fontes coerentes.
function interference() {
  let out = "";
  for (let r = 22; r <= 420; r += 22) {
    out += circle(190, 290, r, 'pathLength="1"') + circle(290, 290, r, 'pathLength="1"');
  }
  return out + dot(190, 290, 6) + dot(290, 290, 6);
}

// Treliça Warren com apoios nas extremidades.
function truss() {
  const bottom = Array.from({ length: 5 }, (_, i) => [40 + i * 100, 220]);
  const top = Array.from({ length: 4 }, (_, i) => [90 + i * 100, 133]);
  const web = bottom.flatMap((node, i) => (top[i] ? [node, top[i]] : [node]));
  const support = ([x, y]) => line([[x, y], [x - 16, y + 28], [x + 16, y + 28], [x, y]]);
  return (
    line(bottom) + line(top) + line(web) + support(bottom[0]) + support(bottom[4]) +
    [...bottom, ...top].map(([x, y]) => dot(x, y, 7)).join("")
  );
}

// Pêndulo em instantes igualmente espaçados: θ = θ₀·cos(ωt).
function pendulum() {
  let out = "";
  for (let i = 0; i <= 8; i += 1) {
    const angle = 0.75 * Math.cos((Math.PI * i) / 8);
    const [x, y] = [240 + 230 * Math.sin(angle), 20 + 230 * Math.cos(angle)];
    out += line([[240, 20], [x, y]]) + dot(x, y, 9);
  }
  return out;
}

const curve = (f, x0, x1, steps = 80) =>
  line(Array.from({ length: steps + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / steps;
    return [x, f(x)];
  }));

// Harmónicos de uma corda fixa nas duas pontas.
function standingWaves() {
  let out = "";
  for (let n = 1; n <= 4; n += 1) {
    const y = 45 + (n - 1) * 70;
    for (const sign of [1, -1]) out += curve((x) => y + sign * 28 * Math.sin((n * Math.PI * (x - 20)) / 440), 20, 460);
    for (let k = 0; k <= n; k += 1) out += dot(20 + (440 * k) / n, y, 5);
  }
  return out;
}

// Grelha unitária depois da transformação linear (x, y) → (x + 0,5y; y − 0,25x).
function linearMap() {
  const map = (x, y) => [240 + 46 * (x + 0.5 * y), 150 - 46 * (y - 0.25 * x)];
  let out = "";
  for (let k = -5; k <= 5; k += 1) out += line([map(k, -5), map(k, 5)]) + line([map(-5, k), map(5, k)]);
  return out + dot(...map(0, 0), 8) + dot(...map(1, 0), 8) + dot(...map(0, 1), 8);
}

// Soma de Riemann sob uma curva.
function riemann() {
  const f = (x) => 285 - (150 + 80 * Math.sin((x - 20) / 75) + (x - 20) * 0.08);
  let out = curve(f, 20, 460) + line([[20, 285], [460, 285]]);
  for (let x = 20; x < 460; x += 27.5) out += line([[x, 285], [x, f(x + 13.75)], [x + 27.5, f(x + 13.75)], [x + 27.5, 285]]);
  return out;
}

// Teorema de Pitágoras: quadrados sobre os lados do triângulo 3-4-5.
function pythagoras() {
  const u = 27;
  const [a, b, c] = [[190, 190], [190 + 4 * u, 190], [190, 190 - 3 * u]];
  const square = (p, q) => {
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    return line([p, q, [q[0] - dy, q[1] + dx], [p[0] - dy, p[1] + dx], p]);
  };
  return line([a, b, c, a]) + square(b, a) + square(a, c) + square(c, b) + dot(...a, 6) + dot(...b, 6) + dot(...c, 6);
}

// Método de Newton: cada tangente dá a aproximação seguinte da raiz.
function newton() {
  const f = (x) => ((x - 60) / 100) ** 2 * 18 - 22;
  const slope = (x) => (36 * (x - 60)) / 10000;
  let out = curve((x) => 240 - f(x), 60, 455) + line([[20, 240], [460, 240]]);
  let x = 440;
  for (let i = 0; i < 4; i += 1) {
    const next = x - f(x) / slope(x);
    out += line([[x, 240], [x, 240 - f(x)], [next, 240]]) + dot(x, 240 - f(x), 6);
    x = next;
  }
  return out + dot(x, 240, 8);
}

// Oscilação amortecida de um circuito RLC, com a envolvente.
function damped() {
  const envelope = (x) => 125 * Math.exp(-(x - 20) / 170);
  let out = line([[20, 150], [460, 150]]) + curve((x) => 150 - envelope(x) * Math.cos((x - 20) / 13), 20, 460, 220);
  for (const sign of [1, -1]) out += curve((x) => 150 + sign * envelope(x), 20, 460);
  for (let k = 0; k <= 5; k += 1) {
    const x = 20 + 2 * Math.PI * 13 * k;
    out += dot(x, 150 - envelope(x), 6);
  }
  return out;
}

// Rede hexagonal do grafeno.
function hexagons() {
  const r = 46;
  let out = "";
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const cx = 30 + col * r * Math.sqrt(3) + (row % 2 ? (r * Math.sqrt(3)) / 2 : 0);
      const cy = 42 + row * r * 1.5;
      const points = Array.from({ length: 7 }, (_, k) => [cx + r * Math.sin((k * Math.PI) / 3), cy - r * Math.cos((k * Math.PI) / 3)]);
      out += line(points) + points.slice(0, 2).map(([x, y]) => dot(x, y, 5)).join("");
    }
  }
  return out;
}

// Árvore binária completa.
function binaryTree() {
  const node = (level, i) => [(480 * (i + 0.5)) / 2 ** level, 30 + level * 60];
  let out = "";
  for (let level = 0; level < 5; level += 1) {
    for (let i = 0; i < 2 ** level; i += 1) {
      if (level) out += line([node(level - 1, i >> 1), node(level, i)]);
      out += dot(...node(level, i), 8 - level);
    }
  }
  return out;
}

// Distribuição normal sobre o histograma binomial (n = 16, p = 1/2).
function normal() {
  const choose = (n, k) => (k ? (choose(n, k - 1) * (n - k + 1)) / k : 1);
  let out = curve((x) => 280 - 250 * Math.exp(-(((x - 240) / 26 / 2) ** 2) / 2), 20, 460) + line([[20, 280], [460, 280]]);
  for (let k = 0; k <= 16; k += 1) {
    const x = 240 + (k - 8) * 26;
    const top = 280 - (250 * choose(16, k)) / choose(16, 8);
    out += line([[x - 13, 280], [x - 13, top], [x + 13, top], [x + 13, 280]]);
  }
  return out;
}

// Observações e recta de regressão, com os resíduos.
function regression() {
  const noise = [18, -26, 9, 31, -14, -34, 22, 6, -19, 27, -8, -29, 15];
  const fit = (x) => 262 - 0.5 * (x - 20);
  let out = line([[20, fit(20)], [460, fit(460)]]) + line([[20, 20], [20, 285], [460, 285]]);
  noise.forEach((delta, i) => {
    const x = 50 + i * 32;
    out += line([[x, fit(x)], [x, fit(x) - delta]]) + dot(x, fit(x) - delta, 6);
  });
  return out;
}

// Árvore sintáctica: frase, sintagmas e palavras.
function syntaxTree() {
  const edges = [
    [[240, 30], [130, 105]], [[240, 30], [330, 105]], [[130, 105], [70, 180]], [[130, 105], [180, 180]],
    [[330, 105], [280, 180]], [[330, 105], [395, 180]], [[395, 180], [345, 255]], [[395, 180], [445, 255]],
    [[70, 180], [70, 255]], [[180, 180], [180, 255]], [[280, 180], [280, 255]],
  ];
  const nodes = new Map(edges.flat().map((point) => [point.join(), point]));
  const words = [70, 180, 280, 345, 445].map((x) => line([[x - 26, 280], [x + 26, 280]])).join("");
  return edges.map(line).join("") + words + [...nodes.values()].map(([x, y]) => dot(x, y, 7)).join("");
}

// Quadrado lógico das oposições (A, E, I, O).
function squareOfOpposition() {
  const corners = [[120, 40], [360, 40], [360, 260], [120, 260]];
  return line([...corners, corners[0]]) + line([corners[0], corners[2]]) + line([corners[1], corners[3]]) +
    corners.map(([x, y]) => circle(x, y, 24, 'pathLength="1"') + dot(x, y, 9)).join("");
}

// Degraus de ingresso.
function steps() {
  const points = [[20, 280]];
  for (let i = 0; i < 8; i += 1) points.push([20 + i * 55, 250 - i * 31], [75 + i * 55, 250 - i * 31]);
  return line(points) + points.filter((_, i) => i && i % 2 === 0).map(([x, y]) => dot(x, y, 6)).join("");
}

const DRAWINGS = {
  "Física Geral I": projectiles,
  "Física Geral II": standingWaves,
  "Física Geral III": interference,
  "Física Geral": pendulum,
  Mecânica: truss,
  Eletromagnetismo: fieldLines,
  "Circuitos Elétricos e Eletrónica": damped,
  "Computação e Programação": binaryTree,
  "Álgebra Linear e Geometria Analítica (ALGA)": linearMap,
  "Cálculo e Análise Matemática": riemann,
  "Matemática (Preparação e 51 Days Marathon)": pythagoras,
  "Cálculo Numérico": newton,
  "Estatística e Probabilidade": normal,
  Química: hexagons,
  "Português e Comunicação": syntaxTree,
  "Filosofia e Sociedade": squareOfOpposition,
  "Metodologia de Investigação Científica (MIC)": regression,
  "Exames de Admissão": steps,
};

export function diagram(subject) {
  const draw = DRAWINGS[subject] ?? projectiles;
  return `<svg class="diagram" viewBox="0 0 480 300" aria-hidden="true">${draw()}</svg>`;
}
