// ---------------------------------------------------------------
// DiceRoller.jsx - Tabletop Dice Tray & Floating Roll Result Banner
// ---------------------------------------------------------------
import React, { useEffect, useState } from 'react'
import { useDiceLog, rollD20, rollFormula, clearRollHistory, dismissLatestRoll, setDiceTrayOpen } from './dice.js'
import { Icon } from './icons.jsx'
import { Btn } from './ui.jsx'

const DICE_SET = ['1d4', '1d6', '1d8', '1d10', '1d12', '1d20', '1d100']

export function DiceBanner() {
  const { latest } = useDiceLog()

  useEffect(() => {
    if (!latest) return
    const t = setTimeout(() => dismissLatestRoll(), 5500)
    return () => clearTimeout(t)
  }, [latest?.id])

  if (!latest) return null
  return (
    <div className={`roll-banner ${latest.crit || ''}`} role="status" aria-live="polite">
      <div className="roll-banner-ico">
        <Icon name="d20" size={20} />
      </div>
      <div className="roll-banner-body">
        <div className="roll-banner-top">
          <span className="roll-label">{latest.label}</span>
          {latest.mode && latest.mode !== 'normal' && (
            <span className="roll-mode">{latest.mode === 'adv' ? 'ADV' : 'DIS'}</span>
          )}
          {latest.crit === 'crit' && <span className="roll-crit crit">NAT 20</span>}
          {latest.crit === 'fumble' && <span className="roll-crit fumble">NAT 1</span>}
        </div>
        <div className="roll-detail num">{latest.detail}</div>
      </div>
      <div className="roll-total num">{latest.total}</div>
      <button type="button" className="icon-btn" onClick={dismissLatestRoll} aria-label="Dismiss roll">
        <Icon name="close" size={14} />
      </button>
    </div>
  )
}

export function DiceTrayPanel({ inline = false }) {
  const { history, trayOpen } = useDiceLog()
  const [custom, setCustom] = useState('')
  const [mode, setMode] = useState('normal')

  if (!inline && !trayOpen) return null

  const submitCustom = (e) => {
    e.preventDefault()
    if (!custom.trim()) return
    rollFormula(custom.trim(), `Custom (${custom.trim()})`)
    setCustom('')
  }

  const content = (
    <div className={inline ? 'dice-inline' : 'dice-drawer'}>
      <header className="dice-head">
        <div className="dice-head-title">
          <Icon name="d20" size={16} className="txt-gold" />
          <h3>Dice Roller</h3>
        </div>
        <div className="dice-head-actions">
          {history.length > 0 && (
            <button type="button" className="btn-link" onClick={clearRollHistory}>
              Clear log
            </button>
          )}
          {!inline && (
            <button type="button" className="icon-btn" onClick={() => setDiceTrayOpen(false)} aria-label="Close dice tray">
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
      </header>

      <div className="dice-mode-bar" role="group" aria-label="d20 Roll Mode">
        {[
          ['normal', 'Normal'],
          ['adv', 'Advantage'],
          ['dis', 'Disadvantage'],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            className={`seg-btn ${mode === k ? 'on' : ''}`}
            onClick={() => setMode(k)}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="dice-quick-grid">
        {DICE_SET.map((expr) => (
          <button
            key={expr}
            type="button"
            className={`die-btn num ${expr === '1d20' ? 'primary-die' : ''}`}
            onClick={() => {
              if (expr === '1d20') rollD20(0, 'd20 Roll', mode)
              else rollFormula(expr, expr.toUpperCase())
            }}
          >
            {expr.replace('1', '')}
          </button>
        ))}
      </div>

      <form className="dice-formula-form" onSubmit={submitCustom}>
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Formula (e.g. 2d6+4, 1d8+1d4)"
          aria-label="Custom dice formula"
        />
        <Btn kind="gold small" type="submit" disabled={!custom.trim()}>Roll</Btn>
      </form>

      <div className="dice-log">
        {history.length === 0 ? (
          <p className="dice-empty">Click any die, attack, ability, or skill to roll.</p>
        ) : (
          history.slice(0, 10).map((r) => (
            <div key={r.id} className={`dice-log-row ${r.crit || ''}`}>
              <div className="dice-log-info">
                <b>{r.label}</b>
                <small className="num">{r.detail}</small>
              </div>
              <span className={`dice-log-total num ${r.crit || ''}`}>{r.total}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )

  if (inline) return content

  return (
    <div className="drawer-backdrop" onClick={() => setDiceTrayOpen(false)}>
      <div className="drawer-shell" onClick={(e) => e.stopPropagation()}>
        {content}
      </div>
    </div>
  )
}
