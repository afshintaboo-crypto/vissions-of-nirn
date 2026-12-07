import React, { useState } from 'react'
import { Section, Field, Btn, ListEditor, Pips } from '../ui.jsx'
import { Banner } from '../art.jsx'
import {
  ITEM_CONDITIONS, SOUL_GEM_SIZES, MAX_ATTUNEMENT, blank,
  carryCapacity, carriedWeight, attunedCount, num,
  syncAllWeaponsToAttacks, suggestedArmorAc,
} from '../model.js'

export default function GearTab({ char, edit }) {
  const g = char.gear
  const setList = (key) => (v) => edit((d) => { d.gear[key] = v })
  const setWeapons = (v) => edit((d) => {
    d.gear.weapons = v
    syncAllWeaponsToAttacks(d)
  })
  const armorSuggestion = suggestedArmorAc(char)

  return (
    <>
      <Septims char={char} edit={edit} />
      <Capacity char={char} />
      <Attunement char={char} />
      <Banner />
      <Section
        title="Equipped Armor"
        right={armorSuggestion.hasArmor && (
          <Btn kind="small" onClick={() => edit((d) => { d.ac = armorSuggestion.ac })}>
            {char.ac === armorSuggestion.ac ? `AC ${armorSuggestion.ac} ✓` : `Apply AC ${armorSuggestion.ac}`}
          </Btn>
        )}
      >
        <ListEditor
          items={g.armor}
          onChange={setList('armor')}
          makeBlank={blank.armor}
          addLabel="Add Armor"
          empty="No armor."
          fields={[
            { key: 'name', label: 'Name' },
            { key: 'material', label: 'Material' },
            { key: 'condition', label: 'Condition', type: 'select', options: ITEM_CONDITIONS },
            { key: 'armorCategory', label: 'Type', type: 'select', options: ['light', 'medium', 'heavy', 'shield'] },
            { key: 'acBase', label: 'Base AC / Bonus', type: 'number' },
            { key: 'magicBonus', label: 'Magic +AC', type: 'number' },
            { key: 'weight', label: 'Weight (lb)', type: 'number' },
            { key: 'equipped', label: 'Equipped', type: 'check' },
            { key: 'notes', label: 'Notes', span: 2 },
          ]}
          extra={charges}
        />
      </Section>
      <Section title="Equipped Weapons" right={<span className="hint-inline">Synced to Combat ⚔</span>}>
        <ListEditor
          items={g.weapons}
          onChange={setWeapons}
          makeBlank={blank.weapon}
          addLabel="Add Weapon"
          empty="No weapons."
          fields={[
            { key: 'name', label: 'Name' },
            { key: 'material', label: 'Material' },
            { key: 'damage', label: 'Damage (e.g. 1d8+4)' },
            { key: 'damageType', label: 'Damage Type' },
            { key: 'attackAbility', label: 'Ability', type: 'select', options: [{ value: 'str', label: 'STR' }, { value: 'dex', label: 'DEX' }, { value: 'finesse', label: 'Finesse (STR/DEX)' }] },
            { key: 'magicBonus', label: 'Magic +Hit', type: 'number' },
            { key: 'condition', label: 'Condition', type: 'select', options: ITEM_CONDITIONS },
            { key: 'weight', label: 'Weight (lb)', type: 'number' },
            { key: 'inCombat', label: 'Show in Combat Attacks', type: 'check' },
            { key: 'usesAmmo', label: 'Uses Ammo', type: 'check' },
            { key: 'notes', label: 'Notes', span: 2 },
          ]}
          extra={charges}
        />
      </Section>
      <Section title="Relics & Enchanted Items" right={<span className="hint-inline">Attuned {attunedCount(char)}/{MAX_ATTUNEMENT}</span>}>
        <RelicList char={char} edit={edit} />
      </Section>
      <Banner />
      <Section title="Backpack">
        <ListEditor items={g.backpack} onChange={setList('backpack')} makeBlank={blank.item} addLabel="Add Item" empty="Backpack is empty." fields={itemFields} />
      </Section>
      <Section title="Consumables & Potions">
        <ListEditor items={g.consumables} onChange={setList('consumables')} makeBlank={blank.consumable} addLabel="Add Consumable" empty="No consumables." fields={itemFields} />
      </Section>
      <Section title="Soul Gems" right={<GemCount char={char} />}>
        <ListEditor
          items={g.soulGems}
          onChange={setList('soulGems')}
          makeBlank={blank.soulGem}
          addLabel="Add Soul Gem"
          empty="No soul gems."
          fields={[
            { key: 'name', label: 'Name' },
            { key: 'size', label: 'Size', type: 'select', options: SOUL_GEM_SIZES },
            { key: 'soul', label: 'Trapped soul' },
            { key: 'qty', label: 'Qty', type: 'number' },
            { key: 'filled', label: 'Filled', type: 'check' },
          ]}
        />
      </Section>
    </>
  )
}

