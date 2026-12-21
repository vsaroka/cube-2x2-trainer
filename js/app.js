import { parse } from './cube.js';
import { CubeView } from './view.js';

const STORAGE_KEY = 'cube2x2.progress.v1';
const $ = (sel, el = document) => el.querySelector(sel);
const h = (tag, attrs = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) el.append(c);
  return el;
};

const progress = loadProgress();
let data;
let current = 0;
let cube;

function loadProgress() {
  try {
    return { done: {}, current: 0, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return { done: {}, current: 0 };
  }
}
function saveProgress() {
  progress.current = current;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

async function init() {
  data = await (await fetch('data/stages.json')).json();
  cube = new CubeView($('#cube'));
  cube.onStep = renderFormula;
  const fromUrl = Number(new URLSearchParams(location.search).get('stage'));
  current = Math.min(fromUrl ? fromUrl - 1 : progress.current || 0, data.stages.length - 1);
  bindPlayer();
  show(current);
}

function renderNav() {
  const nav = $('#steps');
  nav.innerHTML = '';
  data.stages.forEach((s, i) => {
    const cls = ['dot', progress.done[s.id] ? 'done' : '', i === current ? 'active' : ''].join(' ');
    nav.append(h('button', { class: cls, title: s.title, 'aria-label': s.title, onclick: () => show(i) }, String(i + 1)));
  });
  const doneCount = data.stages.filter((s) => progress.done[s.id]).length;
  $('#progress-text').textContent = `Пройдено ${doneCount} из ${data.stages.length}`;
}

// Текущая формула на кубике
let formula = { title: '', moves: [] };

function setFormula(title, moves, scheme) {
  formula = { title, moves };
  $('#player').hidden = moves.length === 0;
  cube.load(moves, scheme);
}

function renderFormula(pos) {
  const box = $('#formula');
  box.innerHTML = '';
  box.append(h('div', { class: 'formula-title' }, formula.title));
  const line = h('div', { class: 'moves' });
  formula.moves.forEach((mv, i) => {
    line.append(h('span', { class: 'move' + (i < pos ? ' past' : '') + (i === pos ? ' next' : '') }, mv.label));
  });
  box.append(line);
  $('#play').textContent = cube.playing ? '⏸' : pos >= formula.moves.length && pos > 0 ? '↺' : '▶';
}

function bindPlayer() {
  $('#play').addEventListener('click', () => (cube.playing ? cube.stop() : cube.play()));
  $('#next').addEventListener('click', () => { cube.stop(); cube.stepForward(); });
  $('#prev').addEventListener('click', () => { cube.stop(); cube.stepBack(); });
  $('#restart').addEventListener('click', () => cube.load(formula.moves, cube.schemeName()));
  $('#speed').addEventListener('input', (e) => { cube.speed = Number(e.target.value); });
}

function algoButton(label, movesText, repeat, scheme, note) {
  const moves = parse(movesText, repeat);
  const shown = repeat > 1 ? `(${movesText}) ×${repeat}` : movesText;
  return h('div', { class: 'case' },
    h('div', { class: 'case-when' }, label),
    movesText ? h('code', {}, shown) : null,
    note ? h('div', { class: 'note' }, note) : null,
    movesText ? h('button', {
      class: 'show',
      onclick: () => { setFormula(label, moves, scheme); window.scrollTo({ top: 0, behavior: 'smooth' }); cube.play(); },
    }, 'Показать на кубике') : null,
  );
}

function show(i) {
  if (cube.animating) cube.stop();
  current = i;
  saveProgress();
  const s = data.stages[i];
  const scheme = s.whiteUp ? 'whiteUp' : 'yellowUp';
  renderNav();
  const body = $('#stage');
  body.innerHTML = '';

  body.append(h('h2', {}, s.title));
  body.append(h('p', { class: 'goal' }, h('b', {}, 'Цель: '), s.goal));
  if (s.whiteUp) body.append(h('p', { class: 'hint' }, 'На этом этапе держите кубик белым цветом вверх.'));
  for (const t of s.text || []) body.append(h('p', {}, t));

  if (s.video) {
    body.append(h('figure', { class: 'video' },
      h('video', { src: s.video.mp4, controls: '', playsinline: '', preload: 'metadata' }),
      h('figcaption', {}, s.video.title, ' · ',
        h('a', { href: 'https://www.youtube.com/watch?v=' + s.video.youtube, target: '_blank', rel: 'noopener' }, 'на YouTube')),
    ));
  }

  const algos = [...(s.algorithms || []).map((a) => [a.name, a.moves, 1, null]),
    ...(s.cases || []).map((c) => [c.when, c.moves, c.repeat ?? 1, c.note])];
  if (algos.length) {
    body.append(h('h3', {}, s.cases ? 'Случаи' : 'Формула'));
    for (const [label, mv, rep, note] of algos) body.append(algoButton(label, mv, rep, scheme, note));
  }

  if (s.id === 'notation') {
    const pad = h('div', { class: 'pad' });
    for (const m of ['R', "R'", 'U', "U'", 'F', "F'", 'D', "D'", 'R2', 'U2']) {
      pad.append(h('button', { onclick: () => cube.playExtra(parse(m)) }, m));
    }
    pad.append(h('button', { class: 'reset', onclick: () => cube.resetSolved(scheme) }, 'Сбросить'));
    body.append(h('h3', {}, 'Попробуйте сами'), pad);
  }

  if (s.diagrams?.length) {
    body.append(h('h3', {}, 'Схемы с сайта'));
    body.append(h('div', { class: 'diagrams' },
      s.diagrams.map((d) => h('img', { src: data.diagramBase + d, alt: 'Схема', loading: 'lazy' }))));
  }

  // Проверка этапа
  const box = h('input', { type: 'checkbox', id: 'check' });
  const doneBtn = h('button', { class: 'done-btn', disabled: '' }, i === data.stages.length - 1 ? 'Готово! Кубик собран' : 'Готово, дальше →');
  if (progress.done[s.id]) { box.checked = true; doneBtn.removeAttribute('disabled'); }
  box.addEventListener('change', () => (box.checked ? doneBtn.removeAttribute('disabled') : doneBtn.setAttribute('disabled', '')));
  doneBtn.addEventListener('click', () => {
    progress.done[s.id] = true;
    saveProgress();
    if (i < data.stages.length - 1) { show(i + 1); window.scrollTo({ top: 0 }); } else { renderNav(); celebrate(); }
  });
  body.append(h('div', { class: 'check' },
    h('h3', {}, 'Проверка'),
    h('label', { for: 'check' }, box, ' ', s.check),
    doneBtn));

  body.append(h('p', { class: 'source' }, 'Источник: ', h('a', { href: s.link || data.source, target: '_blank', rel: 'noopener' }, 'cccstore.ru')));

  // Первая формула этапа сразу на кубике
  if (algos.length && algos[0][1]) {
    setFormula(algos[0][0], parse(algos[0][1], algos[0][2]), scheme);
  } else {
    formula = { title: 'Собранный кубик', moves: [] };
    $('#player').hidden = true;
    cube.resetSolved(scheme);
  }
}

function celebrate() {
  const msg = h('div', { class: 'toast' }, '🎉 Поздравляем, кубик собран!');
  document.body.append(msg);
  setTimeout(() => msg.remove(), 3000);
}

$('#reset-progress').addEventListener('click', () => {
  progress.done = {};
  show(0);
});

init();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
