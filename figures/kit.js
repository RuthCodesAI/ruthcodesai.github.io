/**
 * Shared drawing kit for the examples figures.
 *
 * Scene contract. Each figures/<slug>.js default-exports scene(svg, W, opts) and returns:
 *   H          height in px for width W (W is the true pixel width; below 560 use a
 *              compact layout). Keep H <= opts.maxH where the layout allows.
 *   duration   seconds.
 *   steps      5 x { a, b, label, say }. label: at most 30 characters, shown on the
 *              stepper. say: one plain sentence of what happens and why it matters
 *              in law, shown under the figure and read by screen readers.
 *   result     { value, decimals, before, after, label, at }: the headline finding,
 *              counted up from 0 from time `at`. value and label may be functions of
 *              the control value v.
 *   control    { label, min, max, step, value, marks: [{ v, label }], format(v), say(v) }:
 *              the one variable the case turns on. value is the case as told.
 *              render(duration, v) must show the outcome for any v in [min, max],
 *              continuously (the player tweens v).
 *   notes      [{ x, y, title, text, cite }]: numbered markers at (x, y) that open the
 *              rule behind a finding. Place them on free space; they appear once the
 *              scene is done (or from `notesAt`).
 *   render(t, v)  pure function of time and control value.
 * opts.thumb is true when the scene is drawn as an index thumbnail (text hidden).
 *
 * Visual grammar, the same in every figure:
 *   solid ink (fig-net, fig-bar)        holds, counts, survives
 *   hatch (hatch(svg))                  lost or at risk
 *   accent (fig-accent*, hatch(svg, 1)) what Ruth found: the one finding per step
 *                                       that a reader should see first. Use sparingly.
 *   quiet ink / hairlines               context
 *
 * Each module also exports audit(): [[label, got, want], ...] so tests can check that
 * the figure's numbers add up and match its result.
 */
export const NS = 'http://www.w3.org/2000/svg';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const span = (t, a, b) => clamp((t - a) / (b - a));
export const inOut = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const out = x => 1 - Math.pow(1 - x, 3);
export const money = v => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}`;

export function el(parent, tag, attrs = {}, text) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

export function set(node, attrs) {
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, typeof v === 'number' ? +v.toFixed(2) : v);
}

export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uid = 0;
export function hatch(svg, accent = false) {
  const id = `fig-hatch-${++uid}`;
  const defs = el(svg, 'defs');
  const p = el(defs, 'pattern', { id, width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  el(p, 'line', { x1: 0, y1: 0, x2: 0, y2: 5, class: accent ? 'fig-hatch fig-hatch-accent' : 'fig-hatch' });
  return `url(#${id})`;
}

export function check(parent, x, y, s = 7) {
  return el(parent, 'path', { d: `M${x} ${y + s * .55}l${s * .35} ${s * .4}l${s * .75} ${-s * .95}`, class: 'fig-stroke' });
}

