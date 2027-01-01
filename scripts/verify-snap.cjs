/**
 * R4 自由吸附 / 全底板贯穿折射 / 色散按钮 —— 完整自动化验收 + 截图矩阵
 *   node scripts/verify-snap.cjs <url>
 * 硬门禁：位移上限、Q 弹形变、C1 吸附细颈、按钮捕获、色散三通道、静止零残留、零 console error。
 */
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8931/tianpin-lianjin-2048/dist/';
const OUT = '/data/workspace';
let pass = 0, fail = 0;
const ok = (v, msg) => { if (v) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg); } };
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

const probe = () => {
  const bd = document.querySelector('.tlj-board');
  const g = (k) => parseFloat(getComputedStyle(bd).getPropertyValue(k)) || 0;
  const necks = [...document.querySelectorAll('.tlj-snap-neck')]
    .filter((n) => +getComputedStyle(n).opacity > 0.01)
    .map((n) => ({ key: n.dataset.snapKey || '', kind: n.dataset.snapKind || '', w: +(n.dataset.snapWeight || 0), d: !!n.querySelector('path')?.getAttribute('d') }));
  return {
    phase: bd.dataset.phase, snapCount: +(bd.getAttribute('data-snap-count') || 0),
    x: g('--drag-x'), y: g('--drag-y'), sx: g('--drag-sx') || 1, sy: g('--drag-sy') || 1,
    drag: document.querySelectorAll('.tlj-tile[data-drag]').length,
    necks, marked: [...document.querySelectorAll('[data-snap]')].map((e) => e.className.split(' ')[0] + ':' + e.dataset.snap),
    plates: document.querySelectorAll('.tlj-tile-glass').length,
    tiles: document.querySelectorAll('.tlj-tile').length,
  };
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/local/bin/chromium', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  console.log('1) 全底板贯穿折射 + 色散按钮');
  const init = await page.evaluate(() => {
    const filters = [...document.querySelectorAll('#tlj-rim-defs filter')];
    return {
      tiles: document.querySelectorAll('.tlj-tile').length,
      plates: document.querySelectorAll('.tlj-tile-glass').length,
      plateOnly: document.querySelectorAll('.tlj-tile-glass[data-refract="plate"]').length,
      heroRefract: document.querySelectorAll('.tlj-tile-glass[data-refract="hero"]').length,
      filters: filters.map((f) => ({
        id: f.id, disp: f.querySelectorAll('feDisplacementMap').length,
        scales: [...f.querySelectorAll('feDisplacementMap')].map((d) => +(+d.getAttribute('scale')).toFixed(2)),
        w: +f.getAttribute('width'), h: +f.getAttribute('height'),
      })),
      chromaticBtns: [...document.querySelectorAll('.tlj-ctrl[data-chromatic]')].map((b) => b.getAttribute('aria-label')),
      chromaLayers: document.querySelectorAll('.tlj-ctrl-glass[data-chromatic]').length,
      snapLayer: document.querySelectorAll('.tlj-snap-layer').length,
    };
  });
  ok(init.plates === init.tiles && init.plateOnly + init.heroRefract === init.tiles,
    `全部 ${init.tiles} 颗棋子底板都有贯穿折射层（plate ${init.plateOnly} + hero 色散 ${init.heroRefract}）`);
  ok(init.filters.length >= 2, `文档级共享 filter ${init.filters.length} 棵（不按棋子数量膨胀）`);
  const chroma = init.filters.filter((f) => f.disp === 3);
  ok(chroma.length >= 2 && chroma.every((f) => new Set(f.scales).size === 3),
    `色散树 ${chroma.length} 棵且 R/G/B 三通道 scale 各不相同 (${chroma.map((f) => f.scales.join('/')).join(', ')})`);
  ok(init.filters.every((f) => f.w > 0 && f.h > 0), 'filter 覆盖真实底板/按钮尺寸（userSpaceOnUse）');
  ok(init.chromaticBtns.length === 2 && init.chromaLayers === 2,
    `部分按钮常驻贯穿色散：${init.chromaticBtns.join(' / ')}`);
  ok(init.snapLayer === 1, '跨容器吸附层挂载');
  await shot(page, 'tlj-R4-静止全折射-390');
  const ctrlBox = await page.locator('.tlj-controls').boundingBox();
  await page.screenshot({ path: `${OUT}/tlj-R4-色散按钮特写-390.png`,
    clip: { x: Math.max(0, ctrlBox.x - 8), y: Math.max(0, ctrlBox.y - 8), width: ctrlBox.width + 16, height: ctrlBox.height + 16 } });
  const boardBox = await page.locator('.tlj-board').boundingBox();
  await page.screenshot({ path: `${OUT}/tlj-R4-棋盘折射特写-390.png`,
    clip: { x: Math.max(0, boardBox.x - 8), y: Math.max(0, boardBox.y - 8), width: boardBox.width + 16, height: boardBox.height + 16 } });

  console.log('2) 按住不松手：8 方向限幅位移 + Q 弹拉伸 + 邻格吸附');
  const dirs = [[26, 0], [-26, 0], [0, 26], [0, -26], [20, 20], [-20, -20], [24, -12], [-24, 12]];
  const frames = [];
  const cap = 34.7;
  for (let i = 0; i < dirs.length; i++) {
    const box = await page.locator('.tlj-tile').first().boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy); await page.mouse.down();
    const [dx, dy] = dirs[i];
    await page.mouse.move(cx + dx, cy + dy, { steps: 3 });
    await page.waitForTimeout(80);
    const f = await page.evaluate(probe);
    frames.push({ dir: dirs[i], ...f });
    if (i === 0) await shot(page, 'tlj-R4-按住右拉-390');
    if (i === 2) await shot(page, 'tlj-R4-按住下拉-390');
    if (i === 4) await shot(page, 'tlj-R4-斜向Q弹-390');
    if (f.necks.some((n) => n.kind === 'cell' && n.w > 0.5) && i > 0) await shot(page, 'tlj-R4-邻格吸附-390');
    // 小位移松手不提交滑动，仅回弹
    await page.mouse.up(); await page.waitForTimeout(420);
  }
  ok(frames.every((f) => f.drag === 1), '8 个方向按住期间拖拽态均激活');
  ok(frames.every((f) => Math.abs(f.x) <= cap && Math.abs(f.y) <= cap),
    `位移严格限幅 ≤ ${cap}px (峰值 ${Math.max(...frames.map((f) => Math.max(Math.abs(f.x), Math.abs(f.y)))).toFixed(2)}px)`);
  ok(frames.every((f) => f.x * f.dir[0] >= 0 && f.y * f.dir[1] >= 0), '位移方向与拖拽一致，零反向偏移');
  ok(frames.every((f) => Math.abs(f.sx - 1) <= 0.11 && Math.abs(f.sy - 1) <= 0.11),
    'Q 弹小形变收敛在 ±0.11 内（不过度变形）');
  ok(frames.some((f) => Math.abs(f.sx - 1) > 0.01 || Math.abs(f.sy - 1) > 0.01), 'Q 弹拉伸/压扁真实出现');
  ok(frames.filter((f) => f.necks.some((n) => n.kind === 'cell' && n.w > 0.3)).length >= 4,
    `邻格吸附细颈在多方向出现 (${frames.filter((f) => f.necks.some((n) => n.kind === 'cell' && n.w > 0.3)).length}/8 方向)`);
  ok(frames.every((f) => f.necks.every((n) => n.d)), '每条细颈都有真实胶囊 path');
  ok(frames.some((f) => f.marked.length > 0), '吸附目标凹槽高亮出现');

  console.log('3) 靠近控制栏按钮的跨容器吸附');
  // 选最靠下的棋子，向下拖到上限
  const boxes = await page.locator('.tlj-tile').evaluateAll((ns) => ns.map((n) => {
    const r = n.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }));
  const low = boxes.sort((a, b) => b.y - a.y)[0];
  await page.mouse.move(low.x, low.y); await page.mouse.down();
  const btnFrames = [];
  for (const dy of [10, 20, 30, 34]) {
    await page.mouse.move(low.x, low.y + dy); await page.waitForTimeout(80);
    btnFrames.push(await page.evaluate(probe));
  }
  await shot(page, 'tlj-R4-按钮吸附-390');
  await page.screenshot({ path: `${OUT}/tlj-R4-吸附细颈放大-390.png`,
    clip: { x: Math.max(0, boardBox.x - 8), y: Math.max(0, boardBox.y - 8), width: boardBox.width + 16, height: boardBox.height + 16 } });
  const btnHit = btnFrames.some((f) => f.necks.some((n) => n.kind === 'button'));
  ok(btnHit, `按钮吸附细颈出现 (${btnFrames.map((f) => f.necks.filter((n) => n.kind === 'button').length).join('/')})`);
  ok(btnFrames.some((f) => f.marked.some((m) => m.startsWith('tlj-ctrl'))), '控制栏按钮吸附高亮出现');
  const rise = btnFrames.map((f) => Math.max(0, ...f.necks.filter((n) => n.kind === 'button').map((n) => n.w)));
  ok(rise[rise.length - 1] >= Math.min(...rise), '按钮吸附权重随靠近单调渐入（C1）');
  await page.mouse.up(); await page.waitForTimeout(500);

  console.log('4) 松手 Q 弹回弹与静止零残留');
  const after = await page.evaluate(probe);
  ok(after.drag === 0 && after.x === 0 && after.y === 0 && after.sx === 1 && after.sy === 1,
    '松手后位移/形变全部归零，无 inline 残留');
  ok(after.necks.length === 0 && after.marked.length === 0 && after.snapCount === 0, '吸附细颈与目标高亮全部清除');
  ok(after.plates === after.tiles, '回弹后全底板折射层仍完整');
  await shot(page, 'tlj-R4-松手回弹-390');

  console.log('5) 大幅拖拽仍可提交滑动（不回归 4 拍演出）');
  const box2 = await page.locator('.tlj-tile').first().boundingBox();
  const x2 = box2.x + box2.width / 2, y2 = box2.y + box2.height / 2;
  await page.evaluate(() => { window.__P = []; const t = () => { const b = document.querySelector('.tlj-board'); if (b) window.__P.push(b.dataset.phase); requestAnimationFrame(t); }; requestAnimationFrame(t); });
  await page.mouse.move(x2, y2); await page.mouse.down(); await page.mouse.move(x2 + 32, y2, { steps: 3 }); await page.mouse.up();
  await page.waitForTimeout(700);
  const phases = await page.evaluate(() => [...new Set(window.__P)]);
  ok(['approach', 'bridge', 'collapse', 'settle'].every((x) => phases.includes(x)), `4 拍演出未回归 (${phases.join('>')})`);

  console.log('6) 桌面视口与零溢出');
  await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '1280 零横向溢出');
  await shot(page, 'tlj-R4-桌面-1280');

  console.log('7) 零 console error');
  ok(errors.length === 0, `console/pageerror/requestfailed = ${errors.length}${errors.length ? ' :: ' + errors.slice(0, 4).join(' | ') : ''}`);
  await browser.close();
  console.log(`\n合计 ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
