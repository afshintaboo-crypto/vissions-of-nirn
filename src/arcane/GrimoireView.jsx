// ---------------------------------------------------------------
// GrimoireView.jsx - Tab 2: Character's Personal Grimoire / Spellbook
// Adapts terminology & mechanics to Wizard Spellbook, Known Casters,
// and Full-List Prepared Casters.
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { SearchInput, Btn, Badge, EmptyState, Select, Field, TextArea } from '../ui.jsx'
import { Icon, SpellIcon } from '../icons.jsx'
import SpellDetailPanel from './SpellDetailPanel.jsx'
import { num, blank, uid } from '../model.js'
import {
  DND_SCHOOLS, SPELL_ORIGINS, computePreparationStats, transcriptionCost,
} from '../spellRules.js'

const ORIGIN_LABELS = Object.fromEntries(SPELL_ORIGINS.map((o) => [o.key, o.label]))

export default function GrimoireView({
  char,
  edit,
  rules,
  catalogByName,
  onOpenLibrary,
  onTogglePrepare,
  onToggleFavorite,
  onRemove,
  onCast,
  onUpdateNotes,
}) {
  const [q, setQ] = useState('')
  const [groupBy, setGroupBy] = useState('level') // 'level' | 'school' | 'esSchool' | 'origin'
  const [onlyFav, setOnlyFav] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [addingCustom, setAddingCustom] = useState(false)
  const [customDraft, setCustomDraft] = useState(() => blank.spell())

  const stats = computePreparationStats(char, rules)
  const spells = char.magic?.spells || []

  // Enrich owned spells with catalog metadata (ES schools, damage types, etc.) without mutating saved data
  const enriched = useMemo(() => {
    return spells.map((sp) => {
      const cat = catalogByName.get((sp.name || '').toLowerCase())
      return {
        owned: sp,
        merged: {
          ...(cat || {}),
          ...sp,
          esSchools: sp.esSchools?.length ? sp.esSchools : (cat?.esSchools || []),
          damageTypes: sp.damageTypes?.length ? sp.damageTypes : (cat?.damageTypes || []),
          damage: sp.damage || cat?.damage || '',
          healing: sp.healing || cat?.healing || '',
          save: sp.save || cat?.save || '',
          attackType: sp.attackType || cat?.attackType || '',
          concentration: sp.concentration ?? cat?.concentration ?? false,
          ritual: sp.ritual ?? cat?.ritual ?? false,
          classes: cat?.classes || sp.classes || [],
          source: sp.source || cat?.source || 'Grimoire',
          origin: cat?.origin || 'official',
          contentStatus: cat?.contentStatus || 'full',
        },
      }
    })
  }, [spells, catalogByName])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return enriched.filter(({ owned, merged }) => {
      if (onlyFav && !owned.favorite) return false
      if (!needle) return true
      return (
        (merged.name || '').toLowerCase().includes(needle) ||
        (merged.school || '').toLowerCase().includes(needle) ||
        (merged.esSchools || []).some((s) => s.toLowerCase().includes(needle)) ||
        (merged.desc || '').toLowerCase().includes(needle) ||
        (owned.personalNotes || '').toLowerCase().includes(needle)
      )
    })
  }, [enriched, q, onlyFav])

  const grouped = useMemo(() => {
    const map = new Map()
    for (const item of filtered) {
      let key = ''
      if (groupBy === 'level') {
        const l = num(item.merged.level, 0)
        key = l === 0 ? 'Cantrips (Level 0)' : `Level ${l} Spells`
      } else if (groupBy === 'school') {
        key = item.merged.school || 'Unclassified'
      } else if (groupBy === 'esSchool') {
        key = item.merged.esSchools?.[0] || 'Mysticism'
      } else {
        const orig = item.owned.origin || (item.owned.alwaysPrepared ? 'subclass' : 'class')
        key = ORIGIN_LABELS[orig] || 'Class Spell'
      }
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(item)
    }

    const entries = [...map.entries()]
    if (groupBy === 'level') {
      entries.sort((a, b) => {
        const la = a[0].startsWith('Cantrips') ? 0 : parseInt(a[0].replace(/\D+/g, ''), 10) || 99
        const lb = b[0].startsWith('Cantrips') ? 0 : parseInt(b[0].replace(/\D+/g, ''), 10) || 99
        return la - lb
      })
    } else {
      entries.sort((a, b) => a[0].localeCompare(b[0]))
    }
    return entries
  }, [filtered, groupBy])

  const selectedItem = useMemo(() => {
    if (!selectedId) return filtered[0] || null
    return filtered.find((x) => x.owned.id === selectedId) || filtered[0] || null
  }, [filtered, selectedId])

  const saveCustom = (e) => {
    e.preventDefault()
    if (!customDraft.name.trim()) return
    const next = { ...customDraft, id: uid(), name: customDraft.name.trim() }
    edit((d) => { d.magic.spells.push(next) })
    setSelectedId(next.id)
    setAddingCustom(false)
    setCustomDraft(blank.spell())
  }

  const updateOrigin = (owned, newOrigin) => {
    edit((d) => {
      const target = d.magic.spells.find((x) => x.id === owned.id)
      if (target) {
        target.origin = newOrigin
        if (newOrigin === 'subclass') target.alwaysPrepared = true
      }
    })
  }

  const heading = rules.usesSpellbook
    ? 'Wizard Spellbook & Cantrips'
    : rules.isKnownCasterOnly
      ? 'Known Spells & Repertoire'
      : 'Personal Grimoire'

  return (
    <div className="arcane-workspace">
      {/* Class-Aware Grimoire Header */}
      <div className="panel arcane-filter-panel">
        <div className="grimoire-head-top">
          <div>
            <h3 className="grimoire-title">{heading}</h3>
            <p className="muted-inline">
              {rules.usesSpellbook && `Scribe spells into your Spellbook, then prepare up to ${stats.maxPrepared} leveled spells after a Long Rest.`}
              {rules.preparesFromFullList && `As a ${rules.primary?.key || 'prepared caster'}, you prepare directly from your full class spell list; your Grimoire tracks your cantrips, prepared spells, and special/subclass spells.`}
              {rules.isKnownCasterOnly && `As a ${rules.primary?.key || 'known-spell caster'}, all known spells are always ready to cast without daily preparation.`}
              {!rules.primary && 'Your personal collection of known, learned, and granted spells.'}
            </p>
          </div>
          <div className="row-inline">
            <Btn kind="ghost small" icon="plus" onClick={() => setAddingCustom((v) => !v)}>
              Custom Spell
            </Btn>
            <Btn kind="gold small" icon="search" onClick={onOpenLibrary}>
              Browse Library
            </Btn>
          </div>
        </div>

        <div className="grimoire-counters num">
          <span><b>{stats.cantripCount}</b>{rules.totalCantripLimit > 0 ? `/${rules.totalCantripLimit}` : ''} Cantrips</span>
          <span><b>{stats.knownLeveledCount}</b>{rules.isKnownCasterOnly && rules.totalKnownLimit > 0 ? `/${rules.totalKnownLimit}` : ''} Leveled Spells</span>
          {rules.usesPreparation && (
            <span><b>{stats.preparedCount}</b>/{stats.maxPrepared} Prepared{stats.autoPreparedCount > 0 ? ` (+${stats.autoPreparedCount} Auto)` : ''}</span>
          )}
        </div>

        <div className="arcane-search-row mt-xs">
          <SearchInput value={q} onChange={setQ} placeholder="Search your Grimoire or personal notes…" className="grow" />
          <select className="compact-select" value={groupBy} onChange={(e) => setGroupBy(e.target.value)} aria-label="Group spells by">
            <option value="level">Group: Level</option>
            <option value="school">Group: 5e School</option>
            <option value="esSchool">Group: Tamrielic School</option>
            <option value="origin">Group: Source / Origin</option>
          </select>
          <button
            type="button"
            className={`chip ${onlyFav ? 'on' : ''}`}
            onClick={() => setOnlyFav((v) => !v)}
          >
            <Icon name="star" size={12} /> Favorites
          </button>
        </div>

        {addingCustom && (
          <form className="custom-spell-form" onSubmit={saveCustom}>
            <div className="grid3">
              <Field className="span2" label="Spell Name" value={customDraft.name} onChange={(v) => setCustomDraft({ ...customDraft, name: v })} />
              <Field label="Level (0 = Cantrip)" type="number" min={0} max={9} value={customDraft.level} onChange={(v) => setCustomDraft({ ...customDraft, level: v })} />
              <Select label="5e School" value={customDraft.school} options={DND_SCHOOLS} onChange={(v) => setCustomDraft({ ...customDraft, school: v })} />
              <Field label="Casting Time" value={customDraft.castTime} onChange={(v) => setCustomDraft({ ...customDraft, castTime: v })} />
              <Field label="Range" value={customDraft.range} onChange={(v) => setCustomDraft({ ...customDraft, range: v })} />
              <Field label="Duration" value={customDraft.duration} onChange={(v) => setCustomDraft({ ...customDraft, duration: v })} />
              <Field label="Components" value={customDraft.components} onChange={(v) => setCustomDraft({ ...customDraft, components: v })} />
              <Select
                label="Origin"
                value={customDraft.origin}
                options={SPELL_ORIGINS.map((o) => ({ value: o.key, label: o.label }))}
                onChange={(v) => setCustomDraft({ ...customDraft, origin: v })}
              />
              <label className="check"><input type="checkbox" checked={customDraft.concentration} onChange={(e) => setCustomDraft({ ...customDraft, concentration: e.target.checked })} /><span>Concentration</span></label>
              <label className="check"><input type="checkbox" checked={customDraft.ritual} onChange={(e) => setCustomDraft({ ...customDraft, ritual: e.target.checked })} /><span>Ritual</span></label>
              <label className="check"><input type="checkbox" checked={customDraft.alwaysPrepared} onChange={(e) => setCustomDraft({ ...customDraft, alwaysPrepared: e.target.checked })} /><span>Always Prepared</span></label>
            </div>
            <TextArea className="mt-xs" label="Description" rows={3} value={customDraft.desc} onChange={(v) => setCustomDraft({ ...customDraft, desc: v })} />
            <div className="row-inline mt-xs right-align">
              <Btn kind="ghost small" onClick={() => setAddingCustom(false)}>Cancel</Btn>
              <Btn kind="gold small" type="submit" icon="check">Add to Grimoire</Btn>
            </div>
          </form>
        )}
      </div>

      {/* Split Pane: Grouped Grimoire + Detail Panel */}
      <div className="arcane-split">
        <div className="arcane-list-col">
          {grouped.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon="grimoire"
                title={spells.length === 0 ? 'Your Grimoire is Empty' : 'No matching spells in your Grimoire'}
                hint="Browse the Spell Library to learn or scribe spells eligible for your character."
                action={<Btn kind="gold small" icon="search" onClick={onOpenLibrary}>Open Spell Library</Btn>}
              />
            </div>
          ) : (
            <div className="stack-md">
              {grouped.map(([groupTitle, list]) => (
                <div key={groupTitle} className="grimoire-group">
                  <div className="grimoire-group-head">
                    <span>{groupTitle}</span>
                    <small className="num">{list.length}</small>
                  </div>
                  <div className="spell-list-rows">
                    {list.map(({ owned, merged }) => {
                      const isSelected = selectedItem?.owned.id === owned.id
                      const isCantrip = num(merged.level) === 0
                      const isAuto = owned.alwaysPrepared || owned.origin === 'subclass' || rules.autoPreparedNames.has((merged.name || '').toLowerCase())
                      const isPrep = owned.prepared || isAuto || isCantrip
                      const cost = rules.usesSpellbook && !isCantrip ? transcriptionCost(merged) : null

                      return (
                        <div
                          key={owned.id}
                          className={`sl-row ${isSelected ? 'selected' : ''}`}
                          onClick={() => setSelectedId(owned.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(owned.id) } }}
                        >
                          <div className="sl-ico">
                            <SpellIcon spell={merged} size={16} />
                          </div>
                          <div className="sl-main">
                            <div className="sl-top">
                              <b>{merged.name}</b>
                              {owned.favorite && <Icon name="star" size={12} className="txt-gold" />}
                              {merged.concentration && <span className="sl-flag conc">C</span>}
                              {merged.ritual && <span className="sl-flag rit">R</span>}
                              {isAuto && <Badge tone="gold">Auto</Badge>}
                            </div>
                            <small className="sl-meta">
                              {merged.school} · {merged.castTime}
                              {owned.origin && owned.origin !== 'class' ? ` · ${ORIGIN_LABELS[owned.origin] || owned.origin}` : ''}
                              {cost ? ` · Copy ${cost.gold} gp` : ''}
                            </small>
                          </div>
                          <div className="sl-action" onClick={(e) => e.stopPropagation()}>
                            {rules.usesPreparation && !isCantrip && !isAuto && (
                              <button
                                type="button"
                                className={`prep-toggle ${isPrep ? 'on' : ''}`}
                                onClick={() => onTogglePrepare(merged)}
                              >
                                {isPrep ? 'Prepared' : 'In Book'}
                              </button>
                            )}
                            <Btn kind="ghost small" icon="magicka" onClick={() => onCast(merged)}>
                              Cast
                            </Btn>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="arcane-detail-col">
          {selectedItem && (
            <div className="mb-sm">
              <div className="origin-strip">
                <Select
                  label="Spell Acquisition Origin"
                  value={selectedItem.owned.origin || 'class'}
                  options={SPELL_ORIGINS.map((o) => ({ value: o.key, label: o.label }))}
                  onChange={(v) => updateOrigin(selectedItem.owned, v)}
                />
              </div>
            </div>
          )}
          <SpellDetailPanel
            spell={selectedItem?.merged || null}
            ownedSpell={selectedItem?.owned || null}
            rules={rules}
            onTogglePrepare={onTogglePrepare}
            onToggleFavorite={onToggleFavorite}
            onRemove={onRemove}
            onCast={onCast}
            onUpdateNotes={onUpdateNotes}
          />
        </div>
      </div>
    </div>
  )
}
