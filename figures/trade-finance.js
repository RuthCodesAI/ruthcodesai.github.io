import { lerp, span, inOut, out, el, set, hatch, check } from './kit.js';

/* Trade finance: three documents presented for one drawing, each tested against
   the physical record it describes. The bill of lading against the vessel's
   position track, the warehouse receipt against the tank's capacity and the
   receipts already issued on it, the invoice against the bank's earlier drawings. */

const CAPACITY = 80000, RECEIPT = 50000, PLEDGED = 50000, DRAWING = 31.5;
const overOf = p => Math.max(0, p + RECEIPT - CAPACITY);
const findingsOf = p => 2 + (overOf(p) > 0 ? 1 : 0);
const tonnes = n => `${(Math.round(n / 1000) * 1000).toLocaleString('en-GB')} t`;
// Mono labels: 11px with .04em tracking measures 7.04px a character. fit() takes
// the first wording that fits the room, so a label never outgrows its column.
const tw = s => s.length * 7.04;
const fit = (room, ...c) => c.find(x => x && tw(x) <= room) ?? c[c.length - 1];

function cross(parent, x, y, s = 7) {
  return el(parent, 'path', { d: `M${x} ${y}l${s} ${s}M${x + s} ${y}l${-s} ${s}`, class: 'fig-stroke', style: 'stroke: var(--fig-accent)' });
}

