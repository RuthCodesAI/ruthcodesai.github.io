import { lerp, span, inOut, out, el, set, hatch } from './kit.js';

/* ------------------------------------------------------------------ */
/* Succession: a founder dies domiciled in Switzerland, a German and British
   national, widowed, with three children. The CHF 120m estate sits in four
   countries. The will leaves 96 to A and 12 each to B and C, and chooses the law
   of England and Wales. Two courts can decide: the Swiss court of the last
   domicile, and a German court (German national, German assets). Without the
   choice both apply Swiss law and each child is 8 short of the reserved share of
   20. With the choice the Swiss court applies English law (no reserved share),
   but a German court can keep the Pflichtteil on public policy grounds. The
   control is what the will leaves each of B and C. Figures in CHF m. */
export default function succession(svg, W) {
  const mode = W >= 820 ? 'wide' : W >= 560 ? 'mid' : 'compact';
  const wide = mode === 'wide', compact = mode === 'compact';
  const plain = hatch(svg);
  const found = hatch(svg, true);
  const cw = s => s.length * 7.1;
  const f1 = x => x.toFixed(1);

  const T = { will: 2.4, law: 5, choice: 8.2, award: 11.8, end: 14.6 };

  /* Estate by location */
  const assets = [
    { name: ['Switzerland', 'CH'], what: ['Holding company 60.0', 'Company 60.0', '60.0'], amt: 60 },
    { name: ['Germany', 'DE'], what: ['Real estate 24.0', 'Property 24.0', '24.0'], amt: 24 },
    { name: ['United Kingdom', 'UK'], what: ['Portfolio 18.0', '18.0'], amt: 18 },
    { name: ['United States', 'US'], what: ['Securities 18.0', '18.0'], amt: 18 },
  ];
  const gap = 3;
  const unit = (W - gap * (assets.length - 1)) / TOTAL;
  const fit = (opts, w) => opts.find(s => cw(s) <= w - 6) ?? opts[opts.length - 1];
  const E = { l1: 36, l2: 50, y: 58, h: 12 };
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  if (wide) el(svg, 'text', { x: W, y: 12, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'CHF m');
  let ax = 0;
  for (const a of assets) {
    a.x = ax; a.w = a.amt * unit; ax += a.w + gap;
    a.rect = el(svg, 'rect', { x: a.x, y: E.y, height: E.h, width: 0, class: 'fig-net' });
    a.label = el(svg, 'g');
    el(a.label, 'text', { x: a.x, y: E.l1, class: 'fig-t fig-strong' }, fit(a.name, a.w + gap));
    el(a.label, 'text', { x: a.x, y: E.l2, class: 'fig-t fig-quiet' }, fit(a.what, a.w + gap));
  }

  /* The will: the same 120.0, divided by heir */
  const Wl = { l1: 94, l2: 108, y: 116, h: 12 };
  const heirs = ['A', 'B', 'C'].map(k => ({ k, rect: el(svg, 'rect', { y: Wl.y, height: Wl.h, class: 'fig-net' }) }));
  const willHead = el(svg, 'g');
  el(willHead, 'text', { x: 0, y: Wl.l1, class: 'fig-t fig-strong' }, 'The will');
  el(willHead, 'text', { x: W, y: Wl.l1, 'text-anchor': 'end', class: 'fig-t fig-quiet' },
    wide ? 'Chooses the law of England and Wales' : 'English law chosen');
  const willA = el(willHead, 'text', { x: 0, y: Wl.l2, class: 'fig-t fig-strong' });
  const willBC = el(willHead, 'text', { x: W, y: Wl.l2, 'text-anchor': 'end', class: 'fig-t fig-strong' });

  /* Two courts that can decide */
  const rule = el(svg, 'line', { x1: 0, x2: W, y1: 146, y2: 146, class: 'fig-rule' });
  const colW = compact ? W : (W - (wide ? 56 : 36)) / 2;
  const lw = wide ? 172 : compact ? 62 : 96;
  const y0s = compact ? [170, 312] : [170, 170];
  const x0s = compact ? [0, 0] : [0, W - colW];
  const courts = [
    { key: 'CH', head: 'Swiss court', side: wide ? 'Last domicile · Art. 86 IPRG' : 'last domicile',
      law: [wide ? 'Swiss law · Art. 90 IPRG' : 'Swiss law · Art. 90 IPRG',
        wide ? 'English law, chosen · Art. 91 IPRG' : 'English law · Art. 91 IPRG'],
      mark: [compact ? 'Reserved 20.0' : 'Reserved share 20.0', 'No reserved share'] },
    { key: 'DE', head: 'German court', side: wide ? 'German national, German assets' : 'German assets',
      law: [wide ? 'Swiss law · last habitual residence' : 'Swiss law · habitual residence',
        wide ? 'English law chosen, but Pflichtteil kept' : 'Pflichtteil kept · ordre public',
        wide ? 'English law chosen · nothing to restore' : 'English law · none to restore'],
      mark: [compact ? 'Reserved 20.0' : 'Reserved share 20.0', compact ? 'Pflichtteil 20.0' : 'Pflichtteil 20.0'] },
  ];
  courts.forEach((c, i) => {
    const x0 = x0s[i], y0 = y0s[i];
    c.x0 = x0; c.y0 = y0;
    c.bx0 = x0 + lw; c.bx1 = x0 + colW - 4;
    c.xv = v => c.bx0 + (c.bx1 - c.bx0) * v / MAXV;
    c.g = el(svg, 'g');
    el(c.g, 'text', { x: x0, y: y0, class: 'fig-t fig-strong' }, c.head);
    el(c.g, 'text', { x: x0 + colW, y: y0, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, c.side);
    c.law0 = el(c.g, 'text', { x: x0, y: y0 + 16, class: 'fig-t fig-quiet' }, c.law[0]);
    c.law1 = el(c.g, 'text', { x: x0, y: y0 + 16, class: 'fig-t fig-strong' }, c.law[1]);
    if (c.law[2]) c.law2 = el(c.g, 'text', { x: x0, y: y0 + 16, class: 'fig-t fig-strong' }, c.law[2]);
    // the reserved share line and its label
    c.mline = el(c.g, 'line', { x1: c.xv(RESERVED), x2: c.xv(RESERVED), y1: y0 + 44, y2: y0 + 90, class: 'fig-tick' });
    c.mdash = el(c.g, 'line', { x1: c.xv(RESERVED), x2: c.xv(RESERVED), y1: y0 + 44, y2: y0 + 90, class: 'fig-dash-quiet' });
    c.m0 = el(c.g, 'text', { x: c.xv(RESERVED) - 6, y: y0 + 38, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, c.mark[0]);
    c.m1 = el(c.g, 'text', { x: c.xv(RESERVED) - 6, y: y0 + 38, 'text-anchor': 'end', class: `fig-t ${i ? 'fig-strong' : 'fig-quiet'}` }, c.mark[1]);
    // the axis the children's shares sit on
    el(c.g, 'line', { x1: c.bx0, x2: c.bx1, y1: y0 + 90, y2: y0 + 90, class: 'fig-rule' });
    c.rows = ['B', 'C'].map((k, j) => {
      const y = y0 + 56 + j * 24;
      const r = { y };
      el(c.g, 'text', { x: x0, y: y + 4, class: 'fig-t fig-strong' }, k);
      if (!compact) el(c.g, 'text', { x: x0 + 16, y: y + 4, class: 'fig-t fig-quiet' }, wide ? (k === 'B' ? 'Germany' : 'United Kingdom') : (k === 'B' ? 'DE' : 'UK'));
      r.val = el(c.g, 'text', { x: c.bx0 - 10, y: y + 4, 'text-anchor': 'end', class: 'fig-t fig-strong' });
      r.bar = el(c.g, 'rect', { x: c.bx0, y: y - 5, height: 10, class: 'fig-net' });
      r.claim = el(c.g, 'rect', { y: y - 5, height: 10, class: 'fig-accent' });
      r.hatch = el(c.g, 'rect', { y: y - 5, height: 10, fill: plain, class: 'fig-coll' });
      r.hatchA = el(c.g, 'rect', { y: y - 5, height: 10, fill: found, style: 'stroke: var(--fig-accent); stroke-width: 1' });
      r.gapT = el(c.g, 'text', { x: c.xv(RESERVED) + 6, y: y + 4, class: 'fig-t' });
      return r;
    });
    c.aLine = el(c.g, 'text', { x: x0, y: y0 + 108, class: 'fig-t fig-strong' });
  });
  const H = y0s[1] + 116;

  const gift = (t, v) => (t < T.award ? DRAFT : lerp(DRAFT, v, inOut(span(t, T.award + .2, T.award + .9))));

  function render(t, v = DRAFT) {
    const g = gift(t, v);
    const done = t >= T.award + 2;
    const chK = inOut(span(t, T.choice + .3, T.choice + 1.1));     // Swiss court takes the chosen law
    const deK = inOut(span(t, T.choice + 1.5, T.choice + 2.3));    // German court keeps the Pflichtteil
    const paidK = inOut(span(t, T.award + 1.1, T.award + 1.9));    // the claims are awarded in Germany
    const short = Math.max(0, RESERVED - g);

    ticker.setAttribute('opacity', span(t, .05, .5));
    ticker.textContent = compact
      ? (t < T.will ? 'Estate 120.0 in four countries'
        : t < T.law ? `Will · A ${f1(TOTAL - 2 * g)} · B, C ${f1(g)}`
        : t < T.choice ? 'No choice: Swiss law in both'
        : t < T.award ? 'English law chosen: courts split'
        : !done ? 'What each court awards'
        : short > 0 ? `A keeps ${f1(TOTAL - 2 * g)} or ${f1(TOTAL - 2 * RESERVED)}` : 'Reserved shares met in both')
      : (t < T.will ? 'The estate · 120.0 in four countries'
        : t < T.law ? `The will leaves A ${f1(TOTAL - 2 * g)}, B and C ${f1(g)} each`
        : t < T.choice ? 'No choice of law: both courts apply Swiss law'
        : t < T.award ? 'English law chosen: the two courts now differ'
        : !done ? 'What each court awards'
        : short > 0 ? `A keeps ${f1(TOTAL - 2 * g)} in a Swiss court, ${f1(TOTAL - 2 * RESERVED)} in a German court`
        : 'Each child has the reserved share in both courts');

    // Estate: four locations, drawn left to right
    assets.forEach((a, i) => {
      const k = out(span(t, .2 + i * .35, .9 + i * .35));
      set(a.rect, { width: a.w * k });
      a.label.setAttribute('opacity', span(t, .5 + i * .35, .9 + i * .35));
    });

    // Will: the same total divided by heir
    const wk = out(span(t, T.will + .2, T.will + 1.3));
    const parts = [TOTAL - 2 * g, g, g];
    const hg = gap * Math.min(1, g / 2);          // the gaps close as B's and C's shares reach zero
    const wu = (W - 2 * hg) / TOTAL;
    let hx = 0;
    heirs.forEach((h, i) => {
      const w = parts[i] * wu;
      set(h.rect, { x: hx, width: Math.max(0, Math.min(w, W * wk - hx)) });
      hx += w + hg;
    });
    willHead.setAttribute('opacity', span(t, T.will + .8, T.will + 1.3));
    willA.textContent = wide ? `A, Switzerland · ${f1(parts[0])}` : `A ${f1(parts[0])}`;
    willBC.textContent = wide ? `B, Germany ${f1(g)} · C, United Kingdom ${f1(g)}` : `B ${f1(g)} · C ${f1(g)}`;

    // Courts
    rule.setAttribute('opacity', span(t, T.law, T.law + .3));
    courts.forEach((c, i) => {
      const show = span(t, T.law + .1 + i * .3, T.law + .5 + i * .3);
      c.g.setAttribute('opacity', show);
      const grow = inOut(span(t, T.law + .6, T.law + 1.4));
      const gapK = span(t, T.law + 1.4, T.law + 1.9);
      const swiss = i === 0;
      const lawK = swiss ? chK : deK;
      c.law0.setAttribute('opacity', 1 - lawK);
      // Once each child has the reserved share, a German court has nothing to restore.
      const met = c.law2 && t >= T.award && short === 0 ? 1 : 0;
      c.law1.setAttribute('opacity', lawK * (1 - met));
      c.law2?.setAttribute('opacity', lawK * met);
      // A Swiss court applying English law has no reserved share to test against.
      const resK = swiss ? 1 - chK : 1;
      c.mline.setAttribute('opacity', resK);
      c.mdash.setAttribute('opacity', 1 - resK);
      c.m0.setAttribute('opacity', 1 - lawK);
      c.m1.setAttribute('opacity', lawK);
      const paid = swiss ? 0 : paidK * (short > 0 ? 1 : 0);
      c.rows.forEach(r => {
        const gg = g * grow;
        set(r.bar, { width: c.xv(gg) - c.bx0 });
        const cl = short * paid;
        set(r.claim, { x: c.xv(g), width: c.xv(g + cl) - c.xv(g), opacity: cl > 0 ? 1 : 0 });
        const hx0 = c.xv(g + cl), hw = Math.max(0, c.xv(RESERVED) - hx0);
        const vis = gapK * resK * (short > 0 ? 1 : 0);
        const accent = swiss ? 0 : deK;
        set(r.hatch, { x: hx0, width: hw, opacity: vis * (1 - accent) });
        set(r.hatchA, { x: hx0, width: hw, opacity: vis * accent });
        r.val.textContent = f1(gg + cl);
        if (paid > .5) {
          r.gapT.textContent = `+${f1(short)}`;
          r.gapT.setAttribute('class', 'fig-t fig-accent');
          r.gapT.setAttribute('opacity', 1);
        } else {
          r.gapT.textContent = `−${f1(short)}`;
          r.gapT.setAttribute('class', `fig-t ${accent > .5 ? 'fig-accent' : 'fig-strong'}`);
          r.gapT.setAttribute('opacity', vis);
        }
      });
      const a = TOTAL - 2 * g;
      const open = 2 * short * resK;
      c.aLine.setAttribute('opacity', span(t, T.law + 1.6, T.law + 2.1));
      c.aLine.textContent = paid > .5 ? `A keeps ${f1(a - 2 * short)} after the claims`
        : open > .05 ? `A ${f1(a)} · ${f1(open)} open to claims`
        : `A keeps ${f1(a)}`;
    });
  }

  // Notes sit on free space: after the law line of each court, and right of the
  // German court's Pflichtteil line.
  const [ch, de] = courts;
  const notes = [
    { x: ch.x0 + cw(ch.law[1]) + 16, y: ch.y0 + 12, title: 'Choosing a national law',
      text: 'A person domiciled in Switzerland may submit the estate by will to the law of a state of nationality; a Swiss citizen cannot use the choice to escape the Swiss reserved shares. The EU Succession Regulation allows the same choice and otherwise applies the law of the last habitual residence. English law has no reserved share, and its 1975 Act helps a child only where the deceased died domiciled in England and Wales.',
      cite: 'Art. 90, 91 IPRG (as revised, in force since 1 January 2025) · Art. 21, 22 Regulation (EU) No 650/2012 · s. 1(1) Inheritance (Provision for Family and Dependants) Act 1975' },
    { x: de.x0 + Math.max(cw(de.law[1]), cw(de.law[2])) + 16, y: de.y0 + 12, title: 'A German court and public policy',
      text: 'Where the last habitual residence is outside the EU, the courts of a member state where assets lie can rule on the whole succession if the deceased was its national. The Federal Court of Justice held that applying chosen English law breaches German public policy at least where it leaves a child no compulsory share independent of need, in a case with a sufficiently strong connection to Germany. Whether this case is connected strongly enough is for the court.',
      cite: 'Art. 10(1)(a), 35 Regulation (EU) No 650/2012 · BGH, 29 June 2022, IV ZR 110/21' },
    { x: de.xv(RESERVED) + 14, y: de.y0 + 34, title: 'The reserved share',
      text: 'Children inherit in equal shares, so with no spouse each statutory share is a third, 40.0. Since 2023 Swiss law reserves half of it, as German law does, so each child is entitled to 20.0. A child left less can claim the difference: by an action for reduction in Switzerland, or in Germany as a money claim against the other heirs.',
      cite: 'Art. 457, 471, 522 ZGB · §§ 1924, 2303, 2305 BGB' },
  ];

  return {
    H,
    duration: T.end,
    steps: [
      { a: 0, b: T.will, label: 'The estate by location',
        say: 'The founder dies domiciled in Switzerland, a German and British national, widowed with three children. The CHF 120.0m estate sits in four countries; New York law leaves the will’s effect on the US securities to the law of the domicile.' },
      { a: T.will, b: T.law, label: 'The will',
        say: 'The will leaves 96.0 to A, who runs the business in Switzerland, and 12.0 each to B in Germany and C in the United Kingdom. It chooses the law of England and Wales, the law of one of the founder’s nationalities.' },
      { a: T.law, b: T.choice, label: 'Without a choice of law',
        say: 'Without the choice, a Swiss court applies Swiss law as the law of the last domicile, and so does a German court, because the last habitual residence was in Switzerland. Each child’s reserved share is half of a third, 20.0, so B and C are each 8.0 short.' },
      { a: T.choice, b: T.award, label: 'With English law chosen',
        say: 'A Swiss court applies the chosen English law, which has no reserved share. A German court can also rule on the whole estate, and Germany’s highest civil court has refused chosen English law that left a child no compulsory share where the case was closely tied to Germany. There the 16.0 stays open.' },
      { a: T.award, b: T.end, label: 'What each court awards',
        say: 'If B and C sue in Germany and the court finds the connection strong enough, each recovers the 8.0 missing to the Pflichtteil and A keeps 80.0. A Swiss court leaves A 96.0. Leaving each child 20.0 gives the same result in either court.' },
    ],
    result: {
      value: v => openClaims(v), decimals: 1, before: 'CHF ', after: 'm', at: T.choice + 2,
      label: v => (openClaims(v) > 0
        ? 'in reserved-share claims the will leaves open to a German court'
        : 'in open claims: each child has the reserved share in either court'),
    },
    control: {
      label: 'What if the will leaves B and C each',
      min: 0, max: MAXV, step: 1, value: DRAFT,
      marks: [{ v: DRAFT, label: 'As drafted' }, { v: RESERVED, label: 'Reserved share' }],
      format: v => `CHF ${f1(Math.round(v))}m`,
      say: v => (v < RESERVED
        ? `Each child is ${f1(RESERVED - v)} short of the reserved share. A Swiss court applying English law leaves A ${f1(TOTAL - 2 * v)}; a German court can restore the Pflichtteil, and A keeps ${f1(TOTAL - 2 * RESERVED)}.`
        : `Each child receives at least the reserved share of 20.0, so neither court has anything to restore. A keeps ${f1(TOTAL - 2 * v)} whichever court decides.`),
    },
    notes,
    render,
  };
}

const TOTAL = 120, DRAFT = 12, RESERVED = 20, MAXV = 30, CHILDREN = 3;
const openClaims = v => 2 * Math.max(0, RESERVED - v);

export function audit() {
  const assets = [60, 24, 18, 18];
  const will = [TOTAL - 2 * DRAFT, DRAFT, DRAFT];
  const statutory = TOTAL / CHILDREN;
  return [
    ['assets by location sum to the estate', assets.reduce((a, b) => a + b), TOTAL],
    ['the will disposes of the whole estate', will.reduce((a, b) => a + b), TOTAL],
    ['statutory share of each child', statutory, 40],
    ['reserved share: half the statutory share', statutory / 2, RESERVED],
    ['as drafted: open claims, the headline result', openClaims(DRAFT), 16],
    ['as drafted: A keeps after claims in Germany', will[0] - openClaims(DRAFT), 80],
    ['each child left 20.0: nothing open', openClaims(RESERVED), 0],
  ];
}
