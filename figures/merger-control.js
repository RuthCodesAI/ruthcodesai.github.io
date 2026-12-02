import { clamp, lerp, span, inOut, out, el, set, hatch, check } from './kit.js';

/* Merger control: five reviews of one cross-border takeover, each on its own
   statutory clock, against the merger agreement's outside date. Statutory periods:
   EU Phase 1 25 working days and Phase 2 90 working days (both extendable); US HSR
   initial waiting period 30 days, extended by a second request; UK CMA Phase 1 40
   working days; China SAMR phases of 30, 90 and 60 days. The deal, dates and the
   agreement's terms are illustrative. Time axis in months from signing.
   The control is the month Brussels decides; closing waits for the last review. */
const OUTSIDE = 12, EXTENDED = 15, US_END = 9, EU_AS_TOLD = 10.5;
const closeAt = v => Math.max(US_END, v);

export default function mergerControl(svg, W, opts = {}) {
  const compact = W < 560;
  const wide = W >= 900;
  const M = 16; // months shown
  const xm = m => (W - 1) * m / M;
  const cw = 7.05; // advance of one character at 11px mono with .04em tracking
  const accentHatch = hatch(svg, true);

  // Scene time to deal month: the clock runs, pauses on each event, runs on.
  const month = t => t < 2.5 ? 0
    : t < 4.8 ? lerp(0, 1.5, inOut(span(t, 2.5, 4.8)))
    : t < 5.6 ? 1.5
    : t < 7.3 ? lerp(1.5, 4.2, inOut(span(t, 5.6, 7.3)))
    : t < 8.0 ? 4.2
    : lerp(4.2, 8.5, inOut(span(t, 8.0, 10.3)));
  const kUS = t => inOut(span(t, 4.9, 5.6));   // second request issued at month 1.5
  const kEU = t => inOut(span(t, 7.4, 8.1));   // Phase 2 opened at month 4.2
  const kCN = m => inOut(clamp((m - 5.9) / .3)); // SAMR extends into Phase 3 at month 6

  const rows = [
    {
      name: 'US · Antitrust (HSR)', short: 'US · HSR', start: .5,
      end: (t) => lerp(1.5, US_END, kUS(t)), ticks: [1.5], uncertainFrom: 1.5,
      status: (m, t) => kUS(t) < .5 ? (wide ? '30-day initial waiting period' : '30-day wait') : (wide ? 'Second request · open until compliance' : 'Second request'),
    },
    {
      name: 'EU · Merger control', short: 'EU', start: 3, pre: .5,
      end: (t, m, v) => lerp(4.2, v, kEU(t)), ticks: [4.2, 8.5], uncertainFrom: 8.5,
      status: (m, t) => m < 3 ? 'Pre-notification' : kEU(t) < .5 ? (wide ? 'Phase 1 · 25 working days' : 'Phase 1') : (wide ? 'Phase 2 · 90 working days, extendable' : 'Phase 2, extendable'),
    },
    {
      name: 'UK · CMA', short: 'UK · CMA', start: 3.5, pre: .5,
      end: () => 5.4, ticks: [], cleared: 5.4,
      status: (m) => m < 3.5 ? 'Pre-notification' : m < 5.4 ? (wide ? 'Phase 1 · 40 working days' : 'Phase 1') : (wide ? 'Cleared in Phase 1' : 'Cleared'),
    },
    {
      name: 'China · SAMR', short: 'China · SAMR', start: 2,
      end: (t, m) => lerp(6, 8, kCN(m)), ticks: [3, 6], cleared: 8,
      status: (m) => m < 2 ? (wide ? 'Preparing the filing' : 'Filing') : m < 3 ? (wide ? 'Phase 1 · 30 days' : 'Phase 1') : m < 6 ? (wide ? 'Phase 2 · 90 days' : 'Phase 2') : m < 8 ? (wide ? 'Phase 3 · 60 days' : 'Phase 3') : (wide ? 'Cleared in Phase 3' : 'Cleared'),
    },
    {
      name: 'FDI screening', short: 'FDI', start: .5,
      end: () => 3.5, ticks: [], cleared: 3.5,
      status: (m) => m < 3.5 ? 'In review' : 'Cleared',
    },
  ];

  // Vertical budget: rows shrink (never below 32px) to keep the figure inside maxH.
  const closeY = 38;
  const axisY = 58;
  const rowTop = axisY + 34;
  const twoDateRows = compact; // on phones the two date labels stack
  const fixed = rowTop + 18 + 22 + (twoDateRows ? 16 : 0) + 32 + (wide ? 22 : 38);
  const rowH = clamp(Math.floor(((opts.maxH ?? 1e4) - fixed) / 4), 32, 42);
  const rowY = i => rowTop + i * rowH;
  const barsEnd = rowY(rows.length - 1) + 18;
  const lineTop = axisY + 24;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  const clock = el(svg, 'text', { x: W, y: 12, 'text-anchor': 'end', class: 'fig-t fig-strong' });

  // Axis
  el(svg, 'line', { x1: 0, x2: W, y1: axisY, y2: axisY, class: 'fig-rule' });
  for (let m = 0; m <= M; m += 3) {
    el(svg, 'line', { x1: xm(m) + .5, x2: xm(m) + .5, y1: axisY, y2: axisY + 4, class: 'fig-tick' });
    el(svg, 'text', { x: xm(m), y: axisY + 17, 'text-anchor': m === 0 ? 'start' : 'middle', class: 'fig-t fig-quiet' }, m === 0 ? (compact ? '0' : 'Signing') : String(m));
  }
  if (wide) el(svg, 'text', { x: W, y: axisY + 17, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'Months');

  // Outside date and extension: each line runs down to its own label, which ends at the line.
  const dates = el(svg, 'g');
  const dateY = barsEnd + 22;
  const extY = dateY + (twoDateRows ? 16 : 0);
  el(dates, 'line', { x1: xm(OUTSIDE), x2: xm(OUTSIDE), y1: lineTop, y2: dateY + 3, class: 'fig-bar-line' });
  el(dates, 'line', { x1: xm(EXTENDED), x2: xm(EXTENDED), y1: lineTop, y2: extY + 3, class: 'fig-dash' });
  el(dates, 'text', { x: xm(OUTSIDE) - 6, y: dateY, 'text-anchor': 'end', class: 'fig-t fig-strong' }, wide ? 'Outside date · month 12' : 'Outside date · 12');
  el(dates, 'text', { x: xm(EXTENDED) - 6, y: extY, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, wide ? 'Extended to month 15' : 'Extended · 15');

  // Now cursor
  const now = el(svg, 'line', { y1: lineTop, y2: barsEnd + 6, class: 'fig-cursor' });

  // Expected close marker
  const closeLine = el(svg, 'line', { y1: lineTop, y2: barsEnd + 6, class: 'fig-line-quiet' });
  const closeStem = el(svg, 'line', { y1: closeY + 10, y2: axisY, class: 'fig-line-quiet' });
  const closeMark = el(svg, 'path', { class: 'fig-mark' });
  const closeLabel = el(svg, 'text', { y: closeY, class: 'fig-t fig-strong' });

  const built = rows.map((r, i) => {
    const y = rowY(i);
    const g = el(svg, 'g');
    let status;
    if (compact) {
      // Name and status share one line, left of the outside date.
      const line = el(g, 'text', { x: 0, y, class: 'fig-t fig-strong' });
      el(line, 'tspan', {}, r.short);
      status = el(line, 'tspan', { dx: 8, class: 'fig-quiet' });
    } else {
      el(g, 'text', { x: 0, y, class: 'fig-t fig-strong' }, r.name);
      status = el(g, 'text', { x: 176, y, class: 'fig-t fig-quiet' });
    }
    const by = y + 8;
    if (r.pre) el(g, 'line', { x1: xm(r.pre), x2: xm(r.start), y1: by + 5, y2: by + 5, class: 'fig-dash-quiet' });
    const track = el(g, 'rect', { x: xm(r.start), y: by, height: 10, class: 'fig-track' });
    const fill = el(g, 'rect', { x: xm(r.start), y: by, height: 10, class: 'fig-net' });
    const unsure = el(g, 'rect', { y: by + 2.5, height: 5, class: 'fig-fill-quiet' });
    const late = el(g, 'rect', { y: by, height: 10, fill: accentHatch, class: 'fig-accent-stroke', style: 'stroke-width: 1' });
    const ticks = r.ticks.map(m => el(g, 'line', { x1: xm(m), x2: xm(m), y1: by - 3, y2: by + 13, class: 'fig-tick' }));
    const done = el(g, 'g');
    if (r.cleared) check(done, xm(r.cleared) + 5, by + 1, 8);
    return { r, g, status, by, track, fill, unsure, late, ticks, done };
  });

  // Desk view
  const deskY = extY + 32;
  const desk1 = el(svg, 'text', { x: 0, y: deskY, class: 'fig-t fig-strong' });
  const desk2 = el(svg, 'text', { x: 0, y: deskY + 16, class: 'fig-t fig-quiet' });
  const desk3 = wide ? null : el(svg, 'text', { x: 0, y: deskY + 32, class: 'fig-t fig-quiet' });
  const H = deskY + (wide ? 22 : 38);

  const zone = c => (c <= OUTSIDE + 1e-9 ? 0 : c <= EXTENDED + 1e-9 ? 1 : 2);
  const fmt = x => x.toFixed(1);

  function render(t, v = EU_AS_TOLD) {
    const lines = compact
      ? ['Filings in five places', 'Each on its own clock', 'Second request in the US', 'EU opens Phase 2', 'The latest view']
      : ['Filings in five places after signing', 'Each review runs on its own statutory clock', 'Washington issues a second request', 'Brussels opens a Phase 2 investigation', 'The latest view of closing against the outside date'];
    ticker.textContent = lines[t < 2.5 ? 0 : t < 5 ? 1 : t < 7.5 ? 2 : t < 10.5 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));
    const m = month(t);
    clock.textContent = `Month ${fmt(m)}`;
    clock.setAttribute('opacity', span(t, .1, .6));
    dates.setAttribute('opacity', span(t, 1.4, 2));
    set(now, { x1: xm(m), x2: xm(m), opacity: span(t, 2.3, 2.6) });

    const found = span(t, 10.6, 11.2); // the finding: closing against the dates
    let close = 0;
    built.forEach((b, i) => {
      const { r } = b;
      const appear = out(span(t, .2 + i * .22, .9 + i * .22));
      b.g.setAttribute('opacity', appear);
      const end = r.end(t, m, v);
      close = Math.max(close, end);
      const len = (xm(end) - xm(r.start)) * appear;
      set(b.track, { width: Math.max(0, len) });
      set(b.fill, { width: Math.max(0, Math.min(xm(m), xm(end)) - xm(r.start)) });
      // The part of the clock that no statute fixes: shown quiet, inside the track.
      if (r.uncertainFrom !== undefined && end > r.uncertainFrom + .05) {
        const from = Math.max(r.uncertainFrom, m);
        set(b.unsure, { x: xm(from) + 1, width: Math.max(0, xm(end) - xm(from) - 2), opacity: 1 });
      } else set(b.unsure, { width: 0, opacity: 0 });
      // Past the outside date the deal is at risk: hatched in accent.
      const over = end - OUTSIDE;
      if (over > .01) set(b.late, { x: xm(OUTSIDE), width: xm(end) - xm(OUTSIDE), opacity: found * appear });
      else set(b.late, { x: xm(OUTSIDE), width: 0, opacity: 0 });
      b.ticks.forEach((tick, j) => tick.setAttribute('opacity', r.ticks[j] < end - .01 ? 1 : 0));
      b.done.setAttribute('opacity', r.cleared && m >= r.cleared ? 1 : 0);
      b.status.textContent = r.status(m, t);
      b.status.setAttribute('class', compact
        ? (r.cleared && m >= r.cleared ? 'fig-quiet' : 'fig-strong')
        : `fig-t ${r.cleared && m >= r.cleared ? 'fig-quiet' : 'fig-strong'}`);
    });

    const kc = span(t, 1.6, 2.2);
    const cx = xm(close);
    set(closeLine, { x1: cx, x2: cx, opacity: kc, class: found > .5 ? 'fig-accent-line' : 'fig-line-quiet' });
    set(closeStem, { x1: cx, x2: cx, opacity: kc, class: found > .5 ? 'fig-accent-line' : 'fig-line-quiet' });
    set(closeMark, { d: `M${cx - 5} ${closeY + 4}h10l-5 6z`, opacity: kc, class: found > .5 ? 'fig-accent' : 'fig-mark' });
    const label = compact ? `Close · ${fmt(close)}` : `Expected close · month ${fmt(close)}`;
    closeLabel.textContent = label;
    const lw = label.length * cw;
    set(closeLabel, { x: Math.min(Math.max(cx - lw / 2, 0), W - lw), opacity: kc, class: `fig-t ${found > .5 ? 'fig-accent' : 'fig-strong'}` });

    const z = zone(close);
    const gap = Math.abs(OUTSIDE - close);
    const rel = z === 0 ? `${fmt(gap)} months before the outside date` : `${fmt(gap)} months after the outside date`;
    let d1, d2, d3 = '';
    if (compact) {
      d1 = `Expected close: month ${fmt(close)}`;
      d2 = z === 0 ? `${fmt(gap)} months before the outside date.` : z === 1 ? `In the extension, ${fmt(gap)} past month 12.` : 'Past the extended date of month 15.';
      d3 = z === 2 ? 'The fee clause decides what is owed.' : 'Fee depends on closing by month 15.';
    } else {
      d1 = wide ? `Desk view · expected close month ${fmt(close)} · ${rel}` : `Expected close month ${fmt(close)} · ${rel}`;
      const parts = [
        ['If only approvals remain at month 12, the date extends to 15;', 'after that either side can terminate and the fee clause decides.'],
        ['Only approvals remain at month 12, so the date extends to 15;', 'closing falls inside the extension, before termination rights arise.'],
        ['The date extends to 15, but closing comes later:', 'either side can terminate, and the fee clause decides what is owed.'],
      ][z];
      if (wide) d2 = `${parts[0]} ${parts[1]}`;
      else [d2, d3] = parts;
    }
    desk1.textContent = d1;
    desk2.textContent = d2;
    if (desk3) desk3.textContent = d3;
    const k5 = span(t, 10.6, 11.2);
    desk1.setAttribute('opacity', kc);
    if (compact) { desk2.setAttribute('opacity', kc); desk3.setAttribute('opacity', k5); }
    else { desk2.setAttribute('opacity', kc * (.4 + .6 * k5)); desk3?.setAttribute('opacity', kc * (.4 + .6 * k5)); }
  }

  // Notes sit in the empty band between the outside date and the extended date.
  const nx = xm((OUTSIDE + EXTENDED) / 2);
  const notes = [
    { x: nx, y: rowY(0) - 4, title: 'A second request',
      text: 'Under the HSR Act the parties may not close until a waiting period ends: 30 days after filing, or 15 for a cash tender offer. A second request extends it until 30 days (10 for a cash tender offer) after the parties substantially comply, so its end turns on how fast they produce what is asked.',
      cite: '15 U.S.C. § 18a(b)(1) and (e)(2)' },
    { x: nx, y: rowY(1) - 4, title: 'EU Phase 1 and Phase 2',
      text: 'The Commission has 25 working days from a complete notification to clear a deal or open proceedings, 35 if a member state asks for a referral or the parties offer commitments. Proceedings then run 90 working days; late commitments add 15, and the parties’ request or agreement adds up to 20 more. The clock stops where the parties are responsible for delay. Pre-notification is outside these periods.',
      cite: 'Regulation (EC) No 139/2004, Art. 10(1), (3) and (4)' },
    { x: nx, y: (rowY(3) + rowY(4)) / 2 + 4, title: 'Outside date and fee',
      text: 'The outside date, its extension, the reverse termination fee and any ticking fee come from the merger agreement, not from any statute. Here the date moves from month 12 to month 15 if only approvals are outstanding. Whether the buyer then pays the fee depends on the termination right used and the agreement’s trigger. Regulatory fees are typically 3% to 7% of the target’s equity value.',
      cite: 'Merger agreement, termination and fee clauses (assumed terms) · Wachtell, Takeover Law and Practice 2026 (market range)' },
  ];

  return {
    H,
    duration: 13,
    steps: [
      { a: 0, b: 2.5, label: 'Filings in five places',
        say: 'After signing, the deal is filed for review in five places: US and EU antitrust, the UK CMA, China SAMR and a foreign-investment screening.' },
      { a: 2.5, b: 5, label: 'Each review on its own clock',
        say: 'Each statutory clock starts only once the authority accepts the filing, and the deal cannot close until the last review clears. At first this points to month 6, inside an outside date of month 12.' },
      { a: 5, b: 7.5, label: 'A second request in Washington',
        say: 'In month 1.5 the US agencies issue a second request, which holds the waiting period open until 30 days after the parties substantially comply, so expected closing moves to month 9.' },
      { a: 7.5, b: 10.5, label: 'Brussels opens Phase 2',
        say: 'In month 4.2 the Commission opens Phase 2, which runs 90 working days, extendable by up to 35 more, and expected closing moves to month 10.5.' },
      { a: 10.5, b: 13, label: 'The latest view of closing',
        say: 'The UK, China and the screening clear, so closing in month 10.5 leaves 1.5 months before the outside date, with an extension to month 15 if only approvals remain. Ruth recomputes this margin each time a clock moves.' },
    ],
    result: {
      value: v => closeAt(v), decimals: 1, before: 'Month ', after: '', at: 10.8,
      label: v => [
        'expected closing, inside the outside date of month 12',
        'expected closing, after month 12 but inside the extension to month 15',
        'expected closing, past the extended date: the agreement’s fee clause decides what the buyer owes',
      ][zone(closeAt(v))],
    },
    control: {
      label: 'What if Brussels decides in month',
      min: 9, max: 16, step: .5, value: EU_AS_TOLD,
      marks: [{ v: OUTSIDE, label: 'Outside date' }, { v: EXTENDED, label: 'Extended' }],
      format: v => `Month ${fmt(v)}`,
      say: v => {
        const c = closeAt(v), z = zone(c);
        if (z === 0) return `If the Commission decides in month ${fmt(v)}, the deal closes in month ${fmt(c)}, ${fmt(OUTSIDE - c)} months before the outside date of month 12.`;
        if (z === 1) return `If the Commission decides in month ${fmt(v)}, closing misses the outside date of month 12, but only approvals remain, so the date extends to month 15 and the deal closes inside it.`;
        return `If the Commission decides in month ${fmt(v)}, closing falls after the extended date of month 15. Either side can terminate, and the agreement’s fee clause decides whether the buyer owes the reverse termination fee.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  const ends = { us: US_END, eu: EU_AS_TOLD, uk: 5.4, cn: 8, fdi: 3.5 };
  const close = Math.max(...Object.values(ends));
  return [
    ['closing waits for the last review', close, closeAt(EU_AS_TOLD)],
    ['first view: closing in month 6', Math.max(1.5, 4.2, 5.4, 6, 3.5), 6],
    ['after the second request: month 9', Math.max(US_END, 4.2, 5.4, 6, 3.5), 9],
    ['months before the outside date', OUTSIDE - close, 1.5],
    ['extension adds three months', EXTENDED - OUTSIDE, 3],
    ['decision in month 14 falls inside the extension', closeAt(14) > OUTSIDE && closeAt(14) <= EXTENDED ? 1 : 0, 1],
  ];
}
