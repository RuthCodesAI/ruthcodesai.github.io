import { lerp, span, inOut, out, el, set } from './kit.js';

/* ------------------------------------------------------------------ */
/* Telecoms: a group with six operating companies, each licensed in its own
   country. An investor agrees to buy 60% of one sub-holding. Control of the
   three operators beneath it passes indirectly, so their licences, financings
   and supply contracts each need reading for consents; the group facility's
   disposal clause needs lender consent too. Operators outside the sold branch
   are untouched. Illustrative: no facts about any real country or operator.
   The control is the stake: above 25% the foreign-investment reviews bite,
   above 50% control passes and the change-of-control consents with it; the
   group facility restricts any disposal. Thresholds are assumed for the example. */
const KIND = { R: 'Regulator', F: 'FDI review', L: 'Lenders', S: 'Suppliers' };
const OPCOS = [
  { key: 'F', parent: 'H' },
  { key: 'A', parent: 'S1' },
  { key: 'B', parent: 'S1' },
  { key: 'C', parent: 'S2', tags: [['R'], ['F'], ['L'], ['S', 2]] },
  { key: 'D', parent: 'S2', tags: [['R'], ['S', 1]] },
  { key: 'E', parent: 'S2', tags: [['R'], ['F'], ['L'], ['S', 3]] },
];
const STAKE = 60, FDI_AT = 25, CONTROL_AT = 50;
const kFDI = v => span(v, FDI_AT, FDI_AT + 1);         // more than 25%
const kCTL = v => span(v, CONTROL_AT, CONTROL_AT + 1); // more than 50%
const need = (kind, v) => (kind === 'F' ? kFDI(v) : kCTL(v));
const counts = v => ({ R: 3 * kCTL(v), F: 2 * kFDI(v), L: 1 + 2 * kCTL(v), S: 6 * kCTL(v) });
const total = v => Object.values(counts(v)).reduce((a, b) => a + b, 0);
// A label's drawn width: measured once it is on the page, else 7.1 px a character
// (11px mono with its letter spacing).
const textW = node => {
  const m = node.getComputedTextLength ? node.getComputedTextLength() : 0;
  return m > 0 ? m : node.textContent.length * 7.1;
};

