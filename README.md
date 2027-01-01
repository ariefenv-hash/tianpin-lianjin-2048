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

**消费口径（R2 全量迁移）**：不再只搬契约。`src/lab/` 是 `md3e-try @ glass-lab/38a933ef0` 的 `scripts/unified-lab/src/` 真源子集 **50 个文件的逐字节副本**（仅删去 4 个组件演示/包装层文件、在 4 个上游文件加 `// @ts-nocheck` 编译指示以对齐上游宽松 tsconfig，逻辑零改动），并接入 `LiquidGlassScope` + `ControlGlassBridge` + `GlassSurface` + `AospExpressiveSlider` / `AospExpressiveSwitch` / `FluidSegmentedLensPill`。`src/lab/adapter.ts` 只构造上游 props，不改真源一行。**仍未搬** `App.tsx`、组件画廊、光学实验台、脚本与展厅页面。

**开工前已充分阅读的约束与说明**：`docs/必读索引.md`、`docs/DISCIPLINE.md`、`docs/组件应用汇总注意事项.md`、`docs/UI排版与组件语义纪律.md`、`形状库与加载器滥用禁令.md`、`docs/GLASS-LAB.md`、`docs/FUSION-PLAN.md`、`docs/CHROME158-NECESSITY.md`，以及 `glass-lab` 的 `verify-fusion-suite.cjs` / `verify-glass*.mjs` 闸门口径。据此执行：几何真值表（开关 52×32 / 24·28dp ✓✕、滑块 44dp 竖柄 + 6dp 断隙）、禁原生 `range` 与字符冒充图标、组件说明至多一项、零伪高光零渐变、发图前量化核查相对关系。

### R2 视觉与光学返工（对齐 `liquid-glass-lab` 真实观感）

| 项 | 落地 |
| --- | --- |
| 定位 Bug | 新增 `src/glass/metrics.ts` 唯一 `gridMetrics`，凹槽与绝对定位棋子共用 `--pad/--gap/--cell/--col/--row`；浏览器硬断言 `getBoundingClientRect()` 中心差 ≤ 0.5px |
| 背景与通透 | 清爽青蓝紫粉色场 + 锐利白色细网格 / 同心弧线（禁止灰褐泥巴色，最高阶只作暖调克制点缀）；棋子 / 顶栏 / 按钮 / 弹窗降不透明度，去掉闷白纸片感；`feDisplacementMap` rim 单通道真实边缘折射 + 克制边缘轮廓与内层折射光感 |
| 静止透视折射 | 最高阶棋子占独立 `always` 名额常驻折射（不抢 `activeLensCap=3`），一打开页面即见边缘弯曲网格；玻璃层静止 `blur(0)`，中心文字与图标恒锐利 |
| 真源设置控件 | `FluidSegmentedLensPill` 可拖动弹性吸附透明液态透镜胶囊；`AospExpressiveSlider` 粗圆角轨道 + 高竖柄 + 轨道间隙；`AospExpressiveSwitch` 大圆角 ✓/✕；`GlassSurface(tier=panel, refraction=always)` 透明磨砂折射底板透出背后棋盘 |
| 图标与对比度 | 全站 UI 图标改 `lucide-react` 标准矢量（`RotateCcw` / `Undo2` / `BookOpen` / `SlidersHorizontal`），删除手写圆弧箭头；重绘可可（可可豆）、歌剧院蛋糕（分层切片）、沁爽果茶（加粗杯身）；`compositeHex()` 按糖色 alpha 合成后的**实际底色亮度**择黑/白前景，WCAG ≥ 4.5:1 |
| 依赖 | 腾讯 npm 镜像 `https://mirrors.cloud.tencent.com/npm/`（`.npmrc`）；新增 `lucide-react@1.98.0`、`tailwindcss@4.3.5` + `@tailwindcss/vite@4.3.5`（真源组件用 Tailwind 原子类），其余版本不变 |

## 目录

```
src/
  game/         recipes.ts（16 款配方表）· logic.ts（纯逻辑）· logic.test.ts（Vitest）
  glass/        contracts · edgeOptics · spring · fusion · hct · metrics · runtime
  lab/          glass-lab 真源组件与光学内核（50 文件）· adapter.ts（props 适配层）
  components/   BackgroundCanvas · Board · Tile · FusionLayer · TopBar · ControlBar
                SettingsSheet · CodexDialog · OnboardingTip · usePressGlass
  icons/        DessertIcon.tsx（16 款统一坐标 SVG）· UiIcons.tsx（lucide 出口）
  App.tsx · main.tsx · index.css · audio.ts
```

