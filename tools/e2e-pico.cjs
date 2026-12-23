/**
 * Plays the PICO build the way the PICO app does: files from a plain
 * http://localhost server and no internet at all. Runs inside IWER, an emulated
 * headset in this browser. It is not PICO's own emulator.
 *
 *   npm run build:pico && CHROMIUM=/path/to/chromium npm run test:pico
 *
 * Runs four parts at once; add their names to run only those: panel keys pad hands.
 */
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, join, normalize } = require('node:path');

const [dir = 'dist-pico', outDir = '.', ...only] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary' };

(async () => {
  const server = createServer(async (q, r) => {
    const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
    try {
      const body = await readFile(join(dir, path === '/' ? 'index.html' : path));
      r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? (path === '/' ? 'text/html' : 'application/octet-stream') });
      r.end(body);
    } catch {
      r.writeHead(404);
      r.end();
    }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://localhost:${server.address().port}/`;

  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let failed = false;

  const run = async (name, body) => {
    const errs = [], outside = new Set();
    const page = await b.newPage({ viewport: { width: 480, height: 300 } });
    const ok = (what) => console.log(`ok   ${name}: ${what}`);
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' || /failed to load/i.test(m.text())) errs.push(m.text()); });
    await page.route('**/*', (route) => {
      const u = route.request().url();
      if (u.startsWith(base) || !u.startsWith('http')) return route.continue();
      outside.add(u);
      return route.abort();
    });
    // software rendering can drop to 1 or 2 frames a second, and the game's clock slows with it
    const until = async (what, pred, ms = 240000) => {
      const t0 = Date.now();
      for (;;) {
        const s = await page.evaluate(() => window.__shadowfolk.state());
        if (pred(s)) { ok(what); return s; }
        if (Date.now() - t0 > ms) throw new Error(`timed out: ${what}; last ${JSON.stringify(s)}`);
        await page.waitForTimeout(100);
      }
    };
    const check = (pass, what) => { if (!pass) throw new Error(what); ok(what); };
    /** Start a headset session, with no hands and no controllers yet. */
    const enter = async () => {
      await page.goto(base + '?pico&iwer=pico');
      await page.waitForFunction(() => !!window.__shadowfolk && !!window.__iwer);
      await page.evaluate(() => {
        window.__iwer.primaryInputMode = 'controller';
        for (const c of Object.values(window.__iwer.controllers)) c.connected = false;
        window.__shadowfolk.reset();
      });
      await page.getByRole('button', { name: 'Enter Shadowfolk' }).click();
      await until('Enter starts the headset session', (s) => s.xr);
    };
    try {
      await body({ page, until, check, enter });
      check(outside.size === 0, `nothing was loaded from the internet${outside.size ? `: ${[...outside]}` : ''}`);
      if (errs.length) throw new Error('errors:\n' + errs.slice(0, 10).join('\n'));
    } catch (e) {
      failed = true;
      console.log(`FAIL ${name}: ${e.message}`);
      await page.screenshot({ path: `${outDir}/pico-fail-${name}.png` }).catch(() => {});
    }
    await page.close();
  };

  const parts = {
    // the flat panel of the PICO app: Enter hands over to PICO Browser
    panel: async ({ page, until, check }) => {
      await page.addInitScript(() => { window.ShadowfolkApp = { opened: 0, openBrowser() { this.opened++; } }; });
      await page.goto(base + '?pico&app');
      await page.waitForFunction(() => !!window.__shadowfolk);
      check(await page.locator('#pico-help').isVisible(), 'the page explains hands, controller and keyboard');
      check((await page.getByText('Open on Meta Quest').count()) === 0, 'no Quest link on PICO');
      await page.screenshot({ path: `${outDir}/pico-panel.png` });
      await page.getByRole('button', { name: 'Enter Shadowfolk' }).click();
      check((await page.evaluate(() => window.ShadowfolkApp.opened)) === 1, 'Enter opens PICO Browser');
      await page.evaluate(() => window.__shadowfolk.reset());
      await page.keyboard.press('1');
      await until('key 1 brings an open hand on the flat page too', (s) => s.puppet === 'moth' && s.hands === 1);
    },
    keys: async ({ page, until, enter }) => {
      await enter();
      await until('with no hands, a hint says what to do', (s) => s.hint.startsWith('No hands'));
      await page.keyboard.press('1');
      await until('key 1 passes the intro', (s) => s.state === 'level' && s.level === 'moth');
      await until('the open hand wakes the starfish', (s) => s.found.includes('moth'));
      await page.keyboard.press('0');
      await until('key 0 puts the puppet hands away', (s) => s.puppet === null && s.hands === 0);
    },
    pad: async ({ page, until, enter }) => {
      await enter();
      const click = async (id) => {
        const set = (v) => page.evaluate(([id, v]) => window.__iwer.controllers.right.updateButtonValue(id, v), [id, v]);
        await set(1);
        await page.waitForTimeout(500);
        await set(0);
        await page.waitForTimeout(500);
      };
      await page.evaluate(() => { window.__iwer.controllers.right.connected = true; });
      await page.waitForTimeout(1000);
      await click('trigger');
      await until('the trigger brings an open hand', (s) => s.puppet === 'moth');
      await click('a-button');
      await until('A begins the story', (s) => s.state === 'level' && s.level === 'moth');
      await click('a-button');
      await until('A skips to the hare', (s) => s.level === 'hare');
      await click('trigger');
      await until('the trigger changes to the hare shape', (s) => s.puppet === 'hare');
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${outDir}/pico-controller.png` });
      await until('which wakes the hare', (s) => s.found.includes('hare'));
      await click('squeeze');
      await until('the grip steps back', (s) => s.puppet === 'moth');
    },
    // tracked hands, as the headset or a webcam would give them
    hands: async ({ page, until, enter }) => {
      await enter();
      const hand = (z) =>
        page.evaluate((z) => {
          const d = window.__iwer, h = d.hands.right;
          d.primaryInputMode = 'hand';
          h.connected = true;
          h.poseId = 'default';
          h.position.set(d.position.x + 0.05, d.position.y - 0.12, d.position.z + z);
          h.quaternion.set(Math.SQRT1_2, 0, 0, Math.SQRT1_2); // fingers up
        }, z);
      await hand(-2);
      await until('a tracked hand is read, with no puppet and no hint', (s) => s.hands === 1 && s.puppet === null && s.hint === '');
      await until('a hand placed past the paper still casts a shadow, and passes the intro', (s) => s.state === 'level');
      await page.screenshot({ path: `${outDir}/pico-hands.png` });
    },
  };
  await Promise.all(Object.entries(parts).filter(([n]) => !only.length || only.includes(n)).map(([n, body]) => run(n, body)));
  await b.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();
