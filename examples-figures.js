/**
 * Examples page: the figure player. Each figure's scene lives in figures/<name>.js
 * (contract in figures/kit.js). The player runs a scene's timeline once when the
 * figure scrolls into view, pauses off screen, lets the reader step through it
 * (buttons, arrow keys, swipe, #slug-3 links), shows the headline result and one
 * sentence per step, draws numbered notes that open the rule behind a finding,
 * and gives the reader the one variable the case turns on. Reduced motion shows
 * each step's settled frame.
 */
import { initNav } from './examples-nav.js?v=2026-uc6';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const span = (t, a, b) => clamp((t - a) / (b - a));
const out = x => 1 - Math.pow(1 - x, 3);
const NS = 'http://www.w3.org/2000/svg';
const VERSION = new URL(import.meta.url).search;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const players = new Map();

export const loadScene = name => import(new URL(`./figures/${name}.js${VERSION}`, import.meta.url));

function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function fmtResult(r, v) {
  const d = r.decimals ?? 1;
  return `${r.before ?? ''}${v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}${r.after ?? ''}`;
}

async function mount(fig) {
  const name = fig.dataset.figure;
  if (!/^[a-z-]+$/.test(name)) return;
  let mod;
  try { mod = await loadScene(name); }
  catch (e) { console.warn(`figure ${name}:`, e); return; }
  const scene = mod.default;
  const svg = fig.querySelector('.fig-art');
  const plate = fig.querySelector('.fig-plate');
  if (!scene || !svg || !plate) return;
  const caption = fig.querySelector('figcaption');
  const steps = fig.querySelector('.fig-steps');

  // Chrome around the plate, built once.
  const resultEl = h('p', 'fig-result');
  resultEl.setAttribute('aria-hidden', 'true');
  const resultNum = h('span', 'fig-result-num');
  const resultLabel = h('span', 'fig-result-label');
  resultEl.append(resultNum, ' ', resultLabel);
  plate.before(resultEl);
  const note = h('div', 'fig-note');
  note.hidden = true;
  note.setAttribute('role', 'region');
  note.setAttribute('aria-live', 'polite');
  plate.after(note);
  note.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || openNote < 0) return;
    const m = markers?.children[openNote];
    closeNote();
    m?.focus();
  });
  const say = h('p', 'fig-say');
  say.setAttribute('aria-live', 'polite');
  steps.after(say);
  const ctrl = h('div', 'fig-control');
  ctrl.hidden = true;
  say.after(ctrl);

  let built = null, width = 0, t = 0, playing = false, resume = false, seen = false, raf = 0, last = 0;
  let v = 0, vTarget = 0, vFrom = 0, vStart = 0, vRaf = 0, what = false, sayKey = '', openNote = -1;
  let markers = null;
  let pendingStep = null;

  function maxH() {
    return Math.round(Math.max(320, innerHeight * .8 - 40));
  }

  function build() {
    const w = Math.round(svg.getBoundingClientRect().width);
    if (!w || w === width) return;
    width = w;
    svg.replaceChildren();
    built = scene(svg, w, { maxH: maxH() });
    svg.setAttribute('viewBox', `0 0 ${w} ${built.H}`);
    svg.style.aspectRatio = `${w} / ${built.H}`;
    if (built.control && !ctrl.childElementCount) buildControl();
    if (!steps.children.length) buildSteps();
    if (built.control && !what) v = vTarget = built.control.value;
    drawMarkers();
    if (!seen && !reduce.matches) t = 0;
    else if (!seen) t = built.duration;
    render();
    // A step asked for while the case was hidden plays once it is drawn.
    if (pendingStep !== null) { const i = pendingStep; pendingStep = null; go(i, false); }
  }

  /* Steps: one row of five; arrow keys move between them. */
  function buildSteps() {
    built.steps.forEach((s, i) => {
      const li = document.createElement('li');
      const button = h('button', 'fig-step');
      button.type = 'button';
      button.innerHTML = '<span class="step-bar" aria-hidden="true"><span class="step-fill"></span></span>'
        + `<span class="step-num">${String(i + 1).padStart(2, '0')}</span><span class="step-label"></span>`;
      button.querySelector('.step-label').textContent = s.label;
      button.setAttribute('aria-label', `Step ${i + 1}: ${s.label}`);
      button.addEventListener('click', () => go(i, true));
      button.addEventListener('keydown', e => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!k) return;
        e.preventDefault();
        const j = clamp(i + k, 0, built.steps.length - 1);
        steps.querySelectorAll('.fig-step')[j].focus();
        go(j, true);
      });
      li.append(button);
      steps.append(li);
    });
  }

  function current() {
    const n = built.steps.length;
    for (let i = n - 1; i >= 0; i--) if (t >= built.steps[i].a) return i;
    return 0;
  }

  function go(i, link) {
    if (!built) { pendingStep = i; return; }
    seen = true;
    resetWhat();
    const s = built.steps[i];
    if (reduce.matches) { pause(); t = i === built.steps.length - 1 ? built.duration : s.b - .001; render(); }
    else play(s.a);
    if (link) history.replaceState(null, '', `#${name}-${i + 1}`);
  }

  /* The one variable the case turns on. */
  function buildControl() {
    const c = built.control;
    ctrl.hidden = false;
    const id = `fig-${name}-ctl`;
    const label = h('label', 'fig-control-label', c.label);
    label.htmlFor = id;
    const row = h('div', 'fig-control-row');
    const input = h('input', 'fig-range');
    Object.assign(input, { type: 'range', id, min: c.min, max: c.max, step: c.step ?? 1, value: c.value });
    const valueEl = h('output', 'fig-control-value');
    valueEl.htmlFor = id;
    const track = h('div', 'fig-control-track');
    const marks = h('div', 'fig-control-marks');
    marks.setAttribute('aria-hidden', 'true');
    for (const m of c.marks ?? []) {
      const b = h('button', 'fig-mark-btn', m.label);
      b.type = 'button';
      b.tabIndex = -1;
      const at = (m.v - c.min) / (c.max - c.min);
      b.style.setProperty('--at', at.toFixed(4));
      b.style.setProperty('--shift', at <= .02 ? '0%' : at >= .98 ? '-100%' : '-50%');
      b.addEventListener('click', () => { input.value = m.v; onInput(); });
      marks.append(b);
    }
    track.append(input, marks);
    row.append(track, valueEl);
    // Hide mark labels that would collide at this width.
    new ResizeObserver(() => {
      let right = -Infinity;
      for (const b of marks.children) {
        b.style.visibility = '';
        const r = b.getBoundingClientRect();
        if (r.left < right + 8) b.style.visibility = 'hidden';
        else right = r.right;
      }
    }).observe(marks);
    const reset = h('button', 'fig-control-reset', 'Reset');
    reset.type = 'button';
    reset.addEventListener('click', () => { input.value = c.value; onInput(); resetWhat(); render(); });
    ctrl.append(label, row, reset);
    const onInput = () => {
      what = +input.value !== c.value;
      seen = true;
      if (playing) pause();
      t = built.duration;
      tweenTo(+input.value);
    };
    input.addEventListener('input', onInput);
    ctrl._input = input;
    ctrl._value = valueEl;
    ctrl._reset = reset;
  }

  function resetWhat() {
    if (!built.control) return;
    what = false;
    cancelAnimationFrame(vRaf);
    v = vTarget = built.control.value;
    ctrl._input.value = v;
  }

  function tweenTo(target) {
    vFrom = v; vTarget = target; vStart = performance.now();
    cancelAnimationFrame(vRaf);
    const tick = now => {
      const k = reduce.matches ? 1 : out(clamp((now - vStart) / 420));
      v = vFrom + (vTarget - vFrom) * k;
      render();
      if (k < 1) vRaf = requestAnimationFrame(tick);
    };
    vRaf = requestAnimationFrame(tick);
  }

  /* Numbered notes: tap a marker to read the rule behind a finding. */
  function drawMarkers() {
    markers = null;
    if (!built.notes?.length) return;
    markers = document.createElementNS(NS, 'g');
    markers.setAttribute('class', 'fig-markers');
    built.notes.forEach((n, i) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'fig-marker');
      g.setAttribute('transform', `translate(${n.x} ${n.y})`);
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `Note ${i + 1}: ${n.title}`);
      g.innerHTML = '<circle class="fig-marker-hit" r="14"/><circle class="fig-marker-ring" r="9"/>'
        + `<text class="fig-marker-num" text-anchor="middle" dy="3.6">${i + 1}</text>`;
      g.addEventListener('click', e => { e.stopPropagation(); toggleNote(i); });
      g.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleNote(i); }
        else if (e.key === 'Escape' && openNote >= 0) closeNote();
      });
      markers.append(g);
    });
    svg.append(markers);
    if (openNote >= 0) showNote(openNote, false);
  }

  function toggleNote(i) {
    if (openNote === i) closeNote();
    else showNote(i, true);
  }

  function showNote(i, focus) {
    const n = built.notes[i];
    if (!n) return closeNote();
    openNote = i;
    note.replaceChildren();
    const head = h('div', 'fig-note-head');
    head.append(h('span', 'fig-note-num', String(i + 1)), h('span', 'fig-note-title', n.title));
    const close = h('button', 'fig-note-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close note');
    close.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
    close.addEventListener('click', () => { const m = markers?.children[i]; closeNote(); m?.focus(); });
    head.append(close);
    note.append(head, h('p', 'fig-note-text', n.text));
    if (n.cite) note.append(h('p', 'fig-note-cite', n.cite));
    note.hidden = false;
    markers?.querySelectorAll('.fig-marker').forEach((m, j) => m.classList.toggle('is-open', j === i));
    if (focus && note.getBoundingClientRect().bottom > innerHeight) note.scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' });
  }

  function closeNote() {
    openNote = -1;
    note.hidden = true;
    markers?.querySelectorAll('.fig-marker').forEach(m => m.classList.remove('is-open'));
  }

  function render() {
    built.render(t, v);
    const n = built.steps.length;
    const cur = current();
    [...steps.querySelectorAll('.fig-step')].forEach((b, i) => {
      const s = built.steps[i];
      b.style.setProperty('--p', span(t, s.a, s.b).toFixed(3));
      if (i === cur && !what) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    const done = t >= built.duration;
    // One sentence: the current step, or the what-if outcome.
    const c = built.control;
    const key = what && c?.say ? `w${Math.round(vTarget * 1000)}` : `s${cur}`;
    if (key !== sayKey) {
      sayKey = key;
      say.textContent = what && c?.say ? c.say(vTarget) : (built.steps[cur].say ?? '');
      say.classList.toggle('is-what', what);
    }
    if (c) {
      ctrl._value.textContent = c.format ? c.format(vTarget) : String(vTarget);
      ctrl._reset.hidden = !what;
      ctrl.classList.toggle('is-ready', done);
    }
    // Headline result, counted up as the scene arrives at it.
    const r = built.result;
    if (r) {
      const at = r.at ?? built.steps[n - 1].a;
      const k = reduce.matches ? (t >= at ? 1 : 0) : out(span(t, at, at + 1.4));
      const target = typeof r.value === 'function' ? r.value(v) : r.value;
      resultNum.textContent = fmtResult(r, target * k);
      const label = typeof r.label === 'function' ? r.label(v) : r.label;
      if (resultLabel.textContent !== label) resultLabel.textContent = label;
      resultEl.classList.toggle('is-on', t >= at);
    }
    if (markers) {
      const show = done || (built.notesAt !== undefined && t >= built.notesAt);
      markers.classList.toggle('is-on', show);
      markers.querySelectorAll('.fig-marker').forEach(m => m.setAttribute('tabindex', show ? '0' : '-1'));
      if (!show && openNote >= 0) closeNote();
    }
    fig.dataset.state = playing ? 'playing' : done ? 'done' : 'paused';
  }

  function frame(now) {
    // A frame's timestamp can precede the moment play() started; never run time backwards.
    t = Math.min(built.duration, t + clamp((now - last) / 1000, 0, .05));
    last = now;
    if (t >= built.duration) playing = false;
    render();
    if (playing) raf = requestAnimationFrame(frame);
  }

  function play(from) {
    if (from !== undefined) t = from;
    if (t >= built.duration) t = 0;
    playing = true;
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    render();
  }

  /* Swipe the plate sideways to step; vertical scrolling stays with the page. */
  let sx = 0, sy = 0, sid = null;
  plate.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { sid = e.pointerId; sx = e.clientX; sy = e.clientY; } });
  plate.addEventListener('pointerup', e => {
    if (e.pointerId !== sid) return;
    sid = null;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    go(clamp(current() + (dx < 0 ? 1 : -1), 0, built.steps.length - 1), true);
  });
  plate.addEventListener('pointercancel', () => { sid = null; });

  new ResizeObserver(() => build()).observe(svg);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      if (!seen && !reduce.matches) { seen = true; play(0); }
      else if (resume) { resume = false; play(); }
    } else if (playing) {
      resume = true;
      pause();
    }
  }, { threshold: .45 }).observe(svg);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) { resume = true; pause(); }
    else if (!document.hidden && resume) { resume = false; play(); }
  });
  reduce.addEventListener('change', () => { if (reduce.matches) { pause(); t = built.duration; render(); } });

  fig.classList.add('is-live');
  build();
  players.set(name, { go: i => go(i, false), fig });
  return players.get(name);
}

