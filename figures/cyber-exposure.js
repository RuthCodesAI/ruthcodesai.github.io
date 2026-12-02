import { clamp, lerp, span, inOut, out, el, set, seeded, hatch } from './kit.js';

/* Cyber exposure: one attack across a book of 120 policies. Each affected policy
   is sorted by its own wording into covered, excluded, or open, and the sort moves
   as facts emerge: losses capped by each policy's limit once the attack is known to
   be one event, and policies excluding state-backed attacks resolved once a
   government attributes the attack. Illustrative figures. The control is how many
   of the 30 state-backed attack exclusions the day-140 attribution satisfies: a
   narrow reading of the attribution clause leaves more open, a broad one fewer. */

// USD m
const M = { claimed: 52.4, payable: 41.8, noc: 6.1, st: 21.8, open: 5.3 };
const MET = 24;          // exclusions the attribution satisfies, as read
// Money moved from open to excluded when v of the 30 exclusions are met: the 24
// read as met carry 21.8, the 6 still open carry 5.3.
const stEx = v => (v <= MET ? M.st * v / MET : M.st + M.open * (v - MET) / (30 - MET));
const excluded = v => M.noc + stEx(v);
const openUsd = v => M.st + M.open - stEx(v);

export default function cyberExposure(svg, W, opts = {}) {
  const compact = W < 560;
  const tight = !compact && (opts.maxH ?? 1e4) < 400;
  const rand = seeded(41);
  const pattern = hatch(svg);
  const accentPattern = hatch(svg, true);

  // 120 policies: 44 covered, 10 without cover for this loss, 30 with a
  // state-backed attack exclusion (24 resolve to excluded, 6 stay open),
  // 36 not affected.
  const kinds = [
    ...Array(44).fill('cov'), ...Array(10).fill('noc'),
    ...Array(30).fill('st'), ...Array(36).fill('un'),
  ];
  const shuffled = kinds.map(k => ({ k, r: rand() })).sort((a, b) => a.r - b.r);

  // Field grid
  const fc = compact ? 15 : 30;
  const frows = Math.ceil(120 / fc);
  const cell = Math.min(compact ? 20 : 18, W / fc);
  const fs = cell * .58;

  // Bins
  const bins = [
    { key: 'cov', name: 'Covered' },
    { key: 'exc', name: 'Excluded' },
    { key: 'open', name: 'Open' },
    { key: 'un', name: compact ? 'No loss' : 'Not affected' },
  ];
  const binW = W / 4;
  const bc = compact ? 5 : 10;
  const bcell = compact ? Math.min(13, (binW - 8) / bc) : Math.min(14, (binW - 24) / bc);
  const bs = bcell * .7;
  const brows = Math.ceil(44 / bc);

  const axisY = 34;
  const factY = 64;
  const factGap = tight ? 15 : 16;
  const headY = factY + 3 * factGap + (tight ? 14 : 20);
  const regionTop = headY + (tight ? 28 : 32);
  // The money bars sit under the tallest bin; the field (gone by then) may reach lower.
  const barY = regionTop + brows * bcell + (tight ? 12 : 14);
  const moneyY = barY + (tight ? 24 : 26);
  const noteY = Math.max(moneyY + (tight ? 38 : 42), regionTop + frows * cell + 20);
  const H = noteY + 16 + 6;

  // Ticker and the day axis
  const ticker = el(svg, 'text', { x: 0, y: 12, class: 'fig-t fig-strong' });
  const dayX = d => lerp(0, W, d / 180);
  el(svg, 'line', { x1: 0, x2: W, y1: axisY, y2: axisY, class: 'fig-rule' });
  for (const d of [0, 20, 140]) el(svg, 'line', { x1: dayX(d) + (d === 0 ? .5 : 0), x2: dayX(d) + (d === 0 ? .5 : 0), y1: axisY - 4, y2: axisY + 4, class: 'fig-tick' });
  el(svg, 'text', { x: W, y: axisY + 16, 'text-anchor': 'end', class: 'fig-t fig-quiet' }, compact ? '180' : 'Day 180');
  const cursor = el(svg, 'rect', { y: axisY - 5, width: 3, height: 10, class: 'fig-mark' });
  const cursorLabel = el(svg, 'text', { y: axisY + 16, class: 'fig-t fig-strong' });

  const facts = (compact
    ? [[0, 'Day 0 · Attack via a shared supplier'], [20, 'Day 20 · Same malware in every case'], [140, 'Day 140 · Attributed to a state']]
    : [[0, 'Day 0 · Ransomware spreads through a shared software supplier'], [20, 'Day 20 · The same malware in every case: one event'], [140, 'Day 140 · A government attributes the attack to a state']]
  ).map(([d, text], i) => ({ d, node: el(svg, 'text', { x: 0, y: factY + i * factGap, class: 'fig-t' }, text) }));

  // Headers: the field first, then the bins
  const fieldHead = el(svg, 'g');
  el(fieldHead, 'text', { x: 0, y: headY, class: 'fig-t fig-quiet' }, compact ? '120 policies' : '120 policies in the book');
  const hitCount = el(fieldHead, 'text', { x: 0, y: headY + 20, class: 'fig-t fig-lg fig-strong' });

  const binHeads = bins.map((b, i) => {
    const g = el(svg, 'g');
    const x = i * binW;
    el(g, 'text', { x, y: headY, class: `fig-t ${b.key === 'un' ? 'fig-quiet' : 'fig-strong'}` }, b.name);
    const count = el(g, 'text', { x, y: headY + 20, class: `fig-t fig-lg ${b.key === 'un' ? 'fig-quiet' : 'fig-strong'}` });
    return { g, count };
  });

  // Policies
  const slots = { cov: 0, noc: 0, st: 0, un: 0 };
  const fieldPos = i => ({ x: (i % fc) * cell + (cell - fs) / 2, y: regionTop + Math.floor(i / fc) * cell + (cell - fs) / 2 });
  const binPos = (b, slot) => ({
    x: b * binW + (slot % bc) * bcell + (bcell - bs) / 2,
    y: regionTop + Math.floor(slot / bc) * bcell + (bcell - bs) / 2,
  });
  const cx = (fc * cell) / 2, cy = regionTop + (frows * cell) / 2;
  const maxD = Math.hypot(fc * cell / 2, frows * cell / 2);
  const dots = shuffled.map(({ k }, i) => {
    const j = slots[k]++;
    const f = fieldPos(i);
    const hit = k === 'un' ? Infinity : .7 + (Math.hypot(f.x - cx, f.y - cy) / maxD) * 1.8;
    let a, b, binA, binB;
    if (k === 'cov') { binA = binB = 0; a = b = binPos(0, j); }
    else if (k === 'noc') { binA = binB = 1; a = b = binPos(1, j); }
    else if (k === 'un') { binA = binB = 3; a = b = binPos(3, j); }
    // State exclusions: rank orders them by how readily the attribution meets them.
    let rank = Infinity;
    if (k === 'st') {
      binA = 2; a = binPos(2, j);
      rank = j >= 30 - MET ? j - (30 - MET) : MET + j;
      binB = 1; b = binPos(1, 10 + rank);
    }
    const sortAt = 3.4 + (i / 120) * 1.5;
    const moveAt = k === 'st' ? 10.3 + (rank / 30) * .9 : Infinity;
    const node = el(svg, 'rect', { width: fs, height: fs });
    return { k, j, f, a, b, binA, binB, rank, hit, sortAt, moveAt, node };
  });

  // Money: a bar and amount under each bin (USD m)
  const barMax = binW - (compact ? 10 : 30);
  const bx = M => (M / 52.4) * barMax;
  const covInk = el(svg, 'rect', { x: 0, y: barY, height: 8, class: 'fig-net' });
  const covOver = el(svg, 'rect', { y: barY, height: 8, fill: pattern, class: 'fig-coll' });
  const excBar = el(svg, 'rect', { x: binW, y: barY, height: 8, fill: pattern, class: 'fig-coll' });
  const openBar = el(svg, 'rect', { x: binW * 2 + .5, y: barY + .5, height: 7, class: 'fig-dash' });
  const openAcc = el(svg, 'rect', { x: binW * 2 + .5, y: barY + .5, height: 7, fill: accentPattern, class: 'fig-accent-line' });
  const amounts = bins.map((b, i) => ({
    a: el(svg, 'text', { x: i * binW, y: moneyY, class: `fig-t ${b.key === 'un' ? 'fig-quiet' : 'fig-strong'}` }),
    b: el(svg, 'text', { x: i * binW, y: moneyY + 16, class: 'fig-t fig-quiet' }),
  }));

  const note = compact
    ? ['Hatched: excluded or above limits.', 'Open: attribution not yet met. USD.']
    : ['Hatched: excluded, or above policy limits. Open: the attribution their wording', 'looks to has not been made. Illustrative figures, USD.'];
  const legend = note.map((s, i) => el(svg, 'text', { x: 0, y: noteY + i * 16, class: 'fig-t fig-quiet' }, s));

  const usd = v => `USD ${v.toFixed(1)}m`;
  const day = t => t < 6.6 ? 0 : t < 9.1 ? lerp(0, 20, inOut(span(t, 6.6, 7.6))) : lerp(20, 140, inOut(span(t, 9.1, 10.3)));

  function render(t, v = MET) {
    const lines = compact
      ? ['An attack hits 84 of 120', 'Each policy read', 'One event, one limit each', 'A state is named', 'Covered, excluded, open']
      : ['An attack hits 84 of 120 policyholders', 'Each wording read: cover, exclusions, limits', 'One event: each loss capped by one limit', 'A state is named: exclusions resolve', 'Covered, excluded, or open, policy by policy'];
    ticker.textContent = lines[t < 3 ? 0 : t < 6.5 ? 1 : t < 9 ? 2 : t < 12 ? 3 : 4];
    ticker.setAttribute('opacity', span(t, .1, .6));

    const d = day(t);
    set(cursor, { x: Math.min(dayX(d), W - 3), opacity: span(t, .2, .6) });
    cursorLabel.textContent = `Day ${Math.round(d)}`;
    const lx = dayX(d);
    set(cursorLabel, { x: lx < 30 ? 0 : lx, 'text-anchor': lx < 30 ? 'start' : 'middle', opacity: span(t, .2, .6) });
    facts.forEach((f, i) => {
      const at = [.4, 7.6, 10.3][i];
      f.node.setAttribute('opacity', span(t, at, at + .4));
      const latest = (i === 2 && t >= 10.3) || (i === 1 && t >= 7.6 && t < 10.3) || (i === 0 && t < 7.6);
      f.node.setAttribute('class', `fig-t ${latest ? 'fig-strong' : 'fig-quiet'}`);
    });

    let hits = 0;
    const counts = [0, 0, 0, 0];
    for (const p of dots) {
      const isHit = t >= p.hit;
      if (isHit) hits++;
      const kA = inOut(span(t, p.sortAt, p.sortAt + .9));
      const kB = inOut(span(t, p.moveAt, p.moveAt + .9)) * clamp(v - p.rank);
      const x = kB > 0 ? lerp(p.a.x, p.b.x, kB) : lerp(p.f.x, p.a.x, kA);
      const y = kB > 0 ? lerp(p.a.y, p.b.y, kB) : lerp(p.f.y, p.a.y, kA);
      const pop = isHit ? 1 + .55 * (1 - out(span(t, p.hit, p.hit + .45))) : 1;
      const s = lerp(fs, bs, kA) * pop;
      const sorted = kA >= .5;
      const moved = kB >= .5;
      let cls = 'fig-fill-line';
      if (p.k !== 'un' && isHit) {
        if (!sorted || p.k === 'cov') cls = 'fig-mark';
        else if (p.k === 'noc' || moved) cls = 'fig-fill-quiet';
        else cls = t >= 11.4 ? 'fig-accent' : 'fig-node';
      }
      const adj = (s - lerp(fs, bs, kA)) / 2;
      set(p.node, { x: x - adj, y: y - adj, width: s, height: s, class: cls });
      if (kA >= 1) counts[moved ? p.binB : p.binA]++;

    }

    fieldHead.setAttribute('opacity', 1 - span(t, 3.0, 3.4));
    hitCount.textContent = `${hits} hit`;
    hitCount.setAttribute('opacity', span(t, .7, 1));
    binHeads.forEach((h, i) => {
      h.g.setAttribute('opacity', span(t, 3.3, 3.8));
      h.count.textContent = String(counts[i]);
    });

    // Money
    const kM = span(t, 5.7, 6.4);
    const kL = inOut(span(t, 7.7, 8.7));
    const kS = inOut(span(t, 10.3, 11.9));
    const payable = lerp(M.claimed, M.payable, kL);
    set(covInk, { width: bx(payable) * kM });
    set(covOver, { x: bx(payable), width: bx(M.claimed - payable) * kM, opacity: kL > 0 ? 1 : 0 });
    const exc = M.noc + stEx(v) * kS;
    const open = M.st + M.open - stEx(v) * kS;
    set(excBar, { width: bx(exc) * kM });
    set(openBar, { width: Math.max(0, bx(open) * kM - 1) });
    set(openAcc, { width: Math.max(0, bx(open) * kM - 1), opacity: span(t, 11.4, 11.9) });
    amounts[2].a.setAttribute('class', `fig-t ${t >= 11.4 ? 'fig-accent' : 'fig-strong'}`);
    const words = compact
      ? [[`${payable.toFixed(1)}m`, kL > .5 ? 'payable' : 'claimed'], [`${exc.toFixed(1)}m`, 'excluded'], [`${open.toFixed(1)}m`, 'open'], ['No loss', '']]
      : [[`${usd(payable)} ${kL > .5 ? 'payable' : 'claimed'}`, kL > .5 ? `${usd(M.claimed - M.payable)} above limits` : ''], [`${usd(exc)} excluded`, ''], [`${usd(open)} open`, ''], ['No loss', '']];
    amounts.forEach((a, i) => {
      a.a.textContent = words[i][0];
      a.b.textContent = words[i][1];
      a.a.setAttribute('opacity', kM);
      a.b.setAttribute('opacity', kM);
    });
    legend.forEach(n => n.setAttribute('opacity', span(t, 12.1, 12.7)));
  }

  // Notes sit beside each bin's count, clear of its name and its policies.
  const at = i => ({ x: i * binW + (compact ? 36 : 44), y: headY + 15 });
  const notes = [
    { ...at(0), title: 'Event clauses work policy by policy',
      text: 'How much of a covered loss is paid turns on each policy’s limit of liability and its event or aggregation clause. Finding the same malware in every case makes the related losses under one policy a single event with one limit, so USD 10.6m of USD 52.4m claimed lies above limits. It does not pool policyholders’ limits. Effects across the book come from widespread-event endorsements and reinsurance terms, not assumed here.',
      cite: 'Policy wordings: limit of liability and event or aggregation clauses (assumed for the example); Insurance Business, report on cyber aggregation clauses and a supplier breach (24 October 2026)' },
    { ...at(1), title: 'State-backed attack exclusions',
      text: 'Standalone cyber policies in Lloyd’s risk codes CY and CZ must, from 31 March 2023 unless Lloyd’s agrees otherwise, exclude losses from state-backed cyber-attacks that significantly impair a state’s ability to function or its security capabilities, and set out a robust basis for attributing an attack to a state. A bulletin of 14 May 2024 withdrew two clause types. This is a Lloyd’s market requirement, not a statute.',
      cite: 'Lloyd’s Market Bulletin Y5381 (17 August 2022), requirements 2 and 4; Y5433 (14 May 2024)' },
    { ...at(2), title: 'Who must attribute the attack',
      text: 'Model wordings differ. LMA5567 makes attribution by the government where the affected system is located the primary but not exclusive factor. Until it comes, the insurer may rely on an objectively reasonable inference and pay nothing; if that government is unreasonably slow, silent or unable, the insurer may prove attribution by other evidence. LMA5567A has the parties weigh objectively reasonable evidence; the burden of proof is unchanged.',
      cite: 'LMA5567 War, Cyber War and Cyber Operation Exclusion No. 4 (25 November 2021), paras 3 to 6; LMA5567A (18 January 2023), para 2' },
  ];

  return {
    H,
    duration: 14,
    steps: [
      { a: 0, b: 3, label: 'An attack hits 84 policies',
        say: 'On day 0 ransomware spreads through a shared software supplier and hits 84 of the insurer’s 120 cyber policyholders.' },
      { a: 3, b: 6.5, label: 'Each policy read',
        say: 'Each wording is read: 44 policies cover the loss, 10 do not, and 30 exclude state-backed attacks, so those stay open until the attack is attributed.' },
      { a: 6.5, b: 9, label: 'Each policy’s event clause',
        say: 'On day 20 the same malware is found in every case. Under each policy’s own event clause, the related losses count as one event with one limit, so USD 41.8m of USD 52.4m claimed is payable.' },
      { a: 9, b: 12, label: 'A state is named',
        say: 'On day 140 a government attributes the attack to a state. Ruth matches that statement to each of the 30 wordings by where the affected systems sit: 24 accept it, so those policies are excluded.' },
      { a: 12, b: 14, label: 'Covered, excluded, open',
        say: 'Six policies, USD 5.3m, stay open: their wording looks first to the government where the systems sit, and none has attributed. Ruth watches those governments and flags where the wording allows other evidence after unreasonable delay.' },
    ],
    result: {
      value: v => openUsd(v), decimals: 1, before: 'USD ', after: 'm', at: 11.8,
      label: v => {
        const n = 30 - Math.round(v);
        return n === 0 ? 'still open: the attribution satisfies every state exclusion'
          : `still open on ${n} ${n === 1 ? 'policy' : 'policies'}: the attribution does not yet meet their exclusion`;
      },
    },
    control: {
      label: 'What if the day-140 attribution satisfies, of the 30 state exclusions,',
      min: 0, max: 30, step: 1, value: MET,
      marks: [{ v: 0, label: 'Narrowest' }, { v: MET, label: 'As read' }, { v: 30, label: 'Broadest' }],
      format: v => `${Math.round(v)} of 30`,
      say: v => {
        const n = Math.round(v);
        return `If the attribution satisfies ${n} of the 30 state exclusions, ${10 + n} policies are excluded (USD ${excluded(n).toFixed(1)}m) and ${30 - n} stay open (USD ${openUsd(n).toFixed(1)}m); the USD 41.8m payable on the 44 covered losses does not change.`;
      },
    },
    notes,
    render,
  };
}

export function audit() {
  return [
    ['policies in the book', 44 + 10 + 30 + 36, 120],
    ['policies hit', 44 + 10 + 30, 84],
    ['claimed = payable + above limits', +(M.payable + 10.6).toFixed(1), M.claimed],
    ['as read: excluded policies', 10 + MET, 34],
    ['as read: open policies', 30 - MET, 6],
    ['as read: excluded USD m', +excluded(MET).toFixed(1), 27.9],
    ['as read: open USD m (the result)', +openUsd(MET).toFixed(1), 5.3],
    ['money conserved across v', +(excluded(7) + openUsd(7)).toFixed(6), +(M.noc + M.st + M.open).toFixed(6)],
    ['broadest reading: nothing open', +openUsd(30).toFixed(6), 0],
  ];
}
