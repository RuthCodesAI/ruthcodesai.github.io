import { lerp, span, inOut, out, el, set, seeded, hatch } from './kit.js';

/* Covenants: one compliance certificate recalculated under the loan's own
   definition of EBITDA, then the same method run across two hundred loans.
   Leverage = debt / EBITDA. Headroom = 1 - (EBITDA needed at the covenant / EBITDA).
   Certificate: 300.0 / 66.0 = 4.55x against a 5.00x maximum, headroom 9.1%.
   Loan definition: the acquisition closed after the test date, so its pro forma
   EBITDA is excluded; synergies and restructuring costs are capped together at
   20% of reported EBITDA (8.0). Adjusted EBITDA 48.0, leverage 6.25x, headroom -25%. */
const DEBT = 300, MAX = 5, REPORTED = 40, SYN = 12, RES = 6, ACQ = 8;
const CAP_PCT = 20;
const capOf = p => REPORTED * p / 100;
const ebitda = p => REPORTED + Math.min(SYN + RES, capOf(p));
const leverage = p => DEBT / ebitda(p);
const headroom = p => (1 - DEBT / MAX / ebitda(p)) * 100;
const fmt = v => (Math.round(v * 10) / 10).toFixed(1);

function portfolio() {
  const rand = seeded(1);
  const loans = Array.from({ length: 200 }, (_, i) => {
    const h0 = 5 + 53 * Math.pow(rand(), .8);
    const v = rand(), w = rand();
    const d = v < .7 ? w * 2 : v < .93 ? 2 + w * 6 : 8 + w * 22;
    return { i, h0, h1: Math.max(-38, h0 - d), lag: rand() * .7 };
  });
  loans[0].h0 = 9.1; loans[0].h1 = headroom(CAP_PCT); loans[0].lag = .15;
  return loans;
}
const band = h => (h < 0 ? 0 : h < 15 ? 1 : 2);
const tally = (loans, key) => [0, 1, 2].map(b => loans.filter(l => band(l[key]) === b).length);