/* #slug-3 opens a figure at its third step. */
function followHash() {
  const m = /^#([a-z-]+)-(\d)$/.exec(location.hash);
  if (!m) return;
  const p = players.get(m[1]);
  if (!p) return;
  p.fig.closest('.case')?.scrollIntoView({ block: 'start' });
  p.go(+m[2] - 1);
}

/* The index shows each figure's final frame as a small plate, marks only. */
// Union of the visible, non-text shapes, in the SVG's own user units.
function visibleBox(svg) {
  const inv = svg.getScreenCTM()?.inverse();
  if (!inv) return null;
  const shown = el => {
    for (let n = el; n && n !== svg; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < .05) return false;
    }
    return true;
  };
  const pt = svg.createSVGPoint();
  const map = (x, y) => { pt.x = x; pt.y = y; return pt.matrixTransform(inv); };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const el of svg.querySelectorAll('rect, line, path, circle, ellipse, polygon, polyline, use')) {
    if (el.closest('defs, pattern, clipPath, mask, text') || el.matches('.fig-rule, .fig-tick, .fig-track, .fig-cursor') || !shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    const a = map(r.left, r.top), b = map(r.right, r.bottom);
    x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y); x1 = Math.max(x1, b.x); y1 = Math.max(y1, b.y);
  }
  return x1 > x0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
}

