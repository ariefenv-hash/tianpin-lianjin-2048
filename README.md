# 甜品炼金 2048

轻盈、精致的**甜品炼金版 2048** 独立小网页。不是设计系统展厅，而是一局能滑、能收集、能 A/B 对照材质的迷你作品。
也是消费 `ariefenv-hash/md3e-try @ glass-lab`（参考提交 `38a933ef0`）融合设计语言的**首个独立实验载体**：
让「液态融合吸附态」「`rim` 边缘折射」「常规 M3E × 液态玻璃组件」各司其职。

Vite + React + TypeScript，单页静态站点，`base: './'`，可直接部署到 GitHub Pages 子路径。

## 玩法

- 4×4 棋盘；**触摸滑动 / 鼠标拖拽 / 方向键 / WASD**；至少一步撤回。
- **异种反应（炼金发现）**：任意两颗符合配方表的不同甜品相撞，合体诞生高阶新甜品，首次合成点亮图鉴。
- **同种提纯（防死局保底）**：两颗相同甜品相撞合体为 `purity + 1`（封顶 ×5，卡片角标指示），稳定腾挪与分数增长。
- 每次有效滑动后在空格生成一个 T1；空格 ≤ 4 时偏向生成「能与已有 T1 配出不同配方」的项。
- 满盘且任意相邻既不相同、也无配方时结束。

### 配方树（16 款 · 4×4 图鉴）

| 层级 | 甜品 | 配方 |
| --- | --- | --- |
| T1 | 鲜奶 / 茗茶 / 可可 / 莓果 | 棋盘随机生成 |
| T2 | 醇香奶茶 | 鲜奶 + 茗茶 |
| T2 | 浓郁热巧 | 鲜奶 + 可可 |
| T2 | 草莓厚乳 | 鲜奶 + 莓果 |
| T2 | 摩卡伯爵 | 茗茶 + 可可 |
| T2 | 沁爽果茶 | 茗茶 + 莓果 |
| T2 | 莓果松露 | 可可 + 莓果 |
| T3 | 莓果芭菲 | 草莓厚乳 + 沁爽果茶 |
| T3 | 可可慕斯 | 浓郁热巧 + 莓果松露 |
| T3 | 奶盖厚乳茶 | 醇香奶茶 + 沁爽果茶 |
| T3 | 伯爵生巧 | 摩卡伯爵 + 浓郁热巧 |
| T4 | 云朵圣代 | 莓果芭菲 + 奶盖厚乳茶 |
| T4 | 歌剧院蛋糕 | 可可慕斯 + 伯爵生巧 |

**T1 的 C(4,2)=6 对全部有配方**；12 条配方无顺序依赖（`A+B` ≡ `B+A`）；所有 T2/T3 均被更高阶配方消耗，无废料节点。

## 玻璃态设计

| 层 | 落点 | 纪律 |
| --- | --- | --- |
| 三态切换 | `matte` / `liquid` / `dessert`（默认） | 设置页一键 A/B；`prefers-reduced-transparency` 自动退 `matte` |
| `EDGE_REFRACTION` | `src/glass/edgeOptics.ts` | 仅 `rim` 剖面（中心幅值 0）、单通道 `dispersion=0`、`bezel≈clamp(short×0.28,3,18)`、`scale≤半径`；禁止祖先 `backdrop-filter`/`filter`/`opacity<1` 截断 Backdrop Root |
| 位移图 | `bakeRimMap()` | 严格 `CSS × DPR` 全分辨率、文档级共享 filter 注册表、LRU 64、引用计数释放；位移图按未变换本地盒烘焙 |
| 4 拍演出 | `src/components/Board.tsx` | ① 滑近（CSS 过渡 + 克制惯性）→ ② 搭桥（硬 `min` 并集 + 局部细颈胶囊 C1 渐入，**无全局 smin 外扩**）→ ③ 塌缩 + `UnionPulse` 软化脉冲（只写两个 CSS 变量）→ ④ 解析解二阶阻尼弹簧（欠阻尼/临界/过阻尼三分支）rAF 写 `--s` 回弹 |
| 预算 | `GlassRuntime` | `activeLensCap=3`；静止棋盘不挂重滤镜，仅移动/合体/按压棋子占用，静止立即归还；设置面板是唯一 `always` 常驻折射面板且不抢名额 |
| 跨端降级 | `detectEngine()` | Chromium 系 `feDisplacementMap` + `backdrop-filter`；Safari/Firefox 回落高质量 CSS 毛玻璃与融合形变，绝不白屏；`prefers-reduced-motion` 关闭弹簧/脉冲 |
| 程序化背景 | `BackgroundCanvas.tsx` | 2~4 团漂移柔和光晕（主色随棋盘最高阶甜品在 HCT 三轴上平滑过渡）+ 极细低透明几何细线（同心弧线 / 极简点阵 / 等高波纹 + 密度滑块），为边缘折射提供可见参照 |
| 色与图形 | `src/glass/hct.ts` | 糖色经色相/彩度/色调三轴派生 + 对比度护栏；玻璃材质层**零装饰渐变、零伪高光**，层次只靠纯色/透明底、`backdrop-filter` 与真实边缘折射。渐变只出现在背景光晕与融合桥演出图形层 |

