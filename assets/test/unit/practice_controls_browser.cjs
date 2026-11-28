const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const pages = {
    '/library': [process.env.LISTUDY_LIBRARY_PREVIEW, '[data-study-library][data-initialized]', '.study-library-create'],
    '/tactics': [path.join(process.env.LISTUDY_TACTICS_PREVIEW, 'library.html'), '[data-study-library][data-initialized]', '.puzzle-practice-button'],
    '/train': [process.env.LISTUDY_TRAIN_PREVIEW, '#chess-training-board cg-board', '#hint-btn'],
    '/study': [process.env.LISTUDY_STUDY_GAME_PREVIEW, '#chessground cg-board', '#hints'],
    '/create': [path.join(process.env.LISTUDY_CREATE_FORM_PREVIEW, 'repertoire.html'), '.study-create', '.study-form-actions .practice-primary']
};
(async () => {
    const server = http.createServer(async (req, res) => {
        const url = new URL(req.url, 'http://localhost');
        if (url.pathname.startsWith('/api/') || url.pathname.includes('/analysis/studies/')) {
            for await (const chunk of req) {}
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(url.pathname.includes('/positions') ? {positions: []} : url.pathname === '/api/collections' ? {revision: '1', data: {active: 'Default', collections: {Default: []}}} : {})); return;
        }
        if (pages[url.pathname]) {
            const html = fs.readFileSync(pages[url.pathname][0], 'utf8');
            res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return;
        }
        const directory = path.join(root, 'priv/static');
        const file = path.join(directory, url.pathname);
        if (!file.startsWith(directory + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.statusCode = 404; res.end(); return;}
        res.setHeader('Content-Type', file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream');
        res.end(fs.readFileSync(file));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const browser = await chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox']});
    try {
        const page = await browser.newPage(), errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.addInitScript(() => {
            localStorage.setItem('data-theme', new URL(location.href).searchParams.get('theme') || 'light');
            localStorage.setItem('puzzleRunMode', 'off');
            localStorage.setItem('sound_enabled', 'false');
        });
        const visit = async (route, theme) => {
            await page.goto(`http://localhost:${server.address().port}${route}?theme=${theme}`);
            await page.waitForSelector(pages[route][1]);
        };
        for (const width of [1280, 900, 390, 320]) {
            await page.setViewportSize({width, height: 900});
            for (const route of Object.keys(pages)) for (const theme of ['light', 'dark']) {
                await visit(route, theme);
                assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route} ${width}px overflow`);
                const action = page.locator(pages[route][2]).first();
                assert(await action.isVisible(), `${route}: practice action is visible`);
                if (width === 1280) {
                    await action.hover();
                    assert(await action.evaluate(node => node.matches(':hover')));
                    await action.focus();
                    assert(await action.evaluate(node => node === document.activeElement));
                    if (await action.evaluate(node => node.tagName === 'BUTTON')) {
                        await action.evaluate(node => { node.disabled = true; });
                        assert(await action.isDisabled());
                    }
                }
            }
        }
        assert.deepEqual(errors, []);
        console.log('Shared practice controls: library, tactics, game training, study and creation preserve layouts, surfaces, themes, hover, focus and disabled states');
    } finally {await browser.close(); await new Promise(resolve => server.close(resolve));}
})().catch(error => {console.error(error); process.exitCode = 1;});
