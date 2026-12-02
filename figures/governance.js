import { lerp, span, inOut, out, el, set, check } from './kit.js';

/* Governance: 120 subsidiaries checked board by board. One board passed a
   resolution after a director's mandate had lapsed at the AGM; the articles
   require a quorum of three, so only two directors validly held office. The
   director is re-elected and a properly constituted board adopts the
   resolution again before a lender reads the records. The control is the date
   of the resolution, against the AGM at which Director 3's term ended. */

const DAY0 = Date.UTC(2025, 2, 1); // 1 Mar 2025
const dayOf = (y, mo, d) => Math.round((Date.UTC(y, mo - 1, d) - DAY0) / 864e5);
const AGM_D = dayOf(2025, 6, 18), RES_D = dayOf(2025, 9, 9), EGM_D = dayOf(2026, 1, 14), RAT_D = dayOf(2026, 1, 20), DD_D = dayOf(2026, 3, 10);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateOf = d => { const x = new Date(DAY0 + Math.round(d) * 864e5); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
// Day index to months from 1 Mar 2025, along real month lengths.
const monthsOf = d => {
  let m = 0, rest = d;
  for (let k = 0; k < 24; k++) {
    const y = 2025 + Math.floor((2 + k) / 12), mo = (2 + k) % 12;
    const len = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    if (rest < len) return m + rest / len;
    rest -= len; m++;
  }
  return m;
};
// Director 3 is out of office for a resolution on or after the AGM day.
const lapsedAt = d => span(d, AGM_D - 1, AGM_D);
const KINDS = [
  { name: 'Mandate lapsed', short: 'Mandate lapsed', at: [12, 47, 88, 103] },
  { name: 'No resident director', short: 'No resident director', at: [30, 71] },
  { name: 'Signatory left the group', short: 'Signatory left', at: [5, 59, 116] },
  { name: 'Resolution in doubt', short: 'Resolution in doubt', at: [47], depends: true },
];
const findings = v => KINDS.reduce((a, k) => a + (k.depends ? k.at.length * lapsedAt(v) : k.at.length), 0);

function cross(parent, x, y, s = 7) {
  return el(parent, 'path', { d: `M${x} ${y}l${s} ${s}M${x + s} ${y}l${-s} ${s}`, class: 'fig-stroke' });
}

export default function governance(svg, W) {
  const side = W >= 640;
  const cw = 7.05; // advance of one character at 11px mono
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  /* Overview grid of 120 subsidiaries: 15 x 8 beside the panel, 20 x 6 above it. */
  const cols = side ? 15 : 20, cell = side ? 12 : 9, pitch = side ? 16 : 12;
  const gx0 = 0, gy0 = side ? 38 : 28;
  const gridW = cols * pitch - (pitch - cell);
  const gridH = (120 / cols) * pitch - (pitch - cell);
  const flagged = new Set(KINDS.flatMap(k => k.at));
  const SUB = 47;
  const sweepAt = i => 2.5 + 2.8 * (i / 119);
  const fixAt = i => 11.8 + 1.4 * ([...flagged].sort((a, b) => a - b).indexOf(i) / (flagged.size - 1));
  const grid = el(svg, 'g');
  const squares = Array.from({ length: 120 }, (_, i) => {
    const x = gx0 + (i % cols) * pitch, y = gy0 + Math.floor(i / cols) * pitch;
    return { i, x, y, node: el(grid, 'rect', { x, y, width: cell, height: cell, class: 'fig-node' }) };
  });
  const sub = squares[SUB];
  const subRing = el(svg, 'rect', { x: sub.x - 3, y: sub.y - 3, width: cell + 6, height: cell + 6, class: 'fig-accent-stroke' });

  const lstep = side ? 18 : 16;
  const ly0 = gy0 + gridH + (side ? 30 : 24);
  const legend = el(svg, 'g');
  const legendRows = KINDS.map((k, i) => {
    const y = ly0 + i * lstep;
    const swatch = el(legend, 'rect', { x: 0, y: y - 8, width: 8, height: 8, class: 'fig-mark' });
    const tick = check(legend, -1, y - 9, 9);
    el(legend, 'text', { x: 16, y, class: 'fig-t' }, side ? k.name : k.short);
    const count = el(legend, 'text', { x: gridW, y, 'text-anchor': 'end', class: 'fig-t fig-strong' });
    return { k, count, swatch, tick };
  });
  const sumY = ly0 + KINDS.length * lstep + 6;
  el(legend, 'line', { x1: 0, x2: gridW, y1: sumY - 11, y2: sumY - 11, class: 'fig-rule' });
  const sumText = el(legend, 'text', { x: 0, y: sumY + 4, class: 'fig-t fig-strong' });

  /* Detail panel for subsidiary 47. */
  const px0 = side ? gridW + 52 : 0;
  const px1 = W;
  const py = side ? gy0 : sumY + 30;
  const pad = 14;
  const zoom = el(svg, 'rect', { fill: 'none', class: 'fig-open' });
  const panel = el(svg, 'g');
  const roomy = px1 - px0 >= 440;
  el(panel, 'text', { x: px0 + pad, y: py + 22, class: 'fig-t fig-strong' }, 'Subsidiary 47 · board of three');
  const artText = roomy ? 'Articles: quorum of three directors' : 'Articles: quorum of three';
  el(panel, 'text', { x: px0 + pad, y: py + 39, class: 'fig-t fig-quiet' }, artText);
  const lab = roomy ? 98 : 76;
  const tl0 = px0 + pad + lab, tl1 = px1 - pad - 4;
  const M = m => tl0 + (tl1 - tl0) * m / 13; // m = months from 1 Mar 2025
  const ay = py + (side ? 64 : 60);
  el(panel, 'line', { x1: tl0, x2: tl1, y1: ay + 4, y2: ay + 4, class: 'fig-rule' });
  for (let m = 0; m <= 13; m++) el(panel, 'line', { x1: M(m), x2: M(m), y1: ay + 4, y2: ay + (m % 12 === 10 ? 10 : 7), class: 'fig-tick' });
  el(panel, 'text', { x: M(0), y: ay - 3, class: 'fig-t fig-quiet' }, roomy ? 'Mar 2025' : 'Mar 25');
  el(panel, 'text', { x: M(10), y: ay - 3, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, roomy ? 'Jan 2026' : 'Jan 26');
  // 'Apr 2026' sits three months right of 'Jan 2026'; show it only where both fit with a gap (about 7.2px a glyph).
  if (roomy && (tl1 - tl0) * 3 / 13 >= 7.2 * 8 * 1.5 + 10) el(panel, 'text', { x: tl1, y: ay - 3, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'Apr 2026');

  const resLabelY = py + (side ? 88 : 82);
  const rowY = (side ? [110, 134, 158] : [102, 124, 146]).map(y => py + y);
  const AGM = monthsOf(AGM_D), EGM = monthsOf(EGM_D), RAT = monthsOf(RAT_D), DD = monthsOf(DD_D);
  const dirs = rowY.map((y, i) => {
    el(panel, 'text', { x: px0 + pad, y: y + 4, class: 'fig-t' }, `Director ${i + 1}`);
    const a = el(panel, 'rect', { x: M(0), y: y - 3, height: 6, class: 'fig-net' });
    return { y, a };
  });
  const lapse = el(panel, 'line', { x1: M(AGM), y1: rowY[2], y2: rowY[2], class: 'fig-dash-quiet' });
  const back = el(panel, 'rect', { x: M(EGM), y: rowY[2] - 3, height: 6, class: 'fig-net' });

  // Event labels hang below the rows, each ending at its own line. Lanes keep them apart.
  const lanes = [];
  const place = (m, off, options) => {
    const x = M(m) + off;
    const pick = options.find(o => x - o[0].length * cw >= px0 + pad) ?? options[options.length - 1];
    const l = x - pick[0].length * cw, r = x;
    let k = lanes.findIndex(lane => lane.every(([a, b]) => r + 10 < a || l - 10 > b));
    if (k < 0) { lanes.push([]); k = lanes.length - 1; }
    lanes[k].push([l, r]);
    return { x, pick, lane: k };
  };
  const agmP = place(AGM, 3, [['AGM 18 Jun · not re-elected'], ['AGM 18 Jun']]);
  const ratP = place(RAT, 3, [['EGM re-elects · adopts again', 'EGM re-elects Director 3'], ['Re-elected · adopted again', 'Re-elected'], ['Adopted again', 'Re-elected']]);
  const ddP = place(DD, 4, roomy ? [['Lender reads the records, Mar'], ['Lender review']] : [['Lender review']]);
  const laneY = k => rowY[2] + 22 + k * 16;

  const agmLabel = el(panel, 'text', { x: agmP.x, y: laneY(agmP.lane), 'text-anchor': 'end', class: 'fig-t fig-strong' }, agmP.pick[0]);
  const agmTick = el(panel, 'line', { x1: M(AGM), x2: M(AGM), y1: rowY[2] + 5, y2: laneY(agmP.lane) - 11, class: 'fig-tick' });

  const res = el(panel, 'g');
  const resLine = el(res, 'line', { y1: rowY[0] - 14, y2: rowY[2] + 11, class: 'fig-bar-line' });
  const resLabel = el(res, 'text', { y: resLabelY, 'text-anchor': 'middle', class: 'fig-t fig-strong' });
  const resDots = rowY.map(y => el(res, 'circle', { cy: y, r: 4.2, class: 'fig-mark' }));

  const rat = el(panel, 'g');
  el(rat, 'line', { x1: M(RAT), x2: M(RAT), y1: rowY[0] - 14, y2: laneY(ratP.lane) - 11, class: 'fig-bar-line' });
  const ratLabel = el(rat, 'text', { x: ratP.x, y: laneY(ratP.lane), 'text-anchor': 'end', class: 'fig-t fig-strong' });
  rowY.forEach(y => el(rat, 'circle', { cx: M(RAT), cy: y, r: 4.2, class: 'fig-mark' }));

  const dd = el(panel, 'g');
  el(dd, 'line', { x1: M(DD), x2: M(DD), y1: rowY[0] - 14, y2: laneY(ddP.lane) - 11, class: 'fig-dash' });
  el(dd, 'text', { x: ddP.x, y: laneY(ddP.lane), 'text-anchor': 'end', class: 'fig-t fig-quiet' }, ddP.pick[0]);

  const lastLane = laneY(lanes.length - 1);
  const s1Y = lastLane + 30;
  const vY = s1Y + 20;
  const s1 = el(panel, 'text', { x: px0 + pad, y: s1Y, class: 'fig-t fig-strong' });
  const verdict = el(panel, 'g');
  const vCross = cross(verdict, px0 + pad, vY - 8);
  const vCheck = check(verdict, px0 + pad - 1, vY - 9, 8);
  const vText = el(verdict, 'text', { x: px0 + pad + 14, y: vY, class: 'fig-t fig-strong' });
  const ph = vY + 14 - py;

  const H = Math.max(py + ph + 2, sumY + 10);

  const lines = side
    ? ['A group of 120 subsidiaries, each with its own board', 'Every board, mandate, and signatory checked', 'Subsidiary 47: a board short of its quorum', 'Director re-elected, resolution adopted again', 'Each decision shown validly made, before due diligence']
    : ['120 subsidiaries, 120 boards', 'Every board checked', 'A board short of its quorum', 'Re-elected, adopted again', 'Each decision shown valid'];

  function render(t, v = RES_D) {
    const lapsed = lapsedAt(v) > .5;
    const RES = monthsOf(v);
    ticker.textContent = lines[t < 2.4 ? 0 : t < 5.6 ? 1 : t < 9.2 ? 2 : t < 11.6 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .5));
    for (const s of squares) {
      const appear = out(span(t, .2 + (s.i % cols) * .05 + Math.floor(s.i / cols) * .06, .6 + (s.i % cols) * .05 + Math.floor(s.i / cols) * .06));
      const checked = t >= sweepAt(s.i);
      const bad = flagged.has(s.i) && checked && t < fixAt(s.i);
      set(s.node, { opacity: appear, class: !checked ? 'fig-node' : bad ? 'fig-mark' : 'fig-fill-quiet' });
    }
    legend.setAttribute('opacity', span(t, 2.2, 2.6));
    let found = 0, fixed = 0;
    for (const r of legendRows) {
      const live = r.k.depends ? Math.round(lapsedAt(v)) : 1;
      const n = r.k.at.filter(i => t >= sweepAt(i)).length * live;
      const f = r.k.at.filter(i => t >= fixAt(i)).length * live;
      found += n; fixed += f;
      r.count.textContent = String(n);
      const done = f === r.k.at.length * live;
      r.swatch.setAttribute('opacity', done ? 0 : 1);
      r.tick.setAttribute('opacity', done ? 1 : 0);
    }
    sumText.textContent = t >= 11.8 ? `${fixed} of ${found} findings fixed` : `${found} findings · ${new Set([...flagged].filter(i => t >= sweepAt(i))).size} subsidiaries`;

    // Zoom from the square to the panel.
    const kz = inOut(span(t, 5.7, 6.4));
    set(zoom, {
      x: lerp(sub.x, px0, kz), y: lerp(sub.y, py, kz),
      width: lerp(cell, px1 - px0, kz), height: lerp(cell, ph, kz),
      opacity: span(t, 5.6, 5.7),
    });
    subRing.setAttribute('opacity', span(t, 5.6, 5.9));
    panel.setAttribute('opacity', span(t, 6.3, 6.7));

    const kb = inOut(span(t, 6.6, 7.6));
    for (const [i, d] of dirs.entries()) {
      const end = i === 2 ? Math.min(lerp(0, 13, kb), AGM) : lerp(0, 13, kb);
      set(d.a, { width: Math.max(0, M(end) - M(0)) });
    }
    set(lapse, { x2: M(Math.max(AGM, Math.min(lerp(0, 13, kb), EGM))), opacity: kb * 13 > AGM ? 1 : 0 });
    agmLabel.setAttribute('opacity', span(t, 7.0, 7.4));
    agmTick.setAttribute('opacity', span(t, 7.0, 7.4));

    // The resolution, on the date the control sets.
    const rx = M(RES);
    const rText = roomy ? `Resolution ${dateOf(v).slice(0, -5)} · guarantee` : `Resolution ${dateOf(v).slice(0, -5)}`;
    const rw = rText.length * cw;
    set(resLine, { x1: rx, x2: rx });
    resLabel.textContent = rText;
    set(resLabel, { x: Math.min(Math.max(rx, px0 + pad + rw / 2), px1 - pad - rw / 2) });
    resDots.forEach((dot, i) => {
      set(dot, { cx: rx });
      if (i === 2) {
        set(dot, { class: lapsed ? 'fig-node' : 'fig-mark' });
        dot.setAttribute('style', lapsed ? 'stroke: var(--fig-accent); stroke-width: 1.5' : '');
      }
    });
    res.setAttribute('opacity', span(t, 7.8, 8.2));

    s1.textContent = t < 9.2
      ? (lapsed ? (roomy ? 'At the resolution: 2 of 3 directors in office · quorum is 3' : '2 of 3 in office · quorum is 3')
        : (roomy ? 'At the resolution: 3 of 3 directors in office · quorum met' : '3 of 3 in office · quorum met'))
      : (lapsed ? (roomy ? 'Re-elected 14 Jan · adopted again by a full board on 20 Jan' : 'Re-elected, adopted again, Jan 2026')
        : (roomy ? 'Re-elected 14 Jan · the resolution needed no re-adoption' : 'Re-elected; no re-adoption needed'));
    s1.setAttribute('opacity', t < 9.2 ? span(t, 8.3, 8.7) : span(t, 10.6, 11));
    const ok = t >= 10.9 || !lapsed;
    vText.textContent = !lapsed ? 'Resolution valid' : ok ? 'Decision shown valid' : 'Resolution may not hold';
    verdict.setAttribute('opacity', t >= 10.9 && lapsed ? span(t, 10.9, 11.2) : span(t, 8.7, 9.0));
    vCross.setAttribute('opacity', ok ? 0 : 1);
    vCheck.setAttribute('opacity', ok ? 1 : 0);

    set(back, { width: Math.max(0, M(lerp(EGM, 13, span(t, 9.4, 10.2))) - M(EGM)), opacity: span(t, 9.4, 9.5) });
    ratLabel.textContent = ratP.pick[lapsed ? 0 : 1];
    rat.setAttribute('opacity', span(t, 10.2, 10.6));
    dd.setAttribute('opacity', span(t, 10.8, 11.2));
  }

  // Notes: beside the articles' quorum, where the term ends, and beside the verdict.
  const qx = Math.min(px0 + pad + artText.length * cw + 18, px1 - 12);
  const vx = Math.min(px0 + pad + 14 + 'Resolution may not hold'.length * cw + 16, px1 - 12);
  const notes = [
    { x: M(AGM) + 14, y: rowY[2], title: 'Term of office',
      text: 'A director holds office for the term the articles or the law set. Under Swiss law, for example, a director of an unlisted company serves three years unless the articles provide otherwise, never more than six, and may be re-elected. Here Director 3’s term ended at the AGM without re-election.',
      cite: 'Art. 710 para. 2 and 3 OR (Switzerland), as an example' },
    { x: qx, y: py + 35, title: 'Quorum',
      text: 'The articles of subsidiary 47 require three directors to be present for the board to act. Swiss law itself requires a majority of the votes cast and sets no attendance quorum, so a quorum like this one comes from the articles or the organisational regulations. With two directors in office, it could not be met.',
      cite: 'Articles of subsidiary 47 (assumed terms) · Art. 713 para. 1 OR (Switzerland)' },
    { x: vx, y: vY - 4, title: 'Curing a void resolution',
      text: 'In Switzerland the grounds that void a general-meeting resolution apply by analogy to board resolutions, and a void resolution is adopted again, not ratified. A good-faith third party may still rely on the signatory. Other laws differ: a Delaware director holds over until a successor qualifies, and in the UK acts of a person who had ceased to hold office stay valid.',
      cite: 'Art. 714, 706b and 718a OR (Switzerland); 8 Del. C. § 141(b); Companies Act 2006, s. 161' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2.4, label: '120 subsidiaries, 120 boards',
        say: 'The group has 120 subsidiaries, each with its own board, mandates and signatories, and each must be shown to act validly before a lender relies on it.' },
      { a: 2.4, b: 5.6, label: 'Each board and signatory read',
        say: 'Every board is checked for lapsed mandates, resident-director rules, signatories and resolutions, which finds 10 issues in 9 subsidiaries.' },
      { a: 5.6, b: 9.2, label: 'A board short of its quorum',
        say: 'At subsidiary 47 the articles require three directors, but Director 3’s term ended at the AGM on 18 June 2025, so the guarantee approved on 9 September was passed by two.' },
      { a: 9.2, b: 11.6, label: 'Re-elected, then adopted again',
        say: 'Director 3 is re-elected on 14 January 2026 and the full board adopts the guarantee again on 20 January. Under Swiss law a void resolution is not cured by ratification; other laws differ.' },
      { a: 11.6, b: 14, label: 'Each decision shown valid',
        say: 'Ruth confirms all 10 findings are fixed before the lender reads the records in March, so the company secretary can show each decision was validly made.' },
    ],
    result: {
      value: v => findings(v), decimals: 0, before: '', after: '', at: 11.8,
      label: v => (lapsedAt(v) > .5
        ? 'findings in 9 subsidiaries, all fixed before the lender reads the records'
        : 'findings, all fixed: with Director 3 still in office, the guarantee resolution stands'),
    },
    control: {
      label: 'What if the board resolves on',
      min: dayOf(2025, 4, 1), max: EGM_D - 1, step: 1, value: RES_D,
      marks: [{ v: AGM_D, label: 'AGM, term ends' }],
      format: v => dateOf(v),
      say: v => (lapsedAt(v) > .5
        ? `A resolution on ${dateOf(v)} comes after Director 3’s term ended at the AGM on 18 June 2025, so two directors face a quorum of three and the resolution may not hold until the board adopts it again.`
        : `A resolution on ${dateOf(v)} comes before the AGM of 18 June 2025, while all three directors held office, so the quorum is met and the resolution stands.`),
    },
    notes,
    render,
  };
}

export function audit() {
  const subs = new Set(KINDS.flatMap(k => k.at)).size;
  return [
    ['findings add up', KINDS.reduce((a, k) => a + k.at.length, 0), 10],
    ['subsidiaries with a finding', subs, 9],
    ['result as told', findings(RES_D), 10],
    ['resolution before the AGM: 9 findings', findings(dayOf(2025, 5, 1)), 9],
    ['directors in office on 9 Sep 2025', 3 - lapsedAt(RES_D), 2],
    ['AGM falls on 18 Jun 2025', dateOf(AGM_D) === '18 Jun 2025' ? 1 : 0, 1],
    ['ratified after re-election', RAT_D - EGM_D, 6],
  ];
}
