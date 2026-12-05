// Serves the built frontend with a stubbed Forge bridge and runs axe in several modes.
// Usage: npm run build:frontend && node scripts/browser-check.mjs   (SHOTS=<dir> also saves screenshots)
import AxeBuilder from '@axe-core/playwright';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const DIST = new URL('../frontend/dist/', import.meta.url).pathname;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};
const FAIL_IMPACT = ['serious', 'critical'];
const SHOTS = process.env.SHOTS;
const BUDGET_KB = { initial: 250, scene: 350 };

const gzipKb = (name) => {
  const file = readdirSync(join(DIST, 'assets')).find(
    (entry) => entry.startsWith(name) && entry.endsWith('.js'),
  );
  return gzipSync(readFileSync(join(DIST, 'assets', file))).length / 1024;
};
// The scene chunk must stay out of the entry HTML (no modulepreload or script tag), so it can only load lazily.
const entryHtml = readFileSync(join(DIST, 'index.html'), 'utf8');
if (entryHtml.includes('GlScene')) {
  console.log('3D chunk is referenced from index.html');
  process.exit(1);
}
const sizes = { initial: gzipKb('index-'), scene: gzipKb('GlScene-') };
console.log(
  `gzip: initial ${sizes.initial.toFixed(1)} KB (budget ${BUDGET_KB.initial}), 3D chunk ${sizes.scene.toFixed(1)} KB (budget ${BUDGET_KB.scene})`,
);

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const stamp = '2026-01-15T10:00:00.000Z';
const STATUSES = ['at_risk', 'on_track', 'overdue', 'complete', 'unlinked'];
const grants = STATUSES.map((status, i) => ({
  grantId: id(i + 1),
  status: 'active',
  nextReportDue: i === 0 ? day(12) : i === 2 ? day(-5) : '9999-12-31',
  schemaVersion: 1,
  payload: {
    funder: [
      'Riverside Foundation',
      'Lantern Fund',
      'Harbour Trust',
      'Millbrook Council',
      'Oak Lane Charity',
    ][i],
    title: ['Reading Together', 'Community Pantry', 'Youth Mentors', 'Warm Homes', 'Garden Club'][
      i
    ],
    amountMinor: [5_000_000, 1_200_000, 3_000_000, 800_000, 2_500_000][i],
    currency: 'GBP',
    periodStart: '2026-01-01',
    periodEnd: '2027-03-31',
    createdAt: stamp,
    updatedAt: stamp,
    health: { status, reasons: [], computedAt: stamp },
  },
}));
const obligations = [
  'Train 40 coaches',
  'Deliver 120 sessions',
  'Interim report',
  'Final report',
].map((title, i) => ({
  obligationId: id(100 + i),
  grantId: id(1),
  kind: i > 1 ? 'report' : 'deliverable',
  createdAt: stamp,
  schemaVersion: 1,
  dueDate: [day(-60), day(30), day(12), day(200)][i],
  payload: { title },
}));
const progress = (done, total) => ({
  unlinked: false,
  mode: 'count',
  done,
  total,
  ratio: done / total,
});
const health = {
  grantId: id(1),
  asOf: day(0),
  daysToNextReport: 12,
  progress: progress(3, 10),
  health: { status: 'at_risk', reasons: [{ code: 'behind_schedule', value: 0.2 }] },
  obligations: obligations.map((o, i) => ({
    obligationId: o.obligationId,
    kind: o.kind,
    title: o.payload.title,
    progress: progress([10, 3, 1, 0][i], 10),
    health: { status: ['complete', 'at_risk', 'on_track', 'unlinked'][i], reasons: [] },
  })),
  truncated: false,
  unavailableLinks: 0,
};
const pack = {
  pack: {
    period: { start: '2026-01-01', end: '2026-12-31' },
    items: [],
    gaps: [
      { obligationId: id(101), title: 'Deliver 120 sessions', completed: 3, target: 10 },
      { obligationId: id(100), title: 'Train 40 coaches', completed: 1, target: 40 },
      { obligationId: id(102), title: 'Interim report', completed: 0, target: 1 },
    ],
    allowedKeys: [],
  },
  truncated: false,
  unavailableLinks: 0,
};
const data = {
  getPublicConfig: { featureTwg: true, featureScheduler: false, featureDemoSeed: false },
  listGrants: { items: grants, skipped: 0 },
  getGrant: {
    grant: { ...grants[0], payload: { ...grants[0].payload, sourcePageId: '12345' } },
    obligations,
    links: [],
  },
  getGrantStatus: health,
  findRelatedContext: { items: [] },
  buildReportPack: pack,
};

