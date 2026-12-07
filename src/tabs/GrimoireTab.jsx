import React, { useRef, useState } from 'react'
import { Section, Field, Select, TextArea, Btn, Pips, ListEditor } from '../ui.jsx'
import { Banner } from '../art.jsx'
import { SpellCompendiumModal } from '../CompendiumModal.jsx'
import { ABILITIES, abilityMod, profBonus, fmtMod, blank, num, clamp, hasSpellcasting, uid } from '../model.js'

export default function GrimoireTab({ char, edit }) {
  const canCast = hasSpellcasting(char)
  return (
    <>
      {canCast ? (
        <>
          <Casting char={char} edit={edit} />
          <Slots char={char} edit={edit} />
          <Spells char={char} edit={edit} />
        </>
      ) : (
        <LockedSpellcasting char={char} />
      )}
      <Banner />
      <Portrait char={char} edit={edit} />
      <Appearance char={char} edit={edit} />
      <Personality char={char} edit={edit} />
      <Section title="Allies & Factions">
        <ListEditor
          items={char.bio.allies}
          onChange={(v) => edit((d) => { d.bio.allies = v })}
          makeBlank={blank.ally}
          addLabel="Add Ally / Faction"
          empty="No allies yet."
          fields={[
            { key: 'name', label: 'Name' },
            { key: 'standing', label: 'Standing / Rank' },
            { key: 'notes', label: 'Notes', type: 'textarea', span: 2, rows: 2 },
          ]}
        />
      </Section>
      <Section title="Notes" className="wm-scroll">
        <TextArea rows={8} value={char.bio.notes} onChange={(v) => edit((d) => { d.bio.notes = v })} placeholder="Quests, clues, names, anything…" />
      </Section>
    </>
  )
}

function LockedSpellcasting({ char }) {
  return (
    <Section title="Spellcasting & Grimoire" className="locked-arcane">
      <div className="arcane-lock-box">
        <div className="lock-sigil">☽</div>
        <b>Arcane Grimoire Sealed</b>
        <p>
          <b>{char.name}</b> ({char.class || 'Adventurer'}) does not currently have spellcasting unlocked.
          If your character awakens to Magicka, learns Shouts, or multiclasses, the <b>Dungeon Master</b> can enable Spellcasting in the DM Panel.
        </p>
      </div>
    </Section>
  )
}

function Casting({ char, edit }) {
  const pb = profBonus(char.level)
  const mod = abilityMod(char.abilities[char.magic.ability])
  return (
    <Section title="Spellcasting">
      <div className="grid3">
        <Select label="Ability" value={char.magic.ability} options={ABILITIES.map((a) => ({ value: a.key, label: a.label }))} onChange={(v) => edit((d) => { d.magic.ability = v })} />
        <div className="stat big"><b>{8 + pb + mod}</b><span>Spell Save DC</span></div>
        <div className="stat big"><b>{fmtMod(pb + mod)}</b><span>Spell Attack</span></div>
      </div>
    </Section>
  )
}

function Slots({ char, edit }) {
  const slots = char.magic.slots
  const pact = char.magic.pact
  return (
    <Section title="Spell Slots" right={<Btn kind="small" onClick={() => edit((d) => {
      Object.values(d.magic.slots).forEach((s) => (s.used = 0))
      d.magic.pact.used = 0
      d.magic.innate.forEach((i) => (i.used = 0))
    })}>Long Rest</Btn>}>
      <p className="hint left">Filled gems = slots still available. Tap to spend or recover.</p>
      <div className="slots">
        {Array.from({ length: 9 }, (_, i) => i + 1).map((lvl) => {
          const s = slots[lvl]
          const max = num(s.max)
          return (
            <div className="slot-row" key={lvl}>
              <span className="lvl">Lv {lvl}</span>
              <div className="slot-pips">
                {max > 0 ? <Pips kind="slot" count={Math.min(max, 12)} value={Math.max(0, max - num(s.used))} onChange={(n) => edit((d) => { d.magic.slots[lvl].used = max - n })} /> : <span className="empty">—</span>}
              </div>
              <input className="mini" type="number" inputMode="numeric" value={s.max} aria-label={`Level ${lvl} slots`}
                onFocus={(e) => e.target.select()}
                onChange={(e) => edit((d) => { const m = clamp(num(e.target.value), 0, 12); d.magic.slots[lvl].max = m; d.magic.slots[lvl].used = Math.min(d.magic.slots[lvl].used, m) })} />
            </div>
          )
        })}
      </div>
      <h4>Pact Slots</h4>
      <div className="slot-row">
        <span className="lvl">Lv {pact.level}</span>
        <div className="slot-pips">
          {num(pact.max) > 0 ? <Pips kind="slot" count={Math.min(num(pact.max), 8)} value={Math.max(0, num(pact.max) - num(pact.used))} onChange={(n) => edit((d) => { d.magic.pact.used = num(d.magic.pact.max) - n })} /> : <span className="empty">—</span>}
        </div>
      </div>
      <div className="grid2">
        <Field label="Pact slots (max)" type="number" value={pact.max} onChange={(v) => edit((d) => { d.magic.pact.max = clamp(num(v), 0, 8); d.magic.pact.used = Math.min(d.magic.pact.used, d.magic.pact.max) })} />
        <Field label="Pact slot level" type="number" value={pact.level} onChange={(v) => edit((d) => { d.magic.pact.level = clamp(num(v, 1), 1, 5) })} />
      </div>
      <h4>Innate Magic</h4>
      <ListEditor
        items={char.magic.innate}
        onChange={(v) => edit((d) => { d.magic.innate = v })}
        makeBlank={() => ({ id: Math.random().toString(36).slice(2), name: 'Innate Power', max: 1, used: 0 })}
        addLabel="Add Innate Power"
        empty="No innate powers."
        fields={[{ key: 'name', label: 'Power' }, { key: 'max', label: 'Uses per rest', type: 'number' }]}
        extra={(it, _i, patch) => num(it.max) > 0 && (
          <Pips kind="slot" count={Math.min(6, num(it.max))} value={Math.max(0, num(it.max) - num(it.used))} onChange={(n) => patch({ used: num(it.max) - n })} />
        )}
      />
    </Section>
  )
}

