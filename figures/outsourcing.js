import { lerp, span, inOut, out, el, set, hatch } from './kit.js';

/* ------------------------------------------------------------------ */
/* Outsourcing: a bank's EU entities hold 300 contracts for ICT services. Under
   DORA every such contract must contain the terms in Art. 30(2)(a) to (i); a
   contract supporting a critical or important function (Art. 3(22)) must also
   contain the terms in Art. 30(3)(a) to (f), among them unrestricted access,
   inspection and audit rights (e) and an exit strategy with a transition period
   (f). The register of information (Art. 28(3)) marks which contracts support
   critical or important functions. A sample of ten contracts is read clause by
   clause; across all 300 each contract is placed by its worst gap. The control
   is how many contracts count as critical or important: the classification
   decides which contracts owe the higher bar. */

const TOTAL = 300;
const CRIT = 64;            // contracts for critical or important functions, as classified
const NONCRIT_GAPS = 71;    // non-critical contracts missing an Art. 30(2) term

// Each contract counted once, by its worst gap. Contracts added to the critical
// set by a broader classification were never negotiated to the Art. 30(3) bar:
// half lack an exit strategy, a quarter full audit rights, a quarter other terms.
function tally(v) {
  const d = v - CRIT;
  const k = d < 0 ? v / CRIT : 1;
  const up = Math.max(0, d);
  const exit = 9 * k + .5 * up;
  const audit = 14 * k + .25 * up;
  const other = 6 * k + .25 * up;
  const critTerms = 5 * k;
  const critComplete = 30 * k;
  const nonGaps = NONCRIT_GAPS * (TOTAL - v) / (TOTAL - CRIT);
  return { exit, audit, other, terms: critTerms + nonGaps, complete: critComplete + (TOTAL - v - nonGaps) };
}

function counts(v) {
  const t = tally(v);
  const exit = Math.round(t.exit), audit = Math.round(t.audit), other = Math.round(t.other), terms = Math.round(t.terms);
  return { exit, audit, other, terms, complete: TOTAL - exit - audit - other - terms };
}

const found = v => { const c = counts(v); return c.exit + c.audit; };

const A = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
const B = ['a', 'b', 'c', 'd', 'e', 'f'];

// A sample of ten contracts. T: the classification count at which the contract's
// function counts as critical or important (0: always; Infinity: never).
// a, b: the Art. 30(2) and Art. 30(3) terms missing from the contract.
const ROWS = [
  { name: 'Core banking', T: 0, a: [], b: ['f'] },
  { name: 'Payments', T: 0, a: [], b: ['e'] },
  { name: 'Market data', T: 0, a: ['b'], b: [] },
  { name: 'Fraud alerts', T: 56, a: [], b: ['a'] },
  { name: 'Cloud email', T: Infinity, a: ['i'], b: [] },
  { name: 'HR software', T: Infinity, a: [], b: [] },
  { name: 'Backups', T: 84, a: ['d'], b: ['e', 'f'] },
  { name: 'Reporting', T: 100, a: [], b: ['f'] },
  { name: 'Printing', T: Infinity, a: ['h'], b: [] },
  { name: 'Chat support', T: 116, a: ['b'], b: ['c', 'e'] },
];

