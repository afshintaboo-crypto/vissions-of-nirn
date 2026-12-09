// ---------------------------------------------------------------
// art.jsx - Modern Elder Scrolls Visual Components (SVG & CSS)
// Sharp, obsidian-and-gold architectural gauges, medallions, and
// shields replacing legacy PNG overlays with crisp scalable UI.
// ---------------------------------------------------------------
import React from 'react'
import {
  abilityMod, fmtMod, hpStatus, num, clamp,
  STRESS_MAX, RESOLVE_MAX, STRESS_THRESHOLDS, saveBonus,
} from './model.js'
import { Icon } from './icons.jsx'

// ---- Ability Block (STR..CHA) with base score, modifier & save ----
export function Medallion({ ability, char, onScore, onToggleSave, onRollCheck, onRollSave }) {
  const score = char.abilities[ability.key]
  const mod = abilityMod(score)
  const saveProf = !!char.saves?.[ability.key]
  const saveVal = saveBonus(char, ability.key)

  return (
    <div className={`ability-card ${saveProf ? 'save-proficient' : ''}`}>
      <div className="ab-head">
        <span className="ab-code">{ability.label}</span>
        <span className="ab-full">{ability.name}</span>
      </div>

      <button
        type="button"
        className="ab-mod-btn"
        onClick={onRollCheck}
        title={`Roll ${ability.name} check (${fmtMod(mod)})`}
      >
        <span className="ab-mod num">{fmtMod(mod)}</span>
        {onRollCheck && <span className="ab-roll-hint"><Icon name="d20" size={11} /></span>}
      </button>

      <div className="ab-score-row">
        <span className="ab-score-lbl">Score</span>
        <input
          className="ab-score-input num"
          type="number"
          inputMode="numeric"
          value={score ?? ''}
          aria-label={`${ability.name} score`}
          onChange={(e) => onScore(e.target.value === '' ? '' : clamp(Number(e.target.value), 0, 30))}
          onFocus={(e) => e.target.select()}
        />
      </div>

      <div className="ab-save-row">
        <button
          type="button"
          className={`ab-save-prof ${saveProf ? 'on' : ''}`}
          onClick={onToggleSave}
          aria-label={`Toggle ${ability.name} saving throw proficiency`}
          title={saveProf ? 'Proficient in saving throw (click to toggle)' : 'Not proficient (click to toggle)'}
        >
          <span className="prof-diamond" />
          <span>Save</span>
        </button>
        <button
          type="button"
          className="ab-save-val num"
          onClick={onRollSave}
          title={`Roll ${ability.name} saving throw (${fmtMod(saveVal)})`}
        >
          {fmtMod(saveVal)}
        </button>
      </div>
    </div>
  )
}

// ---- Angular Armor Class Shield ----
export function AcShield({ value, onChange, suggested }) {
  return (
    <div className="ac-emblem" title="Armor Class — tap value to edit">
      <svg className="ac-svg" viewBox="0 0 88 98" fill="none" aria-hidden="true">
        <path
          d="M44 3L82 17V47C82 71 65 86 44 95C23 86 6 71 6 47V17L44 3Z"
          fill="var(--bg-elevated)"
          stroke="var(--gold-dim)"
          strokeWidth="1.5"
        />
        <path
          d="M44 9L76 21V46.5C76 67 61.5 80 44 88.2C26.5 80 12 67 12 46.5V21L44 9Z"
          stroke="var(--border-default)"
          strokeWidth="1"
        />
      </svg>
      <span className="ac-lbl">AC</span>
      <input
        className="ac-input num"
        type="number"
        inputMode="numeric"
        value={value ?? ''}
        aria-label="Armor Class"
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        onFocus={(e) => e.target.select()}
      />
      {suggested && <span className="ac-hint">Eq {suggested}</span>}
    </div>
  )
}

