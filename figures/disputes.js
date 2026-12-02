import { clamp, lerp, span, inOut, out, el, set, seeded } from './kit.js';

/* Disputes: forty cases placed by likelihood of an outflow and amount at stake,
   sorted into the three treatments of IAS 37: provide when an outflow is
   probable (more likely than not), disclose a contingent liability when it is
   possible, and neither when it is remote. IAS 37 sets no number for "remote",
   so only the "more likely than not" line is named; the 20% remote line is the
   group's own convention. The control is the ruling case's likelihood after the
   ruling (IAS 37 paras 14, 16, 23, 28, 30 and 86). */

const REMOTE = .2;
const PROBABLE = .5;
const TO = .6;           // the ruling case after the ruling, as assessed
// Treatment shares for a position x: provide only above one half (more likely than
// not), neither at or below the remote line. Steep but continuous.
const shares = x => {
  const p = span(x, PROBABLE, PROBABLE + .01);
  const r = 1 - span(x, REMOTE, REMOTE + .01);
  return [p, 1 - p - r, r];
};

function cases() {
  const rand = seeded(37);
  const list = [];
  const special = [
    { a: 18.0, x: .38, to: .6, f: .56, w: .13, id: 'ruling', quote: '“likely”' },
    { a: 6.5, x: .31, to: .08, f: .34, w: .08, id: 'withdrawn' },
    { a: 31.0, x: .7, f: .62, w: .1 },
    { a: 24.0, x: .29, f: .17, w: .07, quote: '“good prospects”' },
    { a: 3.2, x: .44, f: .5, w: .22, quote: '“cannot predict”' },
  ];
  const bands = [[.04, .17], [.23, .47], [.54, .9]];
  for (let i = 0; list.length < 35; i++) {
    const r = rand();
    const band = bands[r < .38 ? 0 : r < .8 ? 1 : 2];
    const x = lerp(band[0], band[1], rand());
    const a = +(0.4 + 9.5 * rand() ** 2.2).toFixed(1);
    const f = clamp(x + (rand() - .5) * .38, .04, .94);
    const w = .04 + rand() * .12;
    list.push({ a, x, f, w });
  }
  // Keep the corner around the moving case clear so its label reads.
  const data = [...special, ...list.filter(c => !(c.x > .56 && c.a > 6))].slice(0, 40);
  while (data.length < 40) data.push({ a: 1.2 + data.length % 5, x: .1 + (data.length % 7) * .05, f: .3, w: .1 });
  return data;
}

// Each case's position once the scene has run: the ruling case at v, the withdrawn
// claim at its new place, every other case where it was assessed.
const endX = (c, v) => (c.id === 'ruling' ? v : c.id === 'withdrawn' ? c.to : c.x);
function totals(pos) {
  const sums = [0, 0, 0];
  for (const c of cases()) shares(pos(c)).forEach((s, i) => { sums[i] += s * c.a; });
  return sums;
}
const r1 = x => Math.round(x * 10) / 10;
// A label's drawn width: measured once it is on the page, else 7.1 px a character
// (11px mono with its letter spacing).
const textW = node => {
  const m = node.getComputedTextLength ? node.getComputedTextLength() : 0;
  return m > 0 ? m : node.textContent.length * 7.1;
};