**消费口径**：只抽取 `glass-lab` 的材质光学契约、数学与 HCT 取色思路，在 `src/glass/` 内做轻量严格等价实现（接口清晰可替换）；**未搬运** `scripts/unified-lab/`、`controlBridge.tsx` 等展厅演示代码，也未引包、未复制其源码文件。

## 目录

```
src/
  game/         recipes.ts（16 款配方表）· logic.ts（纯逻辑）· logic.test.ts（Vitest）
  glass/        contracts · edgeOptics · spring · fusion · hct · runtime
  components/   BackgroundCanvas · Board · Tile · FusionLayer · TopBar · ControlBar
                SettingsSheet · CodexDialog · OnboardingTip · usePressGlass
  icons/        DessertIcon.tsx（16 款统一坐标 SVG）
  App.tsx · main.tsx · index.css · audio.ts
```

UI 图标用 `lucide-react`；甜品图标为统一 48×48 规整坐标手写 SVG。

## 本地运行与构建

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest：配方 / 提纯 / 撤回 / 结束判定
npm run typecheck  # tsc --noEmit
npm run build      # tsc --noEmit && vite build → dist/
npm run preview
```

产物可直接放到 GitHub Pages 的任意子路径（`base: './'`，全部资源相对化）。

**线上站点**：https://ariefenv-hash.github.io/tianpin-lianjin-2048/ （`gh-pages` / root，含 `.nojekyll`）

浏览器验收（可选，需 Playwright + Chromium）：

```bash
npm run build
python3 -m http.server 8931 --directory ..
NODE_PATH=<playwright 全局 node_modules> node scripts/verify-browser.cjs http://127.0.0.1:8931/tianpin-lianjin-2048/dist/
```

覆盖初始渲染、连续滑动合体、演出期活跃 rim 折射与 cap ≤3、UnionPulse 软化脉冲、图鉴/设置、三态切换、pressOnly 与撤回、零 console error。

### 自检结果（2027-01-01）

| 项 | 结果 |
| --- | --- |
| `npm test`（Vitest） | 20/20 通过 |
| `npx tsc --noEmit` | 0 类型报错 |
| `npm run build` | 51 模块，JS 264.16 kB / CSS 9.22 kB |
| 浏览器验收（390×844, DPR2, Chromium） | 25/25 通过，零 console/pageerror/requestfailed |
| `gh-pages` 逐 blob sha | 4 个产物与本地 `dist` 逐字节一致，Pages `built` |

**未测范围（如实标注）**：WebKit / Firefox 内核未安装，Safari / Firefox 的 SVG-in-backdrop-filter 降级走 CSS 毛玻璃分支已实现但未实机复核；真机 GPU 帧率、触控弹簧手感、`prefers-reduced-motion` 实机观感需人工体验确认。本沙盒出口直抓 `*.github.io` 返回 403（出口策略），线上终态以 Pages 构建状态 + git tree 逐 blob 核验为准，不等同人工浏览器打开页面。

## 持久化与降级

- `localStorage`：`tlj.best`（最高分）、`tlj.settings`（设置）、`tlj.seen`（首次引导）。
- 音效为 Web Audio 合成的轻柔「啵」/木琴音，默认关闭，无外部资源。
- 只有棋盘区 `touch-action: none`；按钮与弹层保持原生点击/滚动。
