import { lerp, span, inOut, out, el, set, hatch, check } from './kit.js';

/* ------------------------------------------------------------------ */
/* Insolvency claims: eight trade claims against an insolvent group, each tested
   for set-off, rank, chain of title and preference exposure. The value that
   survives each test is what the desk can price. Then the case moves: a missing
   assignment turns up, and the administrator sues an earlier holder that was
   paid shortly before the filing, which in some courts disallows the whole claim
   in the buyer's hands until that payment is repaid. Figures in EUR m. */

// Each finding: column, deduction, glyph, note. `later` changes the same cell.
const CLAIMS = [
  { name: 'Steel supplier', short: 'Steel', face: 4.2 },
  { name: 'Freight', short: 'Freight', face: 3.1, col: 0, cut: .9, glyph: 'solid', note: 'Seller owes the debtor 0.9' },
  { name: 'Packaging', short: 'Packaging', face: 2.4 },
  { name: 'Affiliate supplier', short: 'Affiliate', face: 3.6, col: 1, cut: 3.6, glyph: 'hatch', note: 'Shareholder credit · ranks last' },
  { name: 'Energy', short: 'Energy', face: 2.7, col: 2, cut: 2.7, glyph: 'open', note: 'One assignment missing',
    later: { at: 9.3, cut: 0, glyph: 'check', note: 'Missing assignment found' } },
  { name: 'Chemicals', short: 'Chemicals', face: 3.0, col: 3, pref: true },
  { name: 'IT services', short: 'IT', face: 1.9 },
  { name: 'Maintenance', short: 'Repairs', face: 3.1 },
];
const FACE = 24;
const PAID = 1.1; // paid to the earlier holder of the chemicals claim before the filing
const LATER = 10.4;
const fmt = v => (Math.round(v * 10) / 10).toFixed(1);
// Any recoverable payment disallows the whole claim until it is repaid.
const disallowed = v => span(v, 0, .1);
const finalValue = v => CLAIMS.reduce((s, c) => s + c.face - (c.pref ? c.face * disallowed(v) : c.later ? c.later.cut : c.cut ?? 0), 0);
const lostAt = v => FACE - finalValue(v);

