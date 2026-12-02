import { lerp, span, inOut, out, money, el, set, seeded, hatch, check } from './kit.js';

/* ------------------------------------------------------------------ */
/* Derivatives: 36 trades under three master agreements close out when the
   counterparty files. Agreement B elected automatic early termination, so it ends
   the moment before the filing; the bank terminates A and C by notice. Each
   agreement nets to one amount, collateral reduces C, and what the bank recovers
   turns on whether it may set off what it owes under B. Figures in USD m. */

function book() {
  const rand = seeded(19);
  const groups = [
    { key: 'A', form: '2002 ISDA', n: 14, net: 18.4, freeze: 4.0, how: 'Terminated by notice', short: 'By notice' },
    { key: 'B', form: '1992 ISDA', n: 10, net: -9.7, freeze: 1.4, how: 'Automatic early termination', short: 'Automatic', auto: true },
    { key: 'C', form: '2002 ISDA', n: 12, net: 14.2, freeze: 4.0, how: 'Terminated by notice', short: 'By notice', collateral: 8.0 },
  ];
  for (const g of groups) {
    const raw = Array.from({ length: g.n }, () => (rand() * 2 - 1) * 6.5);
    const shift = g.net / g.n - raw.reduce((a, b) => a + b, 0) / g.n;
    g.values = raw.map(v => v + shift);
    g.wobble = g.values.map(() => ({ a: 1.2 + rand() * 2.2, w: 2.2 + rand() * 3, p: rand() * 6 }));
  }
  return groups;
}
const CLAIM = 18.4 + 14.2 - 8.0; // A + C, net of collateral
const OWED = 9.7; // owed by the bank under B
const SETOFF = 0;
const claimAt = v => CLAIM - OWED * v;

