// ---------------------------------------------------------------
// AttributesTab.jsx - Ability Scores, Saving Throws, Skills & Lore
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { Section, StatTile, TextArea, Chips, ListEditor, SearchInput } from '../ui.jsx'
import { Medallion } from '../art.jsx'
import { Icon } from '../icons.jsx'
import { rollD20 } from '../dice.js'
import { useDb } from '../db.js'
import { useAuth, useFeatureAdmin } from '../store.js'
import { resolveCharacterFeatures, computeCharacterModifiers } from '../featureEngine.js'
import {
  ABILITIES, SKILLS, abilityMod, fmtMod, profBonus,
  skillBonus, saveBonus, blank, num, syncAllWeaponsToAttacks,
} from '../model.js'

const PROF_LABEL = ['Untrained', 'Proficient', 'Expertise']

export default function AttributesTab({ char, edit }) {
  const [skillQuery, setSkillQuery] = useState('')
  const [skillFilter, setSkillFilter] = useState('all') // 'all' | 'trained' | 'expert'
  const { isDm } = useAuth()
  const { customFeatures, campaignOverrides } = useFeatureAdmin()
  const { data: baseFeatures } = useDb('features_2014', true)

  const featureCatalog = useMemo(
    () => [...(baseFeatures || []), ...(customFeatures || [])],
    [baseFeatures, customFeatures]
  )
  const resolvedFeatures = useMemo(
    () => resolveCharacterFeatures(char, featureCatalog, { campaignOverrides, isDm }),
    [char, featureCatalog, campaignOverrides, isDm]
  )
  const mods = useMemo(() => computeCharacterModifiers(char, resolvedFeatures), [char, resolvedFeatures])

  const pb = profBonus(char.level)
  const ft = char.features

  const passive = (key) => 10 + skillBonus(char, SKILLS.find((s) => s.key === key), mods)

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase()
    return SKILLS.filter((s) => {
      const lvl = num(char.skills?.[s.key], 0)
      if (skillFilter === 'trained' && lvl < 1) return false
      if (skillFilter === 'expert' && lvl < 2) return false
      if (!q) return true
      return s.name.toLowerCase().includes(q) || s.ability.toLowerCase().includes(q)
    })
  }, [char.skills, skillQuery, skillFilter])

  const list = (key) => ({
    items: ft[key] || [],
    onChange: (v) => edit((d) => { d.features[key] = v }),
  })

  return (
    <div className="tab-grid-two">
      {/* Ability Scores & Saving Throws */}
      <Section
        title="Ability Scores & Saving Throws"
        subtitle="Click modifier or save to roll · Click score to edit"
        icon="attributes"
        className="span-full"
        right={<span className="num muted-inline">Proficiency Bonus {fmtMod(pb)}</span>}
      >
        <div className="ability-grid">
          {ABILITIES.map((a) => (
            <Medallion
              key={a.key}
              ability={a}
              char={char}
              onScore={(v) => edit((d) => {
                d.abilities[a.key] = v
                syncAllWeaponsToAttacks(d)
              })}
              onToggleSave={() => edit((d) => { d.saves[a.key] = !d.saves[a.key] })}
              onRollCheck={() => rollD20(abilityMod(char.abilities[a.key]), `${a.name} Check`)}
              onRollSave={() => rollD20(saveBonus(char, a.key, mods), `${a.name} Saving Throw`)}
            />
          ))}
        </div>
      </Section>

      {/* Passive Statistics */}
      <div className="stat-strip compact-4 span-full">
        <StatTile label="Proficiency Bonus" value={fmtMod(pb)} icon="award" accent="gold" />
        <StatTile label="Passive Perception" value={passive('perception')} sub="10 + WIS Perc." icon="eye" />
        <StatTile label="Passive Investigation" value={passive('investigation')} sub="10 + INT Inv." icon="search" />
        <StatTile label="Passive Insight" value={passive('insight')} sub="10 + WIS Ins." icon="brain" />
      </div>

      {/* Skills Matrix */}
      <Section
        title="Skills"
        subtitle="Click diamond to cycle: Untrained → Proficient → Expertise"
        icon="compass"
        className="skills-panel"
        right={
          <div className="seg mini-seg">
            {[['all', 'All'], ['trained', 'Proficient'], ['expert', 'Expertise']].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`seg-btn ${skillFilter === k ? 'on' : ''}`}
                onClick={() => setSkillFilter(k)}
              >
                {lbl}
              </button>
            ))}
          </div>
        }
      >
        <SearchInput value={skillQuery} onChange={setSkillQuery} placeholder="Filter skills or ability (e.g. Stealth, WIS)…" className="mb-sm" />

        <div className="skills-table" role="list">
          <div className="skills-thead">
            <span>Prof</span>
            <span>Skill</span>
            <span>Breakdown</span>
            <span className="right">Total</span>
          </div>
          {filteredSkills.map((s) => {
            const lvl = num(char.skills?.[s.key], 0)
            const abMod = abilityMod(char.abilities[s.ability])
            const total = skillBonus(char, s, mods)
            const bonus = total - abMod
            return (
              <div key={s.key} className={`skill-row lvl-${lvl}`} role="listitem">
                <button
                  type="button"
                  className={`prof-toggle lvl-${lvl}`}
                  onClick={() => edit((d) => { d.skills[s.key] = (num(d.skills[s.key]) + 1) % 3 })}
                  aria-label={`${s.name}: ${PROF_LABEL[lvl]}. Click to cycle.`}
                  title={`${PROF_LABEL[lvl]} — click to cycle`}
                >
                  <span className="prof-shape" />
                </button>

                <button
                  type="button"
                  className="skill-name-btn"
                  onClick={() => rollD20(total, `${s.name} (${s.ability.toUpperCase()})`)}
                  title={`Roll ${s.name} (${fmtMod(total)})`}
                >
                  <span className="sk-title">{s.name}</span>
                  <span className="sk-ab-pill">{s.ability.toUpperCase()}</span>
                </button>

                <span className="skill-breakdown num">
                  {fmtMod(abMod)}{bonus > 0 ? ` + ${bonus}` : ''}
                </span>

                <button
                  type="button"
                  className="skill-total-btn num"
                  onClick={() => rollD20(total, `${s.name} (${s.ability.toUpperCase()})`)}
                  title={`Roll ${s.name}`}
                >
                  {fmtMod(total)}
                </button>
              </div>
            )
          })}
          {filteredSkills.length === 0 && (
            <p className="muted-inline pad-sm">No skills match that filter.</p>
          )}
        </div>
      </Section>

      {/* Right Column: Proficiencies, Languages, Professions & Specializations */}
      <div className="col-stack">
        <Section title="Proficiencies" icon="shield">
          <TextArea
            label="Armor Proficiencies"
            rows={2}
            value={ft.proficiencies?.armor}
            placeholder="Light, medium, heavy armor, shields…"
            onChange={(v) => edit((d) => { d.features.proficiencies.armor = v })}
          />
          <TextArea
            label="Weapon Proficiencies"
            rows={2}
            value={ft.proficiencies?.weapons}
            placeholder="Simple and martial weapons…"
            onChange={(v) => edit((d) => { d.features.proficiencies.weapons = v })}
          />
          <TextArea
            label="Tools & Kits"
            rows={2}
            value={ft.proficiencies?.tools}
            placeholder="Smith's tools, Alchemy kit, Thieves' tools…"
            onChange={(v) => edit((d) => { d.features.proficiencies.tools = v })}
          />
        </Section>

        <Section title="Languages" icon="journal">
          <Chips
            values={ft.languages || []}
            onChange={(v) => edit((d) => { d.features.languages = v })}
            placeholder="Add language (e.g. Cyrodiilic, Aldmeris, Dovahzul)…"
          />
        </Section>

        <Section title="Professions & Crafts" icon="forge" collapsible>
          <ListEditor
            {...list('professions')}
            makeBlank={blank.profession}
            addLabel="Add Profession"
            empty="No crafting professions recorded."
            emptyIcon="forge"
            fields={[
              { key: 'name', label: 'Profession' },
              { key: 'rank', label: 'Rank' },
              { key: 'specialization', label: 'Specialty', span: 2 },
            ]}
          />
        </Section>

        <Section title="Skill Specializations" icon="target" collapsible>
          <ListEditor
            {...list('specializations')}
            makeBlank={blank.profession}
            addLabel="Add Specialization"
            empty="No skill specializations recorded."
            emptyIcon="target"
            fields={[
              { key: 'name', label: 'Skill' },
              { key: 'rank', label: 'Specialization' },
            ]}
          />
        </Section>
      </div>
    </div>
  )
}
