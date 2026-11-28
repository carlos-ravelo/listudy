const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../..');
const current = process.env.LISTUDY_LIBRARY_PREVIEW;
(async () => {
    const server = http.createServer((req, res) => {
        const url = new URL(req.url, 'http://localhost');
        if (url.pathname.startsWith('/api/')) {
            res.setHeader('Content-Type', 'application/json'); res.end('{}'); return;
        }
        if (url.pathname === '/en/studies') {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            const html = fs.readFileSync(current, 'utf8');
            res.end(html); return;
        }
        const file = path.join(root, 'priv/static', url.pathname);
        if (!file.startsWith(root + '/priv/static/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.statusCode = 404; res.end(); return; }
        res.setHeader('Content-Type', file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        res.end(fs.readFileSync(file));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
    const errors = [];
    try {
        const page = await browser.newPage();
        page.on('pageerror', error => errors.push(error.message));
        const origin = `http://127.0.0.1:${server.address().port}`;
        const visit = async () => {
            await page.goto(origin + '/en/studies');
            await page.waitForSelector('[data-study-library][data-initialized="true"]');
        };
        for (const width of [1280, 900, 390, 320]) {
            await page.setViewportSize({ width, height: 900 });
            for (const theme of ['light', 'dark']) {
                await visit();
                await page.evaluate(value => localStorage.setItem('data-theme', value), theme);
                await visit();
                assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
                await page.screenshot({ path: `/tmp/listudy-bootstrap-library-${width}-${theme}.png`, fullPage: true });
            }
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        await visit();
        const scripts = await page.locator('script[src]').evaluateAll(nodes => nodes.map(node => node.src));
        assert(scripts.some(src => src.includes('/js/bootstrap_ui.js')));
        assert(!scripts.some(src => src.endsWith('/js/app.js')));
        const manage = page.locator('.study-library-manage');
        await manage.locator('summary').click();
        assert.equal(await manage.locator('summary').getAttribute('aria-expanded'), 'true');
        await page.keyboard.press('Escape');
        assert.equal(await manage.getAttribute('open'), null);
        assert(await manage.locator('summary').evaluate(node => node === document.activeElement));
        await page.keyboard.press('ArrowDown');
        assert(await page.locator('[data-library-organize]').evaluate(node => node === document.activeElement));
        await page.keyboard.press('Escape');
        assert.equal(await manage.getAttribute('open'), null);
        await manage.locator('summary').click();
        await page.locator('h1').click();
        assert.equal(await manage.getAttribute('open'), null);
        await manage.locator('summary').click();
        await page.locator('[data-library-manage-groups]').click();
        const dialog = page.locator('[data-library-groups-dialog]');
        assert.equal(await dialog.getAttribute('aria-modal'), 'true');
        assert.equal(await page.locator('.modal[aria-modal="true"]').count(), 1);
        for (let i = 0; i < 10; i++) {
            await page.keyboard.press('Tab');
            assert(await dialog.evaluate(node => node.contains(document.activeElement)));
        }
        await page.screenshot({ path: '/tmp/listudy-bootstrap-library-groups.png' });
        for (const width of [1280, 900, 390, 320]) {
            await page.setViewportSize({ width, height: 900 });
            for (const theme of ['light', 'dark']) {
                await page.evaluate(value => {
                    document.documentElement.dataset.theme = value;
                    document.documentElement.dataset.bsTheme = value;
                }, theme);
                const controls = await dialog.evaluate(node => {
                    const input = node.querySelector('.form-control');
                    const button = node.querySelector('button[type="submit"]');
                    const panel = node.querySelector('.modal-content').getBoundingClientRect();
                    return {
                        inputHeight: input.getBoundingClientRect().height,
                        buttonHeight: button.getBoundingClientRect().height,
                        sizing: getComputedStyle(input).boxSizing,
                        left: panel.left, right: panel.right,
                        overflow: node.scrollWidth > innerWidth,
                        inputColor: getComputedStyle(input).color,
                        inputBackground: getComputedStyle(input).backgroundColor
                    };
                });
                assert.equal(controls.inputHeight, 44, `${width}px ${theme}: normalized field height`);
                assert.equal(controls.buttonHeight, 44, `${width}px ${theme}: normalized action height`);
                assert.equal(controls.sizing, 'border-box');
                assert(controls.left >= 0 && controls.right <= width && !controls.overflow);
                assert.notEqual(controls.inputColor, controls.inputBackground);
                await page.screenshot({ path: `/tmp/listudy-bootstrap-library-controls-${width}-${theme}.png` });
            }
        }
        await page.keyboard.press('Escape');
        assert(await dialog.isHidden());
        assert(await manage.locator('summary').evaluate(node => node === document.activeElement));
        assert.deepEqual(errors, []);
        console.log('Library Bootstrap layout, normalized controls, themes, dropdown dismissal and focus passed');
    } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
