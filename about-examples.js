/**
 * About page: rotating "For example" ledger.
 * Without JavaScript every example stays visible as a list. With it, the
 * examples rotate one at a time: words settle in on a short stagger, an index
 * of hairline segments fills to show the dwell, and a large numeral rolls to
 * the current entry. On phones the index becomes a labelled rail that scrolls
 * sideways and keeps the current entry in view, and the numeral becomes a small
 * counter beside the heading. Rotation holds while the reader hovers, focuses, scrolls
 * away or leaves the tab, and stops for good on any manual choice (a click,
 * an arrow key or a swipe). Reduced motion never rotates.
 */
const root = document.querySelector('[data-examples]');
if (root) init(root);

function init(root) {
  const slides = [...root.querySelectorAll('.example-slide')];
  if (slides.length < 2) return;
  const stage = root.querySelector('[data-examples-stage]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const pad = n => String(n).padStart(2, '0');

  slides.forEach((slide, i) => {
    splitWords(slide.querySelector('.example-text'));
    slide.setAttribute('aria-label', `${i + 1} of ${slides.length}`);
  });

  const numeral = document.createElement('div');
  numeral.className = 'examples-numeral';
  numeral.setAttribute('aria-hidden', 'true');
  numeral.dataset.total = pad(slides.length);
  const track = document.createElement('span');
  track.className = 'numeral-track';
  slides.forEach((_, i) => {
    const digit = document.createElement('span');
    digit.textContent = pad(i + 1);
    track.append(digit);
  });
  numeral.append(track);
  stage.append(numeral);

  const index = document.createElement('div');
  index.className = 'examples-index';
  index.setAttribute('role', 'group');
  index.setAttribute('aria-label', 'Choose an example');
  index.style.setProperty('--count', slides.length);
  // Wide screens show labelled segments; past eight entries they wrap into two even rows.
  index.style.setProperty('--cols', slides.length > 8 ? Math.ceil(slides.length / 2) : slides.length);
  const buttons = slides.map((slide, i) => {
    const topic = slide.querySelector('.example-topic').textContent.trim();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'examples-seg';
    button.innerHTML = '<span class="seg-bar" aria-hidden="true"><span class="seg-fill"></span></span>'
      + `<span class="seg-num" aria-hidden="true">${pad(i + 1)}</span>`
      + '<span class="seg-label"></span>';
    button.querySelector('.seg-label').textContent = topic;
    button.addEventListener('click', () => { stopped = true; go(i); });
    index.append(button);
    return button;
  });
  root.append(index);

  index.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const edge = { Home: 0, End: slides.length - 1 }[event.key];
    if (step === undefined && edge === undefined) return;
    event.preventDefault();
    const target = edge ?? (current + step + slides.length) % slides.length;
    stopped = true;
    go(target);
    buttons[target].focus();
  });

  index.addEventListener('animationend', event => {
    if (!event.target.classList.contains('seg-fill')) return;
    if (event.target.closest('.examples-seg') !== buttons[current] || state() !== 'on') return;
    go((current + 1) % slides.length);
  });

  let current = 0;
  let stopped = reduce.matches;
  const holds = new Set();

  const state = () => (stopped || reduce.matches ? 'off' : holds.size ? 'hold' : 'on');

  function render() {
    const run = state();
    root.dataset.run = run;
    stage.setAttribute('aria-live', run === 'on' ? 'off' : 'polite');
  }

  function go(next) {
    current = next;
    slides.forEach((slide, i) => {
      const active = i === next;
      slide.classList.toggle('is-active', active);
      slide.inert = !active;
      slide.setAttribute('aria-hidden', String(!active));
    });
    buttons.forEach((button, i) => {
      if (i === next) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.classList.toggle('is-past', i < next);
      button.setAttribute('aria-label', `Example ${i + 1}: ${button.querySelector('.seg-label').textContent}`);
    });
    track.style.setProperty('--n', next);
    reveal(buttons[next]);
    render();
  }

  // On phones the index scrolls sideways: centre the current entry, but leave the
  // rail alone while the reader is scrolling it.
  let railQuietUntil = 0;
  let touchTimer;
  function reveal(button) {
    if (index.scrollWidth <= index.clientWidth + 1) return;
    railQuietUntil = performance.now() + 900;
    index.scrollTo({
      left: button.offsetLeft - (index.clientWidth - button.offsetWidth) / 2,
      behavior: reduce.matches ? 'auto' : 'smooth',
    });
  }
  const touchHold = () => {
    hold('touch', true);
    clearTimeout(touchTimer);
    touchTimer = setTimeout(() => hold('touch', false), 3000);
  };
  root.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touchHold(); });
  index.addEventListener('scroll', () => { if (performance.now() > railQuietUntil) touchHold(); }, { passive: true });

  const hold = (key, on) => { if (on) holds.add(key); else holds.delete(key); render(); };

  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold('hover', true); });
  root.addEventListener('pointerleave', () => hold('hover', false));
  root.addEventListener('focusin', () => hold('focus', true));
  root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) hold('focus', false); });
  document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));
  reduce.addEventListener('change', () => { if (reduce.matches) stopped = true; render(); });

  if ('IntersectionObserver' in window) {
    hold('offscreen', true);
    new IntersectionObserver(([entry]) => hold('offscreen', !entry.isIntersecting), { threshold: 0.35 }).observe(stage);
  }

  // Horizontal swipe on touch screens moves one example and stops rotation.
  let startX = null, startY = null;
  stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { startX = e.clientX; startY = e.clientY; } });
  stage.addEventListener('pointerup', e => {
    if (startX === null) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    startX = startY = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    stopped = true;
    go((current + (dx < 0 ? 1 : -1) + slides.length) % slides.length);
  });
  stage.addEventListener('pointercancel', () => { startX = startY = null; });

  root.classList.add('is-live');
  go(0);
}

/* Keep the full sentence for assistive technology; animate an aria-hidden copy. */
function splitWords(paragraph) {
  const text = paragraph.textContent.trim().replace(/\s+/g, ' ');
  const spoken = document.createElement('span');
  spoken.className = 'visually-hidden';
  spoken.textContent = text;
  const shown = document.createElement('span');
  shown.className = 'example-words';
  shown.setAttribute('aria-hidden', 'true');
  text.split(' ').forEach((word, i) => {
    if (i) shown.append(' ');
    const w = document.createElement('span');
    w.className = 'w';
    w.style.setProperty('--i', i);
    w.textContent = word;
    shown.append(w);
  });
  paragraph.replaceChildren(spoken, shown);
}