const equipFields = [
  { key: 'name', label: 'Name' },
  { key: 'material', label: 'Material' },
  { key: 'condition', label: 'Condition', type: 'select', options: ITEM_CONDITIONS },
  { key: 'weight', label: 'Weight (lb)', type: 'number' },
  { key: 'notes', label: 'Notes', span: 2 },
]
const itemFields = [
  { key: 'name', label: 'Item' },
  { key: 'qty', label: 'Qty', type: 'number' },
  { key: 'weight', label: 'Weight each (lb)', type: 'number' },
  { key: 'notes', label: 'Notes', span: 2 },
]

// Soul gem charges box shown under each equipment card
function charges(item, _i, patch) {
  const c = item.charges || { current: 0, max: 0 }
  return (
    <div className="charges">
      <span>Soul Gem charges</span>
      {num(c.max) > 0 && <Pips count={Math.min(12, num(c.max))} value={num(c.current)} onChange={(n) => patch({ charges: { ...c, current: n } })} kind="charge" />}
      <div className="charge-inputs">
        <Field label="Now" type="number" value={c.current} onChange={(v) => patch({ charges: { ...c, current: v } })} />
        <Field label="Max" type="number" value={c.max} onChange={(v) => patch({ charges: { ...c, max: v } })} />
      </div>
    </div>
  )
}

function RelicList({ char, edit }) {
  const [warn, setWarn] = useState('')
  const relics = char.gear.relics
  return (
    <>
      {warn && <p className="warn">{warn}</p>}
      <ListEditor
        items={relics}
        makeBlank={blank.equipment}
        addLabel="Add Relic"
        empty="No relics."
        fields={[...equipFields.slice(0, 4), { key: 'attuned', label: 'Attuned', type: 'check' }, { key: 'notes', label: 'Notes', span: 2 }]}
        extra={charges}
        onChange={(list) => {
          if (list.filter((r) => r.attuned).length > MAX_ATTUNEMENT) {
            setWarn(`Only ${MAX_ATTUNEMENT} attunement slots! Un-attune something first.`)
            return
          }
          setWarn('')
          edit((d) => { d.gear.relics = list })
        }}
      />
    </>
  )
}

function Septims({ char, edit }) {
  const [amt, setAmt] = useState('')
  const n = num(amt)
  const change = (delta) => edit((d) => { d.gear.septims = Math.max(0, num(d.gear.septims) + delta) })
  return (
    <Section title="Septims" className="septims">
      <div className="coin-row">
        <div className="coin">⛁</div>
        <Field className="grow coin-input" type="number" value={char.gear.septims} onChange={(v) => edit((d) => { d.gear.septims = v === '' ? '' : Math.max(0, v) })} />
      </div>
      <div className="hp-actions">
        <Field className="amount" label="Amount" type="number" value={amt} onChange={setAmt} placeholder="0" />
        <Btn kind="good" disabled={!n} onClick={() => { change(n); setAmt('') }}>Gain</Btn>
        <Btn kind="danger" disabled={!n} onClick={() => { change(-n); setAmt('') }}>Spend</Btn>
      </div>
    </Section>
  )
}

function Capacity({ char }) {
  const cap = carryCapacity(char)
  const w = carriedWeight(char)
  const pct = Math.min(100, (w / Math.max(1, cap)) * 100)
  const state = w > cap ? 'over' : w > cap * 0.66 ? 'heavy' : 'ok'
  return (
    <Section title="Carrying Capacity" right={<span className={`badge enc-${state}`}>{state === 'over' ? 'Overloaded' : state === 'heavy' ? 'Heavy' : 'Light'}</span>}>
      <div className="cap-bar"><span className={state} style={{ width: `${pct}%` }} /></div>
      <div className="stat-chips">
        <div className="stat"><b>{w}</b><span>Carried (lb)</span></div>
        <div className="stat"><b>{cap}</b><span>Capacity (15 × STR)</span></div>
        <div className="stat"><b>{Math.round((cap - w) * 10) / 10}</b><span>Remaining</span></div>
      </div>
    </Section>
  )
}

function Attunement({ char }) {
  const attuned = char.gear.relics.filter((r) => r.attuned)
  return (
    <Section title="Attunement">
      <div className="attune-slots">
        {Array.from({ length: MAX_ATTUNEMENT }, (_, i) => (
          <div key={i} className={`slot ${attuned[i] ? 'full' : ''}`}>
            <span className="gem">◆</span>
            <small>{attuned[i] ? attuned[i].name : 'Empty'}</small>
          </div>
        ))}
      </div>
      <p className="hint">Tick “Attuned” on a relic below to fill a slot.</p>
    </Section>
  )
}

function GemCount({ char }) {
  const gems = char.gear.soulGems
  const total = gems.reduce((t, g) => t + num(g.qty, 1), 0)
  const filled = gems.filter((g) => g.filled).reduce((t, g) => t + num(g.qty, 1), 0)
  return <span className="hint-inline">{filled} filled / {total}</span>
}
