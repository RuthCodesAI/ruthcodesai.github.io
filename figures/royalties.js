import { clamp, lerp, span, inOut, el, set, hatch } from './kit.js';

/* ------------------------------------------------------------------ */
/* Royalties: a fund buys royalties on a marketed drug from January 2027. The
   license pays country by country until the later of the last valid claim
   covering the product (SPCs and term extensions included) and regulatory
   exclusivity. One basic patent family expires in July 2029 everywhere; a US
   term extension runs to July 2031 (14 years after approval), EU SPCs to July
   2033 (15 years after the first EU authorisation) plus 6 paediatric months to
   January 2034. Regulatory exclusivity ended first in every market, so the
   patents set the term. A nullity action threatens the German SPC: if it
   succeeds, German royalties end with the patent. Dates as decimal years
   (.5 = 1 July); amounts in USD m a year, undiscounted. */

const START = 2027;            // royalties bought from 1 January 2027
const PATENT = 2029.5;         // basic patent: filed July 2009, 20 years
const US_APPROVAL = 2017.5, EU_APPROVAL = 2018.5;
const US_END = Math.min(PATENT + 2.8, US_APPROVAL + 14);   // extension capped at 14 years after approval
const SPC = EU_APPROVAL - (PATENT - 20) - 5;                // gap from filing to first EU authorisation, less 5
const SPC_END = PATENT + Math.min(SPC, 5);
const EU_END = SPC_END + .5;                                // paediatric extension
const RATE = { US: 60, DE: 24, FR: 14, IT: 10 };
const FALLS = PATENT;          // the case as told: the German SPC falls, generics enter with patent expiry

const deEnd = v => clamp(v, PATENT, EU_END);
const total = v => RATE.US * (US_END - START) + RATE.DE * (deEnd(v) - START) + (RATE.FR + RATE.IT) * (EU_END - START);
const month = y => `${y % 1 >= .25 ? 'Jul' : 'Jan'} ${Math.floor(y)}`;
const long = y => `${y % 1 >= .25 ? 'July' : 'January'} ${Math.floor(y)}`;
const half = v => Math.round(v * 2) / 2;