export default function insolvencyClaims(svg, W, opts = {}) {
  const mode = W >= 900 ? 'wide' : W >= 560 ? 'mid' : 'compact';
  const compact = mode === 'compact';
  const pattern = hatch(svg);
  const accentHatch = hatch(svg, true);
  const claims = CLAIMS;
  void opts;

  const cols = compact ? ['S', 'R', 'T', 'P'] : ['Set-off', 'Rank', 'Title', 'Pref.'];
  const scanAt = c => 2.0 + c * 1.75;
  const perRow = 1.5 / claims.length;
  const resolveAt = (c, i) => scanAt(c) + (i + .6) * perRow;

  // Layout. Flagged rows carry their reason: a notes column when wide, a quiet
  // second line under the row otherwise.
  const L = {
    wide: { faceR: 196, col0: 238, colStep: 64, rowH: 30, noteH: 0, firstY: 66 },
    mid: { faceR: 170, col0: 212, colStep: 48, rowH: 26, noteH: 18, firstY: 66 },
    compact: { faceR: 98, col0: 118, colStep: 22, rowH: 26, noteH: 16, firstY: 64 },
  }[mode];
  if (compact) { L.faceR = Math.round(W * .37); L.col0 = L.faceR + 20; L.colStep = Math.min(26, (W - 44 - L.col0) / 4); }
  const colX = c => L.col0 + c * L.colStep;
  const noteW = mode === 'wide' ? 256 : 0;
  const valueR = W - (noteW ? noteW + 14 : 0);
  const barX = compact ? 0 : colX(3) + L.colStep * .5 + 18;
  const barMax = compact ? W : valueR - 40 - barX;
  const maxFace = Math.max(...claims.map(c => c.face));
  const scale = barMax / maxFace;
  const flagged = c => c.col !== undefined;
  const ys = [];
  claims.reduce((y, c) => { ys.push(y); return y + L.rowH + (flagged(c) ? L.noteH : 0); }, L.firstY);
  const rowY = i => ys[i];
  const headY = 40;

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  if (!compact) el(svg, 'text', { x: W, y: 12, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'EUR m');

  // Scanning head sits behind everything in the table.
  const head = el(svg, 'rect', { width: L.colStep, class: 'fig-fill-line' });

  el(svg, 'text', { x: 0, y: headY, class: 'fig-t fig-quiet' }, 'Claim');
  el(svg, 'text', { x: L.faceR, y: headY, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'Face');
  const heads = cols.map((c, i) => el(svg, 'text', { x: colX(i), y: headY, 'text-anchor': 'middle', class: 'fig-t fig-quiet' }, c));
  el(svg, 'text', { x: valueR, y: headY, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, compact ? 'Tested' : 'Tested value');
  if (noteW) el(svg, 'text', { x: valueR + 38, y: headY, class: 'fig-t fig-quiet' }, 'Finding');
  el(svg, 'line', { x1: 0, x2: W, y1: headY + 9, y2: headY + 9, class: 'fig-rule' });

  const rows = claims.map((c, i) => {
    const y = rowY(i);
    const g = el(svg, 'g');
    el(g, 'text', { x: 0, y, class: 'fig-t' }, compact ? c.short : c.name);
    el(g, 'text', { x: L.faceR, y, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, c.face.toFixed(1));
    const cells = cols.map((_, ci) => {
      const x = colX(ci), cy = y - 4;
      const dot = el(g, 'circle', { cx: x, cy, r: 1.3, class: 'fig-fill-quiet' });
      const ok = check(g, x - 4.5, cy - 4.2, 9);
      ok.setAttribute('style', 'stroke: var(--quiet)');
      const sq = el(g, 'rect', { x: x - 4.5, y: cy - 4.5, width: 9, height: 9 });
      return { dot, ok, sq };
    });
    const by = compact ? y + 5 : y - 10;
    const bh = compact ? 3 : 11;
    const val = el(g, 'rect', { x: barX, y: by, height: bh, class: 'fig-net' });
    const cut = el(g, 'rect', { y: by, height: bh, fill: pattern, class: 'fig-coll' });
    const num = el(g, 'text', { x: valueR, y, 'text-anchor': 'end', class: 'fig-t fig-strong' });
    let note = null, noteAt = null;
    if (flagged(c)) {
      noteAt = mode === 'wide' ? { x: valueR + 38, y } : { x: 24, y: y + (compact ? 22 : 17) };
      note = el(g, 'text', { ...noteAt, class: 'fig-t fig-quiet' });
    }
    return { c, i, y, g, cells, val, cut, num, note, noteAt };
  });

  const lastY = rowY(claims.length - 1);
  const ruleY = lastY + (compact ? 18 : 14);
  const totalY = ruleY + 20;
  el(svg, 'line', { x1: 0, x2: W, y1: ruleY, y2: ruleY, class: 'fig-rule' });
  const totals = el(svg, 'g');
  el(totals, 'text', { x: 0, y: totalY, class: 'fig-t fig-strong' }, 'Portfolio');
  el(totals, 'text', { x: L.faceR, y: totalY, 'text-anchor': 'end', class: 'fig-t fig-strong' }, FACE.toFixed(1));
  const totalNum = el(totals, 'text', { x: valueR, y: totalY, 'text-anchor': 'end', class: 'fig-t fig-strong' });
  const totalNote = mode === 'wide' ? el(totals, 'text', { x: valueR + 38, y: totalY, class: 'fig-t fig-quiet' }) : null;
  let H = totalY + 8;
  if (compact) {
    el(svg, 'text', { x: 0, y: totalY + 24, class: 'fig-t fig-quiet' }, 'S set-off · R rank');
    el(svg, 'text', { x: 0, y: totalY + 39, class: 'fig-t fig-quiet' }, 'T title · P preference · EUR m');
    H = totalY + 46;
  }

  // State of one claim at time t: deduction, glyph in its column, note.
  function state(r, t, v) {
    const c = r.c;
    let cut = 0, glyph = null, note = '', noteK = 0;
    if (c.col === undefined) return { cut, glyph, note, noteK, value: c.face };
    const at = resolveAt(c.col, r.i);
    const k = inOut(span(t, at, at + .6));
    if (c.pref) {
      const paid = Math.min(v, c.face), d = disallowed(v);
      cut = paid * k;
      if (t >= at) { glyph = d > .5 ? 'solid' : 'check'; note = d > .5 ? `Holder paid ${fmt(v)} before filing` : 'No earlier holder paid'; noteK = span(t, at, at + .3); }
      if (t >= LATER) {
        cut = lerp(paid, c.face * d, inOut(span(t, LATER, LATER + .6)));
        glyph = d > .5 ? 'hatch' : 'check';
        note = d > .5 ? `Disallowed until ${fmt(v)} repaid` : 'Nothing to repay · allowed';
        noteK = span(t, LATER, LATER + .3);
      }
    } else {
      cut = c.cut * k;
      if (t >= at) { glyph = c.glyph; note = c.note; noteK = span(t, at, at + .3); }
      if (c.later && t >= c.later.at) {
        cut = lerp(c.cut, c.later.cut, inOut(span(t, c.later.at, c.later.at + .6)));
        glyph = c.later.glyph; note = c.later.note; noteK = span(t, c.later.at, c.later.at + .3);
      }
    }
    return { cut, glyph, note, noteK, value: c.face - cut };
  }

  const tick = compact
    ? ['Eight claims · face 24.0', 'Set-off tested', 'Ranking tested', 'Chain of title traced', 'Preference tested', 'Assignment found', 'Preference action filed', '']
    : ['Eight trade claims · face value 24.0', 'Set-off: whether the seller owes the debtor', 'Rank: whether a claim is subordinated', 'Title: whether every assignment is in place', 'Preference: whether an earlier holder was paid', 'The case moves · missing assignment found', 'Administrator sues the earlier holder', ''];

  const rowCentre = f => {
    const a = Math.floor(f), b = Math.min(claims.length - 1, a + 1);
    return lerp(rowY(a), rowY(b), f - a);
  };

  function render(t, v = PAID) {
    const phase = t < scanAt(0) ? 0 : t < scanAt(1) ? 1 : t < scanAt(2) ? 2 : t < scanAt(3) ? 3 : t < 9.2 ? 4 : t < 10.3 ? 5 : t < 11.6 ? 6 : 7;
    const states = rows.map(r => state(r, t, v));
    const total = states.reduce((s, x) => s + x.value, 0);
    ticker.textContent = phase === 7
      ? (compact ? `Face 24.0 · tested ${fmt(total)}` : `Face 24.0 · tested ${fmt(total)} · each claim priced on its merits`)
      : tick[phase];
    ticker.setAttribute('opacity', span(t, .1, .6));

    // Scanning head
    const active = [0, 1, 2, 3].find(c => t >= scanAt(c) && t < scanAt(c) + 1.5);
    if (active === undefined) head.setAttribute('opacity', 0);
    else {
      const f = Math.min(claims.length - 1, Math.max(0, (t - scanAt(active)) / perRow - .5));
      const centre = rowCentre(f) - 4;
      set(head, { x: colX(active) - L.colStep / 2, y: centre - L.rowH / 2, height: L.rowH, opacity: .55 });
    }
    heads.forEach((h, c) => h.setAttribute('class', `fig-t ${active === c ? 'fig-strong' : 'fig-quiet'}`));

    rows.forEach((r, i) => {
      const s = states[i];
      r.g.setAttribute('opacity', out(span(t, .15 + i * .1, .7 + i * .1)));
      const grow = out(span(t, .4 + i * .1, 1.3 + i * .1));
      const face = r.c.face * grow;
      const kept = Math.max(0, face - s.cut);
      set(r.val, { width: kept * scale });
      set(r.cut, { x: barX + kept * scale, width: Math.max(0, face - kept) * scale, opacity: face - kept > .01 ? 1 : 0 });
      r.num.textContent = fmt(s.value);
      r.num.setAttribute('opacity', span(t, 1.2 + i * .05, 1.6 + i * .05));
      r.cells.forEach((cell, c) => {
        const resolved = t >= resolveAt(c, i);
        const own = r.c.col === c;
        const g = own && s.glyph ? s.glyph : resolved ? 'check' : null;
        cell.dot.setAttribute('opacity', g ? 0 : .7);
        cell.ok.setAttribute('opacity', g === 'check' ? 1 : 0);
        // A cleared finding (the assignment found) keeps the accent on its check.
        cell.ok.setAttribute('style', `stroke: ${own && s.glyph === 'check' && r.c.later ? 'var(--fig-accent)' : 'var(--quiet)'}`);
        if (g && g !== 'check') {
          set(cell.sq, g === 'hatch'
            ? { fill: accentHatch, class: 'fig-accent-line', opacity: 1 }
            : g === 'solid' ? { fill: 'currentColor', class: 'fig-accent', opacity: 1 } : { class: 'fig-accent-stroke', opacity: 1 });
        } else cell.sq.setAttribute('opacity', 0);
      });
      if (r.note) {
        r.note.textContent = s.note;
        r.note.setAttribute('opacity', s.noteK);
        const fresh = (r.c.later && t >= r.c.later.at && t < r.c.later.at + 1.6) || (r.c.pref && t >= LATER && t < LATER + 1.6);
        r.note.setAttribute('class', `fig-t ${fresh ? 'fig-strong' : 'fig-quiet'}`);
      }
    });

    totals.setAttribute('opacity', span(t, 1.4, 2));
    totalNum.textContent = fmt(total);
    if (totalNote) {
      totalNote.textContent = `${fmt(FACE - total)} lost or at risk`;
      totalNote.setAttribute('opacity', span(t, 2.6, 3.2));
    }
  }

  // Notes sit just before the reason they explain.
  const markAt = i => {
    const r = rows[i];
    return mode === 'wide' ? { x: valueR + 23, y: r.y - 4 } : { x: 10, y: r.noteAt.y - 4 };
  };
  const notes = [
    { ...markAt(1), title: 'Set-off survives the sale',
      text: 'A buyer takes a claim subject to the debtor’s defences against the seller. A debtor holding a counterclaim against the seller, here 0.9 for freight, can set it off against the buyer. German law denies this if the debtor bought the counterclaim after learning of the assignment, or if it fell due after that and after the assigned claim. Swiss law also looks to when the debtor learned of the assignment.',
      cite: '§ 406 BGB (Germany) · Art. 169 OR (Switzerland)' },
    { ...markAt(3), title: 'Shareholder credit ranks last',
      text: 'In German insolvency, claims to repay a shareholder loan, and claims from acts economically equivalent to such a loan, rank behind the other insolvency claims. A shareholder that leaves its supply invoices unpaid for long can fall within that rule. A non-managing shareholder holding 10% or less is exempt.',
      cite: '§ 39(1) no. 5 and (5) InsO (Germany)' },
    { ...markAt(5), title: 'The whole claim waits',
      text: 'US bankruptcy law disallows the claim of anyone who received an avoidable transfer, such as a preference, until it is repaid, and the whole claim waits, not just the amount paid. The Third Circuit holds this follows a trade claim to a buyer; a district court in the Enron case held it depends on sale or assignment. In Switzerland, repayment revives the claim.',
      cite: '11 U.S.C. § 502(d) · In re KB Toys Inc., 736 F.3d 247 (3d Cir. 2013) · Art. 291 SchKG (Switzerland)' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2, label: 'Eight claims at face value',
        say: 'Eight trade claims against an insolvent group come up for sale at EUR 24.0m face value.' },
      { a: 2, b: 5.5, label: 'Set-off and rank tested',
        say: 'The freight seller owes the debtor 0.9, which the debtor can set off, and the affiliate supplier is also a shareholder, so its 3.6, deferred for months, ranks last.' },
      { a: 5.5, b: 9, label: 'Title and preference tested',
        say: 'One assignment in the energy claim’s chain of title is missing. The debtor’s filed list of recent payments shows 1.1 paid to an earlier holder of the chemicals claim shortly before the filing.' },
      { a: 9, b: 11.6, label: 'The case moves',
        say: 'The missing assignment turns up. Ruth sees the administrator’s suit against the earlier holder on the docket, so the whole chemicals claim is exposed to disallowance until the 1.1 is repaid.' },
      { a: 11.6, b: 14, label: 'Priced claim by claim',
        say: 'Of 24.0 at face, 16.5 survives the tests. The chemicals claim is priced as frozen at 3.0 until the 1.1 is repaid, not as a 1.1 haircut, since the seller’s indemnity may not be collectable.' },
    ],
    result: {
      value: lostAt, decimals: 1, before: 'EUR ', after: 'm', at: LATER + .4,
      label: v => (disallowed(v) > .5
        ? 'of 24.0 at face lost or at risk, each claim flagged before pricing'
        : 'of 24.0 at face lost or at risk, from set-off and rank alone'),
    },
    control: {
      label: 'What if the earlier holder was paid before filing',
      min: 0, max: 3, step: .1, value: PAID,
      marks: [{ v: 0, label: 'Not paid' }, { v: PAID, label: 'As found' }, { v: 3, label: 'Whole claim' }],
      format: v => (v < .05 ? 'Nothing' : `EUR ${fmt(v)}m`),
      say: v => (v < .05
        ? 'If no earlier holder was paid before the filing, there is nothing to repay and the chemicals claim keeps its full 3.0; 4.5 of 24.0 is lost or at risk.'
        : `If an earlier holder was paid ${fmt(v)} before the filing, then where the Third Circuit’s rule applies the whole 3.0 chemicals claim is exposed until that payment is repaid, and 7.5 of 24.0 is lost or at risk.`),
    },
    notes,
    render,
  };
}

export function audit() {
  return [
    ['claims add up to face value', CLAIMS.reduce((s, c) => s + c.face, 0), FACE],
    ['tested value as found', finalValue(PAID), 16.5],
    ['lost or at risk as found', lostAt(PAID), .9 + 3.6 + 3.0],
    ['no payment: set-off and rank only', lostAt(0), .9 + 3.6],
    ['a payment of 0.1 disallows the whole claim', lostAt(.1), 7.5],
  ];
}
