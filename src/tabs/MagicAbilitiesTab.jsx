// ---------------------------------------------------------------
// MagicAbilitiesTab.jsx - Unified 4-Tab Arcane Grimoire Workspace
// (Spell Library, Grimoire, Prepared Spells, Spellcasting) +
// Character Features, Heritage Boons, Feats, Tenets & Afflictions.
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { Section, Btn, ListEditor, SearchInput, Badge, EmptyState, Pips, ResourceBar } from '../ui.jsx'
import { AbilityCompendiumModal } from '../CompendiumModal.jsx'
import { Icon } from '../icons.jsx'
import { useDb } from '../db.js'
import { useAuth, useSpellAdmin, useFeatureAdmin } from '../store.js'
import { blank, num, clamp, hasSpellcasting, uid } from '../model.js'
import {
  getCharacterSpellRules, resolveSpellCatalog, computePreparationStats,
} from '../spellRules.js'
import {
  FEATURE_CATEGORIES, resolveCharacterFeatures, resolveResourcePools,
  parseCharacterClasses, spendResource, restoreResource,
} from '../featureEngine.js'
import AbilityCard from '../components/AbilityCard.jsx'
import FeatureEditorModal from '../components/FeatureEditorModal.jsx'
import RestModal from '../components/RestModal.jsx'

import SpellLibraryView from '../arcane/SpellLibraryView.jsx'
import GrimoireView from '../arcane/GrimoireView.jsx'
import PreparedSpellsView from '../arcane/PreparedSpellsView.jsx'
import SpellcastingView from '../arcane/SpellcastingView.jsx'

const ALL_2014_CLASSES = [
  'Artificer', 'Barbarian', 'Bard', 'Cleric', 'Druid', 'Fighter',
  'Monk', 'Paladin', 'Ranger', 'Rogue', 'Sorcerer', 'Warlock', 'Wizard',
]

const FEATURE_FIELDS = [
  { key: 'name', label: 'Name' },
  { key: 'source', label: 'Source / Level' },
  { key: 'desc', label: 'Description', type: 'textarea', span: 2, rows: 3 },
]

