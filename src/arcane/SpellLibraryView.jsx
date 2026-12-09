// ---------------------------------------------------------------
// SpellLibraryView.jsx - Tab 1: Searchable 5e 2014 & Tamrielic Library
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { SearchInput, Btn, Badge, EmptyState } from '../ui.jsx'
import { Icon, SpellIcon } from '../icons.jsx'
import SpellDetailPanel from './SpellDetailPanel.jsx'
import { num } from '../model.js'
import {
  DND_SCHOOLS, ALL_ES_SCHOOLS, evaluateSpellEligibility,
} from '../spellRules.js'

const QUICK_FILTERS = [
  ['available', 'Available to Me'],
  ['all', 'All Spells'],
  ['cantrips', 'Cantrips'],
  ['combat', 'Combat'],
  ['healing', 'Healing'],
  ['utility', 'Utility'],
  ['ritual', 'Rituals'],
  ['concentration', 'Concentration'],
  ['homebrew', 'Homebrew'],
]

const CLASSES = ['all', 'Artificer', 'Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger', 'Sorcerer', 'Warlock', 'Wizard']
const DAMAGE_TYPES = ['all', 'acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder']
const SAVES = ['all', 'STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']

// Lightweight typo-tolerant fuzzy token check (1-char edit tolerance on words >= 5 chars)
function fuzzyMatch(haystack, needle) {
  if (haystack.includes(needle)) return true
  if (needle.length < 5) return false
  const words = haystack.split(/\s+/)
  for (const w of words) {
    if (Math.abs(w.length - needle.length) > 1) continue
    let diffs = 0
    const len = Math.min(w.length, needle.length)
    for (let i = 0; i < len; i++) {
      if (w[i] !== needle[i]) diffs++
      if (diffs > 1) break
    }
    if (diffs + Math.abs(w.length - needle.length) <= 1) return true
  }
  return false
}

