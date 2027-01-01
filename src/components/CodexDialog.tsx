import type { CSSProperties } from 'react';
import { XIcon } from '../icons/UiIcons';
import { DESSERTS, DESSERT_BY_ID, type DessertId } from '../game/recipes';
import { PURITY_LABELS } from '../game/logic';
import { DessertIcon } from '../icons/DessertIcon';

interface Props { open: boolean; discovered: DessertId[]; onClose: () => void }

export function CodexDialog({ open, discovered, onClose }: Props) {
  if (!open) return null;
  const have = new Set(discovered);
  return (
    <div className="tlj-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="tlj-panel tlj-codex" role="dialog" aria-modal="true" aria-label="甜品图鉴">
        <div className="tlj-panel-head">
          <div><strong>甜品图鉴</strong><small>已发现 {have.size} / 16</small></div>
          <button className="tlj-icon-btn" onClick={onClose} aria-label="关闭图鉴"><XIcon size={18} /></button>
        </div>
        <div className="tlj-codex-grid">
          {DESSERTS.map((d) => {
            const on = have.has(d.id);
            return (
              <div className="tlj-codex-card" key={d.id} data-locked={!on || undefined}
                style={{ '--sugar': d.color } as CSSProperties}>
                <span className="tlj-codex-icon">
                  <DessertIcon id={d.id} size={34} color={d.color} silhouette={!on} />
                </span>
                <strong>{on ? d.name : '未发现'}</strong>
                <small>{on ? (d.note || `T${d.tier} 基础原料`) : `T${d.tier} · 待炼金`}</small>
                {on && d.formula && (
                  <span className="tlj-codex-formula">
                    {DESSERT_BY_ID[d.formula[0]].name} + {DESSERT_BY_ID[d.formula[1]].name}
                  </span>
                )}
                {!on && <span className="tlj-codex-shadow" aria-hidden="true" />}
              </div>
            );
          })}
        </div>
        <p className="tlj-panel-note">
          同种甜品相撞可提纯至 5 级（{PURITY_LABELS[5]}），棋盘角标 ×N 表示纯度；异种按配方炼出新甜品。
        </p>
      </div>
    </div>
  );
}