UI 图标统一走 `lucide-react` 标准矢量；甜品图标为统一 48×48 规整坐标手写 SVG。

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

覆盖初始渲染、真源组件挂载、几何 ≤0.5px 硬断言、WCAG 对比度、连续滑动合体与融合中截图、演出期折射与 UnionPulse、图鉴/设置/三态对照截图、零溢出与零 console error。

### 自检结果（2027-01-01）

| 项 | 结果 |
| --- | --- |
| `npm test`（Vitest） | 20/20 通过 |
| `npx tsc --noEmit` | 0 类型报错 |
| `npm run build` | 2324 模块，JS 423.05 kB / CSS 31.78 kB |
| 浏览器验收（390×844 DPR2 + 1280×900，Chromium） | **37/37 + 23/23 通过**；棋子↔凹槽中心/尺寸差 **0.000px**、最低对比度 **6.98:1**、任意帧无 die+born 同格叠加、零 console/pageerror/requestfailed |
| 高清 PNG 矩阵 | 主界面静止 / 融合中 / 设置弹窗 / 三态对照（哑光·清玻璃·甜品）/ 桌面 1280 |
| `gh-pages` 逐 blob sha | 4 个产物与本地 `dist` 逐字节一致，Pages `built` |

**未测范围（如实标注）**：WebKit / Firefox 内核未安装，Safari / Firefox 的 SVG-in-backdrop-filter 降级走 CSS 毛玻璃分支已实现但未实机复核；真机 GPU 帧率、触控弹簧手感、`prefers-reduced-motion` 实机观感需人工体验确认。本沙盒出口直抓 `*.github.io` 返回 403（出口策略），线上终态以 Pages 构建状态 + git tree 逐 blob 核验为准，不等同人工浏览器打开页面。


## R3 · 视图修复与合成动画提升（2027-01-01）

真机截图暴露的「棋子偏小、文字重复、大小不一」逐帧复现后定位到 5 个真问题，全部修复；`src/game/` 零改动。

| 症状 | 根因 | 修法 |
| --- | --- | --- |
| 静止棋子比凹槽小一圈 | `springFrames` 的 rAF 把 `--s` 写进棋子 inline，动画结束 DOM 节点按 uid 复用、inline 缩放永久残留（实测 0.8249 → 77px 变 62px）；且 rAF 与 `transition: transform` 互相追赶，弹簧失真 | 演出缩放全部改为**容器变量** `--die-s` / `--born-s` / `--sx` / `--sy`，rAF 只写 `.tlj-board`；settle/collapse 关 transition；结束 `resetVars()` 统一归位 |
| 同格两颗棋子、文字重复 | settle 拍 die 仍 `opacity:1`，且 `idle` 过渡帧早于父组件清空 `anim` 一帧，CSS 隐藏规则覆盖不到 idle | die 在 collapse 淡出塌缩、settle/idle 强制 `visibility:hidden`；`viewsOf(state, phase==='idle' ? null : anim)`；rAF 采样断言任意帧「同格 die+born 同时可见 = 0」 |
| 棋子边缘出现文字重影/翻转副本 | 折射层 `z-index:2` 压在内容之上，`backdrop-filter` 把同棋子的图标与文字当 backdrop 采样并位移 | 折射层移到内容之下（`z-index:0`），backdrop 只采样棋盘与背景细线；中心幅值仍 0，边缘弯曲网格，内容恒锐利 |
| 滑近像瞬移、桥画歪 | `left/top` 无过渡；`FusionLayer` 用 `size/4` 而非 `gridMetrics` | 给 `left/top` 加 140ms 同曲线过渡；桥改由 `gridMetrics` + `cellLeft/cellTop` 求格心，半径按真实 cell |
| 验收漏检尺寸差 / 采样时机 | 旧脚本只测中心差、只等 360ms，pulse 采样点错过 collapse | 断言含 `dw/dh`；等待 560ms；新增 rAF 逐帧采样器，4 拍、叠加、光环、细颈、脉冲峰值、cap 全部硬门禁 |

**动画提升**：时间线 300→380ms（140/230/300/380，每拍 ≥70ms）；① 滑近为真实位移 + 沿运动轴 1.05 惯性拉伸；② 细颈按 C1 权重渐入（`--neck`），桥色由两源色过渡到结果色；③ 双核收拢塌缩，同拍触发 `UnionPulse` 软化脉冲；④ 解析解二阶阻尼弹簧（`response 34 / damping 0.78`，在回弹拍内收敛到 1）+ 纯色扩散诞生光环 + `+N` 上浮淡出。静止立即归还折射名额。

