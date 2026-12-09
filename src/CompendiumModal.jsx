// ---------------------------------------------------------------
// CompendiumModal.jsx - Searchable Browser for Spells & Abilities
// ---------------------------------------------------------------
import React, { useEffect, useMemo, useState } from 'react'
import { useDb } from './db.js'
import { Btn, SearchInput, Badge, EmptyState } from './ui.jsx'
import { Icon } from './icons.jsx'

export function SpellCompendiumModal({ onClose, onPick, title = 'Spell Compendium', existingNames = [] }) {
  const known = useMemo(() => new Set(existingNames.map((n) => (n || '').toLowerCase().trim())), [existingNames])
  const { data: spells, loading, error } = useDb('spells', true)
  const [q, setQ] = useState('')
  const [lvl, setLvl] = useState('all')
  const [school, setSchool] = useState('all')
  const [limit, setLimit] = useState(40)
  const [expanded, setExpanded] = useState(null)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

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
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="modal-head-title">
            <Icon name="grimoire" size={17} className="txt-magicka" />
            <div>
              <h3>{title}</h3>
              {spells && <small className="num">{filtered.length.toLocaleString()} matching spells</small>}
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="modal-filters">
          <SearchInput
            value={q}
            autoFocus
            placeholder="Search 1,955+ spells by name, school, class, or effect…"
            onChange={(v) => { setQ(v); setLimit(40) }}
          />
          <div className="filter-row">
            <select value={lvl} onChange={(e) => { setLvl(e.target.value); setLimit(40) }} aria-label="Filter by spell level">
              <option value="all">All Levels</option>
              <option value="0">Cantrip (0)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={String(n)}>Level {n}</option>)}
            </select>
            <select value={school} onChange={(e) => { setSchool(e.target.value); setLimit(40) }} aria-label="Filter by spell school">
              <option value="all">All Schools</option>
              {schools.map((sc) => <option key={sc} value={sc}>{sc}</option>)}
            </select>
          </div>
        </div>

        <div className="modal-body">
          {loading && <div className="loading-strip"><Icon name="refresh" size={15} className="spin" /> Unrolling the Arcane Compendium…</div>}
          {error && <p className="alert-box danger"><Icon name="warn" size={14} /> {error}</p>}
          {!loading && filtered.slice(0, limit).map((s, idx) => {
            const rowKey = `${s.id}-${idx}`
            const isOpen = expanded === rowKey
            const isKnown = known.has(s.name.toLowerCase().trim())
            return (
              <div className={`comp-card ${isOpen ? 'open' : ''}`} key={rowKey}>
                <div className="comp-top" onClick={() => setExpanded(isOpen ? null : rowKey)}>
                  <div className="comp-title">
                    <div className="comp-name-row">
                      <b>{s.name}</b>
                      <Badge tone={s.level === 0 ? 'silver' : 'magicka'}>
                        {s.level === 0 ? 'Cantrip' : `Lv ${s.level}`}
                      </Badge>
                    </div>
                    <small>
                      {s.school}
                      {s.concentration ? ' · Concentration' : ''}
                      {s.ritual ? ' · Ritual' : ''}
                    </small>
                  </div>
                  <Btn
                    kind={isKnown ? 'ghost small' : 'gold small'}
                    icon={isKnown ? 'check' : 'plus'}
                    onClick={(e) => { e.stopPropagation(); onPick(s) }}
                  >
                    {isKnown ? 'Known' : 'Add'}
                  </Btn>
                </div>
                {isOpen && (
                  <div className="comp-detail">
                    <div className="spell-detail-meta">
                      <span><b>Cast:</b> {s.castTime}</span>
                      <span><b>Range:</b> {s.range}</span>
                      <span><b>Duration:</b> {s.duration}</span>
                      {s.components && <span><b>Components:</b> {s.components}</span>}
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
            <Btn kind="add" onClick={() => setLimit((l) => l + 50)}>
              Show more ({(filtered.length - limit).toLocaleString()} remaining)
            </Btn>
          )}
          {!loading && filtered.length === 0 && (
            <EmptyState icon="search" title="No spells match your search" hint="Adjust the search text, level, or school filter." />
          )}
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

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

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
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="modal-head-title">
            <Icon name="award" size={17} className="txt-gold" />
            <div>
              <h3>{title}</h3>
              {abilities && <small className="num">{filtered.length.toLocaleString()} matching abilities</small>}
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="modal-filters">
          <SearchInput
            value={q}
            autoFocus
            placeholder="Search 1,140+ feats & class abilities…"
            onChange={(v) => { setQ(v); setLimit(40) }}
          />
          <div className="chip-row">
            {[['all', 'All'], ['Feat', 'Feats'], ['Class Feature', 'Class Features']].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`chip ${kind === k ? 'on' : ''}`}
                onClick={() => { setKind(k); setLimit(40) }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="modal-body">
          {loading && <div className="loading-strip"><Icon name="refresh" size={15} className="spin" /> Consulting the Hall of Valor…</div>}
          {error && <p className="alert-box danger"><Icon name="warn" size={14} /> {error}</p>}
          {!loading && filtered.slice(0, limit).map((a, idx) => {
            const rowKey = `${a.id}-${idx}`
            const isOpen = expanded === rowKey
            return (
              <div className={`comp-card ${isOpen ? 'open' : ''}`} key={rowKey}>
                <div className="comp-top" onClick={() => setExpanded(isOpen ? null : rowKey)}>
                  <div className="comp-title">
                    <div className="comp-name-row">
                      <b>{a.name}</b>
                      <Badge tone={a.kind === 'Feat' ? 'gold' : 'silver'}>{a.kind}</Badge>
                    </div>
                    <small>{a.source}{a.prereq ? ` · Req: ${a.prereq}` : ''}</small>
                  </div>
                  <Btn kind="gold small" icon="plus" onClick={(e) => { e.stopPropagation(); onPick(a) }}>
                    Grant
                  </Btn>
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
            <Btn kind="add" onClick={() => setLimit((l) => l + 50)}>
              Show more ({(filtered.length - limit).toLocaleString()} remaining)
            </Btn>
          )}
          {!loading && filtered.length === 0 && (
            <EmptyState icon="search" title="No abilities match your search" hint="Try a different keyword or category." />
          )}
        </div>
      </div>
    </div>
  )
}
