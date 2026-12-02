import { lerp, span, inOut, out, el, set, hatch } from './kit.js';

/* ------------------------------------------------------------------ */
/* Demurrage: the 90-day time bar, with and without a running check.
   A USD 312,000 claim (6.5 days at USD 48,000 a day) must be presented with all
   its supporting documents within 90 days of completion of discharge. The case
   turns on the day the missing pumping records are found (f): they arrive 11
   days after they are chased, the laytime calculation and invoice follow, and
   the claim is complete on day f + 18. Checked as documents arrive, f = 30 and
   the claim is presented on day 48. Assembled at the end, f = 80 and the claim,
   presented on day 98, is time-barred. */
const FOUND = 30;          // the running check flags the gap
const AT_END = 80;         // the gap surfaces only when the file is assembled
const BAR = 90;
const CLAIM = 312000;      // 6.5 days x USD 48,000
const presentedOn = f => f + 18;
const barredAt = f => span(presentedOn(f), BAR, BAR + .6);

export default function demurrage(svg, W, opts = {}) {
  const compact = W < 560;
  const maxH = opts.maxH ?? 900;
  const docs = [
    { name: 'Notice of readiness', at: () => 2 },
    { name: 'Statement of facts', at: () => 4 },
    { name: 'Port log', at: () => 9 },
    { name: 'Pumping records', at: f => f + 11, gap: true },
    { name: 'Laytime calculation', at: f => f + 14 },
    { name: 'Invoice', at: f => f + 17 },
  ];
  const span0 = 105;
  const labelW = compact ? 0 : 150;
  const x0 = labelW + (compact ? 4 : 12);
  const x1 = W - (compact ? 6 : 8);
  const xd = d => x0 + (x1 - x0) * d / span0;
  const tight = compact ? maxH < 426 : maxH < 362;
  const rowH = compact ? (tight ? 30 : 36) : (tight ? 22 : 27);
  const top = compact ? 62 : 54;
  const rowsEnd = top + docs.length * rowH;
  const trackY = rowsEnd + (compact ? 36 : 34);
  const trackH = tight ? 52 : 60;
  const H = trackY + trackH * 2 - 8;
  const pattern = hatch(svg);
  const cw = 7.04;                       // 11px mono with .04em tracking
  const textW = s => s.length * cw;

  const clock = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  for (const d of [0, 30, 60, 90]) {
    el(svg, 'text', { x: xd(d), y: top - 22, 'text-anchor': d === 0 ? 'start' : 'middle', class: 'fig-t fig-quiet' }, d === 0 ? 'Day 0' : String(d));
    el(svg, 'line', { x1: xd(d), x2: xd(d), y1: top - 14, y2: top - 9, class: 'fig-tick' });
  }
  const bar = el(svg, 'line', { x1: xd(BAR), x2: xd(BAR), y1: top - 12, class: 'fig-bar-line' });
  const barLabel = el(svg, 'text', { x: xd(BAR) - 6, y: 12, 'text-anchor': 'end', class: 'fig-t fig-strong' }, 'Time bar');

  const rows = docs.map((d, i) => {
    const y = top + i * rowH + rowH / 2 + (compact ? 6 : 0);
    if (compact) el(svg, 'text', { x: x0, y: y - 11, class: 'fig-t fig-quiet' }, d.name);
    else el(svg, 'text', { x: 0, y: y + 4, class: 'fig-t' }, d.name);
    el(svg, 'line', { x1: x0, x2: xd(BAR), y1: y, y2: y, class: 'fig-rule' });
    const mark = el(svg, 'rect', { width: 7, height: 7, y: y - 3.5, class: 'fig-mark' });
    const note = el(svg, 'text', { y: y + 4, class: 'fig-t fig-quiet' });
    // What Ruth found: the gap, flagged the day the check misses the record.
    const flag = d.gap ? el(svg, 'rect', { width: 8, height: 8, y: y - 4, class: 'fig-accent-stroke' }) : null;
    return { d, y, mark, note, flag };
  });

  const cursor = el(svg, 'line', { y1: top - 8, y2: rowsEnd, class: 'fig-cursor' });
  svg.prepend(cursor); // behind the labels, whose halo then breaks the line cleanly

  const tracks = ['Checked as documents arrive', 'Assembled at the end'].map((label, i) => {
    const y = trackY + i * trackH;
    el(svg, 'text', { x: x0, y: y - 6, class: 'fig-t' }, label);
    el(svg, 'rect', { x: x0, y, width: xd(BAR) - x0, height: 12, class: 'fig-track' });
    const fill = el(svg, 'rect', { x: x0, y, height: 12, class: 'fig-net' });
    const over = el(svg, 'rect', { x: xd(BAR), y, height: 12, fill: pattern, class: 'fig-coll' });
    const note = el(svg, 'text', { x: x0, y: y + 26, class: 'fig-t fig-strong' });
    return { y, fill, over, note };
  });
  set(bar, { y2: tracks[1].y + 12 });

  // day(t, f): the clock runs fast through quiet stretches and slows where it matters.
  const day = (t, f) => {
    if (t < 1.8) return 0;
    if (t < 6) return lerp(0, f, inOut(span(t, 1.8, 6)));
    if (t < 8.6) return lerp(f, f + 11, inOut(span(t, 6.4, 8.6)));
    return lerp(f + 11, presentedOn(f), inOut(span(t, 8.6, 9.8)));
  };

  // Place a label right of its mark, or left of `left` when it would run off the figure.
  const place = (node, text, right, left) => {
    node.textContent = text;
    if (right + 10 + textW(text) <= W - 2) set(node, { x: right + 10, 'text-anchor': 'start' });
    else set(node, { x: left - 10, 'text-anchor': 'end' });
  };

  function render(t, v = FOUND) {
    const f = v;
    const d = day(t, f);
    const p = presentedOn(f);
    const late = t >= 10.6 ? lerp(0, presentedOn(AT_END), inOut(span(t, 10.6, 13.2))) : 0;
    const shownDay = Math.round(t < 10.6 ? d : late);
    clock.textContent = shownDay > BAR ? `Day ${shownDay} · ${shownDay - BAR} days late` : `Day ${shownDay} of ${BAR}`;
    clock.setAttribute('opacity', span(t, .1, .6));
    const draw = out(span(t, .3, 1.5));
    bar.setAttribute('opacity', draw);
    barLabel.setAttribute('opacity', draw);
    set(cursor, { x1: xd(d), x2: xd(d), opacity: t < 10.6 ? span(t, 1.2, 1.8) : 1 - span(t, 10.6, 11) });

    for (const r of rows) {
      const at = r.d.at(f);
      const got = d >= at - .01;
      set(r.mark, { x: xd(at) - 3.5, opacity: got ? 1 : 0 });
      if (r.flag) {
        const seen = d >= f - .01;
        const flagged = seen && !got;
        const pulse = flagged ? .55 + .45 * Math.cos((t - 6) * 5) : seen ? 1 : 0;
        set(r.flag, { x: xd(f) - 4, opacity: pulse });
        if (got) place(r.note, `Received day ${Math.round(at)}`, xd(at), xd(f));
        else if (flagged) place(r.note, `Missing · chased day ${Math.round(f)}`, xd(f), xd(f));
        else r.note.textContent = '';
        r.note.setAttribute('class', `fig-t ${flagged ? 'fig-accent' : 'fig-strong'}`);
      } else if (compact || !got) {
        r.note.textContent = '';
      } else {
        place(r.note, `${Math.round(at)}`, xd(at) - 2, xd(at) + 2);
      }
    }

    // Checked as documents arrive: complete on day f + 18, inside or past the bar.
    const ok = t >= 9.8;
    const k = Math.min(d, p);
    set(tracks[0].fill, { width: xd(Math.min(k, BAR)) - x0, opacity: span(t, 1.6, 2), class: ok && p > BAR + .5 ? 'fig-net fig-neg' : 'fig-net' });
    set(tracks[0].over, { width: Math.max(0, xd(k) - xd(BAR)), opacity: k > BAR ? 1 : 0 });
    const pr = Math.round(p);
    tracks[0].note.textContent = !ok ? ''
      : pr > BAR ? (W < 280 ? `Day ${pr} · time-barred` : compact ? `Presented day ${pr} · time-barred` : `Presented day ${pr} · ${pr - BAR} day${pr - BAR > 1 ? 's' : ''} late · time-barred`)
      : W < 280 ? `Day ${pr} · ${BAR - pr} days to spare`
      : `Presented ${compact ? '' : 'complete '}on day ${pr} · ${BAR - pr} days to spare`;
    set(tracks[0].note, { opacity: span(t, 9.8, 10.3) });

    // Assembled at the end: the same gap surfaces on day 80.
    const lp = presentedOn(AT_END);
    set(tracks[1].fill, { width: xd(Math.min(late, BAR)) - x0, opacity: late > 0 ? 1 : 0, class: late > BAR ? 'fig-net fig-neg' : 'fig-net' });
    set(tracks[1].over, { width: Math.max(0, xd(late) - xd(BAR)), opacity: late > BAR ? 1 : 0 });
    tracks[1].note.textContent = late < lp ? ''
      : compact ? `Presented day ${lp} · time-barred`
      : W >= 700 ? `Pumping records received day ${AT_END + 11} · presented day ${lp} · time-barred`
      : `Records day ${AT_END + 11} · presented day ${lp} · time-barred`;
    set(tracks[1].note, { opacity: span(t, 13.2, 13.7) });
  }

  // Notes: right of the time bar's label, beside the pumping records' name, and on
  // the free stretch of the notice of readiness row past the bar.
  const pump = rows[3], nor = rows[0];
  const pumpNameW = textW('Pumping records');
  const notes = [
    { x: Math.min(xd(BAR) + 14, W - 11), y: 13, title: 'The 90-day time bar',
      text: 'Tanker charters such as BPVOY4 and Shellvoy release the charterers from a demurrage claim unless it is presented in writing, with its supporting documents, within 90 days of completion of discharge; some forms also require notice of the claim within 30 or 60 days. A claim that misses a period is not delayed but lost whole. Time runs in local time at the discharge port.',
      cite: 'BPVOY4 cl. 20.1, The Abqaiq [2011] EWCA Civ 1127 · Shellvoy 5 cl. 15(3), The Eagle Valencia [2010] EWCA Civ 713 · Shellvoy 6 cl. 15(3), The Maria [2021] EWHC 2565 (Comm)' },
    { x: compact ? x0 + pumpNameW + 16 : pumpNameW + 18, y: compact ? pump.y - 15 : pump.y, title: 'Supporting documents',
      text: '“All supporting documents” reaches beyond the essentials. Documents a charter lists, such as pumping logs, must be supplied even if irrelevant to the claim, and missing bills of lading barred a whole claim. They need arrive only within the period, not with the claim. The notice of readiness is essential: in The Eagle Valencia an invalid one left the claim extinguished. Courts avoid a mechanistic approach, as in The Abqaiq.',
      cite: 'The Adventure [2015] EWHC 318 (Comm) [46] · Tricon Energy v MTM Trading [2020] EWHC 700 (Comm) [6], [8], [32]–[35] · The Amalie Essberger [2019] EWHC 3402 (Comm) [34]–[36], [49]–[50] · The Eagle Valencia [2010] EWCA Civ 713 [29]–[31] · The Abqaiq [2011] EWCA Civ 1127 [54], [63]–[64]' },
    { x: (xd(BAR) + x1) / 2 + 2, y: nor.y, title: 'Both sides of the chain',
      text: 'A trader is often charterer under one contract and owner or seller under the next. Each contract in the chain can carry its own bar, its own period and its own list of documents, so a claim can be in time on one contract and barred on the next. Reading each contract’s terms is part of the calendar.',
      cite: 'the charter, sub-charter and sale contract (assumed for the example)' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 1.8, label: 'Discharge starts the clock',
        say: 'Discharge completes and the charter’s clock starts: the demurrage claim, with all its supporting documents, must be presented within 90 days, counted in local time at the discharge port.' },
      { a: 1.8, b: 6, label: 'Documents arrive',
        say: 'The notice of readiness, the statement of facts and the port log come in during the first days, and each is checked against the claim and against the charter’s own list of required documents.' },
      { a: 6, b: 8.6, label: 'A missing record is chased',
        say: 'On day 30 the check finds the pumping records missing; they are chased the same day and arrive on day 41.' },
      { a: 8.6, b: 10.6, label: 'Claim presented complete',
        say: 'The laytime calculation and the invoice follow, and the USD 312,000 claim is presented complete on day 48, with 42 days to spare. Ruth keeps any notice deadline and back-to-back deadlines in the same calendar.' },
      { a: 10.6, b: 14, label: 'Unchecked, the claim is lost',
        say: 'Assembled only at the end, the same gap surfaces on day 80, the records arrive on day 91, and the claim presented on day 98 is time-barred: the whole USD 312,000 is lost.' },
    ],
    result: {
      value: v => CLAIM * (1 - barredAt(v)), decimals: 0, before: 'USD ', after: '', at: 9.8,
      label: v => {
        const p = Math.round(presentedOn(v));
        return barredAt(v) > .5
          ? `recovered: presented on day ${p}, after the 90-day time bar`
          : `demurrage claim preserved, presented complete on day ${p}`;
      },
    },
    control: {
      label: 'What if the missing records are found on day',
      min: 10, max: 85, step: 1, value: FOUND,
      marks: [{ v: FOUND, label: 'Flagged' }, { v: BAR - 18, label: 'Last day' }, { v: AT_END, label: 'At the end' }],
      format: v => `Day ${Math.round(v)}`,
      say: v => {
        const f = Math.round(v), p = presentedOn(f);
        if (p < BAR) return `Found on day ${f}, the records arrive on day ${f + 11} and the claim is presented complete on day ${p}, ${BAR - p} day${BAR - p > 1 ? 's' : ''} inside the time bar.`;
        if (p === BAR) return `Found on day ${f}, the records arrive on day ${f + 11} and the claim is presented complete on day 90, the last day the charter allows.`;
        return `Found on day ${f}, the claim cannot be complete before day ${p}, ${p - BAR} day${p - BAR > 1 ? 's' : ''} after the time bar, and the USD 312,000 claim is lost.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  return [
    ['claim: 6.5 days at USD 48,000', 6.5 * 48000, CLAIM],
    ['checked: presented day 48', presentedOn(FOUND), 48],
    ['checked: days to spare', BAR - presentedOn(FOUND), 42],
    ['assembled at the end: presented day 98', presentedOn(AT_END), 98],
    ['result as told: claim preserved', CLAIM * (1 - barredAt(FOUND)), CLAIM],
    ['last safe day for finding the gap', presentedOn(BAR - 18), BAR],
    ['found at the end: claim lost', CLAIM * (1 - barredAt(AT_END)), 0],
  ];
}
