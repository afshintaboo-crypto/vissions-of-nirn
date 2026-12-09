// ---------------------------------------------------------------
// MagicAbilitiesTab.jsx - Unified 4-Tab Arcane Grimoire Workspace
// (Spell Library, Grimoire, Prepared Spells, Spellcasting) +
// Character Features, Heritage Boons, Feats, Tenets & Afflictions.
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { Section, Btn, ListEditor, SearchInput, Badge, EmptyState } from '../ui.jsx'
import { AbilityCompendiumModal } from '../CompendiumModal.jsx'
import { Icon } from '../icons.jsx'
import { useDb } from '../db.js'
import { useAuth, useSpellAdmin } from '../store.js'
import { blank, num, hasSpellcasting, uid } from '../model.js'
import {
  getCharacterSpellRules, resolveSpellCatalog, computePreparationStats,
} from '../spellRules.js'

import SpellLibraryView from '../arcane/SpellLibraryView.jsx'
import GrimoireView from '../arcane/GrimoireView.jsx'
import PreparedSpellsView from '../arcane/PreparedSpellsView.jsx'
import SpellcastingView from '../arcane/SpellcastingView.jsx'

const FEATURE_FIELDS = [
  { key: 'name', label: 'Name' },
  { key: 'source', label: 'Source / Level' },
  { key: 'desc', label: 'Description', type: 'textarea', span: 2, rows: 3 },
]

export default function MagicAbilitiesTab({ char, edit }) {
  const { isDm } = useAuth()
  const { customSpells, overrides } = useSpellAdmin()
  const { data: baseSpells, loading: spellsLoading } = useDb('spells', true)
  const canCast = hasSpellcasting(char)

  const [subTab, setSubTab] = useState(canCast ? 'spellcasting' : 'features') // 'library' | 'grimoire' | 'prepared' | 'spellcasting' | 'features'
  const [castingSpell, setCastingSpell] = useState(null)
  const [abilityBrowse, setAbilityBrowse] = useState(null)
  const [featureSearch, setFeatureSearch] = useState('')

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
    { key: 'spellcasting', label: 'Spellcasting', icon: 'magicka' },
    { key: 'prepared', label: rules.isKnownCasterOnly ? 'Known Rules' : 'Prepared Spells', icon: 'checkCircle', badge: rules.usesPreparation ? `${prepStats.preparedCount}/${prepStats.maxPrepared || '—'}` : null },
    { key: 'grimoire', label: rules.usesSpellbook ? 'Spellbook' : 'Grimoire', icon: 'grimoire', badge: String((char.magic?.spells || []).length) },
    { key: 'library', label: 'Spell Library', icon: 'search' },
    { key: 'features', label: 'Features & Boons', icon: 'award' },
  ]

  return (
    <div className="stack-md">
      {/* Sub-Navigation Bar for the 4 Arcane Tabs + Features */}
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

      {/* Sealed Spellcasting Banner if non-caster & not viewing features */}
      {!canCast && subTab !== 'features' ? (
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
            <Btn kind="gold small" icon="plus" onClick={() => setAbilityBrowse('classFeatures')}>
              Ability Compendium
            </Btn>
          </div>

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
    </div>
  )
}
