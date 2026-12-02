import { lerp, span, inOut, out, el, set, hatch, check } from './kit.js';

/* ------------------------------------------------------------------ */
/* Recalls: a carmaker charges a EUR 40m recall to its tier-1 supplier group.
   Root cause splits the cost: a supplier's sensor, another supplier's housing,
   the group's own assembly. Each upstream contract is tested for its liability
   cap, warranty term, the evidence a claim needs, and its defect-notice rule
   (here, the contract's own term: notice within 5 days of discovery). Notice
   found late by hand leaves the sensor share with the group; notice sent on day
   2 lets each party bear its own share. Figures in EUR m. */
export default function recalls(svg, W) {
  const mode = W >= 820 ? 'wide' : W >= 560 ? 'mid' : 'compact';
  const compact = mode === 'compact';
  const pattern = hatch(svg);
  const total = 40;
  const parts = [
    { key: 'B', who: 'Supplier B', what: 'Sensor', amt: 26, cap: 30, warranty: '36 months', notice: 2, late: 12 },
    { key: 'A', who: 'Supplier A', what: 'Housing', amt: 8, cap: 10, warranty: '24 months', notice: 3 },
    { key: 'G', who: 'Group', what: 'Own assembly', amt: 6 },
  ];

  // Phases
  const T = { charge: [.3, 2.2], split: 2.6, test: 5.6, late: 8.6, fix: 11.2, end: 14 };

  // Flow geometry: money flows right to left, from the carmaker back up the chain.
  const k = { wide: 3, mid: 2.6, compact: 2 }[mode];
  const gapL = compact ? 18 : 24;
  const flowTop = compact ? 84 : 78;
  const lx = { wide: 176, mid: 150, compact: 98 }[mode];
  const gx = Math.round(W * (compact ? .6 : .56));
  const nodeW = compact ? 8 : 10;
  const carX = W - nodeW;
  const bandH = total * k;
  const leftTop = flowTop - gapL;
  let acc = 0, dacc = leftTop;
  for (const p of parts) {
    p.g0 = flowTop + acc * k; p.g1 = p.g0 + p.amt * k; acc += p.amt;
    p.d0 = dacc; p.d1 = dacc + p.amt * k; dacc = p.d1 + gapL;
  }
  const flowBottom = dacc - gapL;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  if (!compact) el(svg, 'text', { x: W, y: 12, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'EUR m');

  // Ribbons first so nodes and labels sit on top.
  const ribbon = (cls) => el(svg, 'path', { class: cls, style: 'fill: var(--ink); fill-opacity: .13' });
  const carBand = ribbon('');
  for (const p of parts) {
    p.ribbon = ribbon('');
    p.lost = el(svg, 'path', { fill: pattern, class: 'fig-coll', style: 'stroke-width: 1' });
  }

  // Nodes and labels
  const car = el(svg, 'rect', { x: carX, y: flowTop, width: nodeW, height: bandH, class: 'fig-net' });
  const carLabel = el(svg, 'g');
  el(carLabel, 'text', { x: W, y: flowTop - 26, 'text-anchor': 'end', class: 'fig-t fig-strong' }, 'Carmaker');
  el(carLabel, 'text', { x: W, y: flowTop - 11, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, compact ? 'Recall 40.0' : 'Recall cost 40.0');
  const group = el(svg, 'rect', { x: gx, y: flowTop, width: nodeW, height: bandH, class: 'fig-net' });
  const groupLabel = el(svg, 'g');
  el(groupLabel, 'text', { x: gx + nodeW / 2, y: flowTop - 26, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, 'Group');
  if (!compact) el(groupLabel, 'text', { x: gx + nodeW / 2, y: flowTop - 11, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, 'Tier 1');
  for (const p of parts) {
    p.node = el(svg, 'rect', { x: lx - nodeW, y: p.d0, width: nodeW, height: p.amt * k, class: 'fig-net' });
    p.label = el(svg, 'g');
    const ly = (p.d0 + p.d1) / 2;
    p.l1 = el(p.label, 'text', { x: lx - nodeW - 8, y: ly - 3, 'text-anchor': 'end', class: 'fig-t fig-strong' }, p.who);
    p.l2 = el(p.label, 'text', { x: lx - nodeW - 8, y: ly + 12, 'text-anchor': 'end', class: 'fig-t fig-quiet' });
  }

  // Contract tests
  const tTop = flowBottom + (compact ? 40 : 44);
  el(svg, 'line', { x1: 0, x2: W, y1: tTop - 26, y2: tTop - 26, class: 'fig-rule' });
  const table = el(svg, 'g');
  const days = 14, win = 5;
  const rowsOut = [];
  let H, head = null;
  const tested = parts.filter(p => p.cap);
  if (!compact) {
    const C = mode === 'wide'
      ? { cap: 196, war: 316, nx0: 492, nx1: W - 4, rowH: 54 }
      : { cap: 168, war: 262, nx0: 392, nx1: W - 4, rowH: 54 };
    const headG = el(table, 'g');
    head = headG;
    el(headG, 'text', { x: 0, y: tTop, class: 'fig-t fig-quiet' }, 'Contract');
    el(headG, 'text', { x: C.cap, y: tTop, class: 'fig-t fig-quiet' }, 'Cap');
    el(headG, 'text', { x: C.war, y: tTop, class: 'fig-t fig-quiet' }, 'Warranty');
    el(headG, 'text', { x: C.nx0, y: tTop, class: 'fig-t fig-quiet' }, mode === 'wide' ? 'Notice within 5 days of discovery' : 'Notice within 5 days');
    tested.forEach((p, i) => {
      const y = tTop + 30 + i * C.rowH;
      const g = el(table, 'g');
      el(g, 'text', { x: 0, y, class: 'fig-t fig-strong' }, `${p.who} · ${p.what.toLowerCase()}`);
      const ev = el(g, 'g');
      check(ev, 0, y + 9, 8).setAttribute('style', 'stroke: var(--quiet)');
      el(ev, 'text', { x: 13, y: y + 16, class: 'fig-t fig-quiet' }, 'Root cause · traced');
      const capG = el(g, 'g');
      check(capG, C.cap, y - 8, 8);
      el(capG, 'text', { x: C.cap + 13, y, class: 'fig-t' }, p.cap.toFixed(1));
      el(capG, 'text', { x: C.cap + 13, y: y + 16, class: 'fig-t fig-quiet' }, `share ${p.amt.toFixed(1)}`);
      const warG = el(g, 'g');
      check(warG, C.war, y - 8, 8);
      el(warG, 'text', { x: C.war + 13, y, class: 'fig-t' }, p.warranty);
      el(warG, 'text', { x: C.war + 13, y: y + 16, class: 'fig-t fig-quiet' }, 'all in term');
      rowsOut.push({ p, g, ev, capG, warG, ...timeline(g, C.nx0, C.nx1, y - 4, i === 0) });
    });
    H = tTop + 30 + (tested.length - 1) * C.rowH + 22;
  } else {
    tested.forEach((p, i) => {
      const y = tTop + i * 150;
      const g = el(table, 'g');
      el(g, 'text', { x: 0, y, class: 'fig-t fig-strong' }, `${p.who} · ${p.what.toLowerCase()}`);
      const capG = el(g, 'g');
      check(capG, 0, y + 10, 8);
      el(capG, 'text', { x: 13, y: y + 18, class: 'fig-t' }, `Cap ${p.cap.toFixed(1)} · share ${p.amt.toFixed(1)}`);
      const warG = el(g, 'g');
      check(warG, 0, y + 27, 8);
      el(warG, 'text', { x: 13, y: y + 35, class: 'fig-t' }, `Warranty ${p.warranty}`);
      const ev = el(g, 'g');
      check(ev, 0, y + 44, 8);
      el(ev, 'text', { x: 13, y: y + 52, class: 'fig-t' }, 'Root cause · traced');
      el(g, 'text', { x: 13, y: y + 69, class: 'fig-t fig-quiet' }, 'Notice within 5 days');
      rowsOut.push({ p, g, ev, capG, warG, ...timeline(g, 13, W - 2, y + 98, i === 0, 0) });
    });
    H = tTop + 150 + 124;
  }

  // A day scale with the notice window, the day the defect is found, and the notice.
  function timeline(g, x0, x1, y, first, markX) {
    const xd = d => x0 + (x1 - x0) * d / days;
    el(g, 'rect', { x: xd(0), y: y - 6, width: xd(win) - xd(0), height: 12, class: 'fig-fill-line' });
    el(g, 'line', { x1: xd(0), x2: xd(days), y1: y, y2: y, class: 'fig-rule' });
    el(g, 'line', { x1: xd(win), x2: xd(win), y1: y - 9, y2: y + 9, class: 'fig-bar-line', style: 'stroke-width: 1.5' });
    el(g, 'line', { x1: xd(0), x2: xd(0), y1: y - 9, y2: y + 9, class: 'fig-tick' });
    const ticks = [0, win, days];
    if (compact || first) for (const d of ticks) {
      el(g, 'text', { x: xd(d), y: y + 22, 'text-anchor': d === 0 ? 'start' : d === days ? 'end' : 'middle', class: 'fig-t fig-quiet' },
        d === 0 ? (mode === 'wide' ? 'Found · day 0' : 'Found') : d === days ? `${days}` : `${d}`);
    }
    const mark = el(g, 'rect', { width: 9, height: 9, y: y - 4.5 });
    const note = el(g, 'text', { y: y - 10, class: 'fig-t fig-strong' });
    return { xd, mark, note, y };
  }

  const ribbonPath = (x0, a0, a1, x1, b0, b1) => {
    const m = (x0 + x1) / 2;
    return `M${x0} ${a0} C ${m} ${a0}, ${m} ${b0}, ${x1} ${b0} L ${x1} ${b1} C ${m} ${b1}, ${m} ${a1}, ${x0} ${a1} Z`;
  };

  function noticeDay(p, t, v) {
    if (t < T.late) return null;
    if (!p.late) return lerp(0, p.notice, inOut(span(t, T.late + .2, T.late + .9)));
    if (t < T.fix) return lerp(0, p.late, inOut(span(t, T.late + .2, T.late + 1.9)));
    return lerp(0, v, inOut(span(t, T.fix + .2, T.fix + .9)));
  }

  function render(t, v = NOTICE) {
    const fixK = inOut(span(t, T.fix + .5, T.fix + 1.1));
    const lateK = inOut(span(t, T.late + 1.7, T.late + 2.3)) * (1 - fixK) + fixK * lateAt(v);
    const done = t >= T.fix + 1.6;
    const bearsNow = 6 + 26 * lateK;
    ticker.textContent = compact
      ? (t < T.split ? 'Recall charged · 40.0' : t < T.test ? 'Traced to three causes' : t < T.late ? 'Each contract tested'
        : t < T.fix ? 'Late notice · 26.0 stays' : done ? (lateK > .5 ? 'Group 32 · A 8 · B 0' : 'Group 6 · A 8 · B 26') : `Notice on day ${Math.round(v)}`)
      : (t < T.split ? 'The carmaker charges the recall to the group · 40.0'
        : t < T.test ? 'Root cause: sensor 26.0 · housing 8.0 · assembly 6.0'
        : t < T.late ? 'Each supplier contract: cap, warranty, evidence, notice'
        : t < T.fix ? 'Found by hand on day 12, notice to B is late'
        : done ? `Group ${bearsNow.toFixed(1)} · Supplier A 8.0 · Supplier B ${(26 - 26 * lateK).toFixed(1)} · total 40.0`
        : `Flagged when the defect is found: notice on day ${Math.round(v)}`);
    ticker.setAttribute('opacity', span(t, .1, .6));

    // Carmaker charges the group: the band grows from the carmaker to the group.
    const ck = inOut(span(t, T.charge[0], T.charge[1]));
    car.setAttribute('opacity', span(t, .1, .4));
    carLabel.setAttribute('opacity', span(t, .1, .5));
    const cx0 = lerp(carX, gx + nodeW, ck);
    carBand.setAttribute('d', `M${cx0} ${flowTop} H ${carX} V ${flowTop + bandH} H ${cx0} Z`);
    carBand.setAttribute('opacity', ck > 0 ? 1 : 0);
    group.setAttribute('opacity', span(t, T.charge[1] - .4, T.charge[1]));
    groupLabel.setAttribute('opacity', span(t, T.charge[1] - .4, T.charge[1]));

    let groupBears = 0;
    parts.forEach((p, i) => {
      const s = inOut(span(t, T.split + .2 + i * .6, T.split + 1.4 + i * .6));
      const x1 = lerp(gx, lx, s);
      const b0 = lerp(p.g0, p.d0, s), b1 = lerp(p.g1, p.d1, s);
      const d = ribbonPath(gx, p.g0, p.g1, x1, b0, b1);
      const lost = p.late ? lateK : 0;
      p.ribbon.setAttribute('d', d);
      p.ribbon.setAttribute('opacity', s > 0 ? 1 - lost : 0);
      p.lost.setAttribute('d', d);
      p.lost.setAttribute('opacity', lost);
      const nk = span(t, T.split + 1.1 + i * .6, T.split + 1.5 + i * .6);
      p.node.setAttribute('opacity', nk);
      set(p.node, { class: lost > .5 ? 'fig-open' : 'fig-net' });
      p.label.setAttribute('opacity', nk);
      if (p.key === 'G') {
        const bears = p.amt + parts[0].amt * lateK;
        groupBears = bears;
        p.l2.textContent = lateK > .02 ? `Bears ${bears.toFixed(1)}` : compact ? `Own ${p.amt.toFixed(1)}` : `Own assembly · ${p.amt.toFixed(1)}`;
        p.l2.setAttribute('class', `fig-t ${lateK > .02 ? 'fig-strong' : 'fig-quiet'}`);
      } else {
        p.l2.textContent = lost > .5 ? (compact ? 'Claim lost' : 'Claim lost · late') : compact ? `${p.what} ${p.amt.toFixed(1)}` : `${p.what} · ${p.amt.toFixed(1)}`;
        p.l2.setAttribute('class', `fig-t ${lost > .5 ? 'fig-strong' : 'fig-quiet'}`);
      }
    });

    head?.setAttribute('opacity', span(t, T.test, T.test + .4));
    rowsOut.forEach((r, i) => {
      const a = T.test + .2 + i * .5;
      r.g.setAttribute('opacity', span(t, a, a + .4));
      r.capG.setAttribute('opacity', span(t, a + .5, a + .8));
      r.warG.setAttribute('opacity', span(t, a + .9, a + 1.2));
      r.ev.setAttribute('opacity', span(t, a + 1.3, a + 1.6));
      const d = noticeDay(r.p, t, v);
      if (d === null) { r.mark.setAttribute('opacity', 0); r.note.setAttribute('opacity', 0); return; }
      const late = d > win + .5;
      const found = t >= T.fix && r.p.late && !late;
      set(r.mark, { x: r.xd(d) - 4.5, opacity: 1, fill: late ? pattern : 'currentColor', class: late ? 'fig-coll' : found ? 'fig-accent' : 'fig-mark' });
      r.note.setAttribute('class', `fig-t ${found ? 'fig-accent' : 'fig-strong'}`);
      const settled = Math.round(d);
      r.note.textContent = late ? `Day ${settled} · late` : `Day ${settled}`;
      // Label to the right of the mark unless it would run past the scale's end.
      const nx = r.xd(d);
      let len = 0;
      try { len = r.note.getComputedTextLength(); } catch { len = 0; }
      if (!len) len = r.note.textContent.length * 7;
      const right = nx + 8 + len > Math.min(W, r.xd(days) + 2);
      set(r.note, right ? { x: nx - 8, 'text-anchor': 'end', opacity: 1 } : { x: nx + 8, 'text-anchor': 'start', opacity: 1 });
    });
    void groupBears;
  }

  // Notes sit on free space: above the end of B's timeline, right of the cap figures,
  // and beside the group's own share.
  const rB = rowsOut[0];
  const capX = compact ? 182 : (mode === 'wide' ? 196 : 168) + 64;
  const notes = [
    { x: rB.xd(days) - 10, y: rB.y - (compact ? 24 : 22), title: 'Notice of defects',
      text: 'German law requires a buyer in a commercial sale to inspect goods and report a defect without undue delay, a hidden one once discovered; sending the notice in time is enough. Swiss law requires notice immediately on discovery, and the rule also governs damages claims. Late notice means the goods count as approved, unless the seller fraudulently concealed the defect. Supply contracts usually fix the period in days.',
      cite: '§ 377(1) to (5) HGB (Germany) · Art. 201 and 203 OR (Switzerland) · BGE 133 III 335 · supply contract, notice clause' },
    { x: capX, y: compact ? rB.y - 84 : rB.y - 4, title: 'Liability cap',
      text: 'Each supply contract caps the supplier’s liability, and a share above the cap stays with the buyer. Each share is tested against its own contract’s cap: 26.0 against 30.0 for the sensor, 8.0 against 10.0 for the housing. Under Swiss law a cap cannot exclude liability for intent or gross negligence.',
      cite: 'Supply contracts, limitation of liability clauses · Art. 100(1) OR' },
    { x: lx + 26, y: (parts[2].d0 + parts[2].d1) / 2, title: 'The group’s own share',
      text: 'Root cause analysis traces 6.0 of the cost to the group’s own assembly. No supplier answers for that part, whatever the notice, so it is the floor of what the group bears.',
      cite: 'Root cause report and part traceability records' },
  ];

  return {
    H,
    duration: T.end,
    steps: [
      { a: 0, b: T.split, label: 'The recall is charged',
        say: 'The carmaker recalls vehicles over a faulty part and charges the full EUR 40.0m to the supplier group.' },
      { a: T.split, b: T.test, label: 'Traced to its causes',
        say: 'Root cause analysis splits the cost: 26.0 for Supplier B’s sensor, 8.0 for Supplier A’s housing, 6.0 for the group’s own assembly.' },
      { a: T.test, b: T.late, label: 'Each contract tested',
        say: 'Each supply contract is tested: both shares sit under their caps, the vehicles are within warranty, and the root cause is documented. Each contract also requires notice within 5 days.' },
      { a: T.late, b: T.fix, label: 'A late notice keeps the cost',
        say: 'Found by hand, the defect is reported to Supplier B on day 12. Notice is late, the claim is lost, and the group carries 32.0.' },
      { a: T.fix, b: T.end, label: 'Each bears its own share',
        say: 'Ruth flags the defect the day it is found and drafts notice to Supplier B for sign-off on day 2. Each party then bears only its own share: the group pays 6.0.' },
    ],
    result: {
      value: v => 6 + 26 * lateAt(v), decimals: 1, before: 'EUR ', after: 'm', at: T.fix + .6,
      label: v => (lateAt(v) > .5 ? 'borne by the group: notice to Supplier B came too late' : 'borne by the group, only its own share of a 40.0m recall'),
    },
    control: {
      label: 'What if notice to Supplier B goes out on day',
      min: 1, max: 12, step: 1, value: NOTICE,
      marks: [{ v: 2, label: 'Flagged' }, { v: 5, label: 'Deadline' }, { v: 12, label: 'By hand' }],
      format: v => `Day ${Math.round(v)}`,
      say: v => (v <= win
        ? `Notice on day ${v} is within the 5 days the contract allows. Supplier B answers for its 26.0, and the group bears only its own 6.0.`
        : `Notice on day ${v} misses the 5-day deadline by ${v - win} day${v - win > 1 ? 's' : ''}. The claim against Supplier B is lost and the group bears 32.0 of the 40.0.`),
    },
    notes,
    render,
  };
}

const NOTICE = 2;
const lateAt = v => span(v, 5, 5.6);

export function audit() {
  const shares = [26, 8, 6];
  return [
    ['shares sum to the recall', shares.reduce((a, b) => a + b), 40],
    ['sensor share within its cap', Math.min(26, 30), 26],
    ['housing share within its cap', Math.min(8, 10), 8],
    ['late notice: group bears own share and sensor', 6 + 26 * lateAt(12), 32],
    ['notice on time: group bears own share', 6 + 26 * lateAt(NOTICE), 6],
  ];
}