// Crop each thumbnail to the marks actually visible in its final frame (text is
// hidden in thumbnails; faded or unused marks do not count). A thumbnail can only
// be measured while the index is on screen, so this runs again when it returns.
const uncropped = new Set();
function cropThumbs() {
  for (const svg of uncropped) {
    if (!svg.getBoundingClientRect().width) continue;
    try {
      const b = visibleBox(svg) || svg.getBBox();
      if (b.width > 40 && b.height > 20) {
        const pad = Math.max(b.width, b.height) * .04;
        svg.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}`);
      }
    } catch {}
    uncropped.delete(svg);
  }
}

async function thumbs() {
  const links = document.querySelectorAll('.case-index a[href^="#"]');
  await Promise.all([...links].map(async a => {
    const name = a.getAttribute('href').slice(1);
    if (!/^[a-z-]+$/.test(name)) return;
    try {
      const scene = (await loadScene(name)).default;
      const box = h('span', 'case-thumb');
      box.setAttribute('aria-hidden', 'true');
      const svg = document.createElementNS(NS, 'svg');
      box.append(svg);
      a.prepend(box);
      const W = 880;
      const s = scene(svg, W, { thumb: true });
      s.render(s.duration, s.control ? s.control.value : 0);
      svg.setAttribute('viewBox', `0 0 ${W} ${s.H}`);
      uncropped.add(svg);
      requestAnimationFrame(cropThumbs);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      a.closest('.case-index')?.classList.add('has-thumbs');
    } catch (e) { console.warn(`thumb ${name}:`, e); }
  }));
}

// One case at a time: the navigation shows a case, the player opens it at a step.
let pending = null;
const nav = initNav({
  onCase: (slug, step) => {
    if (step === undefined) return;
    const p = players.get(slug);
    if (p) p.go(step); else pending = [slug, step];
  },
  onIndex: () => cropThumbs(),
});
Promise.all([...document.querySelectorAll('[data-figure]')].map(mount)).then(() => {
  if (!nav) followHash();
  else if (pending) players.get(pending[0])?.go(pending[1]);
});
thumbs();
if (!nav) addEventListener('hashchange', followHash);
