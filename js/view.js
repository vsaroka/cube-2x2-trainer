// 3D-отображение кубика на CSS-трансформациях и проигрывание формул.
import { CubeState, FACES, invert } from './cube.js';

const SIZE = 60; // размер одного кубика в px (масштабируется контейнером)

// Цвета домашних граней. Обычно жёлтый сверху, белый снизу; на этапе 2 кубик перевёрнут.
const SCHEMES = {
  yellowUp: { U: '#ffd500', D: '#ffffff', F: '#009b48', B: '#0046ad', R: '#ff5800', L: '#b71234' },
  whiteUp: { U: '#ffffff', D: '#ffd500', F: '#009b48', B: '#0046ad', R: '#b71234', L: '#ff5800' },
};

const FACE_TRANSFORM = {
  F: 'translateZ(30px)',
  B: 'rotateY(180deg) translateZ(30px)',
  R: 'rotateY(90deg) translateZ(30px)',
  L: 'rotateY(-90deg) translateZ(30px)',
  U: 'rotateX(90deg) translateZ(30px)',
  D: 'rotateX(-90deg) translateZ(30px)',
};

export class CubeView {
  constructor(root) {
    this.root = root;
    this.state = new CubeState();
    this.scheme = SCHEMES.yellowUp;
    this.view = { x: -28, y: -35 };
    this.speed = 1;
    this.queue = [];
    this.pos = 0;
    this.playing = false;
    this.onStep = () => {};
    this.build();
    this.enableDrag();
  }

  build() {
    this.root.innerHTML = '';
    this.scene = document.createElement('div');
    this.scene.className = 'scene';
    this.root.appendChild(this.scene);
    this.els = this.state.cubies.map((c) => {
      const el = document.createElement('div');
      el.className = 'cubie';
      for (const f of Object.keys(FACES)) {
        const face = document.createElement('div');
        face.className = 'sticker';
        face.dataset.face = f;
        face.style.transform = FACE_TRANSFORM[f];
        el.appendChild(face);
      }
      this.scene.appendChild(el);
      return el;
    });
    this.paintColors();
    this.render();
  }

  setScheme(name) {
    this.scheme = SCHEMES[name];
    this.paintColors();
  }

  paintColors() {
    this.state.cubies.forEach((c, i) => {
      for (const face of this.els[i].children) {
        const n = FACES[face.dataset.face];
        const outward = n.some((v, k) => v !== 0 && v === c.home[k]);
        face.style.background = outward ? this.scheme[face.dataset.face] : '#111';
      }
    });
  }

  cubieTransform(c, anim) {
    const m = c.m;
    const h = SIZE / 2;
    // matrix3d задаётся по столбцам
    const mat = `matrix3d(${m[0][0]},${m[1][0]},${m[2][0]},0,${m[0][1]},${m[1][1]},${m[2][1]},0,${m[0][2]},${m[1][2]},${m[2][2]},0,${c.p[0] * h},${c.p[1] * h},${c.p[2] * h},1)`;
    return (anim || '') + ' ' + mat;
  }

  render(animFace, angle) {
    this.scene.style.transform = `rotateX(${this.view.x}deg) rotateY(${this.view.y}deg)`;
    this.state.cubies.forEach((c, i) => {
      let anim = '';
      if (animFace && this.state.inLayer(c, animFace)) {
        const n = FACES[animFace];
        anim = `rotate3d(${n[0]},${n[1]},${n[2]},${angle}deg)`;
      }
      this.els[i].style.transform = this.cubieTransform(c, anim);
    });
  }

  enableDrag() {
    let start = null;
    this.root.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, v: { ...this.view } };
      this.root.setPointerCapture(e.pointerId);
    });
    this.root.addEventListener('pointermove', (e) => {
      if (!start) return;
      this.view.y = start.v.y + (e.clientX - start.x) * 0.5;
      this.view.x = Math.max(-90, Math.min(90, start.v.x - (e.clientY - start.y) * 0.5));
      if (!this.animating) this.render();
    });
    const end = () => { start = null; };
    this.root.addEventListener('pointerup', end);
    this.root.addEventListener('pointercancel', end);
  }

  // Загрузить формулу: кубик ставится в положение, из которого формула его собирает.
  load(moves, schemeName = 'yellowUp') {
    this.stop();
    this.gen = (this.gen || 0) + 1;
    this.animating = false;
    this.setScheme(schemeName);
    this.state.reset();
    this.state.run(invert(moves));
    this.queue = moves;
    this.pos = 0;
    this.render();
    this.onStep(this.pos);
  }

  // Применить отдельные ходы без сброса (для тренировки обозначений).
  async playExtra(moves) {
    if (this.animating) return;
    for (const mv of moves) if (!(await this.animateMove(mv))) return;
  }

  resetSolved(schemeName) {
    this.stop();
    this.gen = (this.gen || 0) + 1;
    this.animating = false;
    if (schemeName) this.setScheme(schemeName);
    this.state.reset();
    this.queue = [];
    this.pos = 0;
    this.render();
    this.onStep(0);
  }

  animateMove(mv) {
    this.animating = true;
    const target = mv.turns * 90;
    const duration = (Math.abs(mv.turns) === 2 ? 600 : 400) / this.speed;
    const gen = this.gen;
    return new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (t) => {
        if (gen !== this.gen) { resolve(false); return; } // формулу сменили посреди хода
        const k = Math.min(1, (t - t0) / duration);
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        if (k < 1) {
          this.render(mv.face, target * ease);
          requestAnimationFrame(frame);
        } else {
          this.state.move(mv);
          this.render();
          this.animating = false;
          resolve(true);
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async stepForward() {
    if (this.animating || this.pos >= this.queue.length) return false;
    if (!(await this.animateMove(this.queue[this.pos]))) return false;
    this.pos++;
    this.onStep(this.pos);
    return true;
  }

  async stepBack() {
    if (this.animating || this.pos <= 0) return;
    if (!(await this.animateMove(invert([this.queue[this.pos - 1]])[0]))) return;
    this.pos--;
    this.onStep(this.pos);
  }

  async play() {
    if (this.playing) return;
    if (this.pos >= this.queue.length) this.load(this.queue, this.schemeName());
    const gen = this.gen;
    this.playing = true;
    this.onStep(this.pos);
    while (this.playing && gen === this.gen && (await this.stepForward())) { /* следующий ход */ }
    if (gen !== this.gen) return; // запущена другая формула
    this.playing = false;
    this.onStep(this.pos);
  }

  stop() {
    this.playing = false;
  }

  schemeName() {
    return this.scheme === SCHEMES.whiteUp ? 'whiteUp' : 'yellowUp';
  }
}