export default function royalties(svg, W, opts = {}) {
  const mode = W >= 820 ? 'wide' : W >= 560 ? 'mid' : 'compact';
  const compact = mode === 'compact', wide = mode === 'wide';
  const tight = (opts.maxH ?? 1e4) < 420;
  const lost = hatch(svg, true);

  // Geometry: four market rows on one year axis, then the royalty stream on the same axis.
  const x0 = { wide: 96, mid: 80, compact: 56 }[mode];
  const y0 = compact ? 2021 : 2016, y1 = 2035;
  const X = y => x0 + (y - y0) / (y1 - y0) * (W - x0 - 2);
  const G = tight
    ? { cy0: 48, rowH: 34, regY: 4, regH: 2, barY: 8, barH: 10, royY: 22, k: .7, gap: 40 }
    : { cy0: 56, rowH: 46, regY: 5, regH: 3, barY: 11, barH: 14, royY: 30, k: 1, gap: 48 };
  const axisY = G.cy0 + 3 * G.rowH + G.royY + 8;
  const sTop = axisY + G.gap, sH = 108 * G.k, sBot = sTop + sH;
  const H = Math.round(sBot + (compact ? 35 : 22));

  // A right-aligned caption keeps clear of the purchase line: the long wording
  // where it fits between the line and its end, the short one otherwise.
  const fitRight = (node, longText, shortText) => {
    node.textContent = longText;
    if (longText === shortText) return;
    let len = 0;
    try { len = node.getComputedTextLength(); } catch { len = 0; }
    if (!len) len = longText.length * 6.9;
    if (+node.getAttribute('x') - len < X(START) + 8) node.textContent = shortText;
  };

  const T = { license: 0, ext: 2.6, reg: 5.4, term: 8, fix: 11, end: 15 };

  const markets = [
    { key: 'US', name: 'US', end: US_END, ext: [[PATENT, US_END, .6]], reg: [US_APPROVAL, US_APPROVAL + 5],
      extText: compact ? 'PTE 2031' : `PTE to ${month(US_END)}`,
      regText: compact ? 'NCE to 2022' : wide ? 'NCE exclusivity to Jul 2022' : 'NCE to Jul 2022' },
    { key: 'DE', name: 'Germany', end: EU_END },
    { key: 'FR', name: 'France', end: EU_END },
    { key: 'IT', name: 'Italy', end: EU_END },
  ];
  for (const m of markets.slice(1)) Object.assign(m, {
    ext: [[PATENT, SPC_END, .6], [SPC_END, EU_END, .38]], reg: [EU_APPROVAL, EU_APPROVAL + 10],
    extText: compact ? 'SPC 2034' : wide || mode === 'mid' ? `SPC + 6 months to ${month(EU_END)}` : '',
    regText: compact ? '8 + 2 to 2028' : wide ? 'Data and market protection to Jul 2028' : '8 + 2 years to Jul 2028',
  });
  const patentText = compact ? 'Patent 2029' : `Patent to ${month(PATENT)}`;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  // Purchase line through rows and stream.
  const buy = el(svg, 'g');
  el(buy, 'line', { x1: X(START), x2: X(START), y1: G.cy0 - 14, y2: sBot, class: 'fig-cursor' });
  el(buy, 'text', { x: X(START), y: G.cy0 - 20, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, 'Purchase');

  // Year axis under the rows.
  const axis = el(svg, 'g');
  el(axis, 'line', { x1: x0, x2: W, y1: axisY, y2: axisY, class: 'fig-rule' });
  for (const y of compact ? [2025, 2030, 2035] : [2020, 2025, 2030, 2035]) {
    el(axis, 'line', { x1: X(y), x2: X(y), y1: axisY, y2: axisY + 4, class: 'fig-tick' });
    el(axis, 'text', { x: X(y), y: axisY + 16, 'text-anchor': y === 2035 ? 'end' : 'middle', class: 'fig-t fig-quiet' }, `${y}`);
  }

  markets.forEach((m, i) => {
    const cy = G.cy0 + i * G.rowH;
    m.cy = cy;
    m.barC = cy + G.barY + G.barH / 2;
    m.g = el(svg, 'g');
    el(m.g, 'text', { x: 0, y: m.barC + 4, class: 'fig-t fig-strong' }, m.name);
    m.regBand = el(m.g, 'rect', { y: cy + G.regY, height: G.regH, class: 'fig-fill-quiet' });
    m.regLabel = el(m.g, 'text', { x: X(Math.max(m.reg[0], y0)), y: cy, class: 'fig-t fig-quiet' }, m.regText);
    m.patent = el(m.g, 'rect', { y: cy + G.barY, height: G.barH, class: 'fig-bar' });
    m.exts = m.ext.map(([a, b, o]) => ({ a, b, r: el(m.g, 'rect', { y: cy + G.barY, height: G.barH, class: 'fig-bar', 'fill-opacity': o }) }));
    if (m.key === 'DE') m.risk = el(m.g, 'rect', { y: cy + G.barY + .75, height: G.barH - 1.5, fill: lost, class: 'fig-accent-line' });
    m.right = el(m.g, 'text', { y: cy, 'text-anchor': 'end', class: 'fig-t fig-quiet' });
    m.roy = el(m.g, 'path', { class: 'fig-stroke', style: 'stroke-width: 2; stroke-linecap: butt' });
  });

  // The royalty stream: stacked by market, US at the base. The stack keeps the shape of the
  // seller's model; what the German SPC puts at risk is hatched in place.
  const sHead = el(svg, 'g');
  el(sHead, 'text', { x: X(START) - 8, y: sTop - 10, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, compact ? 'USD m' : 'Total, USD m');
  el(sHead, 'text', { x: X(START) + 6, y: sTop - 10, class: 'fig-t fig-quiet' }, compact ? 'A year' : 'Royalties a year');
  const sBase = el(svg, 'line', { x1: X(START), x2: W, y1: sBot, y2: sBot, class: 'fig-rule' });
  const order = ['US', 'DE', 'FR', 'IT'];
  const shade = { US: 1, DE: .78, FR: .58, IT: .42 };
  const bands = {};
  for (const key of order) bands[key] = [0, 1, 2, 3].map(() => el(svg, 'rect', { class: 'fig-bar', 'fill-opacity': shade[key], style: 'stroke: var(--ground); stroke-width: 1' }));
  const sLost = [0, 1].map(() => el(svg, 'rect', { fill: lost, class: 'fig-accent-line' }));
  const stackAt = (y, key) => { // base and top of a market's band at year y
    let base = 0;
    for (const k of order) {
      const end = markets.find(m => m.key === k).end;
      if (y >= end) continue;
      if (k === key) return [base, base + RATE[k] * G.k];
      base += RATE[k] * G.k;
    }
    return null;
  };
  // Legend: one line per market at the left edge of the stream, spaced to stay legible.
  const legend = [];
  let prev = -1e9;
  for (const key of [...order].reverse()) {
    const [b, tp] = stackAt(START + .01, key);
    const y = Math.max(sBot - (b + tp) / 2 + 4, prev + 13);
    prev = y;
    legend.push({ key, t: el(svg, 'text', { x: X(START) - 8, y, 'text-anchor': 'end', class: 'fig-t fig-strong' }) });
  }
  const sx = { start: el(svg, 'text', { x: X(START), y: sBot + 15, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, wide ? month(START) : `${START}`) };
  sx.us = el(svg, 'text', { x: X(US_END), y: sBot + 15, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, wide ? month(US_END) : `${Math.floor(US_END)}`);
  sx.eu = el(svg, 'text', { x: X(EU_END), y: sBot + 15, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, wide ? month(EU_END) : `${Math.floor(EU_END)}`);
  sx.de = el(svg, 'text', { y: sBot + (compact ? 28 : 15), 'text-anchor': 'middle', class: 'fig-t fig-accent' });

  const hRect = (r, a, b, top, bot) => set(r, { x: X(a), width: Math.max(0, X(b) - X(a)), y: top, height: Math.max(0, bot - top) });

  function render(t, v = FALLS) {
    const fixK = inOut(span(t, T.fix + .4, T.fix + 1.4));
    const deTo = lerp(EU_END, deEnd(v), fixK);         // where German royalties stop
    const atRisk = fixK > 0 && deTo < EU_END - .01;
    const done = t >= T.fix + 1.6;
    const lossNow = RATE.DE * (EU_END - deTo);
    const upheld = deEnd(v) >= EU_END - .25;

    ticker.textContent = compact
      ? (t < T.ext ? 'Royalty term: patent or exclusivity' : t < T.reg ? 'Extended: US 2031 · EU 2034'
        : t < T.term ? 'Exclusivity ended first' : t < T.fix ? 'Royalties: USD 606m on the model'
        : !done ? 'Nullity action vs German SPC' : upheld ? 'German SPC upheld · USD 606m' : `German SPC at risk · ${Math.round(lossNow)} lost`)
      : (t < T.ext ? 'The license pays until the later of patent and exclusivity'
        : t < T.reg ? `Extensions: US to ${month(US_END)}, EU SPCs to ${month(EU_END)}`
        : t < T.term ? 'Regulatory exclusivity ended first in every market'
        : t < T.fix ? 'Royalties from Jan 2027: USD 606m on the seller’s model'
        : !done ? 'Ruth finds a nullity action against the German SPC'
        : upheld ? 'German SPC upheld: USD 606m of royalties'
        : `German SPC at risk: USD ${Math.round(lossNow)}m of royalties lost`);
    ticker.setAttribute('opacity', span(t, .1, .6));

    const regK = span(t, T.reg, T.reg + .4);
    const buyK = span(t, T.term, T.term + .5);
    buy.setAttribute('opacity', buyK);
    axis.setAttribute('opacity', span(t, .1, .6));

    markets.forEach((m, i) => {
      const a = T.license + .3 + i * .35;
      m.g.setAttribute('opacity', span(t, a, a + .4));
      // Basic patent: grows to July 2029.
      const pk = inOut(span(t, a, a + 1.4));
      hRect(m.patent, y0, lerp(y0, PATENT, pk), m.cy + G.barY, m.cy + G.barY + G.barH);
      // Extensions grow from the patent's end, with a hairline of paper between segments.
      let reach = lerp(y0, PATENT, pk);
      m.exts.forEach((e, j) => {
        const ek = inOut(span(t, T.ext + .3 + i * .25 + j * .8, T.ext + 1.3 + i * .25 + j * .8));
        const to = lerp(e.a, e.b, ek);
        const shown = m.key === 'DE' && atRisk ? Math.min(to, deTo) : to;   // past the risk point, only the hatch
        set(e.r, { x: X(e.a) + 1, width: Math.max(0, X(shown) - X(e.a) - 1), opacity: ek > 0 ? 1 : 0 });
        if (ek > 0) reach = to;
      });
      // Regulatory exclusivity: a quiet band above the bar, from approval.
      const rk = inOut(span(t, T.reg + .2 + i * .25, T.reg + 1.4 + i * .25));
      const r0 = Math.max(m.reg[0], y0);
      set(m.regBand, { x: X(r0), width: Math.max(0, X(lerp(r0, m.reg[1], rk)) - X(r0)) });
      m.regLabel.setAttribute('opacity', span(t, T.reg + 1 + i * .25, T.reg + 1.4 + i * .25) * regK);
      // Right caption: the protection end, then (Germany) the finding.
      const extK = span(t, T.ext + .3 + i * .25, T.ext + .9 + i * .25);
      const showExt = extK >= .5;
      if (m.key === 'DE' && fixK > .5) {
        set(m.right, { x: X(EU_END), opacity: 1, class: `fig-t ${upheld ? 'fig-quiet' : 'fig-accent'}` });
        fitRight(m.right, upheld ? `SPC upheld to ${month(EU_END)}` : 'SPC at risk: nullity action', upheld ? 'SPC upheld' : 'SPC at risk');
      } else {
        set(m.right, {
          x: X(showExt ? reach : lerp(y0, PATENT, pk)), class: 'fig-t fig-quiet',
          opacity: showExt ? clamp(extK * 2 - 1) : span(t, a + 1.2, a + 1.5) * (1 - clamp(extK * 2)),
        });
        if (showExt) fitRight(m.right, m.extText, m.key === 'US' ? 'PTE 2031' : 'SPC 2034');
        else m.right.textContent = patentText;
      }
      // German SPC at risk: hatched from where royalties would stop.
      if (m.risk) {
        set(m.risk, { x: X(deTo), width: Math.max(0, X(EU_END) - X(deTo)), opacity: atRisk ? 1 : 0 });
      }
      // Royalty term: a line below the bar from purchase to the end of the term.
      const end = m.key === 'DE' ? deTo : m.end;
      const yk = inOut(span(t, T.term + .5 + i * .2, T.term + 2 + i * .2));
      const xe = X(lerp(START, end, yk));
      const yr = m.cy + G.royY;
      m.roy.setAttribute('d', `M${X(START)} ${yr} H ${xe} M${xe} ${yr - 4} V ${yr + 4}`);
      m.roy.setAttribute('opacity', yk > 0 ? 1 : 0);
      m.roy.setAttribute('class', m.key === 'DE' && atRisk ? 'fig-accent-stroke' : 'fig-stroke');
    });

    // Stream: revealed left to right from the purchase date.
    const sk = inOut(span(t, T.term + .6, T.term + 2.6));
    const xr = lerp(START, EU_END, sk);
    sHead.setAttribute('opacity', buyK);
    sBase.setAttribute('opacity', buyK);
    const cut = [START, US_END, EU_END];
    for (const key of order) {
      const end = markets.find(m => m.key === key).end;
      let n = 0;
      for (let s = 0; s < cut.length - 1; s++) {
        const a = cut[s], b = Math.min(cut[s + 1], end, xr);
        const st = stackAt((cut[s] + cut[s + 1]) / 2, key);
        if (!st || b <= a) continue;
        const top = sBot - st[1], bot = sBot - st[0];
        if (key === 'DE' && atRisk) {
          hRect(bands[key][n++], a, Math.min(b, deTo), top, bot);
        } else hRect(bands[key][n++], a, b, top, bot);
      }
      for (; n < 4; n++) set(bands[key][n], { width: 0 });
    }
    // The German loss, hatched in the accent where it sat in the stack.
    for (let s = 0; s < 2; s++) {
      const a = Math.max(cut[s], deTo), b = Math.min(cut[s + 1], EU_END, xr);
      const st = stackAt((cut[s] + cut[s + 1]) / 2, 'DE');
      if (atRisk && b > a) hRect(sLost[s], a, b, sBot - st[1] + .75, sBot - st[0] - .75);
      else set(sLost[s], { width: 0 });
    }
    const sums = {
      US: RATE.US * (US_END - START), DE: RATE.DE * (deTo - START),
      FR: RATE.FR * (EU_END - START), IT: RATE.IT * (EU_END - START),
    };
    legend.forEach(({ key, t: node }, i) => {
      node.textContent = `${markets.find(m => m.key === key).name} ${Math.round(sums[key])}`;
      node.setAttribute('opacity', span(t, T.term + .8 + i * .15, T.term + 1.2 + i * .15));
      node.setAttribute('class', `fig-t ${key === 'DE' && atRisk ? 'fig-accent' : 'fig-strong'}`);
    });
    sx.start.setAttribute('opacity', buyK);
    sx.eu.setAttribute('opacity', sk >= .999 ? 1 : 0);
    const deGap = Math.abs(deTo - US_END);
    sx.us.setAttribute('opacity', (xr >= US_END ? 1 : 0) * (atRisk ? span(deGap, .9, 1.3) : 1));
    sx.de.textContent = wide ? month(half(deTo)) : `${Math.floor(half(deTo))}`;
    set(sx.de, { x: X(deTo), opacity: atRisk && done ? 1 - span(deTo, EU_END - 1, EU_END - .6) : 0 });
  }

  const de = markets[1], us = markets[0], it = markets[3];
  const notes = [
    { x: X((PATENT + US_END) / 2), y: us.barC, title: 'US patent term extension',
      text: 'The extension restores part of the time spent in regulatory review, but the patent may not run more than 14 years after approval. Approved in July 2017, the product keeps its patent to July 2031. Its 5-year new chemical entity exclusivity ended in July 2022.',
      cite: '35 U.S.C. 156(c)(3) · 21 U.S.C. 355(j)(5)(F)(ii)' },
    { x: X((PATENT + SPC_END) / 2), y: it.barC, title: 'SPC term',
      text: 'The basic patent was filed in July 2009 and the first EU authorisation came in July 2018. The SPC runs for that 9-year gap less 5 years: 4 years, to July 2033, within the 5-year maximum. Six more months follow a completed paediatric plan, applied for by July 2031 and authorised in every Member State.',
      cite: 'Reg. (EC) No 469/2009, Art. 7(4) and Art. 13(1) to (3) · Reg. (EC) No 1901/2006, Art. 36(1) and (3)' },
    { x: X((PATENT + EU_END) / 2 + .6), y: de.barC, title: 'An SPC at risk',
      text: 'An SPC is invalid if granted although the product is not protected by a basic patent in force. A generic maker has brought a nullity action against the German SPC, before the Federal Patent Court, appealable to the Federal Court of Justice. The license treats a claim as invalid only once a decision is final, so royalties stop in July 2029 only if the SPC finally falls.',
      cite: 'Reg. (EC) No 469/2009, Arts. 3(a) and 15(1)(a) · Patentgesetz §§ 16a(2) and 22 · license, definition of Valid Claim' },
  ];

  return {
    H,
    duration: T.end,
    steps: [
      { a: T.license, b: T.ext, label: 'The royalty term',
        say: 'The license pays royalties country by country until the later of the last valid patent claim covering the product, SPCs included, and the end of regulatory exclusivity. The basic patent expires in July 2029.' },
      { a: T.ext, b: T.reg, label: 'Patents extended',
        say: 'A US term extension runs to July 2031, 14 years after approval. EU SPCs run to July 2033, and a paediatric extension, if applied for in time, adds 6 months, to January 2034.' },
      { a: T.reg, b: T.term, label: 'Exclusivity ends first',
        say: 'Regulatory exclusivity ended first: US new chemical entity exclusivity in July 2022, EU data and market protection in July 2028. The patents set the royalty term in every market.' },
      { a: T.term, b: T.fix, label: 'Royalties by country',
        say: 'From January 2027 the fund receives royalties to July 2031 in the US and January 2034 in Germany, France and Italy: USD 606m on the seller’s model, which assumes every extension is granted.' },
      { a: T.fix, b: T.end, label: 'The German SPC at risk',
        say: 'Ruth finds a pending nullity action against the German SPC and reads the license’s valid-claim definition. If a final decision ends the SPC, royalties stop at patent expiry in July 2029: USD 498m, not 606m.' },
    ],
    result: {
      value: v => total(v), decimals: 0, before: 'USD ', after: 'm', at: T.fix + .6,
      label: v => (deEnd(v) >= EU_END - .25 ? 'of royalties if the German SPC is upheld'
        : deEnd(v) <= PATENT + .25 ? 'of royalties if the German SPC falls, not the 606m in the seller’s model'
        : `of royalties with generics in Germany from ${long(half(v))}`),
    },
    control: {
      label: 'What if generics enter Germany in',
      min: PATENT, max: EU_END, step: .5, value: FALLS,
      marks: [{ v: PATENT, label: 'SPC falls' }, { v: SPC_END, label: 'No extension' }, { v: EU_END, label: 'Extension granted' }],
      format: v => month(half(v)),
      say: v => (deEnd(v) >= EU_END - .25
        ? 'The German SPC is upheld. Royalties run to January 2034 in Germany, France and Italy, and the fund receives USD 606m.'
        : `Generics enter Germany in ${long(half(v))}. German royalties stop there, ${(EU_END - half(v)).toFixed(1)} years early, and the fund receives USD ${Math.round(total(half(v)))}m.`),
    },
    notes,
    render,
  };
}

export function audit() {
  return [
    ['SPC: 9-year gap less 5 years', SPC, 4],
    ['patent and SPC end 15 years after EU authorisation', SPC_END, EU_APPROVAL + 15],
    ['US extension capped 14 years after approval', US_END, 2031.5],
    ['paediatric extension adds 6 months', EU_END - SPC_END, .5],
    ['EU exclusivity (8 + 2) ends before the patent', Math.max(EU_APPROVAL + 10, PATENT), PATENT],
    ['royalties if the German SPC holds', total(EU_END), 606],
    ['royalties if it falls', total(FALLS), 498],
    ['by market if it falls: US 270, DE 60, FR 98, IT 70', 270 + 60 + 98 + 70, total(FALLS)],
    ['German loss: 4.5 years at 24', total(EU_END) - total(FALLS), 4.5 * 24],
  ];
}
