// ---------------------------------------------------------------
// GearTab.jsx - Inventory, Equipped Gear, Wealth, Encumbrance & Soul Gems
// Clearly separates Equipped / Active items from Stored Inventory.
// ---------------------------------------------------------------
import React, { useState } from 'react'
import { Section, Field, Btn, ListEditor, Pips, ResourceBar, Badge, SearchInput } from '../ui.jsx'
import { Icon, SoulGemIcon } from '../icons.jsx'
import {
  ITEM_CONDITIONS, SOUL_GEM_SIZES, MAX_ATTUNEMENT, blank,
  carryCapacity, carriedWeight, attunedCount, num,
  syncAllWeaponsToAttacks, suggestedArmorAc,
} from '../model.js'

const ITEM_FIELDS = [
  { key: 'name', label: 'Item' },
  { key: 'qty', label: 'Qty', type: 'number' },
  { key: 'weight', label: 'Weight each (lb)', type: 'number' },
  { key: 'notes', label: 'Notes', span: 2 },
]

export default function GearTab({ char, edit }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all') // 'all' | 'equipped' | 'stored'
  const [coinAmt, setCoinAmt] = useState('')
  const [attuneWarn, setAttuneWarn] = useState('')

  const g = char.gear
  const armorSuggestion = suggestedArmorAc(char)
  const cap = carryCapacity(char)
  const weight = carriedWeight(char)
  const encState = weight > cap ? 'danger' : weight > cap * 0.66 ? 'warn' : 'stamina'
  const encLabel = weight > cap ? 'Overloaded' : weight > cap * 0.66 ? 'Heavy Load' : 'Light Load'
  const attunedRelics = (g.relics || []).filter((r) => r.attuned)
  const needle = query.trim().toLowerCase()

  const filterList = (list = []) => {
    if (!needle) return list
    return list.filter((it) =>
      (it.name || '').toLowerCase().includes(needle) ||
      (it.material || '').toLowerCase().includes(needle) ||
      (it.notes || '').toLowerCase().includes(needle) ||
      (it.soul || '').toLowerCase().includes(needle)
    )
  }

  const updateFilteredList = (key, extraHook) => (nextFiltered) => {
    edit((d) => {
      if (!needle) {
        d.gear[key] = nextFiltered
      } else {
        const shownIds = new Set(filterList(d.gear[key]).map((x) => x.id))
        const hidden = (d.gear[key] || []).filter((x) => !shownIds.has(x.id))
        d.gear[key] = [...hidden, ...nextFiltered]
      }
      if (extraHook) extraHook(d)
    })
  }

  const coinDelta = (delta) => {
    edit((d) => { d.gear.septims = Math.max(0, num(d.gear.septims) + delta) })
    setCoinAmt('')
  }

  const showEquipped = category === 'all' || category === 'equipped'
  const showStored = category === 'all' || category === 'stored'

  const totalGems = (g.soulGems || []).reduce((t, x) => t + num(x.qty, 1), 0)
  const filledGems = (g.soulGems || []).filter((x) => x.filled).reduce((t, x) => t + num(x.qty, 1), 0)

  return (
    <div className="stack-lg">
      {/* Top 3-Column Resource Summary: Wealth, Encumbrance, Attunement */}
      <div className="gear-summary-grid">
        {/* Currency */}
        <Section title="Septims" icon="septim" compact>
          <div className="septim-display">
            <Icon name="septim" size={22} className="txt-gold" />
            <input
              className="septim-input num"
              type="number"
              inputMode="numeric"
              aria-label="Total Septims"
              value={g.septims ?? ''}
              onFocus={(e) => e.target.select()}
              onChange={(e) => edit((d) => { d.gear.septims = e.target.value === '' ? '' : Math.max(0, Number(e.target.value)) })}
            />
          </div>
          <div className="coin-controls">
            <input
              className="hp-amt-input num"
              type="number"
              inputMode="numeric"
              placeholder="Amount"
              aria-label="Septim change amount"
              value={coinAmt}
              onChange={(e) => setCoinAmt(e.target.value)}
            />
            <Btn kind="good small" disabled={!num(coinAmt)} onClick={() => coinDelta(num(coinAmt))}>Gain</Btn>
            <Btn kind="danger small" disabled={!num(coinAmt)} onClick={() => coinDelta(-num(coinAmt))}>Spend</Btn>
          </div>
        </Section>

        {/* Encumbrance */}
        <Section
          title="Encumbrance"
          icon="inventory"
          compact
          right={<Badge tone={encState === 'stamina' ? 'good' : encState}>{encLabel}</Badge>}
        >
          <ResourceBar
            tone={encState === 'danger' ? 'health' : encState === 'warn' ? 'amber' : 'stamina'}
            value={weight}
            max={cap}
            label="Carried Weight"
            rightText={`${weight} / ${cap} lb`}
          />
          <div className="enc-meta num">
            <span>Capacity: <b>{cap} lb</b> (15 × STR)</span>
            <span>Free: <b>{Math.round((cap - weight) * 10) / 10} lb</b></span>
          </div>
        </Section>

        {/* Attunement */}
        <Section
          title="Attunement"
          icon="soulGem"
          compact
          right={<span className="num muted-inline">{attunedCount(char)}/{MAX_ATTUNEMENT}</span>}
        >
          <div className="attune-list">
            {Array.from({ length: MAX_ATTUNEMENT }, (_, i) => {
              const relic = attunedRelics[i]
              return (
                <div key={i} className={`attune-slot ${relic ? 'filled' : ''}`}>
                  <SoulGemIcon size={14} filled={!!relic} className={relic ? 'txt-amethyst' : 'txt-muted'} />
                  <span>{relic ? relic.name : 'Empty Slot'}</span>
                </div>
              )
            })}
          </div>
        </Section>
      </div>

      {/* Filter & Search Bar */}
      <div className="filter-bar">
        <SearchInput value={query} onChange={setQuery} placeholder="Search weapons, armor, relics, backpack, soul gems…" className="grow" />
        <div className="seg">
          {[
            ['all', 'All Gear'],
            ['equipped', 'Equipped & Relics'],
            ['stored', 'Stored & Consumables'],
          ].map(([k, lbl]) => (
            <button key={k} type="button" className={`seg-btn ${category === k ? 'on' : ''}`} onClick={() => setCategory(k)}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* EQUIPPED & ACTIVE GEAR */}
      {showEquipped && (
        <div className="stack-md">
          <div className="group-heading">
            <Icon name="armor" size={14} className="txt-gold" />
            <span>Equipped &amp; Active Gear</span>
          </div>

          <div className="tab-grid-two">
            {/* Weapons */}
            <Section
              title="Weapons"
              icon="weapon"
              right={<span className="muted-inline"><Icon name="link" size={12} /> Synced to Combat</span>}
            >
              <ListEditor
                items={filterList(g.weapons)}
                onChange={updateFilteredList('weapons', syncAllWeaponsToAttacks)}
                makeBlank={blank.weapon}
                addLabel="Add Weapon"
                empty="No weapons equipped."
                emptyIcon="weapon"
                renderSummary={(w, _i, patch) => (
                  <div className="gear-row-summary">
                    <div className="gear-row-top">
                      <b>{w.name}</b>
                      <div className="gear-badges">
                        {w.inCombat !== false && <Badge tone="gold">Equipped</Badge>}
                        {w.damage && <Badge tone="silver">{w.damage}</Badge>}
                        {w.condition && w.condition !== 'Good' && w.condition !== 'Pristine' && (
                          <Badge tone={w.condition === 'Broken' ? 'danger' : 'warn'}>{w.condition}</Badge>
                        )}
                      </div>
                    </div>
                    <small className="gear-row-meta num">
                      {[w.material, w.damageType, w.weight ? `${w.weight} lb` : '', w.notes].filter(Boolean).join(' · ')}
                    </small>
                    {num(w.charges?.max) > 0 && (
                      <div className="inline-charges" onClick={(e) => e.stopPropagation()}>
                        <small>Charges</small>
                        <Pips
                          kind="charge"
                          count={Math.min(12, num(w.charges.max))}
                          value={num(w.charges.current)}
                          onChange={(n) => patch({ charges: { ...w.charges, current: n } })}
                        />
                      </div>
                    )}
                  </div>
                )}
                fields={[
                  { key: 'name', label: 'Weapon Name' },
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
                extra={ChargesBox}
              />
            </Section>

            {/* Armor */}
            <Section
              title="Armor & Shields"
              icon="armor"
              right={
                armorSuggestion.hasArmor ? (
                  <Btn
                    kind={char.ac === armorSuggestion.ac ? 'ghost small' : 'gold small'}
                    icon={char.ac === armorSuggestion.ac ? 'check' : 'shield'}
                    onClick={() => edit((d) => { d.ac = armorSuggestion.ac })}
                  >
                    {char.ac === armorSuggestion.ac ? `AC ${armorSuggestion.ac}` : `Apply AC ${armorSuggestion.ac}`}
                  </Btn>
                ) : null
              }
            >
              <ListEditor
                items={filterList(g.armor)}
                onChange={updateFilteredList('armor')}
                makeBlank={blank.armor}
                addLabel="Add Armor / Shield"
                empty="No armor recorded."
                emptyIcon="armor"
                renderSummary={(a, _i, patch) => (
                  <div className="gear-row-summary">
                    <div className="gear-row-top">
                      <b>{a.name}</b>
                      <div className="gear-badges" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`prep-toggle ${a.equipped !== false ? 'on' : ''}`}
                          onClick={() => patch({ equipped: a.equipped === false })}
                        >
                          {a.equipped !== false ? 'Equipped' : 'Stowed'}
                        </button>
                        {num(a.acBase) > 0 && (
                          <Badge tone="silver">
                            {a.armorCategory === 'shield' ? `+${a.acBase} AC` : `AC ${a.acBase}`}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <small className="gear-row-meta num">
                      {[a.material, a.armorCategory, a.condition, a.weight ? `${a.weight} lb` : '', a.notes].filter(Boolean).join(' · ')}
                    </small>
                    {num(a.charges?.max) > 0 && (
                      <div className="inline-charges" onClick={(e) => e.stopPropagation()}>
                        <small>Charges</small>
                        <Pips
                          kind="charge"
                          count={Math.min(12, num(a.charges.max))}
                          value={num(a.charges.current)}
                          onChange={(n) => patch({ charges: { ...a.charges, current: n } })}
                        />
                      </div>
                    )}
                  </div>
                )}
                fields={[
                  { key: 'name', label: 'Armor Name' },
                  { key: 'material', label: 'Material' },
                  { key: 'condition', label: 'Condition', type: 'select', options: ITEM_CONDITIONS },
                  { key: 'armorCategory', label: 'Type', type: 'select', options: ['light', 'medium', 'heavy', 'shield'] },
                  { key: 'acBase', label: 'Base AC / Bonus', type: 'number' },
                  { key: 'magicBonus', label: 'Magic +AC', type: 'number' },
                  { key: 'weight', label: 'Weight (lb)', type: 'number' },
                  { key: 'equipped', label: 'Equipped', type: 'check' },
                  { key: 'notes', label: 'Notes', span: 2 },
                ]}
                extra={ChargesBox}
              />
            </Section>

            {/* Relics & Enchanted Accessories */}
            <Section
              title="Relics, Jewelry & Artifacts"
              icon="magic"
              className="span-full"
              right={<span className="num muted-inline">Attuned {attunedCount(char)}/{MAX_ATTUNEMENT}</span>}
            >
              {attuneWarn && <p className="alert-box danger mb-sm"><Icon name="warn" size={14} /> {attuneWarn}</p>}
              <ListEditor
                items={filterList(g.relics)}
                makeBlank={blank.equipment}
                addLabel="Add Relic / Accessory"
                empty="No relics or enchanted items."
                emptyIcon="soulGem"
                onChange={(list) => {
                  const fullList = needle
                    ? [...(g.relics || []).filter((x) => !new Set(filterList(g.relics).map((y) => y.id)).has(x.id)), ...list]
                    : list
                  if (fullList.filter((r) => r.attuned).length > MAX_ATTUNEMENT) {
                    setAttuneWarn(`Maximum ${MAX_ATTUNEMENT} attuned items reached. Un-attune another relic first.`)
                    return
                  }
                  setAttuneWarn('')
                  edit((d) => { d.gear.relics = fullList })
                }}
                renderSummary={(r, _i, patch) => (
                  <div className="gear-row-summary">
                    <div className="gear-row-top">
                      <b>{r.name}</b>
                      <div className="gear-badges" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`prep-toggle amethyst ${r.attuned ? 'on' : ''}`}
                          onClick={() => {
                            if (!r.attuned && attunedCount(char) >= MAX_ATTUNEMENT) {
                              setAttuneWarn(`Maximum ${MAX_ATTUNEMENT} attuned items reached. Un-attune another relic first.`)
                              return
                            }
                            setAttuneWarn('')
                            patch({ attuned: !r.attuned })
                          }}
                        >
                          {r.attuned ? 'Attuned' : 'Unattuned'}
                        </button>
                      </div>
                    </div>
                    <small className="gear-row-meta num">
                      {[r.material, r.condition, r.weight ? `${r.weight} lb` : '', r.notes].filter(Boolean).join(' · ')}
                    </small>
                    {num(r.charges?.max) > 0 && (
                      <div className="inline-charges" onClick={(e) => e.stopPropagation()}>
                        <small>Charges</small>
                        <Pips
                          kind="charge"
                          count={Math.min(12, num(r.charges.max))}
                          value={num(r.charges.current)}
                          onChange={(n) => patch({ charges: { ...r.charges, current: n } })}
                        />
                      </div>
                    )}
                  </div>
                )}
                fields={[
                  { key: 'name', label: 'Relic Name' },
                  { key: 'material', label: 'Material / Rarity' },
                  { key: 'condition', label: 'Condition', type: 'select', options: ITEM_CONDITIONS },
                  { key: 'weight', label: 'Weight (lb)', type: 'number' },
                  { key: 'attuned', label: 'Attuned', type: 'check' },
                  { key: 'notes', label: 'Notes & Enchantment', span: 2 },
                ]}
                extra={ChargesBox}
              />
            </Section>
          </div>
        </div>
      )}

      {/* STORED INVENTORY & CONSUMABLES */}
      {showStored && (
        <div className="stack-md">
          <div className="group-heading">
            <Icon name="package" size={14} className="txt-silver" />
            <span>Stored Inventory, Consumables &amp; Soul Gems</span>
          </div>

          <div className="tab-grid-two">
            {/* Consumables & Potions */}
            <Section title="Potions & Consumables" icon="potion">
              <ListEditor
                items={filterList(g.consumables)}
                onChange={updateFilteredList('consumables')}
                makeBlank={blank.consumable}
                addLabel="Add Consumable"
                empty="No potions or consumables."
                emptyIcon="potion"
                renderSummary={(it, _i, patch) => (
                  <div className="gear-row-summary">
                    <div className="gear-row-top">
                      <b>{it.name}</b>
                      <div className="stepper compact" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="step-btn" onClick={() => patch({ qty: Math.max(0, num(it.qty, 1) - 1) })} aria-label="Use one">
                          <Icon name="minus" size={12} />
                        </button>
                        <b className="num">×{num(it.qty, 1)}</b>
                        <button type="button" className="step-btn" onClick={() => patch({ qty: num(it.qty, 1) + 1 })} aria-label="Add one">
                          <Icon name="plus" size={12} />
                        </button>
                      </div>
                    </div>
                    <small className="gear-row-meta num">
                      {[it.weight ? `${it.weight} lb ea` : '', it.notes].filter(Boolean).join(' · ')}
                    </small>
                  </div>
                )}
                fields={ITEM_FIELDS}
              />
            </Section>

            {/* Soul Gems */}
            <Section
              title="Soul Gems"
              icon="soulGem"
              right={<span className="num muted-inline">{filledGems} filled / {totalGems} total</span>}
            >
              <ListEditor
                items={filterList(g.soulGems)}
                onChange={updateFilteredList('soulGems')}
                makeBlank={blank.soulGem}
                addLabel="Add Soul Gem"
                empty="No soul gems in satchel."
                emptyIcon="soulGem"
                renderSummary={(gem, _i, patch) => (
                  <div className="gear-row-summary">
                    <div className="gear-row-top">
                      <span className="row-inline">
                        <SoulGemIcon size={15} filled={!!gem.filled} className={gem.filled ? 'txt-amethyst' : 'txt-muted'} />
                        <b>{gem.name || `${gem.size} Soul Gem`}</b>
                        {num(gem.qty, 1) > 1 && <span className="num muted-inline">×{gem.qty}</span>}
                      </span>
                      <div onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`prep-toggle amethyst ${gem.filled ? 'on' : ''}`}
                          onClick={() => patch({ filled: !gem.filled })}
                        >
                          {gem.filled ? 'Filled' : 'Empty'}
                        </button>
                      </div>
                    </div>
                    <small className="gear-row-meta">
                      {[gem.size, gem.filled && gem.soul ? `Soul: ${gem.soul}` : ''].filter(Boolean).join(' · ')}
                    </small>
                  </div>
                )}
                fields={[
                  { key: 'name', label: 'Gem Name' },
                  { key: 'size', label: 'Size', type: 'select', options: SOUL_GEM_SIZES },
                  { key: 'soul', label: 'Trapped Soul' },
                  { key: 'qty', label: 'Qty', type: 'number' },
                  { key: 'filled', label: 'Filled', type: 'check' },
                ]}
              />
            </Section>

            {/* General Backpack */}
            <Section title="General Pack & Supplies" icon="inventory" className="span-full">
              <ListEditor
                items={filterList(g.backpack)}
                onChange={updateFilteredList('backpack')}
                makeBlank={blank.item}
                addLabel="Add Pack Item"
                empty="Backpack is empty."
                emptyIcon="inventory"
                renderSummary={(it, _i, patch) => (
                  <div className="gear-row-summary">
                    <div className="gear-row-top">
                      <b>{it.name}</b>
                      <div className="stepper compact" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="step-btn" onClick={() => patch({ qty: Math.max(0, num(it.qty, 1) - 1) })} aria-label="Decrease quantity">
                          <Icon name="minus" size={12} />
                        </button>
                        <b className="num">×{num(it.qty, 1)}</b>
                        <button type="button" className="step-btn" onClick={() => patch({ qty: num(it.qty, 1) + 1 })} aria-label="Increase quantity">
                          <Icon name="plus" size={12} />
                        </button>
                      </div>
                    </div>
                    <small className="gear-row-meta num">
                      {[it.weight ? `${it.weight} lb ea (${Math.round(num(it.weight) * num(it.qty, 1) * 10) / 10} lb total)` : '', it.notes].filter(Boolean).join(' · ')}
                    </small>
                  </div>
                )}
                fields={ITEM_FIELDS}
              />
            </Section>
          </div>
        </div>
      )}
    </div>
  )
}

function ChargesBox(item, _i, patch) {
  const c = item.charges || { current: 0, max: 0 }
  return (
    <div className="charges-editor">
      <div className="charges-head">
        <span><Icon name="soulGem" size={13} className="txt-amethyst" /> Enchantment Charges</span>
        {num(c.max) > 0 && (
          <Pips
            kind="charge"
            count={Math.min(12, num(c.max))}
            value={num(c.current)}
            onChange={(n) => patch({ charges: { ...c, current: n } })}
          />
        )}
      </div>
      <div className="grid2">
        <Field label="Current Charges" type="number" value={c.current} onChange={(v) => patch({ charges: { ...c, current: v } })} />
        <Field label="Max Charges" type="number" value={c.max} onChange={(v) => patch({ charges: { ...c, max: v } })} />
      </div>
    </div>
  )
}
