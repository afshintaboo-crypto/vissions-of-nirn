// ---------------------------------------------------------------
// CompendiumModal.jsx - fast searchable browser for Spells & Abilities
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { useDb } from './db.js'
import { Btn } from './ui.jsx'

export function SpellCompendiumModal({ onClose, onPick, title = 'Spell Compendium', existingNames = [] }) {
  const known = useMemo(() => new Set(existingNames.map((n) => (n || '').toLowerCase().trim())), [existingNames])
  const { data: spells, loading, error } = useDb('spells', true)
  const [q, setQ] = useState('')
  const [lvl, setLvl] = useState('all')
  const [school, setSchool] = useState('all')
  const [limit, setLimit] = useState(40)
  const [expanded, setExpanded] = useState(null)

  const schools = useMemo(() => {
    if (!spells) return []
    return [...new Set(spells.map((s) => s.school).filter(Boolean))].sort()
  }, [spells])

  const filtered = useMemo(() => {
    if (!spells) return []
    const needle = q.trim().toLowerCase()
    return spells.filter((s) => {
      if (lvl !== 'all' && String(s.level) !== lvl) return false
      if (school !== 'all' && s.school !== school) return false
      if (!needle) return true
      return (
        s.name.toLowerCase().includes(needle) ||
        (s.school || '').toLowerCase().includes(needle) ||
        (s.classes || []).some((c) => c.toLowerCase().includes(needle)) ||
        (s.desc || '').toLowerCase().includes(needle)
      )
    })
  }, [spells, q, lvl, school])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="modal-filters">
          <input
            className="search-input"
            placeholder="Search 1,955+ spells (name, class, effect)…"
            value={q}
            autoFocus
            onChange={(e) => { setQ(e.target.value); setLimit(40) }}
          />
          <div className="filter-row">
            <select value={lvl} onChange={(e) => { setLvl(e.target.value); setLimit(40) }}>
              <option value="all">All Levels</option>
              <option value="0">Cantrip (0)</option>
              {[1,2,3,4,5,6,7,8,9].map((n) => <option key={n} value={String(n)}>Level {n}</option>)}
            </select>
            <select value={school} onChange={(e) => { setSchool(e.target.value); setLimit(40) }}>
              <option value="all">All Schools</option>
              {schools.map((sc) => <option key={sc} value={sc}>{sc}</option>)}
            </select>
          </div>
          {spells && <p className="hint-inline">{filtered.length} matching spells</p>}
        </div>

        <div className="modal-body">
          {loading && <p className="empty">Unrolling the Arcane Compendium…</p>}
          {error && <p className="warn">{error}</p>}
          {!loading && filtered.slice(0, limit).map((s, idx) => {
            const rowKey = `${s.id}-${idx}`
            const isOpen = expanded === rowKey
            return (
              <div className="comp-card" key={rowKey}>
                <div className="comp-top" onClick={() => setExpanded(isOpen ? null : rowKey)}>
                  <div className="comp-title">
                    <b>{s.name}</b>
                    <small>
                      {s.level === 0 ? 'Cantrip' : `Level ${s.level}`} · {s.school}
                      {s.concentration ? ' · Conc.' : ''}
                      {s.ritual ? ' · Ritual' : ''}
                    </small>
                  </div>
                  <Btn kind={known.has(s.name.toLowerCase().trim()) ? 'small' : 'small good'} onClick={(e) => { e.stopPropagation(); onPick(s) }}>
                    {known.has(s.name.toLowerCase().trim()) ? '✓ Known' : '＋ Add'}
                  </Btn>
                </div>
                {isOpen && (
                  <div className="comp-detail">
                    <div className="comp-meta">
                      <span><b>Cast:</b> {s.castTime}</span>
                      <span><b>Range:</b> {s.range}</span>
                      <span><b>Duration:</b> {s.duration}</span>
                      {s.components && <span><b>Comp:</b> {s.components}</span>}
                      {s.classes?.length > 0 && <span><b>Classes:</b> {s.classes.join(', ')}</span>}
                    </div>
                    <p>{s.desc}</p>
                    {s.higherLevel && <p><b>At Higher Levels:</b> {s.higherLevel}</p>}
                    {s.source && <small className="src">{s.source}</small>}
                  </div>
                )}
              </div>
            )
          })}
          {filtered.length > limit && (
            <Btn kind="add" onClick={() => setLimit((l) => l + 50)}>Show more ({filtered.length - limit} remaining)</Btn>
          )}
          {!loading && filtered.length === 0 && <p className="empty">No spells match your search.</p>}
        </div>
      </div>
    </div>
  )
}

export function AbilityCompendiumModal({ onClose, onPick, title = 'Ability & Feat Compendium' }) {
  const { data: abilities, loading, error } = useDb('abilities', true)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [limit, setLimit] = useState(40)
  const [expanded, setExpanded] = useState(null)

  const filtered = useMemo(() => {
    if (!abilities) return []
    const needle = q.trim().toLowerCase()
    return abilities.filter((a) => {
      if (kind !== 'all' && a.kind !== kind) return false
      if (!needle) return true
      return (
        a.name.toLowerCase().includes(needle) ||
        (a.source || '').toLowerCase().includes(needle) ||
        (a.desc || '').toLowerCase().includes(needle)
      )
    })
  }, [abilities, q, kind])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="modal-filters">
          <input
            className="search-input"
            placeholder="Search 1,140+ feats & class abilities…"
            value={q}
            autoFocus
            onChange={(e) => { setQ(e.target.value); setLimit(40) }}
          />
          <div className="pill-tabs">
            {[['all', 'All'], ['Feat', 'Feats'], ['Class Feature', 'Class Features']].map(([k, lbl]) => (
              <button key={k} type="button" className={`chip ${kind === k ? 'on' : ''}`} onClick={() => { setKind(k); setLimit(40) }}>{lbl}</button>
            ))}
          </div>
          {abilities && <p className="hint-inline">{filtered.length} matching abilities</p>}
        </div>

        <div className="modal-body">
          {loading && <p className="empty">Consulting the Hall of Valor…</p>}
          {error && <p className="warn">{error}</p>}
          {!loading && filtered.slice(0, limit).map((a, idx) => {
            const rowKey = `${a.id}-${idx}`
            const isOpen = expanded === rowKey
            return (
              <div className="comp-card" key={rowKey}>
                <div className="comp-top" onClick={() => setExpanded(isOpen ? null : rowKey)}>
                  <div className="comp-title">
                    <b>{a.name}</b>
                    <small>{a.kind} · {a.source}{a.prereq ? ` · Req: ${a.prereq}` : ''}</small>
                  </div>
                  <Btn kind="small good" onClick={(e) => { e.stopPropagation(); onPick(a) }}>＋ Grant</Btn>
                </div>
                {isOpen && (
                  <div className="comp-detail">
                    <p>{a.desc}</p>
                  </div>
                )}
              </div>
            )
          })}
          {filtered.length > limit && (
            <Btn kind="add" onClick={() => setLimit((l) => l + 50)}>Show more ({filtered.length - limit} remaining)</Btn>
          )}
          {!loading && filtered.length === 0 && <p className="empty">No abilities match your search.</p>}
        </div>
      </div>
    </div>
  )
}
