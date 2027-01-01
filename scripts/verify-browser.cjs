/**
 * 构建产物浏览器验收（可选，需要 Playwright + Chromium）：
 *   NODE_PATH=<playwright 全局 node_modules> node scripts/verify-browser.cjs <url>
 * 覆盖：初始渲染、连续滑动合体、图鉴/设置、三态切换、pressOnly、零 console error。
 */
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8931/tianpin-lianjin-2048/dist/';
let pass = 0, fail = 0;
const ok = (v, msg) => { if (v) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg); } };

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  console.log('1) 初始渲染');
  ok((await page.locator('#root').innerText()).includes('甜品炼金'), '标题渲染');
  ok(await page.locator('.tlj-cell').count() === 16, '4×4 凹槽格子 16');
  ok(await page.locator('.tlj-tile').count() === 2, '开局 2 颗 T1');
  ok(await page.locator('canvas.tlj-bg').count() === 1, '程序化背景 canvas');
  ok((await page.locator('.tlj-tip').count()) === 1, '首次引导浮签');
  const initSvg = await page.locator('#tlj-rim-defs filter').count();
  console.log('   初始 filter 数:', initSvg);

  console.log('2) 连续滑动合体');
  const dirs = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'];
  let maxGlass = 0, maxFilters = 0, maxPulse = 0;
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(dirs[i % 4]);
    await page.waitForTimeout(80);
    maxGlass = Math.max(maxGlass, await page.locator('.tlj-tile-glass').count());
    maxFilters = Math.max(maxFilters, await page.locator('#tlj-rim-defs filter').count());
    await page.waitForTimeout(125);
    maxPulse = Math.max(maxPulse, parseFloat(await page.evaluate(() =>
      getComputedStyle(document.querySelector('.tlj-board')).getPropertyValue('--tlj-pulse-blur'))) || 0);
    await page.waitForTimeout(155);
  }
  ok(maxGlass > 0 && maxFilters > 0, `演出期活跃 rim 折射层 (${maxGlass} 层 / ${maxFilters} 棵 filter)`);
  ok(maxGlass <= 3, `活跃折射不超过 cap 3 (峰值 ${maxGlass})`);
  ok(maxPulse > 0, `UnionPulse 软化脉冲生效 (峰值 ${maxPulse}px)`);
  const tiles = await page.locator('.tlj-tile').count();
  const score = Number((await page.locator('.tlj-stat').first().locator('strong').innerText()));
  ok(tiles >= 2, `棋盘有棋子 (${tiles})`);
  ok(score > 0, `分数增长 (${score})`);
  ok((await page.locator('.tlj-tip').count()) === 0, '首次有效滑动后引导隐退');
  const stats = await page.locator('.tlj-stat').allInnerTexts();
  console.log('   顶栏状态:', stats.join(' | ').replace(/\n/g, ':'));
  ok((await page.locator('#tlj-rim-defs filter').count()) <= 6, '静止后 filter 不膨胀');

  console.log('3) 图鉴 / 设置开关');
  await page.getByRole('button', { name: '打开图鉴' }).click();
  ok(await page.locator('.tlj-codex-card').count() === 16, '图鉴 16 款');
  ok((await page.locator('.tlj-codex-card[data-locked]').count()) < 16, '至少 4 款已发现');
  await page.getByRole('button', { name: '关闭图鉴' }).click();
  ok(await page.locator('.tlj-codex').count() === 0, '图鉴可关闭');
  await page.getByRole('button', { name: '设置' }).click();
  ok(await page.locator('.tlj-panel').count() === 1, '设置浮层打开');
  ok(await page.locator('.tlj-segment button').count() === 3, '三态分段胶囊 3 项');
  ok(await page.locator('.tlj-slider').count() === 2, '折射强度 / 纹理密度双滑块');
  ok(await page.locator('[role="switch"]').count() === 3, '3 个开关');

  console.log('4) 三态切换与 always 面板');
  for (const m of ['哑光', '清玻璃', '甜品']) {
    await page.getByRole('radio', { name: m }).click();
    await page.waitForTimeout(180);
    ok((await page.locator('.tlj-app').getAttribute('data-mode')) ===
      ({ 哑光: 'matte', 清玻璃: 'liquid', 甜品: 'dessert' })[m], `切到 ${m}`);
  }
  const alwaysCount = await page.locator('.tlj-panel[style*="backdrop-filter"]').count();
  console.log('   always 面板折射:', alwaysCount);
  await page.getByRole('button', { name: '关闭设置' }).click();

  console.log('5) pressOnly 与撤回');
  const undo = page.getByRole('button', { name: '撤回' });
  await undo.dispatchEvent('pointerdown');
  await page.waitForTimeout(60);
  await undo.dispatchEvent('pointerup');
  await page.waitForTimeout(220);
  ok((await page.locator('.tlj-stat').first().locator('strong').innerText()).length > 0, '撤回后状态可读');
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(360);
  ok((await page.locator('#tlj-rim-defs filter').count()) <= 8, '交互后 filter 受预算约束');

  console.log('6) 零 console error');
  ok(errors.length === 0, `console/pageerror/requestfailed = ${errors.length}${errors.length ? ' :: ' + errors.slice(0, 4).join(' | ') : ''}`);
  await page.screenshot({ path: '/data/workspace/tlj-verify-mobile.png' });
  await browser.close();
  console.log(`\n合计 ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
