/**
 * rim 单通道边缘折射：位移图烘焙 + 文档级共享 SVG filter 注册表。
 * 等价重自 glass-lab drop-in/glass/liquidGlassKernel.ts 的 mapCache / filterRegistry /
 * feDisplacementMap 语义，以及 §63 EDGE_REFRACTION；裁剪了 26 组件规格与展厅调度。
 */
import { EDGE_REFRACTION } from './contracts';

export interface EdgeOpts { w: number; h: number; dpr: number; strength?: number; dispersion?: number }
export interface EdgeParams { bezel: number; refraction: number; short: number }

/** 按棋子短边自适应标定（§63 edgeOptics 纯函数） */
export function edgeOptics(shortPx: number, strength = 1): EdgeParams {
  const s = Math.max(6, shortPx);
  const f = EDGE_REFRACTION;
  const bezel = Math.max(3, Math.min(18, Math.round(s * f.bezelFraction)));
  const cap = Math.round(s * f.maxScaleFraction);
  const scale = Math.max(0, Math.min(1.4, strength));
  const refraction = Math.max(0, Math.min(cap, Math.round(s * f.scaleFraction * scale)));
  return { bezel, refraction, short: s };
}

/** rim 剖面：中心幅值恒 0，只在 bezel 环带折射 */
export function rimMagnitude(distanceFromEdge: number, bezel: number): number {
  const t = Math.min(1, Math.max(0, distanceFromEdge / Math.max(1, bezel)));
  return (1 - t) * (1 - t);
}

/** 中心幅值 / 环带幅值 与有效折射面积（验收用，纯计算） */
export function rimMetrics(p: EdgeParams) {
  const center = rimMagnitude(p.short / 2, p.bezel);
  const band = rimMagnitude(0, p.bezel);
  const activeFrac = Math.min(1, (p.bezel * 2) / Math.max(1, p.short));
  return { centerRatio: band > 0 ? center / band : 0, activeFrac, scaleOk: p.refraction <= p.short / 2 };
}

interface RegistryEntry { url: string; refs: number; el: SVGElement }
const registry = new Map<string, RegistryEntry>();
const mapCache = new Map<string, string>();
const MAX_CACHE = 64;

export function filterKey(o: EdgeOpts, p: EdgeParams): string {
  return [o.w, o.h, o.dpr, p.bezel, p.refraction, (o.dispersion ?? 0).toFixed(2)].join('_');
}

