// ---------------------------------------------------------------
// art.jsx - components built on top of the Weathered Explorer's Folio art.
// The PNGs in /public/art are the frames; we lay live numbers over them.
// ---------------------------------------------------------------
import React from 'react'
import { abilityMod, fmtMod, hpStatus, num, clamp, STRESS_MAX, RESOLVE_MAX, STRESS_THRESHOLDS, saveBonus, profBonus } from './model.js'

const A = (name) => `${import.meta.env.BASE_URL}art/${name}`

// ---- Ability medallion (STR..CHA) ----
export function Medallion({ ability, char, onScore, onToggleSave }) {
  const score = char.abilities[ability.key]
  const mod = abilityMod(score)
  const saveProf = !!char.saves?.[ability.key]
  return (
    <div className="medallion" title={ability.name}>
      <img src={A('ability_medallion.png')} alt="" draggable="false" />
      <span className="m-label">{ability.label}</span>
      <span className="m-mod">{fmtMod(mod)}</span>
      <button type="button" className={`m-save ${saveProf ? 'on' : ''}`} onClick={onToggleSave} aria-label={`${ability.name} saving throw proficiency`}>
        <i />Save {fmtMod(saveBonus(char, ability.key))}
      </button>
      <input
        className="m-score"
        type="number"
        inputMode="numeric"
        value={score ?? ''}
        aria-label={`${ability.name} score`}
        onChange={(e) => onScore(e.target.value === '' ? '' : clamp(Number(e.target.value), 0, 30))}
        onFocus={(e) => e.target.select()}
      />
    </div>
  )
}

// ---- Carved AC shield ----
export function AcShield({ value, onChange }) {
  return (
    <div className="shield">
      <img src={A('ac_shield.png')} alt="" draggable="false" />
      <span className="s-label">AC</span>
      <input
        className="s-value"
        type="number"
        inputMode="numeric"
        value={value ?? ''}
        aria-label="Armor Class"
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        onFocus={(e) => e.target.select()}
      />
    </div>
  )
}

// ---- Notched HP bar ----
export function HpBar({ hp }) {
  const max = Math.max(1, num(hp.max, 1))
  const cur = clamp(num(hp.current, 0), 0, max)
  const pct = (cur / max) * 100
  const st = hpStatus(hp)
  return (
    <div className={`hpbar ${st.key}`} role="img" aria-label={`HP ${cur} of ${max}, ${st.label}`}>
      {/* glow behind the printed "CRITICAL" / "BLOODIED" labels */}
      <span className={`hp-glow crit ${st.key === 'critical' || st.key === 'down' ? 'on' : ''}`} />
      <span className={`hp-glow blood ${st.key === 'bloodied' ? 'on' : ''}`} />
      <img src={A('hp_bar.png')} alt="" draggable="false" />
      <span className="hp-fill" style={{ width: `${(pct / 100) * 93.2}%` }} />
      <span className="hp-text">{cur} / {max}{num(hp.temp) > 0 ? `  (+${hp.temp})` : ''}</span>
    </div>
  )
}

// ---- Stress meter (0-10) ----
export function StressMeter({ value, onSet }) {
  const v = clamp(num(value, 0), 0, STRESS_MAX)
  return (
    <div className="meter stress-meter">
      <img src={A('stress_meter.png')} alt="" draggable="false" />
      {Array.from({ length: STRESS_MAX + 1 }, (_, i) => (
        <button
          key={i}
          type="button"
          className={`node ${i > 0 && i <= v ? 'filled' : ''} ${i === v ? 'current' : ''} ${STRESS_THRESHOLDS.includes(i) ? 'threshold' : ''}`}
          style={{ left: `${((70 + i * 106) / 1200) * 100}%` }}
          onClick={() => onSet(i)}
          aria-label={`Set stress to ${i}`}
        />
      ))}
    </div>
  )
}

// ---- Resolve meter (1-6, can drop to 0 = Shattered) ----
export function ResolveMeter({ value, onSet }) {
  const v = clamp(num(value, 0), 0, RESOLVE_MAX)
  return (
    <div className="meter resolve-meter">
      <img src={A('resolve_meter.png')} alt="" draggable="false" />
      {Array.from({ length: RESOLVE_MAX }, (_, i) => (
        <button
          key={i}
          type="button"
          className={`node ${i + 1 <= v ? 'filled' : ''} ${i + 1 === v ? 'current' : ''}`}
          style={{ left: `${((70 + i * 212) / 1200) * 100}%` }}
          onClick={() => onSet(v === i + 1 ? i : i + 1)}
          aria-label={`Set resolve to ${i + 1}`}
        />
      ))}
    </div>
  )
}

// ---- Decorative iron corners for a page ----
export function IronFrame({ children, className = '' }) {
  return (
    <div className={`iron-frame ${className}`}>
      <img className="corner tl" src={A('iron_corner_tl.png')} alt="" draggable="false" />
      <img className="corner tr" src={A('iron_corner_tr.png')} alt="" draggable="false" />
      <img className="corner bl" src={A('iron_corner_bl.png')} alt="" draggable="false" />
      <img className="corner br" src={A('iron_corner_br.png')} alt="" draggable="false" />
      {children}
    </div>
  )
}

export function Banner() {
  return <img className="banner" src={A('bronze_compass_banner.png')} alt="" draggable="false" />
}

export const watermark = (name) => A(`watermark_${name}.png`)