export default function SpellLibraryView({
  char,
  rules,
  catalog,
  loading,
  isDm = false,
  onLearn,
  onRemove,
  onTogglePrepare,
  onToggleFavorite,
  onCast,
  onUpdateNotes,
  onDmEdit,
  onDmApprove,
}) {
  const [q, setQ] = useState('')
  const [quick, setQuick] = useState('available')
  const [showAdv, setShowAdv] = useState(false)
  const [cls, setCls] = useState('all')
  const [lvl, setLvl] = useState('all')
  const [school, setSchool] = useState('all')
  const [esSchool, setEsSchool] = useState('all')
  const [dmgType, setDmgType] = useState('all')
  const [saveType, setSaveType] = useState('all')
  const [originFilter, setOriginFilter] = useState('approved_all') // 'approved_all' | 'official' | 'homebrew' | 'third_party' | 'all'
  const [ownedFilter, setOwnedFilter] = useState('all') // 'all' | 'known' | 'unknown' | 'prepared'
  const [sortBy, setSortBy] = useState('level') // 'level' | 'name' | 'school'
  const [limit, setLimit] = useState(50)
  const [selectedId, setSelectedId] = useState(null)

  const ownedByName = useMemo(() => {
    const map = new Map()
    for (const s of char.magic?.spells || []) {
      map.set((s.name || '').toLowerCase(), s)
    }
    return map
  }, [char.magic?.spells])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const out = []

    for (const sp of catalog) {
      // By default, hide unapproved homebrew/third-party from player library view
      const isApprovedNonOfficial = ['Approved', 'Approved with Modifications', 'Campaign Exclusive'].includes(sp.approvalStatus)
      if (!isDm && sp.origin !== 'official' && !isApprovedNonOfficial) continue

      if (originFilter === 'official' && sp.origin !== 'official') continue
      if (originFilter === 'homebrew' && sp.origin !== 'homebrew') continue
      if (originFilter === 'third_party' && sp.origin !== 'third_party') continue
      if (originFilter === 'approved_all' && sp.origin === 'third_party' && !isApprovedNonOfficial) continue

      const owned = ownedByName.get(sp.name.toLowerCase())
      const elig = evaluateSpellEligibility(char, sp, rules)

      // Quick filters
      if (quick === 'available' && !elig.eligible) continue
      if (quick === 'cantrips' && num(sp.level) !== 0) continue
      if (quick === 'combat' && !(sp.damage || sp.damageTypes?.length > 0 || sp.attackType || sp.save)) continue
      if (quick === 'healing' && !(sp.healing || (sp.esSchools || []).includes('Restoration'))) continue
      if (quick === 'utility' && (sp.damage || sp.damageTypes?.length > 0)) continue
      if (quick === 'ritual' && !sp.ritual) continue
      if (quick === 'concentration' && !sp.concentration) continue
      if (quick === 'homebrew' && sp.origin !== 'homebrew') continue

      // Advanced filters
      if (cls !== 'all' && !(sp.classes || []).includes(cls) && !(rules.useOptionalLists && (sp.optionalClasses || []).includes(cls))) continue
      if (lvl !== 'all' && String(num(sp.level)) !== lvl) continue
      if (school !== 'all' && sp.school !== school) continue
      if (esSchool !== 'all' && !(sp.esSchools || []).includes(esSchool)) continue
      if (dmgType !== 'all' && !(sp.damageTypes || []).includes(dmgType)) continue
      if (saveType !== 'all' && (sp.save || '').toUpperCase() !== saveType) continue
      if (ownedFilter === 'known' && !owned) continue
      if (ownedFilter === 'unknown' && owned) continue
      if (ownedFilter === 'prepared' && !(owned?.prepared || owned?.alwaysPrepared)) continue

      if (needle) {
        const hay = [
          sp.name,
          ...(sp.altNames || []),
          sp.school,
          ...(sp.esSchools || []),
          ...(sp.classes || []),
          ...(sp.damageTypes || []),
          sp.source,
          sp.desc,
        ].join(' ').toLowerCase()
        if (!fuzzyMatch(hay, needle)) continue
      }

      out.push({ sp, owned, elig })
    }

    out.sort((a, b) => {
      if (sortBy === 'name') return a.sp.name.localeCompare(b.sp.name)
      if (sortBy === 'school') return (a.sp.school || '').localeCompare(b.sp.school || '') || a.sp.level - b.sp.level
      return a.sp.level - b.sp.level || a.sp.name.localeCompare(b.sp.name)
    })

    return out
  }, [catalog, q, quick, cls, lvl, school, esSchool, dmgType, saveType, originFilter, ownedFilter, sortBy, ownedByName, char, rules, isDm])

  const selectedEntry = useMemo(() => {
    if (!selectedId) return filtered[0] || null
    return filtered.find((x) => x.sp.id === selectedId) || filtered[0] || null
  }, [filtered, selectedId])

  const resetFilters = () => {
    setQ('')
    setQuick('available')
    setCls('all')
    setLvl('all')
    setSchool('all')
    setEsSchool('all')
    setDmgType('all')
    setSaveType('all')
    setOriginFilter('approved_all')
    setOwnedFilter('all')
    setLimit(50)
  }

  return (
    <div className="arcane-workspace">
      {/* Search & Quick Filter Header */}
      <div className="panel arcane-filter-panel">
        <div className="arcane-search-row">
          <SearchInput
            value={q}
            onChange={(v) => { setQ(v); setLimit(50) }}
            placeholder="Search spells by name, effect, school, Tamrielic tradition, damage, or book…"
            className="grow"
          />
          <select
            className="compact-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort spells"
          >
            <option value="level">Sort: Level</option>
            <option value="name">Sort: Name</option>
            <option value="school">Sort: School</option>
          </select>
          <Btn
            kind={showAdv ? 'gold small' : 'ghost small'}
            icon="filter"
            onClick={() => setShowAdv((v) => !v)}
          >
            Filters
          </Btn>
        </div>

        <div className="chip-row mt-xs">
          {QUICK_FILTERS.map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={`chip ${quick === k ? 'on' : ''}`}
              onClick={() => { setQuick(k); setLimit(50) }}
            >
              {lbl}
            </button>
          ))}
        </div>

        {showAdv && (
          <div className="adv-filter-grid">
            <select value={cls} onChange={(e) => { setCls(e.target.value); setLimit(50) }} aria-label="Filter by class">
              {CLASSES.map((c) => <option key={c} value={c}>{c === 'all' ? 'All Classes' : c}</option>)}
            </select>
            <select value={lvl} onChange={(e) => { setLvl(e.target.value); setLimit(50) }} aria-label="Filter by spell level">
              <option value="all">All Levels</option>
              <option value="0">Cantrip (0)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={String(n)}>Level {n}</option>)}
            </select>
            <select value={school} onChange={(e) => { setSchool(e.target.value); setLimit(50) }} aria-label="Filter by D&D school">
              <option value="all">All 5e Schools</option>
              {DND_SCHOOLS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={esSchool} onChange={(e) => { setEsSchool(e.target.value); setLimit(50) }} aria-label="Filter by Elder Scrolls school">
              <option value="all">All Tamrielic Traditions</option>
              {ALL_ES_SCHOOLS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={dmgType} onChange={(e) => { setDmgType(e.target.value); setLimit(50) }} aria-label="Filter by damage type">
              {DAMAGE_TYPES.map((d) => <option key={d} value={d}>{d === 'all' ? 'Any Damage Type' : d[0].toUpperCase() + d.slice(1)}</option>)}
            </select>
            <select value={saveType} onChange={(e) => { setSaveType(e.target.value); setLimit(50) }} aria-label="Filter by saving throw">
              {SAVES.map((s) => <option key={s} value={s}>{s === 'all' ? 'Any Save' : `${s} Save`}</option>)}
            </select>
            <select value={originFilter} onChange={(e) => { setOriginFilter(e.target.value); setLimit(50) }} aria-label="Filter by source origin">
              <option value="approved_all">Official + Approved Homebrew</option>
              <option value="official">Official 5e (2014) Only</option>
              <option value="homebrew">Elder Scrolls Homebrew</option>
              {isDm && <option value="third_party">3rd-Party OGL (Pending)</option>}
              {isDm && <option value="all">Everything (DM)</option>}
            </select>
            <select value={ownedFilter} onChange={(e) => { setOwnedFilter(e.target.value); setLimit(50) }} aria-label="Filter by character status">
              <option value="all">Known &amp; Unknown</option>
              <option value="known">In My Grimoire</option>
              <option value="unknown">Not Yet Known</option>
              <option value="prepared">Currently Prepared</option>
            </select>
            <Btn kind="ghost small" icon="reset" onClick={resetFilters}>Reset</Btn>
          </div>
        )}

        <div className="arcane-result-bar">
          <span className="num muted-inline">
            {loading ? 'Loading Arcane Archive…' : `${filtered.length.toLocaleString()} matching spells`}
          </span>
          {quick === 'available' && rules.primary && (
            <span className="muted-inline">
              Filtered for <b>{rules.classEntries.map((c) => `${c.key} ${c.level}`).join(' / ')}</b> (up to Lv {rules.maxAvailableSpellLevel})
            </span>
          )}
        </div>
      </div>

      {/* Split-Pane Archive: Compact List + Sticky Detail Panel */}
      <div className="arcane-split">
        <div className="arcane-list-col">
          {loading ? (
            <div className="panel loading-strip"><Icon name="refresh" size={16} className="spin" /> Unrolling the Arcane Archive…</div>
          ) : filtered.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon="search"
                title="No spells match your filters"
                hint={quick === 'available' ? 'Switch to "All Spells" to browse spells outside your current class or level.' : 'Try adjusting your search or clearing filters.'}
                action={<Btn kind="gold small" onClick={() => setQuick('all')}>Show All Spells</Btn>}
              />
            </div>
          ) : (
            <div className="spell-list-rows">
              {filtered.slice(0, limit).map(({ sp, owned, elig }) => {
                const isSelected = selectedEntry?.sp.id === sp.id
                const isCantrip = num(sp.level) === 0
                return (
                  <div
                    key={sp.id}
                    className={`sl-row ${isSelected ? 'selected' : ''} ${!elig.eligible ? 'unavailable' : ''}`}
                    onClick={() => setSelectedId(sp.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(sp.id) } }}
                  >
                    <div className="sl-ico">
                      <SpellIcon spell={sp} size={16} />
                    </div>
                    <div className="sl-main">
                      <div className="sl-top">
                        <b>{sp.name}</b>
                        <span className={`sl-lvl num ${isCantrip ? 'cantrip' : ''}`}>
                          {isCantrip ? 'C' : `Lv ${sp.level}`}
                        </span>
                        {sp.concentration && <span className="sl-flag conc" title="Concentration">C</span>}
                        {sp.ritual && <span className="sl-flag rit" title="Ritual">R</span>}
                        {sp.origin === 'homebrew' && <span className="sl-flag hb">HB</span>}
                      </div>
                      <small className="sl-meta">
                        {sp.school} · {sp.castTime}
                        {sp.esSchools?.[0] ? ` · ${sp.esSchools[0]}` : ''}
                      </small>
                    </div>
                    <div className="sl-action" onClick={(e) => e.stopPropagation()}>
                      {owned ? (
                        <Badge tone="good" icon="check">{owned.prepared || owned.alwaysPrepared || isCantrip ? 'Ready' : 'Known'}</Badge>
                      ) : elig.eligible || isDm ? (
                        <Btn kind="ghost small" icon="plus" onClick={() => onLearn(sp)}>
                          {rules.usesSpellbook && !isCantrip ? 'Scribe' : 'Learn'}
                        </Btn>
                      ) : (
                        <span className="sl-locked" title={elig.reason}>
                          <Icon name="lock" size={13} />
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
              {filtered.length > limit && (
                <Btn kind="add" onClick={() => setLimit((n) => n + 50)}>
                  Load More ({(filtered.length - limit).toLocaleString()} remaining)
                </Btn>
              )}
            </div>
          )}
        </div>

        <div className="arcane-detail-col">
          <SpellDetailPanel
            spell={selectedEntry?.sp || null}
            ownedSpell={selectedEntry?.owned || null}
            eligibility={selectedEntry?.elig || null}
            rules={rules}
            isDm={isDm}
            onLearn={onLearn}
            onRemove={onRemove}
            onTogglePrepare={onTogglePrepare}
            onToggleFavorite={onToggleFavorite}
            onCast={onCast}
            onUpdateNotes={onUpdateNotes}
            onDmEdit={onDmEdit}
            onDmApprove={onDmApprove}
          />
        </div>
      </div>
    </div>
  )
}
