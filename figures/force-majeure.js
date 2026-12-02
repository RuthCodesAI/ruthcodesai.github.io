import { lerp, span, inOut, out, el, set, hatch, check } from './kit.js';

/* Force majeure: one supplier notice, five supply contracts. Each is tested on
   whether its wording covers the event (a fire at a sub-supplier's plant) and
   whether notice came within the contract's period, then on the duties that
   survive and the governing law. Monthly volumes, tonnes:
   owed 240 + 120 + 500 + 0 + 350 = 1,210; excused 160 + 180 + 0 + 250 + 0 = 590;
   contract volume 1,800.
   The case turns on the day the notice reaches Plant 2. Its clause requires
   notice within 10 days; late notice gives relief only from the notice date, so
   the supplier still owes the deliveries due before it: 300 t x day / 30. */
const NOTICE = 12;
const DUE = 10;
const lateAt = v => span(v, DUE, DUE + .6);
const owed2 = v => 300 * (v / 30) * lateAt(v);
const OTHERS = 240 + 500 + 0 + 350;
const TOTAL = 1800;
const owedAt = v => OTHERS + owed2(v);

export default function forceMajeure(svg, W, opts = {}) {
  const maxH = opts.maxH ?? 900;
  // One row per contract from 760px, or from 640px when the screen is too short for
  // the stacked layout (a phone held sideways); then the row texts take their short form.
  const wide = W >= 760 || (W >= 640 && maxH < 482);
  const full = W >= 560;   // room for the long texts, even in the stacked layout
  const long = full && !(wide && W < 760);
  const tight = wide && maxH < 404;
  const pattern = hatch(svg);
  const contracts = [
    { plant: 'Plant 1', law: 'Swiss law', vol: 400, owed: () => 240, wording: 'pass', notice: () => 'pass',
      test: () => 'General clause · notice day 3, due day 5', testC: () => 'General clause · notice in time',
      duty: () => 'Must allocate available supply pro rata', dutyC: () => 'Allocate supply pro rata' },
    { plant: 'Plant 2', law: 'German law', vol: 300, owed: owed2, wording: 'pass', notice: v => (v > DUE + .3 ? 'fail' : 'pass'),
      test: v => `General clause · notice day ${Math.round(v)}, due day ${DUE}`,
      testC: v => (v > DUE + .3 ? 'General clause · notice late' : 'General clause · notice in time'),
      duty: v => (v > DUE + .3 ? 'Relief runs only from the notice date' : 'Notice in time: excused throughout'),
      dutyC: v => (v > DUE + .3 ? 'Relief only from notice' : 'Excused throughout'), found: true },
    { plant: 'Plant 3', law: 'English law', vol: 500, owed: () => 500, wording: 'fail', notice: () => 'pass',
      test: () => 'Lists fire at the seller’s own site only', testC: () => 'Fire at seller’s site only',
      duty: () => 'Frustration: too narrow to help', dutyC: () => 'Frustration: too narrow to help' },
    { plant: 'Plant 4', law: 'French law', vol: 250, owed: () => 0, wording: 'pass', notice: () => 'pass',
      test: () => 'Lists sub-supplier failure · notice day 2', testC: () => 'Lists sub-suppliers · in time',
      duty: () => 'Excused while the event lasts', dutyC: () => 'Excused while it lasts' },
    { plant: 'Plant 5', law: 'New York law', vol: 350, owed: () => 350, wording: 'open', later: 'fail', notice: () => 'pass',
      test: () => 'Catch-all wording only · notice day 4', testC: () => 'Catch-all only · in time',
      duty: () => 'New York law reads catch-alls narrowly', dutyC: () => 'New York: catch-alls narrow' },
  ];
  const fmt = v => Math.round(v).toLocaleString('en-US');
  const actionFor = (c, v) => {
    const o = c.owed(v), gap = c.vol - o;
    if (o <= .5) return `Buy ${fmt(c.vol)} t elsewhere`;
    if (gap <= .5) return c.plant === 'Plant 5' ? (full ? 'Enforce · reserve rights' : 'Enforce · reserve') : 'Enforce in full';
    return `Enforce · buy ${fmt(gap)} t`;
  };
  const cw = 7.04;                       // 11px mono with .04em tracking
  const textW = s => s.length * cw;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  const head = el(svg, 'g');
  const hx = wide ? 16 : 12;
  const headY = tight ? 34 : wide ? 40 : 38;
  if (tight) {
    el(head, 'text', { x: hx, y: headY, class: 'fig-t fig-strong' }, 'Supplier · force majeure notice · day 0');
    el(head, 'text', { x: W, y: headY, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'Event: fire at a sub-supplier’s plant');
  } else {
    el(head, 'text', { x: hx, y: headY, class: 'fig-t fig-strong' }, full ? 'Supplier · force majeure notice · day 0' : 'Force majeure notice · day 0');
    el(head, 'text', { x: hx, y: headY + 16, class: 'fig-t fig-quiet' }, full ? 'Event: fire at a sub-supplier’s plant' : 'Fire at a sub-supplier’s plant');
  }
  el(head, 'circle', { cx: 4, cy: headY - 4, r: 3.2, class: 'fig-mark' });

  const gx = wide ? (W >= 760 ? [W * .4, W * .47] : [W * .39, W * .48]) : [W - 86, W - 22];
  const colY = tight ? 58 : wide ? 86 : 78;
  const cols = el(svg, 'g');
  el(cols, 'text', { x: gx[0], y: colY, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, 'Wording');
  el(cols, 'text', { x: gx[1], y: colY, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, 'Notice');
  const barX = wide ? W * .53 : 12;
  const trackMax = wide ? W - 190 - barX : W - 12;
  const tw = v => trackMax * v / 500;
  if (wide) el(cols, 'text', { x: barX, y: colY, class: 'fig-t fig-quiet' }, 'Volume · t per month');

  const top = tight ? 82 : wide ? 114 : 98;
  const pitch = tight ? 42 : wide ? 54 : 66;
  const spine = el(svg, 'line', { x1: 4, x2: 4, y1: headY, class: 'fig-line-quiet' });

  function glyphs(x, y, accent) {
    const g = el(svg, 'g');
    const pass = check(g, x - 5, y - 6, 9);
    const fail = el(g, 'path', { d: `M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8`, class: accent ? 'fig-accent-stroke' : 'fig-stroke' });
    if (accent) fail.setAttribute('style', 'stroke-width: 2; stroke-linecap: round');
    const open = el(g, 'rect', { x: x - 4, y: y - 4, width: 8, height: 8, class: 'fig-open' });
    return { g, pass, fail, open };
  }

  const rows = contracts.map((c, i) => {
    const y = top + i * pitch;
    const branch = el(svg, 'line', { x1: 4, x2: hx - 5, y1: y - 4, y2: y - 4, class: 'fig-line-quiet' });
    const name = `${c.plant} · ${full ? c.law : c.law.replace(' law', '')}`;
    const label = el(svg, 'text', { x: hx, y, class: 'fig-t fig-strong' }, name);
    const detail = el(svg, 'text', { x: hx, y: y + (wide ? 17 : 16), class: 'fig-t fig-quiet' });
    const gw = glyphs(gx[0], y - 4, false);
    const gn = glyphs(gx[1], y - 4, c.found);
    const by = wide ? y - 10 : y + 24;
    const track = el(svg, 'rect', { x: barX, y: by, height: 10, class: 'fig-track' });
    const fill = el(svg, 'rect', { x: barX, y: by, height: 10, class: 'fig-net' });
    const gap = el(svg, 'rect', { y: by + .5, height: 9, fill: pattern, class: 'fig-coll' });
    const nums = el(svg, 'text', { x: barX, y: wide ? y + 17 : y + 48, class: 'fig-t fig-num fig-quiet' });
    const action = el(svg, 'text', { x: W, y: wide ? y : y + 48, 'text-anchor': 'end', class: 'fig-t fig-strong' });
    return { c, y, name, branch, label, detail, gw, gn, track, fill, gap, nums, action };
  });
  const lastY = top + 4 * pitch;
  const totY = lastY + (tight ? 44 : wide ? 50 : 78);
  const totals = el(svg, 'g');
  el(totals, 'line', { x1: 0, x2: W, y1: totY - 18, y2: totY - 18, class: 'fig-rule' });
  const totOwed = el(totals, 'text', { x: 0, y: totY, class: 'fig-t fig-strong' });
  const totExc = el(totals, 'text', wide
    ? { x: W, y: totY, 'text-anchor': 'end', class: 'fig-t fig-strong' }
    : { x: 0, y: totY + 17, class: 'fig-t fig-strong' });
  const rightsY = wide ? totY + 18 : totY + 36;
  if (full) el(totals, 'text', { x: 0, y: rightsY, class: 'fig-t fig-quiet' }, 'Rights reserved in writing under all five contracts');
  const H = full ? rightsY + 6 : totY + 23;

  const lines = v => {
    const o = owedAt(v);
    return full
      ? ['One force majeure notice, five supply contracts', 'Does the clause cover the event? Was notice in time?', 'The duties that survive, and what each law adds', 'What the supplier still owes this month', `Enforce ${fmt(o)} t, buy ${fmt(TOTAL - o)} t elsewhere, reserve rights`]
      : ['One notice, five contracts', 'Wording and notice tested', 'Duties and governing law', 'What the supplier still owes', `Enforce ${fmt(o)} t · buy ${fmt(TOTAL - o)} t`];
  };

  const show = (g, state) => {
    g.pass.setAttribute('opacity', state === 'pass' ? 1 : 0);
    g.fail.setAttribute('opacity', state === 'fail' ? 1 : 0);
    g.open.setAttribute('opacity', state === 'open' ? 1 : 0);
  };

  function render(t, v = NOTICE) {
    ticker.textContent = lines(v)[t < 2.6 ? 0 : t < 5.6 ? 1 : t < 8.4 ? 2 : t < 11.2 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));
    head.setAttribute('opacity', span(t, .1, .6));
    set(spine, { y2: lerp(headY, lastY - 4, inOut(span(t, .5, 1.9))) });
    cols.setAttribute('opacity', span(t, 2.7, 3.1));

    rows.forEach((r, i) => {
      const { c } = r;
      const appear = span(t, .8 + i * .25, 1.1 + i * .25);
      r.branch.setAttribute('opacity', appear);
      r.label.setAttribute('opacity', appear);
      set(r.track, { width: tw(c.vol) * out(span(t, 1 + i * .25, 1.8 + i * .25)), opacity: appear });

      // Tests, then duties and law.
      const tIn = 2.9 + i * .4;
      const swap = 5.8 + i * .35;
      const failed = c.found && c.notice(v) === 'fail';
      if (t < swap) {
        r.detail.textContent = long ? c.test(v) : c.testC(v);
        r.detail.setAttribute('opacity', Math.min(span(t, tIn, tIn + .3), 1 - span(t, swap - .2, swap)));
      } else {
        r.detail.textContent = long ? c.duty(v) : c.dutyC(v);
        r.detail.setAttribute('opacity', span(t, swap, swap + .3));
      }
      r.detail.setAttribute('class', `fig-t ${failed && t < swap ? 'fig-accent' : t >= swap ? 'fig-strong' : 'fig-quiet'}`);
      show(r.gw, c.later && t >= swap + .2 ? c.later : c.wording);
      show(r.gn, c.notice(v));
      r.gw.g.setAttribute('opacity', span(t, tIn, tIn + .25));
      r.gn.g.setAttribute('opacity', span(t, tIn + .2, tIn + .45));

      // What is still owed, and what is excused.
      const o = c.owed(v);
      const kOwed = inOut(span(t, 8.6 + i * .3, 9.4 + i * .3));
      const kGap = inOut(span(t, 9.0 + i * .3, 9.8 + i * .3));
      set(r.fill, { width: tw(o) * kOwed });
      set(r.gap, { x: barX + tw(o), width: Math.max(0, tw(c.vol - o) * kGap), opacity: kGap > 0 && c.vol - o > .5 ? 1 : 0 });
      const split = t >= 8.6 + i * .3;
      r.nums.textContent = split
        ? (full ? `${fmt(o)} of ${fmt(c.vol)} t owed` : `${fmt(o)}/${fmt(c.vol)} t`)
        : `${fmt(c.vol)} t${full ? ' a month' : ''}`;
      r.nums.setAttribute('class', `fig-t fig-num ${split ? 'fig-strong' : 'fig-quiet'}`);
      r.nums.setAttribute('opacity', span(t, 1.4 + i * .25, 1.8 + i * .25));
      r.action.textContent = actionFor(c, v);
      r.action.setAttribute('opacity', span(t, 11.4 + i * .2, 11.7 + i * .2));
    });
    const o = owedAt(v);
    totOwed.textContent = full ? `Owed ${fmt(o)} t · enforce, claim the cost of cover` : `Owed ${fmt(o)} t · enforce`;
    totExc.textContent = `Excused ${fmt(TOTAL - o)} t · buy elsewhere`;
    totals.setAttribute('opacity', span(t, 12.4, 12.9));
  }

  // Notes sit on the contract they explain: right of its name when each contract is one
  // row, right of its volumes when stacked (the name line there holds the test glyphs).
  const numsW = textW(full ? '000 of 000 t owed' : '000/000 t');
  const at = i => (wide
    ? { x: Math.min(hx + textW(rows[i].name) + 18, W - 12), y: rows[i].y - 4 }
    : { x: barX + numsW + 18, y: rows[i].y + 44 });
  const notes = [
    { ...at(1), title: 'Notice under the clause',
      text: 'Plant 2’s clause excuses the supplier only if notice reaches the buyer within 10 days of the event; later notice gives relief only from the day it arrives. That is a term of the contract. Without it, German law frees a seller only where performance has become impossible or would take grossly disproportionate effort, and a seller who took on a procurement risk answers for failing to obtain supply.',
      cite: 'Supply contract, force majeure clause · §§ 275(1), (2) and 276(1) BGB' },
    { ...at(2), title: 'English and New York law',
      text: 'English law leaves force majeure to the contract. A clause that lists fire at the seller’s own site only does not reach a fire at a sub-supplier’s plant, and frustration is too narrow to help. New York courts excuse a party ordinarily only if the clause names the event, and confine catch-all words to things of the same kind as those listed.',
      cite: 'RTI Ltd v MUR Shipping BV [2024] UKSC 18 [92] · Kel Kim Corp. v Central Markets, Inc., 70 N.Y.2d 900 (1987)' },
    { ...at(4), title: 'The UN Sales Convention',
      text: 'For a sale between parties in different Contracting States, the UN Sales Convention applies unless the contract excludes it, and a choice of Swiss or German law does not exclude it. A seller is excused only by an impediment outside its control, and a failure by its own supplier counts only in exceptional cases. Late notice makes the seller liable for the resulting damage; it does not end the excuse.',
      cite: 'Art. 79(1), (2), (4) CISG · CISG Advisory Council Opinion No. 7 (2007)' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2.6, label: 'One notice, five contracts',
        say: 'A fire at a sub-supplier’s plant leads the supplier to declare force majeure under five supply contracts, 1,800 t a month, each with its own wording and governing law.' },
      { a: 2.6, b: 5.6, label: 'Wording and notice tested',
        say: 'Each clause is tested on whether it covers the event and whether notice came in time: Plant 2’s notice arrived on day 12, two days after its 10-day deadline, and Plant 3’s clause lists only fire at the seller’s own site.' },
      { a: 5.6, b: 8.4, label: 'Duties and governing law',
        say: 'Each contract and its law decide what survives: pro rata for Plant 1, relief only from notice for Plant 2, narrow frustration in England, suspension in France, and narrow catch-alls in New York.' },
      { a: 8.4, b: 11.2, label: 'What the supplier still owes',
        say: 'The supplier still owes 1,210 t of the 1,800 t this month, and only 590 t are excused.' },
      { a: 11.2, b: 14, label: 'Enforce, replace, preserve',
        say: 'The buyer enforces the 1,210 t owed and buys the 590 t excused elsewhere; Ruth records each reservation of rights against its clause and notice date.' },
    ],
    result: {
      value: v => owedAt(v), decimals: 0, before: '', after: ' t', at: 8.6,
      label: v => (lateAt(v) > .5
        ? `of 1,800 t a month still owed, ${fmt(owed2(v))} t of it because Plant 2’s notice came late`
        : 'of 1,800 t a month still owed; Plant 2’s notice came in time'),
    },
    control: {
      label: 'What if the notice reaches Plant 2 on day',
      min: 1, max: 20, step: 1, value: NOTICE,
      marks: [{ v: DUE, label: 'Deadline' }, { v: NOTICE, label: 'As sent' }],
      format: v => `Day ${Math.round(v)}`,
      say: v => {
        const d = Math.round(v);
        return d <= DUE
          ? `Notice on day ${d} is within the 10 days Plant 2’s clause allows, so the supplier is excused there from the start and owes ${fmt(owedAt(d))} t in all.`
          : `Notice on day ${d} is ${d - DUE} day${d - DUE > 1 ? 's' : ''} late, so relief runs only from that day: ${fmt(owed2(d))} t of Plant 2’s 300 t stay owed, ${fmt(owedAt(d))} t in all.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  const vol = [400, 300, 500, 250, 350];
  const owed = [240, owed2(NOTICE), 500, 0, 350];
  const sum = a => a.reduce((x, y) => x + y, 0);
  return [
    ['volumes sum to 1,800 t', sum(vol), TOTAL],
    ['owed as told: 1,210 t', sum(owed), 1210],
    ['excused as told: 590 t', TOTAL - sum(owed), 590],
    ['Plant 2: deliveries due before day 12', owed2(NOTICE), 120],
    ['result as told', owedAt(NOTICE), 1210],
    ['notice in time: Plant 2 excused', owedAt(DUE), 1090],
  ];
}
