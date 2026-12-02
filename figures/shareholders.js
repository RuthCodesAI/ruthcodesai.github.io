import { lerp, span, inOut, out, el, set, hatch, check } from './kit.js';

/* Shareholders: Family A wants to sell its 50% to an outside buyer for CHF 48m.
   Four documents speak to the same three questions and two of them conflict.
   Reconciled: both consents are needed (the articles bind the company, the
   shareholders' agreement binds the families); the 2019 side letter, a later
   agreement between the same families, extends the pre-emption window to 60 days;
   the price stays disputed: net asset value of CHF 36m under the articles (computed
   from audited accounts per the 2022 letter) against the buyer's CHF 48m under the
   agreement. The control is the buyer's offer; the dispute is its distance from
   net asset value. */
const NAV = 36, OFFER = 48;
const gapAt = v => Math.abs(Math.round(v) - NAV);
const DOCS = [
  { name: 'Articles of association', short: 'Articles', binds: 'Binds company, all holders' },
  { name: 'Shareholders’ agreement', short: 'Agreement', binds: 'Binds only the two families' },
  { name: 'Side letter, 2019', short: 'Letter 2019', binds: 'Later, between the families' },
  { name: 'Side letter, 2022', short: 'Letter 2022', binds: 'Later, between the families' },
];
const CLAUSES = [
  { doc: 0, topic: 0, text: 'Board approves each transfer', c: 'Board approves' },
  { doc: 0, topic: 1, text: 'Shareholders may buy first', c: 'Others may buy first' },
  { doc: 0, topic: 2, text: 'Net asset value', c: 'Net asset value', disputed: true },
  { doc: 1, topic: 0, text: 'Family B must consent', c: 'Family B must consent' },
  { doc: 1, topic: 1, text: 'First refusal · 30 days', c: 'First refusal 30 days', superseded: true, days: 30 },
  { doc: 1, topic: 2, text: 'Matches the buyer’s offer', c: 'The buyer’s offer', disputed: true },
  { doc: 2, topic: 1, text: 'Window extended to 60 days', c: 'Extended to 60 days', days: 60 },
  { doc: 3, topic: 2, text: 'Value from audited accounts', c: 'Audited asset value' },
];
const CONFLICTS = [{ a: 4, b: 6, at: 3.0 }, { a: 2, b: 5, at: 4.0 }];

