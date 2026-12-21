// Логика кубика 2x2x2. Координаты как в CSS: x вправо, y вниз, z к зрителю.
// Каждый кубик хранит позицию p (компоненты ±1) и матрицу поворота m.

export const FACES = {
  R: [1, 0, 0], L: [-1, 0, 0],
  U: [0, -1, 0], D: [0, 1, 0],
  F: [0, 0, 1], B: [0, 0, -1],
};

// Поворот грани по часовой стрелке (если смотреть на грань) = rotate3d(нормаль, +90°) в CSS.
export function rotationMatrix(axis, quarterTurns) {
  const a = ((quarterTurns % 4) + 4) % 4;
  const c = [1, 0, -1, 0][a];
  const s = [0, 1, 0, -1][a];
  const [x, y, z] = axis;
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}

export function mul(a, b) {
  return a.map((row) => b[0].map((_, j) => row.reduce((sum, v, k) => sum + v * b[k][j], 0)));
}

export function apply(m, v) {
  return m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
}

const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// Разбор формулы: "R U R' U'", "R2", "(R U R' U')×3", "(R U R' U')x3".
export function parse(text, repeat = 1) {
  let s = text.replace(/\(([^()]*)\)\s*[×xх*]\s*(\d+)/g, (_, body, n) => Array(Number(n)).fill(body).join(' '));
  s = s.replace(/[()]/g, ' ');
  const tokens = s.split(/\s+/).filter(Boolean);
  const moves = [];
  for (const tok of tokens) {
    const m = tok.match(/^([RLUDFB])(2|'|’|2')?$/);
    if (!m) throw new Error('Неизвестный ход: ' + tok);
    const suffix = m[2] || '';
    const turns = suffix.startsWith('2') ? 2 : suffix ? -1 : 1;
    moves.push({ face: m[1], turns, label: m[1] + (turns === 2 ? '2' : turns === -1 ? "'" : '') });
  }
  const out = [];
  for (let i = 0; i < Math.max(1, repeat); i++) out.push(...moves.map((mv) => ({ ...mv })));
  return out;
}

export function invert(moves) {
  return moves.slice().reverse().map((mv) => {
    const turns = mv.turns === 2 ? 2 : -mv.turns;
    return { face: mv.face, turns, label: mv.face + (turns === 2 ? '2' : turns === -1 ? "'" : '') };
  });
}

export class CubeState {
  constructor() {
    this.reset();
  }

  reset() {
    this.cubies = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      this.cubies.push({ home: [x, y, z], p: [x, y, z], m: I.map((r) => r.slice()) });
    }
  }

  inLayer(cubie, face) {
    const n = FACES[face];
    return cubie.p[0] * n[0] + cubie.p[1] * n[1] + cubie.p[2] * n[2] > 0;
  }

  move(mv) {
    const r = rotationMatrix(FACES[mv.face], mv.turns);
    for (const c of this.cubies) {
      if (!this.inLayer(c, mv.face)) continue;
      c.p = apply(r, c.p);
      c.m = mul(r, c.m);
    }
  }

  run(moves) {
    for (const mv of moves) this.move(mv);
  }

  // Цвет наклейки, которая смотрит наружу в направлении dir, по цветам "домашних" граней.
  stickerAt(pos, dir) {
    const c = this.cubies.find((q) => q.p.every((v, i) => v === pos[i]));
    // направление в локальных координатах кубика: m^T * dir
    const local = [0, 1, 2].map((j) => c.m[0][j] * dir[0] + c.m[1][j] * dir[1] + c.m[2][j] * dir[2]);
    return Object.keys(FACES).find((f) => FACES[f].every((v, i) => v === local[i]));
  }

  // Собран ли кубик с точностью до поворота всего кубика: каждая грань одного цвета.
  isSolved() {
    return Object.values(FACES).every((n) => {
      const colors = new Set(this.cubies.filter((c) => c.p.some((v, i) => n[i] !== 0 && v === n[i]))
        .map((c) => this.stickerAt(c.p, n)));
      return colors.size === 1;
    });
  }
}
