import { lerp, span, inOut, out, el, set, check } from './kit.js';

/* Humanitarian aid: one transfer from donors to people in a region where armed
   groups are under sanctions. Before money moves, the organization checks each
   donor's terms and vets the partner, and documents a basis under each sanctions
   regime that applies (UN, EU, UK and US each provide humanitarian exemptions or
   licences). With that basis on file the bank clears the transfer; without it the
   same transfer is held. Amounts and days are illustrative. The control is the day
   the basis is confirmed: every day without it the transfer waits at the bank. */

const TRANSIT = 3;       // days from the bank to the partner
const HELD = 41;         // days the transfer waits if no basis is on file

// A label's drawn width, measured on the plate when it is on the page, else
// 7.1 px a character (11px mono with its letter spacing).
function textW(svg, str) {
  const t = el(svg, 'text', { class: 'fig-t fig-strong' }, str);
  const m = t.getComputedTextLength ? t.getComputedTextLength() : 0;
  t.remove();
  return m > 0 ? m : str.length * 7.1;
}

export default function humanitarianAid(svg, W) {
  const compact = W < 560;
  const narrow = W < 800;
  const regimes = [
    ['UN', 'Humanitarian exemption'],
    ['EU', 'Humanitarian exemption'],
    ['UK', 'Humanitarian exception'],
    ['US', 'General licence'],
  ];
  const p2Long = 'At the bank · a basis under each regime';
  // Side by side only when the bank's column holds its title, the longest basis,
  // the note markers and the day it went on file; otherwise one above the other.
  const basisW = Math.max(...regimes.map(([, b]) => textW(svg, b)));
  const stacked = compact || W * .48 < Math.max(textW(svg, p2Long), 46 + basisW + 101);

  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  const clock = el(svg, 'text', { x: W, y: 12, 'text-anchor': 'end', class: 'fig-t fig-strong' });

  // Panel 1: donor terms and vetting, at the organization
  const p1 = { x: 0, y: 44, w: stacked ? W : W * .46 };
  const labelW = compact ? 68 : narrow ? 72 : 112;
  // On a phone the second column is set from the right edge, wide enough for its
  // longest entry (a check and 12 characters).
  const colW = compact ? p1.w - labelW - 98 : (p1.w - labelW) / 2;
  const panel1 = el(svg, 'g');
  const p1Title = el(panel1, 'text', { x: p1.x, y: p1.y, class: 'fig-t fig-quiet' }, compact ? 'At the agency · donor terms' : 'At the organization · donor terms');
  ['Donor A', 'Donor B'].forEach((d, i) => el(panel1, 'text', { x: labelW + i * colW, y: p1.y + 22, class: 'fig-t fig-quiet' }, d));
  const terms = narrow
    ? [['Vetting', 'With staff', 'Partner only'], ['Reporting', 'Monthly', 'Quarterly'], ['Diversion', 'Report 24h', 'Report 72h']]
    : [['Partner vetting', 'Partner and staff', 'Partner only'], ['Reporting', 'Monthly', 'Quarterly'], ['Anti-diversion', 'Report in 24h', 'Report in 72h']];
  const cells = [];
  terms.forEach((row, r) => {
    const y = p1.y + 40 + r * 18;
    el(panel1, 'line', { x1: 0, x2: p1.w, y1: y - 13, y2: y - 13, class: 'fig-rule' });
    el(panel1, 'text', { x: 0, y, class: 'fig-t fig-quiet' }, row[0]);
    [1, 2].forEach(c => {
      const g = el(panel1, 'g');
      const x = labelW + (c - 1) * colW;
      check(g, x, y - 8, 7);
      el(g, 'text', { x: x + 12, y, class: 'fig-t fig-strong' }, row[c]);
      cells.push({ g, at: 2.9 + r * .55 + (c - 1) * .22 });
    });
  });

  // Panel 2: a basis under each regime, at the bank
  const p2 = stacked ? { x: 0, y: p1.y + 40 + 3 * 18 + 26, w: W } : { x: W * .52, y: 44, w: W * .48 };
  const panel2 = el(svg, 'g');
  const p2Title = el(panel2, 'text', { x: p2.x, y: p2.y, class: 'fig-t fig-quiet' }, compact ? 'At the bank · basis per regime' : p2Long);
  const regRows = regimes.map(([key, basis], i) => {
    const y = p2.y + 22 + i * 18;
    el(panel2, 'line', { x1: p2.x, x2: p2.x + p2.w, y1: y - 13, y2: y - 13, class: 'fig-rule' });
    el(panel2, 'text', { x: p2.x, y, class: 'fig-t fig-strong' }, key);
    const ask = el(panel2, 'text', { x: p2.x + 34, y, class: 'fig-t fig-quiet' }, 'Basis?');
    const g = el(panel2, 'g');
    check(g, p2.x + 34, y - 8, 7).setAttribute('class', 'fig-accent-stroke');
    el(g, 'text', { x: p2.x + 46, y, class: 'fig-t fig-accent' }, basis);
    const onFile = compact ? null : el(panel2, 'text', { x: p2.x + p2.w, y, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, 'On file');
    return { ask, g, onFile, y, at: 6.5 + i * .45 };
  });
  const panelsEnd = stacked ? p2.y + 22 + 3 * 18 : p1.y + 40 + 2 * 18;

  // Payment path
  const pathY = panelsEnd + 52;
  const nodes = compact
    ? [['Donors', 0], ['Agency', .28], ['Bank', .5], ['Partner', .71], ['People', 1]]
    : [['Donors', 0], ['Organization', .22], ['Bank', .46], ['Correspondent', .66], ['Partner', .84], ['People', 1]];
  const nx = nodes.map(([, f]) => 5 + (W - 10) * f);
  const pathLine = el(svg, 'line', { x1: nx[0], x2: nx[nx.length - 1], y1: pathY, y2: pathY, class: 'fig-rule' });
  const nodeEls = nodes.map(([name], i) => {
    const anchor = i === 0 ? 'start' : i === nodes.length - 1 ? 'end' : 'middle';
    const label = el(svg, 'text', { x: i === 0 ? 0 : i === nodes.length - 1 ? W : nx[i], y: pathY - 14, 'text-anchor': anchor, class: 'fig-t fig-quiet' }, name);
    const dot = el(svg, 'rect', { x: nx[i] - 4, y: pathY - 4, width: 8, height: 8, class: 'fig-node' });
    return { label, dot };
  });
  const iOrg = 1, iBank = 2, iPartner = nodes.length - 2, iPeople = nodes.length - 1;

  const token = el(svg, 'rect', { width: 10, height: 10, y: pathY - 5, class: 'fig-mark' });
  const amount = el(svg, 'text', { y: pathY + 22, class: 'fig-t fig-strong' }, compact ? 'EUR 250k' : 'EUR 250,000');
  const heldX = compact ? 0 : nx[iBank], heldAnchor = compact ? 'start' : 'middle';
  const held1 = el(svg, 'text', { x: heldX, y: pathY + 42, 'text-anchor': heldAnchor, class: 'fig-t fig-quiet' }, compact ? 'Basis confirmed:' : 'Basis confirmed at the bank:');
  const held2 = el(svg, 'text', { x: heldX, y: pathY + 58, 'text-anchor': heldAnchor, class: 'fig-t fig-strong' });
  const arrived = el(svg, 'text', { x: W, y: pathY + 42, 'text-anchor': 'end', class: 'fig-t fig-strong' });

  // The record
  const recY = pathY + 92;
  const record = el(svg, 'g');
  el(record, 'line', { x1: 0, x2: W, y1: recY - 18, y2: recY - 18, class: 'fig-rule' });
  const items = narrow
    ? [['Partner vetted', 0, 0], ['Donor terms A, B', 1, 0], [compact ? 'Basis per regime' : 'UN, EU, UK, US basis', 0, 1], ['Payments traced', 1, 1]]
    : [['Partner vetted', 0, 0], ['Donor terms A and B met', 1, 0], ['Basis under UN, EU, UK, US', 2, 0], ['Each payment traced', 3, 0]];
  el(record, 'text', { x: 0, y: recY, class: 'fig-t fig-quiet' }, compact ? 'Record for donors, banks, auditors' : 'The record kept for donors, banks, and auditors');
  items.forEach(([text, c, r]) => {
    const x = narrow ? c * W * .5 : c * W * .25;
    const y = recY + 22 + r * 18;
    check(record, x, y - 8, 7);
    el(record, 'text', { x: x + 12, y, class: 'fig-t fig-strong' }, text);
  });
  const H = recY + 22 + (narrow ? 18 : 0) + 6;

  // Days run 0 to arrival over t 8.8 to 10.6; the transfer waits at the bank until
  // the basis is confirmed on day v, then takes TRANSIT days to the partner.
  const dayAt = (t, v) => (t < 8.8 ? 0 : (v + TRANSIT) * inOut(span(t, 8.8, 10.6)));
  const pos = (t, v) => {
    if (t < 2.2) return lerp(nx[0], nx[iOrg], inOut(span(t, .7, 2.2)));
    if (t < 5.8) return nx[iOrg];
    if (t < 6.6) return lerp(nx[iOrg], nx[iBank] - 14, inOut(span(t, 5.8, 6.6)));
    if (t < 8.8) return nx[iBank] - 14;
    if (t < 10.6) return lerp(nx[iBank] - 14, nx[iPartner], span(dayAt(t, v) - v, 0, TRANSIT));
    return lerp(nx[iPartner], nx[iPeople], inOut(span(t, 11.7, 12.7)));
  };

  function render(t, v = 0) {
    const lines = compact
      ? ['A transfer to the field', 'Donor terms, partner vetted', 'A basis under each regime', 'The bank clears it', 'Aid arrives, the record stays']
      : ['A transfer to a partner in a sanctioned region', 'Each donor’s terms checked, the partner vetted', 'A basis documented under each regime that applies', 'With the basis on file, the bank clears the transfer', 'Aid arrives, and the record stays'];
    ticker.textContent = lines[t < 2.5 ? 0 : t < 5.5 ? 1 : t < 8.5 ? 2 : t < 11.5 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));

    const day = dayAt(t, v);
    clock.textContent = `Day ${Math.floor(day + 1e-6)}`;
    clock.setAttribute('opacity', span(t, 5.8, 6.3));

    pathLine.setAttribute('opacity', span(t, .1, .6));
    nodeEls.forEach((n, i) => {
      const k = span(t, .2 + i * .1, .6 + i * .1);
      n.label.setAttribute('opacity', k);
      n.dot.setAttribute('opacity', k);
      const active = (i === iOrg && t >= 2.5 && t < 5.8) || (i === iBank && t >= 6.2 && t < 8.8);
      const reached = pos(t, v) >= nx[i] - 15;
      n.label.setAttribute('class', `fig-t ${active || (reached && t > .7) ? 'fig-strong' : 'fig-quiet'}`);
      n.dot.setAttribute('class', active ? 'fig-mark' : 'fig-node');
    });

    panel1.setAttribute('opacity', span(t, .3, .8));
    cells.forEach(c => c.g.setAttribute('opacity', out(span(t, c.at, c.at + .35))));
    panel2.setAttribute('opacity', span(t, .5, 1));
    p1Title.setAttribute('class', `fig-t ${t >= 2.5 ? 'fig-strong' : 'fig-quiet'}`);
    p2Title.setAttribute('class', `fig-t ${t >= 6.0 ? 'fig-strong' : 'fig-quiet'}`);
    regRows.forEach(r => {
      const k = span(t, r.at, r.at + .35);
      r.ask.setAttribute('opacity', 1 - k);
      r.g.setAttribute('opacity', k);
      r.onFile?.setAttribute('opacity', k);
      if (r.onFile) r.onFile.textContent = v < .5 ? 'On file' : `Day ${Math.round(v)}`;
    });

    const x = pos(t, v);
    set(token, { x: x - 5, opacity: span(t, .5, .8) });
    const ax = Math.min(Math.max(x - 30, 0), W - (compact ? 60 : 80));
    set(amount, { x: ax, opacity: span(t, .5, .8) * (1 - span(t, 12.7, 13.1)) });

    // The day the basis is confirmed, and how long the transfer waited for it.
    const held = Math.round(v);
    held1.setAttribute('opacity', span(t, 9.0, 9.4));
    held2.textContent = held === 0 ? 'before the money moves' : `day ${held} · held ${held} day${held > 1 ? 's' : ''}`;
    held2.setAttribute('opacity', span(t, 9.0, 9.4));
    const arr = held + TRANSIT;
    arrived.textContent = t >= 12.7 ? (compact ? 'Delivered' : 'Delivered to people in need') : (compact ? `Arrived day ${arr}` : `Day ${arr} · with the partner`);
    arrived.setAttribute('opacity', span(t, 10.5, 10.9));
    record.setAttribute('opacity', span(t, 12.1, 12.8));
  }

  // Notes sit at the right of the regime rows, clear of the basis and On file.
  const mx = p2.x + p2.w - (compact ? 12 : 64);
  const notes = [
    { x: mx - 24, y: regRows[0].y - 4, title: 'UN, EU, UK: the exemption differs',
      text: 'UN Security Council resolution 2664 (2022) lets humanitarian payments to listed persons proceed without violating UN asset freezes, and resolution 2761 (2024) made the carve-out indefinite for the ISIL (Da’esh) and Al-Qaida regime. The EU wrote it into its UN-implementing regulations (2023/331, 2023/720) and, with an authorisation route, into some autonomous regimes (2023/2694). The UK exception covers UN regimes only. Each regime’s own text decides.',
      cite: 'UN Security Council resolution 2664 (2022), paras 1 and 3; resolution 2761 (2024); Council Regulations (EU) 2023/331, 2023/720 and 2023/2694; SI 2023/121' },
    { x: mx, y: regRows[3].y - 4, title: 'US: general licences for NGOs',
      text: 'From 21 December 2022 OFAC authorizes, across many sanctions programs, transactions ordinarily incident and necessary to non-commercial NGO activities that directly benefit the civilian population. Each program’s regulation sets its own terms, and the licences do not reach transfers to known blocked beneficiaries. They do not replace a donor’s own vetting terms.',
      cite: '87 Fed. Reg. 78484 (21 December 2022), for example 31 CFR 536.514' },
    { x: W - 12, y: recY - 4, title: 'Donor terms can be stricter than the law',
      text: 'The FCDO grant template lets FCDO recover funds on actual or suspected aid diversion and requires notice immediately and without undue delay, while saying partners need not screen end-beneficiaries. The EU’s humanitarian aid directorate says its sanctions clause applies whether or not a regime has exemptions, and asks partners to check suppliers, subcontractors and associated partners. A payment can be exempt and still breach the grant.',
      cite: 'FCDO, Accountable Grant Arrangement template, version 3.5; EU humanitarian aid partners helpdesk, FAQ on the sanctions clause; Commission guidance note C(2022) 4486 (30 June 2022)' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 2.5, label: 'A transfer to the field',
        say: 'A humanitarian organization sends EUR 250,000 from two government donors to a local partner in a region where armed groups are under sanctions.' },
      { a: 2.5, b: 5.5, label: 'Donor terms, partner vetted',
        say: 'Ruth reads both grants and applies the stricter term of each: vetting of partner and staff, monthly reporting and notice of diversion within 24 hours. Donor B’s lighter terms do not lower the standard.' },
      { a: 5.5, b: 8.5, label: 'A basis under each regime',
        say: 'Ruth sets out the basis under each applicable regime, for the general counsel to sign off: the UN and EU exemptions, the UK exception or general licence, and a US general licence, each checked against the listing and the payer.' },
      { a: 8.5, b: 11.5, label: 'The bank clears the transfer',
        say: 'With that basis on file the bank has what it needs to clear the payment, and the money reaches the partner on day 3.' },
      { a: 11.5, b: 14, label: 'Aid arrives, the clocks run',
        say: 'Aid reaches people in need. Ruth keeps watching partner and staff lists; a new listing is flagged against each donor’s notice terms, 24 hours for Donor A, 72 for Donor B, and the record stays for donors, banks and auditors.' },
    ],
    result: {
      value: v => v + TRANSIT, decimals: 0, before: '', after: ' days', at: 10.4,
      label: v => (Math.round(v) === 0 ? 'to reach the partner: the basis was on file before the money moved'
        : `to reach the partner, ${Math.round(v)} of them waiting at the bank for a basis`),
    },
    control: {
      label: 'What if the basis is confirmed on',
      min: 0, max: HELD, step: 1, value: 0,
      marks: [{ v: 0, label: 'On file' }, { v: HELD, label: 'Without it' }],
      format: v => `Day ${Math.round(v)}`,
      say: v => {
        const d = Math.round(v);
        return d === 0
          ? 'With the basis on file before the money moves, the bank clears the transfer at once and it reaches the partner on day 3.'
          : `Confirmed on day ${d}, the basis comes late: the transfer waits ${d} day${d > 1 ? 's' : ''} at the bank and reaches the partner on day ${d + TRANSIT}.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  return [
    ['regimes with a documented basis', ['UN', 'EU', 'UK', 'US'].length, 4],
    ['as told: with the partner on day 3 (the result)', 0 + TRANSIT, 3],
    ['without the basis: held 41 days', HELD, 41],
    ['without the basis: with the partner on day 44', HELD + TRANSIT, 44],
  ];
}