export default function shareholders(svg, W) {
  const wide = W >= 860;
  const matrix = W >= 700;
  const compact = W < 560;
  const pattern = hatch(svg, true);
  const topics = ['Consent to transfer', 'Pre-emption', 'Price'];
  const both = { a: 0, b: 3 };
  const CW = 7.05;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  /* Layout: a matrix (documents by question) on wider screens; on narrower ones,
     one block per question listing what each document says. */
  const pos = [];            // per clause: mark centre and text origin
  const answerPos = [];      // per topic
  const headPos = [];        // per topic: end of the question's heading, for its note
  const docLabels = [];
  let bottom, answerHead = null;
  if (matrix) {
    const docCol = wide ? 214 : 100;
    const colX = j => docCol + j * ((W - docCol) / 3);
    const headY = wide ? 46 : 40;
    const rowY = i => wide ? 82 + i * 42 : 64 + i * 24;
    topics.forEach((name, j) => {
      el(svg, 'text', { x: colX(j) + 14, y: headY, class: 'fig-t fig-quiet' }, name);
      headPos.push({ x: colX(j) + 14 + name.length * CW + 16, y: headY - 4 });
    });
    DOCS.forEach((d, i) => {
      const g = el(svg, 'g');
      el(g, 'text', { x: 0, y: rowY(i), class: 'fig-t fig-strong' }, wide ? d.name : d.short);
      const sub = wide ? el(g, 'text', { x: 0, y: rowY(i) + 15, class: 'fig-t fig-quiet' }, d.binds) : null;
      el(svg, 'line', { x1: 0, x2: W, y1: rowY(i) + (wide ? 24 : 9), y2: rowY(i) + (wide ? 24 : 9), class: 'fig-rule' });
      docLabels.push({ g, sub });
    });
    CLAUSES.forEach(c => pos.push({ mx: colX(c.topic) + 3, my: rowY(c.doc) - 4, tx: colX(c.topic) + 14, ty: rowY(c.doc) }));
    const ay = rowY(4) + (wide ? 6 : 4);
    answerHead = el(svg, 'text', { x: 0, y: ay, class: 'fig-t fig-strong' }, 'Reconciled');
    topics.forEach((_, j) => answerPos.push({ mx: colX(j) + 3, my: ay - 4, tx: colX(j) + 14, ty: ay }));
    bottom = ay + (wide ? 22 : 14);
  } else {
    const lx = compact ? 108 : 150;
    let y = 36;
    topics.forEach((name, j) => {
      el(svg, 'text', { x: 0, y, class: 'fig-t fig-strong' }, name);
      headPos.push({ x: W - 12, y: y - 4 });
      y += 18;
      CLAUSES.forEach((c, k) => {
        if (c.topic !== j) return;
        const doc = el(svg, 'text', { x: 22, y, class: 'fig-t fig-quiet' }, DOCS[c.doc].short);
        docLabels.push({ g: doc, doc: c.doc });
        pos[k] = { mx: 14, my: y - 4, tx: lx, ty: y };
        y += 16;
      });
      answerPos.push({ mx: 14, my: y, tx: 22, ty: y + 4 });
      y += 28;
    });
    bottom = y - 6;
  }

  const marks = CLAUSES.map((c, k) => {
    const p = pos[k];
    const mark = el(svg, 'rect', { x: p.mx - 3, y: p.my - 3, width: 6, height: 6, class: 'fig-mark' });
    const open = el(svg, 'rect', { x: p.mx - 3, y: p.my - 3, width: 6, height: 6, class: 'fig-open' });
    const full = wide ? c.text : c.c;
    const text = el(svg, 'text', { x: p.tx, y: p.ty, class: 'fig-t fig-quiet' });
    const strike = c.superseded ? el(svg, 'line', { x1: p.tx - 2, y1: p.ty - 3.5, y2: p.ty - 3.5, class: 'fig-stroke' }) : null;
    return { c, p, mark, open, full, text, strike };
  });
  const connector = (a, b, cls) => {
    const A = pos[a], B = pos[b];
    return el(svg, 'path', { d: `M${A.mx - 6} ${A.my} C ${A.mx - 15} ${A.my}, ${A.mx - 15} ${B.my}, ${B.mx - 6} ${B.my}`, pathLength: 1, class: cls });
  };
  const links = CONFLICTS.map(f => ({ ...f, path: connector(f.a, f.b, 'fig-edge') }));
  const plus = connector(both.a, both.b, 'fig-dash-quiet');
  const answerNodes = answerPos.map((p, j) => {
    const g = el(svg, 'g');
    const ok = check(g, p.mx - 4, p.my - 5, 8);
    const open = el(g, 'rect', { x: p.mx - 3.5, y: p.my - 3.5, width: 7, height: 7, class: 'fig-open' });
    const text = el(g, 'text', { x: p.tx, y: p.ty, class: 'fig-t fig-strong' });
    return { g, ok, open, text, j };
  });
  let note = null;
  if (!wide) {
    note = el(svg, 'g');
    const one = 'Articles bind the company and every shareholder; the agreement and the letters bind only the families.';
    // One line only where it fits (about 7.2px a glyph); otherwise the two-line form.
    const lines = matrix && one.length * 7.2 + 8 <= W
      ? [one]
      : compact
        ? ['Articles: company and every holder.', 'Agreement, letters: families only.']
        : ['Articles bind the company and every shareholder.', 'The agreement and the letters bind only the families.'];
    const y0 = bottom + (matrix ? 8 : 0);
    lines.forEach((l, i) => el(note, 'text', { x: 0, y: y0 + i * 16, class: 'fig-t fig-quiet' }, l));
    bottom = y0 + (lines.length - 1) * 16 + 10;
  }

  /* Price: each family's case for Family A's 50%. */
  const P0 = 28, P1 = 62;
  const px0 = wide ? 214 : 0, px1 = W - (wide ? 4 : 2);
  const px = v => px0 + (px1 - px0) * (v - P0) / (P1 - P0);
  const priceTop = bottom + (wide ? 34 : 26);
  const axisY = priceTop + (wide ? 26 : 32);
  const price = el(svg, 'g');
  let priceHead = null, gapLabel = null;
  if (wide) el(price, 'text', { x: 0, y: axisY + 4, class: 'fig-t fig-strong' }, 'Price for A’s 50%');
  else priceHead = el(price, 'text', { x: 0, y: priceTop, class: 'fig-t fig-strong' });
  el(price, 'line', { x1: px0, x2: px1, y1: axisY, y2: axisY, class: 'fig-tick' });
  if (wide) for (const v of [30, 40, 50, 60]) {
    el(price, 'line', { x1: px(v), x2: px(v), y1: axisY, y2: axisY + 4, class: 'fig-tick' });
    el(price, 'text', { x: px(v), y: axisY + 16, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, `${v}m`);
  }
  const gapBand = el(price, 'rect', { y: axisY - 3, height: 6, fill: pattern, class: 'fig-accent-stroke', style: 'stroke-width: 1' });
  const sideB = el(price, 'g');
  el(sideB, 'circle', { cx: px(NAV), cy: axisY, r: 4.5, class: 'fig-node-listed' });
  const sideA = el(price, 'g');
  const aDot = el(sideA, 'circle', { cy: axisY, r: 4.5, class: 'fig-node-listed' });
  let aLabel, aSub = null;
  if (wide) {
    el(sideB, 'text', { x: px(NAV) - 9, y: axisY + 30, 'text-anchor': 'end', class: 'fig-t fig-strong' }, 'Family B · CHF 36m');
    el(sideB, 'text', { x: px(NAV) - 9, y: axisY + 46, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'Articles · 2022 letter');
    aLabel = el(sideA, 'text', { y: axisY - 24, class: 'fig-t fig-strong' });
    aSub = el(sideA, 'text', { y: axisY - 10, class: 'fig-t fig-quiet' }, 'The agreement');
    gapLabel = el(price, 'text', { x: px(NAV) + 9, y: axisY + 30, class: 'fig-t fig-accent' });
  } else {
    aLabel = el(sideA, 'text', { x: W, y: axisY - 12, 'text-anchor': 'end', class: 'fig-t fig-strong' });
    el(sideB, 'text', { x: 0, y: axisY + 18, class: 'fig-t fig-strong' }, `Family B · 36m · ${compact ? 'articles' : 'articles, 2022 letter'}`);
  }

  /* Process: notice, the 60-day window, then the sale with both consents. */
  const D1 = 90;
  const tAxis = wide ? axisY + 88 : axisY + 52;
  const dx = d => px0 + (px1 - px0) * d / D1;
  const proc = el(svg, 'g');
  if (wide) el(proc, 'text', { x: 0, y: tAxis + 4, class: 'fig-t fig-strong' }, 'Process');
  el(proc, 'line', { x1: px0, x2: px1, y1: tAxis, y2: tAxis, class: 'fig-tick' });
  const windowBar = el(proc, 'rect', { x: dx(0), y: tAxis - 4, height: 8, class: 'fig-net' });
  el(proc, 'line', { x1: dx(60), x2: dx(60), y1: tAxis - 9, y2: tAxis + 9, class: 'fig-bar-line' });
  const pl = [];
  if (wide) {
    pl.push(el(proc, 'text', { x: dx(0), y: tAxis - 12, class: 'fig-t fig-strong' }, 'Day 0 · notice to Family B and the board'));
    pl.push(el(proc, 'text', { x: dx(60), y: tAxis + 22, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, 'Day 60 · pre-emption window closes'));
    pl.push(el(proc, 'text', { x: W, y: tAxis - 12, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'Then the sale, with both consents'));
  } else {
    const w60 = 'Day 60 · window closes'.length * CW;
    pl.push(el(proc, 'text', { x: 0, y: tAxis - 12, class: 'fig-t fig-strong' }, W >= 400 ? 'Day 0 · notice' : 'Day 0'));
    pl.push(el(proc, 'text', { x: Math.min(dx(60), W - w60 / 2), y: tAxis - 12, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, 'Day 60 · window closes'));
    pl.push(el(proc, 'text', { x: 0, y: tAxis + 20, class: 'fig-t fig-quiet' }, 'Then the sale, with both consents'));
  }
  const H = tAxis + (wide ? 30 : 26);

  const lines = compact
    ? ['An offer of CHF 48m for 50%', 'Two clauses in conflict', 'Which clause governs', 'Each family’s case', 'Two consents, 60 days, 12m']
    : ['Family A has an offer of CHF 48m for its 50%', 'Two conflicts: the pre-emption window and the price', 'Which clause governs, and whom it binds', 'Each family’s case on price', 'Two consents, a 60-day window, CHF 12m on price'];

  function render(t, v = OFFER) {
    const offer = Math.round(v);
    const gap = gapAt(v);
    const L = lines.slice();
    L[0] = compact ? `An offer of CHF ${offer}m for 50%` : `Family A has an offer of CHF ${offer}m for its 50%`;
    L[4] = compact ? `Two consents, 60 days, ${gap}m` : `Two consents, a 60-day window, CHF ${gap}m on price`;
    ticker.textContent = L[t < 2.8 ? 0 : t < 5.8 ? 1 : t < 8.8 ? 2 : t < 11.6 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));

    // Read document by document.
    docLabels.forEach(d => {
      const i = d.doc ?? docLabels.indexOf(d);
      d.g.setAttribute('opacity', span(t, .2 + i * .5, .5 + i * .5));
      d.sub?.setAttribute('opacity', span(t, 5.9, 6.4));
    });
    const hot = new Set();
    for (const f of links) if (t >= f.at) { hot.add(f.a); hot.add(f.b); }
    marks.forEach((m, k) => {
      const { c } = m;
      const s = .4 + c.doc * .5 + c.topic * .14;
      const n = Math.round(m.full.length * span(t, s, s + .55));
      m.text.textContent = m.full.slice(0, n);
      const contested = c.disputed && t >= 6.9 && gap >= 1;
      m.mark.setAttribute('opacity', span(t, s, s + .1) * (contested ? 0 : 1));
      m.open.setAttribute('opacity', contested ? 1 : 0);
      const quiet = c.superseded && t >= 6.6;
      m.text.setAttribute('class', `fig-t ${hot.has(k) && !quiet ? 'fig-strong' : 'fig-quiet'}`);
      if (m.strike) {
        // Strike through the whole term, measured once it is fully typed.
        let len = 0;
        if (n === m.full.length) { try { len = m.text.getComputedTextLength(); } catch { len = 0; } }
        if (!len) len = m.full.length * CW;
        set(m.strike, { x2: m.p.tx - 2 + (len + 4) * inOut(span(t, 6.4, 6.9)), opacity: t >= 6.4 ? 1 : 0 });
      }
    });
    links.forEach(f => set(f.path, { 'stroke-dasharray': 1, 'stroke-dashoffset': 1 - inOut(span(t, f.at, f.at + .7)) }));
    set(plus, { opacity: span(t, 6.6, 7.0) });
    answerHead?.setAttribute('opacity', span(t, 6.8, 7.2));
    const priceText = gap >= 1
      ? (compact ? `Disputed · CHF 36m or ${offer}m` : `Disputed: CHF 36m or ${offer}m`)
      : 'CHF 36m on either reading';
    const answers = [compact || !wide ? 'Both: board and Family B' : 'Both: the board and Family B', '60 days · letter varies it', priceText];
    answerNodes.forEach(a => {
      a.g.setAttribute('opacity', span(t, 7.0 + a.j * .5, 7.4 + a.j * .5));
      a.text.textContent = answers[a.j];
      const open = a.j === 2 && gap >= 1;
      a.ok.setAttribute('opacity', open ? 0 : 1);
      a.open.setAttribute('opacity', open ? 1 : 0);
    });
    note?.setAttribute('opacity', span(t, 5.9, 6.4));

    // Each side's case on price; the gap between them is what Ruth found.
    price.setAttribute('opacity', span(t, 8.9, 9.3));
    sideB.setAttribute('opacity', span(t, 9.3, 9.8));
    sideB.setAttribute('transform', `translate(0 ${lerp(-8, 0, out(span(t, 9.3, 9.9)))})`);
    sideA.setAttribute('opacity', span(t, 9.9, 10.4));
    sideA.setAttribute('transform', `translate(0 ${lerp(-8, 0, out(span(t, 9.9, 10.5)))})`);
    const ax = px(v);
    set(aDot, { cx: ax });
    if (wide) {
      aLabel.textContent = `Family A · CHF ${offer}m`;
      const x = Math.min(ax + 9, W - aLabel.textContent.length * CW);
      set(aLabel, { x });
      set(aSub, { x });
    } else aLabel.textContent = `Family A · ${offer}m · ${compact ? 'agreement' : 'the agreement'}`;
    const kb = inOut(span(t, 10.5, 11.1));
    const lo = Math.min(px(NAV), ax), hi = Math.max(px(NAV), ax);
    set(gapBand, { x: lo, width: Math.max(0, (hi - lo) * kb), opacity: gap >= 1 ? 1 : 0 });
    if (gapLabel) {
      gapLabel.textContent = gap >= 1 ? `CHF ${gap}m in dispute` : 'No dispute on price';
      gapLabel.setAttribute('opacity', span(t, 10.9, 11.3));
    }
    if (priceHead) {
      priceHead.textContent = '';
      el(priceHead, 'tspan', {}, compact ? 'Price · ' : 'Price for the 50% · ');
      el(priceHead, 'tspan', { class: gap >= 1 && t >= 10.9 ? 'fig-accent' : '' }, gap >= 1 ? `CHF ${gap}m in dispute` : 'no dispute');
    }

    // The process the documents prescribe.
    proc.setAttribute('opacity', span(t, 11.7, 12.1));
    set(windowBar, { width: (dx(60) - dx(0)) * inOut(span(t, 12.0, 13.0)) });
    pl[0].setAttribute('opacity', span(t, 11.9, 12.3));
    pl[1].setAttribute('opacity', span(t, 12.9, 13.3));
    pl[2].setAttribute('opacity', span(t, 13.3, 13.7));
  }

  // Each note sits at the end of the heading of the question it answers.
  const notes = [
    { ...headPos[0], title: 'Who each document binds',
      text: 'The articles bind the company and every shareholder. The shareholders’ agreement and its side letters bind only the families who signed them; a breach is remedied under the contract, usually in damages, and a later agreement can vary an earlier one. A family bound excessively may refuse to perform the agreement. So the board must approve the transfer and Family B must consent: both are needed.',
      cite: 'Articles of association; shareholders’ agreement; side letters of 2019 and 2022 (assumed terms) · Art. 27 para. 2 ZGB · BGE 143 III 480' },
    { ...headPos[1], title: 'The window to buy first',
      text: 'The agreement gives Family B 30 days to buy first on the buyer’s terms, and the later 2019 letter extends that to 60. For shares the period is set by contract; the statutory rules on pre-emption rights apply to land. Completing before the window closes breaches the agreement and exposes Family A to damages.',
      cite: 'Shareholders’ agreement, right of first refusal; side letter of 2019 (assumed terms) · Art. 681 ff. ZGB' },
    { ...headPos[2], title: 'Refusal at the real value',
      text: 'Where the articles restrict transfer of registered shares, the company may refuse consent for an important reason named in the articles, or by offering to take the shares over at their real value when the request was made. If it does not refuse within three months, consent is deemed given. The acquirer can ask the court to fix the real value, which is not net asset value.',
      cite: 'Art. 685b para. 1, 5 and Art. 685c para. 3 OR · BGE 120 II 259 · BGE 145 III 351' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2.8, label: 'Four documents, one sale',
        say: 'Family A has an offer of CHF 48m for its 50% stake, and four documents speak to the sale: the articles, a shareholders’ agreement and side letters of 2019 and 2022.' },
      { a: 2.8, b: 5.8, label: 'Clauses that conflict',
        say: 'Two pairs of clauses conflict: the agreement gives Family B 30 days to buy first where the 2019 letter gives 60, and the articles price the shares at net asset value where the agreement matches the buyer’s offer.' },
      { a: 5.8, b: 8.8, label: 'Which clause governs',
        say: 'The articles bind the company and every shareholder, so both consents are needed. The agreement and the letters bind only the families, and the later 2019 letter sets the window at 60 days.' },
      { a: 8.8, b: 11.6, label: 'Each side’s position',
        say: 'Family B relies on net asset value, CHF 36m, and Family A on the offer, CHF 48m. Ruth tests both against Art. 685b OR: a takeover is at real value, which a court can fix, so neither figure is certain.' },
      { a: 11.6, b: 14, label: 'Every clock, one record',
        say: 'Ruth keeps the clocks: notice on day 0, Family B’s 60-day window, the company’s three months to answer the request, and CHF 12m on price to negotiate or decide, each with a sign-off and a record.' },
    ],
    result: {
      value: v => gapAt(v), decimals: 0, before: 'CHF ', after: 'm', at: 10.9,
      label: v => (gapAt(v) < 1 ? 'in dispute: the offer equals net asset value'
        : v > NAV ? 'in dispute on price: the buyer’s offer against net asset value under the articles'
          : 'in dispute on price: net asset value under the articles above the buyer’s offer'),
    },
    control: {
      label: 'What if the buyer offers',
      min: 30, max: 60, step: 1, value: OFFER,
      marks: [{ v: NAV, label: 'Net asset value' }],
      format: v => `CHF ${Math.round(v)}m`,
      say: v => {
        const o = Math.round(v), g = gapAt(v);
        if (g < 1) return 'At an offer of CHF 36m, both readings give the same price and nothing is left in dispute on price.';
        if (o > NAV) return `At an offer of CHF ${o}m, the agreement’s price is CHF ${g}m above the net asset value of CHF 36m under the articles, and that gap is what the families dispute.`;
        return `At an offer of CHF ${o}m, net asset value under the articles is CHF ${g}m above the offer, so the dispute on price runs the other way.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  const days = CLAUSES.filter(c => c.days).map(c => c.days);
  return [
    ['dispute at the offer as told', gapAt(OFFER), 12],
    ['net asset value plus the dispute is the offer', NAV + gapAt(OFFER), OFFER],
    ['clauses in conflict', CONFLICTS.length, 2],
    ['the 2019 letter doubles the window', days[1] / days[0], 2],
    ['offer at net asset value: nothing in dispute', gapAt(NAV), 0],
  ];
}
