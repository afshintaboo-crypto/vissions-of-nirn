// ---------------------------------------------------------------
// dice.js - Lightweight tabletop dice roller & roll log store
// Pure client-side session helper; never modifies character data.
// ---------------------------------------------------------------
import { useSyncExternalStore } from 'react'

const MAX_LOG = 24

let rollState = {
  history: [],
  trayOpen: false,
  latest: null,
}

const listeners = new Set()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }

function d(sides) {
  return Math.floor(Math.random() * sides) + 1
}

function recordRoll(entry) {
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    ...entry,
  }
  rollState = {
    ...rollState,
    latest: item,
    history: [item, ...rollState.history].slice(0, MAX_LOG),
  }
  emit()
  return item
}

export function rollD20(modifier = 0, label = 'd20 Roll', mode = 'normal') {
  const mod = Number(modifier) || 0
  const r1 = d(20)
  const r2 = mode !== 'normal' ? d(20) : null
  const kept = mode === 'adv' ? Math.max(r1, r2) : mode === 'dis' ? Math.min(r1, r2) : r1
  const total = kept + mod
  const crit = kept === 20 ? 'crit' : kept === 1 ? 'fumble' : null
  const modStr = mod === 0 ? '' : mod > 0 ? ` + ${mod}` : ` − ${Math.abs(mod)}`
  const diceDetail = r2 !== null ? `[${r1}, ${r2} → ${kept}]${modStr}` : `[${r1}]${modStr}`
  return recordRoll({
    kind: 'd20',
    label,
    mode,
    formula: `1d20${mod >= 0 ? (mod ? `+${mod}` : '') : mod}`,
    total,
    natural: kept,
    detail: diceDetail,
    crit,
  })
}

export function rollFormula(expr, label = 'Dice Roll') {
  const clean = String(expr || '').replace(/\s+/g, '').replace(/−/g, '-')
  if (!clean) return null
  const tokenRe = /([+-]?)(\d*d\d+|\d+)/gi
  const matches = [...clean.matchAll(tokenRe)]
  if (!matches.length) return null

  let total = 0
  const parts = []
  let naturalD20 = null
  let crit = null

  for (const m of matches) {
    const sign = m[1] === '-' ? -1 : 1
    const token = m[2].toLowerCase()
    if (token.includes('d')) {
      const [cStr, sStr] = token.split('d')
      const count = Math.min(20, Math.max(1, Number(cStr || 1)))
      const sides = Math.min(100, Math.max(2, Number(sStr || 6)))
      const rolls = Array.from({ length: count }, () => d(sides))
      const sum = rolls.reduce((a, b) => a + b, 0)
      total += sign * sum
      if (count === 1 && sides === 20 && matches.length <= 2) {
        naturalD20 = rolls[0]
        crit = rolls[0] === 20 ? 'crit' : rolls[0] === 1 ? 'fumble' : null
      }
      const prefix = parts.length ? (sign < 0 ? ' − ' : ' + ') : (sign < 0 ? '−' : '')
      parts.push(`${prefix}[${rolls.join(', ')}]`)
    } else {
      const val = Number(token)
      total += sign * val
      const prefix = parts.length ? (sign < 0 ? ' − ' : ' + ') : (sign < 0 ? '−' : '')
      parts.push(`${prefix}${val}`)
    }
  }

  return recordRoll({
    kind: 'formula',
    label,
    formula: clean,
    total,
    natural: naturalD20,
    detail: parts.join(''),
    crit,
  })
}

export function clearRollHistory() {
  rollState = { ...rollState, history: [], latest: null }
  emit()
}

export function dismissLatestRoll() {
  rollState = { ...rollState, latest: null }
  emit()
}

export function setDiceTrayOpen(open) {
  rollState = { ...rollState, trayOpen: typeof open === 'function' ? open(rollState.trayOpen) : !!open }
  emit()
}

export function useDiceLog() {
  return useSyncExternalStore(subscribe, () => rollState)
}