/** 烘焙 rim 位移图：PNG 头严格 CSS × DPR（零降采样），R/G 编码 x/y 位移，128 中性 */
export function bakeRimMap(o: EdgeOpts, p: EdgeParams): string | null {
  const key = filterKey(o, p);
  const hit = mapCache.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const cw = Math.round(o.w * o.dpr), ch = Math.round(o.h * o.dpr);
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(cw, ch);
  const short = p.short;
  for (let py = 0; py < ch; py++) {
    for (let px = 0; px < cw; px++) {
      const x = px / o.dpr, y = py / o.dpr;
      const d = Math.min(x, y, o.w - x, o.h - y);
      const mag = rimMagnitude(d, p.bezel);
      // 向内法线（指向最近边缘的外侧：边缘处把背景往内弯）
      let nx = 0, ny = 0;
      const dl = x, dr = o.w - x, dt = y, db = o.h - y;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) nx = -1; else if (m === dr) nx = 1;
      else if (m === dt) ny = -1; else ny = 1;
      const amp = mag * p.refraction / Math.max(1, short / 2);
      const i = (py * cw + px) * 4;
      img.data[i] = Math.max(0, Math.min(255, Math.round(128 + nx * amp * 127)));
      img.data[i + 1] = Math.max(0, Math.min(255, Math.round(128 + ny * amp * 127)));
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = cv.toDataURL('image/png');
  if (mapCache.size >= MAX_CACHE) mapCache.delete(mapCache.keys().next().value as string);
  mapCache.set(key, url);
  return url;
}

const NS = 'http://www.w3.org/2000/svg';
function svgHost(): SVGSVGElement {
  let host = document.getElementById('tlj-rim-defs') as SVGSVGElement | null;
  if (!host) {
    host = document.createElementNS(NS, 'svg');
    host.setAttribute('id', 'tlj-rim-defs');
    host.setAttribute('width', '0'); host.setAttribute('height', '0');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.appendChild(host);
  }
  return host;
}

/** 文档级共享 filter：同尺寸棋子共用一张位移图 + 一棵 2 节点 filter 树 */
export function acquireRimFilter(o: EdgeOpts, p: EdgeParams): string {
  const key = filterKey(o, p);
  const hit = registry.get(key);
  if (hit) { hit.refs++; return hit.url; }
  const map = bakeRimMap(o, p);
  if (!map) return '';
  const host = svgHost();
  const id = `tlj-rim-${key}`;
  const filter = document.createElementNS(NS, 'filter');
  filter.setAttribute('id', id);
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
  filter.setAttribute('x', '0'); filter.setAttribute('y', '0');
  filter.setAttribute('width', String(o.w)); filter.setAttribute('height', String(o.h));
  const feImage = document.createElementNS(NS, 'feImage');
  feImage.setAttribute('href', map);
  feImage.setAttribute('x', '0'); feImage.setAttribute('y', '0');
  feImage.setAttribute('width', String(o.w)); feImage.setAttribute('height', String(o.h));
  feImage.setAttribute('preserveAspectRatio', 'none');
  feImage.setAttribute('result', 'rimMap');
  filter.append(feImage);
  const d = Math.max(0, Math.min(0.4, o.dispersion ?? 0));
  if (d > 0.01) {
    // 真源 buildFilterTree 口径：R/G/B 三棵 feDisplacementMap + 通道隔离 + arithmetic 合成
    // alpha 行必须保持 `0 0 0 1 0`，否则 Chromium 把整层当透明丢弃（§51）
    const iso: Record<string, string> = {
      R: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
      G: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
      B: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',
    };
    const scales: [string, number][] = [['R', 1 - d], ['G', 1], ['B', 1 + d]];
    for (const [ch, k] of scales) {
      const node = document.createElementNS(NS, 'feDisplacementMap');
      node.setAttribute('in', 'SourceGraphic');
      node.setAttribute('in2', 'rimMap');
      node.setAttribute('scale', String(p.refraction * k));
      node.setAttribute('xChannelSelector', 'R');
      node.setAttribute('yChannelSelector', 'G');
      node.setAttribute('data-disp-channel', ch);
      node.setAttribute('result', `disp${ch}`);
      filter.appendChild(node);
      const cm = document.createElementNS(NS, 'feColorMatrix');
      cm.setAttribute('in', `disp${ch}`);
      cm.setAttribute('values', iso[ch]);
      cm.setAttribute('result', `ch${ch}`);
      filter.appendChild(cm);
    }
    const rg = document.createElementNS(NS, 'feComposite');
    rg.setAttribute('in', 'chR'); rg.setAttribute('in2', 'chG');
    rg.setAttribute('operator', 'arithmetic'); rg.setAttribute('k2', '1'); rg.setAttribute('k3', '1');
    rg.setAttribute('result', 'chRG'); filter.appendChild(rg);
    const rgb = document.createElementNS(NS, 'feComposite');
    rgb.setAttribute('in', 'chRG'); rgb.setAttribute('in2', 'chB');
    rgb.setAttribute('operator', 'arithmetic'); rgb.setAttribute('k2', '1'); rgb.setAttribute('k3', '1');
    filter.appendChild(rgb);
  } else {
    const disp = document.createElementNS(NS, 'feDisplacementMap');
    disp.setAttribute('in', 'SourceGraphic');
    disp.setAttribute('in2', 'rimMap');
    disp.setAttribute('scale', String(p.refraction));
    disp.setAttribute('xChannelSelector', 'R');
    disp.setAttribute('yChannelSelector', 'G');
    disp.setAttribute('data-disp-channel', 'G');
    filter.appendChild(disp);
  }
  host.appendChild(filter);
  const url = `url(#${id})`;
  registry.set(key, { url, refs: 1, el: filter });
  return url;
}

export function releaseRimFilter(o: EdgeOpts, p: EdgeParams): void {
  const key = filterKey(o, p);
  const hit = registry.get(key);
  if (!hit) return;
  hit.refs--;
  if (hit.refs <= 0) { hit.el.remove(); registry.delete(key); }
}

export function rimBackdrop(url: string, blur = 0): string {
  return `${blur > 0 ? `blur(${blur}px) ` : ''}${url}`;
}
export function filterCount(): number { return registry.size; }
