import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {chromium} from 'playwright-core';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

async function serve(root) {
  const server = createServer(async (request, response) => {
    try {
      const pathname = new URL(request.url, 'http://localhost').pathname;
      const file = path.join(root, path.extname(pathname) ? pathname : 'index.html');
      const extension = path.extname(file);
      const compress = ['.html','.js','.css','.svg','.json'].includes(extension);
      const content = await readFile(file);
      const body = compress ? gzipSync(content) : content;
      response.writeHead(200, {
        'Content-Type': types[extension] ?? 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        ...(compress ? {'Content-Encoding': 'gzip'} : {}),
      });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return server;
}

async function collect(page) {
  return page.evaluate(() => {
    const entries = performance.getEntriesByType('resource');
    const assetSize = extension => entries
      .filter(entry => new URL(entry.name).pathname.endsWith(extension))
      .reduce((sum, entry) => sum + entry.encodedBodySize, 0);
    const navigation = performance.getEntriesByType('navigation')[0];
    return {
      js: assetSize('.js'),
      css: assetSize('.css'),
      image: assetSize('.webp'),
      requests: entries.length,
      transfer: entries.reduce((sum, entry) => sum + entry.transferSize, navigation.transferSize),
      ttfb: Math.round(navigation.responseStart),
      lcp: Math.round(window.pagePerformance.lcp),
      cls: Number(window.pagePerformance.cls.toFixed(3)),
      longTasks: window.pagePerformance.longTasks,
    };
  });
}

async function measure(browser, server, route, viewport, warm) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: viewport.width < 700 ? 1.5 : 1,
    isMobile: viewport.width < 700,
    hasTouch: viewport.width < 700,
  });
  try {
    await context.addInitScript(() => {
      window.pagePerformance = {lcp: 0, cls: 0, longTasks: 0};
      const observe = (type, record) => new PerformanceObserver(entries => {
        for (const entry of entries.getEntries()) record(entry);
      }).observe({type, buffered: true});
      observe('largest-contentful-paint', entry => {window.pagePerformance.lcp = entry.startTime;});
      let shiftStart = 0, lastShift = 0, sessionScore = 0;
      observe('layout-shift', entry => {
        if (entry.hadRecentInput) return;
        if (!lastShift || entry.startTime - lastShift > 1000 || entry.startTime - shiftStart > 5000) {
          shiftStart = entry.startTime;
          sessionScore = 0;
        }
        lastShift = entry.startTime;
        sessionScore += entry.value;
        window.pagePerformance.cls = Math.max(window.pagePerformance.cls, sessionScore);
      });
      observe('longtask', () => {window.pagePerformance.longTasks++;});
    });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:' + server.address().port + route);
    await page.locator('main h1').first().waitFor({timeout: 15000});
    await page.waitForLoadState('networkidle');
    if (warm) {
      await page.reload();
      await page.locator('main h1').first().waitFor({timeout: 15000});
      await page.waitForLoadState('networkidle');
    }
    return await collect(page);
  } finally {
    await context.close();
  }
}

function median(samples) {
  return Object.fromEntries(Object.keys(samples[0]).map(key => [
    key, samples.map(sample => sample[key]).sort((a, b) => a - b)[1],
  ]));
}

const [beforePath, afterPath] = process.argv.slice(2);
const before = await serve(beforePath);
const after = await serve(afterPath);
const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', args: ['--no-sandbox']});
try {
  const overBudget = [];
  const limits = {js: 200 * 1024, css: 65 * 1024};
  console.log('| Route | Device | Cache | Metric | Before | After | Difference |');
  console.log('|---|---|---|---|---:|---:|---:|');
  for (const route of ['/', '/teachers', '/blog']) {
    for (const [device, viewport] of Object.entries({
      mobile: {width: 390, height: 844},
      desktop: {width: 1440, height: 900},
    })) {
      for (const warm of [false, true]) {
        const samples = [[], []];
        for (let run = 0; run < 3; run++) {
          for (const index of run % 2 ? [1, 0] : [0, 1]) {
            samples[index].push(await measure(browser, [before, after][index], route, viewport, warm));
          }
        }
        const [base, next] = samples.map(median);
        if (!warm) for (const [metric, limit] of Object.entries(limits)) {
          if (next[metric] > limit) overBudget.push(route + ' ' + device + ' ' + metric + ': ' + next[metric] + ' bytes (limit ' + limit + ')');
        }
        for (const key of Object.keys(base)) {
          console.log('| ' + [route, device, warm ? 'warm' : 'cold', key, base[key], next[key], Number((next[key] - base[key]).toFixed(3))].join(' | ') + ' |');
        }
      }
    }
  }
  if (overBudget.length) throw Error('Public route bundle budget exceeded:\n' + overBudget.join('\n'));
} finally {
  await browser.close();
  before.close();
  after.close();
}