export default function derivatives(svg, W, opts = {}) {
  const compact = W < 560;
  const tight = !compact && (opts.maxH ?? Infinity) < 360;
  const groups = book();
  const pattern = hatch(svg);

  const gap = compact ? 14 : 34;
  const gw = (W - gap * 2) / 3;
  const amp = compact ? 74 : tight ? 66 : 82;
  const base = compact ? 190 : tight ? 154 : 170;
  const holdsY = base + amp + (compact ? 12 : 16);
  const maxAbs = Math.max(...groups.flatMap(g => g.values.map(Math.abs)), ...groups.map(g => Math.abs(g.net)));
  const scale = amp / maxAbs;
  const nw = gw => Math.min(26, gw * .22);
  // Full titles only where B's title and note 1's marker after it clear C's title.
  const fullTitles = '_ · 1992 ISDA'.length * 7.04 + 14 + 11 <= gw + gap;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  const unit = el(svg, 'text', { x: W, y: 12, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, compact ? '' : 'USD m');

  // The set-off link sits under the bars it joins.
  const link = el(svg, 'path', { class: 'fig-open', style: 'stroke-dasharray: 3 3' });
  const linkLabel = el(svg, 'text', { 'text-anchor': 'middle', class: 'fig-t fig-strong' }, compact ? 'Set off' : 'Set off 9.7');

  const parts = groups.map((g, gi) => {
    const x0 = gi * (gw + gap);
    const cx = x0 + gw / 2;
    const layer = el(svg, 'g');
    const title = fullTitles ? `${g.key} · ${g.form}` : `${g.key} · ${g.form.slice(0, 4)}`;
    el(layer, 'text', { x: x0, y: 40, class: 'fig-t fig-strong' }, title);
    const status = el(layer, 'text', { x: x0, y: 56, class: 'fig-t fig-quiet' });
    el(layer, 'line', { x1: x0, x2: x0 + gw, y1: base, y2: base, class: 'fig-rule' });
    const bw = Math.max(2.5, Math.min(9, gw / (g.n * 1.7)));
    const step = (gw - bw) / (g.n - 1);
    const bars = g.values.map((_, i) => ({ x: x0 + i * step, node: el(layer, 'rect', { width: bw, class: 'fig-bar' }) }));
    const net = el(layer, 'rect', { width: nw(gw), class: 'fig-net' });
    const coll = g.collateral ? el(layer, 'rect', { width: nw(gw), fill: pattern, class: 'fig-coll' }) : null;
    const collLabel = g.collateral ? el(layer, 'text', { class: 'fig-t fig-quiet' }) : null;
    const netLabel = el(layer, 'text', { x: cx, 'text-anchor': 'middle', class: 'fig-t fig-num fig-strong' });
    const holds = el(layer, 'g');
    if (compact) check(holds, cx - 4, holdsY - 8);
    else {
      check(holds, x0, holdsY - 8);
      el(holds, 'text', { x: x0 + 12, y: holdsY, class: 'fig-t fig-quiet' }, 'Netting enforceable');
    }
    return { g, x0, cx, bw, bars, net, coll, collLabel, netLabel, status, holds, titleW: title.length * 7.04 };
  });

  // Ledger
  const ledgerY = compact ? 350 : holdsY + (tight ? 36 : 48);
  const H = compact ? 424 : ledgerY + (tight ? 26 : 44);
  const ledger = el(svg, 'g');
  const legend = compact ? el(svg, 'g') : null;
  const legendText = 'Netting enforceable in each case';
  if (legend) {
    check(legend, 0, base + 108);
    el(legend, 'text', { x: 12, y: base + 116, class: 'fig-t fig-quiet' }, legendText);
  }
  const usd = v => `USD ${Math.abs(v).toFixed(1)}m`;
  el(ledger, 'line', { x1: 0, x2: W, y1: ledgerY - 18, y2: ledgerY - 18, class: 'fig-rule' });
  const claimText = el(ledger, 'text', { x: 0, y: ledgerY, class: 'fig-t fig-strong' });
  const owedText = compact
    ? el(ledger, 'text', { x: 0, y: ledgerY + 18, class: 'fig-t fig-strong' })
    : el(ledger, 'text', { x: W, y: ledgerY, 'text-anchor': 'end', class: 'fig-t fig-strong' });
  const why = compact
    ? [el(ledger, 'text', { x: 0, y: ledgerY + 40, class: 'fig-t fig-quiet' }), el(ledger, 'text', { x: 0, y: ledgerY + 54, class: 'fig-t fig-quiet' })]
    : [el(ledger, 'text', { x: 0, y: ledgerY + 20, class: 'fig-t fig-quiet' })];

  const value = (g, i, t) => {
    const w = g.wobble[i];
    const live = Math.max(0, g.freeze - t);
    return g.values[i] + w.a * Math.sin(w.w * live + w.p) * Math.sin(Math.min(live, 1.2) * 1.3);
  };

  function render(t, v = SETOFF) {
    unit.setAttribute('opacity', span(t, 0, .6));
    ticker.textContent = t < 1 ? 'Open trades, valued daily'
      : t < 4 ? (compact ? 'Day 0 · Insolvency filing' : 'Day 0 · Counterparty files for insolvency')
      : t < 5 ? 'Day 3 · Termination dates fixed'
      : t < 8.5 ? 'One close-out amount per agreement'
      : t < 10.5 ? 'Collateral set against the claim'
      : 'What the bank can claim';
    ticker.setAttribute('opacity', span(t, .2, .8));
    const tops = [];
    for (const p of parts) {
      const { g } = p;
      const terminated = t >= g.freeze;
      p.status.textContent = terminated ? (compact ? g.short : g.how) : 'Live';
      // The automatic termination is the finding: B ended before anyone acted.
      p.status.setAttribute('class', `fig-t ${terminated ? (g.auto ? 'fig-accent' : 'fig-strong') : 'fig-quiet'}`);
      let acc = 0;
      p.bars.forEach((b, i) => {
        const grow = out(span(t, .1 + i * .04, .9 + i * .04));
        const merge = inOut(span(t, 5.2 + i * .14, 6.0 + i * .14));
        const x = value(g, i, t) * grow;
        acc += g.values[i] * merge;
        const h = Math.abs(x) * scale * (1 - merge);
        set(b.node, {
          x: lerp(b.x, p.cx - p.bw / 2, merge),
          y: x >= 0 ? base - h : base,
          height: Math.max(0, h),
          opacity: 1 - merge * .6,
          class: x >= 0 ? 'fig-bar' : 'fig-bar fig-neg',
        });
      });
      const w = nw(gw);
      const collK = g.collateral ? inOut(span(t, 8.7, 10.2)) : 0;
      const shown = acc - (g.collateral || 0) * collK;
      const nh = Math.abs(shown) * scale;
      set(p.net, { x: p.cx - w / 2, y: shown >= 0 ? base - nh : base, height: nh, class: shown >= 0 ? 'fig-net' : 'fig-net fig-neg', opacity: span(t, 5.1, 5.5) });
      tops.push(shown * scale);
      const settle = 6.0 + (g.values.length - 1) * .14;
      const topH = Math.max(Math.abs(shown), g.collateral && collK > 0 ? acc : 0) * scale;
      set(p.netLabel, { y: shown >= 0 ? base - topH - 8 : base + nh + 16, opacity: span(t, settle - .15, settle + .35) });
      p.netLabel.textContent = money(shown);
      if (p.coll) {
        const ch = g.collateral * scale * collK;
        const topY = base - acc * scale;
        set(p.coll, { x: p.cx - w / 2, y: topY, height: ch, opacity: collK > 0 ? 1 : 0 });
        p.collLabel.textContent = compact ? 'CSA' : `Collateral ${money(-g.collateral)}`;
        const room = W - (p.cx + w / 2 + 6) >= p.collLabel.textContent.length * 7.1;
        set(p.collLabel, { y: topY + Math.max(12, ch / 2 + 4), opacity: span(t, 8.9, 9.4), x: room ? p.cx + w / 2 + 6 : p.cx - w / 2 - 6, 'text-anchor': room ? 'start' : 'end' });
      }
      p.holds.setAttribute('opacity', span(t, 7.4, 8.0));
    }
    legend?.setAttribute('opacity', span(t, 7.4, 8.0));

    // Set-off: B's amount joins A's claim and leaves the ledger.
    const [a, b] = parts;
    const w = nw(gw);
    const ay = base - Math.max(0, tops[0]) / 2, by = base - tops[1] / 2;
    const ax = a.cx + w / 2 + 3, bx = b.cx - w / 2 - 3;
    link.setAttribute('d', `M${bx} ${by} C ${bx - (bx - ax) * .5} ${by}, ${ax + (bx - ax) * .5} ${ay}, ${ax} ${ay}`);
    const lk = v * span(t, 10.5, 11);
    link.setAttribute('opacity', lk);
    set(linkLabel, { x: b.x0 - gap / 2, y: base + 30, opacity: lk });
    b.net.setAttribute('opacity', span(t, 5.1, 5.5) * (1 - .55 * v));

    const claim = claimAt(v), owed = OWED * (1 - v);
    const on = v >= .5;
    claimText.textContent = compact
      ? `${on ? 'Net claim on the estate' : 'Claim against the estate'}  ${usd(claim)}`
      : `${on ? 'Net claim, A + C − B' : 'Claim against the estate (A + C)'}  ${usd(claim)}`;
    owedText.textContent = compact ? `Owed to the estate  ${usd(owed)}` : `Owed to the estate${on ? '' : ' (B)'}  ${usd(owed)}`;
    const lines = compact
      ? (on ? ['B set off against A under the', '2002 form: one net claim, 14.9.'] : ['No set-off: the bank pays the 9.7', 'and claims 24.6 in the insolvency.'])
      : [on ? [
        'Set off under Section 6(f) of A: one net claim of 14.9, nothing paid to the estate.',
        'Section 6(f) set-off: one net claim of 14.9, nothing paid to the estate.',
      ].find(x => x.length * 7.04 <= W - 26) ?? 'Section 6(f) set-off: one net claim of 14.9.'
        : 'Without set-off the bank pays the 9.7 under B in full and claims 24.6.'];
    why.forEach((n, i) => { n.textContent = lines[i]; });
    ledger.setAttribute('opacity', span(t, 10.8, 11.6));
  }

  // Notes: beside B's title, beside the netting check, and by the set-off line.
  const pB = parts[1], pA = parts[0];
  const notes = [
    { x: pB.x0 + pB.titleW + 14, y: 36, title: 'Automatic early termination',
      text: 'Under the ISDA Master Agreement the non-defaulting party ends all trades by notice, fixing an Early Termination Date. If the parties elect Automatic Early Termination, a filing ends them at once, as of the moment before it. Agreement B elected it, so its trades are valued as of day 0, while A and C are valued as of the day-3 notice.',
      cite: 'ISDA Master Agreement (1992 and 2002 forms), Section 6(a)' },
    compact
      ? { x: Math.min(W - 10, 12 + legendText.length * 7.04 + 14), y: base + 112, ...NETTING }
      : { x: pA.x0 + 12 + 19 * 7.04 + 14, y: holdsY - 4, ...NETTING },
    compact
      ? { x: Math.min(W - 10, 28 * 7.04 + 16), y: ledgerY + 14, ...SETOFF_NOTE }
      : { x: W - 10, y: ledgerY + 16, ...SETOFF_NOTE },
  ];

  return {
    H,
    duration: 12.5,
    steps: [
      { a: 0, b: 2.5, label: 'The counterparty files',
        say: 'The counterparty files for insolvency with 36 trades open under three master agreements with the bank.' },
      { a: 2.5, b: 5, label: 'Trades valued at termination',
        say: 'Agreement B elected automatic early termination, so it ended the moment before the filing, and the bank ends A and C by notice on day 3.' },
      { a: 5, b: 8.5, label: 'Each agreement nets',
        say: 'The trades under each agreement net to one amount: 18.4 owed to the bank under A, 9.7 owed by the bank under B and 14.2 owed to it under C.' },
      { a: 8.5, b: 10.5, label: 'Collateral applied',
        say: 'Collateral of 8.0 held under the credit support annex reduces the amount under C to 6.2.' },
      { a: 10.5, b: 12.5, label: 'What the bank can claim',
        say: 'The bank claims 24.6 from the estate under A and C and owes 9.7 under B. Mapped before the filing, Ruth’s netting opinion shows at once whether A’s Section 6(f) lets it set one against the other under the estate’s insolvency law.' },
    ],
    result: {
      value: claimAt, decimals: 1, before: 'USD ', after: 'm', at: 10.8,
      label: v => (v >= .5
        ? 'net claim against the estate, with the 9.7 owed under B set off'
        : 'claim against the estate, while the bank pays the 9.7 it owes under B in full'),
    },
    control: {
      label: 'What if the bank sets off what it owes under B',
      min: 0, max: 1, step: 1, value: SETOFF,
      marks: [{ v: 0, label: 'No set-off' }, { v: 1, label: 'Set off' }],
      format: v => (v >= .5 ? 'Set off' : 'No set-off'),
      say: v => (v >= .5
        ? 'Set off under Section 6(f) of agreement A, a 2002 form, the 9.7 the bank owes under B cuts its claim to 14.9, so that 9.7 is recovered in full rather than as a dividend, if the estate’s insolvency law recognises the set-off.'
        : 'Without set-off the bank pays the 9.7 it owes under B to the estate in full and proves for 24.6 alongside the other creditors.'),
    },
    notes,
    render,
  };
}

const NETTING = {
  title: 'Netting holds in insolvency',
  text: 'Insolvency law lets close-out netting run, for qualifying parties. In the United States the Bankruptcy Code does not stay a swap participant’s right to end swap agreements on insolvency or to net their termination values. In Germany trades under one master agreement count as a single contract, and the parties may agree that it ends on a filing.',
  cite: '11 U.S.C. §§ 560, 561 (United States) · § 104(3) and (4) InsO (Germany)',
};
const SETOFF_NOTE = {
  title: 'Set-off across agreements',
  text: 'Only the 2002 form lets the non-defaulting party reduce an Early Termination Amount owed to it by setting off other amounts it owes the defaulting party, under any agreement. Insolvency law must also allow it: US law preserves set-off of mutual pre-filing debts, and German law groups only trades under one agreement. The netting opinion decides.',
  cite: '2002 ISDA Master Agreement, Section 6(f) · 11 U.S.C. § 553(a) · § 104(3) InsO',
};

export function audit() {
  const [a, b, c] = book();
  const sum = g => g.values.reduce((s, x) => s + x, 0);
  return [
    ['trades under A net to 18.4', sum(a), 18.4],
    ['trades under B net to −9.7', sum(b), -9.7],
    ['trades under C net to 14.2', sum(c), 14.2],
    ['claim: A + C less collateral', sum(a) + sum(c) - c.collateral, claimAt(0)],
    ['claim after set-off of B', claimAt(1), 14.9],
  ];
}
