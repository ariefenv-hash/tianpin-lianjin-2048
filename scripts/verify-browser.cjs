/**
 * 视觉与光学返工验收：Playwright + Chromium 实测断言 + 高清 PNG 矩阵
 *   node scripts/verify-browser.cjs <url>
 * 硬门禁：棋子↔凹槽中心差 <= 0.5px、浅底文字对比度、零 console error。
 */
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8931/tianpin-lianjin-2048/dist/';
const OUT = '/data/workspace';
let pass = 0, fail = 0;
const ok = (v, msg) => { if (v) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg); } };
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', args: ['--no-sandbox', '--force-device-scale-factor=2'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  console.log('1) 初始渲染 + 真源组件挂载');
  ok((await page.locator('#root').innerText()).includes('甜品炼金'), '标题渲染');
  ok(await page.locator('.tlj-cell').count() === 16, '4×4 凹槽 16 格');
  ok(await page.locator('.tlj-tile').count() === 2, '开局 2 颗 T1');
  ok(await page.locator('canvas.tlj-bg').count() === 1, '程序化背景 canvas');
  ok(await page.locator('[data-md3e-glass-scope]').count() === 1, 'LiquidGlassScope 真源作用域');
  ok(await page.locator('.tlj-tile-glass').count() >= 1, '最高阶棋子静止透视折射层常驻');
  ok((await page.locator('.tlj-tip').count()) === 1, '首次引导浮签');
  await shot(page, 'tlj-R2-主界面静止-390');

  console.log('2) 几何硬断言：棋子↔凹槽中心差 <= 0.5px');
  const align = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.tlj-cell')];
    const tiles = [...document.querySelectorAll('.tlj-tile')];
    const out = [];
    for (const t of tiles) {
      const cs = getComputedStyle(t);
      const col = Number(cs.getPropertyValue('--col')), row = Number(cs.getPropertyValue('--row'));
      const cell = cells[row * 4 + col];
      if (!cell) { out.push({ err: 'no cell', col, row }); continue; }
      const a = t.getBoundingClientRect(), b = cell.getBoundingClientRect();
      out.push({ dx: Math.abs(a.left + a.width / 2 - (b.left + b.width / 2)),
                 dy: Math.abs(a.top + a.height / 2 - (b.top + b.height / 2)),
                 dw: Math.abs(a.width - b.width), dh: Math.abs(a.height - b.height) });
    }
    return out;
  });
  const maxD = Math.max(...align.map((a) => Math.max(a.dx ?? 99, a.dy ?? 99, a.dw ?? 99, a.dh ?? 99)));
  ok(align.length > 0 && !align.some((a) => a.err), `${align.length} 颗棋子全部找到对应凹槽`);
  ok(maxD <= 0.5, `中心差/尺寸差最大 ${maxD.toFixed(3)}px <= 0.5px`);
  console.log('   明细:', JSON.stringify(align));

  console.log('3) 对比度硬断言：按实际合成底色判定文字/图标色');
  const contrast = await page.evaluate(() => {
    const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.slice(0, 3); };
    const lum = (rgb) => { const f = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
    const baseHex = getComputedStyle(document.documentElement).getPropertyValue('--tlj-base').trim() || '#DCEEFB';
    const base = baseHex.match(/\w\w/g).map((x) => parseInt(x, 16));
    const out = [];
    for (const face of document.querySelectorAll('.tlj-tile-face')) {
      const tint = getComputedStyle(face).backgroundColor;
      const nums = tint.match(/[\d.]+/g).map(Number);
      const a = nums.length >= 4 ? nums[3] : 1;
      const bg = nums.slice(0, 3).map((v, i) => v * a + base[i] * (1 - a));
      const fg = parse(getComputedStyle(face.querySelector('.tlj-tile-content')).color);
      const l1 = lum(bg), l2 = lum(fg);
      out.push({ bg, fg, ratio: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) });
    }
    return out;
  });
  const minRatio = Math.min(...contrast.map((c) => c.ratio));
  ok(minRatio >= 4.5, `最低对比度 ${minRatio.toFixed(2)}:1 >= 4.5:1`);
  console.log('   明细:', JSON.stringify(contrast));

  console.log('4) 连续滑动合体 + 融合中截图');
  const dirs = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'];
  let maxGlass = 0, maxPulse = 0;
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(dirs[i % 4]);
    if (i === 1) { await page.waitForTimeout(70); await shot(page, 'tlj-R2-融合中-390'); }
    await page.waitForTimeout(80);
    maxGlass = Math.max(maxGlass, await page.locator('.tlj-tile-glass').count());
    await page.waitForTimeout(125);
    maxPulse = Math.max(maxPulse, parseFloat(await page.evaluate(() =>
      getComputedStyle(document.querySelector('.tlj-board')).getPropertyValue('--tlj-pulse-blur'))) || 0);
    await page.waitForTimeout(355);
  }
  ok(maxGlass > 0, `演出期 rim 折射层 (峰值 ${maxGlass})`);
  console.log('   旧采样点 pulse:', maxPulse, '（精确峰值见 4b rAF 门禁）');
  ok(Number(await page.locator('.tlj-stat').first().locator('strong').innerText()) > 0, '分数增长');
  ok((await page.locator('.tlj-tip').count()) === 0, '首次有效滑动后引导隐退');
  const align2 = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.tlj-cell')];
    return [...document.querySelectorAll('.tlj-tile')].map((t) => {
      const cs = getComputedStyle(t); const b = cells[Number(cs.getPropertyValue('--row')) * 4 + Number(cs.getPropertyValue('--col'))].getBoundingClientRect();
      const a = t.getBoundingClientRect();
      return Math.max(Math.abs(a.left + a.width / 2 - (b.left + b.width / 2)),
        Math.abs(a.top + a.height / 2 - (b.top + b.height / 2)),
        Math.abs(a.width - b.width), Math.abs(a.height - b.height));
    });
  });
  ok(Math.max(...align2) <= 0.5, `滑动后静止仍对齐（含尺寸差）(${Math.max(...align2).toFixed(3)}px)`);
  ok((await page.evaluate(() => [...document.querySelectorAll('.tlj-tile')].some((t) => t.style.getPropertyValue('--s')))) === false,
    '棋子无 inline --s 缩放残留');
  ok((await page.evaluate(() => getComputedStyle(document.querySelector('.tlj-board')).getPropertyValue('--born-s').trim() || '1')) === '1',
    '容器演出变量已归位');

  console.log('4b) 合成动画逐帧硬门禁（rAF 采样）');
  await page.evaluate(() => {
    window.__F = [];
    const tick = () => {
      const bd = document.querySelector('.tlj-board');
      if (bd) {
        const vis = [...document.querySelectorAll('.tlj-tile')]
          .filter((t) => getComputedStyle(t).visibility !== 'hidden' && +getComputedStyle(t).opacity > 0.05);
        const seen = {}; let overlap = false;
        for (const t of vis) {
          const k = t.style.getPropertyValue('--col') + ',' + t.style.getPropertyValue('--row');
          if (seen[k]) overlap = true; seen[k] = 1;
        }
        const bothSameCell = vis.some((t) => t.dataset.die) && vis.some((t) => t.dataset.born) &&
          new Set(vis.filter((t) => t.dataset.die).map((t) => t.style.getPropertyValue('--col') + ',' + t.style.getPropertyValue('--row')))
            .size >= 0 && vis.some((t) => t.dataset.born &&
              vis.some((d) => d.dataset.die &&
                d.style.getPropertyValue('--col') === t.style.getPropertyValue('--col') &&
                d.style.getPropertyValue('--row') === t.style.getPropertyValue('--row')));
        window.__F.push({ p: bd.dataset.phase, overlap, bothSameCell,
          pulse: parseFloat(getComputedStyle(bd).getPropertyValue('--tlj-pulse-blur')) || 0,
          rings: document.querySelectorAll('.tlj-birth-ring').length,
          necks: document.querySelectorAll('.tlj-neck').length,
          glass: document.querySelectorAll('.tlj-tile-glass').length,
          plates: document.querySelectorAll('.tlj-tile-glass[data-refract="plate"]').length,
          active: document.querySelectorAll('.tlj-tile-glass[data-refract="active"]').length,
          tiles: document.querySelectorAll('.tlj-tile').length,
          visible: [...document.querySelectorAll('.tlj-tile')].filter((t) =>
            getComputedStyle(t).visibility !== 'hidden' && +getComputedStyle(t).opacity > 0.05).length,
          filters: document.querySelectorAll('#tlj-rim-defs filter').length });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press(dirs[i % 4]);
    if (i === 0) { await page.waitForTimeout(175); await shot(page, 'tlj-R3-搭桥演出-390'); }
    if (i === 1) { await page.waitForTimeout(310); await shot(page, 'tlj-R3-诞生回弹-390'); }
    await page.waitForTimeout(420);
  }
  const F = await page.evaluate(() => window.__F);
  const phasesSeen = [...new Set(F.map((f) => f.p))];
  ok(F.length > 60, `采样帧数 ${F.length}`);
  ok(['approach', 'bridge', 'collapse', 'settle'].every((x) => phasesSeen.includes(x)), `4 拍全部出现 (${phasesSeen.join('>')})`);
  ok(F.filter((f) => f.bothSameCell).length === 0, '任意帧同格无 die+born 同时可见（无文字叠加）');
  ok(F.filter((f) => f.p === 'idle' && f.overlap).length === 0, 'idle 帧无同格重复棋子');
  ok(Math.max(...F.map((f) => f.pulse)) > 0, `UnionPulse 软化脉冲 (rAF 峰值 ${Math.max(...F.map((f) => f.pulse)).toFixed(2)}px)`);
  ok(F.some((f) => f.rings > 0), '新甜品诞生光环出现');
  ok(F.some((f) => f.necks > 0), '细颈融合桥出现');
  ok(F.filter((f) => f.p === 'idle').every((f) => f.glass >= f.visible),
    `静止帧每一颗可见棋子底板都有贯穿折射层（plate 或演出期 active）; 差例=${JSON.stringify(F.filter((f) => f.p === 'idle' && f.glass < f.visible).slice(0, 2).map((f) => ({ glass: f.glass, visible: f.visible, plates: f.plates, active: f.active, tiles: f.tiles })))}`);
  ok(Math.max(...F.map((f) => f.active)) <= 3, `演出期活跃重折射 ≤ cap 3 (峰值 ${Math.max(...F.map((f) => f.active))})`);
  ok(Math.max(...F.map((f) => f.filters)) <= 5, `文档级 filter 树不按棋子膨胀 (峰值 ${Math.max(...F.map((f) => f.filters))})`);

  console.log('5) 图鉴 / 设置 / 真源控件');
  await page.getByRole('button', { name: '打开图鉴' }).click();
  ok(await page.locator('.tlj-codex-card').count() === 16, '图鉴 16 款');
  await page.getByRole('button', { name: '关闭图鉴' }).click();
  await page.getByRole('button', { name: '设置' }).click();
  ok(await page.locator('.tlj-panel').count() === 1, '设置浮层打开');
  ok(await page.locator('[role="tab"]').count() === 3, 'FluidSegmentedLensPill 三项可拖动透镜');
  ok(await page.locator('[role="slider"]').count() === 2, 'AospExpressiveSlider 双滑块（粗轨竖柄）');
  ok(await page.locator('[role="switch"]').count() === 3, 'AospExpressiveSwitch 三开关（✓/✕）');
  await shot(page, 'tlj-R2-设置弹窗-390');

  console.log('6) 三态对照与常驻折射');
  const segs = await page.locator('[role="tab"]').allTextContents();
  console.log('   分段:', segs.join(' | '));
  for (const [label, mode] of [['哑光', 'matte'], ['清玻璃', 'liquid'], ['甜品', 'dessert']]) {
    await page.getByRole('tab', { name: new RegExp(label) }).click();
    await page.waitForTimeout(220);
    ok((await page.locator('.tlj-app').getAttribute('data-mode')) === mode, `切到 ${label}`);
    await shot(page, `tlj-R2-三态-${label}`);
  }
  await page.getByRole('button', { name: '关闭设置' }).click();
  ok(await page.locator('.tlj-panel').count() === 0, '设置可关闭');

  console.log('7) 桌面视口与零溢出');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(300);
  ok((await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), '1280 零横向溢出');
  await shot(page, 'tlj-R2-主界面-1280');

  console.log('8) 零 console error');
  ok(errors.length === 0, `console/pageerror/requestfailed = ${errors.length}${errors.length ? ' :: ' + errors.slice(0, 5).join(' | ') : ''}`);
  await browser.close();
  console.log(`\n合计 ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