export default function covenants(svg, W, opts = {}) {
  const maxH = opts.maxH ?? Infinity;
  const mode = W >= 900 ? 'wide' : W >= 560 ? (maxH < 420 ? 'tight' : 'mid') : 'compact';
  const wide = mode === 'wide', compact = mode === 'compact', tight = mode === 'tight';
  const pattern = hatch(svg);
  const colW = tight ? Math.round(W * .56) : W;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  /* Waterfall of the EBITDA build, one row per line of the certificate. */
  const rows = [
    { label: 'EBITDA as reported', short: 'EBITDA as reported', from: 0, v: REPORTED, kind: 'total' },
    { label: '+ Synergies', short: '+ Synergies', from: 40, v: SYN, kind: 'add' },
    { label: '+ Restructuring costs', short: '+ Restructuring', from: 52, v: RES, kind: 'add' },
    { label: '+ Acquired business, pro forma', short: '+ Acquisition', after: '+ Acquired after test', from: 58, v: ACQ, kind: 'add', acq: true },
    { label: '= EBITDA as certified', short: '= As certified', from: 0, v: 66, kind: 'total' },
    { label: '= EBITDA under the loan', short: '= Under the loan', from: 0, v: 48, kind: 'result' },
  ];
  const G = {
    wide: { top: 48, pitch: 28, gap: 10, bx0: 244, bx1: W - 300, BH: 12 },
    mid: { top: 40, pitch: 26, gap: 10, bx0: 164, bx1: W - 110, BH: 11 },
    tight: { top: 40, pitch: 24, gap: 10, bx0: 164, bx1: colW - 92, BH: 10 },
    compact: { top: 40, pitch: 30, gap: 0, bx0: 0, bx1: W - 84, BH: 10 },
  }[mode];
  const ex = v => G.bx0 + (G.bx1 - G.bx0) * v / 70;
  const rowY = i => G.top + i * G.pitch + (i >= 1 ? G.gap : 0);   // label baseline
  const barY = i => (compact ? rowY(i) + 5 : rowY(i) - 9);
  const BH = G.BH;
  const valueY = i => barY(i) + BH - 2;

  const built = rows.map((r, i) => {
    const g = el(svg, 'g');
    const label = el(g, 'text', { x: 0, y: wide ? rowY(i) + 1 : rowY(i), class: `fig-t ${r.kind === 'add' ? 'fig-quiet' : 'fig-strong'}` }, wide ? r.label : r.short);
    if (!compact) el(g, 'line', { x1: G.bx0, x2: G.bx1, y1: barY(i) + BH + 4.5, y2: barY(i) + BH + 4.5, class: 'fig-rule' });
    const solid = el(g, 'rect', { x: ex(r.from), y: barY(i), height: BH, class: r.kind === 'add' ? 'fig-bar fig-neg' : 'fig-net' });
    const lost = r.kind === 'add' ? el(g, 'rect', { y: barY(i) + .5, height: BH - 1, fill: pattern, class: 'fig-coll' }) : null;
    const value = el(g, 'text', { y: valueY(i), class: 'fig-t fig-num fig-strong' });
    return { r, g, label, solid, lost, value };
  });
  const joins = [0, 1, 2].map(i => el(svg, 'line', { x1: ex(rows[i].from + rows[i].v), x2: ex(rows[i].from + rows[i].v), y1: barY(i) + BH, y2: barY(i + 1), class: 'fig-dash-quiet' }));

  // The cap on synergies and restructuring together: a line at reported + cap.
  const capTop = barY(1) - (compact ? 3 : 6);
  const capY2 = barY(2) + BH + 3;
  const cap = el(svg, 'line', { y1: capTop, class: 'fig-bar-line' });
  // The label sits beside the top of the line, on its own band, never across it.
  const capLabel = el(svg, 'text', { y: compact ? rowY(1) : barY(1) - 5, class: 'fig-t fig-strong' });
  const notesCol = wide ? (() => {
    const nx = G.bx1 + 100;
    return {
      cap: [el(svg, 'text', { x: nx, y: rowY(1) + 1, class: 'fig-t fig-strong' }, 'Synergies and restructuring'),
        el(svg, 'text', { x: nx, y: rowY(2) + 1, class: 'fig-t fig-quiet' })],
      bracket: el(svg, 'path', { d: `M${nx - 10} ${barY(1)}h4v${barY(2) + BH - barY(1)}h-4`, class: 'fig-line-quiet' }),
      acq: el(svg, 'text', { x: nx, y: rowY(3) + 1, class: 'fig-t fig-strong' }, 'Closed after the test date'),
    };
  })() : null;

  /* Leverage meter: 3.0x to 8.0x, covenant maximum 5.00x. */
  const lastBar = barY(5) + BH;
  const levTop = lastBar + (wide ? 34 : compact ? 24 : 30);
  const mx0 = wide ? G.bx0 : 0, mx1 = colW - (wide ? 8 : tight ? 16 : 4);
  const LMIN = 3, LMAX = 8;
  const lx = v => mx0 + (mx1 - mx0) * (Math.min(LMAX, v) - LMIN) / (LMAX - LMIN);
  const trackY = wide ? levTop + 16 : levTop + 30;
  const calcText = wide ? 'Leverage · debt ÷ EBITDA' : '';
  const calc = wide
    ? [el(svg, 'text', { x: 0, y: levTop + 4, class: 'fig-t fig-strong' }, calcText),
      el(svg, 'text', { x: 0, y: levTop + 22, class: 'fig-t fig-quiet' })]
    : [el(svg, 'text', { x: 0, y: levTop, class: 'fig-t fig-strong' })];
  const levGroup = el(svg, 'g');
  calc.forEach(c => levGroup.append(c));
  el(levGroup, 'line', { x1: mx0, x2: mx1, y1: trackY, y2: trackY, class: 'fig-tick' });
  el(levGroup, 'rect', { x: lx(MAX), y: trackY - 7, width: mx1 - lx(MAX), height: 5, fill: pattern, class: 'fig-coll', opacity: .55 });
  for (let v = LMIN; v <= LMAX; v++) {
    el(levGroup, 'line', { x1: lx(v), x2: lx(v), y1: trackY, y2: trackY + 4, class: 'fig-tick' });
    const txt = v === MAX ? (compact || tight ? 'Max 5.00x' : 'Covenant · max 5.00x') : compact ? `${v}x` : `${v}.0x`;
    el(levGroup, 'text', { x: lx(v), y: trackY + 17, 'text-anchor': v === LMIN ? 'start' : v === LMAX ? 'end' : 'middle', class: `fig-t ${v === MAX ? 'fig-strong' : 'fig-quiet'}` }, txt);
  }
  el(levGroup, 'line', { x1: lx(MAX), x2: lx(MAX), y1: trackY - 12, y2: trackY + 5, class: 'fig-bar-line' });
  const marker = el(svg, 'path', {});
  const markerLabel = el(svg, 'text', { y: trackY - 14, 'text-anchor': 'middle' });

  /* Portfolio: 200 loans on a headroom axis, as certified and recalculated. */
  const loans = portfolio();
  const before = tally(loans, 'h0'), after = tally(loans, 'h1');
  const px0 = tight ? colW + 24 : 0, px1 = W;
  const py0 = tight ? 40 : trackY + (wide ? 58 : compact ? 40 : 46);
  const hx = h => px0 + (px1 - px0 - 2) * (h + 40) / 100 + 1;
  const r = compact ? 1.8 : tight ? 1.9 : 2.6, stepPx = compact ? 4.2 : tight ? 4.4 : 6.2;
  const binOf = x => Math.floor((x - px0) / stepPx);
  const layout = key => {
    const bins = new Map();
    const pos = loans.map(l => {
      if (l.i === 0 && key === 'h1') return null;
      const b = binOf(hx(l[key]));
      const k = bins.get(b) || 0;
      bins.set(b, k + 1);
      return { x: px0 + b * stepPx + stepPx / 2, k };
    });
    return { pos, bins };
  };
  const L0 = layout('h0'), L1 = layout('h1');
  // The borrower's recalculated headroom moves with the cap; it sits on top of its bin.
  const borrowerAt = p => {
    const b = binOf(hx(Math.max(-38, headroom(p))));
    return { x: px0 + b * stepPx + stepPx / 2, k: L1.bins.get(b) || 0 };
  };
  let maxK = Math.max(...L0.pos.map(q => q.k), ...L1.pos.filter(Boolean).map(q => q.k));
  for (let p = 0; p <= 50; p += 5) maxK = Math.max(maxK, borrowerAt(p).k);
  const dotsTop = py0 + 40;
  const base = dotsTop + (maxK + 1) * stepPx;
  const port = el(svg, 'g');
  const portHead = compact || tight ? 'Headroom · 200 loans' : 'Headroom to the covenant · 200 loans';
  el(port, 'text', { x: px0, y: py0, class: 'fig-t fig-strong' }, portHead);
  const bands = [['Breach', -40, 0], ['Watch', 0, 15], ['Comfortable', 15, 60]];
  const bandLabels = bands.map(([name, a, b]) => el(port, 'text', { x: (hx(a) + hx(b)) / 2, y: py0 + 19, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, name));
  el(port, 'rect', { x: hx(-40), y: dotsTop - 6, width: hx(0) - hx(-40), height: base - dotsTop + 6, fill: pattern, class: 'fig-coll', opacity: .14, stroke: 'none' });
  el(port, 'line', { x1: px0, x2: px1, y1: base + 1, y2: base + 1, class: 'fig-tick' });
  el(port, 'line', { x1: hx(0), x2: hx(0), y1: dotsTop - 8, y2: base + 5, class: 'fig-bar-line' });
  el(port, 'line', { x1: hx(15), x2: hx(15), y1: dotsTop - 8, y2: base + 5, class: 'fig-dash-quiet' });
  for (const h of compact || tight ? [-40, 0, 15, 60] : [-40, -20, 0, 15, 40, 60]) {
    el(port, 'text', { x: hx(h), y: base + 17, 'text-anchor': h === -40 ? 'start' : h === 60 ? 'end' : 'middle', class: 'fig-t fig-quiet' }, h === 0 ? '0' : `${h > 0 ? '+' : '−'}${Math.abs(h)}%`);
  }
  const dots = loans.map(() => el(port, 'circle', { r, class: 'fig-mark' }));
  const ring = el(port, 'circle', { r: r + 3.6, class: 'fig-accent-stroke' });
  const leader = el(port, 'line', { class: 'fig-line-quiet' });
  const who = el(port, 'text', { 'text-anchor': 'middle', class: 'fig-t fig-strong' }, 'This borrower');
  // The tally reads on one line where it fits the column, else status above counts.
  const tallyOf = (done, c) => (compact || tight ? [`${done ? 'Recalculated' : 'As certified'}`, `breach ${c[0]} · watch ${c[1]}`]
    : [`${done ? 'Recalculated' : 'As certified'}`, `breach ${c[0]} · watch ${c[1]} · comfortable ${c[2]}`]);
  const split = [tallyOf(true, after), tallyOf(false, before)].some(([a, b]) => (a.length + 3 + b.length) * 7.04 > px1 - px0);
  const counts = el(port, 'text', { x: px0, y: base + 38, class: 'fig-t fig-strong' });
  const counts2 = split ? el(port, 'text', { x: px0, y: base + 54, class: 'fig-t fig-strong' }) : null;
  const H = Math.ceil(Math.max(base + (split ? 60 : 44), tight ? trackY + 26 : 0));

  const lines = wide
    ? ['Compliance certificate, as delivered', 'The loan’s own definition of EBITDA', 'Leverage recalculated under the loan', 'Two hundred loans, each under its own terms', `${after[0]} breaches and ${after[1]} loans on watch, found early`]
    : ['Certificate as delivered', 'The loan’s own definition', 'Leverage recalculated', '200 loans, each on its terms', `${after[0]} breaches · ${after[1]} on watch`];

  function render(t, p = CAP_PCT) {
    ticker.textContent = lines[t < 2.6 ? 0 : t < 6 ? 1 : t < 8.6 ? 2 : t < 11.6 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));
    const capAmt = Math.min(SYN + RES, capOf(p));
    const synOk = Math.min(SYN, capAmt), resOk = Math.min(RES, capAmt - synOk);
    const E1 = ebitda(p);

    const capX = ex(REPORTED + capAmt);
    const kCapLine = span(t, 3.9, 4.4);
    const kAcq = inOut(span(t, 3.0, 3.7));
    const kCap = inOut(span(t, 4.4, 5.2));
    built.forEach((b, i) => {
      const { r } = b;
      const grow = r.kind === 'result' ? out(span(t, 6.1, 7.0)) : out(span(t, .2 + i * .3, .8 + i * .3));
      b.g.setAttribute('opacity', r.kind === 'result' ? span(t, 6.0, 6.3) : span(t, .1 + i * .3, .4 + i * .3));
      const total = r.kind === 'result' ? E1 : r.v;
      let keep = total;
      const allowed = i === 1 ? synOk : i === 2 ? resOk : 0;
      if (r.kind === 'add') keep = r.acq ? lerp(r.v, 0, kAcq) : lerp(r.v, allowed, kCap);
      const x = ex(r.from);
      set(b.solid, { x, width: Math.max(0, ex(r.from + keep * grow) - x) });
      if (b.lost) {
        const cut = r.v - keep;
        set(b.lost, { x: ex(r.from + keep), width: Math.max(0, ex(r.from + r.v) - ex(r.from + keep)), opacity: cut > .01 ? 1 : 0 });
      }
      const endV = r.kind === 'add' ? r.from + r.v : total * grow;
      // Values of the capped rows clear the cap line once it is drawn.
      const clear = (i === 1 || i === 2) && kCapLine > 0 ? Math.max(ex(endV), capX) : ex(endV);
      set(b.value, { x: clear + 7, opacity: span(t, .6 + i * .3, 1 + i * .3) * (r.kind === 'result' ? span(t, 6.6, 7) : 1) });
      if (r.kind === 'add') {
        const changed = r.acq ? kAcq > .5 : kCap > .5 && allowed < r.v - .05;
        b.value.textContent = changed ? `${fmt(r.acq ? 0 : allowed)} of ${fmt(r.v)}` : `+${fmt(r.v)}`;
        b.value.setAttribute('class', `fig-t fig-num ${changed ? 'fig-strong' : 'fig-quiet'}`);
        if (r.after && !wide) b.label.textContent = kAcq > .5 ? r.after : r.short;
      } else b.value.textContent = fmt(total);
    });
    joins.forEach((j, i) => j.setAttribute('opacity', span(t, 1 + i * .3, 1.3 + i * .3)));

    const capDraw = inOut(span(t, 3.9, 4.4));
    set(cap, { x1: capX, x2: capX, y2: lerp(capTop, capY2, capDraw), opacity: capDraw > 0 ? 1 : 0 });
    // The long form only where it stays inside the waterfall's own column.
    const capLong = `Cap · ${Math.round(p)}% of 40.0`;
    capLabel.textContent = wide ? `Cap ${fmt(capAmt)}`
      : !compact && capX + 6 + capLong.length * 7.04 <= colW ? capLong : `Cap ${Math.round(p)}%`;
    set(capLabel, { x: capX + 6, opacity: span(t, 4.2, 4.6) });
    if (notesCol) {
      notesCol.cap[1].textContent = `capped at ${Math.round(p)}% of 40.0 = ${fmt(capAmt)}`;
      notesCol.acq.setAttribute('opacity', span(t, 2.9, 3.3));
      notesCol.cap.forEach(n => n.setAttribute('opacity', span(t, 4.2, 4.6)));
      notesCol.bracket.setAttribute('opacity', span(t, 4.2, 4.6));
    }

    // Leverage: as certified, then under the loan's definition.
    const kLev = inOut(span(t, 6.6, 7.8));
    const E = lerp(66, E1, kLev);
    const lev = DEBT / E;
    const breach = lev > MAX + 1e-9;
    const found = breach && kLev > .99;
    levGroup.setAttribute('opacity', span(t, 1.8, 2.3));
    if (wide) calc[1].textContent = `${fmt(DEBT)} ÷ ${fmt(E)} = ${lev.toFixed(2)}x`;
    else calc[0].textContent = `Leverage · ${fmt(DEBT)} ÷ ${fmt(E)} = ${lev.toFixed(2)}x`;
    const mx = lx(lev);
    set(marker, { d: `M${mx - 5} ${trackY - 11}h10l-5 8z`, opacity: span(t, 1.9, 2.4), class: found ? 'fig-accent' : 'fig-mark' });
    markerLabel.textContent = `${lev.toFixed(2)}x · ${breach ? 'breach' : 'compliant'}`;
    const half = markerLabel.textContent.length * 3.6;
    set(markerLabel, { x: Math.min(mx1 - half, Math.max(mx0 + half, mx)), opacity: span(t, 2.0, 2.5), class: `fig-t fig-num ${found ? 'fig-accent' : 'fig-strong'}` });

    // Portfolio.
    port.setAttribute('opacity', span(t, 8.6, 9.1));
    const own = borrowerAt(p);
    loans.forEach((l, i) => {
      const k = inOut(span(t, 9.3 + l.lag, 10.7 + l.lag));
      const h1 = i === 0 ? Math.max(-38, headroom(p)) : l.h1;
      const h = lerp(l.h0, h1, k);
      const to = i === 0 ? own : L1.pos[i];
      const x = lerp(L0.pos[i].x, to.x, k);
      const y = base - stepPx / 2 - lerp(L0.pos[i].k, to.k, k) * stepPx;
      set(dots[i], { cx: x, cy: y, opacity: span(t, 8.7 + (i % 40) * .01, 9.0 + (i % 40) * .01), class: band(h) === 2 ? 'fig-fill-quiet' : 'fig-mark' });
      if (i === 0) {
        set(ring, { cx: x, cy: y, opacity: span(t, 8.9, 9.3) });
        const hw = 46;
        set(who, { x: Math.min(px1 - hw, Math.max(px0 + hw, x)), y: dotsTop + 8, opacity: span(t, 8.9, 9.3) });
        set(leader, { x1: x, x2: x, y1: dotsTop + 13, y2: Math.max(dotsTop + 13, y - r - 4), opacity: span(t, 8.9, 9.3) });
      }
    });
    bandLabels.forEach((b, i) => b.setAttribute('class', `fig-t ${t >= 11.6 && i < 2 ? 'fig-strong' : 'fig-quiet'}`));
    const done = t >= 11.2;
    const c = done ? after : before;
    const [status, tallyText] = tallyOf(done, c);
    counts.textContent = split ? status : `${status} · ${tallyText}`;
    counts.setAttribute('opacity', span(t, 9.0, 9.4));
    if (counts2) {
      counts2.textContent = tallyText;
      counts2.setAttribute('opacity', span(t, 9.0, 9.4));
    }
  }

  // Notes: right of the loan's EBITDA, beside the leverage sum, beside the portfolio title.
  const calcW = (wide ? calcText.length : 31) * 7.04;
  const notes = [
    { x: Math.min(colW - 10, ex(70) + 46), y: barY(5) + BH / 2, title: 'The loan’s own definition',
      text: 'A financial covenant is tested on the loan’s definitions, not the borrower’s. Here EBITDA may add back synergies and restructuring costs only up to 20% of reported EBITDA together, and an acquisition counts only if it closed within the test period. The certificate applied neither limit.',
      cite: 'Facility agreement: definition of EBITDA and the leverage covenant (terms assumed for the example)' },
    { x: calcW + 16, y: (wide ? levTop + 4 : levTop) - 4, title: 'What bank supervisors expect',
      text: 'The ECB guidance is addressed to banks and does not deal expressly with fund borrowers, but it is the benchmark a bank financing a fund will use. It expects any enhancement to EBITDA to be justified and reviewed independently of the front office, and treats total debt above 6.0 times EBITDA as a concern for most industries. Under the loan’s definition this borrower is at 6.25x.',
      cite: 'ECB, Guidance on leveraged transactions (May 2017), Section 3 n. 7 and Section 5' },
    { x: px0 + portHead.length * 7.04 + 16, y: py0 - 4, title: 'Breaches and thin headroom',
      text: 'The same guidance expects banks’ systems to flag weak covenant features, including significant headroom, and to track any covenant breach, and a breach of a material financial covenant calls for an assessment of financial difficulty. The ECB’s priorities for 2027 to 2029 add an on-site campaign on fund financing, so banks lending to funds will be examined on these exposures.',
      cite: 'ECB, Guidance on leveraged transactions (May 2017), Section 6 · ECB, Supervisory priorities 2027-29 (November 2026)' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2.6, label: 'The certificate as delivered',
        say: 'The borrower certifies EBITDA of 66.0 and leverage of 4.55x, inside the 5.00x maximum with 9.1% headroom.' },
      { a: 2.6, b: 6, label: 'The loan’s own definition',
        say: 'Under the loan’s definition the acquisition, closed after the test date, does not count, and synergies and restructuring together are capped at 20% of reported EBITDA, 8.0.' },
      { a: 6, b: 8.6, label: 'Leverage recalculated',
        say: 'EBITDA under the loan is 48.0, so leverage is 6.25x: a breach, 25% beyond the limit.' },
      { a: 8.6, b: 11.6, label: 'Two hundred loans, one method',
        say: 'Applied to 200 loans, each under its own terms, the same method recalculates every certificate’s headroom as it arrives, and each flag goes to a person for sign-off.' },
      { a: 11.6, b: 14, label: 'Breaches found early',
        say: `The portfolio moves from no breaches and ${before[1]} loans on watch to ${after[0]} breaches and ${after[1]} on watch, found while the fund can still negotiate a waiver or a cure.` },
    ],
    result: {
      value: leverage, decimals: 2, before: '', after: 'x', at: 7.8,
      label: p => `leverage under the loan, not 4.55x as certified: a breach ${Math.round(-headroom(p))}% beyond the 5.00x maximum`,
    },
    control: {
      label: 'What if the loan caps add-backs at',
      min: 0, max: 50, step: 5, value: CAP_PCT,
      marks: [{ v: 0, label: 'None' }, { v: CAP_PCT, label: 'The loan' }, { v: 45, label: 'Uncapped' }],
      format: p => `${Math.round(p)}%`,
      say: p => (capOf(p) >= SYN + RES
        ? `Even with synergies and restructuring allowed in full, EBITDA under the loan is ${fmt(ebitda(p))} and leverage ${leverage(p).toFixed(2)}x: the acquisition, closed after the test date, still puts the borrower in breach.`
        : `With add-backs capped at ${Math.round(p)}% of reported EBITDA, ${fmt(capOf(p))}, EBITDA under the loan is ${fmt(ebitda(p))} and leverage ${leverage(p).toFixed(2)}x, ${Math.round(-headroom(p))}% beyond the 5.00x maximum.`),
    },
    notes,
    render,
  };
}

export function audit() {
  const loans = portfolio();
  const [b0, w0, c0] = tally(loans, 'h0');
  const [b1, w1, c1] = tally(loans, 'h1');
  return [
    ['certified EBITDA', REPORTED + SYN + RES + ACQ, 66],
    ['certified leverage', +(DEBT / 66).toFixed(2), 4.55],
    ['EBITDA under the loan', ebitda(CAP_PCT), 48],
    ['leverage under the loan', leverage(CAP_PCT), 6.25],
    ['headroom under the loan, %', headroom(CAP_PCT), -25],
    ['uncapped add-backs still breach', +leverage(50).toFixed(2), 5.17],
    ['portfolio as certified: breaches', b0, 0],
    ['portfolio as certified: on watch', w0, 29],
    ['portfolio as certified: comfortable', c0, 171],
    ['recalculated: breaches', b1, 6],
    ['recalculated: on watch', w1, 37],
    ['recalculated: comfortable', c1, 157],
  ];
}
