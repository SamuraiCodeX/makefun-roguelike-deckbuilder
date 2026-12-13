// Take the entry's screenshots: open each staged scene (?shot=...) in
// headless Chromium over file:// (the sandboxed browser cannot reach host
// loopback) and save it as a JPEG.
// Run: node tools/shots.mjs  (from the repository root)
import { chromium } from '/home/hatch/.npm/_npx/705bc6b22212b352/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(new URL('..', import.meta.url));
const gameDir = join(here, 'game');

const SHOTS = [
  { name: '1-cover.jpg', shot: 'cover' },
  { name: '2-map.jpg', shot: 'map' },
  { name: '3-reward.jpg', shot: 'reward' },
  { name: '4-boss.jpg', shot: 'boss' },
];

const browser = await chromium.launch({
  executablePath: '/opt/hatch/bin/hatch-chromium-sandbox',
  args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (err) => console.log('pageerror:', String(err)));
page.on('console', (msg) => { if (msg.type() === 'error') console.log('page error:', msg.text()); });
for (const s of SHOTS) {
  await page.goto(`file://${gameDir}/index.html?shot=${s.shot}`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `screenshots/${s.name}`, type: 'jpeg', quality: 82 });
  console.log('shot', s.name);
}
await browser.close();
console.log('done');
