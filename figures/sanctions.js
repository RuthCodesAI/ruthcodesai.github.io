import { lerp, span, inOut, out, el, set } from './kit.js';

/* ------------------------------------------------------------------ */
/* Sanctions: one counterparty, two listed shareholders, three ownership tests.
   EU: holdings of different listed persons are aggregated (Council Best Practices,
   doc 11623/24, paras 63 and 64; guidance, not binding law). UK: OFSI does not
   aggregate different designated persons' holdings absent a joint arrangement or
   control of one by the other (UK Financial Sanctions FAQs, Russia FAQ 4); ownership
   means more than 50%. US: OFAC 50 Percent Rule, 50% or more in the aggregate
   (FAQs 398, 399, 401). The control is Listed person B's share. */

const A = 30;            // Listed person A, fixed
const B = 25;            // Listed person B, as told
const MAXB = 60;
const euUs = v => span(v, 19, 20);   // aggregated 30 + v reaches 50 at v = 20
const uk = v => span(v, 50, 51);     // B alone exceeds 50 at v = 51
const owned = v => 2 * euUs(v) + uk(v);

export default function sanctions(svg, W, opts = {}) {
  const compact = W < 560;
  const tight = !compact && (opts.maxH ?? 1e4) < 400;
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  // Ownership graph
  const hy = compact ? 58 : tight ? 50 : 62;
  const cy = compact ? 128 : tight ? 108 : 138;
  const cxC = W / 2;
  const cw = compact ? 150 : 176, ch = 30;
  const xs = compact ? [W * .17, W * .5, W * .83] : [W * .2, W * .5, W * .8];
  const holders = [
    { label: 'Listed person A', short: 'Listed A', listed: true, pct: () => A },
    { label: 'Listed person B', short: 'Listed B', listed: true, pct: v => v },
    { label: 'Other shareholders', short: 'Others', listed: false, pct: v => 100 - A - v },
  ];
  const graph = holders.map((h, i) => {
    const x = xs[i];
    const ex = cxC + (x - cxC) * .25;
    const edge = el(svg, 'path', { d: `M${x} ${hy + 9} C ${x} ${(hy + cy) / 2}, ${ex} ${(hy + cy) / 2 - 10}, ${ex} ${cy - ch / 2}`, pathLength: 1, class: h.listed ? 'fig-edge' : 'fig-edge-quiet' });
    const node = el(svg, 'circle', { cx: x, cy: hy, r: 7, class: h.listed ? 'fig-node-listed' : 'fig-node' });
    const label = el(svg, 'text', { x, y: hy - 16, 'text-anchor': 'middle', class: `fig-t ${h.listed ? 'fig-strong' : 'fig-quiet'}` }, compact ? h.short : h.label);
    // Each share sits beside its holder's node, off the edges.
    const pct = el(svg, 'text', { x: x + 12, y: hy + 4, class: 'fig-t fig-num fig-strong' });
    return { h, edge, node, label, pct };
  });
  const company = el(svg, 'g');
  el(company, 'rect', { x: cxC - cw / 2, y: cy - ch / 2, width: cw, height: ch, class: 'fig-node' });
  el(company, 'text', { x: cxC, y: cy + 4, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, 'Counterparty C');

  // Regime rows: a 0 to 100 percent scale with each regime's threshold at 50.
  const regimes = [
    { key: 'EU', city: 'Brussels', short: '50% or more, added', rule: '50% or more, aggregated', aggregate: true, start: 2.4,
      verdict: v => (euUs(v) > .5 ? 'Owned · assets frozen' : 'Not owned on these holdings') },
    { key: 'UK', city: 'London', short: 'Over 50%, each alone', rule: 'More than 50%, each holding alone', aggregate: false, start: 5.0,
      verdict: v => (uk(v) > .5 ? 'Owned · B alone holds over half' : 'Not owned · control still tested') },
    { key: 'US', city: 'Washington', short: '50% or more, added', rule: '50% or more, aggregated', aggregate: true, start: 7.6,
      verdict: v => (euUs(v) > .5 ? 'Blocked' : 'Not blocked on these holdings') },
  ];
  const rowTop = cy + (compact ? 46 : tight ? 44 : 54);
  const rowH = compact ? 72 : tight ? 46 : 58;
  const nameW = compact ? 0 : 140;
  const verdictW = compact ? 0 : 230;
  const sx0 = nameW;
  const sx1 = compact ? W - 34 : W - verdictW - 24;
  const sx = p => sx0 + (sx1 - sx0) * p / 100;
  const rows = regimes.map((r, i) => {
    const y = rowTop + i * rowH;
    const g = el(svg, 'g');
    const by = compact ? y + 10 : y;
    el(g, 'text', { x: 0, y: compact ? y : by + 9, class: 'fig-t fig-strong' }, compact ? `${r.key} · ${r.city}` : r.key);
    if (!compact) el(g, 'text', { x: 30, y: by + 9, class: 'fig-t fig-quiet' }, r.city);
    el(g, 'rect', { x: sx0, y: by, width: sx1 - sx0, height: 12, class: 'fig-track' });
    const a = el(g, 'rect', { x: sx0, y: by, height: r.aggregate ? 12 : 5, class: 'fig-net' });
    const b = el(g, 'rect', { x: sx0, y: r.aggregate ? by : by + 7, height: r.aggregate ? 12 : 5, class: r.aggregate ? 'fig-accent' : 'fig-net' });
    el(g, 'line', { x1: sx(50), x2: sx(50), y1: by - 6, y2: by + 18, class: 'fig-bar-line' });
    const rule = compact
      ? el(g, 'text', { x: W, y, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, r.short)
      : el(g, 'text', { x: sx(50) + 6, y: by - 6, class: 'fig-t fig-quiet' }, r.rule);
    const sum = el(g, 'text', { y: by + 9, class: `fig-t fig-num ${r.aggregate ? 'fig-accent' : 'fig-strong'}` });
    const verdict = el(g, 'text', { x: compact ? 0 : sx1 + 24, y: compact ? y + 40 : by + 9, class: 'fig-t fig-strong' });
    return { r, y, by, a, b, sum, verdict, rule, g };
  });
  const lastBar = rows[2].by + 12 + (compact ? 22 : 0);
  const noteY = lastBar + (compact ? 22 : 22);
  const note = el(svg, 'text', { x: 0, y: noteY, class: 'fig-t fig-quiet' }, compact ? 'Ownership tests only. Control is' : 'Ownership tests only. Each regime also has a separate control test.');
  const note2 = compact ? el(svg, 'text', { x: 0, y: noteY + 16, class: 'fig-t fig-quiet' }, 'a separate test in each regime.') : null;
  const H = noteY + (compact ? 22 : 8);

  function render(t, v = B) {
    const n = owned(v);
    const end = compact
      ? (n > 2.5 ? 'Owned in all three' : n > 1.5 ? 'Cleared in London only' : 'Owned in none')
      : (n > 2.5 ? 'Owned in Brussels, London and Washington' : n > 1.5 ? 'Cleared in London, blocked in Brussels and Washington' : 'Under half: owned in none of the three');
    const lines = compact
      ? ['Two listed shareholders', 'Brussels: holdings added', 'London: each holding alone', 'Washington: 50 percent rule', end]
      : ['A counterparty with two listed shareholders', 'Brussels: add the listed holdings together', 'London: test each holding on its own', 'Washington: the 50 percent rule', end];
    ticker.textContent = lines[t < 2.4 ? 0 : t < 5 ? 1 : t < 7.6 ? 2 : t < 10 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));
    graph.forEach((g, i) => {
      const k = out(span(t, .2 + i * .25, 1.2 + i * .25));
      g.node.setAttribute('opacity', k);
      g.label.setAttribute('opacity', k);
      set(g.edge, { 'stroke-dasharray': 1, 'stroke-dashoffset': 1 - inOut(span(t, .6 + i * .25, 1.8 + i * .25)) });
      g.pct.textContent = `${Math.round(g.h.pct(v) * span(t, 1 + i * .25, 2 + i * .25))}%`;
      g.pct.setAttribute('opacity', span(t, 1 + i * .25, 1.3 + i * .25));
      // The listed edges pulse while a regime is reading them.
      const reading = rows.some(r => t >= r.r.start && t < r.r.start + 2.6);
      if (g.h.listed) g.edge.setAttribute('stroke-width', reading ? 1.2 + .8 * (.5 + .5 * Math.sin(t * 6)) : 1.2);
    });
    company.setAttribute('opacity', out(span(t, 1, 1.8)));
    for (const row of rows) {
      const { r } = row;
      const k = span(t, r.start, r.start + 2.2);
      row.g.setAttribute('opacity', span(t, r.start - .3, r.start + .2));
      const pa = A * inOut(span(k, 0, .5));
      const pb = v * inOut(span(k, .4, .9));
      set(row.a, { width: sx(pa) - sx0 });
      if (r.aggregate) set(row.b, { x: sx(pa), width: sx(pb) - sx0 });
      else set(row.b, { width: sx(pb) - sx0 });
      let x;
      if (r.aggregate) {
        const total = pa + pb;
        row.sum.textContent = `${Math.round(total)}%`;
        x = sx(total) + 6;
        // Keep the figure off the threshold line.
        if (x < sx(50) + 6 && x + 26 > sx(50) - 3) x = sx(50) + 6;
      } else {
        row.sum.textContent = `${Math.round(pa)}% · ${Math.round(pb)}%`;
        x = Math.max(sx(Math.max(pa, pb)) + 8, sx(50) + 6);
      }
      set(row.sum, { x, opacity: span(k, .1, .3) });
      row.verdict.textContent = r.verdict(v);
      row.verdict.setAttribute('opacity', span(k, .9, 1));
      row.rule.setAttribute('opacity', span(k, 0, .2));
    }
    note.setAttribute('opacity', span(t, 10.2, 10.8));
    note2?.setAttribute('opacity', span(t, 10.2, 10.8));
  }

  // Notes sit in the name column (wide) or at the end of each verdict line (compact).
  const mark = row => (compact ? { x: W - 10, y: row.y + 36 } : { x: nameW - 16, y: row.by + 6 });
  const notes = [
    { ...mark(rows[0]), title: 'EU: 50% or more, holdings added',
      text: 'Since 23 October 2025 Regulation 269/2014 itself treats a person as owning an entity at 50% or more of its proprietary rights. Adding different listed persons’ holdings together is still guidance: the Council’s Best Practices give 30% plus 25% as their example. They also flag share transfers shortly before or after a listing as a sign of retained control. Some transaction bans in Regulation 833/2014 say “more than 50%” instead.',
      cite: 'Council Regulation (EU) 2025/2037 of 23 October 2025, Art. 1; Council of the EU, Best Practices, doc 11623/24 (3 July 2024), paras 63 and 67(c); Regulation (EU) No 833/2014, Art. 5aa(1)(b)' },
    { ...mark(rows[1]), title: 'UK: each holding on its own',
      text: 'Ownership in UK financial sanctions means holding more than 50% of the shares or voting rights. OFSI does not add together different designated persons’ holdings unless, for example, they are subject to a joint arrangement. Control is a separate test. HM Treasury’s 2026 call for evidence concerned the control test; aggregation and a 50% or more ownership threshold remain under active exploration, with no change announced by 1 December 2026.',
      cite: 'OFSI, UK Financial Sanctions FAQs, Russia FAQ 4; HM Treasury, Ownership and Control Test in UK Financial Sanctions Regulations, call for evidence (2026), paras 1.5 and 1.13; OFSI insights bulletin (30 June 2026)' },
    { ...mark(rows[2]), title: 'US: the 50 Percent Rule',
      text: 'OFAC treats an entity as blocked when blocked persons own 50% or more of it, individually or in the aggregate. Indirect holdings count only through a chain of blocked entities. The rule turns on ownership: an entity that blocked persons only control is not blocked by the rule, though OFAC urges caution. Licences issued on a listing day can carry their own wind-down end dates.',
      cite: 'OFAC, Revised Guidance on Entities Owned by Persons Whose Property and Interests in Property Are Blocked (13 August 2014); OFAC FAQs 398, 399 and 401; OFAC, recent actions, 22 October 2025' },
  ];

  return {
    H,
    duration: 12,
    steps: [
      { a: 0, b: 2.4, label: 'C has two listed shareholders',
        say: 'Counterparty C is owned 30% by Listed person A, 25% by Listed person B and 45% by others, with no joint arrangement between A and B.' },
      { a: 2.4, b: 5, label: 'EU adds the holdings together',
        say: 'EU guidance adds the two listed holdings together: at 55% C counts as owned by listed persons, so its assets are frozen.' },
      { a: 5, b: 7.6, label: 'UK tests each holding alone',
        say: 'The UK tests each designated person’s holding on its own: neither 30% nor 25% is more than half, so C is not owned, though control is still tested.' },
      { a: 7.6, b: 10, label: 'US applies its 50 percent rule',
        say: 'The US 50 Percent Rule adds blocked persons’ holdings together: at 55% C is itself blocked.' },
      { a: 10, b: 12, label: 'Ruth reruns it on listing day',
        say: 'C counts as owned in the EU and the US, not in the UK on ownership alone. Ruth reruns this for every counterparty, vessel and contract on listing day, so each cargo is cleared, licensed or stopped before the cut-off.' },
    ],
    result: {
      value: v => owned(v), decimals: 0, before: '', after: ' of 3', at: 10.4,
      label: v => {
        const n = owned(v);
        return n > 2.5 ? 'regimes treat C as owned, the UK too: B alone holds more than half'
          : n > 1.5 ? 'regimes treat C as owned: the UK does not add the two holdings'
            : 'regimes treat C as owned: the listed holdings stay under half';
      },
    },
    control: {
      label: 'What if Listed person B holds',
      min: 0, max: MAXB, step: 1, value: B,
      marks: [{ v: 20, label: 'EU · US line' }, { v: 25, label: 'As told' }, { v: 51, label: 'UK line' }],
      format: v => `${Math.round(v)}%`,
      say: v => {
        const b = Math.round(v), total = A + b;
        if (b < 20) return `With B at ${b}%, the listed holdings add up to ${total}%, under half. No regime treats C as owned, though each still tests control.`;
        if (b <= 50) return `With B at ${b}%, the listed holdings add up to ${total}%: the EU and the US treat C as owned, while in the UK neither holding is more than half, so C is cleared on ownership.`;
        return `With B at ${b}%, B alone holds more than half, so all three regimes treat C as owned, the UK included.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  return [
    ['holdings sum to 100%', A + B + (100 - A - B), 100],
    ['others hold 45% as told', 100 - A - B, 45],
    ['EU and US add the listed holdings: 55%', A + B, 55],
    ['UK: largest single holding is not more than 50%', Math.max(A, B) > 50 ? 1 : 0, 0],
    ['result as told: 2 of 3 regimes treat C as owned', owned(B), 2],
    ['B at 19%: aggregate 49%, owned in none', owned(19), 0],
    ['B at 20%: aggregate 50%, EU and US', owned(20), 2],
    ['B at 50%: UK still not owned', owned(50), 2],
    ['B at 51%: all three regimes', owned(51), 3],
  ];
}