// ---- Skyrim-Inspired Faceted Health Bar ----
export function HpBar({ hp }) {
  const max = Math.max(1, num(hp.max, 1))
  const cur = clamp(num(hp.current, 0), 0, max)
  const temp = Math.max(0, num(hp.temp, 0))
  const pct = (cur / max) * 100
  const tempPct = temp > 0 ? Math.min(100 - pct, (temp / max) * 100) : 0
  const st = hpStatus(hp)

  return (
    <div className={`hp-gauge state-${st.key}`} role="img" aria-label={`Hit Points ${cur} of ${max}, ${st.label}`}>
      <div className="hp-gauge-track">
        <span className="hp-gauge-notch n25" title="Critical threshold (25%)" />
        <span className="hp-gauge-notch n50" title="Bloodied threshold (50%)" />
        <span className="hp-gauge-fill" style={{ width: `${pct}%` }} />
        {tempPct > 0 && (
          <span className="hp-gauge-temp" style={{ left: `${pct}%`, width: `${tempPct}%` }} />
        )}
        <span className="hp-gauge-readout num">
          <Icon name="health" size={13} />
          <b>{cur}</b>
          <span className="slash">/</span>
          <span>{max}</span>
          {temp > 0 && <em className="temp-tag">+{temp} temp</em>}
        </span>
      </div>
    </div>
  )
}

// ---- Stress Track (0–10 with threshold markers at 2, 4, 6, 8, 10) ----
export function StressMeter({ value, onSet }) {
  const v = clamp(num(value, 0), 0, STRESS_MAX)
  return (
    <div className="track-meter stress-track" role="group" aria-label={`Stress ${v} of ${STRESS_MAX}`}>
      <div className="track-rail">
        <div className="track-rail-fill stress" style={{ width: `${(v / STRESS_MAX) * 100}%` }} />
      </div>
      <div className="track-nodes">
        {Array.from({ length: STRESS_MAX + 1 }, (_, i) => {
          const isThreshold = STRESS_THRESHOLDS.includes(i)
          const filled = i > 0 && i <= v
          const current = i === v
          return (
            <button
              key={i}
              type="button"
              className={`track-node ${filled ? 'filled' : ''} ${current ? 'current' : ''} ${isThreshold ? 'threshold' : ''}`}
              onClick={() => onSet(i)}
              aria-label={`Set stress to ${i}${isThreshold ? ' (Resolve loss threshold)' : ''}`}
              title={isThreshold ? `Stress ${i} — costs 1 Resolve` : `Stress ${i}`}
            >
              <span className="node-pip" />
              <span className="node-num num">{i}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---- Resolve Track (0–6, emerald / gold warded segments) ----
export function ResolveMeter({ value, onSet }) {
  const v = clamp(num(value, 0), 0, RESOLVE_MAX)
  return (
    <div className="resolve-track" role="group" aria-label={`Resolve ${v} of ${RESOLVE_MAX}`}>
      {Array.from({ length: RESOLVE_MAX }, (_, i) => {
        const n = i + 1
        const filled = n <= v
        return (
          <button
            key={n}
            type="button"
            className={`resolve-seg ${filled ? 'filled' : ''} ${v === 0 ? 'shattered' : v <= 2 ? 'low' : ''}`}
            onClick={() => onSet(v === n ? i : n)}
            aria-label={`Set resolve to ${n}`}
            title={`Resolve ${n} of ${RESOLVE_MAX}`}
          >
            <span className="resolve-bar" />
            <span className="resolve-num num">{n}</span>
          </button>
        )
      })}
    </div>
  )
}

// ---- Subtle Nordic Architectural Frame ----
export function IronFrame({ children, className = '' }) {
  return (
    <div className={`nordic-frame ${className}`}>
      <span className="nf-corner tl" aria-hidden="true" />
      <span className="nf-corner tr" aria-hidden="true" />
      <span className="nf-corner bl" aria-hidden="true" />
      <span className="nf-corner br" aria-hidden="true" />
      {children}
    </div>
  )
}

// ---- Hairline Tamrielic Rule ----
export function Banner({ label }) {
  return (
    <div className="orn-divider" aria-hidden={!label}>
      <span className="orn-line" />
      {label ? <span className="orn-label">{label}</span> : <span className="orn-gem" />}
      <span className="orn-line" />
    </div>
  )
}
