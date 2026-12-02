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
        # Before launch the public site has no menu: the wordmark leads home.
        self.assertEqual(page.get_by_role('navigation', name='Site', exact=True).count(), 0)
        self.assertEqual(page.locator('.menu-toggle, #site-menu').count(), 0)
        brand = page.get_by_role('banner').get_by_role('link', name='Ruth', exact=True)
        if not home:
            self.assertEqual(brand.get_attribute('href'), '/')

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
        for route in ('/', '/privacy/'):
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
        self.assertEqual(re.findall(r'<loc>([^<]+)</loc>', sitemap), ['https://ruth.codes/', 'https://ruth.codes/privacy/'])

    def test_no_menu_but_light_dark_switch_at_every_size(self):
        for route in ('/', '/privacy/'):
            for width, height in ((320, 640), (390, 844), (768, 1024), (1440, 900)):
                with self.subTest(route=route, width=width):
                    page = self.browser.new_page(viewport={'width': width, 'height': height}, reduced_motion='reduce')
                    self.addCleanup(page.close)
                    page.goto(self.origin + route)
                    switch = page.locator('.theme-switch:visible')
                    switch.first.wait_for()
                    self.assertEqual(switch.count(), 1)
                    self.assertEqual(page.locator('.menu-toggle, #site-menu').count(), 0)
                    box = switch.bounding_box()
                    self.assertTrue(0 <= box['x'] and box['x'] + box['width'] <= width, box)
                    before = page.evaluate('document.documentElement.dataset.ruthTheme || ""')
                    switch.click()
                    self.assertNotEqual(page.evaluate('document.documentElement.dataset.ruthTheme || ""'), before)

    def test_private_pages_are_not_public(self):
        # About, Use cases and Team are shown only through the private preview.
        for route in ('/about/', '/examples/', '/team/'):
            with self.subTest(route=route):
                self.visit(route, 404)
        for path in [ROOT / 'index.html', ROOT / 'privacy/index.html', ROOT / '404.html', ROOT / 'site-menu.js', ROOT / 'sitemap.xml']:
            text = path.read_text(encoding='utf-8')
            for route in ('/about/', '/examples/', '/team/', '/figures/'):
                self.assertNotIn(f'"{route}', text, f'{path.name} {route}')
                self.assertNotIn(f"'{route}", text, f'{path.name} {route}')
