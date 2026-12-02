"""Public documents and navigation, served as plain files like GitHub Pages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import re
import unittest

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ROUTES = [('About', '/about/'), ('Use cases', '/examples/'), ('Team', '/team/')]


class PagesHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def send_error(self, code, message=None, explain=None):
        custom = ROOT / '404.html'
        if code != 404 or not custom.is_file():
            return super().send_error(code, message, explain)
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.end_headers()
        self.wfile.write(custom.read_bytes())


class Pages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(PagesHandler, directory=ROOT))
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        cls.origin = f'http://127.0.0.1:{server.server_port}'
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(channel='chrome')
        cls.addClassCleanup(cls.browser.close)

    def visit(self, route, status, *, js=False):
        page = self.browser.new_page(java_script_enabled=js, reduced_motion='reduce')
        self.addCleanup(page.close)
        url = self.origin + route
        self.assertEqual(page.goto(url).status, status)
        self.assertEqual(page.url, url)
        return page

    def assert_navigation(self, page, *, home=False):
        navigation = page.get_by_role('navigation', name='Site', exact=True)
        links = navigation.get_by_role('link')
        self.assertEqual([(a.inner_text(), a.get_attribute('href')) for a in links.all()], ROUTES)
        brand = page.get_by_role('banner').get_by_role('link', name='Ruth', exact=True)
        if home:
            self.assertEqual(brand.count(), 0)
        else:
            self.assertEqual(brand.get_attribute('href'), '/')
            self.assertEqual(brand.locator('svg').count(), 1)
        for width in (320, 390, 768, 1440):
            with self.subTest(width=width):
                page.set_viewport_size({'width': width, 'height': 900})
                right = navigation.bounding_box()
                self.assertLessEqual(right['x'] + right['width'], width + 1)
                if home:
                    continue
                left = brand.bounding_box()
                self.assertGreaterEqual(left['x'], 0)
                self.assertLess(left['x'] + left['width'], right['x'])

    def test_nested_missing_page_uses_reading_edition_and_recovers(self):
        page = self.visit('/no/such/citation/', 404)
        self.assertIn('reading-edition', page.locator('body').get_attribute('class'))
        self.assertIn('Citation not found', page.get_by_role('heading', level=1).inner_text())
        self.assert_navigation(page)
        self.assertEqual(page.get_by_role('main').get_by_role('link', name='Return to Ruth’s homepage').get_attribute('href'), '/')

    def test_missing_volume_is_static_with_reduced_motion(self):
        page = self.visit('/no/such/volume/', 404)
        art = page.locator('main svg[aria-hidden="true"]')
        self.assertEqual(art.count(), 1)
        self.assertEqual(art.locator('text').all_text_contents().count('404'), 1)
        self.assertEqual(art.evaluate('(svg) => svg.getAnimations({subtree:true}).length'), 0)

    def test_missing_volume_opens_once(self):
        page = self.browser.new_page(reduced_motion='no-preference')
        self.addCleanup(page.close)
        self.assertEqual(page.goto(self.origin + '/no/such/volume/', wait_until='domcontentloaded').status, 404)
        frames = page.locator('main svg').evaluate('''svg => {
          const animations = svg.getAnimations({subtree: true});
          const left = svg.querySelector('.left'), right = svg.querySelector('.right');
          const scale = svg.getBoundingClientRect().width / 240;
          const gap = () => Math.round(((right.getBoundingClientRect().left - left.getBoundingClientRect().right) / scale) * 100) / 100;
          const snapshot = time => {
            for (const a of animations) { a.pause(); a.currentTime = time; }
            return [gap(), Number(getComputedStyle(svg.querySelector('.ghost')).opacity)];
          };
          return { frames: [0, 650, 1310, 2620].map(snapshot),
                   iterations: animations.map(a => a.effect.getTiming().iterations) };
        }''')
        start, moving, final, later = frames['frames']
        self.assertEqual(start, [0, 0])
        self.assertLess(start[0], moving[0])
        self.assertLess(moving[0], final[0])
        self.assertAlmostEqual(final[0], 46, delta=0.1)
        self.assertEqual(final[1], 1)
        self.assertEqual(later, final)
        self.assertEqual(frames['iterations'], [1, 1, 1])

    def test_all_pages_share_wordmark_favicon_and_og_metadata(self):
        for route in ('/', '/about/', '/examples/', '/team/', '/privacy/'):
            with self.subTest(route=route):
                page = self.visit(route, 200)
                self.assertTrue(page.evaluate("document.querySelector('link[rel~=icon]')?.href.startsWith('data:image/svg+xml')"))
                self.assertTrue(page.evaluate("!!document.querySelector('meta[property=\"og:image\"]')?.content"))
                self.assertTrue(page.evaluate("!!document.querySelector('meta[name=\"description\"]')?.content"))
                self.assertEqual(page.locator('meta[name="robots"]').count(), 0)
        page404 = self.visit('/no/such/page/', 404)
        self.assertEqual(page404.locator('meta[name="robots"]').get_attribute('content'), 'noindex,nofollow')

    def test_robots_and_sitemap_present_for_launch(self):
        robots = self.visit('/robots.txt', 200)
        self.assertIn('Sitemap: https://ruth.codes/sitemap.xml', robots.locator('body').inner_text())
        sitemap = (ROOT / 'sitemap.xml').read_text(encoding='utf-8')
        for loc in ('https://ruth.codes/', 'https://ruth.codes/about/', 'https://ruth.codes/examples/', 'https://ruth.codes/team/', 'https://ruth.codes/privacy/'):
            self.assertIn(f'<loc>{loc}</loc>', sitemap)

    def test_about_print_follows_reader_color_scheme_and_edition_toggle(self):
        page = self.visit('/about/', 200, js=True)
        self.assertEqual(
            page.get_by_role('heading', level=1).inner_text().strip(),
            'We build the legal systems that consequential decisions run on.',
        )
        self.assertEqual(page.locator('p.folio').first.text_content().strip(), 'About Ruth')
        self.assertEqual(page.locator('.operations .op-item').count(), 4)
        for mode, token in [('light', 'about-justitia-day'), ('dark', 'about-justitia-night')]:
            with self.subTest(mode=mode):
                page.emulate_media(color_scheme=mode)
                page.wait_for_function('''token => {
                  const image = document.querySelector('main picture img');
                  return image.complete && image.naturalWidth > 0 && image.currentSrc.includes(token);
                }''', arg=token)

    def test_about_examples_read_as_a_list_without_javascript(self):
        page = self.visit('/about/', 200)
        slides = page.locator('[data-examples] .example-slide')
        self.assertGreaterEqual(slides.count(), 5)
        for i in range(slides.count()):
            self.assertTrue(slides.nth(i).is_visible())
            self.assertTrue(slides.nth(i).locator('.example-topic').inner_text().strip())
        self.assertEqual(page.locator('.examples-index').count(), 0)

    def test_about_examples_reduced_motion_is_manual_and_accessible(self):
        page = self.visit('/about/', 200, js=True)
        root = page.locator('[data-examples]')
        page.wait_for_function("document.querySelector('[data-examples]').classList.contains('is-live')")
        slides = root.locator('.example-slide')
        count = slides.count()
        buttons = root.get_by_role('group', name='Choose an example').get_by_role('button')
        self.assertEqual(buttons.count(), count)
        self.assertEqual(root.get_attribute('data-run'), 'off')
        first_text = slides.nth(0).locator('.example-text').inner_text()
        self.assertEqual(root.locator('.example-slide:not([inert])').count(), 1)
        buttons.nth(2).click()
        self.assertEqual(buttons.nth(2).get_attribute('aria-current'), 'true')
        visible = root.locator('.example-slide:not([inert])')
        self.assertEqual(visible.count(), 1)
        self.assertEqual(visible.get_attribute('aria-label'), f'3 of {count}')
        page.keyboard.press('ArrowRight')
        self.assertEqual(buttons.nth(3).get_attribute('aria-current'), 'true')
        self.assertTrue(buttons.nth(3).evaluate('b => b === document.activeElement'))
        page.keyboard.press('Home')
        self.assertEqual(root.locator('.example-slide:not([inert]) .example-text').inner_text(), first_text)
        # Spoken text stays whole; the animated word copy is hidden from assistive technology.
        self.assertEqual(slides.nth(0).locator('.example-words').get_attribute('aria-hidden'), 'true')
        self.assertEqual(root.locator('[data-examples-stage]').get_attribute('aria-live'), 'polite')
        for width in (320, 390, 768, 1440):
            with self.subTest(width=width):
                page.set_viewport_size({'width': width, 'height': 900})
                self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), width)
                # Narrow screens scroll the index sideways; wide screens fit every entry.
                rail = width < 54 * 16
                for i in range(count):
                    box = buttons.nth(i).bounding_box()
                    self.assertGreaterEqual(box['height'], 24)
                    self.assertGreaterEqual(box['width'], 24)
                    if not rail:
                        self.assertLessEqual(box['x'] + box['width'], width + 0.5)
                index = root.locator('.examples-index').bounding_box()
                self.assertAlmostEqual(index['x'], 0 if rail else root.bounding_box()['x'], delta=0.5)
                self.assertLessEqual(index['x'] + index['width'], width + 0.5)
        # On a phone the index is a labelled rail that brings the chosen entry into view.
        page.set_viewport_size({'width': 390, 'height': 844})
        self.assertTrue(buttons.nth(count - 1).locator('.seg-label').is_visible())
        buttons.nth(0).focus()
        page.keyboard.press('End')
        page.wait_for_function('''() => { const b = document.querySelectorAll('.examples-seg');
            const r = b[b.length - 1].getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }''')
        self.assertEqual(root.locator('.examples-numeral').get_attribute('data-total'), f'{count:02d}')

    def test_about_examples_rotate_hold_and_stop_on_choice(self):
        page = self.browser.new_page(reduced_motion='no-preference', viewport={'width': 1280, 'height': 800})
        self.addCleanup(page.close)
        page.add_init_script("document.addEventListener('DOMContentLoaded', () => "
                             "document.querySelector('[data-examples]')?.style.setProperty('--dwell', '600ms'))")
        page.goto(self.origin + '/about/')
        root = page.locator('[data-examples]')
        current = "() => [...document.querySelectorAll('.examples-seg')].findIndex(b => b.getAttribute('aria-current') === 'true')"
        page.wait_for_timeout(1500)
        self.assertEqual(page.evaluate(current), 0, 'does not rotate while off screen')
        root.scroll_into_view_if_needed()
        page.mouse.move(5, 5)
        page.wait_for_function(f'({current})() >= 1', timeout=5000)
        self.assertEqual(root.get_attribute('data-run'), 'on')
        self.assertEqual(root.locator('[data-examples-stage]').get_attribute('aria-live'), 'off')
        root.locator('.examples-stage').hover()
        self.assertEqual(root.get_attribute('data-run'), 'hold')
        held = page.evaluate(current)
        page.wait_for_timeout(1200)
        self.assertEqual(page.evaluate(current), held)
        page.mouse.move(5, 5)
        page.wait_for_function(f'({current})() !== {held}', timeout=5000)
        self.assertEqual(root.locator('button').filter(has_text=re.compile('pause|play', re.I)).count(), 0)
        root.locator('.examples-seg').nth(4).click()
        page.mouse.move(5, 5)
        self.assertEqual(root.get_attribute('data-run'), 'off')
        self.assertEqual(page.evaluate(current), 4)
        page.wait_for_timeout(1500)
        self.assertEqual(page.evaluate(current), 4, 'a manual choice stops rotation for good')

    def test_team_has_balanced_three_paragraph_bios_and_framed_portraits(self):
        page = self.visit('/team/', 200)
        self.assertEqual(page.locator('.team-thesis').count(), 1)
        self.assertEqual(page.locator('.team-joining').count(), 1)
        for name, home in [('Jonas Hertner', 'https://jonashertner.com/'),
                           ('Joel Niklaus', 'https://niklaus.ai/')]:
            section = page.locator('section.founder').filter(has=page.get_by_role('heading', name=name))
            self.assertEqual(section.locator('.bio > p').count(), 3)
            self.assertTrue(section.locator('.bio > p').first.inner_text().startswith(f'{name} is '))
            self.assertEqual(section.locator('h2 a').get_attribute('href'), home)
            img = section.locator('.founder-plate img')
            self.assertTrue(img.evaluate('i => i.complete && i.naturalWidth === 288'))
            box = img.bounding_box()
            self.assertAlmostEqual(box['width'] / box['height'], 0.8, delta=0.03)

    def test_colophon_waitlist_present_on_about_and_team(self):
        for route in ('/about/', '/team/'):
            with self.subTest(route=route):
                page = self.visit(route, 200, js=True)
                self.assertEqual(page.locator('[data-inline-waitlist] input[type="email"]').count(), 1)
                privacy = page.locator('.site-colophon .colophon-links a[href="/privacy/"]')
                self.assertEqual(privacy.count(), 1)
                self.assertGreaterEqual(privacy.bounding_box()['height'], 44)
                self.assertEqual(page.locator('.site-colophon a[href="/imprint/"]').count(), 0)

    FIGURES = tuple(sorted(('insolvency-claims', 'sanctions', 'derivatives', 'recalls', 'telecoms', 'cyber-exposure',
                           'merger-control', 'humanitarian-aid', 'demurrage', 'trade-finance', 'disputes',
                           'governance', 'shareholders', 'covenants', 'force-majeure', 'succession', 'royalties',
                           'outsourcing')))

    def test_examples_page_lists_every_case_without_javascript(self):
        page = self.visit('/examples/', 200)
        self.assert_navigation(page)
        current = page.locator('[aria-current="page"]')
        self.assertEqual(current.count(), 1)
        self.assertEqual(current.get_attribute('href'), '/examples/')
        cases = page.locator('section.case')
        self.assertEqual(cases.count(), len(self.FIGURES))
        self.assertEqual(sorted(c.get_attribute('id') for c in cases.all()), list(self.FIGURES))
        anchors = [a.get_attribute('href') for a in page.locator('.case-index a').all()]
        self.assertEqual(anchors, ['#' + c.get_attribute('id') for c in cases.all()])
        about = self.visit('/about/', 200)
        self.assertEqual(about.locator('.examples a[href="/examples/"]').count(), 1)
        for slug in self.FIGURES:
            with self.subTest(slug=slug):
                fig = page.locator(f'[data-figure="{slug}"]')
                self.assertTrue(fig.locator('.fig-desc').is_visible())
                self.assertFalse(fig.locator('.fig-plate').is_visible())
                self.assertGreater(len(fig.locator('.fig-desc').inner_text()), 120)
                self.assertNotIn('preparation', fig.locator('.fig-title').inner_text())
        self.assertNotIn('\u2014', page.locator('main').inner_text())

    def test_examples_figures_settle_and_step_with_reduced_motion(self):
        # ?all keeps every case on one page, as without JavaScript.
        page = self.visit('/examples/?all', 200, js=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.reload()
        figures = page.locator('[data-figure]')
        self.assertEqual(sorted(f.get_attribute('data-figure') for f in figures.all()), list(self.FIGURES))
        for width in (320, 390, 768, 1440):
            with self.subTest(width=width):
                page.set_viewport_size({'width': width, 'height': 900})
                page.wait_for_timeout(150)
                self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), width)
                for fig in figures.all():
                    svg = fig.locator('svg.fig-art')
                    view = float(svg.get_attribute('viewBox').split()[2])
                    self.assertAlmostEqual(view, svg.bounding_box()['width'], delta=1.5)
                    self.assertGreater(svg.locator('text').count(), 6)
        for fig in figures.all():
            steps = fig.locator('.fig-steps button')
            self.assertEqual(steps.count(), 5)
            self.assertEqual(fig.get_attribute('data-state'), 'done')
            self.assertEqual(steps.nth(4).get_attribute('aria-current'), 'step')
            first = fig.locator('svg.fig-art').inner_html()
            steps.nth(1).click()
            self.assertEqual(steps.nth(1).get_attribute('aria-current'), 'step')
            self.assertEqual(steps.nth(4).get_attribute('aria-current'), None)
            self.assertNotEqual(fig.locator('svg.fig-art').inner_html(), first)
            label = fig.locator('svg.fig-art').get_attribute('aria-labelledby').split()
            self.assertTrue(all(page.locator('#' + i).count() == 1 for i in label))
        self.assertEqual(errors, [])

    SIZES = ((320, 640), (360, 740), (390, 844), (430, 932), (600, 900), (669, 900), (768, 1024), (960, 720), (1024, 768),
             (1280, 800), (1440, 900), (1920, 1080), (844, 390))

    LAYOUT_JS = """() => {
      const out = [];
      document.querySelectorAll('[data-figure]').forEach(fig => {
        const svg = fig.querySelector('svg.fig-art');
        const box = svg.getBoundingClientRect();
        const texts = [...svg.querySelectorAll('text')].filter(t => {
          if (!t.textContent.trim() || t.closest('.fig-markers')) return false;
          for (let n = t; n && n !== svg; n = n.parentNode) {
            const cs = getComputedStyle(n);
            if (cs.display === 'none' || cs.visibility === 'hidden' || +(n.getAttribute('opacity') ?? 1) < .5 || +cs.opacity < .5) return false;
          }
          return true;
        }).map(t => ({ t: t.textContent.trim(), r: t.getBoundingClientRect() }));
        for (const a of texts) {
          if (a.r.left < box.left - 1.5 || a.r.right > box.right + 1.5) out.push(`${fig.dataset.figure}: "${a.t}" leaves the figure`);
        }
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
          const a = texts[i].r, b = texts[j].r;
          const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ix > 2 && iy > 3) out.push(`${fig.dataset.figure}: "${texts[i].t}" overlaps "${texts[j].t}"`);
        }
        if (svg.querySelector('.fig-markers.is-on')) svg.querySelectorAll('.fig-marker-ring').forEach((m, k) => {
          const r = m.getBoundingClientRect();
          if (r.left < box.left - 1.5 || r.right > box.right + 1.5 || r.top < box.top - 1.5 || r.bottom > box.bottom + 1.5)
            out.push(`${fig.dataset.figure}: note ${k + 1} leaves the figure`);
          for (const a of texts) {
            const ix = Math.min(a.r.right, r.right) - Math.max(a.r.left, r.left);
            const iy = Math.min(a.r.bottom, r.bottom) - Math.max(a.r.top, r.top);
            if (ix > 2 && iy > 2) out.push(`${fig.dataset.figure}: note ${k + 1} covers "${a.t}"`);
          }
        });
      });
      return out;
    }"""

    def test_examples_figures_fit_every_screen(self):
        page = self.visit('/examples/?all', 200, js=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.reload()
        page.wait_for_function("document.querySelectorAll('.case-figure.is-live').length === document.querySelectorAll('[data-figure]').length")
        for width, height in self.SIZES:
            with self.subTest(size=f'{width}x{height}'):
                page.set_viewport_size({'width': width, 'height': height})
                page.wait_for_timeout(200)
                self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), width)
                for fig in page.locator('[data-figure]').all():
                    slug = fig.get_attribute('data-figure')
                    svg = fig.locator('svg.fig-art')
                    box = svg.bounding_box()
                    self.assertAlmostEqual(float(svg.get_attribute('viewBox').split()[2]), box['width'], delta=1.5, msg=slug)
                    limit = height if height < 600 else height * .8
                    self.assertLessEqual(box['height'], limit + 1, msg=f'{slug} is taller than the screen allows')
                    for b in fig.locator('.fig-step, .fig-range, .fig-sources summary').all():
                        self.assertGreaterEqual(b.bounding_box()['height'], 24, msg=f'{slug} tap target')
                self.assertEqual(page.evaluate(self.LAYOUT_JS), [])
                self.assertEqual(page.evaluate(self.INDEX_JS), [], msg='index entries overlap or overflow')
        self.assertEqual(errors, [])

    # Every index entry stays inside its own cell, and no two cells overlap.
    INDEX_JS = """() => {
      const out = [];
      const items = [...document.querySelectorAll('.case-index li')];
      const boxes = items.map(li => li.getBoundingClientRect());
      items.forEach((li, i) => {
        const c = boxes[i];
        li.querySelectorAll('.case-thumb, a').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.left < c.left - 1 || r.right > c.right + 1) out.push(`entry ${i + 1} wider than its cell`);
        });
        for (let j = i + 1; j < items.length; j++) {
          const d = boxes[j];
          if (c.left < d.right - 1 && d.left < c.right - 1 && c.top < d.bottom - 1 && d.top < c.bottom - 1)
            out.push(`entries ${i + 1} and ${j + 1} overlap`);
        }
      });
      return out;
    }"""

    def test_examples_every_step_and_what_if_is_legible(self):
        page = self.visit('/examples/?all', 200, js=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.reload()
        page.wait_for_function("document.querySelectorAll('.case-figure.is-live').length === document.querySelectorAll('[data-figure]').length")
        for width, height in ((320, 640), (390, 844), (768, 1024), (1280, 800)):
            page.set_viewport_size({'width': width, 'height': height})
            page.wait_for_timeout(200)
            for i in range(5):
                with self.subTest(width=width, step=i + 1):
                    for fig in page.locator('[data-figure]').all():
                        fig.locator('.fig-step').nth(i).dispatch_event('click')
                    self.assertEqual(page.evaluate(self.LAYOUT_JS), [])
            for end in ('min', 'max'):
                with self.subTest(width=width, what_if=end):
                    for r in page.locator('.fig-range').all():
                        r.fill(r.get_attribute(end))
                    page.wait_for_timeout(500)
                    self.assertEqual(page.evaluate(self.LAYOUT_JS), [])
            for r in page.locator('.fig-control-reset').all():
                r.dispatch_event('click')
        self.assertEqual(errors, [])

    def test_examples_figures_meet_the_scene_contract_and_add_up(self):
        page = self.visit('/examples/?all', 200, js=True)
        report = page.evaluate("""async slugs => {
          const out = {};
          for (const slug of slugs) {
            const mod = await import(`/figures/${slug}.js`);
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            document.body.append(svg);
            const s = mod.default(svg, 900, { maxH: 700 });
            const c = s.control;
            const vals = c ? [c.min, c.value, c.max] : [0];
            const sentences = [...s.steps.map(x => x.say), ...(s.notes ?? []).flatMap(n => [n.title, n.text, n.cite]),
              ...(c ? vals.map(v => c.say(v)) : []), c?.label,
              ...(s.result ? vals.map(v => typeof s.result.label === 'function' ? s.result.label(v) : s.result.label) : [])];
            out[slug] = {
              steps: s.steps.length,
              labels: s.steps.map(x => x.label),
              ordered: s.steps.every((x, i) => x.a < x.b && (i === 0 || x.a === s.steps[i - 1].b)),
              result: !!s.result, control: !!c, notes: (s.notes ?? []).length,
              inRange: (s.notes ?? []).every(n => n.x >= 0 && n.x <= 900 && n.y >= 0 && n.y <= s.H),
              sentences,
              audit: mod.audit ? mod.audit().map(([label, got, want]) => [label, +got, +want]) : null,
              finite: vals.every(v => { try { s.render(s.duration, v); return true; } catch { return false; } }),
            };
            svg.remove();
          }
          return out;
        }""", list(self.FIGURES))
        for slug, r in report.items():
            with self.subTest(slug=slug):
                self.assertEqual(r['steps'], 5)
                self.assertTrue(r['ordered'])
                self.assertTrue(all(0 < len(label) <= 30 for label in r['labels']), r['labels'])
                self.assertTrue(r['result'])
                self.assertTrue(r['control'])
                self.assertGreaterEqual(r['notes'], 2)
                self.assertTrue(r['inRange'])
                self.assertTrue(r['finite'])
                for text in r['sentences']:
                    self.assertTrue(text and text.strip(), 'empty sentence')
                    self.assertNotIn('—', text)
                self.assertIsNotNone(r['audit'], 'audit() missing')
                self.assertGreaterEqual(len(r['audit']), 2)
                for label, got, want in r['audit']:
                    self.assertAlmostEqual(got, want, places=6, msg=label)

    def test_examples_figures_explain_link_and_respond_to_keys(self):
        page = self.browser.new_page(reduced_motion='reduce', viewport={'width': 1280, 'height': 900})
        self.addCleanup(page.close)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(self.origin + '/examples/#covenants-3')
        page.wait_for_function("document.querySelector('[data-figure=covenants]').closest('.case-figure').classList.contains('is-live')")
        fig = page.locator('[data-figure="covenants"]')
        page.wait_for_function("document.querySelector('[data-figure=covenants] .fig-step[aria-current]')")
        self.assertEqual(fig.locator('.fig-step').nth(2).get_attribute('aria-current'), 'step')
        self.assertTrue(fig.locator('.fig-say').inner_text().strip())
        fig.locator('.fig-step').nth(2).focus()
        page.keyboard.press('ArrowRight')
        self.assertEqual(fig.locator('.fig-step').nth(3).get_attribute('aria-current'), 'step')
        self.assertTrue(page.url.endswith('#covenants-4'))
        fig.locator('.fig-step').nth(4).click()
        marker = fig.locator('.fig-marker').first
        marker.click()
        note = fig.locator('.fig-note')
        self.assertTrue(note.is_visible())
        self.assertGreater(len(note.locator('.fig-note-text').inner_text()), 60)
        page.keyboard.press('Escape')
        self.assertFalse(note.is_visible())
        result = fig.locator('.fig-result-num').inner_text()
        rng = fig.locator('.fig-range')
        rng.fill(rng.get_attribute('min') if rng.get_attribute('value') != rng.get_attribute('min') else rng.get_attribute('max'))
        page.wait_for_timeout(500)
        self.assertIn('What if', page.evaluate("getComputedStyle(document.querySelector('[data-figure=covenants] .fig-say'), '::before').content"))
        self.assertNotEqual(fig.locator('.fig-result-num').inner_text(), result)
        fig.locator('.fig-control-reset').click()
        self.assertEqual(fig.locator('.fig-result-num').inner_text(), result)
        thumbs = page.locator('.case-index .case-thumb svg')
        self.assertEqual(thumbs.count(), len(self.FIGURES))
        self.assertEqual(errors, [])

    def test_examples_show_one_case_at_a_time(self):
        page = self.browser.new_page(reduced_motion='reduce', viewport={'width': 1280, 'height': 900})
        self.addCleanup(page.close)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(self.origin + '/examples/')
        page.wait_for_function("document.documentElement.dataset.navReady")
        shown = "[...document.querySelectorAll('section.case')].filter(s => s.offsetHeight).map(s => s.id)"
        order = [a.get_attribute('href')[1:] for a in page.locator('#examples-index a').all()]
        self.assertEqual(page.evaluate(shown), [])
        self.assertTrue(page.locator('#examples-index').is_visible())
        page.locator(f'#examples-index a[href="#{order[3]}"]').click()
        self.assertEqual(page.evaluate(shown), [order[3]])
        self.assertTrue(page.url.endswith('#' + order[3]))
        self.assertEqual(page.evaluate('scrollY'), 0)
        bar = page.get_by_role('navigation', name='Use case', exact=True)
        self.assertTrue(bar.is_visible())
        self.assertEqual(bar.locator('.case-bar-pos').inner_text().strip(), f'04 / {len(order):02d}')
        self.assertIn(page.locator(f'#{order[3]} h2').inner_text(), page.title())
        bar.locator('.case-bar-next').click()
        self.assertEqual(page.evaluate(shown), [order[4]])
        bar.locator('.case-bar-prev').click()
        self.assertEqual(page.evaluate(shown), [order[3]])
        page.go_back()
        self.assertEqual(page.evaluate(shown), [order[4]])
        bar.locator('.case-bar-all').click()
        self.assertEqual(page.evaluate(shown), [])
        self.assertTrue(page.locator('#examples-index').is_visible())
        self.assertEqual(page.evaluate('document.activeElement.getAttribute("href")'), '#' + order[4])
        # The first case has no previous; the last case leads on to About.
        page.goto(self.origin + f'/examples/#{order[-1]}')
        page.wait_for_function("document.documentElement.dataset.navReady")
        self.assertTrue(bar.locator('.case-bar-next').is_hidden() or page.evaluate("getComputedStyle(document.querySelector('.case-bar-next')).visibility") == 'hidden')
        self.assertEqual(page.locator(f'#{order[-1]} .case-nav .case-next').get_attribute('href'), '/about/')
        # An unknown fragment leaves the view alone; ?all shows everything.
        page.goto(self.origin + '/examples/?all')
        page.wait_for_function("document.querySelectorAll('.case-figure.is-live').length === document.querySelectorAll('[data-figure]').length")
        self.assertEqual(len(page.evaluate(shown)), len(order))
        self.assertEqual(page.locator('.case-bar').count(), 0)
        self.assertEqual(errors, [])

    def test_every_case_says_how_ruth_works_here(self):
        # Per case: the decision and whose it is, the data going in, what Ruth's
        # system does with it, what comes out (with the figure's own number),
        # then legal advice and the control the client keeps.
        page_html = (ROOT / 'examples/index.html').read_text(encoding='utf-8')
        slugs = re.findall(r'<section class="case" id="([a-z-]+)"', page_html)
        how = json.loads((ROOT / 'tools/how.json').read_text(encoding='utf-8'))
        self.assertEqual(sorted(k for k in how if k != '_'), sorted(slugs))
        keys = ['decision', 'owner', 'yours', 'outside', 'reads', 'tests', 'watches', 'delivers', 'advice', 'control']
        limits = {'decision': 14, 'owner': 6, 'reads': 18, 'tests': 18, 'watches': 18,
                  'delivers': 36, 'advice': 30, 'control': 26}
        for slug in slugs:
            h = how[slug]
            self.assertEqual(list(h), keys, slug)
            for key in ('yours', 'outside'):
                self.assertTrue(2 <= len(h[key]) <= 4, f'{slug} {key}')
                for item in h[key]:
                    self.assertLessEqual(len(item.split()), 8, f'{slug} {key} {item}')
            for key, cap in limits.items():
                self.assertLessEqual(len(h[key].split()), cap, f'{slug} {key}')
            for text in [v for k in keys for v in (h[k] if isinstance(h[k], list) else [h[k]])]:
                self.assertNotIn('\u2014', text, slug)
                self.assertNotIn("'", text, slug)
            self.assertIn(' Here ', h['delivers'], slug)
            self.assertIn('Ruth', h['advice'], slug)
        labels = ['the decision', 'your data', 'outside data', 'ruth\u2019s system',
                  'what you get', 'legal advice', 'your control']
        for width in (320, 820, 1100, 1440):
            page = self.browser.new_page(reduced_motion='reduce', viewport={'width': width, 'height': 900})
            self.addCleanup(page.close)
            page.goto(self.origin + f'/examples/#{slugs[0]}')
            page.wait_for_function("document.documentElement.dataset.navReady")
            panel = page.locator(f'#{slugs[0]} .case-how')
            self.assertTrue(panel.is_visible(), width)
            self.assertEqual(panel.get_by_role('heading').inner_text().strip().lower(), 'how ruth works here')
            self.assertEqual([t.strip().lower() for t in panel.locator('.how-label').all_inner_texts()], labels)
            self.assertEqual([t.strip().lower() for t in panel.locator('dt').all_inner_texts()],
                             ['ai reads', 'rules test', 'agents watch'])
            self.assertTrue(panel.locator('.how-owner').inner_text().lower().startswith('decided by'))
            # Every panel fits, and the flow reads in order: data, system, result.
            bad = page.evaluate("""s => [...document.querySelectorAll('section.case .case-how')].filter(p => {
                const c = p.closest('section.case'); c.classList.add('is-current');
                const [d, sys, out] = ['.how-data', '.how-system', '.how-out'].map(q => p.querySelector(q).getBoundingClientRect());
                const wide = innerWidth > 1024;
                const ok = p.scrollWidth <= p.clientWidth + 1 && p.getBoundingClientRect().right <= innerWidth + 1
                  && [...p.querySelectorAll('*')].every(e => e.getBoundingClientRect().right <= innerWidth + 1)
                  && (wide ? d.right <= sys.left && sys.right <= out.left : d.bottom <= sys.top && sys.bottom <= out.top);
                if (c.id !== s) c.classList.remove('is-current');
                return !ok; }).map(p => p.closest('section.case').id)""", slugs[0])
            self.assertEqual(bad, [], width)

    def test_examples_filter_by_kind_of_organization(self):
        page = self.browser.new_page(reduced_motion='reduce', viewport={'width': 390, 'height': 844}, has_touch=True)
        self.addCleanup(page.close)
        page.goto(self.origin + '/examples/')
        page.wait_for_function("document.documentElement.dataset.navReady")
        group = page.get_by_role('group', name='Show use cases for')
        buttons = group.get_by_role('button')
        self.assertEqual(buttons.count(), 7)
        self.assertEqual(group.locator('[aria-pressed="true"]').inner_text().strip().lower(), 'all')
        audiences = {}
        for path in sorted((ROOT / 'figures').glob('*.json')):
            for who in json.loads(path.read_text())['for']:
                audiences.setdefault(who, set()).add(path.stem)
        for b in buttons.all()[1:]:
            who = b.get_attribute('data-for')
            with self.subTest(audience=who):
                self.assertIn(who, audiences)
                b.click()
                self.assertEqual(b.get_attribute('aria-pressed'), 'true')
                visible = {a.get_attribute('href')[1:] for a in page.locator('#examples-index li:not([hidden]) a').all()}
                self.assertEqual(visible, audiences[who])
                self.assertIn(f'for={who}', page.url)
                self.assertIn(f'{len(visible)} of', page.locator('.case-filter-count').inner_text())
                box, row = b.bounding_box(), group.bounding_box()
                self.assertGreaterEqual(box['x'], row['x'] - 1)
                self.assertLessEqual(box['x'] + box['width'], row['x'] + row['width'] + 1)
        self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), 390)
        # Within a filter, previous and next stay inside it, and the last case leads back to the filtered index.
        page.goto(self.origin + '/examples/?for=funds')
        page.wait_for_function("document.documentElement.dataset.navReady")
        funds = [a.get_attribute('href')[1:] for a in page.locator('#examples-index li:not([hidden]) a').all()]
        page.locator(f'#examples-index a[href="#{funds[0]}"]').click()
        self.assertEqual(page.locator('.case-bar-pos').inner_text().strip()[:7], f'01 / {len(funds):02d}')
        self.assertEqual(page.locator('.case-bar-next').get_attribute('href'), '#' + funds[1])
        page.goto(self.origin + f'/examples/?for=funds#{funds[-1]}')
        page.wait_for_function("document.documentElement.dataset.navReady")
        last = page.locator(f'#{funds[-1]} .case-nav .case-next')
        self.assertEqual(last.get_attribute('href'), '#examples-index')
        self.assertIn('funds', last.inner_text().lower())
        # A case outside the filter clears it.
        outside = sorted(set(self.FIGURES) - set(funds))[0]
        page.goto(self.origin + f'/examples/?for=funds#{outside}')
        page.wait_for_function("document.documentElement.dataset.navReady")
        self.assertNotIn('for=funds', page.url)
        self.assertTrue(page.locator('.case-bar-pos').inner_text().strip().endswith(f'/ {len(self.FIGURES):02d}'))

    def test_examples_sources_are_listed_without_javascript(self):
        page = self.visit('/examples/', 200)
        for slug in self.FIGURES:
            with self.subTest(slug=slug):
                details = page.locator(f'[data-figure="{slug}"] details.fig-sources')
                self.assertEqual(details.count(), 1)
                self.assertGreaterEqual(details.locator('li').count(), 2)
                self.assertIn('As of', details.text_content())
                for a in details.locator('a').all():
                    self.assertTrue(a.get_attribute('href').startswith('https://'))

    def test_examples_figure_plays_in_view_and_pauses_offscreen(self):
        page = self.browser.new_page(reduced_motion='no-preference', viewport={'width': 1280, 'height': 900})
        self.addCleanup(page.close)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(self.origin + '/examples/?all')
        fig = page.locator('[data-figure="sanctions"]')
        self.assertNotEqual(fig.get_attribute('data-state'), 'playing')
        fig.scroll_into_view_if_needed()
        page.wait_for_function("document.querySelector('[data-figure=sanctions]').dataset.state === 'playing'", timeout=3000)
        before = fig.locator('svg.fig-art').inner_html()
        page.wait_for_timeout(600)
        self.assertNotEqual(fig.locator('svg.fig-art').inner_html(), before)
        page.evaluate('window.scrollTo(0, 0)')
        page.wait_for_function("document.querySelector('[data-figure=sanctions]').dataset.state === 'paused'", timeout=3000)
        self.assertEqual(errors, [])
