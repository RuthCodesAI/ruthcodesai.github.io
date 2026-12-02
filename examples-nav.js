/**
 * Use cases page: one case at a time.
 *
 * The page opens on the index. Choosing a case shows that case alone, under a
 * slim bar that stays on screen (all use cases, where you are, previous, next).
 * #slug shows a case, #slug-3 a case at its third step, #examples-index the
 * index; the back button walks the same path. A filter narrows the index to the
 * cases for one kind of organization, and previous and next then stay within
 * it; ?for=funds carries the filter in the address, so it can be shared.
 *
 * Without JavaScript, or with ?all in the address, every case shows on one
 * long page, as before.
 */
const ARROW = '<svg viewBox="0 0 18 12" aria-hidden="true" focusable="false"><path d="M1 6h15M11 1l5 5-5 5"/></svg>';
const GRID = '<svg viewBox="0 0 14 14" aria-hidden="true" focusable="false"><path d="M1 1h4v4H1zM9 1h4v4H9zM1 9h4v4H1zM9 9h4v4H9z"/></svg>';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pad = n => String(n).padStart(2, '0');

export function initNav({ onCase = () => {}, onIndex = () => {} } = {}) {
  const root = document.documentElement;
  const main = document.querySelector('main.examples-page');
  if (!main || !root.dataset.caseView) return null;

  const intro = main.querySelector('.examples-intro');
  const index = document.getElementById('examples-index');
  const key = intro.querySelector('.fig-key');
  const filterEl = intro.querySelector('.case-filter');
  const countEl = intro.querySelector('.case-filter-count');
  const sections = [...main.querySelectorAll('section.case')];
  const bySlug = new Map(sections.map(s => [s.id, s]));
  const items = new Map([...index.querySelectorAll('li')].map(li => [li.querySelector('a').hash.slice(1), li]));
  const num = new Map(sections.map(s => [s.id, s.querySelector('.case-num')?.textContent.trim() ?? '']));
  const nameOf = slug => bySlug.get(slug)?.querySelector('h2')?.textContent.trim() ?? '';
  const audiences = new Map([...filterEl.querySelectorAll('button')].map(b => [b.dataset.for, b.textContent.trim()]));
  const baseTitle = document.title;

  let filter = new URLSearchParams(location.search).get('for') || '';
  if (!audiences.has(filter)) filter = '';
  let shown = null;

  history.scrollRestoration = 'manual';

  // The bar that stays on screen while a case is open.
  const bar = document.createElement('nav');
  bar.className = 'case-bar';
  bar.setAttribute('aria-label', 'Use case');
  bar.innerHTML = `<a class="case-bar-all" href="#examples-index">${GRID}<span>All use cases</span></a>`
    + '<p class="case-bar-now"><span class="case-bar-pos"></span> <span class="case-bar-name"></span></p>'
    + `<a class="case-bar-prev" href="#">${ARROW}<span class="case-bar-label"></span></a>`
    + `<a class="case-bar-next" href="#"><span class="case-bar-label"></span>${ARROW}</a>`;
  intro.after(bar);
  const barPos = bar.querySelector('.case-bar-pos');
  const barName = bar.querySelector('.case-bar-name');
  const barPrev = bar.querySelector('.case-bar-prev');
  const barNext = bar.querySelector('.case-bar-next');

  const inFilter = slug => !filter || (bySlug.get(slug)?.dataset.for ?? '').split(' ').includes(filter);
  const list = () => sections.map(s => s.id).filter(inFilter);

  function setLink(a, slug, dir) {
    if (!slug) { a.hidden = true; return; }
    a.hidden = false;
    a.href = `#${slug}`;
    a.querySelector('.case-bar-label').textContent = nameOf(slug);
    a.setAttribute('aria-label', `${dir}: ${num.get(slug)} ${nameOf(slug)}`);
  }

  // The row under each case follows the same order as the bar.
  function caseNav(section, prev, next) {
    const nav = section.querySelector('.case-nav');
    if (!nav) return;
    const link = (cls, slug, before) => {
      const a = document.createElement('a');
      a.className = cls;
      a.href = `#${slug}`;
      const n = document.createElement('span');
      n.className = 'case-nav-num';
      n.textContent = num.get(slug);
      // Number and name wrap together, apart from the arrow.
      const label = Object.assign(document.createElement('span'), { className: 'case-nav-name' });
      label.append(n, ` ${nameOf(slug)}`);
      if (before) a.append(...arrow(), label);
      else a.append(label, ...arrow());
      return a;
    };
    const arrow = () => { const t = document.createElement('template'); t.innerHTML = ARROW; return [...t.content.childNodes]; };
    const left = prev ? link('case-prev', prev, true) : Object.assign(document.createElement('span'), { className: 'case-prev' });
    let right;
    if (next) right = link('case-next', next, false);
    else if (filter) {
      right = Object.assign(document.createElement('a'), { className: 'case-next', href: '#examples-index' });
      right.append(`All use cases for ${audiences.get(filter).toLowerCase()}`, ...arrow());
    } else {
      right = Object.assign(document.createElement('a'), { className: 'case-next', href: '/about/' });
      right.append('About Ruth', ...arrow());
    }
    const top = nav.querySelector('.case-top');
    nav.replaceChildren(left, top, right);
  }

  function applyFilter() {
    for (const b of filterEl.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.for === filter));
    // On a phone the choices scroll sideways; keep the chosen one in view.
    const on = filterEl.querySelector('[aria-pressed="true"]');
    if (on && filterEl.scrollWidth > filterEl.clientWidth) {
      const over = on.offsetLeft + on.offsetWidth - (filterEl.scrollLeft + filterEl.clientWidth) + 40;
      const under = on.offsetLeft - filterEl.scrollLeft - 40;
      if (over > 0) filterEl.scrollLeft += over; else if (under < 0) filterEl.scrollLeft += under;
    }
    filterEl.toggleAttribute('data-scrolled', filterEl.scrollLeft > 2);
    let n = 0;
    for (const [slug, li] of items) { li.hidden = !inFilter(slug); if (!li.hidden) n++; }
    countEl.textContent = filter
      ? `${n} of ${sections.length} use cases for ${audiences.get(filter).toLowerCase()}`
      : `${sections.length} use cases`;
    const url = new URL(location.href);
    if (filter) url.searchParams.set('for', filter); else url.searchParams.delete('for');
    history.replaceState(history.state, '', url);
    onIndex();
  }

  function showCase(slug, { step, user } = {}) {
    if (!inFilter(slug)) { filter = ''; applyFilter(); }
    const order = list();
    const i = order.indexOf(slug);
    const section = bySlug.get(slug);
    for (const s of sections) s.classList.toggle('is-current', s === section);
    root.dataset.caseView = 'case';
    barPos.textContent = `${pad(i + 1)} / ${pad(order.length)}`;
    if (filter) barPos.append(Object.assign(document.createElement('span'), { className: 'case-bar-for', textContent: ` · ${audiences.get(filter)}` }));
    barName.textContent = nameOf(slug);
    setLink(barPrev, order[i - 1], 'Previous');
    setLink(barNext, order[i + 1], 'Next');
    caseNav(section, order[i - 1], order[i + 1]);
    const figure = section.querySelector('.case-figure');
    if (key && figure) figure.before(key);
    document.title = `${nameOf(slug)} · ${baseTitle}`;
    if (shown !== slug || user) scrollTo({ top: 0, behavior: 'instant' });
    shown = slug;
    if (user) {
      const h2 = section.querySelector('h2');
      h2.tabIndex = -1;
      h2.focus({ preventScroll: true });
    }
    onCase(slug, step);
  }

  function showIndex({ user } = {}) {
    const from = shown;
    shown = null;
    for (const s of sections) s.classList.remove('is-current');
    root.dataset.caseView = 'index';
    if (key) index.before(key);
    document.title = baseTitle;
    onIndex();
    if (user || from) {
      const top = filterEl.getBoundingClientRect().top + scrollY - 24;
      scrollTo({ top: Math.max(0, top), behavior: 'instant' });
      const link = from && items.get(from)?.querySelector('a');
      if (link && !items.get(from).hidden) link.focus({ preventScroll: true });
    }
  }

  // Unknown fragments (the skip link's #main, say) leave the view as it is.
  function route(hash, opts = {}) {
    const m = /^#([a-z-]+?)(?:-(\d))?$/.exec(hash);
    if (!hash || hash === '#examples-index') return showIndex(opts), true;
    if (m && bySlug.has(m[1])) return showCase(m[1], { ...opts, step: m[2] ? +m[2] - 1 : undefined }), true;
    if (m && bySlug.has(`${m[1]}-${m[2]}`)) return showCase(`${m[1]}-${m[2]}`, opts), true;
    return false;
  }

  // In-page links change the view without the browser's own jump.
  main.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const hash = a.getAttribute('href');
    if (hash === '#main') return;
    const url = new URL(location.href);
    url.hash = hash === '#examples-index' ? '' : hash;
    if (!route(hash, { user: true })) return;
    e.preventDefault();
    history.pushState(null, '', url);
  });

  const edge = () => { filterEl.toggleAttribute('data-scrolled', filterEl.scrollLeft > 2); };
  filterEl.addEventListener('scroll', edge, { passive: true });

  filterEl.addEventListener('click', e => {
    const b = e.target.closest('button[data-for]');
    if (!b) return;
    filter = b.dataset.for;
    applyFilter();
  });

  addEventListener('popstate', () => {
    const f = new URLSearchParams(location.search).get('for') || '';
    if (f !== filter && audiences.has(f)) { filter = f; applyFilter(); }
    route(location.hash, { user: false });
  });
  addEventListener('hashchange', () => route(location.hash, { user: false }));

  filterEl.hidden = false;
  countEl.hidden = false;
  applyFilter();
  if (!route(location.hash)) showIndex();
  root.dataset.navReady = '1';
  return { route };
}