**其他修法**：`onColor()` 从固定亮度阈值改为 WCAG 黑/白择高（中等底色不再误判白字，最低对比度 6.98:1）；`--tlj-base` 与 `:root` 单一真值供验收脚本读取；背景色场降 tone/提彩度、弧线数量 16→11、光晕收敛，棋盘底板略提不透明度压住背后细线。

**自检**：`npm test` 20/20 · `tsc --noEmit` 0 错 · `npm run build` 通过 · 浏览器 **35/35**（含 248+ 帧 rAF 采样、几何 0.000px、零 console error）。新增 `tlj-R3-搭桥演出-390.png` / `tlj-R3-诞生回弹-390.png` 两张演出帧截图。

截图里顶栏与控制栏不可见属相册查看器裁切：DOM 探针在 390/1280 两档均确认 `.tlj-topbar` / `.tlj-controls` / `.tlj-tip` 正常渲染，页面本身无缺失。


## R4 · 吸附效果、全底板贯穿折射与色散（2027-01-01）

用户反馈「吸附效果没体现、摩卡伯爵/草莓厚乳等底板没贯穿、看不到折射、按住不能多向拉伸」。逐帧复现后确认：旧版只有 `usePressGlass` 的按钮瞬态缩放，**棋盘棋子完全没有可拖拽的吸附通道**；`tlj-tile-glass` 只在演出期/最高阶 hero 才挂载，其余棋子静止时根本没有折射层；糖色 `background` 直接画在 face 上盖住了折射层。`src/game/` 仍零改动。

**新增能力**

| 项 | 实现 |
| --- | --- |
| 按住不松手的多向拉伸 | `src/glass/snap.ts` 复用真源 `rubberClamp2`（界内 1:1 跟手、界外双曲阻尼）；位移上限 `min(cell×0.42, 34px)` + 6px 渐近余量；主轴 ±0.10 拉伸、副轴 ±0.06 压扁的 Q 弹小形变 |
| 吸附细颈 | 8 邻格 + 底部 4 按钮两类目标，面对面边缘间隙进入窗口后按 C1 `smoothstep` 渐入细颈胶囊；`SnapLayer` 为 fixed 全屏 SVG，命令式 `update()` 在 rAF 内写 path，与位移同帧 |
| 全底板贯穿折射 | 共用 filter URL 提到 `.tlj-board` 容器变量 `--plate-url` / `--hero-url`，DOM 挂载当帧即生效；糖色改为独立 `.tlj-tile-tint` 半透明层压在折射层之上，细线被弯折后透过糖色可见，底板 100% 覆盖 |
| 部分按钮色散 | `edgeOptics` 支持 `dispersion`，按真源 §51 生成 R/G/B 三棵 `feDisplacementMap` + 通道隔离 + `feComposite arithmetic`，alpha 行保持 `0 0 0 1 0`；「图鉴 / 设置」常驻色散，最高阶棋子走 0.06 轻色散 |
| 松手回弹 | 解析解欠阻尼弹簧（`response 22 / damping 0.62`，300ms 内落定），收敛后强制把容器变量归零，静止零残留；大幅拖拽 ≥24px 仍提交 4 拍滑动演出 |

**修掉的 bug**：`setPointerCapture` 在多方向拖拽时被 Chromium 发 `pointercancel` 打断 → 改为 `window` 原生 `pointermove/up/cancel` 监听 + `handlers` ref；色散层 `z-index:2` 压在图标文字之上导致 RGB 撕裂重影 → 移到内容之下并提升内容 `z-index:1`；`anim` 的 React 清理晚一帧误拦 `pointerdown` → 只以 DOM 静止相位判定；吸附计数残留 → 早退与 cancel 一律清零。

**自检**：`npm test` 20/20 · `tsc --noEmit` 0 错 · `npm run build` 通过 · `scripts/verify-snap.cjs` **23/23**（8 方向限幅、7/8 方向邻格吸附、按钮跨容器吸附、C1 单调渐入、色散三通道、静止零残留、零 console error）· `scripts/verify-browser.cjs` **37/37**（含几何 0.000px、最低对比度 10.99:1、4 拍演出无回归）。新增 11 张 `tlj-R4-*` 截图。


## 持久化与降级

- `localStorage`：`tlj.best`（最高分）、`tlj.settings`（设置）、`tlj.seen`（首次引导）。
- 音效为 Web Audio 合成的轻柔「啵」/木琴音，默认关闭，无外部资源。
- 只有棋盘区 `touch-action: none`；按钮与弹层保持原生点击/滚动。
