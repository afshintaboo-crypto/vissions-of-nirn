import React, { useState } from 'react'
import { Section, TextArea, Chips, ListEditor, Btn } from '../ui.jsx'
import { Banner } from '../art.jsx'
import { AbilityCompendiumModal } from '../CompendiumModal.jsx'
import { blank, uid } from '../model.js'

const featureFields = [
  { key: 'name', label: 'Name' },
  { key: 'source', label: 'Source / Level' },
  { key: 'desc', label: 'Description', type: 'textarea', span: 2, rows: 3 },
]

export default function FeaturesTab({ char, edit }) {
  const [browseTarget, setBrowseTarget] = useState(null)
  const ft = char.features
  const list = (key) => ({
    items: ft[key],
    onChange: (v) => edit((d) => { d.features[key] = v }),
  })
  const addFromDb = (a) => {
    const dest = browseTarget || (a.kind === 'Feat' ? 'feats' : 'classFeatures')
    edit((d) => {
      d.features[dest].push({ id: uid(), name: a.name, source: a.source, desc: a.desc })
    })
    setBrowseTarget(null)
  }
  return (
    <>
      <Section title="Heritage & Birthsign Boons">
        <ListEditor {...list('heritage')} makeBlank={blank.feature} fields={featureFields} addLabel="Add Boon" empty="No boons recorded." />
      </Section>
      <Section title="Class & Subclass Features" right={<Btn kind="small good" onClick={() => setBrowseTarget('classFeatures')}>＋ Compendium</Btn>}>
        <ListEditor {...list('classFeatures')} makeBlank={blank.feature} fields={featureFields} addLabel="Add Feature" empty="No features yet." />
      </Section>
      <Section title="Feats" right={<Btn kind="small good" onClick={() => setBrowseTarget('feats')}>＋ Compendium</Btn>}>
        <ListEditor {...list('feats')} makeBlank={blank.feature} fields={featureFields} addLabel="Add Feat" empty="No feats yet." />
      </Section>
      {browseTarget && <AbilityCompendiumModal onClose={() => setBrowseTarget(null)} onPick={addFromDb} />}
      <Banner />
      <Section title="Proficiencies">
        <TextArea label="Armor" rows={2} value={ft.proficiencies.armor} onChange={(v) => edit((d) => { d.features.proficiencies.armor = v })} />
        <TextArea label="Weapons" rows={2} value={ft.proficiencies.weapons} onChange={(v) => edit((d) => { d.features.proficiencies.weapons = v })} />
        <TextArea label="Tools" rows={2} value={ft.proficiencies.tools} onChange={(v) => edit((d) => { d.features.proficiencies.tools = v })} />
      </Section>
      <Section title="Languages">
        <Chips values={ft.languages} onChange={(v) => edit((d) => { d.features.languages = v })} placeholder="Add a language…" />
      </Section>
      <Section title="Professions">
        <ListEditor
          {...list('professions')}
          makeBlank={blank.profession}
          addLabel="Add Profession"
          empty="No professions."
          fields={[
            { key: 'name', label: 'Profession' },
            { key: 'rank', label: 'Rank' },
            { key: 'specialization', label: 'Specialty', span: 2 },
          ]}
        />
      </Section>
      <Section title="Skill Specializations">
        <ListEditor
          {...list('specializations')}
          makeBlank={blank.profession}
          addLabel="Add Specialization"
          empty="No specializations."
          fields={[
            { key: 'name', label: 'Skill' },
            { key: 'rank', label: 'Specialization' },
          ]}
        />
      </Section>
      <Banner />
      <Section title="Patron Tenets" className="wm-temple">
        <p className="hint left">Patron: <b>{char.deity || '—'}</b></p>
        <ListEditor {...list('tenets')} makeBlank={blank.feature} fields={featureFields} addLabel="Add Tenet" empty="No tenets." />
      </Section>
      <Section title="Blessings" className="wm-temple">
        <ListEditor {...list('blessings')} makeBlank={blank.feature} fields={featureFields} addLabel="Add Blessing" empty="No blessings." />
      </Section>
      <Section
        title="Active Afflictions"
        right={ft.afflictions.length ? <span className="badge critical">{ft.afflictions.length}</span> : null}
        className="afflictions"
      >
        <ListEditor
          {...list('afflictions')}
          makeBlank={blank.affliction}
          addLabel="Add Affliction"
          empty="Free of afflictions."
          fields={[
            { key: 'name', label: 'Affliction' },
            { key: 'source', label: 'Source' },
            { key: 'desc', label: 'Effect', type: 'textarea', span: 2, rows: 2 },
          ]}
        />
        <p className="hint">Tap ✕ twice to clear an affliction.</p>
      </Section>
    </>
  )
}
