// ---------------------------------------------------------------
// formulaEval.js - Safe, validated expression & dice formula evaluator.
// Never uses eval() or Function(). Supports arithmetic, comparisons,
// ternaries, string literals, and whitelisted math helpers.
// ---------------------------------------------------------------

const MATH_FNS = {
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  max: Math.max,
  min: Math.min,
  abs: Math.abs,
  clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
}

function tokenize(expr) {
  const tokens = []
  let i = 0
  while (i < expr.length) {
    const ch = expr[i]
    if (/\s/.test(ch)) { i++; continue }
    if (ch === '"' || ch === "'") {
      const quote = ch
      i++
      let str = ''
      while (i < expr.length && expr[i] !== quote) {
        str += expr[i++]
      }
      i++
      tokens.push({ type: 'str', value: str })
      continue
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(expr[i + 1] || ''))) {
      let num = ''
      while (i < expr.length && /[\d.]/.test(expr[i])) num += expr[i++]
      tokens.push({ type: 'num', value: Number(num) })
      continue
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = ''
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++]
      tokens.push({ type: 'id', value: id })
      continue
    }
    const two = expr.slice(i, i + 2)
    if (['>=', '<=', '==', '!=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two })
      i += 2
      continue
    }
    if ('+-*/%()?:><,!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch })
      i++
      continue
    }
    throw new Error(`Unexpected character "${ch}" in formula`)
  }
  return tokens
}

export function evalFormula(expr, vars = {}) {
  if (expr === undefined || expr === null || expr === '') return 0
  if (typeof expr === 'number') return Number.isFinite(expr) ? expr : 0
  const trimmed = String(expr).trim()
  if (!trimmed) return 0
  // Fast path for pure dice expressions like "1d8" or "2d6"
  if (/^\d+d\d+$/i.test(trimmed)) return trimmed

  const tokens = tokenize(trimmed)
  let pos = 0
  const peek = () => tokens[pos]
  const next = () => tokens[pos++]

  function parseTernary() {
    const cond = parseOr()
    if (peek()?.value === '?') {
      next()
      const a = parseTernary()
      if (next()?.value !== ':') throw new Error('Expected ":" in ternary expression')
      const b = parseTernary()
      return cond ? a : b
    }
    return cond
  }

  function parseOr() {
    let left = parseAnd()
    while (peek()?.value === '||') {
      next()
      const right = parseAnd()
      left = Boolean(left) || Boolean(right)
    }
    return left
  }

  function parseAnd() {
    let left = parseCompare()
    while (peek()?.value === '&&') {
      next()
      const right = parseCompare()
      left = Boolean(left) && Boolean(right)
    }
    return left
  }

  function parseCompare() {
    let left = parseAdd()
    while (['>=', '<=', '>', '<', '==', '!='].includes(peek()?.value)) {
      const op = next().value
      const right = parseAdd()
      if (op === '>=') left = left >= right
      else if (op === '<=') left = left <= right
      else if (op === '>') left = left > right
      else if (op === '<') left = left < right
      else if (op === '==') left = left == right
      else if (op === '!=') left = left != right
    }
    return left
  }

  function parseAdd() {
    let left = parseMul()
    while (peek()?.value === '+' || peek()?.value === '-') {
      const op = next().value
      const right = parseMul()
      if (op === '+') {
        left = (typeof left === 'string' || typeof right === 'string')
          ? `${left}${right}`
          : Number(left) + Number(right)
      } else {
        left = Number(left) - Number(right)
      }
    }
    return left
  }

  function parseMul() {
    let left = parseUnary()
    while (['*', '/', '%'].includes(peek()?.value)) {
      const op = next().value
      const right = parseUnary()
      if (op === '*') left = Number(left) * Number(right)
      else if (op === '/') left = Number(right) === 0 ? 0 : Number(left) / Number(right)
      else left = Number(right) === 0 ? 0 : Number(left) % Number(right)
    }
    return left
  }

  function parseUnary() {
    if (peek()?.value === '-') { next(); return -Number(parseUnary()) }
    if (peek()?.value === '!') { next(); return !parseUnary() }
    return parsePrimary()
  }

  function parsePrimary() {
    const t = next()
    if (!t) throw new Error('Unexpected end of formula')
    if (t.type === 'num' || t.type === 'str') return t.value
    if (t.type === 'id') {
      if (peek()?.value === '(') {
        next()
        const args = []
        if (peek()?.value !== ')') {
          args.push(parseTernary())
          while (peek()?.value === ',') {
            next()
            args.push(parseTernary())
          }
        }
        if (next()?.value !== ')') throw new Error('Expected ")"')
        const fn = MATH_FNS[t.value]
        if (!fn) throw new Error(`Unknown function "${t.value}"`)
        return fn(...args)
      }
      if (t.value === 'true') return true
      if (t.value === 'false') return false
      if (t.value in vars) return vars[t.value]
      // Support dice tokens like d6 / d8 if referenced directly
      return 0
    }
    if (t.value === '(') {
      const val = parseTernary()
      if (next()?.value !== ')') throw new Error('Expected ")"')
      return val
    }
    throw new Error(`Unexpected token "${t.value}"`)
  }

  const res = parseTernary()
  if (pos < tokens.length) throw new Error(`Unexpected trailing token "${tokens[pos].value}"`)
  return res
}

export function validateFormula(expr) {
  if (!expr || !String(expr).trim()) return { valid: true, error: '' }
  try {
    evalFormula(String(expr), {
      level: 5, classLevel: 5, pb: 3,
      str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10,
      strMod: 0, dexMod: 0, conMod: 0, intMod: 0, wisMod: 0, chaMod: 0,
      rageDamage: 2, bardicDie: '1d8', martialArtsDie: '1d6',
      sneakAttackDice: 3, superiorityDie: '1d8', psionicDie: '1d8',
    })
    return { valid: true, error: '' }
  } catch (err) {
    return { valid: false, error: err.message || 'Invalid formula' }
  }
}

export function resolveDiceFormula(diceFormula, vars = {}) {
  if (!diceFormula) return ''
  const raw = String(diceFormula).trim()
  if (!raw) return ''
  // Check if it's a pure dice string like "1d10 + classLevel" or "bardicDie" or "2d4 + intMod"
  const dicePlusMatch = raw.match(/^(\d+d\d+)\s*([+-])\s*(.+)$/i)
  if (dicePlusMatch) {
    const [, dicePart, sign, rest] = dicePlusMatch
    try {
      const val = Number(evalFormula(rest, vars))
      if (!Number.isFinite(val) || val === 0) return dicePart
      const signed = sign === '-' ? -val : val
      return signed >= 0 ? `${dicePart}+${signed}` : `${dicePart}${signed}`
    } catch {
      return raw
    }
  }
  if (/^\d+d\d+$/i.test(raw)) return raw
  try {
    const out = evalFormula(raw, vars)
    if (typeof out === 'string') return out
    if (typeof out === 'number') return String(out)
    return raw
  } catch {
    return raw
  }
}