export default function MagicAbilitiesTab({ char, edit }) {
  const { isDm } = useAuth()
  const { customSpells, overrides } = useSpellAdmin()
  const { customFeatures, campaignOverrides } = useFeatureAdmin()
  const { data: baseSpells, loading: spellsLoading } = useDb('spells', true)
  const { data: baseFeatures } = useDb('features_2014', true)
  const canCast = hasSpellcasting(char)

  const [subTab, setSubTab] = useState(canCast ? 'spellcasting' : 'abilities') // 'abilities' | 'spellcasting' | 'prepared' | 'grimoire' | 'library' | 'features'
  const [castingSpell, setCastingSpell] = useState(null)
  const [abilityBrowse, setAbilityBrowse] = useState(null)
  const [featureSearch, setFeatureSearch] = useState('')
  const [abilityCat, setAbilityCat] = useState('All')
  const [editingFeature, setEditingFeature] = useState(null) // null | feature object | { __isNew: true }
  const [restOpen, setRestOpen] = useState(null)
  const [toastMsg, setToastMsg] = useState('')

  const featureCatalog = useMemo(
    () => [...(baseFeatures || []), ...(customFeatures || [])],
    [baseFeatures, customFeatures]
  )
  const resolvedFeatures = useMemo(
    () => resolveCharacterFeatures(char, featureCatalog, { campaignOverrides, isDm }),
    [char, featureCatalog, campaignOverrides, isDm]
  )
  const pools = useMemo(() => resolveResourcePools(char, resolvedFeatures), [char, resolvedFeatures])
  const charClasses = useMemo(() => parseCharacterClasses(char), [char])

  const togglePin = (f) => {
    edit((d) => {
      if (!d.featurePinned) d.featurePinned = []
      if (d.featurePinned.includes(f.id)) {
        d.featurePinned = d.featurePinned.filter((x) => x !== f.id)
      } else {
        d.featurePinned.push(f.id)
      }
    })
  }

  const filteredAbilities = useMemo(() => {
    const q = featureSearch.trim().toLowerCase()
    return resolvedFeatures.filter((f) => {
      if (abilityCat !== 'All' && f.category !== abilityCat) return false
      if (!q) return true
      return (
        (f.name || '').toLowerCase().includes(q) ||
        (f.class || '').toLowerCase().includes(q) ||
        (f.subclass || '').toLowerCase().includes(q) ||
        (f.summary || '').toLowerCase().includes(q) ||
        (f.desc || '').toLowerCase().includes(q)
      )
    })
  }, [resolvedFeatures, abilityCat, featureSearch])

  const optionalAvailable = useMemo(() => {
    return featureCatalog.filter((f) =>
      f.optional && charClasses.some((ce) => ce.class.toLowerCase() === (f.class || '').toLowerCase() && f.level <= ce.level)
    )
  }, [featureCatalog, charClasses])

  const choiceGroupsNeeded = useMemo(() => {
    const groups = new Map()
    for (const f of resolvedFeatures) {
      if (f.choiceGroup && featureCatalog.some((o) => o.origin === 'option' && o.choiceGroup === f.choiceGroup)) {
        groups.set(f.choiceGroup, f)
      }
    }
    return [...groups.entries()]
  }, [resolvedFeatures, featureCatalog])

  const rules = useMemo(() => getCharacterSpellRules(char), [char])
  const prepStats = useMemo(() => computePreparationStats(char, rules), [char, rules])

  const catalog = useMemo(
    () => resolveSpellCatalog(baseSpells || [], { customSpells, overrides, isDm }),
    [baseSpells, customSpells, overrides, isDm]
  )

  const catalogByName = useMemo(() => {
    const map = new Map()
    for (const s of catalog) map.set((s.name || '').toLowerCase(), s)
    return map
  }, [catalog])

  // Unified spell actions operating on the single character state
  const makeCharSpell = (sp, preparedFlag) => ({
    ...blank.spell(),
    id: uid(),
    spellId: sp.id || '',
    name: sp.name,
    level: num(sp.level, 0),
    school: sp.school || 'Evocation',
    esSchools: sp.esSchools || [],
    castTime: sp.castTime || '1 action',
    range: sp.range || 'Self',
    duration: sp.duration || 'Instantaneous',
    components: sp.components || '',
    concentration: !!sp.concentration,
    ritual: !!sp.ritual,
    damage: sp.damage || '',
    damageTypes: sp.damageTypes || [],
    healing: sp.healing || '',
    save: sp.save || '',
    attackType: sp.attackType || '',
    prepared: preparedFlag,
    alwaysPrepared: rules.autoPreparedNames.has((sp.name || '').toLowerCase()),
    origin: rules.autoPreparedNames.has((sp.name || '').toLowerCase()) ? 'subclass' : rules.usesSpellbook ? 'spellbook' : 'class',
    source: sp.source || '',
    desc: sp.desc || '',
    higherLevel: sp.higherLevel || '',
  })

  const learnSpell = (sp) => {
    const exists = (char.magic?.spells || []).some((x) => x.name.toLowerCase() === sp.name.toLowerCase())
    if (exists) return
    const defaultPrep = num(sp.level) === 0 || rules.isKnownCasterOnly || rules.autoPreparedNames.has(sp.name.toLowerCase())
    edit((d) => { d.magic.spells.push(makeCharSpell(sp, defaultPrep)) })
  }

  const learnAndPrepare = (sp) => {
    edit((d) => {
      const existing = d.magic.spells.find((x) => x.name.toLowerCase() === sp.name.toLowerCase())
      if (existing) existing.prepared = true
      else d.magic.spells.push(makeCharSpell(sp, true))
    })
  }

  const togglePrepare = (sp) => {
    edit((d) => {
      const target = d.magic.spells.find((x) => x.name.toLowerCase() === sp.name.toLowerCase())
      if (target) target.prepared = !target.prepared
      else d.magic.spells.push(makeCharSpell(sp, true))
    })
  }

  const toggleFavorite = (owned) => {
    edit((d) => {
      const target = d.magic.spells.find((x) => x.id === owned.id)
      if (target) target.favorite = !target.favorite
    })
  }

  const removeSpell = (owned) => {
    edit((d) => {
      d.magic.spells = d.magic.spells.filter((x) => x.id !== owned.id)
    })
  }

  const updateNotes = (owned, text) => {
    edit((d) => {
      const target = d.magic.spells.find((x) => x.id === owned.id)
      if (target) target.personalNotes = text
    })
  }

  const handleCast = (sp) => {
    setCastingSpell(sp)
    if (subTab !== 'spellcasting') setSubTab('spellcasting')
  }

  // Features & Boons helpers
  const ft = char.features
  const addAbilityFromDb = (a) => {
    const dest = abilityBrowse || (a.kind === 'Feat' ? 'feats' : 'classFeatures')
    edit((d) => {
      d.features[dest].push({ id: uid(), name: a.name, source: a.source, desc: a.desc })
    })
    setAbilityBrowse(null)
  }

  const filterFeatures = (arr = []) => {
    const q = featureSearch.trim().toLowerCase()
    if (!q) return arr
    return arr.filter((x) =>
      (x.name || '').toLowerCase().includes(q) ||
      (x.source || '').toLowerCase().includes(q) ||
      (x.desc || '').toLowerCase().includes(q)
    )
  }

  const featureProps = (key) => ({
    items: filterFeatures(ft[key]),
    onChange: (nextFiltered) => {
      if (!featureSearch.trim()) {
        edit((d) => { d.features[key] = nextFiltered })
        return
      }
      const shownIds = new Set(filterFeatures(ft[key]).map((x) => x.id))
      const hidden = (ft[key] || []).filter((x) => !shownIds.has(x.id))
      edit((d) => { d.features[key] = [...hidden, ...nextFiltered] })
    },
  })

  const arcaneTabs = [
    { key: 'abilities', label: 'Abilities', icon: 'lightning', badge: String(resolvedFeatures.length) },
    { key: 'spellcasting', label: 'Spellcasting', icon: 'magicka' },
    { key: 'prepared', label: rules.isKnownCasterOnly ? 'Known Rules' : 'Prepared Spells', icon: 'checkCircle', badge: rules.usesPreparation ? `${prepStats.preparedCount}/${prepStats.maxPrepared || '—'}` : null },
    { key: 'grimoire', label: rules.usesSpellbook ? 'Spellbook' : 'Grimoire', icon: 'grimoire', badge: String((char.magic?.spells || []).length) },
    { key: 'library', label: 'Spell Library', icon: 'search' },
    { key: 'features', label: 'Features & Boons', icon: 'award' },
  ]

  return (
    <div className="stack-md">
      {/* Sub-Navigation Bar for Abilities, Arcane Tabs & Features & Boons */}
      <div className="arcane-subnav" role="tablist" aria-label="Magic & Abilities sections">
        {arcaneTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={subTab === t.key}
            className={`arcane-subtab ${subTab === t.key ? 'on' : ''}`}
            onClick={() => setSubTab(t.key)}
          >
            <Icon name={t.icon} size={14} />
            <span>{t.label}</span>
            {t.badge && <span className="subtab-count num">{t.badge}</span>}
          </button>
        ))}
      </div>

      {/* Interactive Abilities Workspace */}
      {subTab === 'abilities' && (
        <div className="stack-md">
          {toastMsg && (
            <div className="alert-box gold">
              <Icon name="d20" size={14} />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* Shared Resource Pools Summary */}
          {Object.keys(pools).length > 0 && (
            <Section
              title="Shared Resource Pools"
              icon="soulGem"
              right={
                <div className="row-inline">
                  <Btn kind="ghost small" icon="moon" onClick={() => setRestOpen('short')}>Short Rest</Btn>
                  <Btn kind="gold small" icon="sun" onClick={() => setRestOpen('long')}>Long Rest</Btn>
                </div>
              }
            >
              <div className="pools-summary-grid">
                {Object.values(pools).map((p) => (
                  <div key={p.id} className="pool-summary-card">
                    <div className="pool-sum-head">
                      <span><Icon name={p.icon} size={13} /> <b>{p.name}</b></span>
                      <Badge tone={p.unlimited ? 'gold' : p.available <= 0 ? 'danger' : 'good'}>
                        {p.unlimited ? '∞' : `${p.available}/${p.max}`}
                      </Badge>
                    </div>
                    {!p.unlimited && p.max > 0 && (
                      <ResourceBar tone={p.tone || 'gold'} value={p.available} max={p.max} compact />
                    )}
                    <div className="pool-sum-foot">
                      <small>{p.recovery === 'short' ? 'Short Rest' : p.recovery === 'long' ? 'Long Rest' : 'Manual'}{p.die ? ` · ${p.die}` : ''}</small>
                      {!p.unlimited && (
                        <div className="row-inline">
                          <button type="button" className="ab-mini-restore" onClick={() => edit((d) => spendResource(d, p.id, 1, p.max))} disabled={p.available <= 0}>−1</button>
                          <button type="button" className="ab-mini-restore" onClick={() => edit((d) => restoreResource(d, p.id, 1))} disabled={p.used <= 0}>+1</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Sorcerer Flexible Casting Exchange (when Font of Magic pool exists) */}
          {pools.sorcery_points && (
            <FlexibleCastingBar char={char} edit={edit} pool={pools.sorcery_points} />
          )}

          {/* Filter & Search Bar */}
          <div className="filter-bar">
            <SearchInput
              value={featureSearch}
              onChange={setFeatureSearch}
              placeholder="Search class, subclass, racial abilities, feats, boons…"
              className="grow"
            />
            <Btn kind="gold small" icon="plus" onClick={() => setEditingFeature({ __isNew: true })}>
              New Ability / Boon
            </Btn>
          </div>

          <div className="chip-row">
            {FEATURE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${abilityCat === cat ? 'on' : ''}`}
                onClick={() => setAbilityCat(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredAbilities.length === 0 ? (
            <Section title="Abilities" icon="award">
              <EmptyState
                icon="award"
                title="No matching abilities"
                hint="Try clearing your search filter or set your character's Class & Level in Overview."
              />
            </Section>
          ) : (
            <div className="abilities-grid">
              {filteredAbilities.map((f) => (
                <AbilityCard
                  key={f.id}
                  feature={f}
                  pool={f.resourcePool ? pools[f.resourcePool] : null}
                  char={char}
                  edit={edit}
                  isDm={isDm}
                  onEditFeature={setEditingFeature}
                  onTogglePin={togglePin}
                  onNotify={(msg) => { setToastMsg(msg); setTimeout(() => setToastMsg(''), 4000) }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sealed Spellcasting Banner if non-caster & viewing spell tabs */}
      {!canCast && subTab !== 'features' && subTab !== 'abilities' ? (
        <Section title="Arcane Grimoire Sealed" icon="lock">
          <EmptyState
            icon="lock"
            title="Spellcasting Not Unlocked"
            hint={`${char.name} (${char.class || 'Adventurer'}) does not currently have spellcasting unlocked. If your character awakens to Magicka, learns Shouts, or multiclasses, the Dungeon Master can unlock Spellcasting in the DM Toolbox.`}
            action={<Btn kind="ghost small" onClick={() => setSubTab('features')}>View Features &amp; Boons</Btn>}
          />
        </Section>
      ) : (
        <>
          {subTab === 'spellcasting' && (
            <SpellcastingView
              char={char}
              edit={edit}
              rules={rules}
              catalogByName={catalogByName}
              castingSpell={castingSpell}
              setCastingSpell={setCastingSpell}
            />
          )}

          {subTab === 'prepared' && (
            <PreparedSpellsView
              char={char}
              edit={edit}
              rules={rules}
              catalog={catalog}
              isDm={isDm}
              onTogglePrepare={togglePrepare}
              onLearnAndPrepare={learnAndPrepare}
              onOpenLibrary={() => setSubTab('library')}
            />
          )}

          {subTab === 'grimoire' && (
            <GrimoireView
              char={char}
              edit={edit}
              rules={rules}
              catalogByName={catalogByName}
              onOpenLibrary={() => setSubTab('library')}
              onTogglePrepare={togglePrepare}
              onToggleFavorite={toggleFavorite}
              onRemove={removeSpell}
              onCast={handleCast}
              onUpdateNotes={updateNotes}
            />
          )}

          {subTab === 'library' && (
            <SpellLibraryView
              char={char}
              rules={rules}
              catalog={catalog}
              loading={spellsLoading}
              isDm={isDm}
              onLearn={learnSpell}
              onRemove={removeSpell}
              onTogglePrepare={togglePrepare}
              onToggleFavorite={toggleFavorite}
              onCast={handleCast}
              onUpdateNotes={updateNotes}
            />
          )}
        </>
      )}

      {/* Features, Heritage Boons, Feats, Tenets, Blessings & Afflictions */}
      {subTab === 'features' && (
        <div className="stack-md">
          <div className="filter-bar">
            <SearchInput
              value={featureSearch}
              onChange={setFeatureSearch}
              placeholder="Search heritage boons, class features, feats, blessings…"
              className="grow"
            />
            <Btn kind="gold small" icon="plus" onClick={() => setEditingFeature({ __isNew: true })}>
              Create Ability / Boon
            </Btn>
            <Btn kind="ghost small" icon="plus" onClick={() => setAbilityBrowse('classFeatures')}>
              Compendium
            </Btn>
          </div>

          {/* Multiclassing & Class Progression Manager */}
          <Section
            title="Class & Multiclass Progression"
            subtitle="Automatically assigns 2014 class & subclass features by class level"
            icon="crown"
            right={
              <Btn
                kind="ghost small"
                icon="plus"
                onClick={() => edit((d) => {
                  if (!d.magic) d.magic = {}
                  const cur = parseCharacterClasses(d)
                  d.magic.multiclass = [...cur, { class: 'Fighter', subclass: '', level: 1 }]
                  d.level = d.magic.multiclass.reduce((s, c) => s + num(c.level, 1), 0)
                })}
              >
                Add Class
              </Btn>
            }
          >
            <div className="multiclass-list">
              {charClasses.map((ce, idx) => (
                <div key={`${ce.class}-${idx}`} className="mc-row">
                  <select
                    value={ce.class}
                    onChange={(e) => edit((d) => {
                      const list = parseCharacterClasses(d)
                      list[idx] = { ...list[idx], class: e.target.value, subclass: '' }
                      d.magic.multiclass = list
                      if (idx === 0) { d.class = e.target.value; d.subclass = '' }
                      d.level = clamp(list.reduce((s, c) => s + num(c.level, 1), 0), 1, 20)
                    })}
                    aria-label="Class"
                  >
                    {ALL_2014_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input
                    value={ce.subclass}
                    placeholder="Subclass (e.g. College of Swords)"
                    onChange={(e) => edit((d) => {
                      const list = parseCharacterClasses(d)
                      list[idx] = { ...list[idx], subclass: e.target.value }
                      d.magic.multiclass = list
                      if (idx === 0) d.subclass = e.target.value
                    })}
                    aria-label="Subclass"
                  />
                  <input
                    type="number"
                    className="mc-lvl-input num"
                    min={1}
                    max={20}
                    value={ce.level}
                    onChange={(e) => edit((d) => {
                      const list = parseCharacterClasses(d)
                      list[idx] = { ...list[idx], level: clamp(num(e.target.value, 1), 1, 20) }
                      d.magic.multiclass = list
                      d.level = clamp(list.reduce((s, c) => s + num(c.level, 1), 0), 1, 20)
                    })}
                    aria-label="Class level"
                  />
                  {charClasses.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn subtle"
                      onClick={() => edit((d) => {
                        const list = parseCharacterClasses(d).filter((_, i) => i !== idx)
                        d.magic.multiclass = list
                        if (list[0]) { d.class = list[0].class; d.subclass = list[0].subclass }
                        d.level = clamp(list.reduce((s, c) => s + num(c.level, 1), 0), 1, 20)
                      })}
                      title="Remove class"
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Section>

          {/* Feature Choices (Fighting Styles, Maneuvers, Invocations, Metamagic, Infusions) */}
          {choiceGroupsNeeded.length > 0 && (
            <Section title="Feature Choices & Selections" subtitle="Select unlocked Fighting Styles, Maneuvers, Invocations, Metamagic, or Infusions" icon="sliders">
              <div className="stack-sm">
                {choiceGroupsNeeded.map(([group, parentFeat]) => {
                  const options = featureCatalog.filter((o) => o.origin === 'option' && o.choiceGroup === group)
                  const selected = char.featureChoices?.[group] || []
                  return (
                    <div key={group} className="choice-group-box">
                      <div className="choice-group-head">
                        <b>{parentFeat.name}</b>
                        <Badge tone="gold">{selected.length} selected</Badge>
                      </div>
                      <div className="chip-row">
                        {options.map((opt) => {
                          const on = selected.includes(opt.id)
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              className={`chip ${on ? 'on' : ''}`}
                              title={opt.prereq ? `Prereq: ${opt.prereq} — ${opt.summary}` : opt.summary}
                              onClick={() => edit((d) => {
                                if (!d.featureChoices) d.featureChoices = {}
                                const cur = d.featureChoices[group] || []
                                d.featureChoices[group] = cur.includes(opt.id)
                                  ? cur.filter((x) => x !== opt.id)
                                  : [...cur, opt.id]
                              })}
                            >
                              {opt.name}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </Section>
          )}

          {/* Optional Class Features (Tasha's) */}
          {optionalAvailable.length > 0 && (
            <Section title="Optional 2014 Class Features (Tasha's)" subtitle="Enable optional or replacement features approved for this campaign" icon="sliders">
              <div className="stack-xs">
                {optionalAvailable.map((opt) => {
                  const enabled = Boolean(char.featureConfig?.optionalFeatures?.[opt.id])
                  return (
                    <label key={opt.id} className="opt-feature-row">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) => edit((d) => {
                          if (!d.featureConfig) d.featureConfig = { optionalFeatures: {}, hiddenIds: [] }
                          if (!d.featureConfig.optionalFeatures) d.featureConfig.optionalFeatures = {}
                          d.featureConfig.optionalFeatures[opt.id] = e.target.checked
                        })}
                      />
                      <div>
                        <b>{opt.name}</b> {opt.replaces && <small className="txt-amber">(Replaces {opt.replaces})</small>}
                        <p className="muted-inline">{opt.summary}</p>
                      </div>
                    </label>
                  )
                })}
              </div>
            </Section>
          )}

          <div className="tab-grid-two">
            <div className="col-stack">
              <Section title="Heritage & Birthsign Boons" icon="constellation">
                <ListEditor
                  {...featureProps('heritage')}
                  makeBlank={blank.feature}
                  fields={FEATURE_FIELDS}
                  addLabel="Add Boon"
                  empty="No racial or birthsign boons recorded."
                  emptyIcon="constellation"
                />
              </Section>

              <Section
                title="Class & Subclass Features"
                icon="award"
                right={<Btn kind="good small" icon="plus" onClick={() => setAbilityBrowse('classFeatures')}>Compendium</Btn>}
              >
                <ListEditor
                  {...featureProps('classFeatures')}
                  makeBlank={blank.feature}
                  fields={FEATURE_FIELDS}
                  addLabel="Add Class Feature"
                  empty="No class features yet."
                  emptyIcon="award"
                />
              </Section>

              <Section
                title="Feats & Special Talents"
                icon="magic"
                right={<Btn kind="good small" icon="plus" onClick={() => setAbilityBrowse('feats')}>Compendium</Btn>}
              >
                <ListEditor
                  {...featureProps('feats')}
                  makeBlank={blank.feature}
                  fields={FEATURE_FIELDS}
                  addLabel="Add Feat"
                  empty="No feats recorded."
                  emptyIcon="magic"
                />
              </Section>
            </div>

            <div className="col-stack">
              <Section
                title="Patron Tenets"
                subtitle={char.deity && char.deity.toLowerCase() !== 'none' ? `Devotion to ${char.deity}` : 'Set patron deity in Overview'}
                icon="shrine"
              >
                <ListEditor
                  {...featureProps('tenets')}
                  makeBlank={blank.feature}
                  fields={FEATURE_FIELDS}
                  addLabel="Add Tenet"
                  empty="No patron tenets recorded."
                  emptyIcon="shrine"
                />
              </Section>

              <Section title="Divine Blessings & Shouts" icon="sun">
                <ListEditor
                  {...featureProps('blessings')}
                  makeBlank={blank.feature}
                  fields={FEATURE_FIELDS}
                  addLabel="Add Blessing"
                  empty="No active blessings."
                  emptyIcon="sun"
                />
              </Section>

              <Section
                title="Active Afflictions"
                icon="skull"
                className="panel-danger-tint"
                right={ft.afflictions?.length ? <Badge tone="danger">{ft.afflictions.length}</Badge> : null}
              >
                <ListEditor
                  {...featureProps('afflictions')}
                  makeBlank={blank.affliction}
                  addLabel="Add Affliction"
                  empty="Free of curses, diseases, and afflictions."
                  emptyIcon="skull"
                  fields={[
                    { key: 'name', label: 'Affliction' },
                    { key: 'source', label: 'Source' },
                    { key: 'desc', label: 'Effect', type: 'textarea', span: 2, rows: 2 },
                  ]}
                />
              </Section>
            </div>
          </div>

          {abilityBrowse && (
            <AbilityCompendiumModal
              onClose={() => setAbilityBrowse(null)}
              onPick={addAbilityFromDb}
            />
          )}
        </div>
      )}

      {editingFeature && (
        <FeatureEditorModal
          feature={editingFeature.__isNew ? null : editingFeature}
          pool={editingFeature?.resourcePool ? pools[editingFeature.resourcePool] : null}
          char={char}
          edit={edit}
          isDm={isDm}
          onClose={() => setEditingFeature(null)}
        />
      )}

      {restOpen && (
        <RestModal
          char={char}
          edit={edit}
          pools={pools}
          catalog={featureCatalog}
          isDm={isDm}
          initialType={restOpen}
          onClose={() => setRestOpen(null)}
        />
      )}
    </div>
  )
}

const SP_FOR_SLOT = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 7 }

function FlexibleCastingBar({ char, edit, pool }) {
  const [slotLvl, setSlotLvl] = useState(1)
  const spCost = SP_FOR_SLOT[slotLvl]
  const slots = char.magic?.slots || {}
  const availSlot = Math.max(0, num(slots[slotLvl]?.max) - num(slots[slotLvl]?.used))

  return (
    <div className="flex-casting-bar">
      <div className="fc-info">
        <Icon name="magicka" size={14} className="txt-magicka" />
        <b>Flexible Casting</b>
        <small>Sorcery Points: {pool.available}/{pool.max}</small>
      </div>
      <div className="row-inline">
        <select value={slotLvl} onChange={(e) => setSlotLvl(Number(e.target.value))} aria-label="Flexible casting slot level">
          {[1, 2, 3, 4, 5].map((l) => (
            <option key={l} value={l}>Lv {l} Slot ({SP_FOR_SLOT[l]} SP)</option>
          ))}
        </select>
        <Btn
          kind="magicka small"
          disabled={pool.available < spCost}
          onClick={() => edit((d) => {
            spendResource(d, 'sorcery_points', spCost, pool.max)
            if (!d.magic.slots[slotLvl]) d.magic.slots[slotLvl] = { max: 0, used: 0 }
            if (num(d.magic.slots[slotLvl].used) > 0) d.magic.slots[slotLvl].used -= 1
            else d.magic.slots[slotLvl].max = num(d.magic.slots[slotLvl].max) + 1
          })}
        >
          SP → Slot ({spCost} SP)
        </Btn>
        <Btn
          kind="ghost small"
          disabled={availSlot <= 0 || pool.available >= pool.max}
          onClick={() => edit((d) => {
            d.magic.slots[slotLvl].used = num(d.magic.slots[slotLvl].used) + 1
            restoreResource(d, 'sorcery_points', slotLvl)
          })}
        >
          Slot → +{slotLvl} SP
        </Btn>
      </div>
    </div>
  )
}
