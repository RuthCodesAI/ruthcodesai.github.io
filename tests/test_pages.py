"""Public documents and navigation, served as plain files like GitHub Pages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import re
import unittest

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ROUTES = [('About', '/about/'), ('Team', '/team/')]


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
        for route in ('/', '/about/', '/team/', '/privacy/'):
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
        for loc in ('https://ruth.codes/', 'https://ruth.codes/about/', 'https://ruth.codes/team/', 'https://ruth.codes/privacy/'):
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