export default function tradeFinance(svg, W, opts = {}) {
  const maxH = opts.maxH ?? Infinity;
  // wide: a card beside each piece of evidence; cols: three columns for a short
  // landscape screen; compact: one block under another.
  const mode = W >= 560 && maxH < 420 ? 'cols' : W >= 760 ? 'wide' : 'compact';
  const wide = mode === 'wide', cols = mode === 'cols';
  const short = !wide;
  const accent = hatch(svg, true);
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });

  const docs = [
    { name: 'Bill of lading', title: 'Bill of lading · Vessel 1', lines: ['Vessel 1 · 50,000 t', 'Loaded Port A · 14 Mar'], verdicts: ['Date contradicts vessel track', 'Date contradicts track'], at: 5.6 },
    { name: 'Warehouse receipt', title: 'Warehouse receipt · Tank 4', lines: ['Storage B · Tank 4', '50,000 t'], verdicts: ['Exceeds tank capacity', 'Over tank capacity'], oks: ['Within tank capacity', 'Within capacity'], at: 8.6 },
    { name: 'Invoice INV-2207', title: 'Invoice INV-2207 · USD 31.5m', lines: ['50,000 t at USD 630', 'USD 31.5m'], verdicts: ['Invoice already financed', 'Already financed'], at: 11.0 },
  ];
  const cardW = 200, cardH = 64;
  const evH = wide ? [100, 76, 112] : [84, 82, 98];
  const gapC = 24;
  const cw = cols ? (W - gapC * 2) / 3 : W;

  // Blocks: where each document's evidence and verdict sit.
  let y = 32;
  const blocks = docs.map((d, i) => {
    const card = el(svg, 'g');
    let b;
    if (wide) {
      el(card, 'rect', { x: .5, y: y + .5, width: cardW, height: cardH, class: 'fig-node' });
      el(card, 'text', { x: 12, y: y + 19, class: 'fig-t fig-strong' }, d.name);
      d.lines.forEach((line, j) => el(card, 'text', { x: 12, y: y + 37 + j * 16, class: 'fig-t fig-quiet' }, line));
      b = { x0: cardW + 44, x1: W, ey: y, vx: 0, vy: y + cardH + 22 };
      y += Math.max(evH[i], cardH + 30) + 34;
    } else if (cols) {
      const x0 = i * (cw + gapC);
      el(card, 'text', { x: x0, y: 34, class: 'fig-t fig-strong' }, fit(cw, d.title, d.name));
      b = { x0, x1: x0 + cw, ey: 48, vx: x0, vy: 48 + Math.max(...evH) + 20 };
    } else {
      el(card, 'text', { x: 0, y, class: 'fig-t fig-strong' }, d.title);
      const ey = y + 14;
      b = { x0: 0, x1: W, ey, vx: 0, vy: ey + evH[i] + 12 };
      y = b.vy + 26;
    }
    // The last verdict carries a note marker after it, so it leaves room for one.
    const room = (wide ? W : b.x1) - b.vx - 14 - (i === 2 ? 26 : 0);
    d.verdict = fit(room, ...d.verdicts);
    if (d.oks) d.ok = fit(room, ...d.oks);
    const verdict = el(svg, 'g');
    const bad = cross(verdict, b.vx, b.vy - 8);
    const good = i === 1 ? check(verdict, b.vx, b.vy - 8, 8) : null;
    const vtext = el(verdict, 'text', { x: b.vx + 14, y: b.vy, class: 'fig-t fig-strong' }, d.verdict);
    return { d, card, verdict, bad, good, vtext, ...b };
  });

  /* Block 1: the bill of lading against Vessel 1's track, drawn as distance from
     Port A along the route (1,130 nm), with the vessel's reported positions. */
  const b0 = blocks[0];
  const map = el(svg, 'g');
  const route = 1130;
  const ax = b0.x0 + (short ? 22 : 26);
  const bx = b0.x1 - (short ? 22 : 26);
  const ly = b0.ey + (short ? 36 : 42);
  const nx = nm => ax + (bx - ax) * nm / route;
  const track = el(map, 'line', { x1: bx, x2: bx, y1: ly, y2: ly, class: 'fig-line-quiet' });
  const stops = [
    { nm: 1130, label: '10 Mar' }, { nm: 880, label: '12 Mar', minor: true }, { nm: 620, label: '14 Mar', key: true },
    { nm: 360, label: '16 Mar', minor: true }, { nm: 120, label: '18 Mar', minor: true }, { nm: 0, label: '19 Mar' },
  ].map(st => {
    const x = nx(st.nm);
    const dot = el(map, 'circle', { cx: x, cy: ly, r: 2.4, class: 'fig-mark' });
    const label = short && st.minor ? null
      : el(map, 'text', { x, y: ly - 11, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, st.label);
    return { ...st, x, dot, label };
  });
  for (const [x, name] of [[ax, 'Port A'], [bx, 'Port B']]) {
    el(map, 'rect', { x: x - 4.5, y: ly - 4.5, width: 9, height: 9, class: 'fig-node' });
    el(map, 'text', { x, y: ly + (short ? 19 : 21), 'text-anchor': 'middle', class: `fig-t ${name === 'Port A' ? 'fig-strong' : 'fig-quiet'}` }, name);
  }
  const vessel = el(map, 'circle', { cy: ly, r: 4.5, class: 'fig-mark' });
  const key = stops.find(st => st.key);
  const ring = el(map, 'circle', { cx: key.x, cy: ly, r: 7.5, class: 'fig-accent-stroke' });
  const claim = el(map, 'g');
  // The claim is followed by note 1's marker, so it leaves room for one.
  const claimText = fit(b0.x1 - (ax - 4) - 26, short ? null : 'Bill of lading: loaded here on 14 Mar', 'B/L: loaded here 14 Mar', 'B/L: loaded 14 Mar');
  el(claim, 'text', { x: ax - 4, y: ly - (short ? 27 : 29), class: 'fig-t fig-strong' }, claimText);
  const dim = el(map, 'g');
  const dy = ly + (short ? 30 : 36);
  el(dim, 'line', { x1: ax, x2: ax, y1: dy - 7, y2: dy + 4, class: 'fig-tick' });
  el(dim, 'line', { x1: key.x, x2: key.x, y1: ly + 9, y2: dy + 4, class: 'fig-tick' });
  el(dim, 'line', { x1: ax, x2: key.x, y1: dy, y2: dy, class: 'fig-stroke' });
  el(dim, 'text', short
    ? { x: ax - 4, y: dy + 14, class: 'fig-t fig-strong' }
    : { x: (ax + key.x) / 2, y: dy + 17, 'text-anchor': 'middle', class: 'fig-t fig-strong' },
  short ? fit(b0.x1 - (ax - 4), '620 nm away on 14 Mar', '620 nm away') : 'On 14 Mar Vessel 1 was 620 nm from Port A');

  /* Block 2: the warehouse receipt against the tank. */
  const b1 = blocks[1];
  const tank = el(svg, 'g');
  const tx = v => b1.x0 + (b1.x1 - b1.x0) * v / 100000;
  const by = b1.ey + (short ? 18 : 20);
  el(tank, 'rect', { x: tx(0), y: by, width: tx(CAPACITY) - tx(0), height: 14, class: 'fig-track' });
  const pledged = [
    el(tank, 'rect', { x: tx(0), y: by, height: 14, class: 'fig-fill-quiet' }),
    el(tank, 'rect', { x: tx(30000) + 1, y: by, height: 14, class: 'fig-fill-quiet' }),
  ];
  const mine = el(tank, 'rect', { y: by, height: 14, class: 'fig-net' });
  const over = el(tank, 'rect', { x: tx(CAPACITY), y: by, height: 14, fill: accent, class: 'fig-accent-line' });
  el(tank, 'line', { x1: tx(CAPACITY), x2: tx(CAPACITY), y1: by - 8, y2: by + 18, class: 'fig-bar-line' });
  el(tank, 'text', { x: tx(CAPACITY) - 6, y: by - 7, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, short ? 'Capacity 80,000 t' : 'Tank 4 capacity 80,000 t');
  const lblPledged = el(tank, 'text', { x: tx(0), y: by + (short ? 30 : 32), class: 'fig-t fig-quiet' });
  const lblMine = el(tank, 'text', { x: tx(0), y: by + (short ? 45 : 50), class: 'fig-t' }, 'This receipt · 50,000 t');
  const lblOver = el(tank, 'text', short
    ? { x: tx(0), y: by + 60, class: 'fig-t fig-strong' }
    : { x: b1.x1, y: by + 50, 'text-anchor': 'end', class: 'fig-t fig-strong' });

  /* Block 3: the invoice against the bank's earlier drawings under the facility. */
  const b2 = blocks[2];
  const draw = el(svg, 'g');
  const dayX = d => b2.x0 + 4 + (b2.x1 - b2.x0 - 14) * d / 78; // day 0 = 1 Jan, day 78 = 20 Mar
  const base = b2.ey + (short ? 80 : evH[2] - 30);
  const hk = 46 / 31.5;
  el(draw, 'line', { x1: b2.x0, x2: b2.x1, y1: base, y2: base, class: 'fig-rule' });
  for (const [d, m] of [[0, 'Jan'], [31, 'Feb'], [59, 'Mar']]) {
    el(draw, 'line', { x1: dayX(d), x2: dayX(d), y1: base, y2: base + 4, class: 'fig-tick' });
    if (!(short && m === 'Mar')) el(draw, 'text', { x: dayX(d), y: base + 16, class: 'fig-t fig-quiet' }, m);
  }
  const drawings = [
    { d: 8, v: 18.2 }, { d: 22, v: 24.0 }, { d: 32, v: 31.5, match: true }, { d: 44, v: 12.8 },
    { d: 57, v: 27.4 }, { d: 64, v: 20.1 }, { d: 69, v: 15.6 },
  ].map(dr => ({ ...dr, x: dayX(dr.d), node: el(draw, 'rect', { x: dayX(dr.d) - 3.5, width: 7, class: 'fig-fill-quiet' }) }));
  const req = { d: 73, v: DRAWING, x: dayX(73) };
  const reqNode = el(draw, 'rect', { x: req.x - 3.5, width: 7, y: base - req.v * hk, height: req.v * hk, class: 'fig-open' });
  const reqLabel = el(draw, 'text', { x: b2.x1, y: base + 16, 'text-anchor': 'end', class: 'fig-t fig-strong' }, short ? 'Request' : 'This request');
  const cursor = el(draw, 'line', { y1: base - 52, y2: base, class: 'fig-cursor' });
  const m = drawings.find(dr => dr.match);
  const topY = base - 31.5 * hk - 4;
  const arc = el(draw, 'path', { d: `M${m.x} ${topY} C${m.x} ${topY - 26}, ${req.x} ${topY - 26}, ${req.x} ${topY}`, pathLength: 1, class: 'fig-accent-stroke' });
  const arcText = fit(b2.x1 - b2.x0, short || W < 800 ? null : 'Drawn on 2 Feb · same invoice, same cargo', 'Same invoice · drawn 2 Feb', 'Same invoice, 2 Feb');
  const arcHalf = arcText.length * 3.6;
  el(draw, 'text', { x: Math.min(b2.x1 - arcHalf, Math.max(b2.x0 + arcHalf, (m.x + req.x) / 2)), y: topY - 26, 'text-anchor': 'middle', class: 'fig-t fig-strong' }, arcText);
  const arcLabel = draw.lastChild;

  /* Footer: the drawing request held at presentation. */
  const lastV = Math.max(...blocks.map(b => b.vy));
  const fy = lastV + (wide ? 28 : 30);
  const footer = el(svg, 'g');
  el(footer, 'line', { x1: 0, x2: W, y1: fy - 16, y2: fy - 16, class: 'fig-rule' });
  const oneLine = W >= 560;
  if (oneLine) el(footer, 'text', { x: 0, y: fy, class: 'fig-t fig-strong' }, `Drawing request · USD ${DRAWING.toFixed(1)}m`);
  const held = el(footer, 'text', oneLine ? { x: W, y: fy, 'text-anchor': 'end', class: 'fig-t fig-strong' } : { x: 0, y: fy, class: 'fig-t fig-strong' });
  const H = fy + 6;

  const lines = short
    ? ['Three documents presented', 'Bill of lading vs the vessel', 'Receipt vs the tank', 'Invoice vs earlier drawings', 'Flagged before payment']
    : ['A drawing request · three documents presented', 'Bill of lading against Vessel 1’s position track', 'Warehouse receipt against Tank 4’s records', 'Invoice against the bank’s earlier drawings', 'Flagged at presentation, before the bank pays'];

  function render(t, p = PLEDGED) {
    ticker.textContent = lines[t < 2.2 ? 0 : t < 6 ? 1 : t < 9 ? 2 : t < 11.8 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .5));
    const ov = overOf(p);
    blocks.forEach((b, i) => {
      b.card.setAttribute('opacity', out(span(t, .2 + i * .45, .8 + i * .45)));
      b.verdict.setAttribute('opacity', span(t, b.d.at, b.d.at + .4));
      if (b.good) {
        const fails = ov > 0;
        b.bad.setAttribute('opacity', fails ? 1 : 0);
        b.good.setAttribute('opacity', fails ? 0 : 1);
        b.vtext.textContent = fails ? b.d.verdict : b.d.ok;
        b.vtext.setAttribute('class', `fig-t ${fails ? 'fig-strong' : 'fig-quiet'}`);
      }
    });

    // Block 1
    map.setAttribute('opacity', span(t, 2.0, 2.5));
    const k = span(t, 2.6, 4.8);
    const vx = lerp(bx, ax, k);
    set(track, { x2: vx });
    for (const st of stops) {
      const on = vx <= st.x + .5 ? 1 : 0;
      st.dot.setAttribute('opacity', on);
      if (st.label) {
        st.label.setAttribute('opacity', on);
        st.label.setAttribute('class', `fig-t ${st.key && t >= 5 ? 'fig-strong' : 'fig-quiet'}`);
      }
    }
    set(vessel, { cx: vx, opacity: span(t, 2.4, 2.7) * (1 - span(t, 4.9, 5.3)) });
    claim.setAttribute('opacity', span(t, 2.2, 2.6));
    const kg = span(t, 5.0, 5.5);
    ring.setAttribute('opacity', kg);
    dim.setAttribute('opacity', kg);

    // Block 2
    tank.setAttribute('opacity', span(t, 6.0, 6.35));
    const shown = p * inOut(span(t, 6.3, 7.1));
    set(pledged[0], { width: Math.max(0, tx(Math.min(shown, 30000)) - tx(0)) });
    set(pledged[1], { width: Math.max(0, tx(shown) - tx(30000) - 1), opacity: shown > 30000 ? 1 : 0 });
    const tankRoom = b1.x1 - b1.x0;
    lblPledged.textContent = p < 500 ? 'Pledged earlier · none'
      : fit(tankRoom, short ? null : `Pledged to other banks · ${tonnes(p)}`, `Pledged earlier · ${tonnes(p)}`, `Pledged · ${tonnes(p)}`);
    lblPledged.setAttribute('opacity', span(t, 6.9, 7.3));
    const km = inOut(span(t, 7.4, 8.4));
    const reach = p + RECEIPT * km;
    set(mine, { x: tx(p) + (p > 0 ? 1 : 0), width: Math.max(0, tx(Math.min(reach, CAPACITY)) - tx(p) - 1) });
    set(over, { width: Math.max(0, tx(reach) - tx(CAPACITY)), opacity: reach > CAPACITY ? 1 : 0 });
    lblMine.setAttribute('opacity', span(t, 7.4, 7.8));
    const overRoom = short ? tankRoom : tankRoom - tw('This receipt · 50,000 t') - 16;
    lblOver.textContent = ov > 0
      ? fit(overRoom, short ? null : `${tonnes(ov)} more than the tank holds`, `${tonnes(ov)} over capacity`, `${tonnes(ov)} over`)
      : fit(overRoom, `Fits · ${tonnes(CAPACITY - p - RECEIPT)} to spare`, `${tonnes(CAPACITY - p - RECEIPT)} to spare`);
    lblOver.setAttribute('class', `fig-t ${ov > 0 ? 'fig-accent' : 'fig-quiet'}`);
    lblOver.setAttribute('opacity', span(t, 8.3, 8.7));

    // Block 3
    draw.setAttribute('opacity', span(t, 9.0, 9.35));
    const kc = span(t, 9.4, 11.0);
    const cd = lerp(0, req.d - 2, kc);
    set(cursor, { x1: dayX(cd), x2: dayX(cd), opacity: t < 11 ? span(t, 9.3, 9.5) : 1 - span(t, 11, 11.3) });
    for (const dr of drawings) {
      const grow = out(span(t, 9.02 + dr.d / 200, 9.4 + dr.d / 200));
      const hit = dr.match && cd >= dr.d;
      set(dr.node, { y: base - dr.v * hk * grow, height: dr.v * hk * grow, class: hit ? 'fig-net' : 'fig-fill-quiet' });
    }
    reqNode.setAttribute('opacity', span(t, 9.05, 9.4));
    reqLabel.setAttribute('opacity', span(t, 9.05, 9.4));
    const tm = 9.4 + 1.6 * (m.d / (req.d - 2));
    set(arc, { 'stroke-dasharray': 1, 'stroke-dashoffset': 1 - inOut(span(t, tm + .1, tm + .8)) });
    set(reqNode, { class: t >= tm + .8 ? 'fig-net' : 'fig-open' });
    arcLabel.setAttribute('opacity', span(t, tm + .6, tm + 1));

    const n = findingsOf(p);
    held.textContent = oneLine ? `Held at presentation · ${n} findings${wide ? ', before any payment' : ''}` : `USD 31.5m held · ${n} findings`;
    footer.setAttribute('opacity', span(t, 12.0, 12.6));
  }

  // Notes: after the bill of lading's claim, beside the tank's capacity line, after the invoice verdict.
  const notes = [
    { x: Math.min(b0.x1 - 10, ax - 4 + tw(claimText) + 14), y: ly - (short ? 31 : 33), title: 'What a bill of lading proves',
      text: 'A shipped bill of lading records goods loaded on a named ship on a given date. Under the Hague-Visby Rules it is prima facie evidence that the carrier received the goods as described, and the carrier cannot disprove it against a good-faith third-party holder. A bank paying under a documentary credit examines the documents on their face; under its own facility it can test them against the vessel’s track.',
      cite: 'Carriage of Goods by Sea Act 1971, Schedule (Hague-Visby Rules), Art. III r. 3, 4 and 7 (United Kingdom); ICC, UCP 600, Art. 14(a) and 16' },
    { x: Math.min(b1.x1 - 10, tx(CAPACITY) + 16), y: by - 12, title: 'A receipt pledges real goods',
      text: 'Where Swiss law applies, pledging a document of title for stored goods pledges the goods, and transferring it transfers them; a good-faith acquirer of the goods prevails over a good-faith holder of the paper. Swiss conflict rules look to where the goods lie; priority between title holders and claimants on the goods follows the law applicable to them. Receipts for more than the tank holds cannot all be backed.',
      cite: 'Art. 902(1) and Art. 925 ZGB; Art. 100(1), 101 and 106(3) IPRG; Art. 482 OR (Switzerland)' },
    { x: blocks[2].vx + 14 + tw(docs[2].verdict) + 14, y: blocks[2].vy - 4, title: 'One invoice, one drawing',
      text: 'A borrowing base facility lends against each invoice once. Drawing conditions typically require that presented documents are genuine and not already financed, so a second drawing on INV-2207 fails a condition and the bank can hold it. A documentary credit works differently: the bank pays on compliant documents and must refuse within five banking days. Singapore’s banks share a registry that matches financings across lenders.',
      cite: 'Facility agreement: conditions to drawing and representations (terms assumed for the example); ICC, UCP 600, Art. 14(b) and 16; Association of Banks in Singapore, Trade Finance Registry' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2.2, label: 'Documents presented',
        say: 'A trader presents a bill of lading, a warehouse receipt and an invoice to draw USD 31.5m.' },
      { a: 2.2, b: 6, label: 'Bill of lading vs the vessel',
        say: 'Ruth compares the bill of lading with the vessel’s position track: loading at Port A on 14 March is ruled out, because the vessel was 620 nautical miles away that day.' },
      { a: 6, b: 9, label: 'Receipt vs the tank',
        say: 'Tank 4 holds 80,000 t and the operator’s register shows receipts for 50,000 t already outstanding and pledged, so this receipt claims 20,000 t more than the tank can hold.' },
      { a: 9, b: 11.8, label: 'Earlier drawings compared',
        say: 'Ruth matches invoice INV-2207 against every earlier drawing in the bank’s own record: the same cargo was already financed on 2 February and cannot back a second drawing.' },
      { a: 11.8, b: 14, label: 'Held before the bank pays',
        say: 'All three findings reach the credit officer at presentation, each with the facility clause it engages. The drawing is held for the officer’s sign-off before any money moves.' },
    ],
    result: {
      value: DRAWING, decimals: 1, before: 'USD ', after: 'm', at: 12.0,
      label: p => `drawing held at presentation, before the bank pays: ${findingsOf(p) === 3 ? 'three documents fail' : 'two of three documents fail'}`,
    },
    control: {
      label: 'What if receipts already pledged on Tank 4 total',
      min: 0, max: CAPACITY, step: 5000, value: PLEDGED,
      marks: [{ v: 0, label: 'None' }, { v: CAPACITY - RECEIPT, label: 'Limit' }, { v: PLEDGED, label: 'As found' }],
      format: p => tonnes(p),
      say: p => (overOf(p) > 0
        ? `With ${tonnes(p)} already pledged, this receipt for 50,000 t claims ${tonnes(overOf(p))} more than Tank 4 holds; with the other two findings, the drawing is held.`
        : `With ${tonnes(p)} already pledged, this receipt fits in Tank 4, but the bill of lading and the invoice still fail, so the drawing is held.`),
    },
    notes,
    render,
  };
}

export function audit() {
  return [
    ['invoice: 50,000 t at USD 630', RECEIPT * 630 / 1e6, DRAWING],
    ['pledged and this receipt exceed capacity by', overOf(PLEDGED), 20000],
    ['findings as presented', findingsOf(PLEDGED), 3],
    ['receipts up to 30,000 t pledged fit', overOf(CAPACITY - RECEIPT), 0],
    ['vessel distance on 14 Mar, nm', 620, 620],
  ];
}