export default function telecoms(svg, W, opts = {}) {
  const compact = W < 560;
  const tally = [['R', 'Regulators'], ['F', 'FDI reviews'], ['L', 'Lenders'], ['S', 'Suppliers']];
  const T = { sale: 2.6, pass: 5.0, read: 7.6, sum: 11.0, end: 14 };
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  const edges = [];      // quiet structure
  const control = [];    // ink overlays that carry control down
  const chipsAll = [];   // { g, at, kind }
  const nodes = {};      // key -> { box, text, level }
  const tallyNums = {};  // kind -> text
  let investor, buyArrow, buyText, buyLabel, quietNotes = [], tallyG, totalText, H, notes;

  const chip = (parent, x, y, w, text, at, kind) => {
    const g = el(parent, 'g');
    el(g, 'rect', { x, y: y - 12, width: w, height: 17, class: 'fig-node' });
    el(g, 'text', { x: x + w / 2, y, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, text);
    chipsAll.push({ g, at, kind });
    return g;
  };

  if (!compact) {
    const tight = (opts.maxH ?? 1e4) < 380;
    const colW = W / 6;
    const xo = i => colW * (i + .5);
    const Y = tight ? { P: 38, H: 86, S: 134, O: 188 } : { P: 40, H: 96, S: 152, O: 214 };
    const chipTop = tight ? 46 : 50, chipGap = tight ? 20 : 22;
    const chipY = j => Y.O + chipTop + j * chipGap;
    const bh = 24;
    const boxW = { P: 150, H: 110, S: Math.min(124, colW * 1.1), O: Math.min(colW - 12, 118) };
    const pos = {
      P: [xo(2.5), Y.P], H: [xo(2.5), Y.H], S1: [xo(1.5), Y.S], S2: [xo(4), Y.S],
    };
    OPCOS.forEach((o, i) => { pos[o.key] = [xo(i), Y.O]; });
    const parentOf = { H: 'P', S1: 'H', S2: 'H' };
    OPCOS.forEach(o => { parentOf[o.key] = o.parent; });
    const midY = (a, b) => (a + b) / 2;
    // Edges: orthogonal, quiet.
    for (const [child, par] of Object.entries(parentOf)) {
      const [cx, cy] = pos[child], [px, py] = pos[par];
      const my = par === 'H' && child.length === 1 ? midY(Y.H, Y.S) : midY(py, cy);
      const d = `M${px} ${py + bh / 2} V ${my} H ${cx} V ${cy - bh / 2}`;
      edges.push({ node: el(svg, 'path', { d, class: 'fig-edge-quiet' }), level: cy });
      if (par === 'S2') {
        const ov = el(svg, 'path', { d, pathLength: 1, class: 'fig-edge', style: 'stroke-width: 2.2' });
        control.push({ node: ov, key: child });
      }
    }
    const label = { P: 'Parent · listed', H: 'Holding', S1: 'Sub-holding 1', S2: 'Sub-holding 2' };
    for (const key of ['P', 'H', 'S1', 'S2', ...OPCOS.map(o => o.key)]) {
      const [x, y] = pos[key];
      const w = key.length === 1 && key !== 'P' && key !== 'H' ? boxW.O : boxW[key[0]];
      const g = el(svg, 'g');
      const box = el(g, 'rect', { x: x - w / 2, y: y - bh / 2, width: w, height: bh, class: 'fig-node' });
      const text = el(g, 'text', { x, y: y + 4, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, label[key] || `Opco ${key}`);
      if (label[key] === undefined) el(g, 'text', { x, y: y + bh / 2 + 15, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, `Country ${key}`);
      nodes[key] = { g, box, text, level: y };
    }
    // Investor buys a stake in Sub-holding 2.
    const ix = W - 46, iy = Y.H;
    investor = el(svg, 'g');
    el(investor, 'rect', { x: ix - 46, y: iy - bh / 2, width: 92, height: bh, class: 'fig-node' });
    el(investor, 'text', { x: ix, y: iy + 4, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, 'Investor');
    const s2r = pos.S2[0] + boxW.S / 2;
    buyArrow = el(svg, 'path', { d: `M${ix} ${iy + bh / 2} V ${Y.S} H ${s2r + 6}`, pathLength: 1, class: 'fig-edge', style: 'stroke-width: 1.6' });
    buyLabel = el(svg, 'g');
    el(buyLabel, 'path', { d: `M${s2r + 12} ${Y.S - 5} L ${s2r + 4} ${Y.S} L ${s2r + 12} ${Y.S + 5}`, class: 'fig-stroke' });
    buyText = el(buyLabel, 'text', { x: (s2r + ix) / 2, y: Y.S + 18, 'text-anchor': 'middle', class: 'fig-t fig-strong' });
    // Consents under each operator, and the group facility at the holding.
    const chipW = Math.min(boxW.O, 96);
    OPCOS.forEach((o, i) => {
      const x = xo(i) - chipW / 2;
      if (!o.tags) {
        quietNotes.push(el(svg, 'text', { x: xo(i), y: chipY(0), 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, 'No consent'));
        return;
      }
      o.tags.forEach(([k, n], j) => chip(svg, x, chipY(j), chipW, n ? `${KIND[k]} ${n}` : KIND[k], T.read + .3 + (i - 3) * .7 + j * .16, k));
    });
    const hl = pos.H[0] - boxW.H / 2 - 14 - 84;
    chip(svg, hl, Y.H + 4, 84, 'Lenders', T.read + 2.5);
    const hNote = el(svg, 'text', { x: hl - 10, y: Y.H + 4, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'Group facility');
    chipsAll.push({ g: hNote, at: T.read + 2.6 });
    // Tally
    const ty = chipY(3) + (tight ? 36 : 40);
    tallyG = el(svg, 'g');
    el(tallyG, 'line', { x1: 0, x2: W, y1: ty - 26, y2: ty - 26, class: 'fig-rule' });
    const step = W >= 820 ? 150 : 112;
    let tallyEnd = 0;
    tally.forEach(([k, name], i) => {
      tallyNums[k] = el(tallyG, 'text', { x: i * step, y: ty + 4, class: 'fig-t fig-xl fig-strong' });
      const nm = el(tallyG, 'text', { x: i * step + 22, y: ty, class: 'fig-t fig-quiet' }, name);
      tallyEnd = Math.max(tallyEnd, i * step + 22 + textW(nm));
    });
    // The total sits at the right of the tally when the longest wording fits
    // there, and on its own line beneath it when it does not.
    totalText = el(tallyG, 'text', { class: 'fig-t fig-strong' }, '14 consents before signing');
    const beside = tallyEnd + 24 + textW(totalText) <= W;
    set(totalText, beside ? { x: W, y: ty, 'text-anchor': 'end' } : { x: 0, y: ty + 30, 'text-anchor': 'start' });
    H = beside ? ty + 10 : ty + 36;
    notes = [
      { x: xo(4), y: chipY(3) - 4, ...NOTE.control },
      { x: W - 76, y: midY(Y.H, Y.S), ...NOTE.fdi },
      { x: hl + 42, y: Y.H - 26, ...NOTE.facility },
    ];
  } else {
    // Phones: the same structure as an indented tree.
    const rowH = 25, top = 42, ind = 14;
    const narrow = W < 300;
    const op = k => narrow ? `Opco ${k}` : `Opco ${k} · Country ${k}`;
    const rows = [
      ['P', 0, 'Parent · listed'], ['H', 1, 'Holding'], ['F', 2, op('F')],
      ['S1', 2, 'Sub-holding 1'], ['A', 3, op('A')], ['B', 3, op('B')],
      ['S2', 2, 'Sub-holding 2'], ['C', 3, op('C')], ['D', 3, op('D')], ['E', 3, op('E')],
    ];
    const yOf = {};
    rows.forEach(([key, lvl, text], r) => {
      const y = top + r * rowH;
      yOf[key] = { y, lvl };
      const g = el(svg, 'g');
      const x = lvl * ind;
      const box = el(g, 'rect', { x, y: y - 9, width: 9, height: 9, class: 'fig-node' });
      const label = el(g, 'text', { x: x + 15, y, class: `fig-t ${key.length === 1 && 'ABCDEF'.includes(key) ? '' : 'fig-strong'}` }, text);
      nodes[key] = { g, box, text: label, level: y };
    });
    const parentOf = { H: 'P', F: 'H', S1: 'H', S2: 'H', A: 'S1', B: 'S1', C: 'S2', D: 'S2', E: 'S2' };
    for (const [child, par] of Object.entries(parentOf)) {
      const c = yOf[child], p = yOf[par];
      const x = p.lvl * ind + 4.5;
      const d = `M${x} ${p.y} V ${c.y - 4.5} H ${c.lvl * ind}`;
      edges.push({ node: el(svg, 'path', { d, class: 'fig-edge-quiet' }), level: c.y });
      if (par === 'S2') control.push({ node: el(svg, 'path', { d, pathLength: 1, class: 'fig-edge', style: 'stroke-width: 2' }), key: child });
    }
    investor = el(svg, 'g');
    buyArrow = el(svg, 'path', { d: '' });
    buyLabel = el(svg, 'g');
    buyText = el(buyLabel, 'text', { x: W, y: yOf.S2.y, 'text-anchor': 'end', class: 'fig-t fig-strong' });
    buyText.dataset.narrow = narrow ? '1' : '';
    // Letter chips, right-aligned on each row.
    const letterChips = (key, tags, at) => {
      let x = W;
      [...tags].reverse().forEach(([k, n], j) => {
        const text = n ? `${k}${n}` : k;
        const w = n ? 22 : 15;
        x -= w;
        chip(svg, x, yOf[key].y + 3, w, text, at + (tags.length - 1 - j) * .16, key === 'H' ? undefined : k);
        x -= 4;
      });
    };
    OPCOS.forEach((o, i) => {
      if (o.tags) letterChips(o.key, o.tags, T.read + .3 + (i - 3) * .7);
      else quietNotes.push(el(svg, 'text', { x: W, y: yOf[o.key].y, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, '·'));
    });
    letterChips('H', [['L']], T.read + 2.5);
    const ly = top + rows.length * rowH + 6;
    const legend = el(svg, 'g');
    el(legend, 'text', { x: 0, y: ly, class: 'fig-t fig-quiet' }, 'R regulator · F foreign investment');
    el(legend, 'text', { x: 0, y: ly + 16, class: 'fig-t fig-quiet' }, 'L lenders · S suppliers');
    chipsAll.push({ g: legend, at: T.read + .2 });
    tallyG = el(svg, 'g');
    const ty = ly + 50;
    el(tallyG, 'line', { x1: 0, x2: W, y1: ty - 20, y2: ty - 20, class: 'fig-rule' });
    totalText = el(tallyG, 'text', { x: 0, y: ty, class: 'fig-t fig-strong' });
    const t1 = el(tallyG, 'text', { x: 0, y: ty + 20, class: 'fig-t fig-quiet' });
    const t2 = el(tallyG, 'text', { x: 0, y: ty + 40, class: 'fig-t fig-quiet' });
    tallyNums.lines = [t1, t2];
    H = ty + 46;
    // Notes stand at the right of the tally, beside the count each explains.
    notes = [
      { x: W - 12, y: ty - 4, ...NOTE.control },
      { x: W - 12, y: ty + 16, ...NOTE.fdi },
      { x: W - 12, y: ty + 36, ...NOTE.facility },
    ];
  }

  // When control reaches each node.
  const affected = { S2: T.sale + 1.7, C: T.pass + 1.0, D: T.pass + 1.5, E: T.pass + 2.0 };

  function render(t, v = STAKE) {
    const pct = `${Math.round(v)}%`;
    const kc = kCTL(v);
    const n = Math.round(total(v));
    const consents = `${n} consent${n === 1 ? '' : 's'} before signing`;
    const lines = compact
      ? ['Six operators, six licences', `Investor buys ${pct}`, kc > .5 ? 'Control passes to C, D, E' : 'Control stays with the group', 'Licences and contracts read', consents]
      : ['A group with six operators, each licensed in its own country', `An investor agrees to buy ${pct} of Sub-holding 2`,
        kc > .5 ? 'Control of Opcos C, D and E passes indirectly' : 'Control of Opcos C, D and E stays with the group',
        'Licences, financings and supply contracts read', n === 14 ? 'Every consent known before signing' : consents];
    ticker.textContent = lines[t < T.sale ? 0 : t < T.pass ? 1 : t < T.read ? 2 : t < T.sum ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));

    // The structure appears top-down.
    const levels = [...new Set(Object.values(nodes).map(n => n.level))].sort((a, b) => a - b);
    const appear = lvl => .2 + levels.indexOf(lvl) * (compact ? .16 : .45);
    for (const [key, nd] of Object.entries(nodes)) {
      nd.g.setAttribute('opacity', out(span(t, appear(nd.level), appear(nd.level) + .5)));
      const at = affected[key];
      const k = at === undefined ? 0 : span(t, at, at + .35) * kc;
      nd.box.setAttribute('class', k > .5 ? 'fig-net' : 'fig-node');
      if (!compact) {
        nd.text.setAttribute('class', `fig-t ${k > .5 ? 'fig-inv' : 'fig-strong'}`);
        nd.text.setAttribute('style', k > .5 ? 'stroke: var(--ink)' : '');
      }
    }
    edges.forEach(e => e.node.setAttribute('opacity', span(t, appear(e.level) - .3, appear(e.level) + .2)));

    investor.setAttribute('opacity', span(t, T.sale + .2, T.sale + .6));
    set(buyArrow, { 'stroke-dasharray': 1, 'stroke-dashoffset': 1 - inOut(span(t, T.sale + .6, T.sale + 1.6)) });
    buyText.textContent = compact ? (buyText.dataset.narrow ? `← Investor ${pct}` : `← Investor buys ${pct}`) : `Buys ${pct}`;
    buyLabel.setAttribute('opacity', span(t, T.sale + 1.3, T.sale + 1.7));

    control.forEach(c => {
      const at = affected[c.key];
      const k = inOut(span(t, at - .9, at));
      set(c.node, { 'stroke-dasharray': 1, 'stroke-dashoffset': 1 - k, opacity: k > 0 ? kc : 0 });
    });

    // A consent the stake does not trigger stays faint.
    chipsAll.forEach(c => {
      const k = out(span(t, c.at, c.at + .35));
      const live = c.kind ? need(c.kind, v) : 1;
      set(c.g, { opacity: k * lerp(.2, 1, live), transform: `translate(0 ${(1 - k) * 4})` });
    });
    quietNotes.forEach(q => q.setAttribute('opacity', span(t, T.read + 2.9, T.read + 3.3)));

    const c = counts(v);
    const r = x => String(Math.round(x));
    if (compact) {
      tallyNums.lines[0].textContent = `Regulators ${r(c.R)} · FDI reviews ${r(c.F)}`;
      tallyNums.lines[1].textContent = `Lenders ${r(c.L)} · Suppliers ${r(c.S)}`;
    } else for (const k of ['R', 'F', 'L', 'S']) tallyNums[k].textContent = r(c[k]);
    totalText.textContent = consents;
    totalText.setAttribute('class', `fig-t ${t >= T.sum + .2 ? 'fig-accent' : 'fig-strong'}`);
    tallyG.setAttribute('opacity', span(t, T.sum + .2, T.sum + .8));
  }

  return {
    H,
    duration: T.end,
    steps: [
      { a: 0, b: T.sale, label: 'One group, six operators',
        say: 'A listed parent holds six operating companies through a holding and two sub-holdings, and each operator is licensed in its own country.' },
      { a: T.sale, b: T.pass, label: 'A stake in a holding is sold',
        say: 'An investor agrees to buy 60% of Sub-holding 2, which sits above three of the operators.' },
      { a: T.pass, b: T.read, label: 'Control passes down the chain',
        say: 'A majority of Sub-holding 2 gives the investor indirect control of Opcos C, D and E, which licences and contracts usually treat as a change of control although no operator’s shares change hands.' },
      { a: T.read, b: T.sum, label: 'Each licence and contract read',
        say: 'Each document’s own test is applied to the deal: consent or notice from regulators in three countries, two foreign-investment reviews, lenders at C, at E and under the group facility, and six suppliers.' },
      { a: T.sum, b: T.end, label: 'Every consent, before signing',
        say: 'In all, 14 consents. Ruth recalculates the count whenever the stake, the structure or a national rule changes, keeping the conditions and timetable current for sign-off.' },
    ],
    result: {
      value: v => Math.round(total(v)), decimals: 0, before: '', after: '', at: T.sum + .4,
      label: v => (kCTL(v) > .5 ? 'consents before signing: control of Opcos C, D and E passes'
        : kFDI(v) > .5 ? 'consents before signing: two foreign-investment reviews and the group facility'
          : 'consent before signing: only the group facility’s disposal clause'),
    },
    control: {
      label: 'What if the investor buys a stake of',
      min: 10, max: 100, step: 1, value: STAKE,
      marks: [{ v: FDI_AT, label: 'FDI threshold' }, { v: CONTROL_AT, label: 'Control' }],
      format: v => `${Math.round(v)}%`,
      say: v => {
        const p = Math.round(v);
        if (kCTL(v) > .5) return `A ${p}% stake gives the investor control of Sub-holding 2 and, through it, of Opcos C, D and E, so 14 consents are needed before signing.`;
        if (kFDI(v) > .5) return `A ${p}% stake stays below control, so the licences and change-of-control clauses are not triggered, but it passes the 25% foreign-investment threshold: 3 consents, counting the group facility.`;
        return `A ${p}% stake is below the thresholds assumed here, so only the group facility’s disposal clause needs the lenders’ consent. Real regimes can reach lower stakes, so each country’s test still needs checking.`;
      },
    },
    notes,
    render,
  };
}

const NOTE = {
  control: {
    title: 'Indirect change of control',
    text: 'Licences, financings and supply contracts usually define control to include control held through intermediate companies. Selling a majority of Sub-holding 2 therefore changes control of Opcos C, D and E although none of their shares moves. Each document’s own definition and threshold decides, and they differ.',
    cite: 'Licence conditions and contracts, change-of-control clauses (terms vary by document and country)',
  },
  fdi: {
    title: 'Foreign-investment screening',
    text: 'Screening regimes can reach stakes below majority control. In the UK a person gains control of a qualifying entity by crossing 25%, 50% or 75% of shares or votes, by acquiring the power to secure or block resolutions, or by acquiring an interest that gives material influence over its policy. Thresholds, sectors and whether filing is mandatory differ by country.',
    cite: 'UK National Security and Investment Act 2021, s. 8(2), (5), (6) and (8), as an example',
  },
  facility: {
    title: 'The group facility',
    text: 'The group’s facility agreement restricts disposals of assets, including shares in subsidiaries, without the lenders’ consent. Selling any stake in Sub-holding 2 is a disposal, so this consent is needed whatever the size of the stake.',
    cite: 'Group facility agreement, disposals undertaking (assumed terms)',
  },
};

export function audit() {
  const fromTags = OPCOS.flatMap(o => o.tags ?? []).reduce((a, [, n]) => a + (n ?? 1), 0) + 1; // + group facility
  const c = counts(STAKE);
  return [
    ['consents read from the documents', fromTags, 14],
    ['tally adds up', c.R + c.F + c.L + c.S, 14],
    ['result at the stake as told', Math.round(total(STAKE)), 14],
    ['below control (49%): FDI and group facility', Math.round(total(49)), 3],
    ['below the FDI threshold (20%): group facility only', Math.round(total(20)), 1],
  ];
}
