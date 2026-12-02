"""Insert or refresh each figure's markup in examples/index.html from figures/<slug>.json
({"title", "desc", "sources": {"note", "items": [{"text", "url"}], "asof"}}).
Run from the site root: python3 tools/figure_markup.py"""
import html, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
page = ROOT / 'examples/index.html'
s = page.read_text(encoding='utf-8')
s = s.replace('<nav class="case-index" aria-label="Use cases">', '<nav class="case-index" id="examples-index" aria-label="Use cases">')
# Index order and names, for the previous / all / next row under each case.
order = re.findall(r'<li[^>]*><a href="#([a-z-]+)"><span class="case-index-num">(\d+)</span> ([^<]+)</a></li>', s)
ARROW = '<svg viewBox="0 0 18 12" aria-hidden="true" focusable="false"><path d="M1 6h15M11 1l5 5-5 5"/></svg>'
def case_nav(slug):
    i = [o[0] for o in order].index(slug)
    prev = order[i - 1] if i else None
    nxt = order[i + 1] if i + 1 < len(order) else None
    left = (f'<a class="case-prev" href="#{prev[0]}">{ARROW}<span class="case-nav-num">{prev[1]}</span> {prev[2]}</a>'
            if prev else '<span class="case-prev"></span>')
    right = (f'<a class="case-next" href="#{nxt[0]}"><span class="case-nav-num">{nxt[1]}</span> {nxt[2]}{ARROW}</a>'
             if nxt else '<a class="case-next" href="/about/">About Ruth' + ARROW + '</a>')
    return (f'\n        <div class="case-nav">\n          {left}\n'
            f'          <a class="case-top" href="#examples-index">All use cases</a>\n          {right}\n        </div>')
# How Ruth works here: five short lines per case, shown below its figure.
HOW = json.loads((ROOT / 'tools/how.json').read_text(encoding='utf-8'))
HOW_ROWS = [('goal', 'Goal'), ('data', 'Data'), ('system', 'System'), ('advice', 'Advice'), ('control', 'Control')]
def how_panel(slug):
    rows = HOW[slug]
    def dd(key):
        text = html.escape(rows[key], quote=False)
        # Inside and outside the client: the two halves of the data line.
        return re.sub(r'\b(Inside|Outside):', r'<span class="case-how-k">\1:</span>', text) if key == 'data' else text
    items = ''.join(f'\n            <div><dt>{label}</dt><dd>{dd(key)}</dd></div>' for key, label in HOW_ROWS)
    return (f'\n        <div class="case-how" role="group" aria-labelledby="how-{slug}">\n'
            f'          <h3 class="case-how-title" id="how-{slug}">How Ruth works here</h3>\n'
            f'          <dl>{items}\n          </dl>\n'
            f'        </div>')
for meta in sorted((ROOT / 'figures').glob('*.json')):
    slug = meta.stem
    data = json.loads(meta.read_text(encoding='utf-8'))
    # Who the case is for: the index entry and the section carry it for the filter.
    audience = ' '.join(data.get('for', []))
    s = re.sub(rf'<li[^>]*>(<a href="#{re.escape(slug)}">)', rf'<li data-for="{audience}">\1', s)
    s = re.sub(rf'<section class="case" id="{re.escape(slug)}"(?: data-for="[^"]*")?', f'<section class="case" id="{slug}" data-for="{audience}"', s)
    title, desc = html.escape(data['title'], quote=False), html.escape(data['desc'], quote=False)
    src = data.get('sources')
    sources = ''
    if src:
        e = lambda x: html.escape(x, quote=False)
        items = ''.join(
            f'\n                <li>{e(i["text"])}' + (f' <a href="{html.escape(i["url"])}" rel="noopener">Source</a>' if i.get('url') else '') + '</li>'
            for i in src['items'])
        note = f'\n              <p>{e(src["note"])}</p>' if src.get('note') else ''
        sources = (f'\n          <details class="fig-sources">\n'
                   f'            <summary>Sources and assumptions</summary>\n'
                   f'            <div class="fig-sources-body">{note}\n'
                   f'              <ul>{items}\n              </ul>\n'
                   f'              <p class="fig-sources-asof">As of {e(src["asof"])}. Illustrative figures; not legal advice.</p>\n'
                   f'            </div>\n'
                   f'          </details>')
    fig = (f'<figure class="case-figure" data-figure="{slug}">\n'
           f'          <div class="fig-plate"><svg class="fig-art" role="img" aria-labelledby="fig-{slug}-title fig-{slug}-desc" xmlns="http://www.w3.org/2000/svg"></svg></div>\n'
           f'          <figcaption>\n'
           f'            <p class="fig-title" id="fig-{slug}-title">{title}</p>\n'
           f'            <p class="fig-desc" id="fig-{slug}-desc">{desc}</p>\n'
           f'            <ol class="fig-steps" aria-label="Steps"></ol>\n'
           f'          </figcaption>{sources}\n'
           f'        </figure>')
    sec = re.search(rf'(<section class="case" id="{re.escape(slug)}".*?)(\n      </div>\n    </section>)', s, re.S)
    if not sec:
        raise SystemExit(f'no case section for {slug}')
    body = re.sub(r'\n        <figure class="case-figure".*?</figure>', '', sec.group(1), flags=re.S)
    body = re.sub(r'\n        <div class="case-how".*?\n        </div>', '', body, flags=re.S)
    body = re.sub(r'\n        <div class="case-nav">.*?\n        </div>', '', body, flags=re.S)
    s = s[:sec.start()] + body + '\n        ' + fig + how_panel(slug) + case_nav(slug) + sec.group(2) + s[sec.end():]
page.write_text(s, encoding='utf-8')
print('figures:', len(re.findall(r'data-figure=', s)))
