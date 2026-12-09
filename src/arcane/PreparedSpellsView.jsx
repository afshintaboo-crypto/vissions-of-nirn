// ---------------------------------------------------------------
// PreparedSpellsView.jsx - Tab 3: Two-Panel Spell Preparation & Presets
// Adapts cleanly for Known-Spell Casters (Bard/Sorcerer/Ranger/Warlock).
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { SearchInput, Btn, Badge, EmptyState } from '../ui.jsx'
import { Icon, SpellIcon } from '../icons.jsx'
import { num, uid } from '../model.js'
import {
  DND_SCHOOLS, computePreparationStats, evaluateSpellEligibility, validatePreset,
} from '../spellRules.js'

const PRESET_SUGGESTIONS = ['Combat', 'Exploration', 'Dungeon Delving', 'Social', 'Travel', 'Investigation', 'Healing & Support']

export default function PreparedSpellsView({
  char,
  edit,
  rules,
  catalog,
  isDm = false,
  onTogglePrepare,
  onLearnAndPrepare,
  onOpenLibrary,
}) {
  const [q, setQ] = useState('')
  const [lvl, setLvl] = useState('all')
  const [school, setSchool] = useState('all')
  const [onlyConc, setOnlyConc] = useState(false)
  const [onlyRitual, setOnlyRitual] = useState(false)
  const [presetName, setPresetName] = useState('')
  const [presetFeedback, setPresetFeedback] = useState(null)

  const stats = computePreparationStats(char, rules)
  const ownedByName = useMemo(() => {
    const m = new Map()
    for (const s of char.magic?.spells || []) m.set((s.name || '').toLowerCase(), s)
    return m
  }, [char.magic?.spells])

  // Known-Spell Casters (Bard, Sorcerer, Ranger, Warlock, EK, AT)
  if (rules.isKnownCasterOnly) {
    const knownLeveled = (char.magic?.spells || []).filter((s) => num(s.level) > 0)
    const primary = rules.primary
    return (
      <div className="panel known-caster-panel">
        <div className="kc-head">
          <Icon name="magicka" size={20} className="txt-magicka" />
          <div>
            <h3>{primary?.key} — Known Spellcaster (2014 Rules)</h3>
            <p className="muted-inline">
              {primary?.profile.prepTiming}. You do not prepare spells daily—every spell in your Grimoire is immediately ready to cast.
            </p>
          </div>
        </div>

        <div className="kc-metrics num">
          <div className="kc-stat">
            <span>Known Spells</span>
            <b>{knownLeveled.length} / {rules.totalKnownLimit || '—'}</b>
          </div>
          <div className="kc-stat">
            <span>Cantrips Known</span>
            <b>{stats.cantripCount} / {rules.totalCantripLimit || '—'}</b>
          </div>
          <div className="kc-stat">
            <span>Max Spell Level</span>
            <b>Level {rules.maxAvailableSpellLevel}</b>
          </div>
          {primary?.magicalSecrets > 0 && (
            <div className="kc-stat">
              <span>Magical Secrets</span>
              <b>{primary.magicalSecrets} picks</b>
            </div>
          )}
          {primary?.mysticArcanumLevels?.length > 0 && (
            <div className="kc-stat">
              <span>Mystic Arcanum</span>
              <b>Lv {primary.mysticArcanumLevels.join(', ')}</b>
            </div>
          )}
        </div>

        {primary?.subclassInfo?.type === 'expanded_list' && primary.subclassInfo.spells.length > 0 && (
          <div className="kc-expanded">
            <h4>Patron Expanded Spell List ({primary.subclass})</h4>
            <p className="micro-hint">These spells are added to your available Warlock spell list in the Library (they are not automatically learned).</p>
            <div className="chip-row mt-xs">
              {primary.subclassInfo.spells.map((name) => <Badge key={name} tone="gold">{name}</Badge>)}
            </div>
          </div>
        )}

        <div className="mt-sm">
          <Btn kind="gold small" icon="search" onClick={onOpenLibrary}>
            Learn or Swap Spells in Library
          </Btn>
        </div>
      </div>
    )
  }

  // Available spells eligible to prepare (Spellbook for Wizards; Full eligible list for Cleric/Druid/Paladin/Artificer)
  const availablePool = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const sourceList = rules.usesSpellbook && !rules.preparesFromFullList
      ? (char.magic?.spells || []).filter((s) => num(s.level) > 0)
      : catalog.filter((sp) => {
          if (num(sp.level) === 0) return false
          const isApproved = sp.origin === 'official' || ['Approved', 'Approved with Modifications', 'Campaign Exclusive'].includes(sp.approvalStatus)
          if (!isDm && !isApproved) return false
          return evaluateSpellEligibility(char, sp, rules).eligible
        })

    return sourceList
      .filter((sp) => {
        if (lvl !== 'all' && String(num(sp.level)) !== lvl) return false
        if (school !== 'all' && sp.school !== school) return false
        if (onlyConc && !sp.concentration) return false
        if (onlyRitual && !sp.ritual) return false
        if (!needle) return true
        return (
          (sp.name || '').toLowerCase().includes(needle) ||
          (sp.school || '').toLowerCase().includes(needle) ||
          (sp.desc || '').toLowerCase().includes(needle)
        )
      })
      .sort((a, b) => num(a.level) - num(b.level) || a.name.localeCompare(b.name))
  }, [rules, char, catalog, isDm, q, lvl, school, onlyConc, onlyRitual])

  const preparedSpells = useMemo(() => {
    return (char.magic?.spells || [])
      .filter((s) => {
        if (num(s.level) === 0) return false
        const isAuto = s.alwaysPrepared || s.origin === 'subclass' || rules.autoPreparedNames.has((s.name || '').toLowerCase())
        return s.prepared || isAuto
      })
      .sort((a, b) => num(a.level) - num(b.level) || a.name.localeCompare(b.name))
  }, [char.magic?.spells, rules.autoPreparedNames])

  const presets = char.magic?.presets || []

  const savePreset = (e) => {
    e.preventDefault()
    const clean = presetName.trim()
    if (!clean) return
    const names = preparedSpells
      .filter((s) => !(s.alwaysPrepared || s.origin === 'subclass'))
      .map((s) => s.name)
    edit((d) => {
      if (!d.magic.presets) d.magic.presets = []
      const existing = d.magic.presets.find((p) => p.name.toLowerCase() === clean.toLowerCase())
      if (existing) existing.spellNames = names
      else d.magic.presets.push({ id: uid(), name: clean, spellNames: names })
    })
    setPresetName('')
    setPresetFeedback({ tone: 'good', text: `Saved preparation preset "${clean}" (${names.length} spells).` })
  }

  const applyPreset = (preset) => {
    const res = validatePreset(char, preset, catalog, rules)
    edit((d) => {
      const targetNames = new Set(res.valid.map((s) => s.name.toLowerCase()))
      for (const sp of d.magic.spells) {
        if (num(sp.level) === 0) continue
        if (sp.alwaysPrepared || sp.origin === 'subclass') continue
        sp.prepared = targetNames.has(sp.name.toLowerCase())
      }
      // For full-list casters, add any missing valid preset spells
      if (rules.preparesFromFullList) {
        const ownedSet = new Set(d.magic.spells.map((s) => s.name.toLowerCase()))
        for (const sp of res.valid) {
          if (!ownedSet.has(sp.name.toLowerCase())) {
            d.magic.spells.push({
              ...blank.spell(),
              id: uid(),
              spellId: sp.id || '',
              name: sp.name,
              level: sp.level,
              school: sp.school,
              esSchools: sp.esSchools || [],
              castTime: sp.castTime,
              range: sp.range,
              duration: sp.duration,
              components: sp.components,
              concentration: !!sp.concentration,
              ritual: !!sp.ritual,
              prepared: true,
              desc: sp.desc,
              higherLevel: sp.higherLevel || '',
            })
          }
        }
      }
    })
    if (res.invalid.length > 0) {
      setPresetFeedback({
        tone: 'warn',
        text: `Applied "${preset.name}" (${res.valid.length} prepared). Skipped ${res.invalid.length}: ${res.invalid.map((x) => `${x.name} (${x.reason})`).join('; ')}`,
      })
    } else {
      setPresetFeedback({ tone: 'good', text: `Applied "${preset.name}" (${res.valid.length} spells prepared).` })
    }
  }

  const deletePreset = (id) => edit((d) => {
    d.magic.presets = (d.magic.presets || []).filter((p) => p.id !== id)
  })

  return (
    <div className="stack-md">
      {/* Preparation Capacity Summary + Presets Bar */}
      <div className="panel prep-summary-bar">
        <div className="prep-counters num">
          <div className={`prep-stat ${stats.overLimit ? 'over' : ''}`}>
            <span>Prepared Spells</span>
            <b>{stats.preparedCount} / {stats.maxPrepared || '∞'}</b>
          </div>
          <div className="prep-stat">
            <span>Automatically Prepared</span>
            <b className="txt-gold">{stats.autoPreparedCount}</b>
          </div>
          <div className="prep-stat">
            <span>Remaining Capacity</span>
            <b className={stats.remaining > 0 ? 'txt-stamina' : 'txt-muted'}>{stats.remaining}</b>
          </div>
          <div className="prep-timing">
            <Icon name="clock" size={13} className="txt-muted" />
            <span>{rules.primary?.profile.prepTiming || 'Prepare after a Long Rest'}</span>
          </div>
        </div>

        {/* Preparation Presets */}
        <div className="preset-bar">
          <div className="preset-chips">
            <span className="preset-lbl"><Icon name="bookmark" size={12} /> Presets:</span>
            {presets.length === 0 ? (
              <span className="muted-inline">None saved yet</span>
            ) : (
              presets.map((p) => (
                <span key={p.id} className="preset-pill">
                  <button type="button" className="preset-apply" onClick={() => applyPreset(p)} title={`Apply ${p.name} (${p.spellNames.length} spells)`}>
                    {p.name} <small className="num">({p.spellNames.length})</small>
                  </button>
                  <button type="button" className="preset-del" onClick={() => deletePreset(p.id)} aria-label={`Delete preset ${p.name}`}>
                    <Icon name="close" size={11} />
                  </button>
                </span>
              ))
            )}
          </div>
          <form className="preset-save-form" onSubmit={savePreset}>
            <input
              list="preset-suggestions"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Save current as preset…"
              aria-label="Preset name"
            />
            <datalist id="preset-suggestions">
              {PRESET_SUGGESTIONS.map((s) => <option key={s} value={s} />)}
            </datalist>
            <Btn kind="ghost small" type="submit" icon="plus" disabled={!presetName.trim()}>Save</Btn>
          </form>
        </div>

        {presetFeedback && (
          <div className={`alert-box ${presetFeedback.tone === 'good' ? 'good' : 'danger'} mt-xs`}>
            <Icon name={presetFeedback.tone === 'good' ? 'checkCircle' : 'warn'} size={14} />
            <span>{presetFeedback.text}</span>
          </div>
        )}
      </div>

      {/* Two-Panel Preparation Workspace */}
      <div className="prep-two-panel">
        {/* Left: Available Eligible Spells */}
        <section className="panel">
          <header className="panel-head">
            <div className="panel-title-wrap">
              <Icon name="grimoire" size={15} className="txt-gold" />
              <div className="panel-titles">
                <h3>{rules.usesSpellbook && !rules.preparesFromFullList ? 'Available in Spellbook' : 'Eligible Class Spells'}</h3>
                <small className="panel-sub num">{availablePool.length} spells available to prepare</small>
              </div>
            </div>
          </header>

          <div className="panel-body">
            <SearchInput value={q} onChange={setQ} placeholder="Search available spells…" className="mb-sm" />
            <div className="prep-filters">
              <select value={lvl} onChange={(e) => setLvl(e.target.value)} aria-label="Filter level">
                <option value="all">All Levels</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => n <= Math.max(1, rules.maxAvailableSpellLevel)).map((n) => (
                  <option key={n} value={String(n)}>Lv {n}</option>
                ))}
              </select>
              <select value={school} onChange={(e) => setSchool(e.target.value)} aria-label="Filter school">
                <option value="all">All Schools</option>
                {DND_SCHOOLS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="button" className={`chip ${onlyConc ? 'on' : ''}`} onClick={() => setOnlyConc((v) => !v)}>Conc.</button>
              <button type="button" className={`chip ${onlyRitual ? 'on' : ''}`} onClick={() => setOnlyRitual((v) => !v)}>Ritual</button>
            </div>

            {availablePool.length === 0 ? (
              <EmptyState
                icon="grimoire"
                title="No eligible spells found"
                hint={rules.usesSpellbook ? 'Scribe spells into your Spellbook from the Spell Library first.' : 'Try clearing your search or level filters.'}
              />
            ) : (
              <div className="spell-list-rows mt-sm">
                {availablePool.slice(0, 60).map((sp) => {
                  const owned = ownedByName.get(sp.name.toLowerCase())
                  const isAuto = owned?.alwaysPrepared || rules.autoPreparedNames.has(sp.name.toLowerCase())
                  const isPrep = owned?.prepared || isAuto
                  const atLimit = !isPrep && !isAuto && stats.maxPrepared > 0 && stats.preparedCount >= stats.maxPrepared && !isDm

                  return (
                    <div key={sp.id || sp.name} className={`sl-row compact ${isPrep ? 'is-prepared' : ''}`}>
                      <div className="sl-ico"><SpellIcon spell={sp} size={15} /></div>
                      <div className="sl-main">
                        <div className="sl-top">
                          <b>{sp.name}</b>
                          <span className="sl-lvl num">Lv {sp.level}</span>
                          {sp.concentration && <span className="sl-flag conc">C</span>}
                          {sp.ritual && <span className="sl-flag rit">R</span>}
                        </div>
                        <small className="sl-meta">{sp.school} · {sp.castTime}</small>
                      </div>
                      <div className="sl-action">
                        {isAuto ? (
                          <Badge tone="gold">Auto</Badge>
                        ) : isPrep ? (
                          <Badge tone="good" icon="check">Prepared</Badge>
                        ) : (
                          <Btn
                            kind="gold small"
                            icon="plus"
                            disabled={atLimit}
                            title={atLimit ? `Preparation limit reached (${stats.maxPrepared})` : 'Prepare spell'}
                            onClick={() => (owned ? onTogglePrepare(sp) : onLearnAndPrepare(sp))}
                          >
                            Prepare
                          </Btn>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right: Currently Prepared Spells */}
        <section className="panel">
          <header className="panel-head">
            <div className="panel-title-wrap">
              <Icon name="checkCircle" size={15} className="txt-stamina" />
              <div className="panel-titles">
                <h3>Currently Prepared</h3>
                <small className="panel-sub num">{preparedSpells.length} ready to cast</small>
              </div>
            </div>
          </header>

          <div className="panel-body">
            {preparedSpells.length === 0 ? (
              <EmptyState
                icon="magic"
                title="No leveled spells prepared"
                hint="Select Prepare on any eligible spell from the left panel."
              />
            ) : (
              <div className="spell-list-rows">
                {preparedSpells.map((sp) => {
                  const isAuto = sp.alwaysPrepared || sp.origin === 'subclass' || rules.autoPreparedNames.has((sp.name || '').toLowerCase())
                  return (
                    <div key={sp.id} className={`sl-row compact ${isAuto ? 'auto-prep' : ''}`}>
                      <div className="sl-ico"><SpellIcon spell={sp} size={15} /></div>
                      <div className="sl-main">
                        <div className="sl-top">
                          <b>{sp.name}</b>
                          <span className="sl-lvl num">Lv {sp.level}</span>
                          {isAuto && <Badge tone="gold">Always Prepared</Badge>}
                        </div>
                        <small className="sl-meta">{sp.school} · {sp.castTime}</small>
                      </div>
                      <div className="sl-action">
                        {!isAuto && (
                          <Btn kind="ghost small" icon="close" onClick={() => onTogglePrepare(sp)}>
                            Unprepare
                          </Btn>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