function Spells({ char, edit }) {
  const [browse, setBrowse] = useState(false)
  const spells = char.magic.spells
  const addFromDb = (s) => {
    edit((d) => {
      d.magic.spells.push({
        id: uid(),
        name: s.name,
        level: s.level,
        school: s.school,
        castTime: s.castTime,
        range: s.range,
        duration: s.duration,
        components: s.components,
        prepared: true,
        desc: s.higherLevel ? `${s.desc}\n\nAt Higher Levels: ${s.higherLevel}` : s.desc,
      })
    })
  }
  return (
    <Section
      title="Spell Grimoire"
      right={
        <div className="row-btns">
          <Btn kind="small good" onClick={() => setBrowse(true)}>＋ Compendium</Btn>
          <Btn kind="small" onClick={() => edit((d) => { d.magic.spells = [...d.magic.spells].sort((a, b) => num(a.level) - num(b.level) || a.name.localeCompare(b.name)) })}>Sort</Btn>
        </div>
      }
    >
      <ListEditor
        items={spells}
        onChange={(v) => edit((d) => { d.magic.spells = v })}
        makeBlank={blank.spell}
        addLabel="Add Custom Spell"
        empty="Your grimoire is empty. Tap “＋ Compendium” to browse 1,955+ spells!"
        fields={[
          { key: 'name', label: 'Spell' },
          { key: 'level', label: 'Level (0 = cantrip)', type: 'number' },
          { key: 'school', label: 'School' },
          { key: 'castTime', label: 'Casting Time' },
          { key: 'range', label: 'Range' },
          { key: 'duration', label: 'Duration' },
          { key: 'components', label: 'Components' },
          { key: 'prepared', label: 'Prepared', type: 'check' },
          { key: 'desc', label: 'Description', type: 'textarea', span: 2, rows: 3 },
        ]}
        extra={(sp) => {
          const sc = (sp.school || '').toLowerCase()
          return (
            <div className={`spell-tag school-${sc}`}>
              {num(sp.level) === 0 ? 'Cantrip' : `Level ${sp.level}`}
              {sp.school ? ` · ${sp.school}` : ''}
              {sp.prepared ? ' · Prepared' : ' · Unprepared'}
            </div>
          )
        }}
      />
      {browse && (
        <SpellCompendiumModal
          existingNames={spells.map((s) => s.name)}
          onClose={() => setBrowse(false)}
          onPick={(s) => {
            if (!spells.some((x) => x.name.toLowerCase() === s.name.toLowerCase())) addFromDb(s)
            setBrowse(false)
          }}
        />
      )}
    </Section>
  )
}

// Shrinks the photo so it fits comfortably in phone storage
function resizeImage(file, max = 480) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/jpeg', 0.82))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

function Portrait({ char, edit }) {
  const input = useRef(null)
  return (
    <Section title="Character Portrait">
      <div className="portrait-wrap">
        <div className="portrait">
          {char.bio.portrait ? <img src={char.bio.portrait} alt={`Portrait of ${char.name}`} /> : <span>No portrait</span>}
        </div>
        <div className="portrait-actions">
          <input ref={input} type="file" accept="image/*" hidden onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const data = await resizeImage(file)
            edit((d) => { d.bio.portrait = data })
            e.target.value = ''
          }} />
          <Btn onClick={() => input.current?.click()}>Upload picture</Btn>
          {char.bio.portrait && <Btn kind="danger" onClick={() => edit((d) => { d.bio.portrait = '' })}>Remove</Btn>}
        </div>
      </div>
    </Section>
  )
}

function Appearance({ char, edit }) {
  const a = char.bio.appearance
  const f = (key, label) => <Field label={label} value={a[key]} onChange={(v) => edit((d) => { d.bio.appearance[key] = v })} />
  return (
    <Section title="Appearance">
      <div className="grid2">
        {f('age', 'Age')}{f('height', 'Height')}{f('weight', 'Weight')}{f('eyes', 'Eyes')}{f('hair', 'Hair')}{f('skin', 'Skin')}
      </div>
      <TextArea label="Description" rows={3} value={a.description} onChange={(v) => edit((d) => { d.bio.appearance.description = v })} />
    </Section>
  )
}

function Personality({ char, edit }) {
  const t = (key, label) => <TextArea label={label} rows={2} value={char.bio[key]} onChange={(v) => edit((d) => { d.bio[key] = v })} />
  return (
    <Section title="Personality">
      {t('traits', 'Personality Traits')}
      {t('ideals', 'Ideals')}
      {t('bonds', 'Bonds')}
      {t('flaws', 'Flaws')}
    </Section>
  )
}