export default function disputes(svg, W, opts = {}) {
  const compact = W < 640; // the side panel needs a wide plate
  const tight = !compact && (opts.maxH ?? 1e4) < 400;
  const data = cases();
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  const sideW = compact ? 0 : 250;
  const cx0 = compact ? 26 : 30;
  const cx1 = W - sideW - (compact ? 4 : 36);
  const top = 70;
  const ch = compact ? 168 : tight ? 190 : 224;
  const bottom = top + ch;
  const X = v => cx0 + (cx1 - cx0) * v;
  const amax = 34;
  const Y = a => bottom - 8 - (ch - 16) * Math.sqrt(a / amax);

  // Bands, boundaries and their treatments.
  const bandDefs = [
    { from: 0, to: REMOTE, name: 'Remote', treat: 'Neither' },
    { from: REMOTE, to: PROBABLE, name: 'Possible', treat: 'Disclose' },
    { from: PROBABLE, to: 1, name: 'Probable', treat: 'Provide' },
  ];
  const frame = el(svg, 'g');
  const bands = bandDefs.map((b, i) => {
    const bg = el(frame, 'rect', { x: X(b.from), y: top, width: X(b.to) - X(b.from), height: ch, class: 'fig-fill-line' });
    // On a narrow plate the two left headers flank the remote line instead of
    // centring in bands too narrow for them.
    const hx = compact && i === 0 ? X(REMOTE) - 6 : compact && i === 1 ? X(REMOTE) + 6 : (X(b.from) + X(b.to)) / 2;
    const anchor = compact && i === 0 ? 'end' : compact && i === 1 ? 'start' : 'middle';
    const name = el(frame, 'text', { x: hx, y: top - 26, 'text-anchor': anchor, class: 'fig-t fig-strong' }, b.name);
    const treat = el(frame, 'text', { x: hx, y: top - 11, 'text-anchor': anchor, class: 'fig-t fig-quiet' }, b.treat);
    return { ...b, bg, name, treat };
  });
  el(frame, 'line', { x1: cx0, x2: cx1, y1: bottom, y2: bottom, class: 'fig-rule' });
  el(frame, 'line', { x1: X(REMOTE), x2: X(REMOTE), y1: top, y2: bottom, class: 'fig-dash-quiet' });
  el(frame, 'line', { x1: X(PROBABLE), x2: X(PROBABLE), y1: top - 4, y2: bottom + 6, class: 'fig-bar-line' });
  if (compact) el(frame, 'text', { x: 0, y: bottom + 34, class: 'fig-t fig-quiet' }, 'Probable: more likely than not');
  else el(frame, 'text', { x: X(PROBABLE) + 6, y: bottom + 18, class: 'fig-t fig-quiet' }, 'More likely than not');
  const longAxis = !compact && cx0 + 26 * 7.1 + 10 < X(PROBABLE) + 6;
  el(frame, 'text', { x: cx0, y: bottom + 18, class: 'fig-t fig-quiet' }, longAxis ? 'Likelihood of an outflow →' : 'Likelihood →');
  for (const a of [1, 5, 15, 30]) {
    el(frame, 'line', { x1: cx0 - 4, x2: cx0, y1: Y(a), y2: Y(a), class: 'fig-tick' });
    el(frame, 'text', { x: cx0 - 7, y: Y(a) + 4, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, String(a));
  }
  el(frame, 'text', { x: cx0 - 7, y: top + 4, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, '€m');

  // Cases: a firm's verbal range first, then one consistent position.
  const ranges = el(svg, 'g');
  const dots = el(svg, 'g');
  const nodes = data.map((c, i) => {
    const y = Y(c.a);
    const range = el(ranges, 'line', { y1: y, y2: y, class: 'fig-line-quiet' });
    const r = 2.6 + Math.sqrt(c.a) * .55;
    const dot = el(dots, 'circle', { cy: y, r, class: 'fig-open' });
    const quote = c.quote ? el(svg, 'text', { y: y + 4, class: 'fig-t fig-quiet' }, c.quote) : null;
    return { c, y, r, range, dot, quote, i };
  });

  // The moving case's annotation.
  const mover = nodes.find(n => n.c.id === 'ruling');
  const gone = nodes.find(n => n.c.id === 'withdrawn');
  const trail = el(svg, 'line', { y1: mover.y, y2: mover.y, x1: X(mover.c.x), class: 'fig-dash' });
  const note = el(svg, 'g');
  const n1 = compact ? null : el(note, 'text', { y: mover.y - 3, class: 'fig-t fig-strong' }, 'Ruling on liability, 12 Mar');
  const n2 = compact ? el(note, 'g') : el(note, 'text', { y: mover.y + 12, class: 'fig-t fig-quiet' });
  const rings = [mover, gone].map((n, i) => el(svg, 'circle', { cy: n.y, r: n.r + 4.5, class: i ? 'fig-open' : 'fig-accent-stroke' }));

  // Totals, € million at stake by treatment.
  const px0 = compact ? 0 : W - sideW + 6;
  const px1 = W;
  const py = compact ? bottom + 58 : top + 4;
  const rowGap = compact ? 20 : 22;
  const panel = el(svg, 'g');
  el(panel, 'text', { x: px0, y: py, class: 'fig-t fig-quiet' }, '€m at stake by treatment');
  const rowsP = ['Provide', 'Disclose', 'Neither'].map((label, i) => {
    const y = py + (compact ? 22 : 26) + i * rowGap;
    el(panel, 'text', { x: px0, y, class: 'fig-t' }, label);
    const bar = el(panel, 'rect', { x: px0 + 76, y: y - 8, height: 9, class: i === 0 ? 'fig-net' : i === 1 ? 'fig-fill-quiet' : 'fig-track' });
    const value = el(panel, 'text', { x: px1, y, 'text-anchor': 'end', class: 'fig-t fig-num fig-strong' });
    return { bar, value };
  });
  const ty = compact ? py + 22 + 3 * rowGap + 2 : py + 26 + 3 * 22 + 4;
  el(panel, 'line', { x1: px0, x2: px1, y1: ty - 14, y2: ty - 14, class: 'fig-rule' });
  el(panel, 'text', { x: px0, y: ty, class: 'fig-t' }, 'Forty cases');
  const totalV = el(panel, 'text', { x: px1, y: ty, 'text-anchor': 'end', class: 'fig-t fig-num fig-strong' });
  const dy = ty + (compact ? 22 : 26);
  const deltas = [
    { at: 7.8, text: 'Ruling · 18.0 to provide' },
    { at: 8.8, text: 'Withdrawn · 6.5 to neither' },
  ].map((d, i) => ({ ...d, node: el(panel, 'text', { x: px0, y: dy + i * 16, class: 'fig-t fig-strong' }, d.text) }));
  const foot = el(svg, 'g');
  const fy = compact ? ty + 62 : bottom + 44;
  el(foot, 'text', { x: 0, y: fy, class: 'fig-t fig-quiet' }, compact ? 'Each case: reasons, sources, and' : 'Each case carries its reasons, its sources, and the date of its last change.');
  if (compact) el(foot, 'text', { x: 0, y: fy + 15, class: 'fig-t fig-quiet' }, 'the date of its last change.');
  const H = fy + (compact ? 20 : 6);
  const total = data.reduce((s, c) => s + c.a, 0);
  const barW = px1 - 52 - (px0 + 76);

  const xAt = (c, t, v) => {
    if (c.id === 'ruling') return lerp(c.x, v, inOut(span(t, 6.6, 7.8)));
    if (c.id === 'withdrawn') return lerp(c.x, c.to, inOut(span(t, 8.2, 9.0)));
    return c.x;
  };
  const bandOf = x => { const s = shares(x); return s[0] >= .5 ? 0 : s[2] >= .5 ? 2 : 1; };
  const treatOf = ['provide', 'disclose', 'neither'];

  const lines = compact
    ? ['Forty disputes, twelve firms', 'One consistent basis', 'A ruling moves a case', 'Provide, disclose, or neither', 'A view auditors can test']
    : ['Forty disputes, assessed by twelve law firms', 'Every case assessed on one consistent basis', 'A ruling on liability moves a case', 'Provide, disclose, or neither', 'A reasoned view of each exposure that the auditors can test'];

  function render(t, v = TO) {
    ticker.textContent = lines[t < 2.8 ? 0 : t < 6 ? 1 : t < 9.4 ? 2 : t < 11.6 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .5));
    frame.setAttribute('opacity', span(t, 0, .5));
    const collapse = inOut(span(t, 3.0, 4.2));
    const classed = t >= 4.2;
    for (const n of nodes) {
      const { c } = n;
      const appear = out(span(t, .3 + n.i * .04, .7 + n.i * .04));
      const x = lerp(c.f, xAt(c, t, v), collapse);
      const half = c.w * (1 - collapse);
      set(n.range, { x1: X(clamp(x - half, 0, 1)), x2: X(clamp(x + half, 0, 1)), opacity: appear * (1 - collapse) });
      const band = bandOf(x);
      const cls = !classed ? 'fig-open' : n === mover && t >= 6.6 ? 'fig-accent' : band === 0 ? 'fig-mark' : band === 1 ? 'fig-fill-quiet' : 'fig-line-quiet';
      set(n.dot, { cx: X(x), opacity: appear, class: cls });
      if (n.quote) {
        const right = X(clamp(c.f + c.w, 0, 1)) + 6;
        const qw = textW(n.quote), left = X(clamp(c.f - c.w, 0, 1)) - 6;
        const side = right + qw <= W ? 'start' : left - qw >= 0 ? 'end' : 'middle';
        const qx = side === 'start' ? right : side === 'end' ? left : clamp(X(c.f), qw / 2, W - qw / 2);
        set(n.quote, { x: qx, y: side === 'middle' ? n.y - 9 : n.y + 4, 'text-anchor': side, opacity: span(t, 1.4, 1.9) * (1 - span(t, 2.8, 3.2)) });
      }
    }
    const mx = X(xAt(mover.c, t, v));
    const dir = mx >= X(mover.c.x) ? 1 : -1;
    set(trail, { x2: mx - dir * mover.r, opacity: span(t, 6.6, 6.8) * (1 - span(t, 9.2, 9.6)) });
    if (n1) {
      // The label follows the case to where it lands, on whichever side has room.
      const b = bandOf(v);
      n2.textContent = b === 0 ? 'Now probable · provide' : b === 1 ? 'Still possible · disclose' : 'Now remote · neither';
      const lx = X(v), right = lx + mover.r + 9 + Math.max(textW(n1), textW(n2)) <= cx1 + 24;
      for (const node of [n1, n2]) set(node, { x: right ? lx + mover.r + 9 : lx - mover.r - 9, 'text-anchor': right ? 'start' : 'end' });
    }
    deltas[0].node.textContent = `Ruling · 18.0 to ${treatOf[bandOf(v)]}`;
    note.setAttribute('opacity', span(t, 6.2, 6.6));
    n2.setAttribute('opacity', span(t, 7.8, 8.2));
    rings.forEach((ring, i) => {
      const n = i ? gone : mover;
      set(ring, { cx: X(xAt(n.c, t, v)), opacity: span(t, i ? 8.0 : 6.2, i ? 8.3 : 6.5) });
    });

    // Totals follow each case's current band.
    const sums = [0, 0, 0];
    for (const n of nodes) shares(xAt(n.c, t, v)).forEach((s, i) => { sums[i] += s * n.c.a; });
    const show = out(span(t, 4.4, 5.6));
    panel.setAttribute('opacity', span(t, 4.2, 4.6));
    rowsP.forEach((r, i) => {
      set(r.bar, { width: Math.max(0, barW * (sums[i] / total) * show) });
      r.value.textContent = (sums[i] * show).toFixed(1);
    });
    totalV.textContent = (total * show).toFixed(1);
    for (const d of deltas) d.node.setAttribute('opacity', span(t, d.at, d.at + .4));

    // Treatments, one band at a time.
    bands.forEach((b, i) => {
      const k = span(t, 9.6 + i * .6, 10.0 + i * .6) * (1 - span(t, 10.2 + i * .6, 10.6 + i * .6));
      b.bg.setAttribute('opacity', (.35 * k).toFixed(3));
      b.treat.setAttribute('class', `fig-t ${t >= 9.6 + i * .6 ? 'fig-strong' : 'fig-quiet'}`);
    });
    foot.setAttribute('opacity', span(t, 11.8, 12.4));
  }

  // Notes: two on free space at the top of the chart, one beside the ruling's line
  // in the totals panel.
  const notes = [
    { x: X(PROBABLE) + 14, y: top + 14, title: 'Probable: provide',
      text: 'A provision is recognised when there is a present obligation from a past event, an outflow to settle it is probable, and the amount can be estimated reliably. Probable means more likely than not. In a lawsuit, whether a present obligation exists is judged on all available evidence, including expert opinion and events after the reporting period.',
      cite: 'IAS 37 Provisions, Contingent Liabilities and Contingent Assets, paras 14, 16 and 23, as adopted in the EU by Regulation (EU) 2023/1803' },
    { x: X(REMOTE) + 14, y: top + 14, title: 'Possible: disclose',
      text: 'A contingent liability is never recognised, but it is disclosed with a brief description and, where practicable, an estimate of its financial effect, unless the possibility of an outflow is remote. IAS 37 gives no number for remote: the 20% line here is the group’s own convention, set out in its policy.',
      cite: 'IAS 37, paras 27, 28 and 86, as adopted in the EU by Regulation (EU) 2023/1803' },
    { x: W - 10, y: dy - 4, title: 'A ruling changes the treatment',
      text: 'Contingent liabilities are assessed continually. If an outflow becomes probable for an item previously treated as a contingent liability, a provision is recognised in the period in which the probability changes. A ruling after the period end that confirms an obligation existing at that date is an adjusting event.',
      cite: 'IAS 37, para 30 · IAS 10, paras 3 and 9(a)' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2.8, label: 'Assessments from many firms',
        say: 'Forty disputes worth €203.5m arrive from twelve law firms, each assessed in the firm’s own words: a range, “likely”, “good prospects” or “cannot predict”.' },
      { a: 2.8, b: 6, label: 'One consistent basis',
        say: 'Assessed on one basis, each case gets a single position: €43.0m sits where an outflow is more likely than not, €120.2m where it is possible, €40.3m where it is remote.' },
      { a: 6, b: 9.4, label: 'A ruling moves a case',
        say: 'Ruth picks up a ruling on liability on 12 March, which makes an outflow on an €18.0m case more likely than not; a withdrawn claim takes €6.5m to remote.' },
      { a: 9.4, b: 11.6, label: 'Provide, disclose, or neither',
        say: 'IAS 37 sorts the cases: €61.0m provided where an outflow is probable, €95.7m disclosed as contingent liabilities, €46.8m remote. A ruling before sign-off can belong to the period just closed.' },
      { a: 11.6, b: 14, label: 'A view the auditors can test',
        say: 'Each case keeps its reasons, its sources and the date of its last change, so management can document its estimate and the auditors can test every position.' },
    ],
    result: {
      value: v => totals(c => endX(c, v))[0], decimals: 1, before: '€', after: 'm', at: 9.8,
      label: v => {
        const b = bandOf(v);
        return b === 0 ? 'to provide: the ruling makes the €18.0m case probable'
          : b === 1 ? 'to provide: after the ruling the €18.0m case is still only disclosed'
            : 'to provide: after the ruling the €18.0m case is remote';
      },
    },
    control: {
      label: 'What if, after the ruling, the likelihood of losing is',
      min: .05, max: .95, step: .01, value: TO,
      marks: [{ v: REMOTE, label: 'Remote line' }, { v: PROBABLE, label: 'More likely than not' }],
      format: v => `${Math.round(v * 100)}%`,
      say: v => {
        const pc = Math.round(v * 100);
        const [p, d, r] = totals(c => endX(c, v)).map(x => x.toFixed(1));
        if (pc > 50) return `At ${pc}%, an outflow on the €18.0m case is more likely than not, so it is provided for: €${p}m to provide, €${d}m to disclose, €${r}m neither.`;
        if (pc > 20) return `At ${pc}%, an outflow is possible but not more likely than not, so the €18.0m case stays a disclosed contingent liability: €${p}m to provide, €${d}m to disclose, €${r}m neither.`;
        return `At ${pc}%, the €18.0m case falls within the group’s remote line and needs neither a provision nor disclosure: €${p}m to provide, €${d}m to disclose, €${r}m neither.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  const all = cases();
  const total = all.reduce((s, c) => s + c.a, 0);
  const before = totals(c => c.x).map(r1);
  const after = totals(c => endX(c, TO)).map(r1);
  return [
    ['forty cases', all.length, 40],
    ['total at stake', r1(total), 203.5],
    ['before: provide', before[0], 43.0],
    ['before: disclose', before[1], 120.2],
    ['before: neither', before[2], 40.3],
    ['before: treatments add up to the total', r1(before[0] + before[1] + before[2]), 203.5],
    ['after: provide (the result)', after[0], 61.0],
    ['after: disclose', after[1], 95.7],
    ['after: neither', after[2], 46.8],
    ['after: treatments add up to the total', r1(after[0] + after[1] + after[2]), 203.5],
    ['ruling case moves 18.0 to provide', r1(after[0] - before[0]), 18.0],
    ['ruling at 50%: not yet probable', r1(totals(c => endX(c, .5))[0]), 43.0],
  ];
}