export default function outsourcing(svg, W) {
  const side = W >= 600;
  const big = W >= 900;
  const pattern = hatch(svg);
  const accentPattern = hatch(svg, true);
  const CH = 7.04; // IBM Plex Mono 11px advance with .04em tracking

  // Phases
  const T = { rows: [.2, 2.2], scanA: 2.6, scanB: 6.2, rank: 9.2, first: 12.2, end: 14.6 };
  const perA = .36, perB = .42;

  // Matrix geometry
  const labelW = big ? 170 : side ? 124 : 104;
  const step = big ? 22 : side ? 16 : Math.max(7.6, Math.min(12, (W - labelW - 10) / 15.6));
  const gapAB = side ? step + 8 : step * .6 + 6;
  const x0A = labelW, x0B = labelW + 9 * step + gapAB;
  const colX = (blk, c) => (blk ? x0B : x0A) + c * step + step / 2;
  const matrixRight = x0B + 6 * step;
  const head1 = side ? 44 : 40, head2 = head1 + (side ? 16 : 15), lettersY = head2 + (side ? 18 : 20);
  const rowTop = lettersY + (side ? 24 : 21);
  const rowStep = big ? 22 : side ? 20 : 18;
  const rowY = i => rowTop + i * rowStep;
  const cs = Math.max(5, Math.min(10, step * .5));
  const lastRow = rowY(ROWS.length - 1);

  // Panel geometry: beside the matrix, or below it on phones.
  const bx0 = side ? matrixRight + (big ? 48 : 30) : 0;
  const bTitle = side ? head1 : lastRow + 34;
  const bRow0 = side ? lettersY + 4 : bTitle + 24;
  const bStep = side ? 50 : 34;
  const countW = 30;
  const barMax = W - bx0 - countW - 4;
  const barScale = barMax / 90;
  const H = Math.round(side ? Math.max(lastRow + 18, bRow0 + 4 * bStep + 16) : bRow0 + 4 * bStep + 10);

  // Top line
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  const regText = side ? 'Register · 300 contracts' : '';
  if (side) el(svg, 'text', { x: W, y: 12, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, regText);

  // Scan head sits behind the cells.
  const head = el(svg, 'rect', { y: lettersY - 12, height: lastRow + 8 - (lettersY - 12), width: step, class: 'fig-fill-line' });

  // Block headers
  const hdrA = el(svg, 'g'), hdrB = el(svg, 'g');
  el(hdrA, 'text', { x: x0A, y: head1, class: 'fig-t fig-strong' }, side ? 'Every contract' : 'All');
  el(hdrA, 'text', { x: x0A, y: head2, class: 'fig-t fig-quiet' }, side ? 'Art. 30(2)' : '30(2)');
  el(hdrB, 'text', { x: x0B, y: head1, class: 'fig-t fig-strong' }, side ? 'If critical' : 'Critical');
  el(hdrB, 'text', { x: x0B, y: head2, class: 'fig-t fig-quiet' }, side ? 'Art. 30(3)' : '30(3)');
  A.forEach((l, c) => el(hdrA, 'text', { x: colX(0, c), y: lettersY, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, l));
  B.forEach((l, c) => el(hdrB, 'text', { x: colX(1, c), y: lettersY, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, l));
  el(svg, 'line', { x1: 0, x2: matrixRight, y1: lettersY + 7, y2: lettersY + 7, class: 'fig-rule' });
  el(svg, 'text', { x: 0, y: lettersY, class: 'fig-t fig-quiet' }, big ? 'Contract · sample of 10' : side ? 'Sample of 10' : 'Sample');

  // Rows
  const rows = ROWS.map((r, i) => {
    const y = rowY(i), cy = y - 4;
    const g = el(svg, 'g');
    const ring = el(g, 'circle', { cx: 3.5, cy, r: 3, class: 'fig-line-quiet' });
    const dot = el(g, 'circle', { cx: 3.5, cy, r: 3.4, class: 'fig-net' });
    const label = el(g, 'text', { x: 12, y, class: 'fig-t' }, r.name);
    const cell = (blk, c, letter) => {
      const x = colX(blk, c);
      const missing = (blk ? r.b : r.a).includes(letter);
      const hot = blk && missing && (letter === 'e' || letter === 'f');
      const pend = el(g, 'circle', { cx: x, cy, r: 1.2, class: 'fig-fill-quiet' });
      const mark = missing
        ? el(g, 'rect', { x: x - cs / 2 - 1, y: cy - cs / 2 - 1, width: cs + 2, height: cs + 2, fill: pattern, class: 'fig-coll' })
        : el(g, 'rect', { x: x - cs / 2, y: cy - cs / 2, width: cs, height: cs, class: 'fig-net' });
      return { blk, c, missing, hot, pend, mark, x, cy };
    };
    const cells = [...A.map((l, c) => cell(0, c, l)), ...B.map((l, c) => cell(1, c, l))];
    return { r, i, g, ring, dot, label, cells };
  });

  // Ranked panel
  const panel = el(svg, 'g');
  el(panel, 'text', { x: bx0, y: bTitle, class: 'fig-t fig-strong' }, side ? 'Worst gap · 300 contracts' : 'Worst gap · all 300 contracts');
  const cats = [
    { key: 'exit', name: 'No exit strategy', cite: 'Critical · Art. 30(3)(f)', hot: true },
    { key: 'audit', name: 'Audit rights limited', cite: 'Critical · Art. 30(3)(e)', hot: true },
    { key: 'other', name: 'Other critical terms', cite: 'Critical · Art. 30(3)(a) to (d)' },
    { key: 'terms', name: side ? 'Terms every contract needs' : 'Terms for all contracts', cite: 'Art. 30(2)' },
  ];
  const nameFits = cats.every(c => c.name.length * CH + countW + 8 <= W - bx0);
  if (!nameFits) cats[3].name = 'Art. 30(2) terms';
  cats.forEach((c, i) => {
    const y = bRow0 + i * bStep;
    c.g = el(panel, 'g');
    c.label = el(c.g, 'text', { x: bx0, y, class: 'fig-t fig-strong' }, c.name);
    c.num = el(c.g, 'text', { x: W, y, 'text-anchor': 'end', class: 'fig-t fig-strong' });
    c.bar = el(c.g, 'rect', { x: bx0, y: y + 6, height: 9, fill: c.hot ? accentPattern : pattern, class: 'fig-coll' });
    if (c.hot) c.bar.setAttribute('style', 'stroke: var(--fig-accent)');
    const cite = c.cite.length * CH <= W - bx0 ? c.cite : c.cite.replace('Critical · ', '');
    if (side) el(c.g, 'text', { x: bx0, y: y + 30, class: 'fig-t fig-quiet' }, cite);
  });
  const complete = el(panel, 'text', { x: bx0, y: bRow0 + 4 * bStep + (side ? 4 : -6), class: 'fig-t fig-quiet' });

  function render(t, v = CRIT) {
    const c = counts(v);
    const R = c.exit + c.audit;
    const n = Math.round(v);
    const done = t >= T.first;
    ticker.textContent = side
      ? (t < T.scanA ? `300 contracts · ${n} critical or important`
        : t < T.scanB ? 'Art. 30(2) · nine terms in every contract'
        : t < T.rank ? 'Art. 30(3) · six more where the function is critical'
        : !done ? 'Each contract placed by its worst gap'
        : `${R} critical contracts lack exit or audit terms`)
      : (t < T.scanA ? `300 contracts · ${n} critical`
        : t < T.scanB ? 'Art. 30(2) · 9 terms · all'
        : t < T.rank ? 'Art. 30(3) · 6 more · critical'
        : !done ? 'Worst gap first · 300'
        : `${R} critical, first in line`);
    ticker.setAttribute('class', `fig-t ${done ? 'fig-accent' : 'fig-strong'}`);
    ticker.setAttribute('opacity', span(t, .1, .5));

    const hdrK = span(t, .1, .6);
    hdrA.setAttribute('opacity', hdrK);
    hdrB.setAttribute('opacity', hdrK);

    // Scan head: across the Art. 30(2) columns, then the Art. 30(3) columns.
    const aEnd = T.scanA + 9 * perA, bEnd = T.scanB + 6 * perB;
    let hx = null;
    if (t >= T.scanA && t < aEnd + .2) hx = lerp(colX(0, 0), colX(0, 8), span(t, T.scanA, aEnd - perA));
    else if (t >= T.scanB && t < bEnd + .2) hx = lerp(colX(1, 0), colX(1, 5), span(t, T.scanB, bEnd - perB));
    set(head, { x: (hx ?? 0) - step / 2, opacity: hx === null ? 0 : 1 });

    rows.forEach(row => {
      const { r, i } = row;
      const appear = span(t, T.rows[0] + i * .14, T.rows[0] + i * .14 + .45);
      row.g.setAttribute('opacity', appear);
      // The register marks the function as critical or important.
      const crit = r.T === 0 ? 1 : r.T === Infinity ? 0 : span(v, r.T - 6, r.T + 2);
      const critShown = crit * span(t, T.rows[1] - .5, T.rows[1]);
      row.dot.setAttribute('opacity', critShown);
      row.ring.setAttribute('opacity', 1 - critShown);
      row.label.setAttribute('class', `fig-t ${crit > .5 ? 'fig-strong' : 'fig-quiet'}`);
      row.cells.forEach(cell => {
        const at = cell.blk ? T.scanB + cell.c * perB : T.scanA + cell.c * perA;
        const seen = span(t, at + .08 + i * .012, at + .3 + i * .012);
        const need = cell.blk ? crit : 1;
        const k = seen * need;
        cell.pend.setAttribute('opacity', 1 - k);
        cell.mark.setAttribute('opacity', k);
        if (cell.hot) {
          const hot = k * span(t, T.scanB + 6 * perB, T.scanB + 6 * perB + .5);
          if (hot > .5) { cell.mark.setAttribute('fill', accentPattern); cell.mark.setAttribute('style', 'stroke: var(--fig-accent)'); }
          else { cell.mark.setAttribute('fill', pattern); cell.mark.removeAttribute('style'); }
        }
      });
    });

    // Ranked across all 300.
    panel.setAttribute('opacity', span(t, T.rank, T.rank + .4));
    const tl = tally(v);
    cats.forEach((cat, i) => {
      const grow = inOut(span(t, T.rank + .3 + i * .35, T.rank + 1.3 + i * .35));
      set(cat.bar, { width: Math.max(0, tl[cat.key] * barScale * grow) });
      cat.num.textContent = String(Math.round(c[cat.key] * (grow > .98 ? 1 : grow)));
      const focus = cat.hot ? 1 : lerp(1, .42, out(span(t, T.first, T.first + .6)));
      cat.g.setAttribute('opacity', focus);
      cat.num.setAttribute('class', `fig-t ${cat.hot && done ? 'fig-accent' : 'fig-strong'}`);
    });
    complete.textContent = `Meet every term · ${c.complete}`;
    complete.setAttribute('opacity', span(t, T.rank + 1.9, T.rank + 2.3) * lerp(1, .6, span(t, T.first, T.first + .6)));
  }

  // Notes on free space: after each block's article line, and by the register count.
  const noteAX = x0A + (side ? 10 : 5) * CH + 13;
  const noteBX = x0B + (side ? 10 : 5) * CH + 13;
  const notes = [
    { x: noteAX, y: head2 - 2, title: 'Terms every contract needs',
      text: 'Article 30(2) requires every contract for ICT services to set out at least: a full description of the services, with subcontracting conditions where the service supports a critical or important function, where services run and data is stored, data protection, access to and return of data on insolvency or exit, service levels, assistance in an incident, cooperation with the authorities, termination rights with notice periods, and security training.',
      cite: 'DORA, Regulation (EU) 2022/2554, Art. 30(2)(a) to (i)' },
    { x: noteBX, y: head2 - 2, title: 'If the function is critical or important',
      text: 'A function is critical or important if its disruption would impair the bank’s performance, the soundness or continuity of its services, or its compliance with its authorization. Contracts supporting it need six more terms: unrestricted access, inspection and audit rights for the bank and its supervisor, with alternative assurance levels allowed, and an exit strategy with a mandatory transition period. The bank needs its own exit plan too.',
      cite: 'DORA Art. 3(22) · Art. 30(3)(a) to (f) · Art. 28(8)' },
    { x: side ? W - regText.length * CH - 14 : W - 12, y: 10, title: 'The register of information',
      text: 'Each entity keeps a register of all its ICT contracts, at entity and group level, marking those that support critical or important functions. It reports on new arrangements at least yearly, gives the supervisor the full register on request, and must tell the supervisor in good time of planned critical arrangements and when a function becomes critical. In 2025 the supervisory authorities used register data to designate critical providers.',
      cite: 'DORA Art. 28(3) · Implementing Regulation (EU) 2024/2956 · European supervisory authorities, 18 November 2025' },
  ];

  return {
    H,
    duration: T.end,
    steps: [
      { a: 0, b: T.scanA, label: 'Three hundred contracts',
        say: 'The bank’s EU entities hold 300 contracts for ICT services. Each is recorded in a register of information, which marks the 64 that support critical or important functions.' },
      { a: T.scanA, b: T.scanB, label: 'Nine terms in every contract',
        say: 'Article 30(2) of DORA lists nine terms every ICT contract must contain, from a full description of the services and where data is kept to termination rights. Ruth reads each contract against all nine.' },
      { a: T.scanB, b: T.rank, label: 'Six more where it is critical',
        say: 'Contracts that support critical or important functions owe six more terms under Article 30(3). Here two are missing where they matter most: an exit strategy and full audit rights.' },
      { a: T.rank, b: T.first, label: 'Ranked by consequence',
        say: 'Across all 300 contracts, each is placed by its worst gap: a missing exit strategy first, then limited audit rights, then other critical terms, then the terms every contract needs.' },
      { a: T.first, b: T.end, label: 'The worst gaps go first',
        say: '23 contracts for critical or important functions lack an exit strategy or full audit rights. The bank renegotiates those first, because its supervisor reads the register and is examining third-party risk and exit.' },
    ],
    result: {
      value: v => found(v), decimals: 0, at: T.first + .2,
      label: 'contracts for critical or important functions lack an exit strategy or full audit rights',
    },
    control: {
      label: 'What if this many contracts count as critical or important',
      min: 48, max: 120, step: 1, value: CRIT,
      marks: [{ v: CRIT, label: 'As classified' }, { v: 120, label: 'Broad reading' }],
      format: v => `${Math.round(v)} of 300`,
      say: v => {
        const R = found(v);
        if (v === CRIT) return `As classified, 64 contracts support critical or important functions, and ${R} of them lack an exit strategy or full audit rights.`;
        if (v > CRIT) return `If ${v} contracts count as critical or important, ${v - CRIT} more must meet the Article 30(3) terms. Most were never negotiated to that standard, so ${R} now lack an exit strategy or full audit rights, up from 23.`;
        return `If only ${v} contracts count as critical or important, the count falls to ${R}. But the classification must hold up: the supervisor sees it in the register, and the bank must report when a function becomes critical.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  const c = counts(CRIT), wide = counts(120), narrow = counts(48);
  const sum = x => x.exit + x.audit + x.other + x.terms + x.complete;
  const t = tally(CRIT);
  return [
    ['every contract counted once, as classified', sum(c), TOTAL],
    ['every contract counted once, broad reading', sum(wide), TOTAL],
    ['every contract counted once, narrow reading', sum(narrow), TOTAL],
    ['critical contracts add up, as classified', t.exit + t.audit + t.other + 5 + 30, CRIT],
    ['non-critical contracts add up, as classified', NONCRIT_GAPS + (t.complete - 30), TOTAL - CRIT],
    ['headline: no exit strategy plus limited audit rights', found(CRIT), 23],
    ['no exit strategy, as classified', c.exit, 9],
    ['limited audit rights, as classified', c.audit, 14],
    ['broad reading: 56 more critical contracts', found(120), 23 + .75 * 56],
    ['sample: critical rows as classified', ROWS.filter(r => r.T <= CRIT).length, 4],
    ['Art. 30(2) has nine terms, Art. 30(3) six', A.length + B.length, 15],
  ];
}