function installBridge(replies) {
  globalThis.__bridge = {
    callBridge: async (name, payload) => {
      if (name !== 'invoke') throw new Error('outside Jira');
      const reply = replies[payload.functionKey] ?? null;
      const data =
        payload.functionKey === 'listGrants'
          ? { ...reply, items: reply.items.filter((g) => g.status === payload.payload.status) }
          : reply;
      return { ok: true, data, warnings: [] };
    },
  };
}

const server = createServer((req, res) => {
  const file = join(DIST, normalize(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!file.startsWith(DIST) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://localhost:${server.address().port}/`;

const MODES = [
  { name: 'light-webgl', webgl: true },
  { name: 'light-css', webgl: false },
  { name: 'dark-webgl', webgl: true, colorScheme: 'dark' },
  { name: 'reduced-motion', webgl: true, reducedMotion: 'reduce' },
];
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failures = Object.keys(BUDGET_KB).filter((key) => sizes[key] > BUDGET_KB[key]).length;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
for (const mode of MODES) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
    ...(mode.colorScheme ? { colorScheme: mode.colorScheme } : {}),
    ...(mode.reducedMotion ? { reducedMotion: mode.reducedMotion } : {}),
  });
  await context.addInitScript(installBridge, data);
  if (!mode.webgl) {
    await context.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
  }
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(base);
  await page.waitForSelector('.scene-stage');
  await page.getByRole('button', { name: 'Build evidence pack' }).click();
  await page.waitForSelector('.scene-stage >> nth=2');
  await page.waitForTimeout(1500);
  const timing = await page.evaluate(() => ({
    firstPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
    sceneRequest:
      performance.getEntriesByType('resource').find((entry) => entry.name.includes('GlScene'))
        ?.startTime ?? null,
  }));
  const renderers = await page.$$eval('.scene-stage', (nodes) =>
    nodes.map(
      (n) =>
        n.dataset.renderer +
        ':' +
        n.querySelectorAll(n.dataset.renderer === 'webgl' ? 'canvas' : '.c3-part').length,
    ),
  );
  if (SHOTS) {
    await page.screenshot({ path: join(SHOTS, `${mode.name}.png`), fullPage: true });
    const stages = await page.locator('.scene-stage').all();
    for (const [i, stage] of stages.entries())
      await stage.screenshot({ path: join(SHOTS, `${mode.name}-scene${i}.png`) });
  }
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const serious = violations.filter((v) => FAIL_IMPACT.includes(v.impact));
  failures += serious.length + errors.length;
  console.log(
    `${mode.name}: scenes [${renderers.join(', ')}], axe violations ${violations.length} (serious or critical ${serious.length}), page errors ${errors.length}, first paint ${Math.round(timing.firstPaint)} ms, 3D chunk requested ${timing.sceneRequest === null ? 'never' : `${String(Math.round(timing.sceneRequest))} ms`}`,
  );
  if (mode.webgl && timing.sceneRequest === null) failures += 1;
  for (const v of violations)
    console.log(`  ${v.impact} ${v.id}: ${v.help} (${v.nodes.length} nodes)`);
  for (const e of errors) console.log('  error: ' + e);
  await context.close();
}
await browser.close();
server.close();
process.exit(failures === 0 ? 0 : 1);
